package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.Announcement;
import com.kidsandcloud.ecommerce.repository.AnnouncementRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Optional;

@RestController
@RequestMapping("/api/announcement")
@CrossOrigin(origins = "*")
public class AnnouncementController {

    private static final Logger log = LoggerFactory.getLogger(AnnouncementController.class);

    private final AnnouncementRepository announcementRepository;
    private static Announcement cachedAnnouncement = null;
    private static volatile long lastAnnouncementCacheTime = 0;
    private static final long ANNOUNCEMENT_CACHE_TTL_MS = 60_000;

    public AnnouncementController(AnnouncementRepository announcementRepository) {
        this.announcementRepository = announcementRepository;
    }

    @GetMapping
    public ResponseEntity<Announcement> getAnnouncement() {
        if (cachedAnnouncement != null && (System.currentTimeMillis() - lastAnnouncementCacheTime < ANNOUNCEMENT_CACHE_TTL_MS)) {
            return ResponseEntity.ok(cachedAnnouncement);
        }

        try {
            Optional<Announcement> opt = announcementRepository.findById("current");
            if (opt.isPresent()) {
                cachedAnnouncement = opt.get();
                lastAnnouncementCacheTime = System.currentTimeMillis();
                return ResponseEntity.ok(opt.get());
            }
        } catch (Throwable t) {
            log.warn("[AnnouncementController] MongoDB unavailable for getAnnouncement: {}. Using fallback.", t.getMessage());
        }

        if (cachedAnnouncement != null) {
            return ResponseEntity.ok(cachedAnnouncement);
        }

        // Return default if not configured yet
        Announcement def = new Announcement(
            "current",
            false,
            "Welcome to KidsandCloud — Pure Organic Cotton Baby & Mother Clothing!",
            false,
            "theme-blush",
            LocalDateTime.now().toString()
        );
        cachedAnnouncement = def;
        return ResponseEntity.ok(def);
    }

    @PostMapping
    public Announcement saveAnnouncement(@RequestBody Announcement announcement) {
        announcement.setId("current");
        announcement.setUpdatedAt(LocalDateTime.now().toString());

        Announcement saved = null;
        try {
            saved = announcementRepository.save(announcement);
        } catch (Throwable t) {
            log.warn("[AnnouncementController] MongoDB unavailable during save: {}. Storing in memory store.", t.getMessage());
            saved = announcement;
        }

        cachedAnnouncement = (saved != null) ? saved : announcement;
        lastAnnouncementCacheTime = System.currentTimeMillis();
        return cachedAnnouncement;
    }
}
