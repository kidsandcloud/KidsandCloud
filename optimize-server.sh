#!/bin/bash
# ==============================================================================
# KidsandCloud — Production Server Performance & Memory Optimizer
# Specifically designed for High-Traffic Surge (Meta Ads, Instagram/Facebook)
# ==============================================================================

set -e

echo "=========================================================="
echo "  🚀 Starting KidsandCloud Performance Optimization "
echo "=========================================================="

DEPLOY_DIR="/var/www/kidsandcloud"
if [ ! -d "$DEPLOY_DIR" ]; then
    DEPLOY_DIR="$HOME/kidsandcloud"
fi

# ------------------------------------------------------------------------------
# 1. CONFIGURE 2GB SWAP MEMORY ON NVMe SSD (Prevents OOM Crashes During Ads)
# ------------------------------------------------------------------------------
echo "⚡ Step 1: Checking and Configuring 2GB Swap Safety Buffer..."
if [ ! -f /swapfile ] && [ $(swapon --show | wc -l) -le 1 ]; then
    echo "Creating 2GB swapfile..."
    sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile
    
    if ! grep -q "/swapfile" /etc/fstab; then
        echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
    fi
    
    sudo sysctl vm.swappiness=10
    sudo sysctl vm.vfs_cache_pressure=50
    if ! grep -q "vm.swappiness=10" /etc/sysctl.conf; then
        echo 'vm.swappiness=10' | sudo tee -a /etc/sysctl.conf
        echo 'vm.vfs_cache_pressure=50' | sudo tee -a /etc/sysctl.conf
    fi
    echo "✅ 2GB Swap activated successfully."
else
    echo "✅ Swap is already configured and active."
fi

# ------------------------------------------------------------------------------
# 2. OPTIMIZE JVM HEAP ALLOCATION (Low Latency G1GC & 512MB Max Heap)
# ------------------------------------------------------------------------------
echo "⚡ Step 2: Optimizing Spring Boot JVM Memory..."
SERVICE_FILE="/etc/systemd/system/kidsandcloud-backend.service"

if [ -f "$SERVICE_FILE" ]; then
    # Ensure optimal JVM flags: 256MB initial heap, 512MB max heap, G1GC for sub-second responses
    sudo sed -i 's|ExecStart=/usr/bin/java .* -jar|ExecStart=/usr/bin/java -Xms256m -Xmx512m -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError -jar|g' "$SERVICE_FILE"
    
    # In case previous service didn't have any flags:
    if ! grep -q "Xmx512m" "$SERVICE_FILE"; then
        sudo sed -i 's|ExecStart=/usr/bin/java -jar|ExecStart=/usr/bin/java -Xms256m -Xmx512m -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError -jar|g' "$SERVICE_FILE"
    fi
    
    sudo systemctl daemon-reload
    sudo systemctl restart kidsandcloud-backend
    echo "✅ kidsandcloud-backend restarted with optimized memory limits (512MB Max Heap + G1GC)."
fi

# ------------------------------------------------------------------------------
# 3. OPTIMIZE MONGODB WIREDTIGER CACHE (Cap at 256MB for E-Commerce Catalog)
# ------------------------------------------------------------------------------
echo "⚡ Step 3: Optimizing MongoDB Memory Usage..."
MONGO_CONF="/etc/mongod.conf"

if [ -f "$MONGO_CONF" ]; then
    if ! grep -q "cacheSizeGB" "$MONGO_CONF"; then
        sudo tee -a "$MONGO_CONF" > /dev/null <<EOF

storage:
  wiredTiger:
    engineConfig:
      cacheSizeGB: 0.25
EOF
        sudo systemctl restart mongod || true
        echo "✅ MongoDB WiredTiger cache capped at 256MB."
    else
        echo "✅ MongoDB WiredTiger cache already configured."
    fi
fi

