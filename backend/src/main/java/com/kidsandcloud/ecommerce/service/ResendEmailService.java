package com.kidsandcloud.ecommerce.service;

import com.kidsandcloud.ecommerce.model.AbandonedCheckout;
import com.kidsandcloud.ecommerce.model.Customer;
import com.kidsandcloud.ecommerce.model.Order;
import com.kidsandcloud.ecommerce.model.OrderItem;
import com.kidsandcloud.ecommerce.model.ShipmentTracking;
import com.resend.Resend;
import com.resend.core.exception.ResendException;
import com.resend.services.emails.model.CreateEmailOptions;
import com.resend.services.emails.model.CreateEmailResponse;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class ResendEmailService {

    private static final Logger log = LoggerFactory.getLogger(ResendEmailService.class);

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Autowired(required = false)
    private com.kidsandcloud.ecommerce.service.AbandonedCheckoutService abandonedCheckoutService;

    @Value("${spring.mail.username:care@kidsandcloud.shop}")
    private String gmailUsername;

    @Value("${spring.mail.password:}")
    private String gmailPassword;

    @Value("${resend.api.key:your_resend_api_key_here}")
    private String apiKey;

    @Value("${resend.from.email:onboarding@resend.dev}")
    private String fromEmail;

    @Value("${resend.from.name:KidsandCloud}")
    private String fromName;

    @Value("${resend.admin.email:jawakar172@gmail.com}")
    private String adminEmail;

    @Value("${resend.enabled:true}")
    private boolean enabled;

    private volatile String lastError = null;

    public String getLastError() {
        return lastError;
    }

    public boolean isResendConfigured() {
        return enabled && apiKey != null && !apiKey.trim().isEmpty() && !apiKey.contains("your_resend_api_key") && !apiKey.contains("your_api_key");
    }

    public boolean isGmailConfigured() {
        String pwd = (gmailPassword != null) ? gmailPassword.trim() : "";
        return !pwd.isEmpty() && !pwd.contains("your_gmail_app_password");
    }

    public boolean isConfigured() {
        return isResendConfigured() || isGmailConfigured();
    }

    public String getFromEmail() {
        return isResendConfigured() ? fromEmail : (isGmailConfigured() ? gmailUsername : fromEmail);
    }

    public String getFromName() {
        return fromName;
    }

    /**
     * Send Order Placed / Confirmation Receipt
     */
    public boolean sendOrderConfirmation(Order order) {
        if (!isConfigured() || order == null) {
            log.warn("[EmailService] Service disabled or order null. Skipping confirmation email.");
            return false;
        }

        Customer cust = order.getCustomer();

        // If order details are sparse (e.g. from raw webhook), auto-enrich from abandoned checkout session before sending
        if (abandonedCheckoutService != null && cust != null && cust.getPhone() != null && !cust.getPhone().trim().isEmpty()) {
            boolean needsEnrich = (order.getItems() == null || order.getItems().isEmpty() || 
                                   cust.getName() == null || "Valued Customer".equalsIgnoreCase(cust.getName().trim()) ||
                                   cust.getAddress() == null || cust.getAddress().trim().isEmpty() ||
                                   "null".equalsIgnoreCase(cust.getAddress().trim()));
            if (needsEnrich) {
                try {
                    Optional<AbandonedCheckout> abnOpt = abandonedCheckoutService.findLatestByPhone(cust.getPhone());
                    if (abnOpt.isPresent()) {
                        AbandonedCheckout abn = abnOpt.get();
                        if (abn.getCustomer() != null) {
                            Customer ac = abn.getCustomer();
                            if (ac.getName() != null && !ac.getName().trim().isEmpty() && !"Valued Customer".equalsIgnoreCase(ac.getName().trim())) {
                                cust.setName(ac.getName().trim());
                            }
                            if (ac.getAddress() != null && !ac.getAddress().trim().isEmpty()) {
                                cust.setAddress(ac.getAddress().trim());
                            }
                            if (ac.getCity() != null && !ac.getCity().trim().isEmpty()) {
                                cust.setCity(ac.getCity().trim());
                            }
                            if (ac.getState() != null && !ac.getState().trim().isEmpty()) {
                                cust.setState(ac.getState().trim());
                            }
                            if (ac.getPincode() != null && !ac.getPincode().trim().isEmpty()) {
                                cust.setPincode(ac.getPincode().trim());
                            }
                            if (ac.getEmail() != null && !ac.getEmail().trim().isEmpty() && (cust.getEmail() == null || cust.getEmail().trim().isEmpty())) {
                                cust.setEmail(ac.getEmail().trim());
                            }
                        }
                        if ((order.getItems() == null || order.getItems().isEmpty()) && abn.getItems() != null && !abn.getItems().isEmpty()) {
                            order.setItems(abn.getItems());
                        }
                        if (order.getSubtotal() <= 0 && abn.getSubtotal() > 0) {
                            order.setSubtotal(abn.getSubtotal());
                        }
                        if (order.getDeliveryFee() <= 0 && abn.getDeliveryFee() > 0) {
                            order.setDeliveryFee(abn.getDeliveryFee());
                        }
                        if (order.getDiscount() <= 0 && abn.getDiscount() > 0) {
                            order.setDiscount(abn.getDiscount());
                        }
                        if (order.getAppliedCoupon() == null && abn.getAppliedCoupon() != null) {
                            order.setAppliedCoupon(abn.getAppliedCoupon());
                        }
                        if (order.getShippingState() == null && abn.getShippingState() != null) {
                            order.setShippingState(abn.getShippingState());
                        }
                        log.info("[EmailService] Auto-enriched sparse order #{} from checkout session for {}", order.getId(), cust.getPhone());
                    }
                } catch (Exception ex) {
                    log.warn("[EmailService] Could not auto-enrich sparse order: {}", ex.getMessage());
                }
            }
        }

        String customerEmail = (cust != null && cust.getEmail() != null) ? cust.getEmail().trim() : null;
        String customerName = (cust != null && cust.getName() != null && !cust.getName().trim().isEmpty() && !"Valued Customer".equalsIgnoreCase(cust.getName().trim())) 
                ? cust.getName().trim() 
                : "Valued Customer";

        String subject = "Order Confirmed: " + order.getId() + " - KidsandCloud";
        String html = buildOrderConfirmationHtml(order);

        boolean customerSent = false;
        boolean isPlaceholderEmail = customerEmail != null && customerEmail.toLowerCase().endsWith("@razorpay.com");
        if (customerEmail != null && !customerEmail.isBlank() && customerEmail.contains("@") && !isPlaceholderEmail) {
            log.info("[EmailService] Sending customer order receipt to: '{}'", customerEmail);
            customerSent = sendWithFallback(customerEmail, customerName, subject, html);
        } else {
            log.info("[EmailService] Order {} has no personal customer email (email='{}'). Skipping customer email.", order.getId(), customerEmail);
        }

        // Notify Store Business Email exclusively of new orders
        boolean merchantSent = false;
        String targetAdmin = (adminEmail != null && !adminEmail.isBlank()) ? adminEmail.trim() : "jawakar172@gmail.com";
        if (!targetAdmin.equalsIgnoreCase(customerEmail)) {
            String adminSubject = "New Order Received: #" + order.getId() + " (" + order.getPaymentMethod() + " - Rs." + order.getTotalAmount() + ")";
            log.info("[EmailService] Dispatching merchant new order notification to business email: '{}'", targetAdmin);
            merchantSent = sendWithFallback(targetAdmin, "KidsandCloud Admin", adminSubject, html);
        }

        return customerSent || merchantSent;
    }

    /**
     * Send Shipment & Tracking Dispatch Notification
     */
    public boolean sendShipmentNotification(Order order, ShipmentTracking tracking) {
        if (!isConfigured() || order == null || tracking == null) {
            log.warn("[EmailService] Service disabled or missing details. Skipping tracking email.");
            return false;
        }

        Customer cust = order.getCustomer();
        String customerEmail = (cust != null && cust.getEmail() != null) ? cust.getEmail().trim() : null;
        String customerName = (cust != null && cust.getName() != null) ? cust.getName().trim() : "Valued Customer";

        String subject = "Your Order is on the Way! " + order.getId() + " - Courier: " 
                + (tracking.getCarrier() != null ? tracking.getCarrier() : "Dispatched");
        String html = buildShipmentHtml(order, tracking);

        return sendWithFallback(customerEmail, customerName, subject, html);
    }

    /**
     * Send test email to verify credentials
     */
    public boolean sendTestEmail(String toEmail) {
        if (!isConfigured()) return false;
        String subject = "Email Test - KidsandCloud Connected!";
        String senderUsed = isResendConfigured() ? fromEmail : gmailUsername;
        String providerUsed = isResendConfigured() ? "Resend API SDK" : "Gmail SMTP (App Password)";

        String html = "<div style='font-family:sans-serif;padding:24px;background:#f8fafc;'>"
                + "<div style='max-width:560px;margin:auto;background:#fff;padding:28px;border-radius:12px;border:1px solid #e2e8f0;'>"
                + "<h2 style='color:#15803d;margin-top:0;'>&#9989; Email Integration Active!</h2>"
                + "<p style='color:#475569;font-size:14px;line-height:1.6;'>This test email confirms your email service is connected and delivering to customers.</p>"
                + "<div style='background:#f1f5f9;padding:12px 16px;border-radius:8px;font-size:13px;color:#334155;'>"
                + "<strong>Provider:</strong> " + providerUsed + "<br>"
                + "<strong>Sender:</strong> " + fromName + " &lt;" + senderUsed + "&gt;<br>"
                + "<strong>Recipient:</strong> " + toEmail + "<br>"
                + "<strong>Trigger:</strong> Order Confirmation &amp; Manage Shipment Notifications"
                + "</div>"
                + "</div></div>";

        if (isResendConfigured()) {
            boolean sent = sendViaResend(toEmail, subject, html);
            if (sent) return true;
            log.warn("[EmailService] Resend test send failed. Trying Gmail fallback...");
        }

        if (isGmailConfigured()) {
            return sendViaGmail(toEmail, subject, html);
        }

        return sendViaResend(toEmail, subject, html);
    }

    /**
     * Sends email strictly to the customer's email address provided during checkout.
     * Prioritizes Resend for high-deliverability domain authentication without bulk blocking.
     */
    private boolean sendWithFallback(String customerEmail, String customerName, String subject, String html) {
        if (customerEmail == null || customerEmail.trim().isEmpty()) {
            log.warn("[EmailService] No customer email provided for order notification. Skipping dispatch.");
            return false;
        }

        String targetEmail = customerEmail.trim();
        log.info("[EmailService] Sending order email strictly to customer: '{}'", targetEmail);

        // 1. Primary: If Resend is configured, deliver directly via Resend (never blocked by Google)
        if (isResendConfigured()) {
            boolean sent = sendViaResend(targetEmail, subject, html);
            if (sent) return true;
            log.warn("[EmailService] Resend delivery failed for '{}'. Trying Gmail fallback...", targetEmail);
        }

        // 2. Secondary: Fallback to Gmail SMTP if configured
        if (isGmailConfigured()) {
            boolean sent = sendViaGmail(targetEmail, subject, html);
            if (sent) return true;
            log.warn("[EmailService] Gmail SMTP delivery failed for '{}'.", targetEmail);
        }

        return false;
    }

    private JavaMailSender createSslMailSender() {
        org.springframework.mail.javamail.JavaMailSenderImpl impl = new org.springframework.mail.javamail.JavaMailSenderImpl();
        impl.setHost("smtp.gmail.com");
        impl.setPort(465);
        impl.setUsername(gmailUsername != null ? gmailUsername.trim() : "care@kidsandcloud.shop");
        String pwd = (gmailPassword != null) ? gmailPassword.trim() : "";
        impl.setPassword(pwd);
        impl.setDefaultEncoding("UTF-8");

        java.util.Properties props = impl.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.ssl.enable", "true");
        props.put("mail.smtp.ssl.trust", "*");
        props.put("mail.smtp.connectiontimeout", "7000");
        props.put("mail.smtp.timeout", "7000");
        props.put("mail.smtp.writetimeout", "7000");
        return impl;
    }

    private boolean dispatchMime(JavaMailSender sender, String toEmail, String subject, String htmlContent) throws Exception {
        MimeMessage mimeMessage = sender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");

        String senderName = (fromName != null && !fromName.trim().isEmpty()) ? fromName.trim() : "KidsandCloud";
        String senderEmail = (gmailUsername != null && !gmailUsername.trim().isEmpty()) ? gmailUsername.trim() : "care@kidsandcloud.shop";
        helper.setFrom(new InternetAddress(senderEmail, senderName));
        helper.setTo(toEmail.trim());
        helper.setReplyTo(new InternetAddress(senderEmail, senderName));
        helper.setSubject(subject);

        String plainText = htmlContent.replaceAll("(?i)<br\\s*/?>", "\n")
                .replaceAll("(?i)</tr>", "\n")
                .replaceAll("(?i)</td>", "  ")
                .replaceAll("<[^>]*>", "")
                .replaceAll("&bull;", "•")
                .replaceAll("&amp;", "&")
                .replaceAll("&nbsp;", " ")
                .replaceAll("&#9989;", "[Confirmed]")
                .replaceAll("&#128100;", "[Customer]")
                .replaceAll("&#128722;", "[Items]")
                .replaceAll("[ \t]+", " ")
                .replaceAll("\n{3,}", "\n\n")
                .trim();

        helper.setText(plainText, htmlContent);
        sender.send(mimeMessage);
        return true;
    }

    private boolean sendViaGmail(String toEmail, String subject, String htmlContent) {
        // 1. Primary: Port 587 STARTTLS
        if (mailSender != null) {
            try {
                if (dispatchMime(mailSender, toEmail, subject, htmlContent)) {
                    log.info("[Gmail SMTP 587] Email successfully delivered to '{}' via Gmail ({})", toEmail, gmailUsername);
                    lastError = null;
                    return true;
                }
            } catch (Exception e) {
                log.warn("[Gmail SMTP 587] Port 587 failed for '{}': {}. Falling back to Port 465 SSL...", toEmail, e.getMessage());
                lastError = "Port 587: " + e.getMessage();
            }
        }

        // 2. High-Reliability Fallback: Port 465 SMTPS (Direct TLS SSL socket)
        try {
            JavaMailSender sslSender = createSslMailSender();
            if (dispatchMime(sslSender, toEmail, subject, htmlContent)) {
                log.info("[Gmail SMTP 465 SSL] Email successfully delivered to '{}' via Gmail ({})", toEmail, gmailUsername);
                lastError = null;
                return true;
            }
        } catch (Exception e) {
            log.error("[Gmail SMTP 465 SSL] Port 465 failed for '{}': {}", toEmail, e.getMessage());
            lastError = "Port 465: " + e.getMessage();
        }

        return false;
    }

    private boolean sendViaResend(String toEmail, String subject, String htmlContent) {
        try {
            Resend resend = new Resend(apiKey.trim());

            String formattedSender = (fromName != null && !fromName.trim().isEmpty())
                    ? fromName.trim() + " <" + fromEmail.trim() + ">"
                    : fromEmail.trim();

            CreateEmailOptions params = CreateEmailOptions.builder()
                    .from(formattedSender)
                    .to(toEmail.trim())
                    .subject(subject)
                    .html(htmlContent)
                    .build();

            CreateEmailResponse response = resend.emails().send(params);
            if (response != null && response.getId() != null) {
                log.info("[Resend] Email sent successfully to '{}' | ID: {}", toEmail, response.getId());
                return true;
            } else {
                log.warn("[Resend] Resend response returned no ID for '{}'", toEmail);
                return false;
            }
        } catch (ResendException e) {
            log.error("[Resend] Resend API Exception for '{}': {}", toEmail, e.getMessage());
            return false;
        } catch (Exception e) {
            log.error("[Resend] Unexpected error sending email to '{}': {}", toEmail, e.getMessage());
            return false;
        }
    }

    private String buildOrderConfirmationHtml(Order order) {
        Customer cust = order.getCustomer();
        String custName = "Valued Customer";
        if (cust != null && cust.getName() != null && !cust.getName().trim().isEmpty() && !"Valued Customer".equalsIgnoreCase(cust.getName().trim())) {
            custName = cust.getName().trim();
        }
        String custPhone = (cust != null && cust.getPhone() != null && !cust.getPhone().trim().isEmpty()) ? cust.getPhone().trim() : "-";
        String custEmail = (cust != null && cust.getEmail() != null && !cust.getEmail().trim().isEmpty()) ? cust.getEmail().trim() : "None provided (Send Invoice via WhatsApp)";

        // Clean null-safe customer address
        String custAddress = "Address not provided";
        if (cust != null) {
            List<String> addrParts = new ArrayList<>();
            if (cust.getAddress() != null && !cust.getAddress().trim().isEmpty() && !"null".equalsIgnoreCase(cust.getAddress().trim())) {
                addrParts.add(cust.getAddress().trim());
            }
            if (cust.getCity() != null && !cust.getCity().trim().isEmpty() && !"null".equalsIgnoreCase(cust.getCity().trim())) {
                addrParts.add(cust.getCity().trim());
            }
            String stateZip = "";
            if (cust.getState() != null && !cust.getState().trim().isEmpty() && !"null".equalsIgnoreCase(cust.getState().trim())) {
                stateZip += cust.getState().trim();
            }
            if (cust.getPincode() != null && !cust.getPincode().trim().isEmpty() && !"null".equalsIgnoreCase(cust.getPincode().trim())) {
                stateZip += (stateZip.isEmpty() ? "" : " - ") + cust.getPincode().trim();
            }
            if (!stateZip.isEmpty()) {
                addrParts.add(stateZip);
            }
            if (!addrParts.isEmpty()) {
                custAddress = String.join(", ", addrParts);
            }
        }

        boolean isCod = "COD".equalsIgnoreCase(order.getPaymentMethod());
        double subtotal = order.getSubtotal();
        double deliveryFee = order.getDeliveryFee();
        double discount = order.getDiscount();

        List<OrderItem> items = order.getItems();
        // If subtotal is <= 0 but items exist, compute subtotal from items
        if (subtotal <= 0 && items != null && !items.isEmpty()) {
            for (OrderItem it : items) {
                subtotal += it.getPrice() * it.getQty();
            }
        }

        double subtotalAfterDiscount = Math.max(0, subtotal - discount);
        double totalAmount = order.getTotalAmount();
        if (totalAmount <= 0) {
            totalAmount = subtotalAfterDiscount + deliveryFee;
        }

        String shippingState = order.getShippingState();
        if (shippingState == null || shippingState.trim().isEmpty() || "null".equalsIgnoreCase(shippingState)) {
            shippingState = (cust != null && cust.getState() != null && !cust.getState().trim().isEmpty() && !"null".equalsIgnoreCase(cust.getState().trim()))
                    ? cust.getState().trim()
                    : "Tamil Nadu";
        }

        double amountPaid = order.getAmountPaid();
        if (isCod) {
            if (amountPaid <= 0) amountPaid = 100.0;
        } else {
            if (amountPaid <= 0 && "Paid".equalsIgnoreCase(order.getPaymentStatus())) {
                amountPaid = totalAmount;
            }
        }

        double balanceDue = order.getBalanceDue();
        if (isCod) {
            if (balanceDue <= 0) {
                balanceDue = Math.max(0, totalAmount - amountPaid);
            }
        } else {
            balanceDue = Math.max(0, totalAmount - amountPaid);
        }

        double courierCollect = order.getCourierCollectionAmount() > 0 ? order.getCourierCollectionAmount() : balanceDue;
        String istTime = order.getOrderTimeIST() != null && !order.getOrderTimeIST().trim().isEmpty() 
                ? order.getOrderTimeIST() 
                : (order.getDate() != null ? order.getDate() : "Today");

        StringBuilder itemsRows = new StringBuilder();
        if (items != null && !items.isEmpty()) {
            for (OrderItem it : items) {
                double lineTotal = it.getPrice() * it.getQty();
                itemsRows.append("<tr>")
                        .append("<td style='padding:10px 8px;border-bottom:1px solid #f1f5f9;color:#0f172a;font-weight:700;font-size:13px;line-height:1.4;'>")
                        .append(it.getName()).append(it.getWeight() != null && !it.getWeight().trim().isEmpty() ? "<br><span style='color:#64748b;font-size:12px;font-weight:normal;'>(" + it.getWeight() + ")</span>" : "");

                if (it.getSelectedVarieties() != null && !it.getSelectedVarieties().isEmpty()) {
                    itemsRows.append("<div style='margin-top:6px;padding:4px 8px;background:#ecfdf5;border:1px solid #bbf7d0;border-radius:6px;color:#15803d;font-size:11.5px;font-weight:600;line-height:1.4;'>🌿 <strong>Selected Varieties:</strong> ")
                             .append(String.join(" • ", it.getSelectedVarieties()))
                             .append("</div>");
                }

                itemsRows.append("</td>")
                        .append("<td style='padding:10px 4px;border-bottom:1px solid #f1f5f9;text-align:center;color:#334155;font-size:13px;font-weight:600;'>").append(it.getQty()).append("</td>")
                        .append("<td style='padding:10px 6px;border-bottom:1px solid #f1f5f9;text-align:right;color:#334155;font-size:13px;'>₹").append(String.format("%.2f", it.getPrice())).append("</td>")
                        .append("<td style='padding:10px 8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;color:#0f172a;font-size:13.5px;'>₹").append(String.format("%.2f", lineTotal)).append("</td>")
                        .append("</tr>");
            }
        } else {
            itemsRows.append("<tr><td colspan='4' style='padding:12px;text-align:center;color:#64748b;font-style:italic;'>Specialty Delicacies Pack</td></tr>");
        }

        // Pricing Summary Breakdown - Strictly: Subtotal -> Discount -> Subtotal after discount -> Shipping -> Grand Total
        String couponCode = order.getAppliedCoupon();
        String couponLabel = (couponCode != null && !couponCode.trim().isEmpty())
                ? "Coupon Discount (" + couponCode.trim() + "):"
                : "Coupon Discount:";

        String shippingLabel = "Shipping Charge (" + shippingState + "):";
        String shippingValueStr = deliveryFee > 0 ? "+₹" + String.format("%.2f", deliveryFee) : "₹0.00";

        StringBuilder pricingSummaryHtml = new StringBuilder();
        // 1. Product Subtotal
        pricingSummaryHtml.append("<tr>")
                .append("<td style='padding:6px 0;color:#475569;'>Product Subtotal:</td>")
                .append("<td style='padding:6px 0;text-align:right;font-weight:700;color:#0f172a;white-space:nowrap;'>₹")
                .append(String.format("%.2f", subtotal))
                .append("</td></tr>");

        // 2. Coupon Discount & 3. Subtotal after Discount (if discount used)
        if (discount > 0) {
            pricingSummaryHtml.append("<tr>")
                    .append("<td style='padding:6px 0;color:#15803d;'>").append(couponLabel).append("</td>")
                    .append("<td style='padding:6px 0;text-align:right;font-weight:700;color:#15803d;white-space:nowrap;'>-₹")
                    .append(String.format("%.2f", discount))
                    .append("</td></tr>");

            pricingSummaryHtml.append("<tr style='border-top:1px dashed #e2e8f0;'>")
                    .append("<td style='padding:6px 0;color:#334155;font-weight:600;'>Subtotal after Discount:</td>")
                    .append("<td style='padding:6px 0;text-align:right;font-weight:700;color:#334155;white-space:nowrap;'>₹")
                    .append(String.format("%.2f", subtotalAfterDiscount))
                    .append("</td></tr>");
        }

        // 4. Shipping Charge (exact charge, never \"FREE\" unless truly ₹0)
        pricingSummaryHtml.append("<tr>")
                .append("<td style='padding:6px 0;color:#475569;'>").append(shippingLabel).append("</td>")
                .append("<td style='padding:6px 0;text-align:right;font-weight:700;color:#0f172a;white-space:nowrap;'>")
                .append(shippingValueStr)
                .append("</td></tr>");

        // 5. Grand Total & Payment Breakdowns
        String courierAlertBoxHtml;
        if (isCod) {
            pricingSummaryHtml.append("<tr style='border-top:2px solid #cbd5e1;'>")
                    .append("<td style='padding:12px 0 6px;font-size:15px;font-weight:800;color:#0f172a;'>Grand Total:</td>")
                    .append("<td style='padding:12px 0 6px;text-align:right;font-size:18px;font-weight:800;color:#0f172a;white-space:nowrap;'>₹")
                    .append(String.format("%.2f", totalAmount))
                    .append("</td></tr>")
                    .append("<tr>")
                    .append("<td style='padding:6px 0;font-size:13px;color:#15803d;font-weight:600;'>&#9989; Advance Paid Online (Razorpay):</td>")
                    .append("<td style='padding:6px 0;text-align:right;font-size:14px;color:#15803d;font-weight:700;white-space:nowrap;'>-₹")
                    .append(String.format("%.2f", amountPaid))
                    .append("</td></tr>")
                    .append("<tr style='background:#fffbeb;border:2px dashed #f59e0b;'>")
                    .append("<td style='padding:10px 8px;font-size:14px;font-weight:800;color:#92400e;'>&#128181; Remaining Cash to Pay Courier Boy:</td>")
                    .append("<td style='padding:10px 8px;text-align:right;font-size:18px;font-weight:800;color:#b45309;white-space:nowrap;'>₹")
                    .append(String.format("%.2f", courierCollect))
                    .append("</td></tr>");

            courierAlertBoxHtml = ""
                    + "<div style='margin-top:16px;background:#fffbeb;border:2px solid #fde68a;border-radius:10px;padding:14px 16px;'>"
                    + "<div style='font-size:13.5px;font-weight:800;color:#92400e;margin-bottom:6px;'>"
                    + "&#128666; CASH ON DELIVERY - COURIER BOY COLLECTION"
                    + "</div>"
                    + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation'>"
                    + "<tr>"
                    + "<td style='font-size:12.5px;color:#78350f;line-height:1.5;'>"
                    + "&bull; <strong>Total Order Amount:</strong> ₹" + String.format("%.2f", totalAmount) + "<br>"
                    + "&bull; <strong>Advance Paid Online:</strong> ₹" + String.format("%.2f", amountPaid) + " (Confirmed &#9989;)<br>"
                    + "&bull; <strong style='color:#b45309;font-size:13.5px;'>Remaining Cash for Courier Boy: ₹" + String.format("%.2f", courierCollect) + "</strong><br>"
                    + "<span style='display:inline-block;margin-top:6px;font-size:12px;color:#92400e;'>"
                    + "&#128161; <em>Please keep the exact cash amount of <strong>₹" + String.format("%.2f", courierCollect) + "</strong> ready to give to the courier delivery boy when your order arrives.</em>"
                    + "</span>"
                    + "</td>"
                    + "</tr>"
                    + "</table>"
                    + "</div>";
        } else {
            pricingSummaryHtml.append("<tr style='border-top:2px solid #cbd5e1;'>")
                    .append("<td style='padding:12px 0 6px;font-size:15px;font-weight:800;color:#0f172a;'>Grand Total:</td>")
                    .append("<td style='padding:12px 0 6px;text-align:right;font-size:18px;font-weight:800;color:#15803d;white-space:nowrap;'>₹")
                    .append(String.format("%.2f", totalAmount))
                    .append("</td></tr>")
                    .append("<tr>")
                    .append("<td style='padding:6px 0;font-size:13px;color:#15803d;font-weight:600;'>&#9989; Paid in Full Online (Razorpay):</td>")
                    .append("<td style='padding:6px 0;text-align:right;font-size:14px;color:#15803d;font-weight:700;white-space:nowrap;'>₹")
                    .append(String.format("%.2f", amountPaid))
                    .append("</td></tr>")
                    .append("<tr>")
                    .append("<td style='padding:6px 0;font-size:13px;color:#64748b;font-weight:600;'>Balance Due at Delivery:</td>")
                    .append("<td style='padding:6px 0;text-align:right;font-size:13px;color:#15803d;font-weight:700;white-space:nowrap;'>₹0.00 (Nil)</td>")
                    .append("</tr>");

            courierAlertBoxHtml = ""
                    + "<div style='margin-top:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 16px;'>"
                    + "<div style='font-size:13.5px;font-weight:700;color:#166534;'>&#9989; Fully Paid Online via Razorpay</div>"
                    + "<div style='font-size:12.5px;color:#15803d;margin-top:4px;line-height:1.4;'>"
                    + "No payment is required upon delivery. Our delivery partner will deliver your package directly to your doorstep."
                    + "</div>"
                    + "</div>";
        }

        return "<!DOCTYPE html>"
                + "<html lang='en'>"
                + "<head>"
                + "<meta charset='UTF-8'>"
                + "<meta name='viewport' content='width=device-width, initial-scale=1.0'>"
                + "<meta http-equiv='X-UA-Compatible' content='IE=edge'>"
                + "<title>Order Confirmation - KidsandCloud</title>"
                + "</head>"
                + "<body style='margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;'>"
                // Master Outer Table (100% width for fluid mobile Gmail rendering)
                + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation' style='background-color:#f1f5f9;width:100%;margin:0;padding:16px 8px;'>"
                + "<tr>"
                + "<td align='center' style='padding:0;'>"
                // Center Container Card (max-width 580px)
                + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation' style='max-width:580px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);text-align:left;'>"
                
                // Header Banner
                + "<tr>"
                + "<td style='background:linear-gradient(135deg, #15803d 0%, #166534 100%);background-color:#15803d;padding:24px 20px;text-align:center;color:#ffffff;'>"
                + "<h1 style='margin:0;font-size:22px;font-weight:800;letter-spacing:0.5px;color:#ffffff;'>KidsandCloud</h1>"
                + "<p style='margin:5px 0 0;font-size:13px;color:#bbf7d0;'>Pure Organic Cotton &bull; Baby &amp; Mother Clothing</p>"
                + "</td>"
                + "</tr>"

                // Main Body Padding
                + "<tr>"
                + "<td style='padding:20px 16px;'>"

                // Status Pill / Badge
                + "<div style='background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:12px 14px;margin-bottom:18px;'>"
                + "<div style='font-size:15px;font-weight:700;color:#166534;'>&#9989; Order Placed &amp; Confirmed!</div>"
                + "<p style='margin:4px 0 0;font-size:13px;color:#15803d;line-height:1.4;'>Thank you, <strong>" + custName + "</strong>! We have received your order and our team is packing it with care.</p>"
                + "</div>"

                // Order Meta Table (2 columns, fluid)
                + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation' style='font-size:13px;margin-bottom:18px;color:#475569;border-collapse:collapse;'>"
                + "<tr>"
                + "<td width='52%' valign='top' style='padding:4px 0;line-height:1.4;'>"
                + "<strong>Order ID:</strong> <span style='color:#0f172a;font-weight:700;'>" + order.getId() + "</span><br>"
                + "<strong>Order Date:</strong> " + istTime + ""
                + "</td>"
                + "<td width='48%' valign='top' align='right' style='padding:4px 0;line-height:1.4;text-align:right;'>"
                + "<strong>Payment:</strong> " + (order.getPaymentMethod() != null ? order.getPaymentMethod() : "COD") + "<br>"
                + "<strong>Status:</strong> <span style='color:" + (isCod ? "#c2410c" : "#15803d") + ";font-weight:700;'>" + (order.getPaymentStatus() != null ? order.getPaymentStatus() : "Partially Paid") + "</span>"
                + "</td>"
                + "</tr>"
                + "</table>"

                // Customer & Shipping Details Box
                + "<table width='100%' border='0' cellpadding='12' cellspacing='0' role='presentation' style='background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:18px;'>"
                + "<tr>"
                + "<td style='font-size:12.5px;color:#334155;line-height:1.5;'>"
                + "<div style='font-weight:700;color:#0f172a;margin-bottom:6px;text-transform:uppercase;font-size:11px;letter-spacing:0.5px;'>&#128100; Customer &amp; Shipping Address</div>"
                + "<strong>Name:</strong> " + custName + "<br>"
                + "<strong>Phone:</strong> " + custPhone + " &bull; <strong>Email:</strong> " + custEmail + "<br>"
                + "<strong>Delivery Address:</strong> " + custAddress + ""
                + "</td>"
                + "</tr>"
                + "</table>"

                // Ordered Items Table
                + "<div style='font-weight:700;color:#0f172a;margin-bottom:8px;font-size:13.5px;'>&#128722; Ordered Items</div>"
                + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation' style='border-collapse:collapse;font-size:12.5px;margin-bottom:18px;width:100%;'>"
                + "<thead>"
                + "<tr style='background-color:#f1f5f9;color:#475569;'>"
                + "<th width='46%' align='left' style='padding:8px 6px;border-bottom:1.5px solid #cbd5e1;font-size:11.5px;text-transform:uppercase;'>Item</th>"
                + "<th width='12%' align='center' style='padding:8px 4px;border-bottom:1.5px solid #cbd5e1;font-size:11.5px;text-transform:uppercase;'>Qty</th>"
                + "<th width='21%' align='right' style='padding:8px 4px;border-bottom:1.5px solid #cbd5e1;font-size:11.5px;text-transform:uppercase;'>Price</th>"
                + "<th width='21%' align='right' style='padding:8px 6px;border-bottom:1.5px solid #cbd5e1;font-size:11.5px;text-transform:uppercase;'>Total</th>"
                + "</tr>"
                + "</thead>"
                + "<tbody>" + itemsRows + "</tbody>"
                + "</table>"

                // Pricing Summary
                + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation' style='font-size:13px;color:#475569;border-collapse:collapse;'>"
                + pricingSummaryHtml.toString()
                + "</table>"

                // Courier Alert Box (Highlighted for COD)
                + courierAlertBoxHtml

                // Footer
                + "<div style='text-align:center;font-size:11.5px;color:#94a3b8;border-top:1px solid #f1f5f9;margin-top:22px;padding-top:16px;line-height:1.5;'>"
                + "<strong>KidsandCloud</strong> &bull; Baby &amp; Mother Clothing<br>"
                + "Have questions or need support? Contact us at <a href='mailto:care@kidsandcloud.shop' style='color:#15803d;text-decoration:none;'>care@kidsandcloud.shop</a>"
                + "</div>"

                + "</td>"
                + "</tr>"
                + "</table>"
                + "</td>"
                + "</tr>"
                + "</table>"
                + "</body>"
                + "</html>";
    }

    private String buildShipmentHtml(Order order, ShipmentTracking tracking) {
        Customer cust = order.getCustomer();
        String custName = (cust != null && cust.getName() != null && !cust.getName().trim().isEmpty()) ? cust.getName().trim() : "Valued Customer";
        String carrier = tracking.getCarrier() != null ? tracking.getCarrier() : "Standard Courier";
        String trackingNum = tracking.getTrackingNumber() != null ? tracking.getTrackingNumber() : "N/A";
        String trackingUrl = tracking.getTrackingUrl();
        String estDelivery = tracking.getEstimatedDelivery() != null ? tracking.getEstimatedDelivery() : "Within 3-5 business days";

        boolean isCod = "COD".equalsIgnoreCase(order.getPaymentMethod());
        double totalAmount = order.getTotalAmount();
        double amountPaid = order.getAmountPaid();
        if (isCod && amountPaid <= 0) amountPaid = 100.0;
        double balanceDue = order.getBalanceDue();
        if (isCod && balanceDue <= 0) balanceDue = Math.max(0, totalAmount - amountPaid);
        double courierCollect = order.getCourierCollectionAmount() > 0 ? order.getCourierCollectionAmount() : balanceDue;

        String trackButton = "";
        if (trackingUrl != null && !trackingUrl.trim().isEmpty()) {
            trackButton = "<div style='text-align:center;margin:18px 0 6px;'>"
                    + "<a href='" + trackingUrl.trim() + "' target='_blank' style='background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:700;font-size:13.5px;padding:12px 24px;border-radius:8px;display:inline-block;box-shadow:0 2px 4px rgba(29,78,216,0.3);'>"
                    + "&#128666; Click to Track Package Live &rarr;"
                    + "</a>"
                    + "</div>";
        }

        String codNotice = "";
        if (isCod && courierCollect > 0) {
            codNotice = ""
                    + "<div style='margin-top:14px;background:#fffbeb;border:2px dashed #f59e0b;border-radius:8px;padding:12px 14px;'>"
                    + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation'>"
                    + "<tr>"
                    + "<td style='font-size:13px;font-weight:800;color:#92400e;'>"
                    + "&#128181; Cash on Delivery Reminder:"
                    + "</td>"
                    + "<td style='font-size:16px;font-weight:800;color:#b45309;text-align:right;white-space:nowrap;'>"
                    + "₹" + String.format("%.2f", courierCollect)
                    + "</td>"
                    + "</tr>"
                    + "<tr>"
                    + "<td colspan='2' style='font-size:12px;color:#78350f;padding-top:4px;line-height:1.4;'>"
                    + "Please keep <strong>₹" + String.format("%.2f", courierCollect) + " in cash</strong> ready to hand over to the courier delivery boy upon receiving the package."
                    + "</td>"
                    + "</tr>"
                    + "</table>"
                    + "</div>";
        }

        return "<!DOCTYPE html>"
                + "<html lang='en'>"
                + "<head>"
                + "<meta charset='UTF-8'>"
                + "<meta name='viewport' content='width=device-width, initial-scale=1.0'>"
                + "<meta http-equiv='X-UA-Compatible' content='IE=edge'>"
                + "<title>Order Dispatched - KidsandCloud</title>"
                + "</head>"
                + "<body style='margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;'>"
                + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation' style='background-color:#f1f5f9;width:100%;margin:0;padding:16px 8px;'>"
                + "<tr>"
                + "<td align='center' style='padding:0;'>"
                + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation' style='max-width:580px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);text-align:left;'>"
                
                // Header
                + "<tr>"
                + "<td style='background:linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%);background-color:#1d4ed8;padding:24px 20px;text-align:center;color:#ffffff;'>"
                + "<h1 style='margin:0;font-size:22px;font-weight:800;letter-spacing:0.5px;color:#ffffff;'>KidsandCloud</h1>"
                + "<p style='margin:5px 0 0;font-size:13px;color:#bfdbfe;'>Your Order Has Been Dispatched!</p>"
                + "</td>"
                + "</tr>"

                + "<tr>"
                + "<td style='padding:20px 16px;'>"

                // Shipment Status Banner
                + "<div style='background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:14px 16px;margin-bottom:18px;'>"
                + "<div style='font-size:15px;font-weight:700;color:#1e40af;'>&#128666; Shipment &amp; Tracking Dispatched</div>"
                + "<p style='margin:5px 0 0;font-size:13px;color:#1d4ed8;line-height:1.4;'>Hello <strong>" + custName + "</strong>, your order <strong>" + order.getId() + "</strong> is packed and on its way to you.</p>"
                + "</div>"

                // Courier Details Card
                + "<table width='100%' border='0' cellpadding='14' cellspacing='0' role='presentation' style='background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:18px;'>"
                + "<tr>"
                + "<td>"
                + "<div style='font-weight:700;color:#0f172a;font-size:13.5px;margin-bottom:10px;'>&#128230; Courier &amp; Tracking Information</div>"
                + "<table width='100%' border='0' cellpadding='0' cellspacing='0' role='presentation' style='font-size:13px;color:#334155;'>"
                + "<tr><td style='padding:4px 0;width:42%;color:#64748b;'>Courier Partner:</td><td style='font-weight:700;color:#0f172a;'>" + carrier + "</td></tr>"
                + "<tr><td style='padding:4px 0;color:#64748b;'>AWB / Tracking No:</td><td style='font-weight:700;color:#2563eb;font-family:monospace;font-size:13.5px;'>" + trackingNum + "</td></tr>"
                + "<tr><td style='padding:4px 0;color:#64748b;'>Estimated Delivery:</td><td style='font-weight:700;color:#15803d;'>" + estDelivery + "</td></tr>"
                + (tracking.getNotes() != null && !tracking.getNotes().isEmpty() ? "<tr><td style='padding:4px 0;color:#64748b;'>Notes:</td><td>" + tracking.getNotes() + "</td></tr>" : "")
                + "</table>"
                + trackButton
                + codNotice
                + "</td>"
                + "</tr>"
                + "</table>"

                // Order recap
                + "<div style='border-top:1px solid #e2e8f0;padding-top:14px;margin-bottom:16px;font-size:12.5px;color:#64748b;'>"
                + "Order ID: <strong style='color:#0f172a;'>" + order.getId() + "</strong> &bull; Total Order Amount: <strong style='color:#15803d;'>₹" + String.format("%.2f", totalAmount) + "</strong>"
                + "</div>"

                + "<div style='text-align:center;font-size:11.5px;color:#94a3b8;border-top:1px solid #f1f5f9;padding-top:16px;line-height:1.5;'>"
                + "<strong>KidsandCloud</strong> &bull; Baby &amp; Mother Clothing<br>"
                + "Have questions? Contact us at <a href='mailto:care@kidsandcloud.shop' style='color:#1d4ed8;text-decoration:none;'>care@kidsandcloud.shop</a>"
                + "</div>"

                + "</td>"
                + "</tr>"
                + "</table>"
                + "</td>"
                + "</tr>"
                + "</table>"
                + "</body>"
                + "</html>";
    }
}
