package com.kidsandcloud.ecommerce.model;

public class BannerButton {
    private String id;
    private String label;
    private String linkType; // "product", "category", "custom"
    private String targetId; // productId or category name
    private String targetName; // friendly display name e.g. "Master Kitchen Heritage Box"
    private String url; // calculated or custom URL
    private String style = "solid-white"; // "solid-white", "solid-orange", "outline-white", "gold"
    private boolean active = true;

    public BannerButton() {}

    public BannerButton(String id, String label, String linkType, String targetId, String targetName, String url, String style, boolean active) {
        this.id = id;
        this.label = label;
        this.linkType = linkType;
        this.targetId = targetId;
        this.targetName = targetName;
        this.url = url;
        this.style = style != null ? style : "solid-white";
        this.active = active;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }

    public String getLinkType() { return linkType; }
    public void setLinkType(String linkType) { this.linkType = linkType; }

    public String getTargetId() { return targetId; }
    public void setTargetId(String targetId) { this.targetId = targetId; }

    public String getTargetName() { return targetName; }
    public void setTargetName(String targetName) { this.targetName = targetName; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public String getStyle() { return style; }
    public void setStyle(String style) { this.style = style; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
