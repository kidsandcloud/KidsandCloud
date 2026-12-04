package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.FreeShippingRules;
import com.kidsandcloud.ecommerce.model.ShippingZone;
import com.kidsandcloud.ecommerce.repository.FreeShippingRulesRepository;
import com.kidsandcloud.ecommerce.repository.ShippingZoneRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/shipping-zones")
@CrossOrigin(origins = "*")
public class ShippingZoneController {

    private static final Logger log = LoggerFactory.getLogger(ShippingZoneController.class);

    private final ShippingZoneRepository shippingZoneRepository;
    private final FreeShippingRulesRepository freeShippingRulesRepository;
    private final Map<String, ShippingZone> inMemoryZones = new ConcurrentHashMap<>();
    private final Map<String, FreeShippingRules> inMemoryRules = new ConcurrentHashMap<>();

    public ShippingZoneController(ShippingZoneRepository shippingZoneRepository,
                                  FreeShippingRulesRepository freeShippingRulesRepository) {
        this.shippingZoneRepository = shippingZoneRepository;
        this.freeShippingRulesRepository = freeShippingRulesRepository;
        initDefaultZones();
        initDefaultRules();
    }

    private void initDefaultZones() {
        List<ShippingZone> defaults = Arrays.asList(
                new ShippingZone("zone-1", "Tamil Nadu", "Tamil Nadu", 40, "₹40", "Active", "1 - 2 Days"),
                new ShippingZone("zone-2", "Puducherry", "Puducherry", 40, "₹40", "Active", "1 - 2 Days"),
                new ShippingZone("zone-3", "Karnataka", "Karnataka", 50, "₹50", "Active", "2 - 3 Days"),
                new ShippingZone("zone-4", "Kerala", "Kerala", 50, "₹50", "Active", "2 - 3 Days"),
                new ShippingZone("zone-5", "Andhra Pradesh", "Andhra Pradesh", 50, "₹50", "Active", "2 - 4 Days"),
                new ShippingZone("zone-6", "Telangana", "Telangana", 50, "₹50", "Active", "2 - 4 Days"),
                new ShippingZone("zone-7", "Maharashtra", "Maharashtra", 70, "₹70", "Active", "3 - 5 Days"),
                new ShippingZone("zone-8", "Delhi", "Delhi", 70, "₹70", "Active", "4 - 6 Days"),
                new ShippingZone("zone-9", "Special Remote & Hill Regions", "Special Remote & Hill Regions", 120, "₹120", "Active", "5 - 8 Days")
        );
        for (ShippingZone z : defaults) {
            inMemoryZones.put(z.getId(), z);
        }
    }

    private void initDefaultRules() {
        FreeShippingRules defaultRule = new FreeShippingRules();
        defaultRule.setId("rule-default-combo");
        defaultRule.setName("Tamil Nadu Free Delivery");
        defaultRule.setMode("CART_AMOUNT");
        defaultRule.setMinOrderAmount(400);
        defaultRule.setStateScope("Tamil Nadu");
        defaultRule.setEnabled(true);
        defaultRule.setAllowCouponsWithFreeShipping(false);
        defaultRule.setBannerText("🚚 FREE Delivery across Tamil Nadu on orders above ₹400!");
        inMemoryRules.put(defaultRule.getId(), defaultRule);
    }

    // ==========================================
    // 1. SHIPPING ZONES CRUD
    // ==========================================

