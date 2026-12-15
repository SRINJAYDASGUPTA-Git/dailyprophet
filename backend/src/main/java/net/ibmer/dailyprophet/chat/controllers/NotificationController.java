package net.ibmer.dailyprophet.chat.controllers;

import lombok.RequiredArgsConstructor;
import net.ibmer.dailyprophet.chat.models.ChatNotification;
import net.ibmer.dailyprophet.chat.services.ChatNotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final ChatNotificationService notificationService;

    // Returns all unread chat notifications sorted newest-first
    @GetMapping("/unread/{username}")
    public List<ChatNotification> getUnreadNotifications(@PathVariable String username) {
        return notificationService.getUnreadNotifications(username);
    }

    // Marks offline popups as shown so they don't re-trigger on every page reload
    @PatchMapping("/{username}/notified")
    public ResponseEntity<Void> markAllNotified(@PathVariable String username) {
        notificationService.markAllNotified(username);
        return ResponseEntity.noContent().build();
    }

    // Clears unread notification for a specific sender when opening that thread
    @PatchMapping("/{username}/read/{senderUsername}")
    public ResponseEntity<Void> markConversationRead(
            @PathVariable String username,
            @PathVariable String senderUsername
    ) {
        notificationService.markConversationRead(username, senderUsername);
        return ResponseEntity.noContent().build();
    }
}
