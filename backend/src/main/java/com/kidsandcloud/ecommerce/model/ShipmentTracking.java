package com.kidsandcloud.ecommerce.model;

public class ShipmentTracking {
    private String trackingNumber;
    private String carrier;          // e.g. "Delhivery", "India Post", "Blue Dart", "ST Courier"
    private String trackingUrl;        // Link to tracking page or courier portal
    private String notes;              // Any dispatch notes or instructions
    private String shippedDate;        // ISO timestamp or date
    private String estimatedDelivery;  // e.g. "Within 3-5 Business Days"
    private String updatedAt;

    public ShipmentTracking() {}

    public ShipmentTracking(String trackingNumber, String carrier, String trackingUrl, String notes, String shippedDate, String estimatedDelivery, String updatedAt) {
        this.trackingNumber = trackingNumber;
        this.carrier = carrier;
        this.trackingUrl = trackingUrl;
        this.notes = notes;
        this.shippedDate = shippedDate;
        this.estimatedDelivery = estimatedDelivery;
        this.updatedAt = updatedAt;
    }

    public String getTrackingNumber() { return trackingNumber; }
    public void setTrackingNumber(String trackingNumber) { this.trackingNumber = trackingNumber; }

    public String getCarrier() { return carrier; }
    public void setCarrier(String carrier) { this.carrier = carrier; }

    public String getTrackingUrl() { return trackingUrl; }
    public void setTrackingUrl(String trackingUrl) { this.trackingUrl = trackingUrl; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public String getShippedDate() { return shippedDate; }
    public void setShippedDate(String shippedDate) { this.shippedDate = shippedDate; }

    public String getEstimatedDelivery() { return estimatedDelivery; }
    public void setEstimatedDelivery(String estimatedDelivery) { this.estimatedDelivery = estimatedDelivery; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
}
