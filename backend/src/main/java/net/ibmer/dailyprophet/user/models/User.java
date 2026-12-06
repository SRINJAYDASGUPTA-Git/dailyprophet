package net.ibmer.dailyprophet.user.models;

import jakarta.persistence.*;
import lombok.*;
import net.ibmer.dailyprophet.comments.models.Comment;
import net.ibmer.dailyprophet.house.models.House;
import net.ibmer.dailyprophet.patronus.models.Patronus;
import net.ibmer.dailyprophet.post.models.Post;
import net.ibmer.dailyprophet.post.models.SavedPost;
import net.ibmer.dailyprophet.wand.models.Wand;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.security.Principal;
import java.util.*;

@Entity
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Getter
@Setter
@Table(name = "users")
public class User implements UserDetails, Principal {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    private String name;

    @Column(unique = true)
    private String email;

    @Column(unique = true)
    private String username;

    @Column(columnDefinition = "TEXT")
    private String bio;

    private String password;
    private String imageUrl;
    private Boolean accountLocked;
    private Boolean enabled;

    @ManyToMany
    @JoinTable(
            name = "user_followers",
            joinColumns = @JoinColumn(name = "following_id"),
            inverseJoinColumns = @JoinColumn(name = "follower_id")
    )
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @Builder.Default
    private Set<User> followers = new HashSet<>();

    @ManyToMany(mappedBy = "followers")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @Builder.Default
    private Set<User> following = new HashSet<>();

    @ManyToOne
    private Wand wand;

    @ManyToOne
    private House house;

    @ManyToOne
    private Patronus patronus;

    @OneToMany(mappedBy = "owner")
    private List<Post> posts;

    @ManyToMany(mappedBy = "likedBy")
    private List<Post> likedPosts;

    @OneToMany(mappedBy = "author")
    private List<Comment> comments;

    @ManyToMany(mappedBy = "likedBy")
    private List<Comment> likedComments;

    @ManyToMany(mappedBy = "sharedBy")
    private List<Post> sharedPosts;

    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private Set<SavedPost> savedPosts = new HashSet<>();

    @ManyToMany(fetch = FetchType.EAGER)
    private List<Role> roles;

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        // The user's authorities are now derived from their memberships
        return this.roles.stream()
                .map(role -> new SimpleGrantedAuthority(role.getName()))
                .toList();
    }

    @Override
    public String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return username;
    }

    @Override
    public String getName() {
        return name;
    }

    @Override
    public boolean isAccountNonLocked() { return !accountLocked; }

    @Override
    public boolean isEnabled() { return enabled; }
}
