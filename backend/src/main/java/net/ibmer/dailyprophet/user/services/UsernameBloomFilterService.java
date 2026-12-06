package net.ibmer.dailyprophet.user.services;

import com.google.common.hash.BloomFilter;
import com.google.common.hash.Funnels;
import net.ibmer.dailyprophet.user.models.User;
import net.ibmer.dailyprophet.user.repositories.UserRepository;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Service
public class UsernameBloomFilterService {

    private BloomFilter<String> usernameFilter;
    private final UserRepository userRepository;

    public UsernameBloomFilterService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @PostConstruct
    public void init() {
        usernameFilter = BloomFilter.create(
                Funnels.stringFunnel(StandardCharsets.UTF_8),
                100_000,
                0.01
        );

        List<String> usernames = userRepository.findAllUsernames();
        for (String handle : usernames) {
            String normalized = handle.trim().toLowerCase();
            if (!normalized.isEmpty()) {
                usernameFilter.put(normalized);
            }
        }
        System.out.println("Bloom Filter initialized with " + usernames.size() + " usernames.");
    }

    public boolean isUsernameTaken(String username) {
        if (username == null || username.trim().isEmpty()) return true;
        return usernameFilter.mightContain(username.trim().toLowerCase());
    }

    public void addUsername(String username) {
        if (username != null && !username.trim().isEmpty()) {
            usernameFilter.put(username.trim().toLowerCase());
        }
    }
}