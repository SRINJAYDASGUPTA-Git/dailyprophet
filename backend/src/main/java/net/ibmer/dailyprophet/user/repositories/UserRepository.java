package net.ibmer.dailyprophet.user.repositories;

import net.ibmer.dailyprophet.user.dto.UserLeanResponse;
import net.ibmer.dailyprophet.user.models.User;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByUsername(String username);

    @Query("""
    SELECT new net.ibmer.dailyprophet.user.dto.UserLeanResponse(
        u.id,
        u.name,
        u.username,
        u.imageUrl,
        u.house.name
    )
    FROM User u
    WHERE u.enabled = true
      AND (u.accountLocked = false OR u.accountLocked IS NULL)
      AND (
          LOWER(u.username) LIKE :contains ESCAPE '!'
          OR LOWER(u.name) LIKE :contains ESCAPE '!'
      )
    ORDER BY
        CASE
            WHEN LOWER(u.username) = :exact THEN 0
            WHEN LOWER(u.username) LIKE :prefix ESCAPE '!' THEN 1
            WHEN LOWER(u.name) LIKE :prefix ESCAPE '!' THEN 2
            ELSE 3
        END,
        LOWER(u.username) ASC
""")
    List<UserLeanResponse> quickSearchUsers(
            @Param("exact") String exact,
            @Param("prefix") String prefix,
            @Param("contains") String contains,
            Pageable pageable
    );

    boolean existsByUsernameIgnoreCase(String nextUsername);

    @Query("SELECT u.username FROM User u WHERE u.username IS NOT NULL")
    List<String> findAllUsernames();
}

