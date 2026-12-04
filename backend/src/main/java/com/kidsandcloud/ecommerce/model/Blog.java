package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "blogs")
public class Blog {
    @Id
    private String id;
    private String title;
    private String author;
    private String category;
    private String date;
    private String icon;
    private int views;
    private String status; // "Published", "Draft"
    private String summary;
    private String content;

    public Blog() {}

    public Blog(String id, String title, String author, String category, String date, String icon, int views, String status, String summary, String content) {
        this.id = id;
        this.title = title;
        this.author = author;
        this.category = category;
        this.date = date;
        this.icon = icon;
        this.views = views;
        this.status = status;
        this.summary = summary;
        this.content = content;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getAuthor() { return author; }
    public void setAuthor(String author) { this.author = author; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }

    public int getViews() { return views; }
    public void setViews(int views) { this.views = views; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
}
