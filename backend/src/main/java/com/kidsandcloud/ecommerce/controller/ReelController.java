package com.kidsandcloud.ecommerce.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

@RestController
@RequestMapping("/api/reels")
@CrossOrigin(origins = "*")
public class ReelController {

    private static final Path REELS_FILE = Paths.get(System.getProperty("user.home"), "kidsandcloud-reels.json");

    @GetMapping(produces = "application/json")
    public ResponseEntity<String> getReels() {
        try {
            if (Files.exists(REELS_FILE)) {
                String content = new String(Files.readAllBytes(REELS_FILE), StandardCharsets.UTF_8);
                if (!content.trim().isEmpty()) {
                    return ResponseEntity.ok(content);
                }
            }
        } catch (Exception ignored) {}
        return ResponseEntity.ok("[]");
    }

    @PostMapping(consumes = "application/json", produces = "application/json")
    public ResponseEntity<String> saveReels(@RequestBody String reelsJson) {
        try {
            String payload = (reelsJson == null || reelsJson.trim().isEmpty()) ? "[]" : reelsJson.trim();
            Files.write(REELS_FILE, payload.getBytes(StandardCharsets.UTF_8));
            return ResponseEntity.ok(payload);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("{\"error\":\"Failed to save reels\"}");
        }
    }
}
