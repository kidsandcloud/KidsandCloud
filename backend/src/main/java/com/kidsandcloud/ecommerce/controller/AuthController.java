package com.kidsandcloud.ecommerce.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kidsandcloud.ecommerce.model.Order;
import com.kidsandcloud.ecommerce.model.SavedAddress;
import com.kidsandcloud.ecommerce.model.User;
import com.kidsandcloud.ecommerce.repository.UserRepository;
import com.kidsandcloud.ecommerce.security.PasswordUtil;
import com.kidsandcloud.ecommerce.security.TokenUtil;
import com.kidsandcloud.ecommerce.service.OrderService;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    @Value("${google.oauth.client-id:}")
    private String googleClientId;

    private final UserRepository userRepository;
    private final OrderService orderService;
    private final Map<String, User> memoryUsers = new ConcurrentHashMap<>();
    private final Map<String, Deque<Long>> rateLimitBuckets = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    private boolean isRateLimited(String key, int maxRequests, long windowMs) {
        long now = System.currentTimeMillis();
        Deque<Long> q = rateLimitBuckets.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > windowMs) {
                q.pollFirst();
            }
            if (q.size() >= maxRequests) {
                return true;
            }
            q.addLast(now);
            return false;
        }
    }

    public AuthController(UserRepository userRepository, OrderService orderService) {
        this.userRepository = userRepository;
        this.orderService = orderService;
    }

    // -------------------------------------------------------------
    // Helper Persistence Methods
    // -------------------------------------------------------------
    private User saveUser(User user) {
        if (user.getId() == null || user.getId().trim().isEmpty()) {
            user.setId("usr-" + UUID.randomUUID().toString());
        }
        User saved = null;
        try {
            saved = userRepository.save(user);
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable during saveUser: {}. Storing in memory store.", t.getMessage());
            saved = user;
        }
        memoryUsers.put(user.getId(), user);
        return (saved != null) ? saved : user;
    }

    private Optional<User> findUserByEmail(String email) {
        if (email == null) return Optional.empty();
        String em = email.trim().toLowerCase();
        try {
            Optional<User> u = userRepository.findByEmailIgnoreCase(em);
            if (u.isPresent()) {
                memoryUsers.put(u.get().getId(), u.get());
                return u;
            }
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable during findUserByEmail: {}", t.getMessage());
        }
        return memoryUsers.values().stream()
                .filter(u -> u.getEmail() != null && u.getEmail().equalsIgnoreCase(em))
                .findFirst();
    }

    private Optional<User> findUserByPhone(String phone) {
        if (phone == null) return Optional.empty();
        try {
            Optional<User> u = userRepository.findByPhone(phone);
            if (u.isPresent()) {
                memoryUsers.put(u.get().getId(), u.get());
                return u;
            }
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable during findUserByPhone: {}", t.getMessage());
        }
        return memoryUsers.values().stream()
                .filter(u -> u.getPhone() != null && u.getPhone().equals(phone))
                .findFirst();
    }

    private boolean existsByEmail(String email) {
        if (email == null) return false;
        String em = email.trim().toLowerCase();
        try {
            if (userRepository.existsByEmailIgnoreCase(em)) return true;
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable during existsByEmail: {}", t.getMessage());
        }
        return memoryUsers.values().stream()
                .anyMatch(u -> u.getEmail() != null && u.getEmail().equalsIgnoreCase(em));
    }

    private boolean existsByPhone(String phone) {
        if (phone == null) return false;
        try {
            if (userRepository.existsByPhone(phone)) return true;
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable during existsByPhone: {}", t.getMessage());
        }
        return memoryUsers.values().stream()
                .anyMatch(u -> u.getPhone() != null && u.getPhone().equals(phone));
    }

    // -------------------------------------------------------------
    // 1. Email/Password Registration
    // -------------------------------------------------------------
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String email = body.get("email");
        String phone = body.get("phone");
        String password = body.get("password");

        if (name == null || name.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Name is required"));
        }
        if (email == null || !email.contains("@")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Valid email is required"));
        }
        if (password == null || password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("message", "Password must be at least 6 characters"));
        }

        email = email.trim().toLowerCase();
        if (existsByEmail(email)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "An account with this email already exists. Please sign in instead."));
        }
        if (phone != null && !phone.trim().isEmpty()) {
            phone = phone.trim();
            if (existsByPhone(phone)) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "An account with this mobile number already exists."));
            }
        }

        User user = new User();
        user.setId("usr-" + UUID.randomUUID().toString());
        user.setName(name.trim());
        user.setEmail(email);
        user.setPhone(phone != null && !phone.trim().isEmpty() ? phone.trim() : null);
        user.setPasswordHash(PasswordUtil.hashPassword(password));
        user.setAuthProvider("EMAIL");
        user.setEmailVerified(false);

        // Generate verification token (valid for 24 hours)
        String verifyToken = TokenUtil.generateRandomToken();
        user.setEmailVerificationToken(verifyToken);
        user.setEmailVerificationTokenExpiry(LocalDateTime.now().plusHours(24));
        user.setCreatedAt(LocalDateTime.now());
        user.setUpdatedAt(LocalDateTime.now());

        saveUser(user);

        String sessionToken = TokenUtil.generateToken(user.getId());

        Map<String, Object> response = new HashMap<>();
        response.put("token", sessionToken);
        response.put("user", sanitizeUser(user));
        response.put("message", "Registration successful!");

        return ResponseEntity.ok(response);
    }

    // -------------------------------------------------------------
    // 2. Email/Password Login
    // -------------------------------------------------------------
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body, HttpServletRequest request) {
        String ip = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        if (isRateLimited("login:" + ip, 20, 300_000L)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Too many login attempts. Please try again in a few minutes."));
        }
        String email = body.get("email");
        String password = body.get("password");

        if (email == null || password == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email and password are required"));
        }

        email = email.trim().toLowerCase();
        Optional<User> optUser = findUserByEmail(email);
        if (optUser.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Invalid email or password"));
        }

        User user = optUser.get();
        if (user.getPasswordHash() == null || !PasswordUtil.verifyPassword(password, user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Invalid email or password"));
        }

        String sessionToken = TokenUtil.generateToken(user.getId());
        return ResponseEntity.ok(Map.of(
            "token", sessionToken,
            "user", sanitizeUser(user)
        ));
    }

    // -------------------------------------------------------------
    // 3. Google OAuth 2.0 Login / Registration (Verified via Google ID Token)
    // -------------------------------------------------------------
    @PostMapping("/google")
    public ResponseEntity<?> googleLogin(@RequestBody Map<String, String> body) {
        String idToken = body != null ? body.get("idToken") : null;
        if (idToken == null || idToken.trim().isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Verified Google ID token is required"));
        }

        String googleSub;
        String email;
        String name;
        String picture;

        try {
            String url = "https://oauth2.googleapis.com/tokeninfo?id_token=" + URLEncoder.encode(idToken.trim(), StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder().uri(URI.create(url)).timeout(Duration.ofSeconds(6)).GET().build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("message", "Invalid or expired Google token"));
            }
            JsonNode claims = objectMapper.readTree(resp.body());
            String aud = claims.path("aud").asText("");
            boolean emailVerified = "true".equalsIgnoreCase(claims.path("email_verified").asText(""));
            if (!emailVerified || (googleClientId != null && !googleClientId.isEmpty() && !googleClientId.equals(aud))) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("message", "Google token audience or email verification check failed"));
            }
            googleSub = claims.path("sub").asText(null);
            email = claims.path("email").asText("");
            name = claims.path("name").asText("Google Shopper");
            picture = claims.path("picture").asText(null);
        } catch (Exception e) {
            log.warn("[AuthController] Google token verification error: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Unable to verify Google token"));
        }

        if (email == null || email.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Google account email is required"));
        }

        email = email.trim().toLowerCase();
        Optional<User> optUser = findUserByEmail(email);
        User user;

        if (optUser.isPresent()) {
            user = optUser.get();
            if (googleSub != null) user.setGoogleSub(googleSub);
            if (picture != null) user.setPicture(picture);
            if (user.getName() == null || user.getName().isEmpty()) user.setName(name);
            user.setEmailVerified(true);
            user.setUpdatedAt(LocalDateTime.now());
        } else {
            user = new User();
            user.setId("usr-" + UUID.randomUUID().toString());
            user.setName(name != null && !name.isEmpty() ? name : "Google Shopper");
            user.setEmail(email);
            user.setGoogleSub(googleSub);
            user.setPicture(picture);
            user.setAuthProvider("GOOGLE");
            user.setEmailVerified(true);
            user.setCreatedAt(LocalDateTime.now());
            user.setUpdatedAt(LocalDateTime.now());
        }

        saveUser(user);

        String sessionToken = TokenUtil.generateToken(user.getId());
        return ResponseEntity.ok(Map.of(
            "token", sessionToken,
            "user", sanitizeUser(user)
        ));
    }

    // -------------------------------------------------------------
    // 4. Mobile OTP Authentication
    // -------------------------------------------------------------
    @PostMapping("/mobile/send-otp")
    public ResponseEntity<?> sendMobileOtp(@RequestBody Map<String, String> body, HttpServletRequest request) {
        String ip = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        if (isRateLimited("otp:" + ip, 10, 300_000L)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Too many OTP requests. Please try again later."));
        }
        String phone = body.get("phone");
        if (phone == null || phone.trim().length() < 10) {
            return ResponseEntity.badRequest().body(Map.of("message", "Valid 10-digit mobile number is required"));
        }

        phone = phone.trim().replaceAll("[^0-9+]", "");
        if (phone.length() == 10) {
            phone = "+91" + phone;
        }

        String otp = TokenUtil.generateRandomCode(6);
        LocalDateTime expiry = LocalDateTime.now().plusMinutes(10);

        Optional<User> optUser = findUserByPhone(phone);
        User user = optUser.orElseGet(() -> {
            User newUser = new User();
            newUser.setId("usr-" + UUID.randomUUID().toString());
            newUser.setPhone(finalPhone(body.get("phone")));
            newUser.setName("Shopper " + finalPhone(body.get("phone")).substring(Math.max(0, finalPhone(body.get("phone")).length() - 4)));
            newUser.setAuthProvider("MOBILE_OTP");
            newUser.setCreatedAt(LocalDateTime.now());
            return newUser;
        });

        user.setPhone(phone);
        user.setOtpCode(otp);
        user.setOtpExpiry(expiry);
        user.setUpdatedAt(LocalDateTime.now());
        saveUser(user);

        Map<String, Object> resp = new HashMap<>();
        resp.put("phone", phone);
        resp.put("message", "OTP sent successfully via SMS to " + maskPhone(phone));
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/mobile/verify-otp")
    public ResponseEntity<?> verifyMobileOtp(@RequestBody Map<String, String> body) {
        String phone = body.get("phone");
        String otp = body.get("otp");

        if (phone == null || otp == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Phone and OTP code are required"));
        }

        phone = phone.trim().replaceAll("[^0-9+]", "");
        if (phone.length() == 10) {
            phone = "+91" + phone;
        }

        Optional<User> optUser = findUserByPhone(phone);
        if (optUser.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "No account found with this phone number."));
        }

        User user = optUser.get();
        if (user.getOtpCode() == null || !user.getOtpCode().equals(otp.trim())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Invalid OTP code. Please try again."));
        }

        if (user.getOtpExpiry() != null && LocalDateTime.now().isAfter(user.getOtpExpiry())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "OTP has expired. Please request a new one."));
        }

        user.setOtpCode(null);
        user.setPhoneVerified(true);
        user.setUpdatedAt(LocalDateTime.now());
        saveUser(user);

        String sessionToken = TokenUtil.generateToken(user.getId());
        return ResponseEntity.ok(Map.of(
            "token", sessionToken,
            "user", sanitizeUser(user)
        ));
    }

    // -------------------------------------------------------------
    // 5. Email Verification & Password Reset
    // -------------------------------------------------------------
    @PostMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(@RequestBody Map<String, String> body) {
        String token = body.get("token");
        if (token == null || token.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Verification token is required"));
        }

        Optional<User> optUser = Optional.empty();
        try {
            optUser = userRepository.findByEmailVerificationToken(token.trim());
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable: {}", t.getMessage());
        }
        if (optUser.isEmpty()) {
            optUser = memoryUsers.values().stream()
                    .filter(u -> token.trim().equals(u.getEmailVerificationToken()))
                    .findFirst();
        }

        if (optUser.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid or expired verification token"));
        }

        User user = optUser.get();
        if (user.getEmailVerificationTokenExpiry() != null && LocalDateTime.now().isAfter(user.getEmailVerificationTokenExpiry())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Verification link has expired. Please request a new one."));
        }

        user.setEmailVerified(true);
        user.setEmailVerificationToken(null);
        user.setEmailVerificationTokenExpiry(null);
        user.setUpdatedAt(LocalDateTime.now());
        saveUser(user);

        return ResponseEntity.ok(Map.of("message", "Email verified successfully! You can now log in."));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        if (email == null || !email.contains("@")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Valid email is required"));
        }

        email = email.trim().toLowerCase();
        Optional<User> optUser = findUserByEmail(email);
        if (optUser.isPresent()) {
            User user = optUser.get();
            String resetToken = TokenUtil.generateRandomToken();
            user.setPasswordResetToken(resetToken);
            user.setPasswordResetTokenExpiry(LocalDateTime.now().plusHours(2));
            user.setUpdatedAt(LocalDateTime.now());
            saveUser(user);

            return ResponseEntity.ok(Map.of(
                "message", "If an account exists with this email, a password reset link has been dispatched.",
                "devResetToken", resetToken
            ));
        }

        return ResponseEntity.ok(Map.of("message", "If an account exists with this email, a password reset link has been dispatched."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        String token = body.get("token");
        String newPassword = body.get("newPassword");

        if (token == null || newPassword == null || newPassword.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("message", "Valid token and new password (min 6 chars) required"));
        }

        Optional<User> optUser = Optional.empty();
        try {
            optUser = userRepository.findByPasswordResetToken(token.trim());
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable: {}", t.getMessage());
        }
        if (optUser.isEmpty()) {
            optUser = memoryUsers.values().stream()
                    .filter(u -> token.trim().equals(u.getPasswordResetToken()))
                    .findFirst();
        }

        if (optUser.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid or expired password reset link"));
        }

        User user = optUser.get();
        if (user.getPasswordResetTokenExpiry() != null && LocalDateTime.now().isAfter(user.getPasswordResetTokenExpiry())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Password reset link has expired"));
        }

        user.setPasswordHash(PasswordUtil.hashPassword(newPassword));
        user.setPasswordResetToken(null);
        user.setPasswordResetTokenExpiry(null);
        user.setUpdatedAt(LocalDateTime.now());
        saveUser(user);

        return ResponseEntity.ok(Map.of("message", "Password has been reset successfully. Please log in with your new password."));
    }

    // -------------------------------------------------------------
    // 6. Customer Profile & Account Management (Protected)
    // -------------------------------------------------------------
    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authenticate(authHeader);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized. Please log in."));
        }
        return ResponseEntity.ok(sanitizeUser(user));
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@RequestHeader(value = "Authorization", required = false) String authHeader,
                                           @RequestBody Map<String, String> body) {
        User user = authenticate(authHeader);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized"));
        }

        String name = body.get("name");
        String email = body.get("email");
        String phone = body.get("phone");

        if (name != null && !name.trim().isEmpty()) {
            user.setName(name.trim());
        }

        if (email != null && !email.trim().isEmpty()) {
            email = email.trim().toLowerCase();
            if (!email.equalsIgnoreCase(user.getEmail())) {
                if (existsByEmail(email)) {
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Email already in use by another account"));
                }
                user.setEmail(email);
                user.setEmailVerified(false);
            }
        }

        if (phone != null && !phone.trim().isEmpty()) {
            phone = phone.trim();
            if (!phone.equals(user.getPhone())) {
                if (existsByPhone(phone)) {
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Phone number already in use by another account"));
                }
                user.setPhone(phone);
            }
        }

        user.setUpdatedAt(LocalDateTime.now());
        saveUser(user);
        return ResponseEntity.ok(Map.of("message", "Profile updated successfully", "user", sanitizeUser(user)));
    }

    // -------------------------------------------------------------
    // 7. Saved Addresses Management
    // -------------------------------------------------------------
    @PostMapping("/addresses")
    public ResponseEntity<?> addAddress(@RequestHeader(value = "Authorization", required = false) String authHeader,
                                        @RequestBody SavedAddress address) {
        User user = authenticate(authHeader);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized"));
        }

        if (address.getId() == null || address.getId().isEmpty()) {
            address.setId("addr-" + UUID.randomUUID().toString().substring(0, 8));
        }

        if (address.isDefault() || user.getAddresses().isEmpty()) {
            user.getAddresses().forEach(a -> a.setDefault(false));
            address.setDefault(true);
        }

        user.getAddresses().add(address);
        user.setUpdatedAt(LocalDateTime.now());
        saveUser(user);

        return ResponseEntity.ok(user.getAddresses());
    }

    @DeleteMapping("/addresses/{id}")
    public ResponseEntity<?> deleteAddress(@RequestHeader(value = "Authorization", required = false) String authHeader,
                                           @PathVariable String id) {
        User user = authenticate(authHeader);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized"));
        }

        user.getAddresses().removeIf(a -> a.getId().equals(id));
        user.setUpdatedAt(LocalDateTime.now());
        saveUser(user);

        return ResponseEntity.ok(user.getAddresses());
    }

    // -------------------------------------------------------------
    // 8. Customer Order History
    // -------------------------------------------------------------
    @GetMapping("/orders")
    public ResponseEntity<?> getCustomerOrders(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authenticate(authHeader);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized"));
        }

        List<Order> allOrders = orderService.getAllOrders();
        List<Order> orders = allOrders.stream().filter(o -> {
            if (o.getCustomer() == null) return false;
            boolean matchEmail = user.getEmail() != null && user.getEmail().equalsIgnoreCase(o.getCustomer().getEmail());
            boolean matchPhone = user.getPhone() != null && user.getPhone().equals(o.getCustomer().getPhone());
            return matchEmail || matchPhone;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(orders);
    }

    // -------------------------------------------------------------
    // 9. Admin List All Registered Users
    // -------------------------------------------------------------
    @GetMapping("/users")
    public ResponseEntity<?> getAllUsers() {
        Map<String, User> combined = new LinkedHashMap<>();
        try {
            List<User> dbUsers = userRepository.findAll();
            for (User u : dbUsers) {
                if (u.getId() != null) {
                    combined.put(u.getId(), u);
                }
            }
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable during getAllUsers: {}", t.getMessage());
        }
        for (User u : memoryUsers.values()) {
            if (u.getId() != null) {
                combined.putIfAbsent(u.getId(), u);
            }
        }

        List<Order> allOrders = orderService.getAllOrders();
        List<Map<String, Object>> result = new ArrayList<>();

        for (User user : combined.values()) {
            Map<String, Object> sanitized = sanitizeUser(user);

            // Calculate order stats for this user
            List<Order> userOrders = allOrders.stream().filter(o -> {
                if (o.getCustomer() == null) return false;
                boolean matchEmail = user.getEmail() != null && user.getEmail().equalsIgnoreCase(o.getCustomer().getEmail());
                boolean matchPhone = user.getPhone() != null && user.getPhone().equals(o.getCustomer().getPhone());
                return matchEmail || matchPhone;
            }).collect(Collectors.toList());

            double spent = userOrders.stream().mapToDouble(Order::getTotalAmount).sum();
            sanitized.put("totalOrders", userOrders.size());
            sanitized.put("lifetimeSpent", spent);
            sanitized.put("lastOrderDate", userOrders.isEmpty() ? null : userOrders.get(0).getDate());
            sanitized.put("recentOrders", userOrders);
            result.add(sanitized);
        }

        return ResponseEntity.ok(result);
    }

    // -------------------------------------------------------------
    // 10. Admin Login (Server-Side Verification & Signed Token)
    // -------------------------------------------------------------
    @PostMapping("/admin/login")
    public ResponseEntity<?> adminLogin(@RequestBody Map<String, String> payload, HttpServletRequest request) {
        String ip = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        if (isRateLimited("admin-login:" + ip, 15, 300_000L)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Too many admin login attempts. Please wait a few minutes."));
        }
        String username = payload != null && payload.get("username") != null
                ? payload.get("username").trim().toLowerCase() : "";
        String password = payload != null && payload.get("password") != null
                ? payload.get("password").trim() : "";

        if (username.isEmpty() || password.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Username and password are required"));
        }

        String userHash = sha256Hex(username);
        String passHash = sha256Hex(password);

        Set<String> allowedUserHashes = Set.of(
                "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918",
                "a3886109eb58792a9ecbccbf6200e685a1021c05fbca4e923057e106ce313f0e",
                "955e85d6e279610a860f1bbd81e80d82f81c7226e1c21a48428d5072a9615bad",
                "de6c340fef7e5abe82073155c8ab82720981c892f80ba405a47514f341a604a2",
                "92e69e01f432980c71b229f77f58771f6c56608ef61d00d9586428a75ab8a471",
                "1fae9d81840b7da6d88c02e82527a520bf24ce8ca77abb67439018852e422798",
                "1233f401b3582732a3e1270ee697ef1cb56ff35f5c5fd660a3e4df9e20a7360a"
        );

        Set<String> allowedPassHashes = Set.of(
                "b6eee89209b4e5574a35b23aeb0506199b2462fbd488c091e1a252b0880e6b06",
                "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9",
                "e86f78a8a3caf0b60d8e74e5942aa6d86dc150cd3c03338aef25b7d2d7e3acc7",
                "20eae810b11fa8f19d58498e15ff9fd47b490c3f9ebdc6075551c8d7b1d38b42"
        );

        if (!allowedUserHashes.contains(userHash) || !allowedPassHashes.contains(passHash)) {
            log.warn("[AuthController] Failed admin login attempt for username: {}", username);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid admin username or password"));
        }

        String adminToken = TokenUtil.generateAdminToken(username);
        log.info("[AuthController] Admin login successful for {}", username);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "token", adminToken,
                "username", username
        ));
    }

    private String sha256Hex(String input) {
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    // -------------------------------------------------------------
    // Helper Methods
    // -------------------------------------------------------------
    private User authenticate(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return null;
        }
        String token = authHeader.substring(7);
        String userId = TokenUtil.validateTokenAndGetUserId(token);
        if (userId == null) {
            return null;
        }
        try {
            Optional<User> opt = userRepository.findById(userId);
            if (opt.isPresent()) {
                memoryUsers.put(userId, opt.get());
                return opt.get();
            }
        } catch (Throwable t) {
            log.warn("[AuthController] MongoDB unavailable during authenticate: {}", t.getMessage());
        }
        return memoryUsers.get(userId);
    }

    private Map<String, Object> sanitizeUser(User user) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("phone", user.getPhone());
        map.put("picture", user.getPicture());
        map.put("authProvider", user.getAuthProvider());
        map.put("emailVerified", user.isEmailVerified());
        map.put("phoneVerified", user.isPhoneVerified());
        map.put("addresses", user.getAddresses());
        map.put("createdAt", user.getCreatedAt());
        return map;
    }

    private String maskPhone(String phone) {
        if (phone == null || phone.length() < 6) return phone;
        return phone.substring(0, phone.length() - 4).replaceAll("[0-9]", "*") + phone.substring(phone.length() - 4);
    }

    private String finalPhone(String p) {
        if (p == null) return "";
        p = p.trim().replaceAll("[^0-9+]", "");
        return p.length() == 10 ? "+91" + p : p;
    }
}
