package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.config.LocalFallbackStore;
import com.kidsandcloud.ecommerce.model.Product;
import com.kidsandcloud.ecommerce.model.WeightOption;
import com.kidsandcloud.ecommerce.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/products")
@CrossOrigin(origins = "*")
public class ProductController {

    private static final Logger log = LoggerFactory.getLogger(ProductController.class);
    private static final String LOCAL_FILE = "products.json";

    private final ProductRepository productRepository;
    private final Map<String, Product> fallbackProducts = LocalFallbackStore.loadMap(LOCAL_FILE, Product.class, Product::getId);
    private volatile List<Product> cachedAllProducts = null;
    private volatile long lastProductCacheTime = 0;
    private static final long PRODUCT_CACHE_TTL_MS = 60_000;
    private final java.util.concurrent.ExecutorService cacheExecutor = java.util.concurrent.Executors.newSingleThreadExecutor();
    private final java.util.concurrent.atomic.AtomicBoolean isRefreshing = new java.util.concurrent.atomic.AtomicBoolean(false);

    public ProductController(ProductRepository productRepository) {
        this.productRepository = productRepository;
        initDefaultProducts();
    }

    private void initDefaultProducts() {
        // Clean slate for live production store
    }

    public List<Product> getAllProducts(String category) {
        return getAllProducts(category, false, null, null);
    }

