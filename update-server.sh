#!/bin/bash
# ==============================================================================
# KidsandCloud — 1-Command Server Update & Deploy Script
# Pulls latest code from GitHub, rebuilds backend, and restarts services
# ==============================================================================

set -e

echo "=========================================================="
echo "  🚀 Updating KidsandCloud Production Server...       "
echo "=========================================================="

DEPLOY_DIR="/var/www/kidsandcloud"

if [ ! -d "$DEPLOY_DIR" ]; then
    DEPLOY_DIR="$HOME/kidsandcloud"
fi

if [ ! -d "$DEPLOY_DIR" ]; then
    echo "❌ Deployment directory not found at /var/www/kidsandcloud or $HOME/kidsandcloud"
    echo "Please run setup-lightsail.sh first or verify installation directory."
    exit 1
fi

echo "📂 Navigating to $DEPLOY_DIR..."
cd $DEPLOY_DIR

echo "📥 Pulling latest code from GitHub (origin/main)..."
git reset --hard HEAD
git pull origin main

echo "🔨 Building optimized Spring Boot Backend..."
cd "$DEPLOY_DIR/backend"
mvn clean package -DskipTests

echo "🔄 Restarting kidsandcloud-backend service..."
if systemctl list-unit-files | grep -q kidsandcloud-backend; then
    # Ensure memory limits for high traffic (512MB max heap + low-latency G1GC)
    if [ -f /etc/systemd/system/kidsandcloud-backend.service ]; then
        sudo sed -i 's|ExecStart=/usr/bin/java .* -jar|ExecStart=/usr/bin/java -Xms256m -Xmx512m -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError -jar|g' /etc/systemd/system/kidsandcloud-backend.service
        if ! grep -q "Xmx512m" /etc/systemd/system/kidsandcloud-backend.service; then
            sudo sed -i 's|ExecStart=/usr/bin/java -jar|ExecStart=/usr/bin/java -Xms256m -Xmx512m -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError -jar|g' /etc/systemd/system/kidsandcloud-backend.service
        fi
    fi
    sudo systemctl daemon-reload
    sudo systemctl restart kidsandcloud-backend
    echo "✅ kidsandcloud-backend service restarted successfully with high-traffic memory limits."
else
    echo "⚠️ kidsandcloud-backend service not found in systemd. Starting manually or check service config."
fi

echo "🌐 Restarting Nginx Web Server..."
if systemctl list-unit-files | grep -q nginx; then
    # Ensure clean URLs support ($uri.html), 301 redirects, and static asset caching (CSS, JS, images) in Nginx
    if [ -f /etc/nginx/sites-available/kidsandcloud ]; then
        sudo sed -i 's/try_files \$uri \$uri\/ \/index.html;/try_files \$uri \$uri.html \$uri\/ \/index.html;/g' /etc/nginx/sites-available/kidsandcloud
        if ! grep -q "rewrite \^/admin" /etc/nginx/sites-available/kidsandcloud; then
            sudo sed -i '/location \/ {/i \    rewrite ^/admin/?$ /admin.html permanent;\n    rewrite ^/cart/?$ /cart.html permanent;\n    rewrite ^/catalog/?$ /catalog.html permanent;\n    rewrite ^/checkout/?$ /checkout.html permanent;\n    rewrite ^/login/?$ /login.html permanent;\n    rewrite ^/track-order/?$ /track-order.html permanent;\n    rewrite ^/dashboard/?$ /dashboard.html permanent;\n    rewrite ^/shippingpolicy/?$ /shippingpolicy.html permanent;\n    rewrite ^/returnpolicy/?$ /returnpolicy.html permanent;\n    rewrite ^/retrunpolicy/?$ /returnpolicy.html permanent;\n' /etc/nginx/sites-available/kidsandcloud
        fi
        # Optimize static asset caching to include CSS and JS for 7 days
        sudo sed -i 's/location ~\*\s*\\\.(jpg|location ~* \.(css|js|jpg/g' /etc/nginx/sites-available/kidsandcloud
        sudo sed -i 's/add_header Cache-Control "public, no-transform";/add_header Cache-Control "public, max-age=604800, no-transform";/g' /etc/nginx/sites-available/kidsandcloud
        sudo nginx -t && sudo systemctl reload nginx || true
    fi
    sudo systemctl restart nginx
    echo "✅ Nginx restarted successfully."
fi

echo "=========================================================="
echo "  🎉 Production Server Update Completed Successfully!     "
echo "  Commit: $(git log -1 --oneline)                         "
echo "=========================================================="
