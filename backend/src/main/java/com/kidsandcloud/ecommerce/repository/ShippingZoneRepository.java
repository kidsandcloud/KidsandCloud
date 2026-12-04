package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.ShippingZone;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ShippingZoneRepository extends MongoRepository<ShippingZone, String> {
}
