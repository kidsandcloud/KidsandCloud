package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.util.List;

@Document(collection = "products")
public class Product {
    @Id
    private String id;
    private String name;
    private String category;
    private String categoryName;
    private String subcategory;
    private String comboType;
    private List<WeightOption> weights;
    private double rating;
    private int reviewsCount;
    private String badge;
    private String emoji;
    private String image;
    private List<String> images;
    private String description;
    private String ingredients;
    private int stock;
    private boolean isBestseller;
    private String status = "active";

    public Product() {}

    public Product(String id, String name, String category, String categoryName, String subcategory, String comboType,
                   List<WeightOption> weights, double rating, int reviewsCount, String badge,
                   String emoji, String description, String ingredients, int stock, boolean isBestseller) {
        this.id = id;
        this.name = name;
        this.category = category;
        this.categoryName = categoryName;
        this.subcategory = subcategory;
        this.comboType = comboType;
        this.weights = weights;
        this.rating = rating;
        this.reviewsCount = reviewsCount;
        this.badge = badge;
        this.emoji = emoji;
        this.description = description;
        this.ingredients = ingredients;
        this.stock = stock;
        this.isBestseller = isBestseller;
    }

    public Product(String id, String name, String category, String categoryName, String comboType,
                   List<WeightOption> weights, double rating, int reviewsCount, String badge,
                   String emoji, String description, String ingredients, int stock, boolean isBestseller) {
        this(id, name, category, categoryName, "", comboType, weights, rating, reviewsCount, badge, emoji, description, ingredients, stock, isBestseller);
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }

    public String getSubcategory() { return subcategory; }
    public void setSubcategory(String subcategory) { this.subcategory = subcategory; }

    public String getComboType() { return comboType; }
    public void setComboType(String comboType) { this.comboType = comboType; }

    public List<WeightOption> getWeights() { return weights; }
    public void setWeights(List<WeightOption> weights) { this.weights = weights; }

    public List<WeightOption> getSizes() { return weights; }
    public void setSizes(List<WeightOption> sizes) { if (this.weights == null || this.weights.isEmpty()) this.weights = sizes; }

    public double getRating() { return rating; }
    public void setRating(double rating) { this.rating = rating; }

    public int getReviewsCount() { return reviewsCount; }
    public void setReviewsCount(int reviewsCount) { this.reviewsCount = reviewsCount; }

    public String getBadge() { return badge; }
    public void setBadge(String badge) { this.badge = badge; }

    public String getEmoji() { return emoji; }
    public void setEmoji(String emoji) { this.emoji = emoji; }

    public String getImage() { return image; }
    public void setImage(String image) { this.image = image; }

    public List<String> getImages() { return images; }
    public void setImages(List<String> images) { this.images = images; }

    @JsonIgnore
    public String getImageUrl() { return image; }
    public void setImageUrl(String imageUrl) {
        if (this.image == null || this.image.trim().isEmpty()) {
            this.image = imageUrl;
        }
    }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getIngredients() { return ingredients; }
    public void setIngredients(String ingredients) { this.ingredients = ingredients; }

    public int getStock() { return stock; }
    public void setStock(int stock) { this.stock = stock; }

    public boolean isBestseller() { return isBestseller; }
    public void setBestseller(boolean bestseller) { isBestseller = bestseller; }

    public String getStatus() {
        return (status != null && !status.trim().isEmpty()) ? status.trim().toLowerCase() : "active";
    }
    public void setStatus(String status) {
        this.status = (status != null && !status.trim().isEmpty()) ? status.trim().toLowerCase() : "active";
    }
    public boolean isActive() {
        return !"inactive".equalsIgnoreCase(getStatus());
    }
}
