package net.ibmer.dailyprophet.chat.models;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "notifications")
@CompoundIndexes({
        @CompoundIndex(name = "recipient_read_time_idx", def = "{'recipientUsername': 1, 'read': 1, 'timestamp': -1}"),
        @CompoundIndex(name = "recipient_sender_read_idx", def = "{'recipientUsername': 1, 'senderUsername': 1, 'read': 1}")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChatNotification {
    @Id
    private String id;

    private String recipientUsername;
    private String senderUsername;
    private String conversationId;
    private String lastMessageId;
    private String messageType; // "TEXT", "GIF", "STICKER", "IMAGE"
    private String content;

    @Builder.Default
    private int unreadCount = 1;

    @Builder.Default
    private boolean read = false;

    /**
     * false when saved while the recipient was offline -> triggers the top popup
     * once they return to the dashboard/app.
     */
    @Builder.Default
    private boolean notified = false;

    @Builder.Default
    private Instant timestamp = Instant.now();
}
