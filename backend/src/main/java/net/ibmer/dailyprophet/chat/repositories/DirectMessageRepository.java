package net.ibmer.dailyprophet.chat.repositories;

import net.ibmer.dailyprophet.chat.models.DirectMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.Instant;
import java.util.List;

public interface DirectMessageRepository extends MongoRepository<DirectMessage, String> {
    List<DirectMessage> findByConversationIdOrderByTimestampDesc(String conversationId, Pageable pageable);

    List<DirectMessage> findByConversationIdAndTimestampBeforeOrderByTimestampDesc(
            String conversationId,
            Instant before,
            Pageable pageable
    );
}