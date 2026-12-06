package net.ibmer.dailyprophet.post.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Builder
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PostResponse {
    private UUID id;
    private String caption;
    private LocalDateTime timestamp;
    private UUID ownerId;
    private Boolean isDeleted;
    private Boolean isArchived;

    private Integer commentsCount;
    private Set<UUID> likedBy;
    private Set<UUID> sharedBy;
    private Set<UUID> savedBy;

    private LocalDateTime savedAt;

    private List<String> mediaUrls;
}