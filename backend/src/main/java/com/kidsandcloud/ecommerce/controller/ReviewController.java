package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.Product;
import com.kidsandcloud.ecommerce.model.Review;
import com.kidsandcloud.ecommerce.repository.ProductRepository;
import com.kidsandcloud.ecommerce.repository.ReviewRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/reviews")
@CrossOrigin(origins = "*")
public class ReviewController {

    private static final Logger log = LoggerFactory.getLogger(ReviewController.class);

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final Map<String, Review> fallbackReviews = new ConcurrentHashMap<>();

    private static volatile List<Review> cachedPublicReviews = null;
    private static volatile long lastReviewCacheTime = 0;
    private static final long REVIEW_CACHE_TTL_MS = 60_000;

    public ReviewController(ReviewRepository reviewRepository, ProductRepository productRepository) {
        this.reviewRepository = reviewRepository;
        this.productRepository = productRepository;
        initDefaultReviews();
    }

    private void initDefaultReviews() {
        // Pure user data only: clean slate for production
    }

    @GetMapping
    public List<Review> getReviews(@RequestParam(required = false) String productId,
                                  @RequestParam(required = false, defaultValue = "false") boolean includeHidden) {
        boolean isAllPublic = (productId == null || productId.trim().isEmpty()) && !includeHidden;
        if (isAllPublic && cachedPublicReviews != null && (System.currentTimeMillis() - lastReviewCacheTime < REVIEW_CACHE_TTL_MS)) {
            return cachedPublicReviews;
        }

        try {
            List<Review> list;
            if (productId != null && !productId.trim().isEmpty()) {
                if (includeHidden) {
                    list = reviewRepository.findByProductId(productId.trim());
                } else {
                    list = reviewRepository.findByProductIdAndHiddenFalse(productId.trim());
                }
            } else {
                if (includeHidden) {
                    list = reviewRepository.findAll();
                } else {
                    list = reviewRepository.findByHiddenFalse();
                }
            }
            if (list != null && !list.isEmpty()) {
                for (Review r : list) {
                    fallbackReviews.put(r.getId(), r);
                }
                if (isAllPublic) {
                    cachedPublicReviews = list;
                    lastReviewCacheTime = System.currentTimeMillis();
                }
                return list;
            }
        } catch (Throwable t) {
            log.warn("[ReviewController] MongoDB unavailable for getReviews: {}. Serving from fallback store.", t.getMessage());
        }

        List<Review> result = fallbackReviews.values().stream()
                .filter(r -> {
                    if (!includeHidden && r.isHidden()) return false;
                    if (productId != null && !productId.trim().isEmpty()) {
                        return productId.trim().equalsIgnoreCase(r.getProductId());
                    }
                    return true;
                })
                .sorted((a, b) -> {
                    String ca = a.getCreatedAt() != null ? a.getCreatedAt() : "";
                    String cb = b.getCreatedAt() != null ? b.getCreatedAt() : "";
                    return cb.compareTo(ca);
                })
                .collect(Collectors.toList());

        if (isAllPublic) {
            cachedPublicReviews = result;
            lastReviewCacheTime = System.currentTimeMillis();
        }
        return result;
    }

