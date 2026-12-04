package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "coupons")
public class Coupon {
    @Id
    private String id;
    private String code;
    private String discountType; // "percentage", "flat", "free_shipping"
    private double discountValue;
    private double minSpend;
    private String desc;
    private String status; // "Active", "Inactive"
    private String paymentMethodEligibility = "BOTH"; // "PREPAID", "COD", "BOTH"

    public Coupon() {}

    public Coupon(String id, String code, String discountType, double discountValue, double minSpend, String desc, String status) {
        this.id = id;
        this.code = code;
        this.discountType = discountType;
        this.discountValue = discountValue;
        this.minSpend = minSpend;
        this.desc = desc;
        this.status = status;
        this.paymentMethodEligibility = "BOTH";
    }

    public Coupon(String id, String code, String discountType, double discountValue, double minSpend, String desc, String status, String paymentMethodEligibility) {
        this.id = id;
        this.code = code;
        this.discountType = discountType;
        this.discountValue = discountValue;
        this.minSpend = minSpend;
        this.desc = desc;
        this.status = status;
        this.paymentMethodEligibility = (paymentMethodEligibility != null && !paymentMethodEligibility.trim().isEmpty()) ? paymentMethodEligibility : "BOTH";
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }

    public String getDiscountType() { return discountType; }
    public void setDiscountType(String discountType) { this.discountType = discountType; }

    public double getDiscountValue() { return discountValue; }
    public void setDiscountValue(double discountValue) { this.discountValue = discountValue; }

    public double getMinSpend() { return minSpend; }
    public void setMinSpend(double minSpend) { this.minSpend = minSpend; }

    public String getDesc() { return desc; }
    public void setDesc(String desc) { this.desc = desc; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getPaymentMethodEligibility() {
        return (paymentMethodEligibility != null && !paymentMethodEligibility.trim().isEmpty()) ? paymentMethodEligibility : "BOTH";
    }
    public void setPaymentMethodEligibility(String paymentMethodEligibility) {
        this.paymentMethodEligibility = paymentMethodEligibility;
    }
}
