package com.kidsandcloud.ecommerce.repository;

import com.kidsandcloud.ecommerce.model.GalleryImage;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GalleryImageRepository extends MongoRepository<GalleryImage, String> {
    List<GalleryImage> findByActiveTrueOrderBySortOrderAsc();
    List<GalleryImage> findAllByOrderBySortOrderAsc();
}
