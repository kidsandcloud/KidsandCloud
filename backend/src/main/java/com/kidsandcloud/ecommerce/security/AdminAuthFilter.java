package com.kidsandcloud.ecommerce.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class AdminAuthFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String method = request.getMethod();
        if ("OPTIONS".equalsIgnoreCase(method)) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        if (requiresAdminAuth(method, path)) {
            String token = extractAdminToken(request);
            if (!TokenUtil.isValidAdminToken(token)) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.setHeader("Access-Control-Allow-Origin", "*");
                response.setHeader("Access-Control-Allow-Headers", "Authorization, X-Admin-Token, Content-Type");
                response.getWriter().write("{\"error\":\"Admin authentication required\"}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private String extractAdminToken(HttpServletRequest request) {
        String adminHeader = request.getHeader("X-Admin-Token");
        if (adminHeader != null && !adminHeader.trim().isEmpty()) {
            return adminHeader.trim();
        }
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7).trim();
        }
        return null;
    }

    private boolean requiresAdminAuth(String method, String path) {
        if (path == null) return false;
        String normPath = path.endsWith("/") && path.length() > 1 ? path.substring(0, path.length() - 1) : path;
        String m = method.toUpperCase();
        boolean isWrite = "POST".equals(m) || "PUT".equals(m) || "PATCH".equals(m) || "DELETE".equals(m);

        // 1. Customer Orders: full list and modifications are Admin-only
        if ("GET".equals(m) && "/api/orders".equals(normPath)) {
            return true;
        }
        if (normPath.startsWith("/api/orders") && ("PUT".equals(m) || "PATCH".equals(m) || "DELETE".equals(m))) {
            return true;
        }
        if (normPath.matches("^/api/orders/[^/]+/(status|tracking|collect-payment|resend-confirmation)$") && "POST".equals(m)) {
            return true;
        }

        // 2. Abandoned Checkouts: GET/PUT/PATCH/DELETE are Admin-only (POST stays public for checkout capture)
        if (normPath.startsWith("/api/abandoned-checkouts") && !"POST".equals(m)) {
            return true;
        }
        if (normPath.matches("^/api/abandoned-checkouts/[^/]+/(recover|notes)$")) {
            return true;
        }

        // 3. Registered Users list & Dashboard & Analytics GET
        if (normPath.startsWith("/api/auth/users")) {
            return true;
        }
        if (normPath.startsWith("/api/dashboard")) {
            return true;
        }
        if (normPath.startsWith("/api/analytics") && "GET".equals(m)) {
            return true;
        }

        // 4. COD Toggle & Email Test
        if ("/api/payment/cod-toggle".equals(normPath) || "/api/payments/cod-toggle".equals(normPath)) {
            return true;
        }
        if (normPath.startsWith("/api/email")) {
            return true;
        }

        // 5. Catalog, Banners, Coupons, Shipping, Site Control, Gallery, Combos writes are Admin-only
        if (isWrite && (
                normPath.startsWith("/api/products") ||
                normPath.startsWith("/api/categories") ||
                normPath.startsWith("/api/subcategories") ||
                normPath.startsWith("/api/banner") ||
                normPath.startsWith("/api/announcement") ||
                normPath.startsWith("/api/blogs") ||
                normPath.startsWith("/api/shipping-zones") ||
                normPath.startsWith("/api/site-control") ||
                normPath.startsWith("/api/combos") ||
                normPath.startsWith("/api/gallery")
        )) {
            return true;
        }
        if (isWrite && normPath.startsWith("/api/coupons") && !normPath.contains("/validate")) {
            return true;
        }
        if (normPath.startsWith("/api/reviews") && ("DELETE".equals(m) || "PUT".equals(m) || "PATCH".equals(m) || normPath.endsWith("/visibility"))) {
            return true;
        }

        return false;
    }
}
