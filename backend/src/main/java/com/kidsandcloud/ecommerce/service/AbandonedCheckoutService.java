package com.kidsandcloud.ecommerce.service;

import com.kidsandcloud.ecommerce.model.AbandonedCheckout;
import com.kidsandcloud.ecommerce.repository.AbandonedCheckoutRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AbandonedCheckoutService {

    private static final Logger log = LoggerFactory.getLogger(AbandonedCheckoutService.class);

    private final AbandonedCheckoutRepository repository;
    private final Map<String, AbandonedCheckout> memoryStore = new ConcurrentHashMap<>();

    private static final DateTimeFormatter IST_FORMATTER = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a 'IST'");

    public AbandonedCheckoutService(AbandonedCheckoutRepository repository) {
        this.repository = repository;
    }

    private String getCurrentISTTime() {
        return ZonedDateTime.now(ZoneId.of("Asia/Kolkata")).format(IST_FORMATTER);
    }

    private String getCurrentIso() {
        return Instant.now().toString();
    }

    /**
     * Save or upsert an abandoned checkout session.
     * Intelligently avoids duplicate entries for the same customer phone within a session.
     */
    public AbandonedCheckout saveOrUpdate(AbandonedCheckout checkout) {
        if (checkout == null) return null;

        String nowIso = getCurrentIso();
        String nowIST = getCurrentISTTime();

        // 1. If explicit ID provided, check for existing
        if (checkout.getId() != null && !checkout.getId().trim().isEmpty()) {
            Optional<AbandonedCheckout> existing = getById(checkout.getId());
            if (existing.isPresent()) {
                AbandonedCheckout target = existing.get();
                if (checkout.getCustomer() != null) target.setCustomer(checkout.getCustomer());
                if (checkout.getItems() != null && !checkout.getItems().isEmpty()) target.setItems(checkout.getItems());
                target.setSubtotal(checkout.getSubtotal());
                target.setDiscount(checkout.getDiscount());
                target.setDeliveryFee(checkout.getDeliveryFee());
                target.setTotalAmount(checkout.getTotalAmount());
                target.setShippingZone(checkout.getShippingZone());
                target.setShippingState(checkout.getShippingState());
                target.setAppliedCoupon(checkout.getAppliedCoupon());
                if (checkout.getPaymentMethod() != null) target.setPaymentMethod(checkout.getPaymentMethod());
                if (checkout.getRazorpayOrderId() != null) target.setRazorpayOrderId(checkout.getRazorpayOrderId());
                target.setUpdatedAt(nowIso);
                return persist(target);
            }
        }

        // 2. Check for recent abandoned entry by same phone to avoid duplicates
        String phone = checkout.getCustomer() != null ? checkout.getCustomer().getPhone() : null;
        if (phone != null && !phone.trim().isEmpty()) {
            phone = phone.replaceAll("[^0-9]", "");
            if (phone.length() >= 10) {
                String cleanPhone = phone.substring(phone.length() - 10);
                for (AbandonedCheckout existing : getAll()) {
                    if ("ABANDONED".equalsIgnoreCase(existing.getStatus()) && existing.getCustomer() != null) {
                        String rawEx = existing.getCustomer().getPhone();
                        String exPhone = rawEx != null ? rawEx.replaceAll("[^0-9]", "") : "";
                        if (exPhone.endsWith(cleanPhone)) {
                            // Update this existing record
                            existing.setCustomer(checkout.getCustomer());
                            if (checkout.getItems() != null && !checkout.getItems().isEmpty()) {
                                existing.setItems(checkout.getItems());
                            }
                            existing.setSubtotal(checkout.getSubtotal());
                            existing.setDiscount(checkout.getDiscount());
                            existing.setDeliveryFee(checkout.getDeliveryFee());
                            existing.setTotalAmount(checkout.getTotalAmount());
                            existing.setShippingZone(checkout.getShippingZone());
                            existing.setShippingState(checkout.getShippingState());
                            existing.setAppliedCoupon(checkout.getAppliedCoupon());
                            if (checkout.getPaymentMethod() != null) existing.setPaymentMethod(checkout.getPaymentMethod());
                            if (checkout.getRazorpayOrderId() != null) existing.setRazorpayOrderId(checkout.getRazorpayOrderId());
                            existing.setUpdatedAt(nowIso);
                            return persist(existing);
                        }
                    }
                }
            }
        }

        // 3. Brand new abandoned record
        if (checkout.getId() == null || checkout.getId().trim().isEmpty()) {
            checkout.setId("abn-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 6));
        }
        checkout.setCreatedAt(nowIso);
        checkout.setUpdatedAt(nowIso);
        checkout.setCheckoutTimeIST(nowIST);
        if (checkout.getStatus() == null || checkout.getStatus().trim().isEmpty()) {
            checkout.setStatus("ABANDONED");
        }

        return persist(checkout);
    }

    private AbandonedCheckout persist(AbandonedCheckout checkout) {
        memoryStore.put(checkout.getId(), checkout);
        try {
            return repository.save(checkout);
        } catch (Throwable t) {
            log.warn("[AbandonedCheckoutService] MongoDB unavailable for save: {}. Retained in memory.", t.getMessage());
            return checkout;
        }
    }

    public List<AbandonedCheckout> getAll() {
        try {
            List<AbandonedCheckout> list = repository.findAllByOrderByCreatedAtDesc();
            if (list != null) {
                for (AbandonedCheckout a : list) {
                    if (a.getId() != null) memoryStore.put(a.getId(), a);
                }
                return list;
            }
        } catch (Throwable t) {
            log.warn("[AbandonedCheckoutService] MongoDB unavailable for getAll: {}", t.getMessage());
        }

        List<AbandonedCheckout> list = new ArrayList<>(memoryStore.values());
        list.sort((a, b) -> {
            String ca = a.getCreatedAt() != null ? a.getCreatedAt() : "";
            String cb = b.getCreatedAt() != null ? b.getCreatedAt() : "";
            return cb.compareTo(ca);
        });
        return list;
    }

    public Optional<AbandonedCheckout> getById(String id) {
        if (id == null) return Optional.empty();
        try {
            Optional<AbandonedCheckout> opt = repository.findById(id);
            if (opt.isPresent()) {
                memoryStore.put(id, opt.get());
                return opt;
            }
        } catch (Throwable ignored) {}
        return Optional.ofNullable(memoryStore.get(id));
    }

    public boolean markAsRecovered(String id, String orderId) {
        Optional<AbandonedCheckout> opt = getById(id);
        if (opt.isPresent()) {
            AbandonedCheckout c = opt.get();
            c.setStatus("RECOVERED");
            c.setRecoveredOrderId(orderId);
            c.setRecoveredAt(getCurrentISTTime());
            c.setUpdatedAt(getCurrentIso());
            persist(c);
            log.info("[AbandonedCheckoutService] Abandoned checkout {} marked as RECOVERED with Order {}", id, orderId);
            return true;
        }
        return false;
    }

    /**
     * Called automatically when an order is confirmed, matching customer phone.
     */
    public void markAsRecoveredByPhone(String rawPhone, String orderId) {
        if (rawPhone == null) return;
        String phone = rawPhone.replaceAll("[^0-9]", "");
        if (phone.length() < 10) return;
        String cleanPhone = phone.substring(phone.length() - 10);

        List<AbandonedCheckout> all = getAll();
        for (AbandonedCheckout a : all) {
            if ("ABANDONED".equalsIgnoreCase(a.getStatus()) && a.getCustomer() != null && a.getCustomer().getPhone() != null) {
                String exPhone = a.getCustomer().getPhone().replaceAll("[^0-9]", "");
                if (exPhone.endsWith(cleanPhone)) {
                    a.setStatus("RECOVERED");
                    a.setRecoveredOrderId(orderId);
                    a.setRecoveredAt(getCurrentISTTime());
                    a.setUpdatedAt(getCurrentIso());
                    persist(a);
                    log.info("[AbandonedCheckoutService] Auto-recovered abandoned checkout {} for phone {}", a.getId(), cleanPhone);
                }
            }
        }
    }

    /**
     * Finds the most recent abandoned checkout matching customer phone (last 10 digits).
     */
    public Optional<AbandonedCheckout> findLatestByPhone(String rawPhone) {
        if (rawPhone == null) return Optional.empty();
        String phone = rawPhone.replaceAll("[^0-9]", "");
        if (phone.length() < 10) return Optional.empty();
        String cleanPhone = phone.substring(phone.length() - 10);

        List<AbandonedCheckout> all = getAll();
        for (AbandonedCheckout a : all) {
            if (a.getCustomer() != null && a.getCustomer().getPhone() != null) {
                String exPhone = a.getCustomer().getPhone().replaceAll("[^0-9]", "");
                if (exPhone.endsWith(cleanPhone)) {
                    return Optional.of(a);
                }
            }
        }
        return Optional.empty();
    }

    public Optional<AbandonedCheckout> findLatestByEmail(String rawEmail) {
        if (rawEmail == null || rawEmail.trim().isEmpty()) return Optional.empty();
        String cleanEmail = rawEmail.trim().toLowerCase();

        List<AbandonedCheckout> all = getAll();
        for (AbandonedCheckout a : all) {
            if (a.getCustomer() != null && a.getCustomer().getEmail() != null) {
                if (a.getCustomer().getEmail().trim().equalsIgnoreCase(cleanEmail)) {
                    return Optional.of(a);
                }
            }
        }
        return Optional.empty();
    }

    public Optional<AbandonedCheckout> findLatestByAmount(double amount) {
        if (amount <= 0) return Optional.empty();
        List<AbandonedCheckout> all = getAll();
        // Only match an active, unrecovered abandoned checkout to prevent cross-customer session theft
        for (AbandonedCheckout a : all) {
            if (!"RECOVERED".equalsIgnoreCase(a.getStatus()) && Math.abs(a.getTotalAmount() - amount) < 1.0) {
                return Optional.of(a);
            }
        }
        return Optional.empty();
    }

    public boolean updateNotes(String id, String notes) {
        Optional<AbandonedCheckout> opt = getById(id);
        if (opt.isPresent()) {
            AbandonedCheckout c = opt.get();
            c.setNotes(notes);
            c.setUpdatedAt(getCurrentIso());
            persist(c);
            return true;
        }
        return false;
    }

    public boolean delete(String id) {
        memoryStore.remove(id);
        try {
            repository.deleteById(id);
            return true;
        } catch (Throwable t) {
            log.warn("[AbandonedCheckoutService] MongoDB unavailable for delete: {}", t.getMessage());
            return true;
        }
    }
}
