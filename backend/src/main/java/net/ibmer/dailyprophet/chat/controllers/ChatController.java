package net.ibmer.dailyprophet.chat.controllers;

import lombok.RequiredArgsConstructor;
import net.ibmer.dailyprophet.chat.dto.MessageStatusEvent;
import net.ibmer.dailyprophet.chat.models.Conversations;
import net.ibmer.dailyprophet.chat.models.DirectMessage;
import net.ibmer.dailyprophet.chat.services.ChatNotificationService;
import net.ibmer.dailyprophet.chat.services.ChatService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.user.SimpUser;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/messages")
@RequiredArgsConstructor
public class ChatController {

    private final SimpMessagingTemplate messagingTemplate;
    private final ChatService chatService;

    // Add alongside messagingTemplate and chatService:
    private final SimpUserRegistry simpUserRegistry;
    private final ChatNotificationService notificationService;

    private boolean isUserOnline(String username) {
        if (username == null) return false;
        SimpUser user = simpUserRegistry.getUser(username);
        return user != null && !user.getSessions().isEmpty();
    }

    // Frontend sends to: /app/chat.send
    @MessageMapping("/chat.send")
    public void processMessage(@Payload DirectMessage chatMessage) {
        DirectMessage savedMsg = chatService.saveMessageAndUpdateConversation(chatMessage);

        boolean recipientOnline = isUserOnline(savedMsg.getRecipientUsername());
        notificationService.recordMessageNotification(savedMsg, recipientOnline);

        // 1. Push to recipient
        messagingTemplate.convertAndSendToUser(
                savedMsg.getRecipientUsername(),
                "/queue/messages",
                savedMsg
        );

        // 2. Echo SENT confirmation back to sender
        if (!savedMsg.getSenderUsername().equals(savedMsg.getRecipientUsername())) {
            messagingTemplate.convertAndSendToUser(
                    savedMsg.getSenderUsername(),
                    "/queue/messages",
                    savedMsg
            );
        }
    }

    // Frontend sends to: /app/chat.seen (when recipient opens/views thread)
    @MessageMapping("/chat.seen")
    public void markConversationSeen(@Payload MessageStatusEvent event) {
        // Always clear the persisted unread notification for this conversation
        notificationService.markConversationRead(
                event.getRecipientUsername(),
                event.getSenderUsername()
        );

        chatService.markConversationSeen(event.getSenderUsername(), event.getRecipientUsername())
                .ifPresent(ack -> messagingTemplate.convertAndSendToUser(
                        ack.getSenderUsername(),
                        "/queue/status",
                        ack
                ));
    }

    // Frontend sends to: /app/chat.deliver-pending (on STOMP connect)
    @MessageMapping("/chat.deliver-pending")
    public void deliverPending(@Payload MessageStatusEvent event) {
        chatService.deliverPendingForRecipient(event.getRecipientUsername())
                .forEach(ack -> messagingTemplate.convertAndSendToUser(
                        ack.getSenderUsername(),
                        "/queue/status",
                        ack
                ));
    }

    // Example: GET /api/v1/messages/alice/bob?limit=30&before=2026-12-13T09:00:00Z
    @GetMapping("/{sender}/{recipient}")
    public List<DirectMessage> getChatHistory(
            @PathVariable String sender,
            @PathVariable String recipient,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant before,
            @RequestParam(defaultValue = "30") int limit
    ) {
        return chatService.getHistory(sender, recipient, before, limit);
    }

    @GetMapping("/conversations/{username}")
    public List<Conversations> getLatestConversations(@PathVariable String username) {
        return chatService.getInbox(username);
    }
}
