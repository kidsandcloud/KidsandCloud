package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

@Document(collection = "abandoned_checkouts")
public class AbandonedCheckout {

    @Id
    private String id;
    private String createdAt; // ISO-8601
    private String updatedAt; // ISO-8601
    private String checkoutTimeIST; // e.g. "30 Oct 2026, 11:20 PM IST"
    private Customer customer;
    private List<OrderItem> items = new ArrayList<>();
    private double subtotal;
    private double discount;
    private String appliedCoupon;
    private double deliveryFee;
    private String shippingZone;
    private String shippingState;
    private double totalAmount;
    private String paymentMethod; // "PREPAID" or "COD"
    private String razorpayOrderId;
    private String status = "ABANDONED"; // "ABANDONED" or "RECOVERED"
    private String recoveredOrderId;
    private String recoveredAt;
    private String notes; // Admin remarks (e.g., "Called customer; paying via GPay")

    public AbandonedCheckout() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }

    public String getCheckoutTimeIST() { return checkoutTimeIST; }
    public void setCheckoutTimeIST(String checkoutTimeIST) { this.checkoutTimeIST = checkoutTimeIST; }

    public Customer getCustomer() { return customer; }
    public void setCustomer(Customer customer) { this.customer = customer; }

    public List<OrderItem> getItems() { return items; }
    public void setItems(List<OrderItem> items) {
        this.items = items != null ? items : new ArrayList<>();
    }

    public double getSubtotal() { return subtotal; }
    public void setSubtotal(double subtotal) { this.subtotal = subtotal; }

    public double getDiscount() { return discount; }
    public void setDiscount(double discount) { this.discount = discount; }

    public String getAppliedCoupon() { return appliedCoupon; }
    public void setAppliedCoupon(String appliedCoupon) { this.appliedCoupon = appliedCoupon; }

    public double getDeliveryFee() { return deliveryFee; }
    public void setDeliveryFee(double deliveryFee) { this.deliveryFee = deliveryFee; }

    public String getShippingZone() { return shippingZone; }
    public void setShippingZone(String shippingZone) { this.shippingZone = shippingZone; }

    public String getShippingState() { return shippingState; }
    public void setShippingState(String shippingState) { this.shippingState = shippingState; }

    public double getTotalAmount() { return totalAmount; }
    public void setTotalAmount(double totalAmount) { this.totalAmount = totalAmount; }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getRazorpayOrderId() { return razorpayOrderId; }
    public void setRazorpayOrderId(String razorpayOrderId) { this.razorpayOrderId = razorpayOrderId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getRecoveredOrderId() { return recoveredOrderId; }
    public void setRecoveredOrderId(String recoveredOrderId) { this.recoveredOrderId = recoveredOrderId; }

    public String getRecoveredAt() { return recoveredAt; }
    public void setRecoveredAt(String recoveredAt) { this.recoveredAt = recoveredAt; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}

