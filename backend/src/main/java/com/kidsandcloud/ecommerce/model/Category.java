package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "categories")
public class Category {
    @Id
    private String id;
    private String name;
    private String slug;
    private String icon;
    private String image;
    private String imageUrl;
    private String status;
    private String description;

    public Category() {}

    public Category(String id, String name, String slug, String icon, String description) {
        this.id = id;
        this.name = name;
        this.slug = slug;
        this.icon = icon;
        this.description = description;
    }

    public Category(String id, String name, String slug, String image, String status, String description) {
        this.id = id;
        this.name = name;
        this.slug = slug;
        this.image = image;
        this.imageUrl = image;
        this.status = status;
        this.description = description;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }

    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }

    public String getImage() { return image != null ? image : imageUrl; }
    public void setImage(String image) { 
        this.image = image; 
        if (this.imageUrl == null) this.imageUrl = image;
    }

    public String getImageUrl() { return imageUrl != null ? imageUrl : image; }
    public void setImageUrl(String imageUrl) { 
        this.imageUrl = imageUrl;
        if (this.image == null) this.image = imageUrl;
    }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
