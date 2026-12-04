package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "site_visits")
public class SiteVisit {

    @Id
    private String id;
    private String visitorId;
    private String sessionId;
    private String path;
    private String pageTitle;
    private String source; // "meta_ad", "direct", "organic_search", "referral"
    private String utmSource;
    private String utmMedium;
    private String utmCampaign;
    private String device; // "Mobile", "Desktop"
    private String referrer;
    private String date; // "YYYY-MM-DD"
    private long timestamp;
    private String timeIST;
    private String ip;
    private String city;
    private String state;

    public SiteVisit() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getVisitorId() { return visitorId; }
    public void setVisitorId(String visitorId) { this.visitorId = visitorId; }

    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }

    public String getPath() { return path; }
    public void setPath(String path) { this.path = path; }

    public String getPageTitle() { return pageTitle; }
    public void setPageTitle(String pageTitle) { this.pageTitle = pageTitle; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getUtmSource() { return utmSource; }
    public void setUtmSource(String utmSource) { this.utmSource = utmSource; }

    public String getUtmMedium() { return utmMedium; }
    public void setUtmMedium(String utmMedium) { this.utmMedium = utmMedium; }

    public String getUtmCampaign() { return utmCampaign; }
    public void setUtmCampaign(String utmCampaign) { this.utmCampaign = utmCampaign; }

    public String getDevice() { return device; }
    public void setDevice(String device) { this.device = device; }

    public String getReferrer() { return referrer; }
    public void setReferrer(String referrer) { this.referrer = referrer; }

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

    public long getTimestamp() { return timestamp; }
    public void setTimestamp(long timestamp) { this.timestamp = timestamp; }

    public String getTimeIST() { return timeIST; }
    public void setTimeIST(String timeIST) { this.timeIST = timeIST; }

    public String getIp() { return ip; }
    public void setIp(String ip) { this.ip = ip; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public String getState() { return state; }
    public void setState(String state) { this.state = state; }
}
