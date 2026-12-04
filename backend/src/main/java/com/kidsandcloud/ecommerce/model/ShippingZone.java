package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "shipping_zones")
public class ShippingZone {
    @Id
    private String id;
    private String state;
    private String zone;
    private double amount;
    private String rate;
    private String status;
    private String deliveryDays;

    public ShippingZone() {}

    public ShippingZone(String id, String state, String zone, double amount, String rate, String status) {
        this.id = id;
        this.state = state;
        this.zone = zone;
        this.amount = amount;
        this.rate = rate;
        this.status = status;
        this.deliveryDays = "1 - 3 Days";
    }

    public ShippingZone(String id, String state, String zone, double amount, String rate, String status, String deliveryDays) {
        this.id = id;
        this.state = state;
        this.zone = zone;
        this.amount = amount;
        this.rate = rate;
        this.status = status;
        this.deliveryDays = deliveryDays;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getState() { return state; }
    public void setState(String state) { this.state = state; }

    public String getZone() { return zone; }
    public void setZone(String zone) { this.zone = zone; }

    public double getAmount() { return amount; }
    public void setAmount(double amount) { this.amount = amount; }

    public String getRate() { return rate; }
    public void setRate(String rate) { this.rate = rate; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getDeliveryDays() {
        return deliveryDays != null && !deliveryDays.isBlank() ? deliveryDays : "1 - 3 Days";
    }
    public void setDeliveryDays(String deliveryDays) { this.deliveryDays = deliveryDays; }
}
