#!/bin/bash
# ==============================================================================
# KidsandCloud — Automated MongoDB Community Server Installer for Ubuntu
# Compatible with Ubuntu 20.04, 22.04, 24.04 LTS
# ==============================================================================

set -e

echo "📦 Installing prerequisites (gnupg, curl)..."
sudo apt-get update -y
sudo apt-get install -y gnupg curl lsb-release

echo "🔑 Importing MongoDB official public GPG key..."
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | \
   sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg \
   --dearmor --yes

# Detect codename (use jammy repository which is universally compatible with 22.04 and 24.04)
CODENAME=$(lsb_release -cs 2>/dev/null || echo "jammy")
if [ "$CODENAME" != "jammy" ] && [ "$CODENAME" != "focal" ]; then
    CODENAME="jammy"
fi

echo "📋 Adding MongoDB 7.0 repository (${CODENAME})..."
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu ${CODENAME}/mongodb-org/7.0 multiverse" | \
   sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

echo "📥 Installing mongodb-org packages..."
sudo apt-get update -y
sudo apt-get install -y mongodb-org

echo "⚙️ Enabling and starting MongoDB (mongod)..."
sudo systemctl daemon-reload
sudo systemctl enable mongod
sudo systemctl restart mongod

echo "=========================================================="
echo "  ✅ MongoDB installed & running successfully!            "
echo "=========================================================="
sudo systemctl status mongod --no-pager
