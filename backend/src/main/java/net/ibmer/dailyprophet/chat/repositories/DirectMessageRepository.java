package net.ibmer.dailyprophet.chat.repositories;

import net.ibmer.dailyprophet.chat.models.DirectMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

import java.time.Instant;
import java.util.List;

public interface DirectMessageRepository extends MongoRepository<DirectMessage, String> {
    List<DirectMessage> findByConversationIdOrderByTimestampDesc(String conversationId, Pageable pageable);

    List<DirectMessage> findByConversationIdAndTimestampBeforeOrderByTimestampDesc(
            String conversationId,
            Instant before,
            Pageable pageable
    );

    @Query("{ 'conversationId': ?0, 'senderUsername': ?1, 'status': { $ne: 'Seen' } }")
    List<DirectMessage> findUnseenInConversation(String conversationId, String senderUsername);

    @Query("{ 'recipientUsername': ?0, $or: [ { 'status': 'Sent' }, { 'status': null } ] }")
    List<DirectMessage> findUndeliveredForRecipient(String recipientUsername);
}