    @GetMapping
    public List<ShippingZone> getAllShippingZones() {
        try {
            List<ShippingZone> mongoZones = shippingZoneRepository.findAll();
            if (!mongoZones.isEmpty()) {
                for (ShippingZone mz : mongoZones) {
                    inMemoryZones.put(mz.getId(), mz);
                }
                return mongoZones;
            }
        } catch (Exception e) {
            log.warn("[ShippingZoneController] MongoDB unavailable, using in-memory shipping zones: {}", e.getMessage());
        }
        return new ArrayList<>(inMemoryZones.values());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ShippingZone> getShippingZoneById(@PathVariable String id) {
        try {
            Optional<ShippingZone> zone = shippingZoneRepository.findById(id);
            if (zone.isPresent()) return ResponseEntity.ok(zone.get());
        } catch (Exception e) {
            log.warn("[ShippingZoneController] MongoDB unavailable for findById: {}", e.getMessage());
        }

        ShippingZone mem = inMemoryZones.get(id);
        return mem != null ? ResponseEntity.ok(mem) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public ShippingZone createOrUpdateShippingZone(@RequestBody ShippingZone zone) {
        if (zone.getId() == null || zone.getId().trim().isEmpty() || "undefined".equals(zone.getId())) {
            zone.setId("zone-" + System.currentTimeMillis());
        }
        if (zone.getRate() == null || zone.getRate().trim().isEmpty()) {
            zone.setRate("₹" + (int) zone.getAmount());
        }
        if (zone.getStatus() == null) {
            zone.setStatus("Active");
        }
        if (zone.getDeliveryDays() == null || zone.getDeliveryDays().trim().isEmpty()) {
            zone.setDeliveryDays("1 - 3 Days");
        }

        inMemoryZones.put(zone.getId(), zone);

        try {
            return shippingZoneRepository.save(zone);
        } catch (Exception e) {
            log.warn("[ShippingZoneController] MongoDB unavailable for save, persisted in memory: {}", e.getMessage());
            return zone;
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteShippingZone(@PathVariable String id) {
        inMemoryZones.remove(id);
        try {
            if (shippingZoneRepository.existsById(id)) {
                shippingZoneRepository.deleteById(id);
                return ResponseEntity.noContent().build();
            }
        } catch (Exception e) {
            log.warn("[ShippingZoneController] MongoDB unavailable for delete: {}", e.getMessage());
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }

    // ==========================================
    // 2. FREE SHIPPING RULES CRUD (Multiple Rules)
    // ==========================================

    @GetMapping("/rules")
    public List<FreeShippingRules> getAllFreeShippingRules() {
        try {
            List<FreeShippingRules> list = freeShippingRulesRepository.findAll();
            if (!list.isEmpty()) {
                for (FreeShippingRules r : list) {
                    if (r.getId() != null) inMemoryRules.put(r.getId(), r);
                }
                return list;
            }
        } catch (Exception e) {
            log.warn("[ShippingZoneController] MongoDB unavailable for getAllFreeShippingRules: {}", e.getMessage());
        }

        if (inMemoryRules.isEmpty()) {
            initDefaultRules();
        }
        return new ArrayList<>(inMemoryRules.values());
    }

    @GetMapping("/rules/{id}")
    public ResponseEntity<FreeShippingRules> getFreeShippingRuleById(@PathVariable String id) {
        try {
            Optional<FreeShippingRules> opt = freeShippingRulesRepository.findById(id);
            if (opt.isPresent()) return ResponseEntity.ok(opt.get());
        } catch (Exception e) {
            log.warn("[ShippingZoneController] MongoDB unavailable for getFreeShippingRuleById: {}", e.getMessage());
        }

        FreeShippingRules mem = inMemoryRules.get(id);
        return mem != null ? ResponseEntity.ok(mem) : ResponseEntity.notFound().build();
    }

    @PostMapping("/rules")
    public ResponseEntity<FreeShippingRules> saveFreeShippingRule(@RequestBody FreeShippingRules rule) {
        if (rule == null) {
            return ResponseEntity.badRequest().build();
        }
        if (rule.getId() == null || rule.getId().trim().isEmpty() || "undefined".equals(rule.getId())) {
            rule.setId("rule-" + System.currentTimeMillis());
        }
        if (rule.getName() == null || rule.getName().trim().isEmpty()) {
            rule.setName("Free Shipping (" + rule.getMode() + ")");
        }

        inMemoryRules.put(rule.getId(), rule);

        try {
            FreeShippingRules saved = freeShippingRulesRepository.save(rule);
            return ResponseEntity.ok(saved);
        } catch (Exception e) {
            log.warn("[ShippingZoneController] MongoDB unavailable for saveFreeShippingRule, saved in memory: {}", e.getMessage());
            return ResponseEntity.ok(rule);
        }
    }

    @DeleteMapping("/rules/{id}")
    public ResponseEntity<Void> deleteFreeShippingRule(@PathVariable String id) {
        inMemoryRules.remove(id);
        try {
            if (freeShippingRulesRepository.existsById(id)) {
                freeShippingRulesRepository.deleteById(id);
                return ResponseEntity.noContent().build();
            }
        } catch (Exception e) {
            log.warn("[ShippingZoneController] MongoDB unavailable for deleteFreeShippingRule: {}", e.getMessage());
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.noContent().build();
    }
}
