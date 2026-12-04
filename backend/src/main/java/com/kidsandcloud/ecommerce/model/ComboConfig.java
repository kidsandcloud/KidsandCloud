package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

/**
 * Dynamic Combo Selection Configuration
 * Configured by Admin for any Combo product (e.g. 4-in-1, 6-in-1, 10-piece luxury set).
 * Customers must choose up to/exactly `selectionLimit` varieties from `varieties`.
 */
@Document(collection = "combo_configs")
public class ComboConfig {

    @Id
    private String id;
    private String productId;
    private String productName;
    private String productImage;
    private int selectionLimit = 4; // Number of varieties customer must pick (e.g. 4, 6, 9, 12)
    private int minSelection = 4;
    private List<String> varieties = new ArrayList<>(); // Available podi varieties
    private String instructions = "Choose your preferred varieties";
    private boolean active = true;
    private String createdAt;
    private String updatedAt;

    public ComboConfig() {}

    public ComboConfig(String id, String productId, String productName, String productImage,
                       int selectionLimit, List<String> varieties, String instructions, boolean active) {
        this.id = id;
        this.productId = productId;
        this.productName = productName;
        this.productImage = productImage;
        this.selectionLimit = selectionLimit;
        this.minSelection = selectionLimit;
        this.varieties = varieties != null ? varieties : new ArrayList<>();
        this.instructions = instructions;
        this.active = active;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getProductId() { return productId; }
    public void setProductId(String productId) { this.productId = productId; }

    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }

    public String getProductImage() { return productImage; }
    public void setProductImage(String productImage) { this.productImage = productImage; }

    public int getSelectionLimit() { return selectionLimit; }
    public void setSelectionLimit(int selectionLimit) {
        this.selectionLimit = selectionLimit;
        this.minSelection = selectionLimit;
    }

    public int getMinSelection() { return minSelection; }
    public void setMinSelection(int minSelection) { this.minSelection = minSelection; }

    public List<String> getVarieties() { return varieties; }
    public void setVarieties(List<String> varieties) {
        this.varieties = varieties != null ? varieties : new ArrayList<>();
    }

    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
}

