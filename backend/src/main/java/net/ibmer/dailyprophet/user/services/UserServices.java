package net.ibmer.dailyprophet.user.services;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import net.ibmer.dailyprophet.exceptions.UnauthorizedException;
import net.ibmer.dailyprophet.house.models.House;
import net.ibmer.dailyprophet.house.repositories.HouseRepo;
import net.ibmer.dailyprophet.patronus.models.Patronus;
import net.ibmer.dailyprophet.patronus.repositories.PatronusRepo;
import net.ibmer.dailyprophet.user.dto.*;
import net.ibmer.dailyprophet.user.mappers.UserMapper;
import net.ibmer.dailyprophet.user.models.User;
import net.ibmer.dailyprophet.user.repositories.UserRepository;
import net.ibmer.dailyprophet.wand.models.Wand;
import net.ibmer.dailyprophet.wand.repositories.WandRepo;
import org.apache.coyote.BadRequestException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class UserServices {
    private final UsernameBloomFilterService usernameBloomFilterService;
    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final HouseRepo houseRepository;

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;

    private static final String PROFILE_URL = "https://www.harrypotter.com/profile/";
    private static final Pattern NEXT_DATA_PATTERN = Pattern.compile(
            "<script[^>]*id=[\"']__NEXT_DATA__[\"'][^>]*>([\\s\\S]*?)</script>",
            Pattern.CASE_INSENSITIVE
    );
    private final WandRepo wandRepo;
    private final PatronusRepo patronusRepo;

    private static final String USERNAME_REGEX = "^[a-zA-Z0-9._]{3,30}$";

    @Transactional
    public List<UserLeanResponse> searchUsers(String rawQuery, int limit) {
        if (rawQuery == null) {
            return Collections.emptyList ();
        }

        String clean = rawQuery.trim ().replaceFirst ("^@+", "").toLowerCase ();
        if (clean.isEmpty ()) {
            return Collections.emptyList ();
        }

        // Escape LIKE wildcards so typing "%" or "_" doesn't dump the whole table
        String escaped = clean
                .replace ("!", "!!")
                .replace ("%", "!%")
                .replace ("_", "!_");

        int safeLimit = Math.clamp (limit, 1, 20);

        return userRepository.quickSearchUsers (
                clean,
                escaped + "%",
                "%" + escaped + "%",
                PageRequest.of (0, safeLimit)
        );
    }

    @Transactional
    public UserFullResponse getCurrentUser(Authentication connectedUser) {
        if (connectedUser == null || !(connectedUser.getPrincipal() instanceof User principal)) {
            throw new UnauthorizedException("Login Please");
        }

        User managedUser = userRepository.findById(principal.getId())
                .orElseThrow(() -> new UnauthorizedException("User not found"));

        return userMapper.toUserFullResponse(managedUser);
    }

    @Transactional
    public boolean isUsernameAvailable(String rawUsername) {
        if (rawUsername == null) {
            return false;
        }

        String normalized = rawUsername.trim().toLowerCase();
        if (!normalized.matches(USERNAME_REGEX)) {
            return false;
        }

        // Fast path: Bloom filter says definitely not present -> skip PostgreSQL
        if (!usernameBloomFilterService.isUsernameTaken(normalized)) {
            return true;
        }

        // Slow path: confirm against DB (handles 1% false positives & old renamed handles)
        return !userRepository.existsByUsernameIgnoreCase(normalized);
    }

    @Transactional
    public UserFullResponse updateCurrentUser(
            Authentication authentication,
            UserUpdateRequest request
    ) {
        User principal = (User) authentication.getPrincipal();
        if (principal == null){
                throw new UnauthorizedException("Login Please");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (request.name() != null && !request.name().isBlank()) {
            user.setName(request.name().trim());
        }

        String newlyClaimedUsername = null;
        if (request.username() != null && !request.username().isBlank()) {
            String nextUsername = request.username().trim();
            if (!nextUsername.equalsIgnoreCase(user.getUsername())) {
                if (!nextUsername.matches(USERNAME_REGEX)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid username format.");
                }
                if (!isUsernameAvailable(nextUsername)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Username is already taken.");
                }
                user.setUsername(nextUsername);
                newlyClaimedUsername = nextUsername;
            }
        }

        if (request.bio() != null) {
            String cleanedBio = request.bio().trim();
            if (cleanedBio.length() > 300) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bio cannot exceed 300 characters.");
            }
            user.setBio(cleanedBio);
        }

        user.setImageUrl(
                request.imageUrl() != null && !request.imageUrl().isBlank()
                        ? request.imageUrl().trim()
                        : null
        );

        User saved = userRepository.save(user);

        // Add to Bloom filter only after the DB transaction actually commits
        if (newlyClaimedUsername != null) {
            final String handleToAdd = newlyClaimedUsername;
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    usernameBloomFilterService.addUsername(handleToAdd);
                }
            });
        }

        return userMapper.toUserFullResponse(saved);
    }

    @Transactional
    public void followUser(Authentication connectedUser, UUID toFollow){
        User principalUser = (User) connectedUser.getPrincipal();
        
        if(principalUser == null){
            throw new UnauthorizedException("Login Please");
        }
        
        User me = userRepository.findById (principalUser.getId ()).orElseThrow (
                () -> new NoSuchElementException ("User not found")
        );

        User toFollowUser = userRepository.findById(toFollow).orElseThrow(()-> new NoSuchElementException("User Not Found"));

        if(toFollowUser.getFollowers().add(me)){
            userRepository.save(toFollowUser);
        }

        if(me.getFollowing().add(toFollowUser)){
            userRepository.save(me);
        }
    }

    @Transactional
    public void removeFollower(Authentication connectedUser, UUID toRemove) {
        User principalUser = (User) connectedUser.getPrincipal();

        if(principalUser == null){
            throw new UnauthorizedException("Login Please");
        }

        User me = userRepository.findById (principalUser.getId ()).orElseThrow (
                () -> new NoSuchElementException ("User not found")
        );

        User toRemoveUser = userRepository.findById(toRemove).orElseThrow(()-> new NoSuchElementException("User Not Found"));

        if(toRemoveUser.getFollowing().remove(me)){
            userRepository.save(toRemoveUser);
        }

        if(me.getFollowers().remove(toRemoveUser)){
            userRepository.save(me);
        }
    }

    @Transactional
    public void unfollowUser(Authentication connectedUser, UUID toRemove) {
        User principalUser = (User) connectedUser.getPrincipal();

        if(principalUser == null){
            throw new UnauthorizedException("Login Please");
        }

        User me = userRepository.findById (principalUser.getId ()).orElseThrow (
                () -> new NoSuchElementException ("User not found")
        );

        User toRemoveUser = userRepository.findById(toRemove).orElseThrow(()-> new NoSuchElementException("User Not Found"));

        if(toRemoveUser.getFollowers().remove(me)){
            userRepository.save(toRemoveUser);
        }

        if(me.getFollowing().remove(toRemoveUser)){
            userRepository.save(me);
        }
    }

    public WizardingWorldProfile fetchWizardingWorldProfile(String uid) {
        String url = PROFILE_URL
                + URLEncoder.encode(uid, StandardCharsets.UTF_8)
                + "?_=" + System.currentTimeMillis();
    
        HttpHeaders headers = new HttpHeaders();
        headers.setCacheControl(CacheControl.noCache());
        headers.setPragma("no-cache");
        headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
        headers.set("Pragma", "no-cache");

        HttpEntity<Void> entity = new HttpEntity<>(headers);

        ResponseEntity<String> response = restTemplate.exchange(
                url,
                HttpMethod.GET,
                entity,
                String.class
        );

        System.out.println("Upstream status: " + response.getStatusCode());
        System.out.println("Upstream Date: " +
                response.getHeaders().getFirst("Date"));
        System.out.println("Upstream Age: " +
                response.getHeaders().getFirst("Age"));
        System.out.println("Upstream Cache-Control: " +
                response.getHeaders().getFirst("Cache-Control"));
        System.out.println("Upstream ETag: " +
                response.getHeaders().getFirst("ETag"));

        if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
            throw new RuntimeException("Profile request failed: HTTP " + response.getStatusCode());
        }

        Matcher matcher = NEXT_DATA_PATTERN.matcher(response.getBody());
        if (!matcher.find()) {
            throw new RuntimeException("Could not find __NEXT_DATA__ in the profile page.");
        }

        try {
            JsonNode nextData = objectMapper.readTree(matcher.group(1));
            JsonNode pageProps = nextData.path("props").path("pageProps");
            JsonNode profile = pageProps.path("publicUserData");

            if (profile.isMissingNode() || profile.isNull()) {
                throw new RuntimeException("No public profile data found for this UID.");
            }

            return normalizeProfile(uid, profile, pageProps);
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse profile data: " + e.getMessage(), e);
        }
    }

    @Transactional
    public UserFullResponse linkWizardingWorldAccount(Authentication connectedUser, WizardingWorldProfile profile){
        User principalUser = (User) connectedUser.getPrincipal();

        if (principalUser == null){
            throw new UnauthorizedException("Please login");
        }

        User user = userRepository.findById(principalUser.getId()).orElseThrow(
                () -> new NoSuchElementException("User not found in database")
        );

        House house = houseRepository.findById (profile.house ()).orElseThrow (
                () -> new NoSuchElementException ("House not found")
        );

        Wand wand = wandRepo.findById (profile.wand ().imageKey ()+profile.wand ().core ()).orElseThrow (
                () -> new NoSuchElementException ("Wand Not Found")
        );

        Patronus patronus = patronusRepo.findById (profile.patronus ().name ()).orElseThrow (
                () -> new NoSuchElementException ("Patronus Not Found")
        );

        user.setHouse (house);
        user.setWand (wand);
        user.setPatronus (patronus);
        user.setImageUrl (profile.avatarUrl ());

        userRepository.save (user);

        return userMapper.toUserFullResponse (user);
    }

    private WizardingWorldProfile normalizeProfile(String uid, JsonNode profile, JsonNode pageProps) {
        JsonNode rootContent = pageProps.path("rootContent");
        JsonNode wandData = rootContent.path("wandData");
        JsonNode patronusImages = rootContent.path("patronusImages");
        JsonNode wand = profile.path("wand");

        String displayName = (profile.path("givenName").asText("") + " " + profile.path("familyName").asText("")).trim();
        String profileUrl = PROFILE_URL + URLEncoder.encode(uid, StandardCharsets.UTF_8);

        return new WizardingWorldProfile(
                uid,
                profileUrl,
                displayName.isEmpty() ? null : displayName,
                getTextOrNull(profile, "hogwartsHouse"),
                getTextOrNull(profile, "avatarUrl"),
                new PatronusDto (
                        getTextOrNull(profile, "patronusName"),
                        getPatronusImage(profile, patronusImages)
                ),
                extractWandData(wand, wandData)
        );
    }

    private WandDto extractWandData(JsonNode wand, JsonNode wandData) {
        String woodKey = getTextOrNull(wand, "wood");
        String coreKey = getTextOrNull(wand, "core");
        String lengthKey = getTextOrNull(wand, "length");
        String flexKey = getTextOrNull(wand, "flexibility");

        String woodTitle = getNestedText(wandData, "woodList", woodKey, "title", woodKey);
        String coreTitle = getNestedText(wandData, "coreList", coreKey, "title", coreKey);
        String lengthTitle = getNestedText(wandData, "lengthList", lengthKey, "title", lengthKey);
        String flexTitle = getNestedText(wandData, "flexibilityList", flexKey, "title", flexKey);

        String imageKey = null;
        String imageUrl = null;

        if (woodKey != null && lengthKey != null && flexKey != null) {
            String woodType = getNestedText(wandData, "woodList", woodKey, "type", null);
            String lengthType = getNestedText(wandData, "lengthList", lengthKey, "type", null);
            String flexType = getNestedText(wandData, "flexibilityList", flexKey, "type", null);

            if (woodType != null && lengthType != null && flexType != null) {
                imageKey = String.format("wand-%s-%s-%s_handle", woodType, lengthType, flexType);
                imageUrl = getNestedText(wandData, "images", imageKey, "displayImage", null);
            }
        }

        return new WandDto(woodTitle, coreTitle, lengthTitle, flexTitle, imageKey, imageUrl);
    }

    private String getPatronusImage(JsonNode profile, JsonNode patronusImages) {
        String filename = getTextOrNull(profile, "patronusFilename");
        if (filename != null && !patronusImages.isMissingNode()) {
            String target = filename.replace(".png", "");
            for (JsonNode item : patronusImages) {
                String logo = getTextOrNull(item, "roundDisplayLogo");
                if (logo != null && logo.contains(target)) return logo;
            }
        }

        String name = getTextOrNull(profile, "patronusName");
        if (name != null && !patronusImages.isMissingNode()) {
            String targetName = name.toLowerCase();
            for (JsonNode item : patronusImages) {
                String itemName = getTextOrNull(item, "name");
                if (itemName != null && itemName.toLowerCase().equals(targetName)) {
                    return getTextOrNull(item, "roundDisplayLogo");
                }
            }
        }
        return null;
    }

    private String getTextOrNull(JsonNode node, String field) {
        return node.hasNonNull(field) ? node.get(field).asText() : null;
    }

    private String getNestedText(JsonNode root, String list, String key, String field, String fallback) {
        if (key == null) return fallback;
        JsonNode target = root.path(list).path(key);
        return target.hasNonNull(field) ? target.get(field).asText() : fallback;
    }

    public UserFullResponse findById(UUID userId) {
        User user = userRepository.findById (userId).orElseThrow (
                ()->new NoSuchElementException ("User not found")
        );
        return userMapper.toUserFullResponse (user);
    }

    public UserLeanResponse getLeanUser(UUID userId) {
        User user = userRepository.findById(userId).orElseThrow(
                ()->new NoSuchElementException ("User not found")
        );

        return userMapper.toUserLeanResponse(user);

    }
}
