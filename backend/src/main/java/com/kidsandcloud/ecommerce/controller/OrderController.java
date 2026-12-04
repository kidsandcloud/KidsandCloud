package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.Order;
import com.kidsandcloud.ecommerce.model.PaymentRecord;
import com.kidsandcloud.ecommerce.security.TokenUtil;
import com.kidsandcloud.ecommerce.service.OrderService;
import com.kidsandcloud.ecommerce.service.PaymentService;
import com.kidsandcloud.ecommerce.service.ResendEmailService;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/orders")
@CrossOrigin(origins = "*")
public class OrderController {

    private static final Logger log = LoggerFactory.getLogger(OrderController.class);

    private final OrderService orderService;
    private final ResendEmailService resendEmailService;
    private final PaymentService paymentService;
    private final com.kidsandcloud.ecommerce.repository.CouponRepository couponRepository;
    private final com.kidsandcloud.ecommerce.service.AbandonedCheckoutService abandonedCheckoutService;

    public OrderController(OrderService orderService, ResendEmailService resendEmailService, PaymentService paymentService, com.kidsandcloud.ecommerce.repository.CouponRepository couponRepository, com.kidsandcloud.ecommerce.service.AbandonedCheckoutService abandonedCheckoutService) {
        this.orderService = orderService;
        this.resendEmailService = resendEmailService;
        this.paymentService = paymentService;
        this.couponRepository = couponRepository;
        this.abandonedCheckoutService = abandonedCheckoutService;
    }

