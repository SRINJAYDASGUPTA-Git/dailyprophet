package net.ibmer.dailyprophet.chat.models;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "direct_messages")
@CompoundIndex(name = "conv_timestamp_idx", def = "{'conversationId': 1, 'timestamp': -1}")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DirectMessage {
    @Id
    private String id;

    private String conversationId;
    private String senderUsername;
    private String recipientUsername;
    private String messageType; // e.g., "TEXT", "GIF", "STICKER", "IMAGE"
    private String content;     // Text, emoji unicode, or media URL

    @Builder.Default
    private Instant timestamp = Instant.now();
}