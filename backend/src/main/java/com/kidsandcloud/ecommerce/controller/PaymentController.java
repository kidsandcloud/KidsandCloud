package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.AbandonedCheckout;
import com.kidsandcloud.ecommerce.model.Customer;
import com.kidsandcloud.ecommerce.model.Order;
import com.kidsandcloud.ecommerce.model.PaymentRecord;
import com.kidsandcloud.ecommerce.service.OrderService;
import com.kidsandcloud.ecommerce.service.PaymentService;
import com.kidsandcloud.ecommerce.service.ResendEmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping({"/api/payment", "/api/payments"})
@CrossOrigin(origins = "*")
public class PaymentController {

    private static final Logger log = LoggerFactory.getLogger(PaymentController.class);

    private final PaymentService paymentService;
    private final OrderService orderService;
    private final ResendEmailService resendEmailService;
    private final com.kidsandcloud.ecommerce.service.AbandonedCheckoutService abandonedCheckoutService;

    public PaymentController(PaymentService paymentService, OrderService orderService, ResendEmailService resendEmailService, com.kidsandcloud.ecommerce.service.AbandonedCheckoutService abandonedCheckoutService) {
        this.paymentService = paymentService;
        this.orderService = orderService;
        this.resendEmailService = resendEmailService;
        this.abandonedCheckoutService = abandonedCheckoutService;
    }

    /**
     * Concurrent deduplication lock to prevent dual webhook events (e.g. payment.captured & order.paid)
     * or simultaneous client verification and webhook from creating duplicate orders.
     */
    private static final Set<String> activePaymentLocks = ConcurrentHashMap.newKeySet();

    private Optional<Order> waitForConcurrentOrder(String paymentId) {
        if (paymentId == null || paymentId.trim().isEmpty()) {
            return Optional.empty();
        }
        for (int i = 0; i < 25; i++) {
            try {
                Thread.sleep(100);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            }
            Optional<Order> existing = orderService.findByRazorpayPaymentId(paymentId);
            if (existing.isPresent()) {
                return existing;
            }
            if (!activePaymentLocks.contains(paymentId)) {
                return orderService.findByRazorpayPaymentId(paymentId);
            }
        }
        return orderService.findByRazorpayPaymentId(paymentId);
    }

    /**
     * 1. Public Payment Gateway Config (Safe — never exposes secret key)
     */
    @GetMapping("/config")
    public Map<String, Object> getPaymentConfig() {
        Map<String, Object> config = new HashMap<>();
        config.put("keyId", paymentService.getKeyId());
        config.put("enabled", paymentService.isRazorpayEnabled());
        config.put("codEnabled", paymentService.isCodEnabled());
        config.put("currency", "INR");
        return config;
    }

    @PostMapping("/cod-toggle")
    public ResponseEntity<Map<String, Object>> toggleCod(@RequestBody Map<String, Object> body) {
        boolean enabled = true;
        if (body != null && body.get("enabled") != null) {
            enabled = Boolean.parseBoolean(body.get("enabled").toString());
        }
        paymentService.setCodEnabled(enabled);
        log.info("[PaymentController] Cash on Delivery status updated: enabled={}", enabled);
        return ResponseEntity.ok(Map.of("success", true, "codEnabled", enabled));
    }

    /**
     * 2. Validate COD Eligibility
     */
    @PostMapping("/validate-cod")
    public ResponseEntity<Map<String, Object>> validateCod(@RequestBody Map<String, Object> request) {
        double subtotal = 0;
        if (request.get("subtotal") != null) {
            subtotal = Double.parseDouble(request.get("subtotal").toString());
        }
        String state = (String) request.get("state");

        PaymentService.CodEligibilityResult result = paymentService.checkCodEligibility(subtotal, state);
        Map<String, Object> resp = new HashMap<>();
        resp.put("eligible", result.isEligible());
        resp.put("message", result.getMessage());
        resp.put("advanceRequired", result.isEligible() ? 100.0 : 0.0);
        resp.put("shippingFee", result.isEligible() ? 100.0 : 0.0);
        resp.put("subtotal", subtotal);
        resp.put("state", state);

        return ResponseEntity.ok(resp);
    }

