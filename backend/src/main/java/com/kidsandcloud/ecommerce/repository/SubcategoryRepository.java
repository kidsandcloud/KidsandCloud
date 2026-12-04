package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.Subcategory;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SubcategoryRepository extends MongoRepository<Subcategory, String> {
    List<Subcategory> findByParent(String parent);
}
