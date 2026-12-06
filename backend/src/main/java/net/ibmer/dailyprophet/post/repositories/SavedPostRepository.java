package net.ibmer.dailyprophet.post.repositories;

import net.ibmer.dailyprophet.post.models.SavedPost;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SavedPostRepository extends JpaRepository<SavedPost, UUID> {
    boolean existsByUserIdAndPostId(UUID userId, UUID postId);
    boolean deleteByUserIdAndPostId(UUID userId, UUID postId);
    @EntityGraph(attributePaths = {"post", "post.owner"})
    Page<SavedPost> findByUserIdOrderBySavedAtDesc(UUID userId, Pageable pageable);
}