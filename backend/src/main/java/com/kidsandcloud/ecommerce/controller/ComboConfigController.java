package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.ComboConfig;
import com.kidsandcloud.ecommerce.model.Product;
import com.kidsandcloud.ecommerce.repository.ComboConfigRepository;
import com.kidsandcloud.ecommerce.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/combos")
@CrossOrigin(origins = "*")
public class ComboConfigController {

    private static final Logger log = LoggerFactory.getLogger(ComboConfigController.class);

    private final ComboConfigRepository comboConfigRepository;
    private final ProductRepository productRepository;

    public ComboConfigController(ComboConfigRepository comboConfigRepository, ProductRepository productRepository) {
        this.comboConfigRepository = comboConfigRepository;
        this.productRepository = productRepository;
    }

    private String getNowTimestamp() {
        return LocalDateTime.now().format(DateTimeFormatter.ISO_DATE_TIME);
    }

    /**
     * Get all combo configurations (Admin panel)
     */
    @GetMapping
    public List<ComboConfig> getAllComboConfigs() {
        return comboConfigRepository.findAll();
    }

    /**
     * Get single combo config by ID
     */
    @GetMapping("/{id}")
    public ResponseEntity<ComboConfig> getComboConfigById(@PathVariable String id) {
        return comboConfigRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * Get active combo configuration for a specific product
     * (Called by Product Detail page when user views a product)
     */
    @GetMapping("/product/{productId}")
    public ResponseEntity<ComboConfig> getActiveComboByProduct(@PathVariable String productId) {
        Optional<ComboConfig> configOpt = comboConfigRepository.findFirstByProductIdAndActiveTrue(productId);
        if (configOpt.isPresent()) {
            return ResponseEntity.ok(configOpt.get());
        }

        // Fallback: check if any config exists for product
        List<ComboConfig> allForProduct = comboConfigRepository.findByProductId(productId);
        if (!allForProduct.isEmpty()) {
            return ResponseEntity.ok(allForProduct.get(0));
        }

        return ResponseEntity.notFound().build();
    }

    /**
     * Create a new combo selection configuration
     */
    @PostMapping
    public ResponseEntity<?> createComboConfig(@RequestBody ComboConfig config) {
        if (config.getProductId() == null || config.getProductId().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "productId is required"));
        }

        if (config.getSelectionLimit() <= 0) {
            config.setSelectionLimit(4);
        }

        // Auto-enrich product details if missing
        if ((config.getProductName() == null || config.getProductName().trim().isEmpty())
                && productRepository != null) {
            Optional<Product> prodOpt = productRepository.findById(config.getProductId());
            if (prodOpt.isPresent()) {
                Product p = prodOpt.get();
                config.setProductName(p.getName());
                config.setProductImage(p.getImage() != null ? p.getImage() : p.getImageUrl());
            }
        }

        if (config.getVarieties() == null || config.getVarieties().isEmpty()) {
            config.setVarieties(new ArrayList<>(getDefaultVarieties()));
        }

        if (config.getId() == null || config.getId().trim().isEmpty()) {
            config.setId("combo-" + UUID.randomUUID().toString().substring(0, 8));
        }

        String now = getNowTimestamp();
        config.setCreatedAt(now);
        config.setUpdatedAt(now);

        ComboConfig saved = comboConfigRepository.save(config);
        log.info("[ComboConfig] Created combo config '{}' for product '{}' (Limit: {})",
                saved.getId(), saved.getProductId(), saved.getSelectionLimit());
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    /**
     * Update an existing combo selection configuration
     */
    @PutMapping("/{id}")
    public ResponseEntity<?> updateComboConfig(@PathVariable String id, @RequestBody ComboConfig updated) {
        Optional<ComboConfig> existingOpt = comboConfigRepository.findById(id);
        if (existingOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        ComboConfig existing = existingOpt.get();

        if (updated.getProductId() != null && !updated.getProductId().trim().isEmpty()) {
            existing.setProductId(updated.getProductId().trim());
        }
        if (updated.getProductName() != null && !updated.getProductName().trim().isEmpty()) {
            existing.setProductName(updated.getProductName().trim());
        }
        if (updated.getProductImage() != null) {
            existing.setProductImage(updated.getProductImage());
        }

        if (updated.getSelectionLimit() > 0) {
            existing.setSelectionLimit(updated.getSelectionLimit());
            existing.setMinSelection(updated.getSelectionLimit());
        }

        if (updated.getVarieties() != null) {
            existing.setVarieties(updated.getVarieties());
        }

        if (updated.getInstructions() != null) {
            existing.setInstructions(updated.getInstructions());
        }

        existing.setActive(updated.isActive());
        existing.setUpdatedAt(getNowTimestamp());

        ComboConfig saved = comboConfigRepository.save(existing);
        log.info("[ComboConfig] Updated combo config '{}' for product '{}' (Limit: {}, Varieties: {})",
                saved.getId(), saved.getProductId(), saved.getSelectionLimit(), saved.getVarieties().size());
        return ResponseEntity.ok(saved);
    }

    /**
     * Delete combo selection configuration
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteComboConfig(@PathVariable String id) {
        if (!comboConfigRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        comboConfigRepository.deleteById(id);
        log.info("[ComboConfig] Deleted combo config '{}'", id);
        return ResponseEntity.ok(Map.of("message", "Combo configuration deleted successfully", "id", id));
    }

    /**
     * Helper standard list of popular baby &amp; mother combo styles
     */
    public static List<String> getDefaultVarieties() {
        return Arrays.asList(
                "Newborn Kimono Bodysuit (0-3M)",
                "Organic Cotton Footie Sleepsuit (3-6M)",
                "Pastel Floral Romper (6-12M)",
                "Baby Boy Ribbed Cotton Set (3-6M)",
                "Baby Girl Frill Sleeve Frock (6-12M)",
                "Maternity Nursing Dress - Pink Blossom (M)",
                "Concealed Feeding A-Line Kurti - Sage (L)",
                "Mom & Baby Matching Co-ord Set (XL)",
                "Bamboo Cotton Swaddle Wrap",
                "Baby Muslin Washcloths & Bibs Set",
                "Pure Cotton Newborn Nappy Pack",
                "Baby Shower Deluxe Gift Hamper"
        );
    }
}