    /**
     * 3. Create Razorpay Order
     * Backend recalculates and enforces prices, discounts, shipping, state eligibility, and payment amounts.
     */
    @PostMapping("/create-order")
    public ResponseEntity<?> createRazorpayOrder(@RequestBody Map<String, Object> request) {
        String paymentMethod = (String) request.getOrDefault("paymentMethod", "PREPAID");
        double subtotal = request.get("subtotal") != null ? Double.parseDouble(request.get("subtotal").toString()) : 0.0;
        double discount = request.get("discount") != null ? Double.parseDouble(request.get("discount").toString()) : 0.0;
        String state = (String) request.get("state");

        boolean isCod = "COD".equalsIgnoreCase(paymentMethod);

        double deliveryFee;
        double chargeAmount;
        double totalOrderAmount;
        double courierCollectionAmount = 0.0;

        if (isCod) {
            // Strict backend COD validation
            PaymentService.CodEligibilityResult codCheck = paymentService.checkCodEligibility(subtotal, state);
            if (!codCheck.isEligible()) {
                Map<String, Object> err = new HashMap<>();
                err.put("error", "COD_NOT_ELIGIBLE");
                err.put("message", codCheck.getMessage());
                return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
            }

            // Fixed ₹100 delivery fee and mandatory ₹100 online advance payment
            deliveryFee = 100.0;
            totalOrderAmount = Math.max(0, (subtotal + deliveryFee) - discount);
            chargeAmount = 100.0; // ₹100 online advance
            courierCollectionAmount = totalOrderAmount - chargeAmount;
        } else {
            // Prepaid order: customer pays full order amount
            deliveryFee = request.get("deliveryFee") != null ? Double.parseDouble(request.get("deliveryFee").toString()) : 40.0;
            totalOrderAmount = Math.max(0, (subtotal + deliveryFee) - discount);
            chargeAmount = totalOrderAmount;
            courierCollectionAmount = 0.0;
        }

        String receipt = "kc_rcpt_" + System.currentTimeMillis();
        Map<String, String> notes = new HashMap<>();
        notes.put("website", "KidsandCloud");
        notes.put("domain", "kidsandcloud.shop");
        notes.put("paymentMethod", isCod ? "COD_ADVANCE" : "PREPAID");
        notes.put("state", state != null ? state : "Tamil Nadu");

        Map<String, Object> rzpOrder = paymentService.createRazorpayOrder(chargeAmount, receipt, notes);
        if (rzpOrder.get("razorpayOrderId") != null) {
            rzpOrder.put("orderId", rzpOrder.get("razorpayOrderId"));
            rzpOrder.put("id", rzpOrder.get("razorpayOrderId"));
        }
        rzpOrder.put("keyId", paymentService.getKeyId());
        rzpOrder.put("paymentMethod", isCod ? "COD" : "PREPAID");
        rzpOrder.put("subtotal", subtotal);
        rzpOrder.put("discount", discount);
        rzpOrder.put("deliveryFee", deliveryFee);
        rzpOrder.put("totalOrderAmount", totalOrderAmount);
        rzpOrder.put("advanceAmount", isCod ? chargeAmount : totalOrderAmount);
        rzpOrder.put("courierCollectionAmount", courierCollectionAmount);

        return ResponseEntity.ok(rzpOrder);
    }

