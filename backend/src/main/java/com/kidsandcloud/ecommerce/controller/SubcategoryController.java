package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.config.LocalFallbackStore;
import com.kidsandcloud.ecommerce.model.Subcategory;
import com.kidsandcloud.ecommerce.repository.SubcategoryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/subcategories")
@CrossOrigin(origins = "*")
public class SubcategoryController {

    private static final Logger log = LoggerFactory.getLogger(SubcategoryController.class);
    private static final String LOCAL_FILE = "subcategories.json";

    private final SubcategoryRepository subcategoryRepository;
    private final Map<String, Subcategory> fallbackSubcategories = LocalFallbackStore.loadMap(LOCAL_FILE, Subcategory.class, Subcategory::getId);
    private volatile List<Subcategory> cachedAllSubcategories = null;
    private volatile long lastSubcategoryCacheTime = 0;
    private static final long SUBCATEGORY_CACHE_TTL_MS = 60_000;

    public SubcategoryController(SubcategoryRepository subcategoryRepository) {
        this.subcategoryRepository = subcategoryRepository;
        initDefaultSubcategories();
    }

    private void initDefaultSubcategories() {
        // Pure user data only: clean slate for production
    }

    @GetMapping
    public List<Subcategory> getAllSubcategories(@RequestParam(required = false) String parent,
                                                 jakarta.servlet.http.HttpServletRequest request,
                                                 jakarta.servlet.http.HttpServletResponse response) {
        if (response != null) {
            boolean isAdminReq = request != null && request.getHeader("X-Admin-Token") != null;
            response.setHeader("Cache-Control", isAdminReq ? "no-cache, no-store, must-revalidate" : "no-cache, must-revalidate");
        }
        boolean isFilter = (parent != null && !parent.trim().isEmpty());

        if (!isFilter && cachedAllSubcategories != null && (System.currentTimeMillis() - lastSubcategoryCacheTime < SUBCATEGORY_CACHE_TTL_MS)) {
            return cachedAllSubcategories;
        }

        try {
            List<Subcategory> list;
            if (isFilter) {
                list = subcategoryRepository.findByParent(parent);
            } else {
                list = subcategoryRepository.findAll();
            }
            if (list != null) {
                for (Subcategory s : list) {
                    fallbackSubcategories.put(s.getId(), s);
                }
                if (!isFilter) {
                    cachedAllSubcategories = list;
                    lastSubcategoryCacheTime = System.currentTimeMillis();
                }
                return list;
            }
        } catch (Exception e) {
            log.warn("[SubcategoryController] MongoDB unavailable for getAllSubcategories: {}", e.getMessage());
        }

        if (isFilter) {
            return fallbackSubcategories.values().stream()
                    .filter(s -> s.getParent() != null && s.getParent().equalsIgnoreCase(parent.trim()))
                    .collect(Collectors.toList());
        }
        List<Subcategory> fallbackList = new ArrayList<>(fallbackSubcategories.values());
        cachedAllSubcategories = fallbackList;
        lastSubcategoryCacheTime = System.currentTimeMillis();
        return fallbackList;
    }

    @GetMapping("/{id}")
    public ResponseEntity<Subcategory> getSubcategoryById(@PathVariable String id) {
        try {
            Optional<Subcategory> sub = subcategoryRepository.findById(id);
            if (sub.isPresent()) return ResponseEntity.ok(sub.get());
        } catch (Exception e) {
            log.warn("[SubcategoryController] MongoDB unavailable for getSubcategoryById: {}", e.getMessage());
        }
        Subcategory fallback = fallbackSubcategories.get(id);
        if (fallback == null) {
            fallback = fallbackSubcategories.values().stream()
                    .filter(s -> (s.getSlug() != null && s.getSlug().equalsIgnoreCase(id)) ||
                            (s.getName() != null && s.getName().equalsIgnoreCase(id)))
                    .findFirst().orElse(null);
        }
        return (fallback != null) ? ResponseEntity.ok(fallback) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public Subcategory createOrUpdateSubcategory(@RequestBody Subcategory subcategory) {
        if (subcategory.getId() == null || subcategory.getId().trim().isEmpty()) {
            subcategory.setId("sub-" + System.currentTimeMillis());
        }
        if ((subcategory.getSlug() == null || subcategory.getSlug().trim().isEmpty()) && subcategory.getName() != null) {
            subcategory.setSlug(subcategory.getName().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", ""));
        }

        Subcategory saved = null;
        boolean mongoSaved = false;
        try {
            saved = subcategoryRepository.save(subcategory);
            mongoSaved = true;
        } catch (Exception e) {
            log.warn("[SubcategoryController] MongoDB unavailable during save: {}. Storing in local fallback.", e.getMessage());
            saved = subcategory;
        }

        fallbackSubcategories.put(subcategory.getId(), subcategory);
        if (!mongoSaved) {
            LocalFallbackStore.saveCollection(LOCAL_FILE, fallbackSubcategories.values());
        }
        cachedAllSubcategories = null; // Invalidate cache immediately
        lastSubcategoryCacheTime = System.currentTimeMillis();
        return (saved != null) ? saved : subcategory;
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSubcategory(@PathVariable String id) {
        boolean mongoDeleted = false;
        try {
            if (subcategoryRepository.existsById(id)) {
                subcategoryRepository.deleteById(id);
            }
            mongoDeleted = true;
        } catch (Exception e) {
            log.warn("[SubcategoryController] MongoDB unavailable during delete: {}", e.getMessage());
        }

        fallbackSubcategories.remove(id);
        fallbackSubcategories.entrySet().removeIf(entry ->
                entry.getValue().getId().equals(id) ||
                (entry.getValue().getSlug() != null && entry.getValue().getSlug().equalsIgnoreCase(id)) ||
                (entry.getValue().getName() != null && entry.getValue().getName().equalsIgnoreCase(id))
        );
        if (!mongoDeleted) {
            LocalFallbackStore.saveCollection(LOCAL_FILE, fallbackSubcategories.values());
        }
        cachedAllSubcategories = null; // Invalidate cache immediately
        lastSubcategoryCacheTime = System.currentTimeMillis();

        return ResponseEntity.noContent().build();
    }
}
