package com.kidsandcloud.ecommerce.service;

import com.kidsandcloud.ecommerce.model.Order;
import com.kidsandcloud.ecommerce.repository.OrderRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private final OrderRepository orderRepository;
    private final Map<String, Order> memoryOrders = new ConcurrentHashMap<>();

    public OrderService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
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
        if (order.getId() != null) {
            memoryOrders.put(order.getId(), order);
        }
        try {
            Order saved = orderRepository.save(order);
            if (saved != null && saved.getId() != null) {
                memoryOrders.put(saved.getId(), saved);
                return saved;
            }
        } catch (Throwable t) {
            log.warn("[OrderService] MongoDB offline during order save: {}. Stored safely in memory.", t.getMessage());
        }
        return order;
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