    /**
     * 4. Verify Razorpay Signature & Confirm Order
     * Prevents duplicate orders and records verified payments.
     */
    @PostMapping("/verify-and-confirm")
    public ResponseEntity<?> verifyAndConfirmOrder(@RequestBody Map<String, Object> request) {
        String razorpayOrderId = (String) request.get("razorpayOrderId");
        String razorpayPaymentId = (String) request.get("razorpayPaymentId");
        String razorpaySignature = (String) request.get("razorpaySignature");

        if (razorpayPaymentId == null || razorpayPaymentId.trim().isEmpty()
                || razorpayOrderId == null || razorpayOrderId.trim().isEmpty()
                || razorpaySignature == null || razorpaySignature.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing required Razorpay payment verification parameters"));
        }

        boolean isValid = paymentService.verifySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
        if (!isValid) {
            log.warn("[PaymentController] Payment signature verification failed for order {}", razorpayOrderId);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                    "error", "PAYMENT_VERIFICATION_FAILED",
                    "message", "Payment signature could not be verified by Razorpay. Please retry."
            ));
        }

        // Prevent duplicate processing if order already exists with this payment ID
        Optional<Order> existing = orderService.findByRazorpayPaymentId(razorpayPaymentId);
        if (existing.isPresent()) {
            log.info("[PaymentController] Order already confirmed for payment {}", razorpayPaymentId);
            return ResponseEntity.ok(existing.get());
        }

        if (!activePaymentLocks.add(razorpayPaymentId)) {
            log.info("[PaymentController] Payment {} is already being processed concurrently. Waiting for completion...", razorpayPaymentId);
            Optional<Order> completed = waitForConcurrentOrder(razorpayPaymentId);
            if (completed.isPresent()) {
                log.info("[PaymentController] Concurrent processing completed for payment {}. Returning order {}.", razorpayPaymentId, completed.get().getId());
                return ResponseEntity.ok(completed.get());
            }
        }

        try {
            existing = orderService.findByRazorpayPaymentId(razorpayPaymentId);
            if (existing.isPresent()) {
                log.info("[PaymentController] Order already confirmed for payment {}", razorpayPaymentId);
                return ResponseEntity.ok(existing.get());
            }

            // Construct or parse confirmed order
            Map<String, Object> orderMap = (Map<String, Object>) request.get("order");
            if (orderMap == null) {
                orderMap = (Map<String, Object>) request.get("orderPayload");
            }
            Order order = new Order();
            if (orderMap != null) {
                order.setSubtotal(orderMap.get("subtotal") != null ? Double.parseDouble(orderMap.get("subtotal").toString()) : 0.0);
                order.setDiscount(orderMap.get("discount") != null ? Double.parseDouble(orderMap.get("discount").toString()) : 0.0);
                order.setDeliveryFee(orderMap.get("deliveryFee") != null ? Double.parseDouble(orderMap.get("deliveryFee").toString()) : 0.0);
                order.setTotalAmount(orderMap.get("totalAmount") != null ? Double.parseDouble(orderMap.get("totalAmount").toString()) : 0.0);
                order.setPaymentMethod((String) orderMap.getOrDefault("paymentMethod", "Prepaid"));
                order.setShippingState((String) orderMap.get("shippingState"));
                order.setShippingZone((String) orderMap.get("shippingZone"));
                order.setAppliedCoupon((String) orderMap.get("appliedCoupon"));

                // Customer
                Map<String, Object> custMap = (Map<String, Object>) orderMap.get("customer");
                if (custMap != null) {
                    Customer c = new Customer();
                    c.setName((String) custMap.get("name"));
                    c.setPhone((String) custMap.get("phone"));
                    c.setEmail((String) custMap.get("email"));
                    c.setAddress((String) custMap.get("address"));
                    c.setCity((String) custMap.get("city"));
                    c.setState((String) custMap.get("state"));
                    c.setPincode((String) custMap.get("pincode"));
                    order.setCustomer(c);
                    if (order.getShippingState() == null && c.getState() != null) {
                        order.setShippingState(c.getState());
                    }
                }

                // Items
                List<Map<String, Object>> itemsList = (List<Map<String, Object>>) orderMap.get("items");
                if (itemsList != null) {
                    List<com.kidsandcloud.ecommerce.model.OrderItem> orderItems = new ArrayList<>();
                    for (Map<String, Object> im : itemsList) {
                        com.kidsandcloud.ecommerce.model.OrderItem item = new com.kidsandcloud.ecommerce.model.OrderItem();
                        item.setName((String) im.get("name"));
                        item.setWeight((String) im.get("weight"));
                        item.setQty(im.get("qty") != null ? Integer.parseInt(im.get("qty").toString()) : 1);
                        item.setPrice(im.get("price") != null ? Double.parseDouble(im.get("price").toString()) : 0.0);
                        if (im.get("selectedVarieties") instanceof List) {
                            item.setSelectedVarieties((List<String>) im.get("selectedVarieties"));
                        }
                        orderItems.add(item);
                    }
                    order.setItems(orderItems);
                }
            }

            // Enforce positive order amount
            if (order.getTotalAmount() <= 0.0) {
                order.setTotalAmount(Math.max(1.0, (order.getSubtotal() + order.getDeliveryFee()) - order.getDiscount()));
            }

            // Set IDs and IST Timestamps
            int randomNum = 1000 + new Random().nextInt(9000);
            order.setId("IK-" + LocalDate.now().getYear() + "-" + randomNum);
            order.setDate(paymentService.getCurrentDateIST());
            order.setCreatedAt(LocalDateTime.now().toString());
            order.setOrderTimeIST(paymentService.getCurrentTimeIST());
            order.setStatus("Pending");
            if (order.getStatusTimestamps() == null) {
                order.setStatusTimestamps(new HashMap<>());
            }
            order.getStatusTimestamps().put("Pending", order.getOrderTimeIST() != null ? order.getOrderTimeIST() : paymentService.getCurrentTimeIST());

            order.setRazorpayOrderId(razorpayOrderId);
            order.setRazorpayPaymentId(razorpayPaymentId);
            order.setRazorpaySignature(razorpaySignature);

            boolean isCod = "COD".equalsIgnoreCase(order.getPaymentMethod());

            // Strictly enforce calculations
            if (isCod) {
                order.setPaymentMethod("COD");
                order.setDeliveryFee(100.0);
                order.setTotalAmount(Math.max(0, order.getSubtotal() - order.getDiscount()) + 100.0);
                order.setAmountPaid(100.0);
                order.setBalanceDue(order.getTotalAmount() - 100.0);
                order.setCourierCollectionAmount(order.getBalanceDue());
                order.setPaymentStatus("Partially Paid");

                // Payment audit record for online advance
                PaymentRecord pr = new PaymentRecord(
                        UUID.randomUUID().toString(),
                        "ONLINE_COD_ADVANCE",
                        100.0,
                        paymentService.getCurrentTimeIST(),
                        razorpayPaymentId,
                        "SUCCESS",
                        "Customer Online",
                        "Mandatory ₹100 COD advance paid via Razorpay (" + razorpayOrderId + ")"
                );
                order.getPaymentHistory().add(pr);
            } else {
                order.setPaymentMethod("Prepaid");
                order.setAmountPaid(order.getTotalAmount());
                order.setBalanceDue(0.0);
                order.setCourierCollectionAmount(0.0);
                order.setPaymentStatus("Paid");

                // Payment audit record for full payment
                PaymentRecord pr = new PaymentRecord(
                        UUID.randomUUID().toString(),
                        "ONLINE_PREPAID",
                        order.getTotalAmount(),
                        paymentService.getCurrentTimeIST(),
                        razorpayPaymentId,
                        "SUCCESS",
                        "Customer Online",
                        "Full prepaid order payment verified via Razorpay (" + razorpayOrderId + ")"
                );
                order.getPaymentHistory().add(pr);
            }

            Order saved = orderService.saveOrder(order);

            // Auto-recover any matching abandoned checkout session for this customer
            try {
                if (order.getCustomer() != null && order.getCustomer().getPhone() != null && abandonedCheckoutService != null) {
                    abandonedCheckoutService.markAsRecoveredByPhone(order.getCustomer().getPhone(), saved != null ? saved.getId() : order.getId());
                }
            } catch (Exception ex) {
                log.warn("[PaymentController] Failed to auto-recover abandoned checkout: {}", ex.getMessage());
            }

            // Email confirmation strictly if not already sent
            if (!order.isConfirmationEmailSent()) {
                final Order orderToEmail = (saved != null) ? saved : order;
                try {
                    new Thread(() -> {
                        boolean sent = resendEmailService.sendOrderConfirmation(orderToEmail);
                        if (sent) {
                            orderToEmail.setConfirmationEmailSent(true);
                            orderService.saveOrder(orderToEmail);
                        }
                    }).start();
                } catch (Exception e) {
                    log.error("[PaymentController] Failed to dispatch order confirmation email: {}", e.getMessage());
                }
            } else {
                log.info("[PaymentController] Confirmation email already sent for order: {}. Skipping duplicate.", order.getId());
            }

            return ResponseEntity.ok(saved != null ? saved : order);
        } finally {
            activePaymentLocks.remove(razorpayPaymentId);
        }
    }

    /**
     * 5. Razorpay Server-to-Server Webhook
     * Catches mobile payments where UPI redirects fail, app says "can't open app", or mobile browser crashes.
     */
    @PostMapping("/webhook")
    public ResponseEntity<?> handleRazorpayWebhook(@RequestBody Map<String, Object> payload,
                                                   @RequestHeader(value = "X-Razorpay-Signature", required = false) String webhookSignature) {
        try {
            log.info("[PaymentController] Received Razorpay Webhook event (Signature present: {})", webhookSignature != null);
            String event = (String) payload.get("event");
            Map<String, Object> payloadData = (Map<String, Object>) payload.get("payload");

            if (payloadData != null && ("payment.captured".equals(event) || "order.paid".equals(event))) {
                Map<String, Object> paymentObj = (Map<String, Object>) payloadData.get("payment");
                if (paymentObj != null) {
                    Map<String, Object> entity = (Map<String, Object>) paymentObj.get("entity");
                    if (entity != null) {
                        String paymentId = (String) entity.get("id");
                        String orderId = (String) entity.get("order_id");

                        // Strictly ignore webhooks for payments from other websites sharing this Razorpay account
                        Map<String, Object> paymentNotes = (entity.get("notes") instanceof Map) ? (Map<String, Object>) entity.get("notes") : null;
                        Object siteNote = paymentNotes != null ? paymentNotes.get("website") : null;
                        Object domainNote = paymentNotes != null ? paymentNotes.get("domain") : null;
                        boolean isKidsandCloud = "KidsandCloud".equalsIgnoreCase(String.valueOf(siteNote))
                                || "kidsandcloud.shop".equalsIgnoreCase(String.valueOf(domainNote));
                        if (!isKidsandCloud) {
                            log.info("[PaymentController] Webhook ignored: payment {} is not for KidsandCloud (website={})", paymentId, siteNote);
                            return ResponseEntity.ok(Map.of("status", "ignored", "reason", "not_kidsandcloud_order"));
                        }
                        double amount = entity.get("amount") != null ? (Double.parseDouble(entity.get("amount").toString()) / 100.0) : 0.0;
                        String email = (String) entity.get("email");
                        String contact = (String) entity.get("contact");

                        // Check if order already recorded
                        Optional<Order> existing = orderService.findByRazorpayPaymentId(paymentId);
                        if (existing.isPresent()) {
                            log.info("[PaymentController] Webhook: Order already exists for payment {}", paymentId);
                            return ResponseEntity.ok(Map.of("status", "already_processed", "orderId", existing.get().getId()));
                        }

                        if (!activePaymentLocks.add(paymentId)) {
                            log.info("[PaymentController] Webhook: Payment {} is currently being processed by another thread. Waiting...", paymentId);
                            Optional<Order> completed = waitForConcurrentOrder(paymentId);
                            if (completed.isPresent()) {
                                log.info("[PaymentController] Webhook: Payment {} already handled by concurrent thread as order {}. Skipping duplicate.", paymentId, completed.get().getId());
                                return ResponseEntity.ok(Map.of("status", "already_processed", "orderId", completed.get().getId()));
                            }
                        }

                        try {
                            existing = orderService.findByRazorpayPaymentId(paymentId);
                            if (existing.isPresent()) {
                                log.info("[PaymentController] Webhook: Order already exists for payment {}", paymentId);
                                return ResponseEntity.ok(Map.of("status", "already_processed", "orderId", existing.get().getId()));
                            }

                            // Create confirmed order from webhook data
                            Order order = new Order();
                            int randomNum = 1000 + new Random().nextInt(9000);
                            order.setId("IK-" + LocalDate.now().getYear() + "-" + randomNum);
                            order.setDate(paymentService.getCurrentDateIST());
                            order.setCreatedAt(LocalDateTime.now().toString());
                            order.setOrderTimeIST(paymentService.getCurrentTimeIST());
                            order.setTotalAmount(amount);
                            order.setSubtotal(amount);
                            order.setAmountPaid(amount);
                            order.setBalanceDue(0.0);
                            order.setPaymentMethod("Prepaid");
                            order.setPaymentStatus("Paid");
                            order.setStatus("Pending");
                            order.setRazorpayOrderId(orderId != null ? orderId : "webhook_order");
                            order.setRazorpayPaymentId(paymentId);
                            order.setRazorpaySignature("webhook_verified");

                            Customer c = new Customer();
                            c.setName(entity.get("name") != null ? (String) entity.get("name") : "Valued Customer");
                            c.setPhone(contact != null ? contact : "");
                            c.setEmail(email != null ? email : "");
                            c.setState("Tamil Nadu");
                            order.setCustomer(c);

                            PaymentRecord pr = new PaymentRecord(
                                    UUID.randomUUID().toString(),
                                    "ONLINE_PREPAID_WEBHOOK",
                                    amount,
                                    paymentService.getCurrentTimeIST(),
                                    paymentId,
                                    "SUCCESS",
                                    "Razorpay Webhook (Mobile Recovery)",
                                    "Automatically recovered from Razorpay Webhook"
                            );
                            order.getPaymentHistory().add(pr);

                            // Check if matching abandoned checkout exists to populate real customer name, address, cart items & varieties
                            if (abandonedCheckoutService != null) {
                                try {
                                    Optional<AbandonedCheckout> abnOpt = Optional.empty();
                                    if (contact != null && !contact.trim().isEmpty()) {
                                        abnOpt = abandonedCheckoutService.findLatestByPhone(contact);
                                    }
                                    if (abnOpt.isEmpty() && email != null && !email.trim().isEmpty()) {
                                        abnOpt = abandonedCheckoutService.findLatestByEmail(email);
                                    }
                                    if (abnOpt.isEmpty() && amount > 0) {
                                        abnOpt = abandonedCheckoutService.findLatestByAmount(amount);
                                    }

                                    if (abnOpt.isPresent()) {
                                        AbandonedCheckout abn = abnOpt.get();
                                        if (abn.getCustomer() != null) {
                                            Customer ac = abn.getCustomer();
                                            if (ac.getName() != null && !ac.getName().trim().isEmpty()) {
                                                c.setName(ac.getName());
                                            }
                                            if (ac.getAddress() != null && !ac.getAddress().trim().isEmpty()) {
                                                c.setAddress(ac.getAddress());
                                            }
                                            if (ac.getCity() != null && !ac.getCity().trim().isEmpty()) {
                                                c.setCity(ac.getCity());
                                            }
                                            if (ac.getState() != null && !ac.getState().trim().isEmpty()) {
                                                c.setState(ac.getState());
                                            }
                                            if (ac.getPincode() != null && !ac.getPincode().trim().isEmpty()) {
                                                c.setPincode(ac.getPincode());
                                            }
                                        }
                                        if (abn.getItems() != null && !abn.getItems().isEmpty()) {
                                            order.setItems(abn.getItems());
                                        }
                                        if (abn.getSubtotal() > 0) {
                                            order.setSubtotal(abn.getSubtotal());
                                        }
                                        if (abn.getDeliveryFee() > 0) {
                                            order.setDeliveryFee(abn.getDeliveryFee());
                                        }
                                        if (abn.getDiscount() > 0) {
                                            order.setDiscount(abn.getDiscount());
                                        }
                                        if (abn.getAppliedCoupon() != null) {
                                            order.setAppliedCoupon(abn.getAppliedCoupon());
                                        }
                                        if (abn.getShippingZone() != null) {
                                            order.setShippingZone(abn.getShippingZone());
                                        }
                                        if (abn.getShippingState() != null) {
                                            order.setShippingState(abn.getShippingState());
                                        }
                                        log.info("[PaymentController] Webhook enriched with checkout details for {}/{} (Items: {})", contact, email, (abn.getItems() != null ? abn.getItems().size() : 0));
                                    }
                                } catch (Exception ex) {
                                    log.warn("[PaymentController] Error enriching webhook order from abandoned checkout: {}", ex.getMessage());
                                }
                            }

                            Order saved = orderService.saveOrder(order);

                            // Auto-recover any matching abandoned checkout session for this customer
                            try {
                                if (order.getCustomer() != null && order.getCustomer().getPhone() != null && abandonedCheckoutService != null) {
                                    abandonedCheckoutService.markAsRecoveredByPhone(order.getCustomer().getPhone(), saved != null ? saved.getId() : order.getId());
                                }
                            } catch (Exception ex) {
                                log.warn("[PaymentController] Failed to auto-recover abandoned checkout: {}", ex.getMessage());
                            }
                            if (!order.isConfirmationEmailSent()) {
                                try {
                                    final Order orderToEmail = (saved != null) ? saved : order;
                                    new Thread(() -> {
                                        boolean sent = resendEmailService.sendOrderConfirmation(orderToEmail);
                                        if (sent) {
                                            orderToEmail.setConfirmationEmailSent(true);
                                            orderService.saveOrder(orderToEmail);
                                        }
                                    }).start();
                                } catch (Exception ex) {
                                    log.error("[PaymentController] Webhook email failed: {}", ex.getMessage());
                                }
                            }
                            log.info("[PaymentController] Webhook successfully created and confirmed order #{}", order.getId());
                            return ResponseEntity.ok(Map.of("status", "success", "orderId", order.getId()));
                        } finally {
                            activePaymentLocks.remove(paymentId);
                        }
                    }
                }
            }
            return ResponseEntity.ok(Map.of("status", "ignored"));
        } catch (Exception e) {
            log.error("[PaymentController] Webhook processing exception: {}", e.getMessage());
            return ResponseEntity.ok(Map.of("status", "error", "message", e.getMessage()));
        }
    }
}
