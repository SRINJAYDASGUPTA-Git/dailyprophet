package net.ibmer.dailyprophet.chat.dto;

import lombok.*;
import net.ibmer.dailyprophet.chat.models.MessageStatus;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MessageStatusEvent {
    private String messageId;         // Set for single-message DELIVERED receipts
    private String clientId;          // Echoed to match optimistic messages before SENT arrives
    private String conversationId;
    private String senderUsername;    // Original sender of the message(s)
    private String recipientUsername; // Recipient who received or read the message(s)
    private MessageStatus status;     // SENT, DELIVERED, or SEEN
}
