package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.GalleryImage;
import com.kidsandcloud.ecommerce.repository.GalleryImageRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/gallery")
@CrossOrigin(origins = "*")
public class GalleryImageController {

    private static final Logger log = LoggerFactory.getLogger(GalleryImageController.class);

    private final GalleryImageRepository galleryImageRepository;
    private final Map<String, GalleryImage> fallbackGallery = new ConcurrentHashMap<>();

    private static volatile List<GalleryImage> cachedPublicGallery = null;
    private static volatile long lastGalleryCacheTime = 0;
    private static final long GALLERY_CACHE_TTL_MS = 60_000;

    public GalleryImageController(GalleryImageRepository galleryImageRepository) {
        this.galleryImageRepository = galleryImageRepository;
        initDefaultGallery();
    }

    private void initDefaultGallery() {
        // Pure user data only: clean slate for production
    }

    @GetMapping
    public List<GalleryImage> getGalleryImages(@RequestParam(required = false, defaultValue = "false") boolean includeInactive) {
        if (!includeInactive && cachedPublicGallery != null && (System.currentTimeMillis() - lastGalleryCacheTime < GALLERY_CACHE_TTL_MS)) {
            return cachedPublicGallery;
        }

        try {
            List<GalleryImage> list = includeInactive ?
                    galleryImageRepository.findAllByOrderBySortOrderAsc() :
                    galleryImageRepository.findByActiveTrueOrderBySortOrderAsc();
            if (list != null && !list.isEmpty()) {
                for (GalleryImage g : list) {
                    fallbackGallery.put(g.getId(), g);
                }
                if (!includeInactive) {
                    cachedPublicGallery = list;
                    lastGalleryCacheTime = System.currentTimeMillis();
                }
                return list;
            }
        } catch (Throwable t) {
            log.warn("[GalleryImageController] MongoDB unavailable for getGalleryImages: {}. Using memory fallback.", t.getMessage());
        }

        List<GalleryImage> result = fallbackGallery.values().stream()
                .filter(g -> includeInactive || g.isActive())
                .sorted(Comparator.comparingInt(GalleryImage::getSortOrder))
                .collect(Collectors.toList());

        if (!includeInactive) {
            cachedPublicGallery = result;
            lastGalleryCacheTime = System.currentTimeMillis();
        }
        return result;
    }

    @GetMapping("/{id}")
    public ResponseEntity<GalleryImage> getGalleryImageById(@PathVariable String id) {
        try {
            Optional<GalleryImage> item = galleryImageRepository.findById(id);
            if (item.isPresent()) {
                fallbackGallery.put(item.get().getId(), item.get());
                return ResponseEntity.ok(item.get());
            }
        } catch (Throwable t) {
            log.warn("[GalleryImageController] MongoDB unavailable for getGalleryImageById: {}", t.getMessage());
        }
        GalleryImage fallback = fallbackGallery.get(id);
        return (fallback != null) ? ResponseEntity.ok(fallback) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public GalleryImage saveGalleryImage(@RequestBody GalleryImage item) {
        if (item.getId() == null || item.getId().trim().isEmpty() || "undefined".equals(item.getId())) {
            item.setId("gal-" + System.currentTimeMillis());
        }
        if (item.getCreatedAt() == null || item.getCreatedAt().trim().isEmpty()) {
            item.setCreatedAt(LocalDateTime.now().toString());
        }

        GalleryImage saved = null;
        try {
            saved = galleryImageRepository.save(item);
        } catch (Throwable t) {
            log.warn("[GalleryImageController] MongoDB unavailable during save: {}. Storing in memory.", t.getMessage());
            saved = item;
        }
        fallbackGallery.put(item.getId(), item);
        return (saved != null) ? saved : item;
    }

    @PostMapping("/upload")
    public ResponseEntity<Map<String, Object>> uploadImageFile(@RequestParam("file") MultipartFile file) {
        Map<String, Object> resp = new HashMap<>();
        if (file.isEmpty()) {
            resp.put("success", false);
            resp.put("message", "File is empty");
            return ResponseEntity.badRequest().body(resp);
        }

        try {
            String userDir = System.getProperty("user.dir");
            Path targetDir = Paths.get(userDir, "..", "frontend", "assets", "images", "gallery");
            if (!Files.exists(targetDir)) {
                Files.createDirectories(targetDir);
            }

            String originalName = file.getOriginalFilename();
            String extension = "";
            if (originalName != null && originalName.contains(".")) {
                extension = originalName.substring(originalName.lastIndexOf("."));
            } else {
                extension = ".jpg";
            }

            String fileName = "cust_gallery_" + System.currentTimeMillis() + extension;
            Path filePath = targetDir.resolve(fileName);
            file.transferTo(filePath.toFile());

            String webPath = "assets/images/gallery/" + fileName;
            resp.put("success", true);
            resp.put("imageUrl", webPath);
            return ResponseEntity.ok(resp);
        } catch (IOException e) {
            resp.put("success", false);
            resp.put("message", "Could not upload file: " + e.getMessage());
            return ResponseEntity.internalServerError().body(resp);
        }
    }

    @PutMapping("/{id}/toggle")
    public ResponseEntity<GalleryImage> toggleActiveStatus(@PathVariable String id) {
        GalleryImage item = fallbackGallery.get(id);
        try {
            Optional<GalleryImage> opt = galleryImageRepository.findById(id);
            if (opt.isPresent()) {
                item = opt.get();
                item.setActive(!item.isActive());
                galleryImageRepository.save(item);
            }
        } catch (Throwable t) {
            log.warn("[GalleryImageController] MongoDB unavailable during toggle: {}", t.getMessage());
        }

        if (item != null) {
            item.setActive(!item.isActive());
            fallbackGallery.put(id, item);
            return ResponseEntity.ok(item);
        }
        return ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteGalleryImage(@PathVariable String id) {
        try {
            if (galleryImageRepository.existsById(id)) {
                galleryImageRepository.deleteById(id);
            }
        } catch (Throwable t) {
            log.warn("[GalleryImageController] MongoDB unavailable during delete: {}", t.getMessage());
        }
        fallbackGallery.remove(id);
        return ResponseEntity.noContent().build();
    }
}
