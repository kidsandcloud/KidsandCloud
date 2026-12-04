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

/**
 * KidsandCloud — SHOPPING CART PAGE LOGIC (js/cart.js)
 * Manages Cart Items, Quantity Stepper, Item Removal, Totals & Checkout Redirect
 */

const CartState = {
  cart: JSON.parse(localStorage.getItem('ik_cart') || '[]'),
  categories: []
};

document.addEventListener('DOMContentLoaded', async () => {
  renderCartView();
  updateCartBadge();
  updateWishlistBadge();
  setupSearchRedirect();
  try {
    await loadCartPageData();
  } catch (err) {
    console.warn('Cart page categories load error:', err);
  }
});

async function loadCartPageData() {
  try {
    CartState.categories = await Api.getCategories();
    renderHeaderNavCategories();
  } catch (e) {
    console.warn('Failed to load categories for nav:', e);
  }
}

function renderHeaderNavCategories() {
  if (typeof syncGlobalCategoryUI === 'function') {
    syncGlobalCategoryUI();
  }
}

function renderCartView() {
  CartState.cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  const cartTableBody = document.getElementById('cartTableBody');
  const cartContainer = document.getElementById('cartContainer');
  const emptyCartState = document.getElementById('emptyCartState');

  if (!cartContainer) return;

  if (CartState.cart.length === 0) {
    cartContainer.style.display = 'none';
    if (emptyCartState) emptyCartState.style.display = 'block';
    updateCartSummaryDisplay();
    return;
  }

  cartContainer.style.display = 'grid';
  if (emptyCartState) emptyCartState.style.display = 'none';

  if (cartTableBody) {
    const isRealImg = function (url) {
      return typeof url === 'string' &&
        url.trim().length > 0 &&
        !url.includes('placeholder-spice.svg') &&
        !url.includes('data:image/svg+xml');
    };

    const activeProds = getLiveProductList();

    cartTableBody.innerHTML = CartState.cart.map((item, idx) => {
      const prodMatch = (activeProds || []).find(p => p && (
        (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
        (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
      ));

      let imgSrc = null;
      if (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl)) {
        imgSrc = prodMatch.image || prodMatch.imageUrl;
      } else if (isRealImg(item.image || item.imageUrl)) {
        imgSrc = item.image || item.imageUrl;
      } else {
        imgSrc = 'assets/images/placeholder-baby.svg';
      }

      const itemThumbHtml = `<img src="${imgSrc}" alt="${item.name}" class="cart-prod-thumb" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg';">`;

      return `
        <tr class="cart-item-row" data-cart-index="${idx}">
          <td class="cart-col-product">
            <div class="cart-prod-cell">
              <div class="cart-prod-img">${itemThumbHtml}</div>
              <div class="cart-prod-info">
                <div class="cart-prod-title">
                  <a href="product.html?id=${encodeURIComponent(item.id)}">${item.name}</a>
                </div>
                <div class="cart-prod-meta">
                  <span class="pack-badge">Size: <strong>${item.weight || item.size || 'Standard'}</strong></span>
                </div>
                ${item.selectedVarieties && item.selectedVarieties.length ? `
                  <div class="cart-item-combo-varieties" style="margin-top: 6px;">
                    <span style="font-size: 11.5px; font-weight: 700; color: #15803d; display: block; margin-bottom: 3px;">🌸 Selected Garment Items (${item.selectedVarieties.length}):</span>
                    <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                      ${item.selectedVarieties.map(v => `<span style="font-size: 11px; background: #ecfdf5; color: #166534; border: 1px solid #bbf7d0; border-radius: 4px; padding: 2px 6px; font-weight: 600;">${v}</span>`).join('')}
                    </div>
                  </div>
                ` : ''}
                <div class="cart-prod-mobile-price">
                  <span class="price-each">₹${item.price} each</span>
                </div>
              </div>
              <button class="cart-mobile-remove-btn" type="button" onclick="removeCartItem(${idx})" title="Remove item" aria-label="Remove item">
                ✕
              </button>
            </div>
          </td>
          <td class="cart-col-price desktop-only">
            <strong>₹${item.price}</strong>
          </td>
          <td class="cart-col-qty">
            <div class="qty-stepper">
              <button class="qty-btn" type="button" onclick="updateCartQty(${idx}, -1)" aria-label="Decrease quantity">−</button>
              <input type="text" class="qty-input" value="${item.qty}" readonly aria-label="Quantity">
              <button class="qty-btn" type="button" onclick="updateCartQty(${idx}, 1)" aria-label="Increase quantity">+</button>
            </div>
          </td>
          <td class="cart-col-subtotal">
            <span class="mobile-subtotal-tag">Total:</span>
            <strong class="cart-subtotal-val">₹${Math.round(Number(item.price || 0) * (Number(item.qty) || 1))}</strong>
          </td>
          <td class="cart-col-remove desktop-only">
            <button class="cart-remove-btn" type="button" onclick="removeCartItem(${idx})" title="Remove item" aria-label="Remove item">
              🗑️
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  updateCartSummaryDisplay();
}

function updateCartQty(index, delta) {
  let cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  if (!cart[index]) return;

  cart[index].qty += delta;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }

  saveCartSafely(cart);
  CartState.cart = cart;
  renderCartView();
  updateCartBadge();
}

function removeCartItem(index) {
  let cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  if (cart[index]) {
    const removedName = cart[index].name;
    cart.splice(index, 1);
    saveCartSafely(cart);
    CartState.cart = cart;
    renderCartView();
    updateCartBadge();
    showToast(`Removed "${removedName}" from cart`, 'error');
  }
}

function clearCart(skipConfirm = false) {
  if (skipConfirm === true) {
    confirmClearCart();
    return;
  }
  openClearCartModal();
}

function openClearCartModal() {
  const modal = document.getElementById('clearCartModal');
  if (modal) {
    modal.classList.add('active');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  } else {
    if (confirm('Are you sure you want to clear your cart?')) {
      confirmClearCart();
    }
  }
}

function closeClearCartModal() {
  const modal = document.getElementById('clearCartModal');
  if (modal) {
    modal.classList.remove('active');
    modal.style.display = 'none';
    document.body.style.overflow = '';
  }
}

function handleClearCartOverlayClick(event) {
  if (event.target && event.target.id === 'clearCartModal') {
    closeClearCartModal();
  }
}

function confirmClearCart() {
  closeClearCartModal();
  saveCartSafely([]);
  try {
    localStorage.setItem('ik_cart', '[]');
    localStorage.setItem('cart', '[]');
  } catch (e) {}
  CartState.cart = [];
  renderCartView();
  updateCartBadge();
  showToast('Your cart has been cleared 🛒', 'success');
}

function saveCartSafely(cart) {
  try {
    localStorage.setItem('ik_cart', JSON.stringify(cart));
  } catch (err) {
    console.warn('LocalStorage error, saving lightweight cart:', err);
    try {
      const light = cart.map(item => ({ ...item, image: null }));
      localStorage.setItem('ik_cart', JSON.stringify(light));
    } catch (e) {
      console.error('Failed to save cart:', e);
    }
  }
}

function updateCartSummaryDisplay() {
  const subtotal = CartState.cart.reduce((sum, item) => sum + (Math.round(Number(item.price || 0) * (Number(item.qty) || 1))), 0);
  const subtotalElem = document.getElementById('cartSubtotal');
  const grandTotalElem = document.getElementById('cartGrandTotal');
  const itemCountElem = document.getElementById('cartItemCount');

  const totalQty = CartState.cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);

  if (subtotalElem) subtotalElem.textContent = `₹${subtotal}`;
  if (grandTotalElem) grandTotalElem.textContent = `₹${subtotal}`;
  if (itemCountElem) itemCountElem.textContent = `${totalQty} item${totalQty === 1 ? '' : 's'}`;
}

function proceedToCheckout() {
  if (CartState.cart.length === 0) {
    showToast('Your cart is empty! Add products before checking out.', 'error');
    return;
  }
  try {
    if (typeof fbq === 'function') {
      const subtotal = CartState.cart.reduce((sum, item) => sum + (Math.round(Number(item.price || 0) * (Number(item.qty) || 1))), 0);
      fbq('track', 'InitiateCheckout', {
        value: subtotal,
        currency: 'INR',
        num_items: CartState.cart.length
      });
    }
  } catch (e) {}
  window.location.href = '/checkout.html';
}

function updateCartBadge() {
  const cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  const count = cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
  const badge = document.getElementById('navCartCount');
  if (badge) badge.textContent = count;
  const mobileBadge = document.getElementById('mobileDrawerCartBadge');
  if (mobileBadge) mobileBadge.textContent = count;
}

function updateWishlistBadge() {
  const wishlist = JSON.parse(localStorage.getItem('ik_wishlist') || '[]');
  const badge = document.getElementById('navWishlistCount');
  if (badge) badge.textContent = wishlist.length;
  const mobileBadge = document.getElementById('mobileDrawerWishlistBadge');
  if (mobileBadge) mobileBadge.textContent = wishlist.length;
}

function toggleMobileMenu(isOpen) {
  const drawer = document.getElementById('mobileMenuDrawer');
  const overlay = document.getElementById('mobileMenuOverlay');
  if (drawer) drawer.classList.toggle('active', isOpen);
  if (overlay) overlay.classList.toggle('active', isOpen);
  document.body.style.overflow = isOpen ? 'hidden' : '';
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${type === 'success' ? '✅' : '⚠️'}</span> <div>${message}</div>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function setupSearchRedirect() {
  const searchInput = document.getElementById('navSearchInput');
  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        window.location.href = `/catalog.html?search=${encodeURIComponent(searchInput.value.trim())}`;
      }
    });
  }
}

// Explicit window bindings for inline HTML handlers
window.renderCartView = renderCartView;
window.updateCartQty = updateCartQty;
window.removeCartItem = removeCartItem;
window.clearCart = clearCart;
window.openClearCartModal = openClearCartModal;
window.closeClearCartModal = closeClearCartModal;
window.confirmClearCart = confirmClearCart;
window.handleClearCartOverlayClick = handleClearCartOverlayClick;
window.proceedToCheckout = proceedToCheckout;
window.toggleMobileMenu = toggleMobileMenu;





