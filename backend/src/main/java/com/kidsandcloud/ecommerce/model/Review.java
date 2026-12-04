package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "reviews")
public class Review {
    @Id
    private String id;
    private String productId;
    private String productName;
    private String userName;
    private String userEmail;
    private int rating;
    private String date;
    private String headline;
    private String title;
    private String comment;
    private String body;
    private String packSize;
    private boolean isVerifiedBuyer;
    private int helpfulCount;
    private String createdAt;
    private boolean hidden;
    private String imageUrl;

    public Review() {}

    public Review(String id, String productId, String productName, String userName, String userEmail, int rating, String date, String headline, String title, String comment, String body, String packSize, boolean isVerifiedBuyer, int helpfulCount, String createdAt, boolean hidden) {
        this.id = id;
        this.productId = productId;
        this.productName = productName;
        this.userName = userName;
        this.userEmail = userEmail;
        this.rating = rating;
        this.date = date;
        this.headline = headline;
        this.title = title;
        this.comment = comment;
        this.body = body;
        this.packSize = packSize;
        this.isVerifiedBuyer = isVerifiedBuyer;
        this.helpfulCount = helpfulCount;
        this.createdAt = createdAt;
        this.hidden = hidden;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getProductId() { return productId; }
    public void setProductId(String productId) { this.productId = productId; }

    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }

    public String getUserName() { return userName; }
    public void setUserName(String userName) { this.userName = userName; }

    public String getUserEmail() { return userEmail; }
    public void setUserEmail(String userEmail) { this.userEmail = userEmail; }

    public int getRating() { return rating; }
    public void setRating(int rating) { this.rating = rating; }

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

    public String getHeadline() { return headline != null ? headline : title; }
    public void setHeadline(String headline) {
        this.headline = headline;
        if (this.title == null) this.title = headline;
    }

    public String getTitle() { return title != null ? title : headline; }
    public void setTitle(String title) {
        this.title = title;
        if (this.headline == null) this.headline = title;
    }

    public String getComment() { return comment != null ? comment : body; }
    public void setComment(String comment) {
        this.comment = comment;
        if (this.body == null) this.body = comment;
    }

    public String getBody() { return body != null ? body : comment; }
    public void setBody(String body) {
        this.body = body;
        if (this.comment == null) this.comment = body;
    }

    public String getPackSize() { return packSize; }
    public void setPackSize(String packSize) { this.packSize = packSize; }

    public boolean isVerifiedBuyer() { return isVerifiedBuyer; }
    public void setVerifiedBuyer(boolean verifiedBuyer) { isVerifiedBuyer = verifiedBuyer; }

    public int getHelpfulCount() { return helpfulCount; }
    public void setHelpfulCount(int helpfulCount) { this.helpfulCount = helpfulCount; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public boolean isHidden() { return hidden; }
    public void setHidden(boolean hidden) { this.hidden = hidden; }

    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
}
