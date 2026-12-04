package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.SiteControl;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SiteControlRepository extends MongoRepository<SiteControl, String> {
}
