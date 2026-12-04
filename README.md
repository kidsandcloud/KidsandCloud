
# 🌸 KidsandCloud — Baby & Mother Clothing E-Commerce Platform

A production-ready e-commerce solution for **KidsandCloud**, featuring pure organic cotton newborn essentials, adorable baby girl and baby boy outfits, maternity & concealed-zip feeding wear for mothers, and mom-and-baby celebration sets.

Built with **HTML5, Modern CSS, JavaScript (Frontend)** + **Spring Boot 3 (REST API Backend)** + **MongoDB (Database)** + **AWS (Cloud Infrastructure)**.

---

## 🌟 Highlights & Features

### 🛒 Customer Storefront (`index.html`)
- **Home Page**:
  - Dynamic announcement top bar with promo code (`KIDSANDCLOUD10`).
  - Fashion hero banner showcasing newborn essentials and mom & baby matching sets.
  - Interactive categories strip (Newborn Essentials 0-6M, Baby Girl 0-24M, Baby Boy 0-24M, Maternity & Feeding, Matching Combos, Gift Sets).
  - Bestsellers and signature homecoming gift boxes.
  - Testimonials and trust guarantees (100% GOTS Organic Cotton, Nickel-Free Snaps, Concealed Nursing Access, 7-Day Size Exchange).
- **Categories & Catalog Page (`catalog.html`)**:
  - Live Age & Size filter (0-3M, 3-6M, 6-12M, 12-18M, 18-24M, M, L, XL, XXL).
  - Dynamic price updates based on selected size variant.
  - Live search with instant debounce and category filtering.
  - Sorting (Price Low-to-High, High-to-Low, Rating, Featured).
- **Product Detail Page (`product.html`)**:
  - Dynamic age & size selector with real-time price adjustment.
  - Quantity stepper `[- 1 +]`.
  - "Add to Cart" and instant "Buy Now" flow.
  - Fabric, material details, and wash care guide.
- **Shopping Cart Page (`cart.html`)**:
  - Live quantity adjustments and line-item calculations.
  - Coupon code engine (`KIDSANDCLOUD10` for 10% off, `MOM20` for 20% off, `FREESHIP`).
  - Automatic Free Shipping threshold calculation for orders above ₹799.
- **Checkout & Payment Page (`checkout.html`)**:
  - Step 1: Customer shipping address form with validation.
  - Step 2: Payment options (Instant UPI / QR Code, Credit/Debit Card, Cash on Delivery with ₹100 advance deposit, Razorpay).
  - Order confirmation screen with generated unique Order ID (e.g. `PT-2026-XXXX`).
  - Step-by-step visual shipment tracker (`Placed` ➔ `Packing` ➔ `Dispatched` ➔ `Delivered`).
  - One-click **Print / Download Invoice** receipt.

### ⚙️ Merchant Admin Portal (`admin.html`)
- 📦 **Orders**: Order fulfillment, tracking numbers, and automated email updates.
- 🛍️ **Products**: Manage sizes, stock levels, and fabric details.
- 👥 **Users**: Customer profiles with lifetime order history.
- 📑 **Categories & Subcategories**: Taxonomy for baby & mother collections.
- 🚚 **Shipping & COD Controls**: Zone rates and Cash-on-Delivery rules.
- ⬇️ **Export CSV**: Export all order data with one click.

---

## 🚀 Quick Start Guide

### 1. View the Storefront Immediately
Open `frontend/index.html` (or `index.html`) in your web browser.
Pre-configured with auto-detect fallback:
- Works standalone with client-side persistence and KidsandCloud seed catalog!
- Automatically connects to Spring Boot backend at `http://localhost:8080/api` when running.

### 2. Run with Docker Compose
```bash
docker compose up -d
```
- Storefront: `http://localhost:3000`
- Admin Portal: `http://localhost:3000/admin.html`
- Spring Boot API: `http://localhost:8080/api/products`

### 3. Run Spring Boot Backend Manually
```bash
cd backend
mvn spring-boot:run
```
