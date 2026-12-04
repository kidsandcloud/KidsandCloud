package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.HashMap;

@Document(collection = "orders")
public class Order {
    @Id
    private String id;
    private String date; // YYYY-MM-DD
    private String createdAt; // ISO-8601
    private String orderTimeIST; // e.g. "23 Oct 2026, 12:45 PM IST"
    private Customer customer;
    private List<OrderItem> items = new ArrayList<>();
    private double subtotal;
    private double discount;
    private String appliedCoupon;
    private double deliveryFee;
    private String shippingZone;
    private String shippingState;
    private double tax;
    private double totalAmount;

    // Payment details
    private String paymentMethod; // "COD" or "Prepaid"
    private String paymentStatus; // "Paid", "Partially Paid", "Unpaid", "Pending"
    private double amountPaid;
    private double balanceDue;
    private double courierCollectionAmount;

    // Razorpay references
    private String razorpayOrderId;
    private String razorpayPaymentId;
    private String razorpaySignature;

    // Fulfillment Status
    private String status; // "Pending", "Processing", "Shipped", "Delivered", "Cancelled"
    private ShipmentTracking tracking;

    // Status Timeline Timestamps (Exact IST dates/times when status was updated)
    private String processingDate;
    private String shippedDate;
    private String deliveredDate;
    private String cancelledDate;
    private Map<String, String> statusTimestamps = new HashMap<>();

    // Courier Collection & Payment Audit History
    private List<PaymentRecord> paymentHistory = new ArrayList<>();
    private boolean courierCollected;
    private String courierCollectedDate;
    private double courierCollectedAmount;
    private String courierNotes;

    // Prevent duplicate confirmation emails when server restarts or orders sync
    private boolean confirmationEmailSent = false;

    public Order() {}

    public Order(String id, String date, Customer customer, List<OrderItem> items, double subtotal,
                 double discount, double deliveryFee, double tax, double totalAmount,
                 String paymentMethod, String paymentStatus, String status, String createdAt) {
        this.id = id;
        this.date = date;
        this.customer = customer;
        this.items = items;
        this.subtotal = subtotal;
        this.discount = discount;
        this.deliveryFee = deliveryFee;
        this.tax = tax;
        this.totalAmount = totalAmount;
        this.paymentMethod = paymentMethod;
        this.paymentStatus = paymentStatus;
        this.status = status;
        this.createdAt = createdAt;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getOrderTimeIST() { return orderTimeIST; }
    public void setOrderTimeIST(String orderTimeIST) { this.orderTimeIST = orderTimeIST; }

    public Customer getCustomer() { return customer; }
    public void setCustomer(Customer customer) { this.customer = customer; }

    public List<OrderItem> getItems() { return items; }
    public void setItems(List<OrderItem> items) { this.items = items; }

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

    public double getTax() { return tax; }
    public void setTax(double tax) { this.tax = tax; }

    public double getTotalAmount() { return totalAmount; }
    public void setTotalAmount(double totalAmount) { this.totalAmount = totalAmount; }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(String paymentStatus) { this.paymentStatus = paymentStatus; }

    public double getAmountPaid() { return amountPaid; }
    public void setAmountPaid(double amountPaid) { this.amountPaid = amountPaid; }

    public double getBalanceDue() { return balanceDue; }
    public void setBalanceDue(double balanceDue) { this.balanceDue = balanceDue; }

    public double getCourierCollectionAmount() { return courierCollectionAmount; }
    public void setCourierCollectionAmount(double courierCollectionAmount) { this.courierCollectionAmount = courierCollectionAmount; }

    public String getRazorpayOrderId() { return razorpayOrderId; }
    public void setRazorpayOrderId(String razorpayOrderId) { this.razorpayOrderId = razorpayOrderId; }

    public String getRazorpayPaymentId() { return razorpayPaymentId; }
    public void setRazorpayPaymentId(String razorpayPaymentId) { this.razorpayPaymentId = razorpayPaymentId; }

    public String getRazorpaySignature() { return razorpaySignature; }
    public void setRazorpaySignature(String razorpaySignature) { this.razorpaySignature = razorpaySignature; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public ShipmentTracking getTracking() { return tracking; }
    public void setTracking(ShipmentTracking tracking) { this.tracking = tracking; }

    public List<PaymentRecord> getPaymentHistory() { return paymentHistory; }
    public void setPaymentHistory(List<PaymentRecord> paymentHistory) { this.paymentHistory = paymentHistory; }

    public boolean isCourierCollected() { return courierCollected; }
    public void setCourierCollected(boolean courierCollected) { this.courierCollected = courierCollected; }

    public String getCourierCollectedDate() { return courierCollectedDate; }
    public void setCourierCollectedDate(String courierCollectedDate) { this.courierCollectedDate = courierCollectedDate; }

    public double getCourierCollectedAmount() { return courierCollectedAmount; }
    public void setCourierCollectedAmount(double courierCollectedAmount) { this.courierCollectedAmount = courierCollectedAmount; }

    public String getCourierNotes() { return courierNotes; }
    public void setCourierNotes(String courierNotes) { this.courierNotes = courierNotes; }

    public boolean isConfirmationEmailSent() { return confirmationEmailSent; }
    public void setConfirmationEmailSent(boolean confirmationEmailSent) { this.confirmationEmailSent = confirmationEmailSent; }

    public String getProcessingDate() { return processingDate; }
    public void setProcessingDate(String processingDate) { this.processingDate = processingDate; }

    public String getShippedDate() { return shippedDate; }
    public void setShippedDate(String shippedDate) { this.shippedDate = shippedDate; }

    public String getDeliveredDate() { return deliveredDate; }
    public void setDeliveredDate(String deliveredDate) { this.deliveredDate = deliveredDate; }

    public String getCancelledDate() { return cancelledDate; }
    public void setCancelledDate(String cancelledDate) { this.cancelledDate = cancelledDate; }

    public Map<String, String> getStatusTimestamps() { return statusTimestamps; }
    public void setStatusTimestamps(Map<String, String> statusTimestamps) { this.statusTimestamps = statusTimestamps; }
}
