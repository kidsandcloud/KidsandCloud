package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.FreeShippingRules;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface FreeShippingRulesRepository extends MongoRepository<FreeShippingRules, String> {
}

