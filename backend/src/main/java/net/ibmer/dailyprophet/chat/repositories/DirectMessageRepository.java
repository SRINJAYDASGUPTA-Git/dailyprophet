package net.ibmer.dailyprophet.chat.repositories;

import net.ibmer.dailyprophet.chat.models.DirectMessage;
import org.springframework.data.mongodb.repository.Aggregation;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface DirectMessageRepository extends MongoRepository<DirectMessage, String> {
    List<DirectMessage> findBySenderUsernameAndRecipientUsernameOrderByTimestampAsc(String sender, String recipient);

    @Aggregation(pipeline = {
            "{ $match: { $or: [ { senderUsername: ?0 }, { recipientUsername: ?0 } ] } }",
            "{ $sort: { timestamp: -1, _id: -1 } }",
            "{ $addFields: { peerUsername: { $cond: [ { $eq: [ '$senderUsername', ?0 ] }, '$recipientUsername', '$senderUsername' ] } } }",
            "{ $group: { _id: '$peerUsername', lastMessage: { $first: '$$ROOT' } } }",
            "{ $replaceRoot: { newRoot: '$lastMessage' } }",
            "{ $sort: { timestamp: -1, _id: -1 } }"
    })
    List<DirectMessage> findLatestMessagePerConversation(String username);
}