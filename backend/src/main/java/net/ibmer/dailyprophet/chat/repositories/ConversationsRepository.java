package net.ibmer.dailyprophet.chat.repositories;

import net.ibmer.dailyprophet.chat.models.Conversations;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface ConversationsRepository extends MongoRepository<Conversations, String> {
    Optional<Conversations> findByConversationKey(String conversationKey);

    List<Conversations> findByParticipantsContainingOrderByLastMessageAtDesc(String username);
}