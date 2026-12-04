package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.SiteControl;
import com.kidsandcloud.ecommerce.repository.SiteControlRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Optional;

@RestController
@RequestMapping("/api/site-control")
@CrossOrigin(origins = "*")
public class SiteControlController {

    private static final Logger log = LoggerFactory.getLogger(SiteControlController.class);

    private final SiteControlRepository siteControlRepository;
    private final com.kidsandcloud.ecommerce.service.PaymentService paymentService;
    private static SiteControl cachedSiteControl = null;
    private static volatile long lastCacheTime = 0;
    private static final long CACHE_TTL_MS = 15_000; // 15 seconds cache

    public SiteControlController(SiteControlRepository siteControlRepository,
                                 @org.springframework.beans.factory.annotation.Autowired(required = false) com.kidsandcloud.ecommerce.service.PaymentService paymentService) {
        this.siteControlRepository = siteControlRepository;
        this.paymentService = paymentService;
    }

    @GetMapping
    public ResponseEntity<SiteControl> getSiteControl() {
        if (cachedSiteControl != null && (System.currentTimeMillis() - lastCacheTime < CACHE_TTL_MS)) {
            if (paymentService != null) {
                cachedSiteControl.setCodEnabled(paymentService.isCodEnabled());
            }
            return ResponseEntity.ok(cachedSiteControl);
        }

        try {
            Optional<SiteControl> opt = siteControlRepository.findById("current");
            if (opt.isPresent()) {
                SiteControl sc = opt.get();
                if (paymentService != null) {
                    sc.setCodEnabled(paymentService.isCodEnabled());
                }
                cachedSiteControl = sc;
                lastCacheTime = System.currentTimeMillis();
                return ResponseEntity.ok(sc);
            }
        } catch (Throwable t) {
            log.warn("[SiteControlController] MongoDB unavailable for getSiteControl: {}. Using memory fallback.", t.getMessage());
        }

        if (cachedSiteControl != null) {
            if (paymentService != null) {
                cachedSiteControl.setCodEnabled(paymentService.isCodEnabled());
            }
            return ResponseEntity.ok(cachedSiteControl);
        }

        // Default: website is live
        SiteControl def = new SiteControl(
            "current",
            false,
            true,
            "ik_admin_access",
            "We're Currently Improving Our Website",
            "KidsandCloud is currently undergoing scheduled updates and maintenance. We will be back online shortly! For urgent orders or inquiries, please contact us directly.",
            "+91 6381901047",
            "916381901047",
            "support@kidsandcloud.shop",
            "Back shortly",
            LocalDateTime.now().toString(),
            "System"
        );
        if (paymentService != null) {
            def.setCodEnabled(paymentService.isCodEnabled());
        }
        cachedSiteControl = def;
        return ResponseEntity.ok(def);
    }

    @PostMapping
    public ResponseEntity<SiteControl> updateSiteControl(@RequestBody SiteControl control) {
        control.setId("current");
        control.setUpdatedAt(LocalDateTime.now().toString());

        // Always respect authoritative PaymentService / MongoDB state if site control form is submitted
        if (paymentService != null) {
            // If control doesn't specifically override or if it came without custom COD change
            control.setCodEnabled(paymentService.isCodEnabled());
        }

        SiteControl saved = null;
        try {
            saved = siteControlRepository.save(control);
        } catch (Throwable t) {
            log.warn("[SiteControlController] MongoDB unavailable during save: {}. Storing in memory store.", t.getMessage());
            saved = control;
        }

        cachedSiteControl = (saved != null) ? saved : control;
        lastCacheTime = System.currentTimeMillis();
        return ResponseEntity.ok(cachedSiteControl);
    }
}
