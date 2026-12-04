package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.Announcement;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AnnouncementRepository extends MongoRepository<Announcement, String> {
}
