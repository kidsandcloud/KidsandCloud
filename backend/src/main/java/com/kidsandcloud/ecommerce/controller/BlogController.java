package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.Blog;
import com.kidsandcloud.ecommerce.repository.BlogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/blogs")
@CrossOrigin(origins = "*")
public class BlogController {

    private static final Logger log = LoggerFactory.getLogger(BlogController.class);

    private final BlogRepository blogRepository;
    private final Map<String, Blog> fallbackBlogs = new ConcurrentHashMap<>();

    public BlogController(BlogRepository blogRepository) {
        this.blogRepository = blogRepository;
        initDefaultBlogs();
    }

    private void initDefaultBlogs() {
        // Pure user data only: clean slate for production
    }

    @GetMapping
    public List<Blog> getAllBlogs() {
        try {
            List<Blog> list = blogRepository.findAll();
            if (list != null && !list.isEmpty()) {
                for (Blog b : list) {
                    fallbackBlogs.put(b.getId(), b);
                }
                return list;
            }
        } catch (Throwable t) {
            log.warn("[BlogController] MongoDB unavailable for getAllBlogs: {}. Using memory fallback.", t.getMessage());
        }
        return new ArrayList<>(fallbackBlogs.values());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Blog> getBlogById(@PathVariable String id) {
        try {
            Optional<Blog> blog = blogRepository.findById(id);
            if (blog.isPresent()) {
                fallbackBlogs.put(blog.get().getId(), blog.get());
                return ResponseEntity.ok(blog.get());
            }
        } catch (Throwable t) {
            log.warn("[BlogController] MongoDB unavailable for getBlogById: {}", t.getMessage());
        }
        Blog fallback = fallbackBlogs.get(id);
        return (fallback != null) ? ResponseEntity.ok(fallback) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public Blog createOrUpdateBlog(@RequestBody Blog blog) {
        if (blog.getId() == null || blog.getId().trim().isEmpty() || "undefined".equals(blog.getId())) {
            blog.setId("blog-" + System.currentTimeMillis());
        }
        if (blog.getStatus() == null) {
            blog.setStatus("Published");
        }

        Blog saved = null;
        try {
            saved = blogRepository.save(blog);
        } catch (Throwable t) {
            log.warn("[BlogController] MongoDB unavailable during save: {}. Storing in memory.", t.getMessage());
            saved = blog;
        }
        fallbackBlogs.put(blog.getId(), blog);
        return (saved != null) ? saved : blog;
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBlog(@PathVariable String id) {
        try {
            if (blogRepository.existsById(id)) {
                blogRepository.deleteById(id);
            }
        } catch (Throwable t) {
            log.warn("[BlogController] MongoDB unavailable during delete: {}", t.getMessage());
        }
        fallbackBlogs.remove(id);
        return ResponseEntity.noContent().build();
    }
}
