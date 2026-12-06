package net.ibmer.dailyprophet.post.mapper;

import lombok.RequiredArgsConstructor;
import net.ibmer.dailyprophet.post.dto.PostResponse;
import net.ibmer.dailyprophet.post.models.Post;
import net.ibmer.dailyprophet.post.models.SavedPost;
import net.ibmer.dailyprophet.user.models.User;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PostMapper {

    public PostResponse toPostResponse(Post post) {
        return PostResponse.builder()
                .id(post.getId())
                .caption(post.getCaption())
                .timestamp(post.getTimestamp())
                .isArchived(post.getIsArchived())
                .isDeleted(post.getIsDeleted())
                .ownerId(post.getOwner().getId ())
                .likedBy(post.getLikedBy() != null ? post.getLikedBy().stream().map(User::getId).collect(Collectors.toSet()) : Set.of())
                .sharedBy(post.getSharedBy() != null ? post.getSharedBy().stream().map(User::getId).collect(Collectors.toSet()) : Set.of())
                .savedBy(post.getSavedBy() != null ? post.getSavedBy().stream().map(SavedPost::getUser).map(User::getId).collect(Collectors.toSet()) : Set.of())
                .mediaUrls(post.getMediaUrls())
                .commentsCount(post.getComment() != null ? post.getComment().size() : 0)
                .build();
    }
}