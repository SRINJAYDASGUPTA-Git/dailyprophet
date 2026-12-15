package net.ibmer.dailyprophet.chat.services;

import lombok.RequiredArgsConstructor;
import net.ibmer.dailyprophet.chat.models.ChatNotification;
import net.ibmer.dailyprophet.chat.models.DirectMessage;
import net.ibmer.dailyprophet.chat.repositories.ChatNotificationRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ChatNotificationService {

    private final ChatNotificationRepository notificationRepository;

    public ChatNotification recordMessageNotification(DirectMessage msg, boolean recipientOnline) {
        if (msg.getSenderUsername() == null
                || msg.getRecipientUsername() == null
                || msg.getSenderUsername().equals(msg.getRecipientUsername())) {
            return null;
        }

        Instant ts = msg.getTimestamp() != null ? msg.getTimestamp() : Instant.now();

        ChatNotification notification = notificationRepository
                .findByRecipientUsernameAndSenderUsernameAndReadFalse(
                        msg.getRecipientUsername(),
                        msg.getSenderUsername()
                )
                .map(existing -> {
                    existing.setConversationId(msg.getConversationId());
                    existing.setLastMessageId(msg.getId());
                    existing.setMessageType(msg.getMessageType());
                    existing.setContent(msg.getContent());
                    existing.setUnreadCount(existing.getUnreadCount() + 1);
                    existing.setTimestamp(ts);
                    // If receiver is offline now, make sure popup triggers when they return
                    if (!recipientOnline) {
                        existing.setNotified(false);
                    }
                    return existing;
                })
                .orElseGet(() -> ChatNotification.builder()
                        .recipientUsername(msg.getRecipientUsername())
                        .senderUsername(msg.getSenderUsername())
                        .conversationId(msg.getConversationId())
                        .lastMessageId(msg.getId())
                        .messageType(msg.getMessageType())
                        .content(msg.getContent())
                        .unreadCount(1)
                        .read(false)
                        // Online users already get the live STOMP banner immediately
                        .notified(recipientOnline)
                        .timestamp(ts)
                        .build());

        return notificationRepository.save(notification);
    }

    public List<ChatNotification> getUnreadNotifications(String recipientUsername) {
        return notificationRepository
                .findByRecipientUsernameAndReadFalseOrderByTimestampDesc(recipientUsername);
    }

    public void markAllNotified(String recipientUsername) {
        List<ChatNotification> pendingPopups = notificationRepository
                .findByRecipientUsernameAndReadFalseAndNotifiedFalse(recipientUsername);
        if (pendingPopups.isEmpty()) return;

        pendingPopups.forEach(n -> n.setNotified(true));
        notificationRepository.saveAll(pendingPopups);
    }

    public void markConversationRead(String recipientUsername, String senderUsername) {
        notificationRepository
                .findByRecipientUsernameAndSenderUsernameAndReadFalse(recipientUsername, senderUsername)
                .ifPresent(n -> {
                    n.setRead(true);
                    n.setNotified(true);
                    n.setUnreadCount(0);
                    notificationRepository.save(n);
                });
    }
}
