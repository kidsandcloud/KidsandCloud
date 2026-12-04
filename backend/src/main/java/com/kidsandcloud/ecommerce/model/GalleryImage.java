package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "gallery_images")
public class GalleryImage {
    @Id
    private String id;
    private String imageUrl;
    private String caption;
    private String customerName;
    private String productTag;
    private int rating;
    private int sortOrder;
    private boolean active = true;
    private String createdAt;

    public GalleryImage() {}

    public GalleryImage(String id, String imageUrl, String caption, String customerName, String productTag, int rating, int sortOrder, boolean active, String createdAt) {
        this.id = id;
        this.imageUrl = imageUrl;
        this.caption = caption;
        this.customerName = customerName;
        this.productTag = productTag;
        this.rating = rating;
        this.sortOrder = sortOrder;
        this.active = active;
        this.createdAt = createdAt;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }

    public String getCaption() { return caption; }
    public void setCaption(String caption) { this.caption = caption; }

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public String getProductTag() { return productTag; }
    public void setProductTag(String productTag) { this.productTag = productTag; }

    public int getRating() { return rating; }
    public void setRating(int rating) { this.rating = rating; }

    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
}
