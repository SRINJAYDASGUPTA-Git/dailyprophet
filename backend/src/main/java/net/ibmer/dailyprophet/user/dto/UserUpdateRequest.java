package net.ibmer.dailyprophet.user.dto;

public record UserUpdateRequest(
        String name,
        String imageUrl,
        String username,
        String bio
) {
}