    @GetMapping
    public List<Order> getAllOrders() {
        return orderService.getAllOrders();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getOrderById(@PathVariable String id,
                                          @RequestParam(required = false) String phone,
                                          HttpServletRequest request) {
        Optional<Order> optOrder = orderService.getOrderById(id);
        if (optOrder.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Order order = optOrder.get();

        // Allow full access for verified Admins or signed-in customers
        String adminHdr = request.getHeader("X-Admin-Token");
        String authHdr = request.getHeader("Authorization");
        String bearer = (authHdr != null && authHdr.startsWith("Bearer ")) ? authHdr.substring(7).trim() : null;
        if (TokenUtil.isValidAdminToken(adminHdr) || TokenUtil.isValidAdminToken(bearer) || TokenUtil.validateTokenAndGetUserId(bearer) != null) {
            return ResponseEntity.ok(order);
        }

        // For public order tracking, require matching 10-digit phone number
        if (phone != null && order.getCustomer() != null && order.getCustomer().getPhone() != null) {
            String reqDigits = phone.replaceAll("\\D", "");
            String ordDigits = order.getCustomer().getPhone().replaceAll("\\D", "");
            if (reqDigits.length() >= 10 && ordDigits.length() >= 10
                    && reqDigits.substring(reqDigits.length() - 10).equals(ordDigits.substring(ordDigits.length() - 10))) {
                return ResponseEntity.ok(order);
            }
        }

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("error", "Phone verification or authentication required to view order details"));
    }

    @PostMapping
    public ResponseEntity<?> createOrder(@RequestBody Order order) {
        // Enforce backend COD eligibility rules
        boolean isCod = "COD".equalsIgnoreCase(order.getPaymentMethod());
        String shippingState = order.getShippingState();
        if (shippingState == null && order.getCustomer() != null) {
            shippingState = order.getCustomer().getState();
            order.setShippingState(shippingState);
        }

        // Validate Coupon Payment Eligibility (Prepaid vs COD)
        if (order.getAppliedCoupon() != null && !order.getAppliedCoupon().trim().isEmpty()) {
            try {
                if (couponRepository != null) {
                    java.util.Optional<com.kidsandcloud.ecommerce.model.Coupon> optC = couponRepository.findByCodeIgnoreCase(order.getAppliedCoupon().trim());
                    if (optC.isPresent()) {
                        com.kidsandcloud.ecommerce.model.Coupon coupon = optC.get();
                        String elig = coupon.getPaymentMethodEligibility();
                        if ("PREPAID".equalsIgnoreCase(elig) && isCod) {
                            Map<String, Object> err = new HashMap<>();
                            err.put("error", "COUPON_NOT_ELIGIBLE_FOR_COD");
                            err.put("message", "Coupon code '" + coupon.getCode() + "' is valid only for Prepaid (Online Payment) orders. It cannot be applied to COD.");
                            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
                        }
                        if ("COD".equalsIgnoreCase(elig) && !isCod) {
                            Map<String, Object> err = new HashMap<>();
                            err.put("error", "COUPON_NOT_ELIGIBLE_FOR_PREPAID");
                            err.put("message", "Coupon code '" + coupon.getCode() + "' is valid only for Cash on Delivery (COD) orders.");
                            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("[OrderController] Failed to check coupon eligibility: {}", e.getMessage());
            }
        }

        if (isCod) {
            PaymentService.CodEligibilityResult codCheck = paymentService.checkCodEligibility(order.getSubtotal(), shippingState);
            if (!codCheck.isEligible()) {
                Map<String, Object> err = new HashMap<>();
                err.put("error", "COD_NOT_ELIGIBLE");
                err.put("message", codCheck.getMessage());
                return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
            }

            // Fixed ₹100 COD shipping charge and advance calculations
            order.setDeliveryFee(100.0);
            order.setTotalAmount(Math.max(0, order.getSubtotal() - order.getDiscount()) + 100.0);
            order.setPaymentMethod("COD");

            // Unverified direct order creation cannot mark COD advance as paid
            order.setPaymentStatus("Pending");
            order.setAmountPaid(0.0);
            order.setBalanceDue(order.getTotalAmount());
            order.setCourierCollectionAmount(order.getBalanceDue());
        } else {
            order.setPaymentMethod("Prepaid");
            if (order.getTotalAmount() <= 0) {
                order.setTotalAmount(Math.max(0, order.getSubtotal() - order.getDiscount()) + order.getDeliveryFee());
            }
            // Unverified direct order creation must start as Pending until Razorpay signature/webhook confirms
            order.setPaymentStatus("Pending");
            order.setAmountPaid(0.0);
            order.setBalanceDue(order.getTotalAmount());
            order.setCourierCollectionAmount(0.0);
        }

        boolean isExistingOrder = false;
        if (order.getId() != null && !order.getId().trim().isEmpty()) {
            Optional<Order> existingOpt = orderService.getOrderById(order.getId());
            if (existingOpt.isPresent()) {
                isExistingOrder = true;
                if (existingOpt.get().isConfirmationEmailSent()) {
                    order.setConfirmationEmailSent(true);
                }
            }
        }

        if (order.getId() == null || order.getId().trim().isEmpty()) {
            int randomNum = 1000 + new Random().nextInt(9000);
            order.setId("IK-" + LocalDate.now().getYear() + "-" + randomNum);
        }
        if (order.getDate() == null) {
            order.setDate(paymentService.getCurrentDateIST());
        }
        if (order.getCreatedAt() == null) {
            order.setCreatedAt(LocalDateTime.now().toString());
        }
        if (order.getOrderTimeIST() == null) {
            order.setOrderTimeIST(paymentService.getCurrentTimeIST());
        }
        if (order.getStatus() == null) {
            order.setStatus("Pending");
        }
        if (order.getStatusTimestamps() == null) {
            order.setStatusTimestamps(new HashMap<>());
        }
        if (!order.getStatusTimestamps().containsKey("Pending")) {
            order.getStatusTimestamps().put("Pending", order.getOrderTimeIST() != null ? order.getOrderTimeIST() : paymentService.getCurrentTimeIST());
        }

        Order saved = orderService.saveOrder(order);

        // Auto-recover any matching abandoned checkout session for this customer
        try {
            if (!isExistingOrder && order.getCustomer() != null && order.getCustomer().getPhone() != null && abandonedCheckoutService != null) {
                abandonedCheckoutService.markAsRecoveredByPhone(order.getCustomer().getPhone(), saved != null ? saved.getId() : order.getId());
            }
        } catch (Exception ex) {
            log.warn("[OrderController] Failed to auto-recover abandoned checkout: {}", ex.getMessage());
        }

        // Asynchronously dispatch Resend Order Confirmation email ONLY for truly brand-new orders
        if (!isExistingOrder && !order.isConfirmationEmailSent()) {
            try {
                final Order orderToEmail = (saved != null) ? saved : order;
                new Thread(() -> {
                    boolean sent = resendEmailService.sendOrderConfirmation(orderToEmail);
                    if (sent) {
                        orderToEmail.setConfirmationEmailSent(true);
                        orderService.saveOrder(orderToEmail);
                    }
                }).start();
            } catch (Exception e) {
                log.error("[OrderController] Failed to initiate email thread: {}", e.getMessage());
            }
        } else {
            log.info("[OrderController] Skipping duplicate confirmation email for order: {}", order.getId());
        }

        return ResponseEntity.ok((saved != null) ? saved : order);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<Order> updateOrderStatus(@PathVariable String id, @RequestBody Map<String, String> statusUpdate) {
        Optional<Order> optOrder = orderService.getOrderById(id);

        if (optOrder.isPresent()) {
            Order order = optOrder.get();
            String newStatus = statusUpdate.get("status");
            String clientTimestamp = statusUpdate.get("timestamp");

            String currentIST = (clientTimestamp != null && !clientTimestamp.trim().isEmpty())
                    ? clientTimestamp.trim()
                    : ZonedDateTime.now(ZoneId.of("Asia/Kolkata"))
                            .format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a 'IST'"));

            if (newStatus != null && !newStatus.trim().isEmpty()) {
                String cleanStatus = newStatus.trim();
                order.setStatus(cleanStatus);

                if (order.getStatusTimestamps() == null) {
                    order.setStatusTimestamps(new HashMap<>());
                }
                order.getStatusTimestamps().put(cleanStatus, currentIST);

                if ("Processing".equalsIgnoreCase(cleanStatus)) {
                    order.setProcessingDate(currentIST);
                } else if ("Shipped".equalsIgnoreCase(cleanStatus)) {
                    order.setShippedDate(currentIST);
                    if (order.getTracking() != null && (order.getTracking().getShippedDate() == null || order.getTracking().getShippedDate().trim().isEmpty())) {
                        order.getTracking().setShippedDate(currentIST);
                    }
                } else if ("Delivered".equalsIgnoreCase(cleanStatus)) {
                    order.setDeliveredDate(currentIST);
                } else if ("Cancelled".equalsIgnoreCase(cleanStatus)) {
                    order.setCancelledDate(currentIST);
                }
            }

            // CRITICAL: Preserve original creation date, time, and createdAt unchanged
            Order saved = orderService.saveOrder(order);
            return ResponseEntity.ok(saved);
        }
        return ResponseEntity.notFound().build();
    }

    /**
     * Admin Control: Record courier cash collection for COD orders.
     * Prevents marking fully paid if amount received is less than total order amount.
     * Keeps full audit history.
     */
    @PostMapping("/{id}/collect-payment")
    public ResponseEntity<?> collectCourierPayment(@PathVariable String id, @RequestBody Map<String, Object> collectionData) {
        Optional<Order> optOrder = orderService.getOrderById(id);
        if (optOrder.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Order order = optOrder.get();
        double amountCollected = collectionData.get("amount") != null ? Double.parseDouble(collectionData.get("amount").toString()) : 0.0;
        String notes = (String) collectionData.getOrDefault("notes", "Courier cash collection received upon delivery");
        String collectedBy = (String) collectionData.getOrDefault("collectedBy", "Admin / Courier Delivery");

        if (amountCollected <= 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "Collection amount must be greater than zero"));
        }

        double remainingDue = order.getBalanceDue();
        if (amountCollected > remainingDue + 0.01) {
            return ResponseEntity.badRequest().body(Map.of("error", String.format("Collection amount (₹%.2f) exceeds remaining balance due (₹%.2f)", amountCollected, remainingDue)));
        }

        // Record payment in audit history
        String timestampIST = paymentService.getCurrentTimeIST();
        PaymentRecord record = new PaymentRecord(
                UUID.randomUUID().toString(),
                "COURIER_COLLECTION",
                amountCollected,
                timestampIST,
                "COURIER-" + System.currentTimeMillis(),
                "SUCCESS",
                collectedBy,
                notes
        );
        order.getPaymentHistory().add(record);

        // Update amounts
        double newAmountPaid = order.getAmountPaid() + amountCollected;
        order.setAmountPaid(newAmountPaid);
        double newBalanceDue = Math.max(0, order.getTotalAmount() - newAmountPaid);
        order.setBalanceDue(newBalanceDue);
        order.setCourierCollectionAmount(newBalanceDue);

        // Update status
        if (newBalanceDue == 0.0) {
            order.setPaymentStatus("Paid");
            order.setCourierCollected(true);
            order.setCourierCollectedDate(timestampIST);
            order.setCourierCollectedAmount(amountCollected);
            order.setCourierNotes(notes);
        } else {
            order.setPaymentStatus("Partially Paid");
        }

        Order saved = orderService.saveOrder(order);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}/tracking")
    public ResponseEntity<Order> updateOrderTracking(@PathVariable String id, @RequestBody com.kidsandcloud.ecommerce.model.ShipmentTracking tracking) {
        Optional<Order> optOrder = orderService.getOrderById(id);

        if (optOrder.isPresent()) {
            Order order = optOrder.get();
            String currentIST = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"))
                    .format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a 'IST'"));

            if (tracking != null && tracking.getUpdatedAt() == null) {
                tracking.setUpdatedAt(LocalDateTime.now().toString());
            }
            if (tracking != null && (tracking.getShippedDate() == null || tracking.getShippedDate().trim().isEmpty())) {
                tracking.setShippedDate(currentIST);
            }
            order.setTracking(tracking);

            if (tracking != null && !"Delivered".equalsIgnoreCase(order.getStatus())) {
                order.setStatus("Shipped");
                if (order.getStatusTimestamps() == null) {
                    order.setStatusTimestamps(new HashMap<>());
                }
                order.getStatusTimestamps().put("Shipped", currentIST);
                if (order.getShippedDate() == null || order.getShippedDate().trim().isEmpty()) {
                    order.setShippedDate(currentIST);
                }
            }

            // Preserve original createdAt and date
            Order saved = orderService.saveOrder(order);

            // Asynchronously dispatch Resend Shipment & Tracking email
            try {
                final Order orderToEmail = (saved != null) ? saved : order;
                if (tracking != null) {
                    new Thread(() -> resendEmailService.sendShipmentNotification(orderToEmail, tracking)).start();
                }
            } catch (Exception e) {
                log.error("[OrderController] Failed to dispatch tracking email thread: {}", e.getMessage());
            }

            return ResponseEntity.ok(saved);
        }
        return ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteOrder(@PathVariable String id) {
        log.info("[OrderController] Received request to permanently delete order #{}", id);
        boolean deleted = orderService.deleteOrder(id);
        return ResponseEntity.ok(Map.of("success", deleted, "id", id));
    }

    @DeleteMapping("/{id}/tracking")
    public ResponseEntity<Order> deleteOrderTracking(@PathVariable String id) {
        Optional<Order> optOrder = orderService.getOrderById(id);

        if (optOrder.isPresent()) {
            Order order = optOrder.get();
            order.setTracking(null);
            if ("Shipped".equalsIgnoreCase(order.getStatus())) {
                order.setStatus("Processing");
            }
            Order saved = orderService.saveOrder(order);
            return ResponseEntity.ok(saved);
        }
        return ResponseEntity.notFound().build();
    }

    /**
     * Re-send official Order Confirmation email to customer and store
     */
    @PostMapping("/{id}/resend-confirmation")
    public ResponseEntity<?> resendConfirmationEmail(@PathVariable String id) {
        Optional<Order> optOrder = orderService.getOrderById(id);
        if (optOrder.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Order order = optOrder.get();
        if (order.getCustomer() == null || order.getCustomer().getEmail() == null || order.getCustomer().getEmail().isBlank() || !order.getCustomer().getEmail().contains("@")) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", "failed",
                    "message", "Customer did not provide an email address. Please send invoice receipt via WhatsApp instead."
            ));
        }

        log.info("[OrderController] Re-sending order confirmation email for #{}", order.getId());
        boolean sent = resendEmailService.sendOrderConfirmation(order);
        if (sent) {
            order.setConfirmationEmailSent(true);
            orderService.saveOrder(order);
            String custEmail = (order.getCustomer() != null && order.getCustomer().getEmail() != null)
                    ? order.getCustomer().getEmail()
                    : "customer";
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", "Order confirmation email successfully sent to " + custEmail,
                    "orderId", order.getId()
            ));
        } else {
            String err = resendEmailService.getLastError();
            boolean limitExceeded = err != null && (err.contains("Daily user sending limit exceeded") || err.contains("5.4.5"));
            String userMsg = limitExceeded
                    ? "Gmail daily sending limit temporarily reached for today (100 emails/day). Please notify customer via WhatsApp Invoice."
                    : "Could not send email: " + (err != null ? err : "Please verify credentials.");
            return ResponseEntity.ok(Map.of(
                    "status", "failed",
                    "limitExceeded", limitExceeded,
                    "message", userMsg
            ));
        }
    }
}
