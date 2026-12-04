package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.Order;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends MongoRepository<Order, String> {
    List<Order> findByStatus(String status);
    List<Order> findAllByOrderByCreatedAtDesc();
    List<Order> findByCustomerEmailIgnoreCaseOrderByCreatedAtDesc(String email);
    List<Order> findByCustomerPhoneOrderByCreatedAtDesc(String phone);
    Optional<Order> findByRazorpayPaymentId(String razorpayPaymentId);
    Optional<Order> findByRazorpayOrderId(String razorpayOrderId);
}
