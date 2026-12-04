package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "subcategories")
public class Subcategory {
    @Id
    private String id;
    private String name;
    private String parent;
    private String slug;
    private String icon;
    private String status;
    private int itemCount;
    private String description;

    public Subcategory() {}

    public Subcategory(String id, String name, String parent, String slug, String icon, String status, int itemCount, String description) {
        this.id = id;
        this.name = name;
        this.parent = parent;
        this.slug = slug;
        this.icon = icon;
        this.status = status;
        this.itemCount = itemCount;
        this.description = description;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getParent() { return parent; }
    public void setParent(String parent) { this.parent = parent; }

    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }

    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public int getItemCount() { return itemCount; }
    public void setItemCount(int itemCount) { this.itemCount = itemCount; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
