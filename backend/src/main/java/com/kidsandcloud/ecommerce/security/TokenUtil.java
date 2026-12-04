package com.kidsandcloud.ecommerce.security;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.UUID;

public class TokenUtil {
    private static final String DEFAULT_SALT = "KidsandCloudSecretKey2026AuthTokenSafety";
    private static final String SIGNING_SECRET = resolveSigningSecret();

    private static String resolveSigningSecret() {
        String env = System.getenv("AUTH_TOKEN_SECRET");
        return (env != null && !env.trim().isEmpty()) ? env.trim() : DEFAULT_SALT;
    }

    /**
     * Generates a signed bearer session token: Base64(userId:timestamp:signature)
     */
    public static String generateToken(String userId) {
        long timestamp = System.currentTimeMillis();
        String payload = userId + ":" + timestamp;
        String signature = sign(payload);
        return Base64.getUrlEncoder().withoutPadding().encodeToString((payload + ":" + signature).getBytes(StandardCharsets.UTF_8));
    }

    /**
     * Generates a signed admin session token
     */
    public static String generateAdminToken(String username) {
        return generateToken("ADMIN_" + username);
    }

    /**
     * Validates whether a token is a valid, non-expired admin token
     */
    public static boolean isValidAdminToken(String token) {
        String subject = validateTokenAndGetUserId(token);
        return subject != null && subject.startsWith("ADMIN_");
    }

    /**
     * Extracts userId if valid and not older than 30 days
     */
    public static String validateTokenAndGetUserId(String token) {
        if (token == null || token.trim().isEmpty()) {
            return null;
        }
        try {
            byte[] decoded = Base64.getUrlDecoder().decode(token.trim());
            String tokenStr = new String(decoded, StandardCharsets.UTF_8);
            String[] parts = tokenStr.split(":", 3);
            if (parts.length != 3) {
                return null;
            }
            String userId = parts[0];
            long timestamp = Long.parseLong(parts[1]);
            String expectedSig = sign(userId + ":" + timestamp);

            if (!MessageDigest.isEqual(expectedSig.getBytes(StandardCharsets.UTF_8), parts[2].getBytes(StandardCharsets.UTF_8))) {
                return null;
            }

            // Check expiry: 30 days = 30 * 24 * 3600 * 1000
            long maxAge = 30L * 24 * 3600 * 1000;
            if (System.currentTimeMillis() - timestamp > maxAge) {
                return null;
            }

            return userId;
        } catch (Exception e) {
            return null;
        }
    }

    public static String generateRandomCode(int length) {
        StringBuilder sb = new StringBuilder();
        java.security.SecureRandom rnd = new java.security.SecureRandom();
        for (int i = 0; i < length; i++) {
            sb.append(rnd.nextInt(10));
        }
        return sb.toString();
    }

    public static String generateRandomToken() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    private static String sign(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec keySpec = new SecretKeySpec(SIGNING_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(keySpec);
            byte[] hashed = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(hashed);
        } catch (Exception e) {
            throw new RuntimeException("Signing failed", e);
        }
    }
}
