#!/bin/bash
# ==============================================================================
# KidsandCloud — Automated AWS Lightsail Production Setup Script
# Ubuntu 22.04 / 24.04 LTS
# ==============================================================================

set -e

echo "=========================================================="
echo "  🚀 Starting KidsandCloud AWS Lightsail Setup...      "
echo "=========================================================="

# 1. High-Performance Swap File Setup (2GB Swap on NVMe SSD for Meta Ads & Traffic Surge Stability)
echo "⚡ Configuring 2GB Swap Space..."
if [ ! -f /swapfile ]; then
    sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
    sudo sysctl vm.swappiness=10
    sudo sysctl vm.vfs_cache_pressure=50
    echo 'vm.swappiness=10' | sudo tee -a /etc/sysctl.conf
    echo 'vm.vfs_cache_pressure=50' | sudo tee -a /etc/sysctl.conf
    echo "✅ 2GB Swap space configured and activated."
else
    echo "ℹ️ Swap file already exists."
fi

# 2. Update system packages
echo "📦 Updating system packages..."
sudo apt-get update -y
sudo apt-get upgrade -y

# 2. Install Java 21, Maven, Nginx, Git, and Certbot
echo "☕ Installing Java 21, Maven, Nginx, Git, and Certbot..."
sudo apt-get install -y openjdk-21-jdk maven nginx git certbot python3-certbot-nginx ufw

# 3. Create deploy directory
DEPLOY_DIR="/var/www/kidsandcloud"
sudo mkdir -p $DEPLOY_DIR
sudo chown -R $USER:$USER $DEPLOY_DIR

# 4. Clone or pull repository
if [ -d "$DEPLOY_DIR/.git" ]; then
    echo "🔄 Repository already exists. Pulling latest changes..."
    cd $DEPLOY_DIR
    git pull origin main
else
    echo "📥 Cloning repository from GitHub..."
    git clone https://github.com/kangeyamstore42/kidsandcloud.git $DEPLOY_DIR
    cd $DEPLOY_DIR
fi

# 5. Build Spring Boot Backend
echo "🔨 Building Spring Boot Backend..."
cd $DEPLOY_DIR/backend
mvn clean package -DskipTests

# 6. Configure systemd service for Backend (Runs 24/7 and auto-restarts)
echo "⚙️ Configuring Systemd Service for Spring Boot..."
sudo tee /etc/systemd/system/kidsandcloud-backend.service > /dev/null <<EOF
[Unit]
Description=KidsandCloud Spring Boot Backend
After=network.target

[Service]
User=$USER
WorkingDirectory=$DEPLOY_DIR/backend
ExecStart=/usr/bin/java -Xms256m -Xmx512m -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError -jar $DEPLOY_DIR/backend/target/ecommerce-backend-1.0.0.jar
Restart=always
RestartSec=10
Environment="MONGODB_URI=mongodb://127.0.0.1:27017/kidsandcloud_ecommerce_db" "GMAIL_USERNAME=care@kidsandcloud.shop" "RESEND_FROM_EMAIL=orders@kidsandcloud.shop" "RESEND_ENABLED=true"

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable kidsandcloud-backend
sudo systemctl restart kidsandcloud-backend

# 7. Configure Nginx Web Server (Frontend + Reverse Proxy to API)
echo "🌐 Configuring Nginx Web Server..."
sudo tee /etc/nginx/sites-available/kidsandcloud > /dev/null <<EOF
server {
    listen 80 default_server;
    listen [::]:80 default_server;

    server_name _;
    client_max_body_size 25M;
    charset utf-8;

    root $DEPLOY_DIR/frontend;
    index index.html;

    # Gzip Compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript image/svg+xml;

    # Clean URL redirects (handles /admin, /cart, /catalog, etc. with or without trailing slash)
    rewrite ^/admin/?$ /admin.html permanent;
    rewrite ^/cart/?$ /cart.html permanent;
    rewrite ^/catalog/?$ /catalog.html permanent;
    rewrite ^/checkout/?$ /checkout.html permanent;
    rewrite ^/login/?$ /login.html permanent;
    rewrite ^/track-order/?$ /track-order.html permanent;
    rewrite ^/dashboard/?$ /dashboard.html permanent;
    rewrite ^/shippingpolicy/?$ /shippingpolicy.html permanent;
    rewrite ^/returnpolicy/?$ /returnpolicy.html permanent;
    rewrite ^/retrunpolicy/?$ /returnpolicy.html permanent;

    location / {
        try_files \$uri \$uri.html \$uri/ /index.html;
    }

    # Reverse proxy API calls to Spring Boot
    location /api/ {
        proxy_pass http://localhost:8080/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    # Images & media caching (7 days)
    location ~* \.(jpg|jpeg|png|gif|ico|webp|svg|woff2?|ttf|eot)$ {
        expires 7d;
        add_header Cache-Control "public, no-transform";
    }

    # JavaScript & CSS (Must revalidate to keep all browsers in sync)
    location ~* \.(js|css)$ {
        expires -1;
        add_header Cache-Control "no-cache, must-revalidate";
        add_header Pragma "no-cache";
    }
}
EOF

sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/kidsandcloud /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# 8. Firewall setup
echo "🛡️ Configuring Firewall..."
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

echo "=========================================================="
echo "  ✅ Setup Complete!                                      "
echo "  🌐 Access your website at: http://$(curl -s ifconfig.me)  "
echo "=========================================================="
