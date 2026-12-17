package com.kidsandcloud.ecommerce.model;

public class WeightOption {
    private String weight; // e.g. "50g", "100g", "200g"
    private double price;
    private double originalPrice;
    private double cost;
    private Integer stock;

    public WeightOption() {}

    public WeightOption(String weight, double price, double originalPrice, double cost) {
        this.weight = weight;
        this.price = price;
        this.originalPrice = originalPrice;
        this.cost = cost;
    }

    public String getWeight() { return weight; }
    public void setWeight(String weight) { this.weight = weight; }

    public String getSize() { return weight; }
    public void setSize(String size) { if (this.weight == null || this.weight.isEmpty()) this.weight = size; }

    public double getPrice() { return price; }
    public void setPrice(double price) { this.price = price; }

    public double getOriginalPrice() { return originalPrice; }
    public void setOriginalPrice(double originalPrice) { this.originalPrice = originalPrice; }

    public double getCost() { return cost; }
    public void setCost(double cost) { this.cost = cost; }

    public Integer getStock() { return stock; }
    public void setStock(Integer stock) { this.stock = stock; }
}
