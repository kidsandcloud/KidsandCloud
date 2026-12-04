package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.config.LocalFallbackStore;
import com.kidsandcloud.ecommerce.model.Category;
import com.kidsandcloud.ecommerce.repository.CategoryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/categories")
@CrossOrigin(origins = "*")
public class CategoryController {

    private static final Logger log = LoggerFactory.getLogger(CategoryController.class);
    private static final String LOCAL_FILE = "categories.json";

    private final CategoryRepository categoryRepository;
    private final Map<String, Category> fallbackCategories = LocalFallbackStore.loadMap(LOCAL_FILE, Category.class, Category::getId);
    private volatile List<Category> cachedAllCategories = null;
    private volatile long lastCategoryCacheTime = 0;
    private static final long CATEGORY_CACHE_TTL_MS = 60_000;
    private final java.util.concurrent.ExecutorService cacheExecutor = java.util.concurrent.Executors.newSingleThreadExecutor();
    private final java.util.concurrent.atomic.AtomicBoolean isRefreshing = new java.util.concurrent.atomic.AtomicBoolean(false);

    public CategoryController(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
        initDefaultCategories();
    }

    private void initDefaultCategories() {
        // Pure user data only: clean slate for production
    }

    @GetMapping
    public List<Category> getAllCategories(jakarta.servlet.http.HttpServletRequest request, jakarta.servlet.http.HttpServletResponse response) {
        if (response != null) {
            boolean isAdminReq = request != null && request.getHeader("X-Admin-Token") != null;
            response.setHeader("Cache-Control", isAdminReq ? "no-cache, no-store, must-revalidate" : "no-cache, must-revalidate");
        }
        List<Category> cached = cachedAllCategories;
        if (cached != null) {
            if (System.currentTimeMillis() - lastCategoryCacheTime >= CATEGORY_CACHE_TTL_MS) {
                if (isRefreshing.compareAndSet(false, true)) {
                    cacheExecutor.submit(() -> {
                        try {
                            List<Category> list = categoryRepository.findAll();
                            if (list != null && !list.isEmpty()) {
                                fallbackCategories.clear();
                                for (Category c : list) {
                                    fallbackCategories.put(c.getId(), c);
                                }
                                cachedAllCategories = list;
                                lastCategoryCacheTime = System.currentTimeMillis();
                            }
                        } catch (Throwable t) {
                            log.debug("[CategoryController] Background refresh error: {}", t.getMessage());
                        } finally {
                            isRefreshing.set(false);
                        }
                    });
                }
            }
            return cached;
        }

        try {
            List<Category> list = categoryRepository.findAll();
            if (list != null) {
                for (Category c : list) {
                    fallbackCategories.put(c.getId(), c);
                }
                cachedAllCategories = list;
                lastCategoryCacheTime = System.currentTimeMillis();
                return list;
            }
        } catch (Exception e) {
            log.warn("[CategoryController] MongoDB initial load: {}", e.getMessage());
        }

        List<Category> fallbackList = new ArrayList<>(fallbackCategories.values());
        cachedAllCategories = fallbackList;
        lastCategoryCacheTime = System.currentTimeMillis();
        return fallbackList;
    }

    @GetMapping("/{id}")
    public ResponseEntity<Category> getCategoryById(@PathVariable String id) {
        try {
            Optional<Category> cat = categoryRepository.findById(id);
            if (cat.isPresent()) return ResponseEntity.ok(cat.get());
        } catch (Exception e) {
            log.warn("[CategoryController] MongoDB unavailable for getCategoryById: {}", e.getMessage());
        }
        Category fallback = fallbackCategories.get(id);
        if (fallback == null) {
            fallback = fallbackCategories.values().stream()
                    .filter(c -> (c.getSlug() != null && c.getSlug().equalsIgnoreCase(id)) ||
                            (c.getName() != null && c.getName().equalsIgnoreCase(id)))
                    .findFirst().orElse(null);
        }
        return (fallback != null) ? ResponseEntity.ok(fallback) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public Category createOrUpdateCategory(@RequestBody Category category) {
        if (category.getId() == null || category.getId().trim().isEmpty()) {
            category.setId("cat-" + System.currentTimeMillis());
        }
        if ((category.getSlug() == null || category.getSlug().trim().isEmpty()) && category.getName() != null) {
            category.setSlug(category.getName().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", ""));
        }

        Category saved = null;
        boolean mongoSaved = false;
        try {
            saved = categoryRepository.save(category);
            mongoSaved = true;
        } catch (Exception e) {
            log.warn("[CategoryController] MongoDB unavailable during save: {}. Storing in local fallback.", e.getMessage());
            saved = category;
        }

        fallbackCategories.put(category.getId(), category);
        if (!mongoSaved) {
            LocalFallbackStore.saveCollection(LOCAL_FILE, fallbackCategories.values());
        }
        cachedAllCategories = null; // Invalidate cache immediately
        lastCategoryCacheTime = System.currentTimeMillis();
        return (saved != null) ? saved : category;
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCategory(@PathVariable String id) {
        boolean mongoDeleted = false;
        try {
            if (categoryRepository.existsById(id)) {
                categoryRepository.deleteById(id);
            }
            mongoDeleted = true;
        } catch (Exception e) {
            log.warn("[CategoryController] MongoDB unavailable during delete: {}", e.getMessage());
        }

        fallbackCategories.remove(id);
        fallbackCategories.entrySet().removeIf(entry ->
                entry.getValue().getId().equals(id) ||
                (entry.getValue().getSlug() != null && entry.getValue().getSlug().equalsIgnoreCase(id)) ||
                (entry.getValue().getName() != null && entry.getValue().getName().equalsIgnoreCase(id))
        );
        if (!mongoDeleted) {
            LocalFallbackStore.saveCollection(LOCAL_FILE, fallbackCategories.values());
        }
        cachedAllCategories = null; // Invalidate cache immediately
        lastCategoryCacheTime = System.currentTimeMillis();

        return ResponseEntity.noContent().build();
    }
}
