package com.kidsandcloud.ecommerce.model;

public class PaymentRecord {
    private String id;
    private String type; // ONLINE_PREPAID, ONLINE_COD_ADVANCE, COURIER_COLLECTION
    private double amount;
    private String date; // IST date and time
    private String transactionId; // Razorpay payment ID or manual reference
    private String status; // SUCCESS, FAILED, PENDING
    private String collectedBy; // "Customer Online", "Admin", etc.
    private String notes;

    public PaymentRecord() {}

    public PaymentRecord(String id, String type, double amount, String date, String transactionId, String status, String collectedBy, String notes) {
        this.id = id;
        this.type = type;
        this.amount = amount;
        this.date = date;
        this.transactionId = transactionId;
        this.status = status;
        this.collectedBy = collectedBy;
        this.notes = notes;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public double getAmount() { return amount; }
    public void setAmount(double amount) { this.amount = amount; }

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

    public String getTransactionId() { return transactionId; }
    public void setTransactionId(String transactionId) { this.transactionId = transactionId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getCollectedBy() { return collectedBy; }
    public void setCollectedBy(String collectedBy) { this.collectedBy = collectedBy; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
