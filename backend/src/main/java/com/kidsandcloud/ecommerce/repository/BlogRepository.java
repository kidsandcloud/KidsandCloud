package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.Blog;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BlogRepository extends MongoRepository<Blog, String> {
    List<Blog> findByStatus(String status);
}
