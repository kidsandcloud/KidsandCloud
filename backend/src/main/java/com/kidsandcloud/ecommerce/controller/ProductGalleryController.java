package com.kidsandcloud.ecommerce.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

@RestController
@RequestMapping("/api/product-gallery")
@CrossOrigin(origins = "*")
public class ProductGalleryController {

    private Path getFile(String productId) {
        String safeId = (productId == null ? "default" : productId).replaceAll("[^a-zA-Z0-9_-]", "");
        return Paths.get(System.getProperty("user.home"), "kidsandcloud-gallery-" + safeId + ".json");
    }

    @GetMapping(value = "/{productId}", produces = "application/json")
    public ResponseEntity<String> getGallery(@PathVariable String productId) {
        try {
            Path file = getFile(productId);
            if (Files.exists(file)) {
                String content = new String(Files.readAllBytes(file), StandardCharsets.UTF_8);
                if (!content.trim().isEmpty()) {
                    return ResponseEntity.ok(content);
                }
            }
        } catch (Exception ignored) {}
        return ResponseEntity.ok("[]");
    }

    @PostMapping(value = "/{productId}", consumes = "application/json", produces = "application/json")
    public ResponseEntity<String> saveGallery(@PathVariable String productId, @RequestBody String galleryJson) {
        try {
            String payload = (galleryJson == null || galleryJson.trim().isEmpty()) ? "[]" : galleryJson.trim();
            Files.write(getFile(productId), payload.getBytes(StandardCharsets.UTF_8));
            return ResponseEntity.ok(payload);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("{\"error\":\"Failed to save gallery\"}");
        }
    }
}
