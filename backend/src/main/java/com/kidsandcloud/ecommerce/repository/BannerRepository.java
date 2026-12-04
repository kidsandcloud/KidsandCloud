package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.BannerConfig;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BannerRepository extends MongoRepository<BannerConfig, String> {
}
