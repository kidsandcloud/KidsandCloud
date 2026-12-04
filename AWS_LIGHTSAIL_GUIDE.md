# 🚀 KidsandCloud — AWS Lightsail Deployment Guide ($3.50/mo)

This guide takes you from zero to a live, production-grade e-commerce deployment on **AWS Lightsail** with:
- **Nginx Web Server** (Frontend + Static Asset Caching)
- **Spring Boot Java Backend** (24/7 background service with auto-recovery)
- **Free MongoDB Atlas Database** (Runs on AWS)
- **Free SSL Certificate** (HTTPS via Let's Encrypt / Certbot)

---

## Step 1: Create AWS Lightsail Instance

1. Log in to the [AWS Lightsail Console](https://lightsail.aws.amazon.com/).
2. Click **Create instance**.
3. Choose:
   - **Region**: `ap-south-1 (Mumbai)`
   - **Platform**: `Linux/Unix`
   - **Blueprint**: `OS Only` → `Ubuntu 24.04 LTS` (or `22.04 LTS`)
   - **Plan**: `$3.50 USD / month` (512MB RAM) or `$5 USD / month` (1GB RAM) — *First 3 months are free!*
   - **Instance Name**: `kidsandcloud-server`
4. Click **Create instance**. Wait ~60 seconds for it to become **Running**.

---

## Step 2: Open Lightsail Terminal

Click the small orange terminal icon (`>_`) on your instance box to open the in-browser SSH shell.

---

## Step 3: Run the 1-Line Automated Installer

Paste this command into the terminal and press Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/kangeyamstore42/kidsandcloud/main/setup-lightsail.sh | bash
```

This single command automatically:
- Installs Java 21 OpenJDK, Maven, Nginx, and Git
- Clones and builds the Spring Boot backend
- Configures a 24/7 `systemd` auto-restart service for the backend
- Sets up Nginx reverse proxy routing (`/api/*` to backend, all other routes to frontend)
- Configures firewall rules (ports 80, 443, 22)

---

## Step 4: Connect Cloud Database (MongoDB Atlas)

When you are ready to connect your live MongoDB Atlas database on the server:

1. Edit the service environment file on your Lightsail server:
   ```bash
   sudo nano /etc/systemd/system/kidsandcloud-backend.service.d/override.conf
   ```
2. Add your Atlas connection string:
   ```ini
   [Service]
   Environment="MONGODB_URI=mongodb+srv://kidsandcloud_user:YOUR_PASSWORD@cluster0.abcde.mongodb.net/kidsandcloud_ecommerce_db?retryWrites=true&w=majority"
   ```
3. Reload and restart:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl restart kidsandcloud-backend
   ```

---

## Step 5: Attach Free SSL Certificate (HTTPS)

Once your custom domain (e.g., `kidsandcloud.com`) points to your Lightsail Static IP:

Run:
```bash
sudo certbot --nginx -d kidsandcloud.com -d www.kidsandcloud.com
```
Certbot will automatically install the free SSL certificate and renew it every 90 days.
