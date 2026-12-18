package net.ibmer.dailyprophet.chat.services;

import lombok.RequiredArgsConstructor;
import net.ibmer.dailyprophet.chat.dto.MessageStatusEvent;
import net.ibmer.dailyprophet.chat.models.Conversations;
import net.ibmer.dailyprophet.chat.models.DirectMessage;
import net.ibmer.dailyprophet.chat.models.MessageStatus;
import net.ibmer.dailyprophet.chat.repositories.ConversationsRepository;
import net.ibmer.dailyprophet.chat.repositories.DirectMessageRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChatService {

    private final ConversationsRepository conversationRepository;
    private final DirectMessageRepository messageRepository;

    public static String buildConversationKey(String userA, String userB) {
        List<String> pair = List.of(userA, userB);
        return pair.stream().sorted().reduce((a, b) -> a + ":" + b).orElseThrow();
    }

    public Conversations getOrCreateConversation(String sender, String recipient) {
        String key = buildConversationKey(sender, recipient);
        return conversationRepository.findByConversationKey(key)
                .orElseGet(() -> {
                    List<String> participants = List.of(sender, recipient);
                    Conversations created = Conversations.builder()
                            .conversationKey(key)
                            .participants(participants)
                            .lastMessageAt(Instant.now())
                            .build();
                    return conversationRepository.save(created);
                });
    }

    public DirectMessage saveMessageAndUpdateConversation(DirectMessage message) {
        String clientId = message.getClientId();
        Instant now = Instant.now();
        Conversations conversation = getOrCreateConversation(
                message.getSenderUsername(),
                message.getRecipientUsername()
        );

        message.setConversationId(conversation.getId());
        message.setTimestamp(now);
        message.setStatus(MessageStatus.SENT.getName());

        DirectMessage saved = messageRepository.save(message);
        // Re-attach @Transient clientId so the sender matches the exact optimistic bubble
        saved.setClientId(clientId);

        conversation.setLastMessageId(saved.getId());
        conversation.setLastMessageContent(saved.getContent());
        conversation.setLastMessageSender(saved.getSenderUsername());
        conversation.setLastMessageType(saved.getMessageType());
        conversation.setLastMessageStatus(MessageStatus.SENT.getName ());
        conversation.setLastMessageAt(now);
        conversationRepository.save(conversation);

        return saved;
    }

    public Optional<MessageStatusEvent> markDelivered(String messageId, String clientId) {
        if (messageId == null || messageId.isBlank()) {
            return Optional.empty();
        }

        return messageRepository.findById(messageId)
                .filter(msg -> msg.getStatus() == null || msg.getStatus ().equals (MessageStatus.SENT.getName ()))
                .map(msg -> {
                    msg.setStatus(MessageStatus.DELIVERED.getName ());
                    messageRepository.save(msg);

                    if (msg.getConversationId() != null) {
                        conversationRepository.findById(msg.getConversationId()).ifPresent(conv -> {
                            if (msg.getId().equals(conv.getLastMessageId())
                                    && ! Objects.equals (conv.getLastMessageStatus (), MessageStatus.SEEN.getName ())) {
                                conv.setLastMessageStatus(MessageStatus.DELIVERED.getName ());
                                conversationRepository.save(conv);
                            }
                        });
                    }

                    return MessageStatusEvent.builder()
                            .messageId(msg.getId())
                            .clientId(clientId)
                            .conversationId(msg.getConversationId())
                            .senderUsername(msg.getSenderUsername())
                            .recipientUsername(msg.getRecipientUsername())
                            .status(MessageStatus.DELIVERED.getName ())
                            .build();
                });
    }

    public List<MessageStatusEvent> deliverPendingForRecipient(String recipientUsername) {
        if (recipientUsername == null || recipientUsername.isBlank()) {
            return Collections.emptyList();
        }

        List<DirectMessage> pending = messageRepository.findUndeliveredForRecipient(recipientUsername);
        if (pending.isEmpty()) {
            return Collections.emptyList();
        }

        pending.forEach(msg -> msg.setStatus(MessageStatus.DELIVERED.getName ()));
        messageRepository.saveAll(pending);

        // Batch-update lastMessageStatus on affected conversations
        Set<String> deliveredIds = pending.stream()
                .map(DirectMessage::getId)
                .collect(Collectors.toSet());
        Set<String> convIds = pending.stream()
                .map(DirectMessage::getConversationId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        if (!convIds.isEmpty()) {
            List<Conversations> toUpdate = new ArrayList<>();
            for (Conversations conv : conversationRepository.findAllById(convIds)) {
                if (conv.getLastMessageId() != null
                        && deliveredIds.contains(conv.getLastMessageId())
                        && ! Objects.equals (conv.getLastMessageStatus (), MessageStatus.SEEN.getName ())) {
                    conv.setLastMessageStatus(MessageStatus.DELIVERED.getName ());
                    toUpdate.add(conv);
                }
            }
            if (!toUpdate.isEmpty()) {
                conversationRepository.saveAll(toUpdate);
            }
        }

        // Emit one DELIVERED event per unique sender
        return pending.stream()
                .map(DirectMessage::getSenderUsername)
                .filter(Objects::nonNull)
                .distinct()
                .map(sender -> MessageStatusEvent.builder()
                        .senderUsername(sender)
                        .recipientUsername(recipientUsername)
                        .status(MessageStatus.DELIVERED.getName ())
                        .build())
                .toList();
    }

    public Optional<MessageStatusEvent> markConversationSeen(String senderUsername, String recipientUsername) {
        if (senderUsername == null || senderUsername.isBlank()
                || recipientUsername == null || recipientUsername.isBlank()) {
            return Optional.empty();
        }

        String key = buildConversationKey(senderUsername, recipientUsername);
        return conversationRepository.findByConversationKey(key).flatMap(conv -> {
            List<DirectMessage> unseen =
                    messageRepository.findUnseenInConversation(conv.getId(), senderUsername);

            if (unseen.isEmpty()) {
                return Optional.empty();
            }

            unseen.forEach(msg -> msg.setStatus(MessageStatus.SEEN.getName ()));
            messageRepository.saveAll(unseen);

            if (senderUsername.equals(conv.getLastMessageSender())
                    && ! Objects.equals (conv.getLastMessageStatus (), MessageStatus.SEEN.getName ())) {
                conv.setLastMessageStatus(MessageStatus.SEEN.getName ());
                conversationRepository.save(conv);
            }

            return Optional.of(MessageStatusEvent.builder()
                    .conversationId(conv.getId())
                    .senderUsername(senderUsername)
                    .recipientUsername(recipientUsername)
                    .status(MessageStatus.SEEN.getName ())
                    .build());
        });
    }

    public List<DirectMessage> getHistory(String userA, String userB, Instant before, int limit) {
        String key = buildConversationKey(userA, userB);
        return conversationRepository.findByConversationKey(key)
                .map(conv -> {
                    PageRequest page = PageRequest.of(0, Math.clamp(limit, 1, 100));
                    List<DirectMessage> descMessages = (before == null)
                            ? messageRepository.findByConversationIdOrderByTimestampDesc(conv.getId(), page)
                            : messageRepository.findByConversationIdAndTimestampBeforeOrderByTimestampDesc(conv.getId(), before, page);
                    List<DirectMessage> ascMessages = new ArrayList<>(descMessages);
                    ascMessages.sort(Comparator.comparing(DirectMessage::getTimestamp));
                    return ascMessages;
                })
                .orElseGet(Collections::emptyList);
    }

    public List<Conversations> getInbox(String username) {
        return conversationRepository.findByParticipantsContainingOrderByLastMessageAtDesc(username);
    }
}
