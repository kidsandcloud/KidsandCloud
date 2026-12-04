package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.ComboConfig;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ComboConfigRepository extends MongoRepository<ComboConfig, String> {
    List<ComboConfig> findByProductId(String productId);
    Optional<ComboConfig> findFirstByProductIdAndActiveTrue(String productId);
    List<ComboConfig> findByActiveTrue();
}

