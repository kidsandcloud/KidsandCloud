package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "announcements")
public class Announcement {
    @Id
    private String id = "current";
    private boolean enabled = true;
    private String text;
    private boolean scroll = false;
    private String bgColor = "gradient-green";
    private String updatedAt;

    public Announcement() {}

    public Announcement(String id, boolean enabled, String text, boolean scroll, String bgColor, String updatedAt) {
        this.id = id != null ? id : "current";
        this.enabled = enabled;
        this.text = text;
        this.scroll = scroll;
        this.bgColor = bgColor != null ? bgColor : "gradient-green";
        this.updatedAt = updatedAt;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }

    public String getText() { return text; }
    public void setText(String text) { this.text = text; }

    public boolean isScroll() { return scroll; }
    public void setScroll(boolean scroll) { this.scroll = scroll; }

    public String getBgColor() { return bgColor; }
    public void setBgColor(String bgColor) { this.bgColor = bgColor; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
}
