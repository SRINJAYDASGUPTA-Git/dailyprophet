package net.ibmer.dailyprophet.chat.controllers;

import lombok.RequiredArgsConstructor;
import net.ibmer.dailyprophet.chat.models.Conversations;
import net.ibmer.dailyprophet.chat.models.DirectMessage;
import net.ibmer.dailyprophet.chat.services.ChatService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/messages")
@RequiredArgsConstructor
public class    ChatController {

    private final SimpMessagingTemplate messagingTemplate;
    private final ChatService chatService;

    // Frontend sends to: /app/chat.send
    @MessageMapping("/chat.send")
    public void processMessage(@Payload DirectMessage chatMessage) {
        DirectMessage savedMsg = chatService.saveMessageAndUpdateConversation(chatMessage);
        messagingTemplate.convertAndSendToUser(
                savedMsg.getRecipientUsername(),
                "/queue/messages",
                savedMsg
        );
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