    @GetMapping
    public List<Product> getAllProducts(@RequestParam(required = false) String category,
                                        @RequestParam(required = false, defaultValue = "false") boolean includeInactive,
                                        jakarta.servlet.http.HttpServletRequest request,
                                        jakarta.servlet.http.HttpServletResponse response) {
        boolean isFilter = (category != null && !category.equalsIgnoreCase("all") && !category.trim().isEmpty());

        long cacheTime = lastProductCacheTime;
        String etag = "\"" + cacheTime + (includeInactive ? "-all" : "-act") + (isFilter ? "-" + category.hashCode() : "") + "\"";

        if (response != null) {
            response.setHeader("ETag", etag);
            boolean isAdminReq = includeInactive || (request != null && request.getHeader("X-Admin-Token") != null);
            response.setHeader("Cache-Control", isAdminReq ? "no-cache, no-store, must-revalidate" : "no-cache, must-revalidate");
        }

        if (request != null && etag.equals(request.getHeader("If-None-Match")) && cachedAllProducts != null) {
            if (response != null) {
                response.setStatus(jakarta.servlet.http.HttpServletResponse.SC_NOT_MODIFIED);
            }
            return null;
        }

        List<Product> allProducts = cachedAllProducts;
        if (allProducts != null && (System.currentTimeMillis() - lastProductCacheTime >= PRODUCT_CACHE_TTL_MS)) {
            if (isRefreshing.compareAndSet(false, true)) {
                cacheExecutor.submit(() -> {
                    try {
                        List<Product> list = productRepository.findAll();
                        if (list != null) {
                            cachedAllProducts = list;
                            lastProductCacheTime = System.currentTimeMillis();
                            fallbackProducts.clear();
                            for (Product p : list) {
                                fallbackProducts.put(p.getId(), p);
                            }
                        }
                    } catch (Throwable t) {
                        log.debug("[ProductController] Background refresh error: {}", t.getMessage());
                    } finally {
                        isRefreshing.set(false);
                    }
                });
            }
        } else if (allProducts == null) {
            try {
                List<Product> list = productRepository.findAll();
                if (list != null) {
                    allProducts = list;
                    cachedAllProducts = list;
                    lastProductCacheTime = System.currentTimeMillis();
                    fallbackProducts.clear();
                    for (Product p : list) {
                        fallbackProducts.put(p.getId(), p);
                    }
                }
            } catch (Throwable t) {
                log.warn("[ProductController] MongoDB initial load: {}", t.getMessage());
                allProducts = new ArrayList<>(fallbackProducts.values());
            }
        }
        if (allProducts == null) {
            allProducts = new ArrayList<>(fallbackProducts.values());
        }

        List<Product> visibleProducts = includeInactive
                ? allProducts
                : allProducts.stream()
                    .filter(p -> p.getStatus() == null || !"inactive".equalsIgnoreCase(p.getStatus().trim()))
                    .collect(Collectors.toList());

        if (!isFilter) {
            return visibleProducts;
        }

        String target = category.trim().toLowerCase();
        String normTarget = target.replaceAll("[^a-z0-9]", "");

        return visibleProducts.stream().filter(p -> {
            String pCat = (p.getCategory() != null) ? p.getCategory().toLowerCase().trim() : "";
            String pName = (p.getCategoryName() != null) ? p.getCategoryName().toLowerCase().trim() : "";
            String pTitle = (p.getName() != null) ? p.getName().toLowerCase().trim() : "";
            String pSub = (p.getSubcategory() != null) ? p.getSubcategory().toLowerCase().trim() : "";
            String pCombo = (p.getComboType() != null) ? p.getComboType().toLowerCase().trim() : "";

            String pNormCat = pCat.replaceAll("[^a-z0-9]", "");
            String pNormName = pName.replaceAll("[^a-z0-9]", "");

            // 1. Direct or normalized match on assigned category
            if (pCat.equals(target) || pName.equals(target) ||
                (!normTarget.isEmpty() && (pNormCat.equals(normTarget) || pNormName.equals(normTarget)))) {
                return true;
            }

            // 2. Combos matching (ONLY if product category, title, subcategory, or comboType actually mentions combo)
            if (target.contains("combo") || normTarget.contains("combo")) {
                if (pCat.contains("combo") || pName.contains("combo") ||
                    pTitle.contains("combo") || pTitle.contains("starter kit") ||
                    pSub.contains("combo") || pCombo.contains("combo")) {
                    return true;
                }
                return false;
            }

            // 3. Soup mix matching
            if (target.contains("soup") || normTarget.contains("soup")) {
                if (pCat.contains("soup") || pName.contains("soup") || pTitle.contains("soup") || pSub.contains("soup")) {
                    return true;
                }
                return false;
            }

            return false;
        }).collect(Collectors.toList());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Product> getProductById(@PathVariable String id) {
        try {
            Optional<Product> prod = productRepository.findById(id);
            if (prod.isPresent()) {
                fallbackProducts.put(prod.get().getId(), prod.get());
                return ResponseEntity.ok(prod.get());
            }
        } catch (Throwable t) {
            log.warn("[ProductController] MongoDB unavailable for getProductById: {}", t.getMessage());
        }

        Product fallback = fallbackProducts.get(id);
        if (fallback == null) {
            fallback = fallbackProducts.values().stream()
                    .filter(p -> p.getName() != null && p.getName().equalsIgnoreCase(id))
                    .findFirst().orElse(null);
        }
        return (fallback != null) ? ResponseEntity.ok(fallback) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public Product createOrUpdateProduct(@RequestBody Product product) {
        if (product.getId() == null || product.getId().trim().isEmpty() || "undefined".equals(product.getId())) {
            product.setId("prod-" + System.currentTimeMillis());
        }
        if (product.getStatus() == null || product.getStatus().trim().isEmpty()) {
            product.setStatus("active");
        }

        Product saved = null;
        boolean mongoSaved = false;
        try {
            saved = productRepository.save(product);
            mongoSaved = true;
        } catch (Throwable t) {
            log.warn("[ProductController] MongoDB unavailable during save: {}. Storing in local fallback.", t.getMessage());
            saved = product;
        }

        fallbackProducts.put(product.getId(), product);
        if (!mongoSaved) {
            LocalFallbackStore.saveCollection(LOCAL_FILE, fallbackProducts.values());
        }
        cachedAllProducts = null; // Evict cache immediately
        lastProductCacheTime = System.currentTimeMillis();
        return (saved != null) ? saved : product;
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProduct(@PathVariable String id) {
        boolean mongoDeleted = false;
        try {
            if (productRepository.existsById(id)) {
                productRepository.deleteById(id);
            }
            mongoDeleted = true;
        } catch (Throwable t) {
            log.warn("[ProductController] MongoDB unavailable during delete: {}", t.getMessage());
        }
        fallbackProducts.remove(id);
        if (!mongoDeleted) {
            LocalFallbackStore.saveCollection(LOCAL_FILE, fallbackProducts.values());
        }
        cachedAllProducts = null; // Evict cache immediately
        lastProductCacheTime = System.currentTimeMillis();
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/toggle-status")
    public ResponseEntity<Product> toggleProductStatus(@PathVariable String id) {
        Optional<Product> prodOpt = Optional.empty();
        try {
            prodOpt = productRepository.findById(id);
        } catch (Throwable t) {
            log.warn("[ProductController] MongoDB unavailable for toggleProductStatus: {}", t.getMessage());
        }
        if (prodOpt.isEmpty()) {
            Product fallback = fallbackProducts.get(id);
            if (fallback != null) {
                String newStatus = "inactive".equalsIgnoreCase(fallback.getStatus()) ? "active" : "inactive";
                fallback.setStatus(newStatus);
                LocalFallbackStore.saveCollection(LOCAL_FILE, fallbackProducts.values());
                cachedAllProducts = null;
                lastProductCacheTime = System.currentTimeMillis();
                return ResponseEntity.ok(fallback);
            }
            return ResponseEntity.notFound().build();
        }
        Product prod = prodOpt.get();
        String newStatus = "inactive".equalsIgnoreCase(prod.getStatus()) ? "active" : "inactive";
        prod.setStatus(newStatus);
        Product saved = null;
        boolean mongoSaved = false;
        try {
            saved = productRepository.save(prod);
            mongoSaved = true;
        } catch (Throwable t) {
            saved = prod;
        }
        fallbackProducts.put(saved.getId(), saved);
        if (!mongoSaved) {
            LocalFallbackStore.saveCollection(LOCAL_FILE, fallbackProducts.values());
        }
        cachedAllProducts = null;
        lastProductCacheTime = System.currentTimeMillis();
        return ResponseEntity.ok(saved);
    }
}
