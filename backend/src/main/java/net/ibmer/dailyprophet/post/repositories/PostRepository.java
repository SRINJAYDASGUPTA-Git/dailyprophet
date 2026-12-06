package net.ibmer.dailyprophet.post.repositories;

import net.ibmer.dailyprophet.post.models.Post;
import net.ibmer.dailyprophet.user.models.User;
import org.jspecify.annotations.NonNull;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface PostRepository extends JpaRepository<Post, UUID> {
    Page<Post> findAllByOwner(Pageable pageable, User owner);

    Optional<Post> findById(@NonNull UUID id);

    Page<Post> findAllByIsArchivedAndIsDeleted(boolean b, boolean b1, Pageable pageable);

    Optional<Post> findByIsArchivedAndIsDeletedAndId(boolean b, boolean b1, UUID postId);

    Page<Post> findAllByOwnerAndIsArchivedAndIsDeleted(User owner, Boolean isArchived, Boolean isDeleted, Pageable pageable);

    Optional<Post> findByIdAndIsDeleted(UUID id, Boolean isDeleted);

    Page<Post> findAllByOwnerAndIsArchivedAndIsDeletedOrderByTimestampDesc(User owner, Boolean isArchived, Boolean isDeleted,
                                                                           Pageable pageable);

    @Query(
            value = """
        SELECT DISTINCT p
        FROM Post p
        JOIN SavedPost sp ON sp.post.id = p.id AND sp.user.id = :userId
          AND (p.isDeleted = false OR p.isDeleted IS NULL)
          AND (p.isArchived = false OR p.isArchived IS NULL)
        ORDER BY p.timestamp DESC
        """,
            countQuery = """
        SELECT COUNT(DISTINCT p)
        FROM Post p
        JOIN p.savedBy u
        WHERE u.id = :userId
          AND (p.isDeleted = false OR p.isDeleted IS NULL)
          AND (p.isArchived = false OR p.isArchived IS NULL)
        """
    )
    Page<Post> findAllSavedPostsForUser(@Param("userId") UUID userId, Pageable pageable);
}
