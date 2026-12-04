package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.SiteVisit;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SiteVisitRepository extends MongoRepository<SiteVisit, String> {
    List<SiteVisit> findByDate(String date);
    List<SiteVisit> findTop1000ByOrderByTimestampDesc();
    long countByDate(String date);
}

