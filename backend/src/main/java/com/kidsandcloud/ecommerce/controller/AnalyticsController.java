package com.kidsandcloud.ecommerce.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kidsandcloud.ecommerce.model.SiteVisit;
import com.kidsandcloud.ecommerce.repository.SiteVisitRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/analytics")
@CrossOrigin(origins = "*")
public class AnalyticsController {

    private static final Logger log = LoggerFactory.getLogger(AnalyticsController.class);
    private static final ZoneId IST_ZONE = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm:ss a 'IST'");

    private final SiteVisitRepository siteVisitRepository;
    private final Deque<SiteVisit> fallbackVisits = new ConcurrentLinkedDeque<>();
    private static final int MAX_FALLBACK_VISITS = 5000;
    private final ExecutorService asyncWorker = Executors.newFixedThreadPool(2);

    private final Map<String, String[]> ipGeoCache = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofMillis(1500))
            .build();

    public AnalyticsController(SiteVisitRepository siteVisitRepository) {
        this.siteVisitRepository = siteVisitRepository;
    }

    @PostMapping("/track")
    public ResponseEntity<Map<String, Object>> trackVisit(@RequestBody SiteVisit visit, HttpServletRequest request) {
        try {
            if (visit == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Empty payload"));
            }

            if (visit.getId() == null || visit.getId().trim().isEmpty()) {
                visit.setId("v_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16));
            }

            long now = System.currentTimeMillis();
            if (visit.getTimestamp() <= 0) {
                visit.setTimestamp(now);
            }

            ZonedDateTime istTime = ZonedDateTime.ofInstant(java.time.Instant.ofEpochMilli(visit.getTimestamp()), IST_ZONE);
            if (visit.getDate() == null || visit.getDate().trim().isEmpty()) {
                visit.setDate(istTime.format(DATE_FMT));
            }
            if (visit.getTimeIST() == null || visit.getTimeIST().trim().isEmpty()) {
                visit.setTimeIST(istTime.format(TIME_FMT));
            }

            // Extract real client IP
            if (visit.getIp() == null || visit.getIp().trim().isEmpty()) {
                String ip = request.getHeader("X-Forwarded-For");
                if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
                    ip = request.getRemoteAddr();
                } else if (ip.contains(",")) {
                    ip = ip.split(",")[0].trim();
                }
                visit.setIp(ip != null ? ip : "127.0.0.1");
            }

            // Save to in-memory deque immediately
            fallbackVisits.addFirst(visit);
            while (fallbackVisits.size() > MAX_FALLBACK_VISITS) {
                fallbackVisits.removeLast();
            }

            // Async GeoIP resolution & persistence so HTTP caller returns in <1ms without thread blocking
            asyncWorker.submit(() -> {
                try {
                    resolveGeoLocation(visit);
                    siteVisitRepository.save(visit);
                } catch (Throwable t) {
                    log.debug("[Analytics] Background persist fallback: {}", t.getMessage());
                }
            });

            return ResponseEntity.ok(Map.of("status", "ok", "id", visit.getId()));
        } catch (Throwable e) {
            log.error("[Analytics] Error tracking visit: {}", e.getMessage());
            return ResponseEntity.ok(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    private void resolveGeoLocation(SiteVisit visit) {
        if (visit.getCity() != null && !visit.getCity().trim().isEmpty()) {
            return;
        }
        String ip = visit.getIp();
        if (ip == null || ip.isEmpty() || ip.startsWith("127.") || ip.startsWith("192.168.") || ip.startsWith("10.") || "localhost".equals(ip) || "0:0:0:0:0:0:0:1".equals(ip)) {
            visit.setCity("Local / Test");
            visit.setState("Tamil Nadu");
            return;
        }

        if (ipGeoCache.containsKey(ip)) {
            String[] geo = ipGeoCache.get(ip);
            visit.setCity(geo[0]);
            visit.setState(geo[1]);
            return;
        }

        try {
            String url = "http://ip-api.com/json/" + ip + "?fields=status,city,regionName";
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofMillis(1500))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200 && resp.body().contains("\"status\":\"success\"")) {
                JsonNode node = objectMapper.readTree(resp.body());
                String city = node.has("city") ? node.get("city").asText() : "";
                String state = node.has("regionName") ? node.get("regionName").asText() : "";
                if (city != null && !city.isEmpty()) {
                    visit.setCity(city);
                    visit.setState(state);
                    ipGeoCache.put(ip, new String[]{city, state});
                    return;
                }
            }
        } catch (Throwable t) {
            log.debug("[Analytics] GeoIP lookup skipped for {}: {}", ip, t.getMessage());
        }

        visit.setCity("Tamil Nadu");
        visit.setState("Tamil Nadu");
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getAnalyticsSummary() {
        ZonedDateTime nowIST = ZonedDateTime.now(IST_ZONE);
        String todayDate = nowIST.format(DATE_FMT);
        String yesterdayDate = nowIST.minusDays(1).format(DATE_FMT);

        List<SiteVisit> allVisits = new ArrayList<>();
        try {
            allVisits = siteVisitRepository.findTop1000ByOrderByTimestampDesc();
        } catch (Throwable t) {
            log.warn("[Analytics] MongoDB load visits fallback: {}", t.getMessage());
        }

        // Merge with in-memory deque
        Set<String> seenIds = new HashSet<>();
        for (SiteVisit v : allVisits) {
            if (v.getId() != null) seenIds.add(v.getId());
        }
        for (SiteVisit v : fallbackVisits) {
            if (v.getId() != null && !seenIds.contains(v.getId())) {
                allVisits.add(v);
                seenIds.add(v.getId());
            }
        }

        // Sort descending by timestamp
        allVisits.sort((a, b) -> Long.compare(b.getTimestamp(), a.getTimestamp()));

        List<SiteVisit> todayVisits = allVisits.stream()
                .filter(v -> todayDate.equals(v.getDate()))
                .collect(Collectors.toList());

        List<SiteVisit> yesterdayVisits = allVisits.stream()
                .filter(v -> yesterdayDate.equals(v.getDate()))
                .collect(Collectors.toList());

        // Today unique visitors
        Set<String> todayUniqueVisitors = todayVisits.stream()
                .map(v -> v.getVisitorId() != null ? v.getVisitorId() : v.getId())
                .collect(Collectors.toSet());

        Set<String> todayMetaAdVisitors = todayVisits.stream()
                .filter(v -> "meta_ad".equalsIgnoreCase(v.getSource()))
                .map(v -> v.getVisitorId() != null ? v.getVisitorId() : v.getId())
                .collect(Collectors.toSet());

        Set<String> todayDirectVisitors = todayVisits.stream()
                .filter(v -> "direct".equalsIgnoreCase(v.getSource()))
                .map(v -> v.getVisitorId() != null ? v.getVisitorId() : v.getId())
                .collect(Collectors.toSet());

        Set<String> todayOrganicVisitors = todayVisits.stream()
                .filter(v -> "organic_search".equalsIgnoreCase(v.getSource()))
                .map(v -> v.getVisitorId() != null ? v.getVisitorId() : v.getId())
                .collect(Collectors.toSet());

        // Yesterday unique visitors
        Set<String> yesterdayUniqueVisitors = yesterdayVisits.stream()
                .map(v -> v.getVisitorId() != null ? v.getVisitorId() : v.getId())
                .collect(Collectors.toSet());

        Set<String> yesterdayMetaAdVisitors = yesterdayVisits.stream()
                .filter(v -> "meta_ad".equalsIgnoreCase(v.getSource()))
                .map(v -> v.getVisitorId() != null ? v.getVisitorId() : v.getId())
                .collect(Collectors.toSet());

        // Devices today
        long mobileCount = todayVisits.stream().filter(v -> "Mobile".equalsIgnoreCase(v.getDevice())).count();
        long desktopCount = todayVisits.stream().filter(v -> "Desktop".equalsIgnoreCase(v.getDevice())).count();

        // Top pages today
        Map<String, Long> pageCounts = todayVisits.stream()
                .filter(v -> v.getPath() != null)
                .collect(Collectors.groupingBy(SiteVisit::getPath, Collectors.counting()));

        List<Map<String, Object>> topPages = pageCounts.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .limit(7)
                .map(e -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("path", e.getKey());
                    m.put("views", e.getValue());
                    return m;
                })
                .collect(Collectors.toList());

        // Top Cities breakdown
        Map<String, Long> cityCounts = todayVisits.stream()
                .filter(v -> v.getCity() != null && !v.getCity().trim().isEmpty())
                .collect(Collectors.groupingBy(v -> {
                    String c = v.getCity();
                    String s = v.getState();
                    if (s != null && !s.isEmpty() && !s.equalsIgnoreCase(c)) {
                        return c + ", " + s;
                    }
                    return c;
                }, Collectors.counting()));

        List<Map<String, Object>> topCities = cityCounts.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .limit(6)
                .map(e -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("city", e.getKey());
                    m.put("count", e.getValue());
                    return m;
                })
                .collect(Collectors.toList());

        // Past 7 Days Trend
        List<Map<String, Object>> past7Days = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            String dayStr = nowIST.minusDays(i).format(DATE_FMT);
            List<SiteVisit> dayVisits = allVisits.stream()
                    .filter(v -> dayStr.equals(v.getDate()))
                    .collect(Collectors.toList());

            Set<String> dayUniqueVisitors = dayVisits.stream()
                    .map(v -> v.getVisitorId() != null ? v.getVisitorId() : v.getId())
                    .collect(Collectors.toSet());

            Set<String> dayMetaVisitors = dayVisits.stream()
                    .filter(v -> "meta_ad".equalsIgnoreCase(v.getSource()))
                    .map(v -> v.getVisitorId() != null ? v.getVisitorId() : v.getId())
                    .collect(Collectors.toSet());

            Map<String, Object> dayMap = new HashMap<>();
            dayMap.put("date", dayStr);
            dayMap.put("totalVisitors", dayUniqueVisitors.size());
            dayMap.put("metaAdVisitors", dayMetaVisitors.size());
            dayMap.put("pageViews", dayVisits.size());
            past7Days.add(dayMap);
        }

        // Recent 25 Visits
        List<SiteVisit> recentVisits = allVisits.stream().limit(25).collect(Collectors.toList());

        Map<String, Object> summary = new HashMap<>();
        summary.put("todayTotalVisitors", todayUniqueVisitors.size());
        summary.put("todayPageViews", todayVisits.size());
        summary.put("todayMetaAdVisitors", todayMetaAdVisitors.size());
        summary.put("todayDirectVisitors", todayDirectVisitors.size());
        summary.put("todayOrganicVisitors", todayOrganicVisitors.size());
        summary.put("yesterdayTotalVisitors", yesterdayUniqueVisitors.size());
        summary.put("yesterdayMetaAdVisitors", yesterdayMetaAdVisitors.size());
        summary.put("yesterdayPageViews", yesterdayVisits.size());
        summary.put("mobileCount", mobileCount);
        summary.put("desktopCount", desktopCount);
        summary.put("topPages", topPages);
        summary.put("topCities", topCities);
        summary.put("past7Days", past7Days);
        summary.put("recentVisits", recentVisits);
        summary.put("todayDate", todayDate);

        return ResponseEntity.ok(summary);
    }
}
