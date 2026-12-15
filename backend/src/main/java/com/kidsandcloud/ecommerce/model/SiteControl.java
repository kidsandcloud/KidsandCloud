package com.kidsandcloud.ecommerce.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "site_control")
public class SiteControl {
    @Id
    private String id = "current";
    private boolean maintenanceMode = false;
    private boolean adminOnlyAccess = true; // When true, admin can still view and browse website during maintenance
    private String adminSecretKey = "ik_admin_access";
    private String maintenanceTitle = "We're Currently Improving Our Website";
    private String maintenanceMessage = "KidsandCloud is currently undergoing scheduled updates and maintenance. We will be back online shortly! For urgent orders or inquiries, please contact us directly.";
    private String contactPhone = "+91 6381901047";
    private String contactWhatsApp = "916381901047";
    private String contactEmail = "support@kidsandcloud.shop";
    private String estimatedDowntime = "Back shortly";
    private boolean codEnabled = true;
    private String festivalTheme = "christmas";
    private String updatedAt;
    private String updatedBy = "Admin";

    public SiteControl() {}

    public SiteControl(String id, boolean maintenanceMode, boolean adminOnlyAccess, String adminSecretKey,
                       String maintenanceTitle, String maintenanceMessage,
                       String contactPhone, String contactWhatsApp, String contactEmail,
                       String estimatedDowntime, String updatedAt, String updatedBy) {
        this.id = id != null ? id : "current";
        this.maintenanceMode = maintenanceMode;
        this.adminOnlyAccess = adminOnlyAccess;
        this.adminSecretKey = adminSecretKey != null ? adminSecretKey : "ik_admin_access";
        this.maintenanceTitle = maintenanceTitle;
        this.maintenanceMessage = maintenanceMessage;
        this.contactPhone = contactPhone;
        this.contactWhatsApp = contactWhatsApp;
        this.contactEmail = contactEmail;
        this.estimatedDowntime = estimatedDowntime;
        this.updatedAt = updatedAt;
        this.updatedBy = updatedBy;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getFestivalTheme() { return festivalTheme; }
    public void setFestivalTheme(String festivalTheme) { this.festivalTheme = festivalTheme; }

    public boolean isMaintenanceMode() { return maintenanceMode; }
    public void setMaintenanceMode(boolean maintenanceMode) { this.maintenanceMode = maintenanceMode; }

    public boolean isAdminOnlyAccess() { return adminOnlyAccess; }
    public void setAdminOnlyAccess(boolean adminOnlyAccess) { this.adminOnlyAccess = adminOnlyAccess; }

    public String getAdminSecretKey() { return adminSecretKey; }
    public void setAdminSecretKey(String adminSecretKey) { this.adminSecretKey = adminSecretKey; }

    public String getMaintenanceTitle() { return maintenanceTitle; }
    public void setMaintenanceTitle(String maintenanceTitle) { this.maintenanceTitle = maintenanceTitle; }

    public String getMaintenanceMessage() { return maintenanceMessage; }
    public void setMaintenanceMessage(String maintenanceMessage) { this.maintenanceMessage = maintenanceMessage; }

    public String getContactPhone() { return contactPhone; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }

    public String getContactWhatsApp() { return contactWhatsApp; }
    public void setContactWhatsApp(String contactWhatsApp) { this.contactWhatsApp = contactWhatsApp; }

    public String getContactEmail() { return contactEmail; }
    public void setContactEmail(String contactEmail) { this.contactEmail = contactEmail; }

    public String getEstimatedDowntime() { return estimatedDowntime; }
    public void setEstimatedDowntime(String estimatedDowntime) { this.estimatedDowntime = estimatedDowntime; }

    public boolean isCodEnabled() { return codEnabled; }
    public void setCodEnabled(boolean codEnabled) { this.codEnabled = codEnabled; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }

    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
}
