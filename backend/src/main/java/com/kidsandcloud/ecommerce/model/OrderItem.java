package com.kidsandcloud.ecommerce.model;

import java.util.ArrayList;
import java.util.List;

public class OrderItem {
    private String name;
    private String weight;
    private int qty;
    private double price;
    private List<String> selectedVarieties = new ArrayList<>();

    public OrderItem() {}

    public OrderItem(String name, String weight, int qty, double price) {
        this.name = name;
        this.weight = weight;
        this.qty = qty;
        this.price = price;
        this.selectedVarieties = new ArrayList<>();
    }

    public OrderItem(String name, String weight, int qty, double price, List<String> selectedVarieties) {
        this.name = name;
        this.weight = weight;
        this.qty = qty;
        this.price = price;
        this.selectedVarieties = selectedVarieties != null ? selectedVarieties : new ArrayList<>();
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getWeight() { return weight; }
    public void setWeight(String weight) { this.weight = weight; }

    public int getQty() { return qty; }
    public void setQty(int qty) { this.qty = qty; }

    public double getPrice() { return price; }
    public void setPrice(double price) { this.price = price; }

    public List<String> getSelectedVarieties() { return selectedVarieties; }
    public void setSelectedVarieties(List<String> selectedVarieties) {
        this.selectedVarieties = selectedVarieties != null ? selectedVarieties : new ArrayList<>();
    }
}
