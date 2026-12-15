package net.ibmer.dailyprophet.chat.repositories;

import net.ibmer.dailyprophet.chat.models.ChatNotification;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface ChatNotificationRepository extends MongoRepository<ChatNotification, String> {

    List<ChatNotification> findByRecipientUsernameAndReadFalseOrderByTimestampDesc(
            String recipientUsername
    );

    Optional<ChatNotification> findByRecipientUsernameAndSenderUsernameAndReadFalse(
            String recipientUsername,
            String senderUsername
    );

    List<ChatNotification> findByRecipientUsernameAndReadFalseAndNotifiedFalse(
            String recipientUsername
    );
}
