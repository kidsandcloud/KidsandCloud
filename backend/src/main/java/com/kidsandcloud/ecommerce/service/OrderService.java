package com.kidsandcloud.ecommerce.service;

import com.kidsandcloud.ecommerce.model.Order;
import com.kidsandcloud.ecommerce.model.OrderItem;
import com.kidsandcloud.ecommerce.model.Product;
import com.kidsandcloud.ecommerce.model.WeightOption;
import com.kidsandcloud.ecommerce.repository.OrderRepository;
import com.kidsandcloud.ecommerce.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final Map<String, Order> memoryOrders = new ConcurrentHashMap<>();

    public OrderService(OrderRepository orderRepository, ProductRepository productRepository) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
    }

    public List<Order> getAllOrders() {
        try {
            List<Order> list = orderRepository.findAllByOrderByCreatedAtDesc();
            if (list != null) {
                memoryOrders.clear();
                // sync to memory
                for (Order o : list) {
                    if (o.getId() != null) memoryOrders.put(o.getId(), o);
                }
                return list;
            }
        } catch (Throwable t) {
            log.warn("[OrderService] MongoDB unavailable for getAllOrders: {}. Serving from memory store.", t.getMessage());
        }
        List<Order> list = new ArrayList<>(memoryOrders.values());
        list.sort((a, b) -> {
            String ca = a.getCreatedAt() != null ? a.getCreatedAt() : "";
            String cb = b.getCreatedAt() != null ? b.getCreatedAt() : "";
            return cb.compareTo(ca);
        });
        return list;
    }

    public Optional<Order> getOrderById(String id) {
        if (id == null) return Optional.empty();
        String cleanId = id.trim().replaceAll("^#+", "").toUpperCase();
        if (cleanId.matches("^\\d{4}-\\d+$")) {
            cleanId = "IK-" + cleanId;
        }

        try {
            Optional<Order> opt = orderRepository.findById(cleanId);
            if (opt.isPresent()) {
                memoryOrders.put(cleanId, opt.get());
                return opt;
            }
            if (!cleanId.equals(id)) {
                opt = orderRepository.findById(id);
                if (opt.isPresent()) {
                    memoryOrders.put(id, opt.get());
                    return opt;
                }
            }
        } catch (Throwable t) {
            log.warn("[OrderService] MongoDB unavailable for getOrderById: {}", t.getMessage());
        }

        Order memoryMatch = memoryOrders.get(cleanId);
        if (memoryMatch == null) {
            memoryMatch = memoryOrders.get(id);
        }
        if (memoryMatch == null) {
            for (Order o : memoryOrders.values()) {
                if (o.getId() != null && o.getId().equalsIgnoreCase(cleanId)) {
                    return Optional.of(o);
                }
            }
        }
        return Optional.ofNullable(memoryMatch);
    }

    public Optional<Order> findByRazorpayPaymentId(String paymentId) {
        if (paymentId == null) return Optional.empty();
        try {
            Optional<Order> opt = orderRepository.findByRazorpayPaymentId(paymentId);
            if (opt.isPresent()) return opt;
        } catch (Throwable ignored) {}

        for (Order o : memoryOrders.values()) {
            if (paymentId.equalsIgnoreCase(o.getRazorpayPaymentId())) {
                return Optional.of(o);
            }
        }
        return Optional.empty();
    }

    public Order saveOrder(Order order) {
        boolean isNewOrder = false;
        try {
            isNewOrder = (order.getId() == null) || !orderRepository.existsById(order.getId());
        } catch (Throwable ignored) {}

        if (order.getId() != null) {
            memoryOrders.put(order.getId(), order);
        }
        try {
            Order saved = orderRepository.save(order);
            if (isNewOrder && saved != null && saved.getItems() != null) {
                deductStockForItems(saved.getItems());
            }
            if (saved != null && saved.getId() != null) {
                memoryOrders.put(saved.getId(), saved);
                return saved;
            }
        } catch (Throwable t) {
            log.warn("[OrderService] MongoDB offline during order save: {}. Stored safely in memory.", t.getMessage());
        }
        return order;
    }

    private void deductStockForItems(List<OrderItem> items) {
        if (productRepository == null || items == null) return;
        for (OrderItem item : items) {
            if (item == null || item.getQty() <= 0) continue;
            try {
                Product prod = null;
                if (item.getId() != null && !item.getId().isBlank()) {
                    prod = productRepository.findById(item.getId()).orElse(null);
                }
                if (prod == null && item.getName() != null && !item.getName().isBlank()) {
                    prod = productRepository.findAll().stream()
                            .filter(p -> p.getName() != null && p.getName().equalsIgnoreCase(item.getName().trim()))
                            .findFirst().orElse(null);
                }
                if (prod == null) continue;

                String targetWeight = item.getWeight() != null ? item.getWeight().trim() : "";
                boolean updatedVariant = false;
                if (prod.getWeights() != null && !prod.getWeights().isEmpty()) {
                    int totalVariantStock = 0;
                    for (WeightOption wo : prod.getWeights()) {
                        String woSize = wo.getSize() != null ? wo.getSize().trim() : (wo.getWeight() != null ? wo.getWeight().trim() : "");
                        int curStock = wo.getStock() != null ? wo.getStock() : 0;
                        if (!updatedVariant && !targetWeight.isEmpty() && woSize.equalsIgnoreCase(targetWeight)) {
                            curStock = Math.max(0, curStock - item.getQty());
                            wo.setStock(curStock);
                            updatedVariant = true;
                        }
                        totalVariantStock += Math.max(0, curStock);
                    }
                    prod.setStock(totalVariantStock);
                } else {
                    prod.setStock(Math.max(0, prod.getStock() - item.getQty()));
                }
                productRepository.save(prod);
            } catch (Throwable t) {
                log.warn("[OrderService] Failed to deduct stock for item {}: {}", item.getName(), t.getMessage());
            }
        }
    }

    public boolean deleteOrder(String id) {
        if (id == null) return false;
        memoryOrders.remove(id);
        try {
            orderRepository.deleteById(id);
            log.info("[OrderService] Successfully deleted order #{} from database and memory", id);
            return true;
        } catch (Throwable t) {
            log.warn("[OrderService] Error deleting order {}: {}", id, t.getMessage());
            return false;
        }
    }
}
