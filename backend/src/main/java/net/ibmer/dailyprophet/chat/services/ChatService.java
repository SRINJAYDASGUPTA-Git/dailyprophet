package net.ibmer.dailyprophet.chat.services;

import lombok.RequiredArgsConstructor;
import net.ibmer.dailyprophet.chat.models.Conversations;
import net.ibmer.dailyprophet.chat.models.DirectMessage;
import net.ibmer.dailyprophet.chat.repositories.ConversationsRepository;
import net.ibmer.dailyprophet.chat.repositories.DirectMessageRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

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
        Instant now = Instant.now();
        Conversations conversation = getOrCreateConversation(
                message.getSenderUsername(),
                message.getRecipientUsername()
        );

        message.setConversationId(conversation.getId());
        message.setTimestamp(now);
        DirectMessage saved = messageRepository.save(message);

        conversation.setLastMessageContent(saved.getContent());
        conversation.setLastMessageSender(saved.getSenderUsername());
        conversation.setLastMessageType(saved.getMessageType());
        conversation.setLastMessageAt(now);
        conversationRepository.save(conversation);

        return saved;
    }

    public List<DirectMessage> getHistory(String userA, String userB, Instant before, int limit) {
        String key = buildConversationKey(userA, userB);
        return conversationRepository.findByConversationKey(key)
                .map(conv -> {
                    PageRequest page = PageRequest.of(0, Math.clamp (limit, 1, 100));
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