package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.BannerButton;
import com.kidsandcloud.ecommerce.model.BannerConfig;
import com.kidsandcloud.ecommerce.repository.BannerRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/banner")
@CrossOrigin(origins = "*")
public class BannerController {

    private static final Logger log = LoggerFactory.getLogger(BannerController.class);
    private final BannerRepository bannerRepository;

    // In-memory fallback & cache
    private static BannerConfig cachedConfig = null;
    private static volatile long lastBannerCacheTime = 0;
    private static final long BANNER_CACHE_TTL_MS = 60_000;

    public BannerController(BannerRepository bannerRepository) {
        this.bannerRepository = bannerRepository;
        if (cachedConfig == null) {
            cachedConfig = createDefaultConfig();
            lastBannerCacheTime = System.currentTimeMillis();
        }
    }

    private BannerConfig createDefaultConfig() {
        BannerConfig def = new BannerConfig();
        def.setId("festive-promo-banner");
        def.setEnabled(false);
        def.setBannerMode("image_banner");
        def.setImageUrl("");
        def.setBadgeText("");
        def.setHeading("");
        def.setSubtext("");
        def.setShowTextOverlay(false);
        def.setButtons(new ArrayList<>());
        def.setUpdatedAt(LocalDateTime.now().toString());
        return def;
    }

    @GetMapping
    public ResponseEntity<BannerConfig> getBannerConfig() {
        if (cachedConfig != null && (System.currentTimeMillis() - lastBannerCacheTime < BANNER_CACHE_TTL_MS)) {
            return ResponseEntity.ok()
                    .header("Cache-Control", "public, max-age=60, stale-while-revalidate=300")
                    .body(cachedConfig);
        }

        try {
            Optional<BannerConfig> opt = bannerRepository.findById("festive-promo-banner");
            if (opt.isPresent()) {
                cachedConfig = opt.get();
                lastBannerCacheTime = System.currentTimeMillis();
                return ResponseEntity.ok()
                        .header("Cache-Control", "public, max-age=60, stale-while-revalidate=300")
                        .body(cachedConfig);
            }
        } catch (Exception e) {
            log.warn("[BannerController] MongoDB read error, serving in-memory banner config: {}", e.getMessage());
        }

        if (cachedConfig == null) {
            cachedConfig = createDefaultConfig();
        }
        lastBannerCacheTime = System.currentTimeMillis();
        return ResponseEntity.ok()
                .header("Cache-Control", "public, max-age=60, stale-while-revalidate=300")
                .body(cachedConfig);
    }

    @PostMapping
    public ResponseEntity<BannerConfig> saveBannerConfig(@RequestBody BannerConfig newConfig) {
        if (newConfig == null) {
            return ResponseEntity.badRequest().build();
        }

        newConfig.setId("festive-promo-banner");
        newConfig.setUpdatedAt(LocalDateTime.now().toString());

        try {
            BannerConfig saved = bannerRepository.save(newConfig);
            cachedConfig = saved;
            log.info("[BannerController] Successfully saved banner config with {} buttons", 
                    (saved.getButtons() != null ? saved.getButtons().size() : 0));
            return ResponseEntity.ok(saved);
        } catch (Exception e) {
            log.warn("[BannerController] MongoDB write error, saving to in-memory cache: {}", e.getMessage());
            cachedConfig = newConfig;
            return ResponseEntity.ok(newConfig);
        }
    }
}
