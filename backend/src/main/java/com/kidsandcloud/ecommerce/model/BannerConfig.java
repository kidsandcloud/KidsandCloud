package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

@Document(collection = "banner_config")
public class BannerConfig {
    @Id
    private String id = "festive-promo-banner";
    private boolean enabled = true;
    private String bannerMode = "image_banner"; // "image_banner" or "card_banner"
    private String imageUrl = "assets/images/festive-banner.png";
    private String badgeText = "Limited Festive Cooking Deal";
    private String heading = "Flat 20% OFF on Master Kitchen Heritage Box";
    private String subtext = "Use coupon code TASTE20 at checkout.";
    private boolean showTextOverlay = false;
    private String buttonPlacement = "right"; // "right", "center", "bottom"
    private List<BannerButton> buttons = new ArrayList<>();
    private String updatedAt;

    public BannerConfig() {}

    public String getButtonPlacement() { return buttonPlacement; }
    public void setButtonPlacement(String buttonPlacement) { this.buttonPlacement = buttonPlacement; }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }

    public String getBannerMode() { return bannerMode; }
    public void setBannerMode(String bannerMode) { this.bannerMode = bannerMode; }

    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }

    public String getBadgeText() { return badgeText; }
    public void setBadgeText(String badgeText) { this.badgeText = badgeText; }

    public String getHeading() { return heading; }
    public void setHeading(String heading) { this.heading = heading; }

    public String getSubtext() { return subtext; }
    public void setSubtext(String subtext) { this.subtext = subtext; }

    public boolean isShowTextOverlay() { return showTextOverlay; }
    public void setShowTextOverlay(boolean showTextOverlay) { this.showTextOverlay = showTextOverlay; }

    public List<BannerButton> getButtons() { return buttons; }
    public void setButtons(List<BannerButton> buttons) { this.buttons = buttons; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
}
