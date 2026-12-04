package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.AbandonedCheckout;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AbandonedCheckoutRepository extends MongoRepository<AbandonedCheckout, String> {
    List<AbandonedCheckout> findAllByOrderByCreatedAtDesc();
    List<AbandonedCheckout> findByStatusOrderByCreatedAtDesc(String status);
    List<AbandonedCheckout> findByCustomerPhoneOrderByCreatedAtDesc(String phone);
    Optional<AbandonedCheckout> findFirstByCustomerPhoneOrderByCreatedAtDesc(String phone);
    Optional<AbandonedCheckout> findByRazorpayOrderId(String razorpayOrderId);
}

