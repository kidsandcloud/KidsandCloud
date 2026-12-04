package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.Coupon;
import com.kidsandcloud.ecommerce.repository.CouponRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/coupons")
@CrossOrigin(origins = "*")
public class CouponController {

    private static final Logger log = LoggerFactory.getLogger(CouponController.class);

    private final CouponRepository couponRepository;
    private final Map<String, Coupon> fallbackCoupons = new ConcurrentHashMap<>();

    public CouponController(CouponRepository couponRepository) {
        this.couponRepository = couponRepository;
        initDefaultCoupons();
    }

    private void initDefaultCoupons() {
        // Pure user data only: clean slate for production
    }

    @GetMapping
    public List<Coupon> getAllCoupons() {
        try {
            List<Coupon> list = couponRepository.findAll();
            if (list != null && !list.isEmpty()) {
                for (Coupon c : list) {
                    fallbackCoupons.put(c.getId(), c);
                }
                return list;
            }
        } catch (Throwable t) {
            log.warn("[CouponController] MongoDB unavailable for getAllCoupons: {}. Serving from in-memory fallback.", t.getMessage());
        }
        return new ArrayList<>(fallbackCoupons.values());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Coupon> getCouponById(@PathVariable String id) {
        try {
            Optional<Coupon> coupon = couponRepository.findById(id);
            if (coupon.isPresent()) {
                fallbackCoupons.put(coupon.get().getId(), coupon.get());
                return ResponseEntity.ok(coupon.get());
            }
        } catch (Throwable t) {
            log.warn("[CouponController] MongoDB unavailable for getCouponById: {}", t.getMessage());
        }

        Coupon fallback = fallbackCoupons.get(id);
        if (fallback == null) {
            fallback = fallbackCoupons.values().stream()
                    .filter(c -> c.getCode() != null && c.getCode().equalsIgnoreCase(id))
                    .findFirst().orElse(null);
        }
        return (fallback != null) ? ResponseEntity.ok(fallback) : ResponseEntity.notFound().build();
    }

    @GetMapping("/validate/{code}")
    public ResponseEntity<Coupon> validateCouponCode(@PathVariable String code) {
        if (code == null || code.trim().isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        String cleanCode = code.trim().toUpperCase();

        try {
            Optional<Coupon> coupon = couponRepository.findByCodeIgnoreCase(cleanCode);
            if (coupon.isPresent()) {
                fallbackCoupons.put(coupon.get().getId(), coupon.get());
                return ResponseEntity.ok(coupon.get());
            }
        } catch (Throwable t) {
            log.warn("[CouponController] MongoDB unavailable for validateCouponCode: {}", t.getMessage());
        }

        Coupon fallback = fallbackCoupons.values().stream()
                .filter(c -> c.getCode() != null && c.getCode().equalsIgnoreCase(cleanCode))
                .findFirst().orElse(null);

        return (fallback != null) ? ResponseEntity.ok(fallback) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public Coupon createOrUpdateCoupon(@RequestBody Coupon coupon) {
        if (coupon.getCode() != null) {
            coupon.setCode(coupon.getCode().trim().toUpperCase());
        }
        if (coupon.getId() == null || coupon.getId().trim().isEmpty() || "undefined".equals(coupon.getId())) {
            // Check if existing by code
            Coupon existing = fallbackCoupons.values().stream()
                    .filter(c -> c.getCode() != null && c.getCode().equalsIgnoreCase(coupon.getCode()))
                    .findFirst().orElse(null);
            if (existing != null) {
                coupon.setId(existing.getId());
            } else {
                coupon.setId("coup-" + System.currentTimeMillis());
            }
        }
        if (coupon.getStatus() == null) {
            coupon.setStatus("Active");
        }

        Coupon saved = null;
        try {
            saved = couponRepository.save(coupon);
        } catch (Throwable t) {
            log.warn("[CouponController] MongoDB unavailable during save: {}. Storing in memory store.", t.getMessage());
            saved = coupon;
        }

        fallbackCoupons.put(coupon.getId(), coupon);
        return (saved != null) ? saved : coupon;
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCoupon(@PathVariable String id) {
        try {
            if (couponRepository.existsById(id)) {
                couponRepository.deleteById(id);
            } else {
                Optional<Coupon> byCode = couponRepository.findByCodeIgnoreCase(id);
                byCode.ifPresent(c -> couponRepository.deleteById(c.getId()));
            }
        } catch (Throwable t) {
            log.warn("[CouponController] MongoDB unavailable during delete: {}", t.getMessage());
        }

        fallbackCoupons.remove(id);
        fallbackCoupons.entrySet().removeIf(entry -> entry.getValue().getCode() != null && entry.getValue().getCode().equalsIgnoreCase(id));

        return ResponseEntity.noContent().build();
    }
}
