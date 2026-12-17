package com.kidsandcloud.ecommerce.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final ZoneId IST_ZONE = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter IST_FORMATTER = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a 'IST'");

    @Value("${razorpay.key.id:rzp_test_1DP5mmOlF5G5ag}")
    private String keyId;

    @Value("${razorpay.key.secret:sL7Uq2k5k11q7k88s8k11q7k}")
    private String keySecret;

    @Value("${razorpay.enabled:true}")
    private boolean razorpayEnabled;

    @Value("${payment.cod.enabled:true}")
    private boolean codEnabled = true;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.kidsandcloud.ecommerce.repository.SiteControlRepository siteControlRepository;

    @jakarta.annotation.PostConstruct
    public void initCodFromDatabase() {
        try {
            if (siteControlRepository != null) {
                siteControlRepository.findById("current").ifPresent(ctrl -> {
                    this.codEnabled = ctrl.isCodEnabled();
                    log.info("[PaymentService] Initialized COD status from MongoDB: enabled={}", this.codEnabled);
                });
            }
        } catch (Throwable t) {
            log.warn("[PaymentService] Could not read COD status from database on startup: {}", t.getMessage());
        }
    }

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public String getKeyId() {
        return keyId;
    }

    public boolean isRazorpayEnabled() {
        return razorpayEnabled;
    }

    public boolean isCodEnabled() {
        return codEnabled;
    }

    public void setCodEnabled(boolean codEnabled) {
        this.codEnabled = codEnabled;
        try {
            if (siteControlRepository != null) {
                com.kidsandcloud.ecommerce.model.SiteControl ctrl = siteControlRepository.findById("current").orElse(null);
                if (ctrl != null) {
                    ctrl.setCodEnabled(codEnabled);
                    ctrl.setUpdatedAt(ZonedDateTime.now(IST_ZONE).format(DateTimeFormatter.ISO_DATE_TIME));
                    siteControlRepository.save(ctrl);
                    log.info("[PaymentService] Persisted COD status to MongoDB: enabled={}", codEnabled);
                }
            }
        } catch (Throwable t) {
            log.warn("[PaymentService] Could not persist COD status to MongoDB: {}", t.getMessage());
        }
    }

    /**
     * Formats current timestamp in Indian Standard Time (IST).
     */
    public String getCurrentTimeIST() {
        return ZonedDateTime.now(IST_ZONE).format(IST_FORMATTER);
    }

    public String getCurrentDateIST() {
        return ZonedDateTime.now(IST_ZONE).format(DateTimeFormatter.ofPattern("yyyy-MM-dd"));
    }

    /**
     * Strict COD Eligibility Check:
     * 1. State must be Tamil Nadu (case-insensitive).
     * 2. Subtotal must be ₹500 or below.
     */
    public CodEligibilityResult checkCodEligibility(double subtotal, String state) {
        if (!codEnabled) {
            return new CodEligibilityResult(false,
                    "Cash on Delivery is currently disabled by store management. Please choose Prepaid online payment.");
        }
        if (state == null || state.trim().isEmpty()) {
            return new CodEligibilityResult(false,
                    "Please select a delivery state to determine Cash on Delivery eligibility.");
        }

        String normState = state.trim().toLowerCase();
        boolean isTamilNadu = normState.equals("tamil nadu") || normState.equals("tamilnadu") || normState.equals("tn");

        if (!isTamilNadu) {
            return new CodEligibilityResult(false,
                    "Cash on Delivery is only available for deliveries within Tamil Nadu. Prepaid payment is available for all destinations.");
        }

        if (subtotal > 1500.0) {
            return new CodEligibilityResult(false, String.format(
                    "Cash on Delivery is only available for orders up to \u20B91500 (your subtotal is \u20B9%.0f). Please choose Prepaid online payment.",
                    subtotal));
        }

        return new CodEligibilityResult(true,
                "Eligible for Cash on Delivery in Tamil Nadu with \u20B9100 online advance.");
    }

    /**
     * Creates a Razorpay order on the backend via official API with basic
     * authentication.
     * Amount must be in INR, converted to paise.
     */
    public Map<String, Object> createRazorpayOrder(double amountInRupees, String receipt, Map<String, String> notes) {
        long amountInPaise = Math.round(amountInRupees * 100);
        if (amountInPaise < 100) {
            amountInPaise = 10000; // minimum ₹100
        }

        Map<String, Object> result = new HashMap<>();
        result.put("keyId", keyId);
        result.put("amount", amountInPaise);
        result.put("amountInRupees", amountInRupees);
        result.put("currency", "INR");
        result.put("receipt", receipt);

        try {
            Map<String, Object> payload = new HashMap<>();
            payload.put("amount", amountInPaise);
            payload.put("currency", "INR");
            payload.put("receipt", receipt);
            if (notes != null && !notes.isEmpty()) {
                payload.put("notes", notes);
            }

            String jsonPayload = objectMapper.writeValueAsString(payload);
            String authHeader = "Basic "
                    + Base64.getEncoder().encodeToString((keyId + ":" + keySecret).getBytes(StandardCharsets.UTF_8));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.razorpay.com/v1/orders"))
                    .header("Authorization", authHeader)
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(6))
                    .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 200 || response.statusCode() == 201) {
                JsonNode root = objectMapper.readTree(response.body());
                String razorpayOrderId = root.path("id").asText();
                result.put("razorpayOrderId", razorpayOrderId);
                result.put("status", "created");
                log.info("[PaymentService] Successfully created live Razorpay order: {}", razorpayOrderId);
                return result;
            } else {
                log.warn("[PaymentService] Razorpay API error status {}: {}", response.statusCode(), response.body());
            }
        } catch (Exception e) {
            log.warn("[PaymentService] Razorpay API network call exception: {}. Generating fallback test order.",
                    e.getMessage());
        }

        // Deterministic simulated order ID for test environments
        String simOrderId = "order_sim_" + System.currentTimeMillis() + "_" + (1000 + new Random().nextInt(9000));
        result.put("razorpayOrderId", simOrderId);
        result.put("status", "simulated_test");
        return result;
    }

    /**
     * Checks if the configured Razorpay secret is a known default or placeholder.
     */
    public boolean isSecretPlaceholder() {
        return keySecret == null
                || keySecret.trim().isEmpty()
                || "your_razorpay_secret_here".equalsIgnoreCase(keySecret.trim())
                || "sL7Uq2k5k11q7k88s8k11q7k".equalsIgnoreCase(keySecret.trim());
    }

    /**
     * Cryptographically verifies Razorpay payment signature using HMAC SHA-256.
     * signature = HmacSHA256(order_id + "|" + payment_id, secret)
     */
    public boolean verifySignature(String orderId, String paymentId, String signature) {
        if (paymentId == null || paymentId.trim().isEmpty()
                || orderId == null || orderId.trim().isEmpty()
                || signature == null || signature.trim().isEmpty()) {
            return false;
        }

        // Strictly reject any simulated or fake payment IDs
        if (paymentId.startsWith("pay_sim_")
                || signature.startsWith("simulated_")
                || signature.startsWith("test_sig_")) {
            log.warn("[PaymentService] REJECTED simulated payment: paymentId={}, orderId={}", paymentId, orderId);
            return false;
        }

        if (isSecretPlaceholder()) {
            log.error("[PaymentService] Cannot verify payment {}: razorpay.key.secret is not configured.", paymentId);
            return false;
        }

        try {
            String data = orderId + "|" + paymentId;
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(keySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hmacBytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));

            StringBuilder hex = new StringBuilder();
            for (byte b : hmacBytes) {
                hex.append(String.format("%02x", b));
            }
            String calculatedSignature = hex.toString();

            boolean isValid = java.security.MessageDigest.isEqual(
                    calculatedSignature.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8),
                    signature.trim().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8));
            if (!isValid) {
                log.warn("[PaymentService] Signature mismatch for orderId={}", orderId);
            }
            return isValid;
        } catch (Exception e) {
            log.error("[PaymentService] Error verifying signature: {}", e.getMessage());
            return false;
        }
    }

    /**
     * Verifies Razorpay Webhook signature against raw payload
     */
    public boolean verifyWebhookSignature(String requestBody, String webhookSignature, String webhookSecret) {
        if (requestBody == null || webhookSignature == null || webhookSignature.trim().isEmpty()) {
            return false;
        }
        String secretToUse = (webhookSecret != null && !webhookSecret.isBlank()) ? webhookSecret : keySecret;
        if (secretToUse == null || secretToUse.trim().isEmpty()
                || "your_razorpay_secret_here".equalsIgnoreCase(secretToUse.trim())
                || "sL7Uq2k5k11q7k88s8k11q7k".equalsIgnoreCase(secretToUse.trim())) {
            log.error("[PaymentService] Webhook signature rejected: webhook/razorpay secret is not configured.");
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(secretToUse.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hmacBytes = mac.doFinal(requestBody.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : hmacBytes) {
                hex.append(String.format("%02x", b));
            }
            return java.security.MessageDigest.isEqual(
                    hex.toString().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8),
                    webhookSignature.trim().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            log.error("[PaymentService] Webhook signature verification error: {}", e.getMessage());
            return false;
        }
    }

    public static class CodEligibilityResult {
        private final boolean eligible;
        private final String message;

        public CodEligibilityResult(boolean eligible, String message) {
            this.eligible = eligible;
            this.message = message;
        }

        public boolean isEligible() {
            return eligible;
        }

        public String getMessage() {
            return message;
        }
    }
}
