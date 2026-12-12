/**
 * KidsandCloud - Slide-out Cart Sidebar Drawer
 * Enables opening the cart sidebar instantly from any page without redirecting to cart.html
 */
(function () {
  'use strict';

  function getLiveProductList() {
    if (typeof Api !== 'undefined') {
      if (typeof Api._getMemory === 'function') {
        const mem = Api._getMemory('products_active') || Api._getMemory('products') || Api._getMemory('products_all');
        if (Array.isArray(mem) && mem.length) return mem;
      }
      const rawCache = Api._memoryCache?.['products_active'] || Api._memoryCache?.['products'] || Api._memoryCache?.['products_all'];
      if (rawCache && Array.isArray(rawCache.data) && rawCache.data.length) return rawCache.data;
      if (Array.isArray(rawCache) && rawCache.length) return rawCache;
    }
    if (typeof MainState !== 'undefined' && Array.isArray(MainState.products) && MainState.products.length) return MainState.products;
    if (typeof CatalogState !== 'undefined' && Array.isArray(CatalogState.products) && CatalogState.products.length) return CatalogState.products;
    if (typeof ProductState !== 'undefined' && Array.isArray(ProductState.products) && ProductState.products.length) return ProductState.products;
    if (typeof CheckoutState !== 'undefined' && Array.isArray(CheckoutState.products) && CheckoutState.products.length) return CheckoutState.products;
    try {
      const rawSession = sessionStorage.getItem('ik_cache_products');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length) return parsed.data;
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}
    try {
      const raw = localStorage.getItem('ik_products');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}
    return (typeof INITIAL_PRODUCTS !== 'undefined' && Array.isArray(INITIAL_PRODUCTS)) ? INITIAL_PRODUCTS : [];
  }

  function initCartDrawerDOM() {
    if (document.getElementById('cartDrawerOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'cartDrawerOverlay';
    overlay.className = 'cart-drawer-overlay';
    overlay.onclick = closeCartDrawer;

    const drawer = document.createElement('aside');
    drawer.id = 'cartDrawer';
    drawer.className = 'cart-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Shopping Cart Drawer');

    drawer.innerHTML = `
      <div class="cart-drawer-header">
        <h3>🛒 Your Shopping Bag (<span id="cartDrawerCount">0</span>)</h3>
        <button type="button" class="cart-drawer-close-btn" onclick="closeCartDrawer()" aria-label="Close Shopping Bag">✕</button>
      </div>

      <div class="cart-drawer-body" id="cartDrawerBody"></div>

      <div class="cart-drawer-footer" id="cartDrawerFooter">
        <div class="cart-drawer-summary-row" style="font-size: 15px; font-weight: 700; color: #19241e; margin-bottom: 8px;">
          <span>Subtotal</span>
          <span id="cartDrawerSubtotal" style="color: #1d4ed8; font-size: 16px;">₹0</span>
        </div>

        <div class="cart-drawer-notice">
          🚚 <em>Taxes and shipping calculated at checkout</em>
        </div>

        <a href="/checkout.html" class="cart-drawer-checkout-btn" id="cartDrawerCheckoutBtn">
          <span>Checkout</span>
          <span class="cart-drawer-upi-icons" aria-hidden="true">
            <span class="cart-drawer-upi-badge" style="background:#ffffff; color:#002970; font-size:6.5px; font-weight:900; letter-spacing:-0.3px;">paytm</span>
            <span class="cart-drawer-upi-badge" style="background:#ffffff;">
              <svg width="12" height="12" viewBox="0 0 24 24"><path fill="#f97316" d="M5 4l8 8-8 8V4z"/><path fill="#16a34a" d="M11 4l8 8-8 8V4z"/></svg>
            </span>
            <span class="cart-drawer-upi-badge" style="background:#5f259f; color:#ffffff; font-size:11px; font-weight:800;">पे</span>
            <span class="cart-drawer-upi-badge" style="background:#ffffff;">
              <svg width="12" height="12" viewBox="0 0 24 24"><path fill="#4285F4" d="M12 11v3h4.3c-.2 1.1-1.3 3.2-4.3 3.2-2.6 0-4.7-2.1-4.7-4.7s2.1-4.7 4.7-4.7c1.5 0 2.5.6 3.1 1.2l2.1-2C15.9 5.8 14.1 5 12 5 7.6 5 4 8.6 4 13s3.6 8 8 8c4.6 0 7.7-3.2 7.7-7.8 0-.5-.1-.9-.1-1.2H12z"/></svg>
            </span>
          </span>
        </a>
        <button type="button" class="cart-drawer-continue-btn" onclick="closeCartDrawer()">
          — Continue Shopping
        </button>
      </div>
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(drawer);
  }

  function syncDrawerViewportHeight() {
    const drawer = document.getElementById('cartDrawer');
    if (!drawer) return;
    const vh = (window.visualViewport && window.visualViewport.height) ? window.visualViewport.height : window.innerHeight;
    if (vh && vh > 0) {
      drawer.style.height = `${vh}px`;
      drawer.style.maxHeight = `${vh}px`;
    }
  }

  window.openCartDrawer = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      if (typeof window.toggleMobileMenu === 'function') {
        window.toggleMobileMenu(false);
      }
      initCartDrawerDOM();

      const overlay = document.getElementById('cartDrawerOverlay');
      const drawer = document.getElementById('cartDrawer');
      if (overlay) {
        overlay.classList.add('active', 'open');
        overlay.style.display = 'block';
        overlay.style.opacity = '1';
        overlay.style.visibility = 'visible';
      }
      if (drawer) {
        drawer.classList.add('active', 'open');
        drawer.style.display = 'flex';
        drawer.style.visibility = 'visible';
        drawer.style.transform = 'translateX(0)';
        syncDrawerViewportHeight();
      }
      document.body.style.overflow = 'hidden';

      try {
        renderCartDrawer();
      } catch (renderErr) {
        console.warn('[CartDrawer] Render note:', renderErr);
      }
      return false;
    } catch (criticalErr) {
      console.warn('[CartDrawer] Fallback navigating to /cart.html:', criticalErr);
      window.location.href = '/cart.html';
      return false;
    }
  };

  window.closeCartDrawer = function () {
    const overlay = document.getElementById('cartDrawerOverlay');
    const drawer = document.getElementById('cartDrawer');
    if (overlay) {
      overlay.classList.remove('active', 'open');
      overlay.style.opacity = '0';
      overlay.style.visibility = 'hidden';
      setTimeout(() => { if (!overlay.classList.contains('open')) overlay.style.display = 'none'; }, 300);
    }
    if (drawer) {
      drawer.classList.remove('active', 'open');
      drawer.style.transform = 'translateX(100%)';
    }
    document.body.style.overflow = '';
  };

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      const drawer = document.getElementById('cartDrawer');
      if (drawer && drawer.classList.contains('open')) {
        syncDrawerViewportHeight();
      }
    });
  } else {
    window.addEventListener('resize', function () {
      const drawer = document.getElementById('cartDrawer');
      if (drawer && drawer.classList.contains('open')) {
        syncDrawerViewportHeight();
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeCartDrawer();
  });

  window.renderCartDrawer = function () {
    const body = document.getElementById('cartDrawerBody');
    const footer = document.getElementById('cartDrawerFooter');
    const countElem = document.getElementById('cartDrawerCount');
    const subtotalElem = document.getElementById('cartDrawerSubtotal');

    if (!body) return;

    let cart = [];
    try {
      cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
    } catch (err) {
      cart = [];
    }

    const totalQty = cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
    const subtotal = cart.reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.qty) || 1)), 0);

    if (countElem) countElem.textContent = totalQty;

    if (cart.length === 0) {
      body.innerHTML = `
        <div class="cart-drawer-empty">
          <div class="cart-drawer-empty-icon">🛒</div>
          <h4>Your cart is empty</h4>
          <p style="font-size: 13px; color: #5f7467; margin: 0 0 16px;">
            Explore our organic newborn essentials, baby outfits &amp; maternity wear!
          </p>
          <button type="button" class="btn btn-primary btn-sm" onclick="closeCartDrawer()" style="padding: 10px 20px;">
            Start Shopping
          </button>
        </div>
      `;
      if (footer) footer.style.display = 'none';
      return;
    }

    if (footer) footer.style.display = 'block';

    const cachedProds = getLiveProductList();

    body.innerHTML = cart.map((item, idx) => {
      if (!item) return '';
      const isRealImage = function (url) {
        return typeof url === 'string' &&
          url.trim().length > 0 &&
          !url.includes('placeholder-spice.svg') &&
          !url.includes('data:image/svg+xml');
      };
      const prodMatch = cachedProds.find(p => p && (
        (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
        (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
      ));
      let imgSrc = null;
      if (prodMatch && isRealImage(prodMatch.image || prodMatch.imageUrl)) {
        imgSrc = prodMatch.image || prodMatch.imageUrl;
      } else if (isRealImage(item.image || item.imageUrl)) {
        imgSrc = item.image || item.imageUrl;
      } else {
        imgSrc = '/assets/images/kidsandcloud-logo.png';
      }
      const weightLabel = item.weight || item.size || '';
      const itemPrice = Number(item.price) || 0;
      const itemQty = Number(item.qty) || 1;
      const itemTotal = itemPrice * itemQty;
      const comboVarieties = Array.isArray(item.selectedVarieties) && item.selectedVarieties.length > 0
        ? `<div style="font-size: 11px; color: #78350f; background: #fef3c7; padding: 2px 6px; border-radius: 4px; margin: 3px 0 5px; line-height: 1.3;">${item.selectedVarieties.join(' • ')}</div>`
        : '';

      return `
        <div class="cart-drawer-item" style="align-items: flex-start; gap: 14px; padding: 16px 0; border-bottom: 1px solid #f1f5f9; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
          <img src="${imgSrc}" alt="${item.name || 'Product'}" class="cart-drawer-item-img" style="width: 72px; height: 72px; object-fit: cover; border-radius: 10px; border: 1px solid #f1f5f9;" onerror="this.onerror=null; this.src='/assets/images/kidsandcloud-logo.png';">
          <div class="cart-drawer-item-info" style="flex: 1; min-width: 0;">
            <h4 class="cart-drawer-item-title" style="font-family: 'Inter', sans-serif !important; font-size: 14.5px; font-weight: 700; color: #0f172a; margin: 0 0 3px;">${item.name || 'Baby & Mother Wear'}</h4>
            ${weightLabel ? `<span class="cart-drawer-item-variant" style="font-family: 'Inter', sans-serif !important; font-size: 13px; color: #64748b; display: block; margin-bottom: 4px; background: none; border: none; padding: 0;">${weightLabel}</span>` : ''}
            ${comboVarieties}
            <div class="cart-drawer-item-price" style="font-family: 'Inter', sans-serif !important; font-size: 15px; font-weight: 700; color: #111827; margin-bottom: 10px;">₹${itemTotal}</div>
            <div style="display: flex; align-items: center; gap: 16px;">
              <div class="cart-drawer-qty-row" style="display: inline-flex; align-items: center; background: #f1f5f9; border-radius: 8px; padding: 3px 6px; gap: 10px; border: none;">
                <button type="button" class="cart-drawer-qty-btn" onclick="updateDrawerItemQty(${idx}, -1)" aria-label="Decrease quantity" style="border: none; background: transparent; font-size: 16px; font-weight: 700; color: #0f172a; cursor: pointer; padding: 2px 6px;">−</button>
                <span class="cart-drawer-qty-val" style="font-family: 'Inter', sans-serif !important; font-size: 13.5px; font-weight: 700; color: #0f172a; min-width: 14px; text-align: center;">${itemQty}</span>
                <button type="button" class="cart-drawer-qty-btn" onclick="updateDrawerItemQty(${idx}, 1)" aria-label="Increase quantity" style="border: none; background: transparent; font-size: 16px; font-weight: 700; color: #0f172a; cursor: pointer; padding: 2px 6px;">+</button>
              </div>
              <button type="button" onclick="removeDrawerItem(${idx})" style="border: none; background: transparent; color: #475569; font-family: 'Inter', sans-serif !important; font-size: 13px; text-decoration: underline; cursor: pointer; padding: 0;">Remove</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (subtotalElem) subtotalElem.textContent = `₹${subtotal}`;

    // Dynamic Free Shipping Progress Notice
    const noticeElem = document.querySelector('.cart-drawer-notice');
    if (noticeElem) {
      const rawRules = JSON.parse(localStorage.getItem('ik_shipping_rules') || '[]');
      const rulesList = Array.isArray(rawRules) ? rawRules : [rawRules];
      const activeRules = rulesList.filter(r => r && r.enabled !== false);

      const hasCombo = cart.some(item => {
        const id = item.id || item.productId;
        const name = (item.name || '').toLowerCase();
        return activeRules.some(r => (r.mode === 'SPECIFIC_PRODUCT' || r.mode === 'PRODUCT' || r.mode === 'BOTH') &&
          Boolean(r.eligibleProductIds && r.eligibleProductIds.includes(id)));
      });

      const amountRules = activeRules.filter(r => (r.mode === 'CART_AMOUNT' || r.mode === 'ALL_INDIA' || r.mode === 'AMOUNT' || r.mode === 'BOTH') && (r.minOrderAmount > 0) && (Number(r.shippingFee || 0) === 0));
      const minAmount = amountRules.length > 0 ? Math.min(...amountRules.map(r => r.minOrderAmount)) : 400;
      const isFree = activeRules.length > 0 && (hasCombo || (amountRules.length > 0 && subtotal >= minAmount) || activeRules.some(r => r.mode === 'ALWAYS'));
      if (isFree) {
        noticeElem.innerHTML = `
          <div style="background: #eff6ff; border: 1px solid #93c5fd; border-radius: 6px; padding: 6px 10px; color: #1d4ed8; font-weight: 700; font-size: 12px; display: flex; align-items: center; gap: 6px;">
            <span>🎉</span>
            <span>You've unlocked 100% FREE Delivery across Tamil Nadu!</span>
          </div>
        `;
      } else if (activeRules.length > 0 && minAmount > 0) {
        const needed = Math.max(0, minAmount - subtotal);
        const progressPct = Math.min(100, Math.round((subtotal / minAmount) * 100));
        noticeElem.innerHTML = `
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 6px 10px; color: #047857; font-size: 11.5px;">
            <div style="display: flex; justify-content: space-between; font-weight: 700; margin-bottom: 4px;">
              <span>🚚 Add ₹${needed} more for FREE Delivery!</span>
              <span>${progressPct}%</span>
            </div>
            <div style="background: #e2e8f0; height: 6px; border-radius: 3px; overflow: hidden;">
              <div style="background: #10b981; width: ${progressPct}%; height: 100%;"></div>
            </div>
          </div>
        `;
      } else {
        noticeElem.innerHTML = '🚚 <em>Taxes and shipping calculated at checkout</em>';
      }
    }


    // If on checkout page, clicking checkout button closes drawer
    const checkoutBtn = document.getElementById('cartDrawerCheckoutBtn');
    if (checkoutBtn) {
      if (window.location.pathname.includes('checkout') || window.location.href.includes('checkout')) {
        checkoutBtn.onclick = function (e) {
          e.preventDefault();
          closeCartDrawer();
        };
      }
    }

    // Also update any header badges
    const navBadge = document.getElementById('navCartCount');
    if (navBadge) navBadge.textContent = totalQty;
    const mobileBadge = document.getElementById('mobileDrawerCartBadge');
    if (mobileBadge) mobileBadge.textContent = totalQty;
  };

  function syncPageViews(cart) {
    if (typeof window.renderCheckoutSummary === 'function') {
      if (window.CheckoutState) {
        window.CheckoutState.cart = cart;
      }
      window.renderCheckoutSummary();
    }
    if (typeof window.renderCartView === 'function') {
      window.renderCartView();
    }
    if (typeof window.updateCartBadge === 'function') {
      window.updateCartBadge();
    }
    try {
      window.dispatchEvent(new CustomEvent('ik:cart-updated', { detail: { cart } }));
    } catch (e) {}
  }

  window.updateDrawerItemQty = function (idx, delta) {
    let cart = [];
    try {
      cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
    } catch (e) { return; }

    if (!cart[idx]) return;
    cart[idx].qty = (Number(cart[idx].qty) || 1) + delta;

    if (cart[idx].qty <= 0) {
      cart.splice(idx, 1);
    }

    localStorage.setItem('ik_cart', JSON.stringify(cart));
    renderCartDrawer();
    syncPageViews(cart);
  };

  window.removeDrawerItem = function (idx) {
    let cart = [];
    try {
      cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
    } catch (e) { return; }

    cart.splice(idx, 1);
    localStorage.setItem('ik_cart', JSON.stringify(cart));
    renderCartDrawer();
    syncPageViews(cart);
  };

  function hookAddFunctions() {
    // Hook into quickAddToCart so adding an item opens the drawer smoothly
    if (typeof window.quickAddToCart === 'function' && !window.quickAddToCart.__drawerHooked) {
      const originalQuickAdd = window.quickAddToCart;
      window.quickAddToCart = function (productId, event) {
        const ret = originalQuickAdd.apply(this, arguments);
        setTimeout(function() {
          openCartDrawer();
        }, 150);
        return ret;
      };
      window.quickAddToCart.__drawerHooked = true;
    }

    // Hook into addDetailToCart so adding on product page opens drawer
    if (typeof window.addDetailToCart === 'function' && !window.addDetailToCart.__drawerHooked) {
      const originalDetailAdd = window.addDetailToCart;
      window.addDetailToCart = function (buyNow) {
        const ret = originalDetailAdd.apply(this, arguments);
        if (!buyNow) {
          setTimeout(function() {
            openCartDrawer();
          }, 150);
        }
        return ret;
      };
      window.addDetailToCart.__drawerHooked = true;
    }
  }

  function bindCartTriggers() {
    initCartDrawerDOM();
    hookAddFunctions();

    function handleCartEvent(e) {
      const cartTrigger = e.target.closest(
        '.nav-cart-btn, #navCartBtn, [data-open-cart], a[href="/cart.html"]:not(.cart-drawer-full-page-link), a[href="cart.html"]:not(.cart-drawer-full-page-link), a[href$="/cart.html"]:not(.cart-drawer-full-page-link)'
      );
      if (cartTrigger) {
        e.preventDefault();
        e.stopPropagation();
        openCartDrawer(e);
      }
    }

    document.addEventListener('click', handleCartEvent, true);
    document.addEventListener('touchend', function (e) {
      const cartTrigger = e.target.closest(
        '.nav-cart-btn, #navCartBtn, [data-open-cart], a[href="/cart.html"]:not(.cart-drawer-full-page-link), a[href="cart.html"]:not(.cart-drawer-full-page-link)'
      );
      if (cartTrigger) {
        e.preventDefault();
        e.stopPropagation();
        openCartDrawer(e);
      }
    }, { passive: false });
  }

  initCartDrawerDOM();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initCartDrawerDOM();
      bindCartTriggers();
    });
  } else {
    bindCartTriggers();
  }

  // Re-render open cart drawer whenever live products are updated
  window.addEventListener('ik:products-updated', function () {
    const drawer = document.getElementById('cartDrawer');
    if (drawer && drawer.classList.contains('open')) {
      renderCartDrawer();
    }
  });
  window.addEventListener('ik:cart-updated', function () {
    const drawer = document.getElementById('cartDrawer');
    if (drawer && drawer.classList.contains('open')) {
      renderCartDrawer();
    }
  });

  // Double check hook after full page load in case scripts loaded asynchronously
  window.addEventListener('load', hookAddFunctions);
})();