    @GetMapping("/{id}")
    public ResponseEntity<Review> getReviewById(@PathVariable String id) {
        try {
            Optional<Review> rev = reviewRepository.findById(id);
            if (rev.isPresent()) {
                fallbackReviews.put(rev.get().getId(), rev.get());
                return ResponseEntity.ok(rev.get());
            }
        } catch (Throwable t) {
            log.warn("[ReviewController] MongoDB unavailable for getReviewById: {}", t.getMessage());
        }

        Review fallback = fallbackReviews.get(id);
        return (fallback != null) ? ResponseEntity.ok(fallback) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public Review saveReview(@RequestBody Review review) {
        if (review.getId() == null || review.getId().trim().isEmpty() || "undefined".equals(review.getId())) {
            review.setId("rev-" + System.currentTimeMillis());
        }
        if (review.getDate() == null || review.getDate().trim().isEmpty()) {
            review.setDate(LocalDate.now().toString());
        }
        if (review.getCreatedAt() == null || review.getCreatedAt().trim().isEmpty()) {
            review.setCreatedAt(LocalDateTime.now().toString());
        }

        // Validate & sanitize Customer Name
        String userName = review.getUserName() != null ? review.getUserName().trim() : "";
        if (userName.isEmpty()) {
            userName = "Customer";
        } else if (userName.length() > 80) {
            userName = userName.substring(0, 80);
        }
        review.setUserName(userName);

        // Validate & sanitize Review Comment / Headline
        String comment = review.getComment() != null ? review.getComment().trim() : "";
        if (comment.isEmpty() && review.getHeadline() != null) {
            comment = review.getHeadline().trim();
        }
        if (comment.isEmpty()) {
            comment = "Great authentic taste!";
        } else if (comment.length() > 2000) {
            comment = comment.substring(0, 2000);
        }
        review.setComment(comment);
        review.setBody(comment);

        if (review.getHeadline() == null || review.getHeadline().trim().isEmpty()) {
            review.setHeadline(comment.length() > 60 ? comment.substring(0, 57) + "..." : comment);
        }

        // Validate & clamp Rating between 1 and 5
        int rating = review.getRating();
        if (rating < 1 || rating > 5) {
            rating = Math.max(1, Math.min(5, rating <= 0 ? 5 : rating));
        }
        review.setRating(rating);

        // Basic spam check: detect links or scripts and auto-hide
        String lowerComment = comment.toLowerCase();
        String lowerName = userName.toLowerCase();
        if (lowerComment.contains("<script") || lowerComment.contains("http://") || lowerComment.contains("https://")
                || lowerName.contains("http://") || lowerName.contains("https://")) {
            review.setHidden(true);
        }

        Review saved = null;
        try {
            saved = reviewRepository.save(review);
            if (saved.getProductId() != null && !saved.isHidden()) {
                Optional<Product> optProduct = productRepository.findById(saved.getProductId());
                if (optProduct.isPresent()) {
                    Product prod = optProduct.get();
                    List<Review> prodReviews = reviewRepository.findByProductIdAndHiddenFalse(saved.getProductId());
                    if (!prodReviews.isEmpty()) {
                        double sum = prodReviews.stream().mapToInt(Review::getRating).sum();
                        double avg = Math.round((sum / prodReviews.size()) * 10.0) / 10.0;
                        prod.setRating(avg);
                        prod.setReviewsCount(prodReviews.size());
                        productRepository.save(prod);
                    }
                }
            }
        } catch (Throwable t) {
            log.warn("[ReviewController] MongoDB unavailable during saveReview: {}. Saving to memory store.", t.getMessage());
            saved = review;
        }

        fallbackReviews.put(review.getId(), review);
        return (saved != null) ? saved : review;
    }

    @PutMapping("/{id}/visibility")
    public ResponseEntity<Review> toggleVisibility(@PathVariable String id) {
        Review r = fallbackReviews.get(id);
        try {
            Optional<Review> optReview = reviewRepository.findById(id);
            if (optReview.isPresent()) {
                r = optReview.get();
                r.setHidden(!r.isHidden());
                reviewRepository.save(r);
            }
        } catch (Throwable t) {
            log.warn("[ReviewController] MongoDB unavailable during toggleVisibility: {}", t.getMessage());
        }

        if (r != null) {
            r.setHidden(!r.isHidden());
            fallbackReviews.put(id, r);
            return ResponseEntity.ok(r);
        }
        return ResponseEntity.notFound().build();
    }

    @PutMapping("/{id}/helpful")
    public ResponseEntity<Map<String, Object>> voteHelpful(@PathVariable String id) {
        Review r = fallbackReviews.get(id);
        try {
            Optional<Review> optReview = reviewRepository.findById(id);
            if (optReview.isPresent()) {
                r = optReview.get();
                r.setHelpfulCount(r.getHelpfulCount() + 1);
                reviewRepository.save(r);
            }
        } catch (Throwable t) {
            log.warn("[ReviewController] MongoDB unavailable during voteHelpful: {}", t.getMessage());
        }

        if (r != null) {
            r.setHelpfulCount(r.getHelpfulCount() + 1);
            fallbackReviews.put(id, r);
            return ResponseEntity.ok(Map.of("success", true, "helpfulCount", r.getHelpfulCount()));
        }
        return ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteReview(@PathVariable String id) {
        try {
            if (reviewRepository.existsById(id)) {
                reviewRepository.deleteById(id);
            }
        } catch (Throwable t) {
            log.warn("[ReviewController] MongoDB unavailable during deleteReview: {}", t.getMessage());
        }
        fallbackReviews.remove(id);
        return ResponseEntity.noContent().build();
    }
}
