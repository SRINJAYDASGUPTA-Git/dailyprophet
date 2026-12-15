package net.ibmer.dailyprophet.chat.models;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.List;

@Document(collection = "conversations")
@CompoundIndex(name = "participants_last_msg_idx", def = "{'participants': 1, 'lastMessageAt': -1}")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Conversations {
    @Id
    private String id;

    @Indexed(unique = true)
    private String conversationKey; // e.g., sorted "alice:bob"

    private List<String> participants;

    private String lastMessageContent;
    private String lastMessageSender;
    private String lastMessageType;
    private String lastMessageId;

    private MessageStatus lastMessageStatus;

    @Builder.Default
    private Instant lastMessageAt = Instant.now();
}