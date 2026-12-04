package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.model.Order;
import com.kidsandcloud.ecommerce.model.Product;
import com.kidsandcloud.ecommerce.service.OrderService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class DashboardController {

    private static final Logger log = LoggerFactory.getLogger(DashboardController.class);

    private final ProductController productController;
    private final OrderService orderService;

    public DashboardController(ProductController productController, OrderService orderService) {
        this.productController = productController;
        this.orderService = orderService;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> healthCheck() {
        Map<String, Object> status = new HashMap<>();
        status.put("status", "UP");
        status.put("service", "KidsandCloud E-Commerce API");
        status.put("timestamp", System.currentTimeMillis());
        return ResponseEntity.ok(status);
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getDashboardStats() {
        List<Order> orders = orderService.getAllOrders();
        List<Product> products = productController.getAllProducts("all");

        double totalSales = orders.stream().mapToDouble(Order::getTotalAmount).sum();
        long totalOrders = orders.size();
        long totalProducts = products.size();
        long lowStockCount = products.stream().filter(p -> p.getStock() < 20).count();

        Map<String, Object> stats = new HashMap<>();
        stats.put("totalSales", totalSales);
        stats.put("totalOrders", totalOrders);
        stats.put("totalProducts", totalProducts);
        stats.put("lowStockCount", lowStockCount);

        return ResponseEntity.ok(stats);
    }
}
