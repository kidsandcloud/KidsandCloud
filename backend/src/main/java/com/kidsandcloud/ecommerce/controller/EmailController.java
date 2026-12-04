package com.kidsandcloud.ecommerce.controller;

import com.kidsandcloud.ecommerce.service.ResendEmailService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/email")
@CrossOrigin(origins = "*")
public class EmailController {

    private final ResendEmailService resendEmailService;

    public EmailController(ResendEmailService resendEmailService) {
        this.resendEmailService = resendEmailService;
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getEmailStatus() {
        Map<String, Object> status = new HashMap<>();
        status.put("provider", resendEmailService.isResendConfigured() ? "Resend Email API" : (resendEmailService.isGmailConfigured() ? "Gmail SMTP" : "Not Configured"));
        status.put("configured", resendEmailService.isConfigured());
        status.put("senderEmail", resendEmailService.getFromEmail());
        status.put("senderName", resendEmailService.getFromName());
        status.put("triggers", "1. Order Confirmed, 2. Manage Shipment & Tracking Dispatched");
        return ResponseEntity.ok(status);
    }

    @PostMapping("/test")
    public ResponseEntity<Map<String, Object>> sendTestEmail(@RequestBody Map<String, String> body) {
        String toEmail = body.get("to");
        if (toEmail == null || !toEmail.contains("@")) {
            return ResponseEntity.badRequest().body(Map.of(
                "success", false,
                "message", "A valid recipient email address is required."
            ));
        }

        if (!resendEmailService.isConfigured()) {
            return ResponseEntity.badRequest().body(Map.of(
                "success", false,
                "message", "Email credentials are not configured or disabled."
            ));
        }

        boolean sent = resendEmailService.sendTestEmail(toEmail.trim());
        if (sent) {
            String prov = resendEmailService.isResendConfigured() ? "Resend API" : "Gmail SMTP";
            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Test email successfully dispatched to " + toEmail + " via " + prov + "! 🚀"
            ));
        } else {
            String err = resendEmailService.getLastError();
            boolean limitExceeded = err != null && (err.contains("Daily user sending limit exceeded") || err.contains("5.4.5"));
            String userMsg = limitExceeded
                ? "Gmail daily SMTP sending limit reached for today (100 emails/day). It resets automatically within 24 hours."
                : "Failed to dispatch email: " + (err != null ? err : "Please verify credentials.");
            return ResponseEntity.ok(Map.of(
                "success", false,
                "limitExceeded", limitExceeded,
                "message", userMsg
            ));
        }
    }
}
