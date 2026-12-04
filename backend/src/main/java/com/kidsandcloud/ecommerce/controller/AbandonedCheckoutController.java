package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.AbandonedCheckout;
import com.kidsandcloud.ecommerce.service.AbandonedCheckoutService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/abandoned-checkouts")
@CrossOrigin(origins = "*")
public class AbandonedCheckoutController {

    private static final Logger log = LoggerFactory.getLogger(AbandonedCheckoutController.class);

    private final AbandonedCheckoutService abandonedCheckoutService;

    public AbandonedCheckoutController(AbandonedCheckoutService abandonedCheckoutService) {
        this.abandonedCheckoutService = abandonedCheckoutService;
    }

    /**
     * Save or update an abandoned checkout lead
     */
    @PostMapping
    public ResponseEntity<AbandonedCheckout> saveCheckoutSession(@RequestBody AbandonedCheckout checkout) {
        try {
            AbandonedCheckout saved = abandonedCheckoutService.saveOrUpdate(checkout);
            return ResponseEntity.ok(saved);
        } catch (Exception e) {
            log.error("[AbandonedCheckoutController] Error saving abandoned checkout: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    /**
     * List all abandoned checkouts (for Admin panel)
     */
    @GetMapping
    public List<AbandonedCheckout> getAllCheckouts(@RequestParam(required = false) String status) {
        List<AbandonedCheckout> list = abandonedCheckoutService.getAll();
        if (status != null && !status.trim().isEmpty()) {
            return list.stream()
                    .filter(a -> status.equalsIgnoreCase(a.getStatus()))
                    .toList();
        }
        return list;
    }

    /**
     * Get single record
     */
    @GetMapping("/{id}")
    public ResponseEntity<AbandonedCheckout> getCheckoutById(@PathVariable String id) {
        Optional<AbandonedCheckout> opt = abandonedCheckoutService.getById(id);
        return opt.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    /**
     * Mark an abandoned checkout as recovered
     */
    @PutMapping("/{id}/recover")
    public ResponseEntity<?> markRecovered(@PathVariable String id, @RequestBody(required = false) Map<String, String> body) {
        String orderId = body != null ? body.get("orderId") : "MANUAL_RECOVERY";
        boolean ok = abandonedCheckoutService.markAsRecovered(id, orderId);
        if (ok) {
            return ResponseEntity.ok(Map.of("success", true, "message", "Marked as recovered"));
        }
        return ResponseEntity.notFound().build();
    }

    /**
     * Update admin notes on follow-up
     */
    @PutMapping("/{id}/notes")
    public ResponseEntity<?> updateNotes(@PathVariable String id, @RequestBody Map<String, String> body) {
        String notes = body != null ? body.get("notes") : "";
        boolean ok = abandonedCheckoutService.updateNotes(id, notes);
        if (ok) {
            return ResponseEntity.ok(Map.of("success", true, "notes", notes));
        }
        return ResponseEntity.notFound().build();
    }

    /**
     * Delete an abandoned checkout
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteCheckout(@PathVariable String id) {
        boolean ok = abandonedCheckoutService.delete(id);
        return ResponseEntity.ok(Map.of("success", ok));
    }
}

