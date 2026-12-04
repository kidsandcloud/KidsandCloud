package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

@Document(collection = "shipping_rules")
public class FreeShippingRules {

    @Id
    private String id;
    private String name; // e.g. "TN 4-in-1 Combo Free Delivery" or "National Free Shipping ₹999+"
    private boolean enabled = true;
    private String mode = "SPECIFIC_PRODUCT"; // "SPECIFIC_PRODUCT", "CART_AMOUNT", "ALL_INDIA" (also supports legacy: "BOTH", "AMOUNT", "PRODUCT")
    private double minOrderAmount = 400.0;
    private double shippingFee = 0.0; // 0.0 for 100% Free Delivery, or e.g. 40.0 for discounted shipping
    private boolean allowCouponsWithFreeShipping = false;
    private List<String> eligibleProductIds = new ArrayList<>();
    private String stateScope = "Tamil Nadu"; // "ALL" or specific State/UT name like "Tamil Nadu", "Kerala"
    private boolean applyToTamilNaduOnly = true; // backward compatibility
    private String bannerText = "🚚 Free Shipping Offer Available!";

    public FreeShippingRules() {
        this.id = "rule-" + System.currentTimeMillis();
        this.name = "Tamil Nadu Free Delivery";
        this.mode = "CART_AMOUNT";
        this.minOrderAmount = 400.0;
        this.stateScope = "Tamil Nadu";
        this.bannerText = "🚚 FREE Delivery across Tamil Nadu!";
    }

    public FreeShippingRules(String id, String name, String mode, double minOrderAmount, String stateScope) {
        this.id = id;
        this.name = name;
        this.mode = mode;
        this.minOrderAmount = minOrderAmount;
        this.stateScope = stateScope;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name != null ? name : "Free Shipping Rule"; }
    public void setName(String name) { this.name = name; }

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }

    public String getMode() { return mode != null ? mode : "SPECIFIC_PRODUCT"; }
    public void setMode(String mode) { this.mode = mode; }

    public double getMinOrderAmount() { return minOrderAmount; }
    public void setMinOrderAmount(double minOrderAmount) { this.minOrderAmount = minOrderAmount; }

    public double getShippingFee() { return shippingFee; }
    public void setShippingFee(double shippingFee) { this.shippingFee = shippingFee; }

    public boolean isAllowCouponsWithFreeShipping() { return allowCouponsWithFreeShipping; }
    public void setAllowCouponsWithFreeShipping(boolean allowCouponsWithFreeShipping) {
        this.allowCouponsWithFreeShipping = allowCouponsWithFreeShipping;
    }

    public List<String> getEligibleProductIds() {
        if (eligibleProductIds == null) eligibleProductIds = new ArrayList<>();
        return eligibleProductIds;
    }
    public void setEligibleProductIds(List<String> eligibleProductIds) {
        this.eligibleProductIds = eligibleProductIds != null ? eligibleProductIds : new ArrayList<>();
    }

    public String getStateScope() { return stateScope != null ? stateScope : "ALL"; }
    public void setStateScope(String stateScope) {
        this.stateScope = stateScope;
        this.applyToTamilNaduOnly = "Tamil Nadu".equalsIgnoreCase(stateScope) || "Tamil Nadu & Puducherry".equalsIgnoreCase(stateScope);
    }

    public boolean isApplyToTamilNaduOnly() { return applyToTamilNaduOnly; }
    public void setApplyToTamilNaduOnly(boolean applyToTamilNaduOnly) {
        this.applyToTamilNaduOnly = applyToTamilNaduOnly;
        if (applyToTamilNaduOnly && (stateScope == null || "ALL".equalsIgnoreCase(stateScope))) {
            this.stateScope = "Tamil Nadu";
        }
    }

    public String getBannerText() { return bannerText != null ? bannerText : ""; }
    public void setBannerText(String bannerText) { this.bannerText = bannerText; }
}