# ------------------------------------------------------------------------------
# 4. CLEAN UNWANTED DISK STORAGE & LOGS (Reclaim Free Space)
# ------------------------------------------------------------------------------
echo "⚡ Step 4: Cleaning Unwanted Disk Storage & Logs..."

# Vacuum old systemd journal logs to 50MB max
echo "  -> Vacuuming old system logs..."
sudo journalctl --vacuum-size=50M --vacuum-time=3d > /dev/null 2>&1 || true

# Clean apt package archive cache
echo "  -> Cleaning apt cache..."
sudo apt-get clean -y > /dev/null 2>&1 || true
sudo apt-get autoremove -y > /dev/null 2>&1 || true

# Clean old temporary files in /tmp
echo "  -> Cleaning old temp files..."
sudo find /tmp -type f -atime +2 -delete > /dev/null 2>&1 || true

# Clean Maven local plugin cache to reclaim ~500MB
echo "  -> Pruning unnecessary Maven build cache..."
rm -rf ~/.m2/repository/org/apache/maven > /dev/null 2>&1 || true

# Flush dirty filesystem buffers
sync
echo 3 | sudo tee /proc/sys/vm/drop_caches > /dev/null

echo "✅ Storage cleanup completed."

# ------------------------------------------------------------------------------
# 5. RESTART NGINX WITH CLEAN URL REDIRECTS & HIGH-TRAFFIC SETTINGS
# ------------------------------------------------------------------------------
echo "⚡ Step 5: Refreshing Nginx Web Server..."
if [ -f /etc/nginx/sites-available/kidsandcloud ]; then
    sudo sed -i 's/try_files \$uri \$uri\/ \/index.html;/try_files \$uri \$uri.html \$uri\/ \/index.html;/g' /etc/nginx/sites-available/kidsandcloud
    if ! grep -q "rewrite \^/admin" /etc/nginx/sites-available/kidsandcloud; then
        sudo sed -i '/location \/ {/i \    rewrite ^/admin/?$ /admin.html permanent;\n    rewrite ^/cart/?$ /cart.html permanent;\n    rewrite ^/catalog/?$ /catalog.html permanent;\n    rewrite ^/checkout/?$ /checkout.html permanent;\n    rewrite ^/login/?$ /login.html permanent;\n    rewrite ^/track-order/?$ /track-order.html permanent;\n    rewrite ^/dashboard/?$ /dashboard.html permanent;\n    rewrite ^/shippingpolicy/?$ /shippingpolicy.html permanent;\n    rewrite ^/returnpolicy/?$ /returnpolicy.html permanent;\n    rewrite ^/retrunpolicy/?$ /returnpolicy.html permanent;\n' /etc/nginx/sites-available/kidsandcloud
    fi
    sudo nginx -t && sudo systemctl reload nginx
    echo "✅ Nginx reloaded with optimized rules."
fi

# ------------------------------------------------------------------------------
# 6. SYSTEM HEALTH & RESOURCES REPORT
# ------------------------------------------------------------------------------
echo "=========================================================="
echo "  📊 CURRENT SYSTEM HEALTH & RESOURCE STATUS              "
echo "=========================================================="
echo ""
echo "--- [RAM & Swap Memory Status] ---"
free -h
echo ""
echo "--- [SSD Storage Status] ---"
df -h /
echo ""
echo "--- [Active Services Status] ---"
systemctl is-active kidsandcloud-backend && echo "  • Backend Service: RUNNING ✅" || echo "  • Backend Service: STOPPED ❌"
systemctl is-active mongod && echo "  • MongoDB Database: RUNNING ✅" || echo "  • MongoDB Database: STOPPED ❌"
systemctl is-active nginx && echo "  • Nginx Web Server: RUNNING ✅" || echo "  • Nginx Web Server: STOPPED ❌"
echo ""
echo "=========================================================="
echo "  🎉 Production Optimization Complete! Ready for Meta Ads! "
echo "=========================================================="

