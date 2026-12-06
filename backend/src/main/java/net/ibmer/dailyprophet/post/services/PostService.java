package net.ibmer.dailyprophet.post.services;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.ibmer.dailyprophet.exceptions.UnauthorizedException;
import net.ibmer.dailyprophet.post.dto.PostRequest;
import net.ibmer.dailyprophet.post.dto.PostResponse;
import net.ibmer.dailyprophet.post.mapper.PostMapper;
import net.ibmer.dailyprophet.post.models.Post;
import net.ibmer.dailyprophet.post.models.SavedPost;
import net.ibmer.dailyprophet.post.repositories.PostRepository;
import net.ibmer.dailyprophet.post.repositories.SavedPostRepository;
import net.ibmer.dailyprophet.shared.PageResponse;
import net.ibmer.dailyprophet.user.models.User;
import net.ibmer.dailyprophet.user.repositories.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PostService {
//    getAllPosts
//    getPostById
//    getAllPostByUser

//    getAllArchivedPosts
//    getAllPostsByMe

//    createPost
//    editPost
//    deletePost
//
//    likePost
//    unlikePost
//    savePost
//    unsavePost

    private final PostRepository postRepository;
    private final PostMapper postMapper;
    private final UserRepository userRepository;
    private final SavedPostRepository savedPostRepository;

    private PageResponse<PostResponse> getPostResponsePageResponse(int page, int size, User user, Boolean isArchived) {
        if (size <1 || size > 20)
            throw new IllegalArgumentException("Size should be between 1 and 20");

        Pageable pageable = PageRequest.of(page, size);

//        Page<Post> posts= postRepository.findAllByOwnerAndIsArchivedAndIsDeleted(user, isArchived, false, pageable);
        Page<Post> posts= postRepository.findAllByOwnerAndIsArchivedAndIsDeletedOrderByTimestampDesc(user, isArchived, false, pageable);

        List<PostResponse> postResponses = posts.stream().map(postMapper::toPostResponse).toList();

        return PageResponse.<PostResponse>builder()
                .content(postResponses)
                .size(size)
                .page(page)
                .first(posts.isFirst())
                .last(posts.isLast())
                .totalElements(posts.getTotalElements())
                .totalPages(posts.getTotalPages())
                .build();
    }

    public PageResponse<PostResponse> getAllPosts(int page, int size ){
        if (size < 1 || size > 50) {
            throw new IllegalArgumentException("Page size must be between 1 and 50");
        }
        Pageable pageable = PageRequest.of(page, size, Sort.by("timestamp").descending());
        Page<Post> posts = postRepository.findAllByIsArchivedAndIsDeleted(false, false, pageable);
        List<PostResponse> postResponses = posts.stream().map(postMapper::toPostResponse).toList();

        return PageResponse.<PostResponse>builder()
                .content(postResponses)
                .size(size)
                .page(page)
                .first(posts.isFirst())
                .last(posts.isLast())
                .totalElements(posts.getTotalElements())
                .totalPages(posts.getTotalPages())
                .build();
    }

    public PostResponse getPostById(UUID postId){
        Post post = postRepository.findByIsArchivedAndIsDeletedAndId(false, false, postId).orElseThrow(()-> new NoSuchElementException("No Such Element exists."));
        return postMapper.toPostResponse(post);
    }

    public PageResponse<PostResponse> getAllPostsByUser(UUID userId, int page, int size){
        User user = userRepository.findById(userId).orElseThrow(()-> new NoSuchElementException("User Not Found"));

        return getPostResponsePageResponse(page, size, user, false);
    }

    public PageResponse<PostResponse> getAllPostsByMe(Authentication connectedUser, int page, int size){
        User user = (User) connectedUser.getPrincipal();

        if (user == null){
            throw new UnauthorizedException("No Authenticated User");
        }

        return getPostResponsePageResponse(page, size, user, false);
    }

    public PageResponse<PostResponse> getAllArchivedPosts(Authentication connectedUser, int page, int size){
        User user = (User) connectedUser.getPrincipal();

        if (user == null){
            throw new UnauthorizedException("No Authenticated User");
        }

        return getPostResponsePageResponse(page, size, user, true);
    }

    public PostResponse createPost(Authentication connectedUser, PostRequest postRequest){
        User user = (User) connectedUser.getPrincipal();

        if (user == null){
            throw new UnauthorizedException("No Authenticated User");
        }

        Post post = Post.builder()
                .mediaUrls(postRequest.mediaUrls())
                .caption(postRequest.caption() != null ? postRequest.caption() : "")
                .timestamp(LocalDateTime.now())
                .isArchived(false)
                .isDeleted(false)
                .owner(user)
                .build();

        post = postRepository.save(post);

        return postMapper.toPostResponse(post);
    }

    public PostResponse draftPost(Authentication connectedUser, PostRequest postRequest){
        User user = (User) connectedUser.getPrincipal();

        if (user == null){
            throw new UnauthorizedException("No Authenticated User");
        }

        Post post = Post.builder()
                .mediaUrls(postRequest.mediaUrls())
                .caption(postRequest.caption() != null ? postRequest.caption() : "")
                .timestamp(LocalDateTime.now())
                .isArchived(false)
                .isDeleted(false)
                .owner(user)
                .build();

        post = postRepository.save(post);

        return postMapper.toPostResponse(post);
    }

    public PostResponse editPost(Authentication authentication, PostRequest postRequest) {
        User user = (User) authentication.getPrincipal();
        if (user == null) {
            throw new UnauthorizedException("No Authenticated User");
        }

        Post post = postRepository.findByIdAndIsDeleted(postRequest.postId(), false)
                .orElseThrow(() -> new NoSuchElementException("Post with id %s not found".formatted(postRequest.postId())));

        if (!post.getOwner().getId().equals(user.getId())) {
            throw new UnauthorizedException("Editor is not the author of this post");
        }

        if (postRequest.caption() != null) {
            post.setCaption(postRequest.caption());
        }
        if (postRequest.mediaUrls() != null) {
            post.setMediaUrls(postRequest.mediaUrls());
        }

        post = postRepository.save(post);
        return postMapper.toPostResponse(post);
    }

    public void deletePost(Authentication authentication, UUID postId) {

        User user = (User) authentication.getPrincipal();
        if (user == null) {
            throw new UnauthorizedException("No Authenticated User");
        }

        Post post = postRepository.findByIdAndIsDeleted(postId, false)
                .orElseThrow(() -> new NoSuchElementException("Post with id %s not found".formatted(postId)));

        if (!post.getOwner().getId().equals(user.getId())) {
            throw new UnauthorizedException("Remover is not the author of this post");
        }

        postRepository.delete(post);
      }

    @Transactional
    public void likePost(Authentication authentication, UUID postId) {
        User user = (User) authentication.getPrincipal();
        if (user == null) {
            throw new UnauthorizedException("No Authenticated User");
        }

        Post post = postRepository.findByIsArchivedAndIsDeletedAndId(false, false, postId)
                .orElseThrow(() -> new NoSuchElementException("Post not found"));

        if (!post.getLikedBy().contains(user)) {
            post.getLikedBy().add(user);
            postRepository.save(post);
        }
    }

    @Transactional
    public void unlikePost(Authentication authentication, UUID postId) {

        User user = (User) authentication.getPrincipal();

        if (user == null) {
            throw new UnauthorizedException("No Authenticated User");
        }

        Post post = postRepository
                .findByIsArchivedAndIsDeletedAndId(false, false, postId)
                .orElseThrow(() -> new NoSuchElementException("Post not found"));

        log.info("Unliking post={}, user={}", postId, user.getId());

        boolean removed = post.getLikedBy()
                .removeIf(likedUser ->
                        likedUser.getId().equals(user.getId())
                );

        if (removed) {
            log.info("Post unliked successfully: {}", postId);
        } else {
            log.info("User had not liked this post: {}", postId);
        }
    }

    @Transactional
    public void savePost(Authentication authentication, UUID postId) {
        User user = (User) authentication.getPrincipal();
        if (user == null) {
            throw new UnauthorizedException("No Authenticated User");
        }

        Post post = postRepository.findByIsArchivedAndIsDeletedAndId(false, false, postId)
                .orElseThrow(() -> new NoSuchElementException("Post not found"));

        if (savedPostRepository.existsByUserIdAndPostId(user.getId(), post.getId())) {
            return; // Already saved
        }

        SavedPost savedPost = SavedPost.builder()
                .user(user)
                .post(post)
                .build(); // savedAt is populated automatically by @CreationTimestamp

        savedPostRepository.save(savedPost);
    }

    @Transactional
    public void unsavePost(Authentication authentication, UUID postId) {
        User user = (User) authentication.getPrincipal();
        if (user == null) {
            throw new UnauthorizedException("No Authenticated User");
        }

        Post post = postRepository.findByIsArchivedAndIsDeletedAndId(false, false, postId)
                .orElseThrow(() -> new NoSuchElementException("Post not found"));

        boolean removed = savedPostRepository.deleteByUserIdAndPostId(user.getId(), postId);

        if (removed) {
            log.info("Post unsaved successfully: {}", postId);
        } else {
            log.info("User had not saved this post: {}", postId);
        }
    }

    @Transactional
    public PageResponse<PostResponse> getAllSavedPosts(Authentication connectedUser, int page, int size){
        User principalUser = (User) connectedUser.getPrincipal();
        if (principalUser == null){
            throw new UnauthorizedException("No Authenticated User");
        }

        User user = userRepository.findById(principalUser.getId()).orElseThrow(
                () -> new NoSuchElementException("User not Found")
        );

        if (size <1 || size > 20)
            throw new IllegalArgumentException("Size should be between 1 and 20");

        Pageable pageable = PageRequest.of(page, size);

//        Page<Post> posts= postRepository.findAllByOwnerAndIsArchivedAndIsDeleted(user, isArchived, false, pageable);
//        Page<Post> posts= postRepository.findAllSavedPostsForUser(user.getId(), pageable);

        Page<SavedPost> savedPosts= savedPostRepository.findByUserIdOrderBySavedAtDesc(user.getId(), pageable);
        Page<PostResponse> postResponses = savedPosts.map(savedPost -> {
            PostResponse response = postMapper.toPostResponse(savedPost.getPost());
            response.setSavedAt(savedPost.getSavedAt());
            return response;
        });
//        List<PostResponse> postResponses = savedPosts.getContent()
//                .stream()
//                .map(savedPost -> postMapper.toPostResponse(savedPost.getPost()))
//                .toList();
//
//        postResponses.forEach(
//                postResponse -> {
//                    LocalDateTime savedAt = savedPosts.stream().filter (
//                            savedPost ->
//                                    savedPost.getId ().equals (postResponse.getId ())
//                    ).findFirst ().get ().getSavedAt ();
//                    postResponse.setSavedAt(savedAt);
//                }
//        );

        return PageResponse.<PostResponse>builder()
                .content(postResponses.getContent ())
                .size(size)
                .page(page)
                .first(postResponses.isFirst())
                .last(postResponses.isLast())
                .totalElements(postResponses.getTotalElements())
                .totalPages(postResponses.getTotalPages())
                .build();
    }
}
