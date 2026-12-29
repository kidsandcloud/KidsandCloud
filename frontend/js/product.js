/**
 * KidsandCloud — PRODUCT DETAIL PAGE LOGIC (js/product.js)
 * Manages Product View, Image Display, Size Options, Quantity Stepper,
 * Add to Cart & Buy Now redirects
 */

const ProductState = {
  products: [],
  categories: [],
  comboConfigs: [],
  selectedProduct: null,
  activeSizeOption: null,
  activeComboConfig: null,
  selectedComboVarieties: []
};

document.addEventListener('DOMContentLoaded', async () => {
  await loadProductPageData();
  updateCartBadge();
  updateWishlistBadge();
  setupSearchRedirect();
  syncNavAccountState();
});

function syncNavAccountState() {
  if (typeof syncGlobalGoogleAuthUI === 'function') {
    syncGlobalGoogleAuthUI();
  }
}

window.addEventListener('ik:products-updated', (e) => {
  if (e.detail && Array.isArray(e.detail)) {
    ProductState.products = e.detail.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    const urlParams = new URLSearchParams(window.location.search);
    const currentId = urlParams.get('id');
    if (currentId) {
      const updated = ProductState.products.find(p => p.id === currentId);
      if (updated) {
        renderProductDetail(updated);
      } else {
        renderProductNotFound();
      }
    }
  }
});


async function loadProductPageData() {
  const urlParams = new URLSearchParams(window.location.search);
  const prodId = urlParams.get('id');

  // 1. Instant Warm Start from IndexedDB / Memory (0ms initial render - zero layout shift)
  let initialProd = null;
  if (prodId && typeof Api !== 'undefined' && typeof Api.getCachedProductById === 'function') {
    try {
      initialProd = await Api.getCachedProductById(prodId);
    } catch (e) {}
  }
  if (!initialProd) {
    const cachedProds = JSON.parse(localStorage.getItem('ik_products') || '[]');
    if (cachedProds && cachedProds.length) {
      initialProd = prodId
        ? cachedProds.find(p => p.id === prodId)
        : cachedProds[0];
    }
  }

  const cachedCats = JSON.parse(localStorage.getItem('ik_categories') || '[]');
  const cachedCombos = JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');
  ProductState.comboConfigs = cachedCombos;
  ProductState.categories = cachedCats;

  if (initialProd && (!initialProd.status || initialProd.status.toLowerCase() !== 'inactive')) {
    ProductState.selectedProduct = initialProd;
    try {
      if (typeof Api !== 'undefined' && typeof Api.getCachedProducts === 'function') {
        const cp = await Api.getCachedProducts(false);
        if (cp && cp.length) ProductState.products = cp.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      }
    } catch(e) {}
    renderProductDetail(initialProd);
    renderRelatedProducts(initialProd);
  }

  // 2. High-speed single product network fetch (fast ~100KB payload instead of 8MB catalog)
  let specificProdPromise = null;
  if (prodId) {
    specificProdPromise = Api.getProductById(prodId).catch(() => null);
  }

  // 3. Parallel non-blocking auxiliary data fetch using Promise.allSettled
  const [prodsRes, catsRes, combosRes, shippingRes, specificProdRes] = await Promise.allSettled([
    Api.getProducts(),
    Api.getCategories(),
    Api.getComboConfigs(),
    (typeof Api.getShippingRules === 'function' ? Api.getShippingRules() : Promise.resolve([])),
    specificProdPromise || Promise.resolve(null)
  ]);

  const prods = prodsRes.status === 'fulfilled' ? prodsRes.value : [];
  const cats = catsRes.status === 'fulfilled' ? catsRes.value : [];
  const combos = combosRes.status === 'fulfilled' ? combosRes.value : [];
  const shippingRules = shippingRes.status === 'fulfilled' ? shippingRes.value : [];
  const specificProd = specificProdRes.status === 'fulfilled' ? specificProdRes.value : null;

  ProductState.products = (prods || []).filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
  ProductState.categories = cats || [];
  ProductState.comboConfigs = combos || [];
  ProductState.shippingRules = shippingRules || [];
  renderHeaderNavCategories();

  let prod = specificProd;
  if (!prod && prodId) {
    prod = ProductState.products.find(p => p.id === prodId);
  } else if (!prod && ProductState.products.length > 0) {
    prod = ProductState.products[0];
  }

  if (!prod || (prod && prod.status && prod.status.toLowerCase() === 'inactive')) {
    if (!initialProd) {
      renderProductNotFound();
    }
    return;
  }

  renderProductDetail(prod);
  renderRelatedProducts(prod);
  await loadAndRenderProductReviews(prod);
}

// Render dynamic categories in Header Nav & Left-side Mobile Drawer
function renderHeaderNavCategories() {
  if (typeof syncGlobalCategoryUI === 'function') {
    syncGlobalCategoryUI();
  }
}

// Render Main Product Detail View
function renderProductDetail(prod) {
  if (!ProductState.selectedProduct || ProductState.selectedProduct.id !== prod.id) {
    ProductState.selectedComboVarieties = [];
  }
  ProductState.selectedProduct = prod;
  const availableOptions = (prod.sizes && prod.sizes.length) ? prod.sizes : ((prod.weights && prod.weights.length) ? prod.weights : (prod.variants || []));
  const getOptStock = (opt) => (opt && opt.stock !== undefined && opt.stock !== null) ? Number(opt.stock) : Number(prod.stock !== undefined && prod.stock !== null ? prod.stock : 25);
  const firstInStock = availableOptions.find(o => getOptStock(o) > 0) || availableOptions[0];
  const initialOption = firstInStock || { size: 'Free Size', weight: 'Free Size', price: 999, originalPrice: 0, stock: getOptStock(null) };
  const initialStock = getOptStock(initialOption);
  ProductState.activeSizeOption = { ...initialOption, stock: initialStock };
  ProductState.activeWeightOption = ProductState.activeSizeOption;

  // Free shipping check for visual badge
  const rawRules = (Array.isArray(ProductState.shippingRules) && ProductState.shippingRules.length > 0)
    ? ProductState.shippingRules
    : JSON.parse(localStorage.getItem('ik_shipping_rules') || '[]');
  const rulesList = Array.isArray(rawRules) ? rawRules : [rawRules];
  const activeRules = rulesList.filter(r => r && r.enabled !== false);
  const initialPrice = initialOption.price || 0;
  const matchedRule = activeRules.find(r => {
    const isById = (r.mode === 'SPECIFIC_PRODUCT' || r.mode === 'PRODUCT' || r.mode === 'BOTH') &&
      Boolean(r.eligibleProductIds && r.eligibleProductIds.includes(prod.id));
    const isByPrice = (r.mode === 'CART_AMOUNT' || r.mode === 'ALL_INDIA' || r.mode === 'AMOUNT' || r.mode === 'BOTH') &&
      (r.minOrderAmount > 0 && initialPrice >= r.minOrderAmount);
    return r.mode === 'ALWAYS' || isById || isByPrice;
  });
  const ruleFee = matchedRule ? (matchedRule.shippingFee !== undefined && matchedRule.shippingFee !== null ? Number(matchedRule.shippingFee) : 0) : null;
  const isFreeDeliveryEligible = matchedRule && ruleFee === 0;
  const isDiscountedDeliveryEligible = matchedRule && ruleFee > 0;
  

  document.title = `${prod.name} — KidsandCloud`;

  // Meta Pixel: ViewContent
  try {
    if (typeof fbq === 'function') {
      fbq('track', 'ViewContent', {
        content_name: prod.name,
        content_category: prod.categoryName || prod.category || 'Baby & Mother Clothing',
        content_ids: [prod.id],
        content_type: 'product',
        value: initialOption.price || 0,
        currency: 'INR'
      });
    }
  } catch (e) {}

  const container = document.getElementById('productDetailContent');
  if (!container) return;

  const prodImg = prod.image || prod.imageUrl;
  let extraGallery = Array.isArray(prod.images) ? prod.images.slice() : null;
  if (!extraGallery) {
    extraGallery = [];
    try {
      const savedGal = JSON.parse(localStorage.getItem('kc_product_gallery_' + prod.id) || '[]');
      if (Array.isArray(savedGal) && savedGal.length) extraGallery = savedGal;
    } catch (e) {}
  }
  const allGalleryImgs = (prodImg ? [prodImg] : []).concat(extraGallery.filter(u => u && u !== prodImg));
  const galleryThumbsHtml = allGalleryImgs.length > 1
    ? `<div class="kc-gallery-thumbs" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;width:100%;max-width:450px;">${allGalleryImgs.map((u, idx) => `<img class="kc-gallery-thumb" src="${u}" onclick="var m=document.getElementById('detailMainImg');if(m)m.src=this.src;document.querySelectorAll('.kc-gallery-thumb').forEach(function(t){t.style.borderColor='#e5e7eb';});this.style.borderColor='#0f172a';" style="width:64px !important;height:80px !important;min-width:64px;max-width:64px;object-fit:cover;object-position:center top;border-radius:8px;border:2px solid ${idx===0?'#0f172a':'#e5e7eb'};cursor:pointer;display:inline-block;" alt="Thumbnail ${idx+1}">`).join('')}</div>`
    : '';
  const allOutOfStock = availableOptions.length > 0
    ? availableOptions.every(o => getOptStock(o) <= 0)
    : (Number(prod.stock !== undefined && prod.stock !== null ? prod.stock : 25) <= 0);
  const stockBadgeColor = initialStock === 1 ? '#ea580c' : (initialStock > 1 ? '#16a34a' : '#dc2626');
  const stockLabelText = initialStock === 1
    ? 'Hurry! Only 1 unit left'
    : (initialStock > 1 ? `In Stock (${initialStock} units available)` : 'Out of Stock');
  const detailMediaHtml = prodImg
    ? `<div style="position:relative;width:100%;"><img id="detailMainImg" src="${prodImg}" alt="${prod.name}" class="detail-product-img" decoding="async" fetchpriority="high" style="width:100%;display:block;${allOutOfStock ? 'filter:grayscale(35%);opacity:0.75;' : ''}" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg';">${allOutOfStock ? '<span style="position:absolute;top:14px;left:14px;background:#dc2626;color:#fff;font-weight:800;font-size:13px;padding:6px 14px;border-radius:8px;letter-spacing:0.04em;box-shadow:0 4px 12px rgba(220,38,38,0.35);">OUT OF STOCK</span>' : ''}</div>`
    : `<span>${(prod.emoji && prod.emoji !== '🥘' ? prod.emoji : '👶')}</span>`;

  container.innerHTML = `
    <div class="product-detail-view">
      <!-- Media Gallery -->
      <div class="detail-gallery">
        <div class="detail-main-display">
          ${detailMediaHtml}
        </div>
        ${galleryThumbsHtml}
      </div>

      <!-- Info Column -->
      <div class="detail-info">
        <div class="detail-breadcrumbs">
          <a href="/">Home</a> / 
          <a href="catalog.html?cat=${encodeURIComponent(prod.category || 'all')}">${prod.categoryName || 'Collections'}</a> / 
          <span>${prod.comboType || prod.name}</span>
        </div>

        <h1 class="detail-title">${prod.name}</h1>

        <style>
          .kc-mobile-break { display: none; }
          @media (max-width: 768px) { .kc-mobile-break { display: block; flex-basis: 100%; height: 0; } }
        </style>
        <div class="product-rating" id="topProductRatingRow" style="margin-bottom: 14px; cursor: pointer; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px;" onclick="scrollToReviewsSection()" title="Click to view verified customer reviews">
          <span class="stars" id="topRatingStars" style="font-size: 18px; color: #cbd5e1;">☆☆☆☆☆</span>
          <span style="font-weight: 700; font-size: 16px; display: none;" id="topRatingScore"></span>
          <span class="review-count" id="topRatingCount" style="color: #64748b; font-weight: 500;">No reviews yet</span>
          <span class="kc-mobile-break"></span>
          <span id="kcRotatingHighlightBadge" class="badge badge-success kc-fira-bold-italic" style="background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; font-size: 10.5px; padding: 3px 8px; white-space: nowrap;">100% Premium Cotton</span>
        </div>

        <div class="detail-stock-indicator" style="margin-bottom: 16px;">
          <span class="stock-dot" id="detailStockDot" style="background:${stockBadgeColor};"></span>
          <span id="detailStockText" style="font-weight:700 !important;color:${initialStock === 1 ? '#ea580c' : (initialStock > 1 ? '#0f172a' : '#dc2626')};">${stockLabelText}</span>
        </div>

        <!-- Size Selection -->
        <div style="margin-bottom: 24px;">
          <label style="font-size: 14px; font-weight: 700; display: block; margin-bottom: 8px;">
            Select Age / Size:
          </label>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            ${(prod.sizes || prod.weights || []).map((s, i) => {
              const sLabel = s.size || s.weight || '';
              const safeLabel = String(sLabel).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
              const sStock = getOptStock(s);
              const isSelected = (s === firstInStock);
              const isOos = sStock <= 0;
              return `
              <button class="weight-pill ${isSelected ? 'selected' : ''}" ${isOos ? 'disabled' : ''} style="padding: 8px 18px; font-size: 14px;${isOos ? ' opacity: 0.45 !important; cursor: not-allowed !important; text-decoration: line-through !important;' : ''}"
                onclick="setDetailSize('${safeLabel}', ${s.price}, ${s.originalPrice || 0}, this, ${sStock})">
                <strong>${sLabel}</strong> — ₹${s.price}${isOos ? ' (Out of Stock)' : ''}
              </button>
            `;
            }).join('')}
          </div>
        </div>

        <!-- Price Display -->
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap;">
          <span id="detailPriceDisplay" style="font-size: 28px; font-weight: 800; color: var(--primary-hover);">
            Rs. ${initialOption.price || 999}
          </span>
          <span id="detailOrigPriceDisplay" style="font-size: 16px; color: var(--text-light); text-decoration: line-through;">
            ${initialOption.originalPrice && initialOption.originalPrice > initialOption.price ? `Rs. ${initialOption.originalPrice}` : ''}
          </span>
          ${isFreeDeliveryEligible ? `<span class="badge" style="background:#f8fafc; color:#0f172a; font-size:12px; font-weight:700; padding:5px 12px; border-radius:999px; border:1px solid #cbd5e1; display:inline-flex; align-items:center; gap:5px;">🚚 FREE Delivery</span>` : (isDiscountedDeliveryEligible ? `<span class="badge" style="background:#fffbeb; color:#b45309; font-size:12px; font-weight:700; padding:5px 12px; border-radius:999px; border:1px solid #fde68a; display:inline-flex; align-items:center; gap:5px;">🚚 Rs. ${ruleFee} Delivery Offer</span>` : `<span id="detailSaveBadge" style="display: ${initialOption.originalPrice && initialOption.originalPrice > initialOption.price ? 'inline-block' : 'none'}; background: #dc2626; color: #ffffff; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 3px; letter-spacing: 0.03em; text-transform: uppercase;">${initialOption.originalPrice && initialOption.originalPrice > initialOption.price ? `SAVE ${Math.round(((initialOption.originalPrice - initialOption.price) / initialOption.originalPrice) * 100)}%` : ''}</span>`)}
        </div>
        ${(isFreeDeliveryEligible || isDiscountedDeliveryEligible) ? `<div style="margin-bottom: 10px;">
          <span id="detailSaveBadge" style="display: ${initialOption.originalPrice && initialOption.originalPrice > initialOption.price ? 'inline-block' : 'none'}; background: #dc2626; color: #ffffff; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 3px; letter-spacing: 0.03em; text-transform: uppercase;">
            ${initialOption.originalPrice && initialOption.originalPrice > initialOption.price ? `SAVE ${Math.round(((initialOption.originalPrice - initialOption.price) / initialOption.originalPrice) * 100)}%` : ''}
          </span>
        </div>` : ''}
        ${isFreeDeliveryEligible ? `<div style="font-size: 13px; color: #047857; font-weight: 600; margin-bottom: 20px; display: flex; align-items: center; gap: 6px;"><span>✓</span><span>Free Shipping Included across ${matchedRule?.stateScope === 'ALL' ? 'India' : (matchedRule?.stateScope || 'Tamil Nadu')}</span></div>` : (isDiscountedDeliveryEligible ? `<div style="font-size: 13px; color: #b45309; font-weight: 600; margin-bottom: 20px; display: flex; align-items: center; gap: 6px;"><span>✓</span><span>Special Rs. ${ruleFee} Delivery across ${matchedRule?.stateScope === 'ALL' ? 'India' : (matchedRule?.stateScope || 'Tamil Nadu')}</span></div>` : '')}

        <!-- Dynamic Combo Selection Box (Rendered synchronously to eliminate any popping or glitch) -->
        <div id="comboSelectionContainer">${renderProductComboSelectionHtml(prod)}</div>

        <!-- Quantity & CTA Buttons -->
        <div class="detail-cta-row" style="display: flex; gap: 14px; align-items: center; margin-bottom: 32px; flex-wrap: wrap;">
          <div class="qty-stepper">
            <button class="qty-btn" type="button" onclick="stepDetailQty(-1)">−</button>
            <input type="number" id="detailQtyInput" class="qty-input" value="1" min="1" max="25" readonly>
            <button class="qty-btn" type="button" onclick="stepDetailQty(1)">+</button>
          </div>

          <button class="btn btn-detail-cart btn-primary btn-lg" type="button" onclick="addDetailToCart(false)">
            <span>Add to Cart</span>
          </button>
          <button class="btn btn-detail-buy btn-accent btn-lg" type="button" onclick="addDetailToCart(true)">
            <span>Buy Now</span>
          </button>
        </div>

        <div style="border-top: 1px solid #e5e7eb; padding-top: 14px; margin-top: -12px; margin-bottom: 18px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span class="kc-alkatra-normal" style="font-size: 14px; font-weight: 600; color: #111827;">Guaranteed safe checkout:</span>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span style="border: 1px solid #e5e7eb; border-radius: 5px; padding: 4px 8px; background: #fff; display: inline-flex; align-items: center; height: 28px;" title="Visa">
              <svg width="34" height="12" viewBox="0 0 48 16" fill="none"><text x="2" y="13" fill="#1A1F71" font-family="Arial,sans-serif" font-weight="900" font-style="italic" font-size="14" letter-spacing="0.5">VISA</text></svg>
            </span>
            <span style="border: 1px solid #e5e7eb; border-radius: 5px; padding: 4px 8px; background: #fff; display: inline-flex; align-items: center; height: 28px;" title="Mastercard">
              <svg width="28" height="18" viewBox="0 0 36 22"><circle cx="13" cy="11" r="9" fill="#EB001B"/><circle cx="23" cy="11" r="9" fill="#F79E1B" fill-opacity="0.88"/></svg>
            </span>
            <span style="border: 1px solid #006fcf; border-radius: 5px; padding: 4px 8px; background: #006fcf; display: inline-flex; align-items: center; height: 28px;" title="American Express">
              <svg width="34" height="12" viewBox="0 0 48 16"><text x="3" y="12.5" fill="#FFFFFF" font-family="Arial,sans-serif" font-weight="900" font-size="11.5" letter-spacing="0.4">AMEX</text></svg>
            </span>
            <span style="border: 1px solid #e5e7eb; border-radius: 5px; padding: 4px 8px; background: #fff; display: inline-flex; align-items: center; height: 28px;" title="PayPal">
              <svg width="16" height="18" viewBox="0 0 24 24"><path d="M7.5 21H4.2a.7.7 0 0 1-.7-.8L6.2 3.8A1 1 0 0 1 7.2 3h6.4c3 0 5 1.5 4.5 4.4-.5 2.9-2.6 4.4-5.6 4.4H9.9L8.5 20.2a.7.7 0 0 1-.7.8z" fill="#003087"/><path d="M10.5 21H7.6a.6.6 0 0 1-.6-.7l1.8-11.2h4.2c2.5 0 4.2 1.2 3.8 3.6-.4 2.4-2.1 3.7-4.5 3.7h-1.8L9.8 20.4a.6.6 0 0 1-.6.6z" fill="#0079C1"/></svg>
            </span>
            <span style="border: 1px solid #e5e7eb; border-radius: 5px; padding: 4px 8px; background: #fff; display: inline-flex; align-items: center; height: 28px;" title="Discover">
              <svg width="42" height="14" viewBox="0 0 60 18"><text x="1" y="13" fill="#111827" font-family="Arial,sans-serif" font-weight="800" font-size="10">DISC</text><circle cx="33" cy="9.5" r="4" fill="#F97316"/><text x="38" y="13" fill="#111827" font-family="Arial,sans-serif" font-weight="800" font-size="10">VER</text></svg>
            </span>
          </div>
        </div>

        <div class="kc-wash-care-box" style="margin-top: 14px;">
          <div style="display: flex; border-bottom: 1px solid #e5e7eb; margin-bottom: 14px;">
            <button type="button" id="kcTabDetailsBtn" onclick="document.getElementById('kcTabDetailsPane').style.display='block';document.getElementById('kcTabCarePane').style.display='none';this.style.borderBottom='2px solid #111827';this.style.color='#111827';document.getElementById('kcTabCareBtn').style.borderBottom='2px solid transparent';document.getElementById('kcTabCareBtn').style.color='#64748b';" style="background: none; border: none; border-bottom: 2px solid #111827; padding: 10px 18px; font-size: 14px; font-weight: 700; color: #111827; cursor: pointer; text-decoration: underline; text-underline-offset: 4px;">Details</button>
            <button type="button" id="kcTabCareBtn" onclick="document.getElementById('kcTabDetailsPane').style.display='none';document.getElementById('kcTabCarePane').style.display='block';this.style.borderBottom='2px solid #111827';this.style.color='#111827';document.getElementById('kcTabDetailsBtn').style.borderBottom='2px solid transparent';document.getElementById('kcTabDetailsBtn').style.color='#64748b';" style="background: none; border: none; border-bottom: 2px solid transparent; padding: 10px 18px; font-size: 14px; font-weight: 700; color: #64748b; cursor: pointer; text-decoration: underline; text-underline-offset: 4px;">Wash &amp; Care</button>
          </div>
          <div id="kcTabDetailsPane" style="font-size: 14px; font-weight: 700; line-height: 1.7; color: #1e293b;">
            ${prod.description ? `<p class="detail-desc" style="margin: 0 0 10px; font-weight: 700;">${prod.description}</p>` : ''}
            <div style="font-size: 13.5px; font-weight: 700; line-height: 1.65; color: #334155;">
              ${(escapeHtml(prod.ingredients || '100% Pure organic cotton and skin-friendly baby-safe fabric with zero harmful chemicals.')).replace(/\n/g, '<br>')}
            </div>
          </div>
          <div id="kcTabCarePane" style="display: none;">
            <ul style="list-style: none; margin: 0; padding-left: 0; font-size: 13.5px; font-weight: 700 !important; line-height: 1.7; color: #111827;">
              <li style="font-weight: 700 !important;"><strong style="color: #000000; font-weight: 900; margin-right: 4px;">✓</strong> Gentle cold hand wash or delicate cycle with mild, baby-safe detergent.</li>
              <li style="font-weight: 700 !important;"><strong style="color: #000000; font-weight: 900; margin-right: 4px;">✓</strong> Do not bleach, soak harshly, or wring dry.</li>
              <li style="font-weight: 700 !important;"><strong style="color: #000000; font-weight: 900; margin-right: 4px;">✓</strong> Line dry in shade to preserve fabric softness and natural colour.</li>
              <li style="font-weight: 700 !important;"><strong style="color: #000000; font-weight: 900; margin-right: 4px;">✓</strong> Steam or warm iron on low heat from the reverse side.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  `;

  // Rotate product highlight badge every 4 seconds
  if (window._kcHighlightTimer) clearInterval(window._kcHighlightTimer);
  (function() {
    var phrases = [
      '100% Premium Cotton',
      'Made for Everyday Comfort',
      'Softness You Can Feel',
      'Naturally Breathable Fabric',
      'Comfort in Every Thread'
    ];
    window._kcHighlightTimer = setInterval(function() {
      var el = document.getElementById('kcRotatingHighlightBadge');
      if (!el) return;
      var current = el.textContent.trim();
      var others = phrases.filter(function(p) { return p !== current; });
      el.textContent = others[Math.floor(Math.random() * others.length)];
    }, 4000);
  })();

  // Combo selection is already triggered in renderProductDetail(prod)
  function syncMobileBreadcrumb() {
    try {
      var bc = document.querySelector('#productDetailContent .breadcrumb');
      if (!bc || !container) return;
      if (window.innerWidth <= 768) {
        if (bc.parentElement !== container) {
          bc.style.marginBottom = '10px';
          container.insertBefore(bc, container.firstElementChild);
        }
      }
    } catch (e) {}
  }
  syncMobileBreadcrumb();
  window.addEventListener('resize', syncMobileBreadcrumb);
}

function toggleIngredientsAccordion() {
  const accordion = document.getElementById('ingredientsAccordion');
  const icon = document.getElementById('ingredientsAccordionIcon');
  const header = document.getElementById('ingredientsAccordionHeader');
  if (!accordion) return;

  const isExpanded = accordion.classList.toggle('expanded');
  if (icon) {
    icon.textContent = isExpanded ? '−' : '+';
  }
  if (header) {
    header.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  }
}
window.toggleIngredientsAccordion = toggleIngredientsAccordion;

function setDetailSize(size, price, origPrice, elem, stock) {
  if (elem && elem.disabled) return;
  document.querySelectorAll('.detail-info .weight-pill').forEach(p => p.classList.remove('selected'));
  if (elem) elem.classList.add('selected');

  const parsedStock = (stock !== undefined && stock !== null) ? Number(stock) : 25;
  const option = { size, weight: size, price, originalPrice: origPrice, stock: parsedStock };
  ProductState.activeSizeOption = option;
  ProductState.activeWeightOption = option;

  const priceElem = document.getElementById('detailPriceDisplay');
  const origElem = document.getElementById('detailOrigPriceDisplay');
  const saveBadge = document.getElementById('detailSaveBadge');
  const stockText = document.getElementById('detailStockText');
  const stockDot = document.getElementById('detailStockDot');
  const qtyInput = document.getElementById('detailQtyInput');

  if (priceElem) priceElem.textContent = `Rs. ${price}`;
  if (origElem) origElem.textContent = (origPrice && origPrice > price) ? `Rs. ${origPrice}` : '';
  if (saveBadge) {
    if (origPrice && origPrice > price) {
      const pct = Math.round(((origPrice - price) / origPrice) * 100);
      saveBadge.textContent = `Save ${pct}%`;
      saveBadge.style.display = 'inline-block';
    } else {
      saveBadge.style.display = 'none';
    }
  }
  if (stockText) {
    stockText.textContent = parsedStock === 1
      ? 'Hurry! Only 1 unit left'
      : (parsedStock > 1 ? `In Stock (${parsedStock} units available)` : 'Out of Stock');
    stockText.style.fontWeight = '700';
    stockText.style.color = parsedStock === 1 ? '#ea580c' : (parsedStock > 1 ? '#0f172a' : '#dc2626');
  }
  if (stockDot) {
    stockDot.style.background = parsedStock === 1 ? '#ea580c' : (parsedStock > 1 ? '#16a34a' : '#dc2626');
  }
  if (qtyInput && parsedStock > 0 && parseInt(qtyInput.value, 10) > parsedStock) {
    qtyInput.value = parsedStock;
  }
}

function stepDetailQty(delta) {
  const input = document.getElementById('detailQtyInput');
  if (!input) return;
  const maxStock = (ProductState.activeSizeOption && ProductState.activeSizeOption.stock !== undefined)
    ? Math.min(25, Math.max(1, Number(ProductState.activeSizeOption.stock)))
    : 25;
  let val = parseInt(input.value) + delta;
  if (val < 1) val = 1;
  if (val > maxStock) val = maxStock;
  input.value = val;
}

// Add to Cart / Buy Now
function addDetailToCart(buyNow = false) {
  const prod = ProductState.selectedProduct;
  const allSizePills = document.querySelectorAll('.detail-info .weight-pill');
  const selectedSizePill = document.querySelector('.detail-info .weight-pill.selected:not(:disabled)');
  if (allSizePills.length > 0 && !selectedSizePill) {
    showToast('Please select an available size first.', 'warning');
    return;
  }
  const sizeOption = ProductState.activeSizeOption || ProductState.activeWeightOption;
  if (!prod || !sizeOption) {
    showToast('Please select a size first.', 'warning');
    return;
  }
  if (sizeOption.stock !== undefined && Number(sizeOption.stock) <= 0) {
    showToast('This size is currently out of stock.', 'warning');
    return;
  }

  // Validate Combo Selection if this product has an active combo config
  if (ProductState.activeComboConfig && ProductState.activeComboConfig.active !== false) {
    const limit = ProductState.activeComboConfig.selectionLimit || 4;
    const count = (ProductState.selectedComboVarieties || []).length;
    if (count !== limit) {
      const box = document.getElementById('comboSelectionBox');
      if (box) {
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        box.classList.add('combo-shake-error');
        setTimeout(() => box.classList.remove('combo-shake-error'), 800);
      }
      showToast(`Please choose all ${limit} varieties before proceeding (currently ${count}/${limit} selected).`, 'warning');
      return;
    }
  }

  const qty = parseInt(document.getElementById('detailQtyInput')?.value || 1);
  const sizeLabel = sizeOption.size || sizeOption.weight || 'Free Size';
  const selectedVarieties = (ProductState.activeComboConfig && ProductState.selectedComboVarieties)
    ? [...ProductState.selectedComboVarieties]
    : [];

  let cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  const existingIdx = cart.findIndex(
    item => item.id === prod.id &&
            ((item.size || item.weight) === sizeLabel) &&
            JSON.stringify(item.selectedVarieties || []) === JSON.stringify(selectedVarieties)
  );

  let imageSrc = prod.image || prod.imageUrl || null;
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    const liveProds = (typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null) ||
                      (typeof Api !== 'undefined' ? Api._memoryCache?.['products_active']?.data : null) ||
                      (typeof ProductState !== 'undefined' ? ProductState.products : null) || [];
    const liveMatch = (liveProds || []).find(p => p && (p.id === prod.id || (p.name && prod.name && p.name.trim().toLowerCase() === prod.name.trim().toLowerCase())));
    if (liveMatch && (liveMatch.image || liveMatch.imageUrl) && !(liveMatch.image || liveMatch.imageUrl).includes('placeholder-spice.svg')) {
      imageSrc = liveMatch.image || liveMatch.imageUrl;
    }
  }

  if (existingIdx >= 0) {
    cart[existingIdx].qty += qty;
  } else {
    cart.push({
      id: prod.id,
      name: prod.name,
      emoji: (prod.emoji && prod.emoji !== '🥘' ? prod.emoji : '👶'),
      image: imageSrc,
      size: sizeLabel,
      weight: sizeLabel,
      price: sizeOption.price,
      qty: qty,
      selectedVarieties: selectedVarieties
    });
  }

  saveCartSafely(cart);
  updateCartBadge();

  // Meta Pixel: AddToCart
  try {
    if (typeof fbq === 'function') {
      fbq('track', 'AddToCart', {
        content_name: prod.name,
        content_ids: [prod.id],
        content_type: 'product',
        value: sizeOption.price * qty,
        currency: 'INR'
      });
    }
  } catch (e) {}

  if (buyNow) {
    window.location.href = '/checkout.html';
  } else {
    showToast(`Added ${qty}x ${prod.name} (${sizeLabel}${selectedVarieties.length ? ' • ' + selectedVarieties.length + ' Varieties' : ''}) to your cart! 🛒`, 'success');
  }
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

// Render Related Products
function renderRelatedProducts(currentProd) {
  const container = document.getElementById('relatedProductsGrid');
  if (!container) return;

  const related = ProductState.products
    .filter(p => p.id !== currentProd.id && (p.category === currentProd.category || p.isBestseller))
    .slice(0, 4);

  if (related.length === 0) {
    container.parentElement.style.display = 'none';
    return;
  }

  container.innerHTML = related.map(prod => {
    const defaultSize = (prod.sizes || prod.weights || [{ price: 0 }])[0];
    const relImg = prod.image || prod.imageUrl;
    const mediaHtml = relImg
      ? `<img src="${relImg}" alt="${prod.name}" class="product-card-img" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg';">`
      : `<div class="product-emoji-icon" style="font-size: 64px;">${(prod.emoji && prod.emoji !== '🥘' ? prod.emoji : '👶')}</div>`;

    return `
      <div class="product-card" data-product-id="${prod.id}">
        <a href="product.html?id=${prod.id}" class="product-image-wrap" style="text-decoration: none;">
          ${mediaHtml}
        </a>
        <div class="product-content">
          <span class="product-category-label">${prod.comboType || prod.categoryName}</span>
          <h3 class="product-title">
            <a href="product.html?id=${prod.id}" style="color: inherit; text-decoration: none;">${prod.name}</a>
          </h3>
          <div class="product-rating">
            ${prod.reviewsCount > 0 ? `
              <span class="stars">${'★'.repeat(Math.round(prod.rating || 5))}${'☆'.repeat(5 - Math.round(prod.rating || 5))}</span>
              <span style="font-weight: 700;">${prod.rating}</span>
            ` : `
              <span class="stars" style="color: #cbd5e1;">☆☆☆☆☆</span>
              <span style="color: #94a3b8; font-size: 12px;">No reviews yet</span>
            `}
          </div>
          <div class="product-card-footer">
            <div class="price-box">
              <span class="price-current">₹${defaultSize.price}</span>
            </div>
            <a href="product.html?id=${prod.id}" class="btn btn-card-view btn-primary btn-sm" style="text-decoration: none;">
              View
            </a>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderProductNotFound() {
  const container = document.getElementById('productDetailContent');
  if (container) {
    container.innerHTML = `
      <div style="text-align: center; padding: 60px 20px; background: #fff; border-radius: var(--radius-lg); border: 1px solid var(--border-light);">
        <div style="font-size: 64px; margin-bottom: 16px;">🔍</div>
        <h2>Product Not Found</h2>
        <p style="color: var(--text-muted); margin: 8px 0 24px;">The baby or mother clothing product you are looking for does not exist or has been updated.</p>
        <a href="/catalog.html" class="btn btn-primary">Browse All Collections</a>
      </div>
    `;
  }
  const relatedGrid = document.getElementById('relatedProductsGrid');
  if (relatedGrid && relatedGrid.parentElement) {
    relatedGrid.parentElement.style.display = 'none';
  }
  const reviewsSec = document.getElementById('productReviewsSection');
  if (reviewsSec) {
    reviewsSec.style.display = 'none';
  }
}

function updateCartBadge() {
  const cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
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

// ==========================================
// CUSTOMER REVIEWS & FEEDBACK SYSTEM
// ==========================================

const REVIEWS_PER_PAGE = 2;

function toggleReviewsSection(forceState) {
  const section = document.getElementById('customerReviewsSection');
  const expanded = document.getElementById('reviewsExpandedContent');
  const bar = document.getElementById('reviewsCollapsedBar');
  const toggleBtn = document.getElementById('reviewsToggleBtn');
  const toggleSymbol = document.getElementById('reviewsToggleSymbol');
  const toggleText = document.getElementById('reviewsToggleText');
  if (!section || !expanded) return;

  const isCurrentlyOpen = expanded.style.display !== 'none';
  const shouldOpen = (forceState !== undefined) ? forceState : !isCurrentlyOpen;

  if (shouldOpen) {
    expanded.style.display = 'block';
    section.classList.remove('collapsed');
    section.classList.add('expanded');
    if (bar) bar.setAttribute('aria-expanded', 'true');
    if (toggleBtn) toggleBtn.classList.add('active');
    if (toggleSymbol) toggleSymbol.textContent = '−';
    if (toggleText) toggleText.textContent = 'Hide Reviews';
  } else {
    expanded.style.display = 'none';
    section.classList.add('collapsed');
    section.classList.remove('expanded');
    if (bar) bar.setAttribute('aria-expanded', 'false');
    if (toggleBtn) toggleBtn.classList.remove('active');
    if (toggleSymbol) toggleSymbol.textContent = '+';
    if (toggleText) toggleText.textContent = 'Read Reviews';
    if (bar) {
      const rect = bar.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight) {
        bar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }
}

function scrollToReviewsSection() {
  const section = document.getElementById('customerReviewsSection');
  if (section) {
    toggleReviewsSection(true);
    setTimeout(() => {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }
}

async function loadAndRenderProductReviews(prod) {
  if (!prod) return;
  const reviews = await Api.getProductReviews(prod.id);
  ProductState.reviews = reviews || [];
  ProductState.filteredReviews = [...ProductState.reviews];
  ProductState.reviewPage = 1;

  // Sync top rating score and bar badge
  updateTopRatingDisplay(prod, ProductState.reviews);

  renderReviewsSummaryCard(prod, ProductState.reviews);
  renderWriteReviewContainer(prod);
  renderCustomerReviewsList();
}

function updateTopRatingDisplay(prod, reviews) {
  const starsElem = document.getElementById('topRatingStars') || document.querySelector('.product-rating .stars');
  const scoreElem = document.getElementById('topRatingScore');
  const countElem = document.getElementById('topRatingCount');
  const barBadge = document.getElementById('reviewsBarRatingBadge');

  const validReviews = (reviews || []).filter(r => !r.hidden);
  const totalCount = validReviews.length;

  if (totalCount === 0) {
    if (starsElem) {
      starsElem.textContent = '☆☆☆☆☆';
      starsElem.style.color = '#cbd5e1';
    }
    if (scoreElem) {
      scoreElem.textContent = '';
      scoreElem.style.display = 'none';
    }
    if (countElem) {
      countElem.textContent = 'No reviews yet';
      countElem.style.color = '#64748b';
      countElem.style.fontWeight = '500';
    }
    if (barBadge) {
      barBadge.textContent = 'No reviews yet — Click + to add yours';
      barBadge.classList.add('badge-empty');
    }
    return;
  }

  const avg = (validReviews.reduce((s, r) => s + Number(r.rating || 5), 0) / totalCount).toFixed(1);
  const rounded = Math.round(Number(avg));

  if (starsElem) {
    starsElem.textContent = '★'.repeat(rounded) + '☆'.repeat(5 - rounded);
    starsElem.style.color = '#f39c12';
  }
  if (scoreElem) {
    scoreElem.style.display = 'inline';
    scoreElem.style.color = 'inherit';
    scoreElem.style.fontSize = '16px';
    scoreElem.textContent = avg;
  }
  if (countElem) {
    countElem.style.color = '';
    countElem.style.fontWeight = '';
    countElem.textContent = `(${totalCount} review${totalCount === 1 ? '' : 's'})`;
  }
  if (barBadge) {
    barBadge.textContent = `★ ${avg} (${totalCount} review${totalCount === 1 ? '' : 's'})`;
    barBadge.classList.remove('badge-empty');
  }
}

function renderReviewsSummaryCard(prod, reviews) {
  const container = document.getElementById('reviewsSummaryCard');
  if (!container) return;

  const validReviews = (reviews || []).filter(r => !r.hidden);

  // If NO reviews exist yet:
  if (validReviews.length === 0) {
    container.className = 'reviews-summary-card reviews-summary-card-empty';
    container.innerHTML = `
      <div class="reviews-empty-summary-wrap">
        <div class="empty-star-icon-box">⭐</div>
        <div class="empty-summary-details">
          <h3 class="empty-summary-title">No Customer Reviews Yet</h3>
          <p class="empty-summary-desc">There are no customer ratings or reviews for this clothing item yet. Be the first parent to share your fabric &amp; sizing experience!</p>
        </div>
        <div class="empty-summary-guarantee">
          <div class="trust-item">
            <span class="trust-icon">🌿</span>
            <div>
              <strong>100% Pure &amp; Organic Cotton</strong>
              <small>Crafted with 100% pure organic cotton for ultra-gentle baby skin comfort.</small>
            </div>
          </div>
          <div class="trust-item" style="margin-top: 8px;">
            <span class="trust-icon">💬</span>
            <div>
              <strong>Parent-Verified Comfort</strong>
              <small>Real feedback from loving parents &amp; mothers.</small>
            </div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  // If real reviews exist:
  container.className = 'reviews-summary-card';
  const totalReviews = validReviews.length;
  const avgRating = (validReviews.reduce((s, r) => s + Number(r.rating || 5), 0) / totalReviews).toFixed(1);
  const roundedAvg = Math.round(Number(avgRating));

  // Distribution counts
  const starCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  validReviews.forEach(r => {
    const rVal = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
    starCounts[rVal] = (starCounts[rVal] || 0) + 1;
  });

  const getPercent = (count) => Math.round((count / totalReviews) * 100);
  const highRatings = validReviews.filter(r => Number(r.rating || 0) >= 4).length;
  const recommendPercent = Math.round((highRatings / totalReviews) * 100);
  const starIcons = '★'.repeat(roundedAvg) + '☆'.repeat(5 - roundedAvg);

  container.innerHTML = `
    <div class="summary-left-col">
      <div class="rating-big-number">${avgRating}</div>
      <div class="rating-big-stars">${starIcons}</div>
      <div class="rating-verified-meta">
        <strong>${totalReviews} customer review${totalReviews === 1 ? '' : 's'}</strong>
        <span>Authentic parent feedback</span>
      </div>
      <div class="recommend-pill">
        <span>👍</span> <strong>${recommendPercent}%</strong> of parents recommend this clothing
      </div>
    </div>

    <div class="summary-mid-col">
      <div class="rating-bars-wrap">
        ${[5, 4, 3, 2, 1].map(star => {
          const pct = getPercent(starCounts[star] || 0);
          const count = starCounts[star] || 0;
          return `
            <div class="rating-bar-row">
              <span class="star-label">${star} ★</span>
              <div class="rating-bar-track">
                <div class="rating-bar-fill" style="width: ${pct}%"></div>
              </div>
              <span class="pct-label">${pct}% (${count})</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="summary-right-col">
      <div class="trust-highlights">
        <div class="trust-item">
          <span class="trust-icon">🌿</span>
          <div>
            <strong>100% Pure &amp; Organic Cotton</strong>
            <small>Chemical-free, baby-safe and hypoallergenic</small>
          </div>
        </div>
        <div class="trust-item">
          <span class="trust-icon">👶</span>
          <div>
            <strong>Baby-Safe Craftsmanship</strong>
            <small>Nickel-free snaps &amp; scratchless seams</small>
          </div>
        </div>
        <div class="trust-item">
          <span class="trust-icon">⭐</span>
          <div>
            <strong>Open Customer Reviews</strong>
            <small>Honest reviews from loving parents</small>
          </div>
        </div>
      </div>
    </div>
  `;

  // Rotate product highlight badge every 4 seconds
  if (window._kcHighlightTimer) clearInterval(window._kcHighlightTimer);
  (function() {
    var phrases = [
      '100% Premium Cotton',
      'Made for Everyday Comfort',
      'Softness You Can Feel',
      'Naturally Breathable Fabric',
      'Comfort in Every Thread'
    ];
    window._kcHighlightTimer = setInterval(function() {
      var el = document.getElementById('kcRotatingHighlightBadge');
      if (!el) return;
      var current = el.textContent.trim();
      var others = phrases.filter(function(p) { return p !== current; });
      el.textContent = others[Math.floor(Math.random() * others.length)];
    }, 4000);
  })();

  // Combo selection is already triggered in renderProductDetail(prod)
  function syncMobileBreadcrumb() {
    try {
      var bc = document.querySelector('#productDetailContent .breadcrumb');
      if (!bc || !container) return;
      if (window.innerWidth <= 768) {
        if (bc.parentElement !== container) {
          bc.style.marginBottom = '10px';
          container.insertBefore(bc, container.firstElementChild);
        }
      }
    } catch (e) {}
  }
  syncMobileBreadcrumb();
  window.addEventListener('resize', syncMobileBreadcrumb);
}

function renderWriteReviewContainer(prod) {
  const container = document.getElementById('writeReviewContainer');
  if (!container || !prod) return;

  const currentUser = Api.getCurrentUser();
  const defaultName = currentUser ? (currentUser.name || (currentUser.email ? currentUser.email.split('@')[0] : '')) : '';

  ProductState.selectedReviewRating = 5;

  container.innerHTML = `
    <!-- Top Action Banner to Expand / Deexpand Review Form -->
    <div class="write-review-toggle-bar">
      <div>
        <h3 style="font-size: 16.5px; font-weight: 700; color: #0f172a; margin: 0; display: flex; align-items: center; gap: 8px;">
          <span>✍️</span> Have you purchased this item?
        </h3>
        <p style="font-size: 13px; color: #64748b; margin: 4px 0 0;">Share fabric, softness &amp; sizing feedback to help other parents</p>
      </div>
      <button type="button" class="write-review-toggle-btn" id="btnToggleWriteReview" onclick="toggleWriteReviewForm()" aria-expanded="false">
        <span id="writeReviewToggleIcon" style="font-size: 18px; font-weight: 800; line-height: 1;">+</span>
        <span id="writeReviewToggleText">Write a Review</span>
      </button>
    </div>

    <!-- Collapsible Review Form Card (Hidden by default) -->
    <div class="review-form-card" id="reviewFormCard" style="display: none; animation: fadeInReview 0.3s ease-out;">
      <div class="review-form-header" style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div class="header-left">
          <div class="review-public-badge" style="background: #fff1f2; color: #e11d48; border: 1px solid #fecdd3; border-radius: 20px; padding: 4px 12px; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px;">
            <span>✍️</span>
            <span>Write a Review</span>
          </div>
          <h3 style="margin-top: 8px; font-size: 20px; color: #0f172a;">Share Your Experience with KidsandCloud</h3>
          <p style="color: #64748b; font-size: 13.5px; margin-top: 4px;">Tell other parents how the fabric softness, sizing, and comfort turned out. No account or login required!</p>
        </div>
        <button type="button" class="btn-close-review-form" onclick="toggleWriteReviewForm(false)" title="Close review form" style="background: #f1f5f9; border: 1px solid #e2e8f0; width: 34px; height: 34px; border-radius: 50%; font-size: 16px; color: #475569; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s ease;">✕</button>
      </div>

      <form id="productReviewForm" onsubmit="handleProductReviewSubmit(event)" novalidate>
        <!-- Anti-spam Honeypot Field (hidden for bots) -->
        <input type="text" id="reviewHpTrap" name="website_kidsandcloud_hp" style="display:none !important; position:absolute; left:-9999px;" tabindex="-1" autocomplete="off" />

        <div class="form-row review-form-top-row">
          <!-- Customer Name -->
          <div class="form-group review-name-group">
            <label class="form-label" for="reviewUserName">Your Name <span class="required">*</span></label>
            <input type="text" id="reviewUserName" class="form-control" 
              placeholder="e.g., Anitha Ramesh" 
              value="${escapeHtml(defaultName)}" 
              maxlength="50" required autocomplete="name" />
            <small class="form-hint">Displayed with your review</small>
          </div>

          <!-- Star Rating Picker -->
          <div class="form-group review-rating-group">
            <label class="form-label">Your Rating <span class="required">*</span></label>
            <input type="hidden" id="reviewRatingInput" value="5" />
            <div class="star-rating-picker" id="starRatingPicker">
              ${[1, 2, 3, 4, 5].map(star => `
                <button type="button" class="star-picker-btn active" 
                  data-star="${star}" 
                  onclick="selectStarRating(${star})" 
                  title="${star} Star${star > 1 ? 's' : ''}">★</button>
              `).join('')}
              <span class="star-picker-label" id="starPickerLabel">5.0 — Excellent!</span>
            </div>
          </div>
        </div>

        <!-- Review Text -->
        <div class="form-group">
          <label class="form-label" for="reviewComment">Review Text &amp; Fabric Notes <span class="required">*</span></label>
          <textarea id="reviewComment" class="form-control" rows="3" 
            placeholder="Share details about the fabric softness, sizing fit, baby comfort, wash care notes..." 
            required minlength="5" maxlength="1000"></textarea>
          <div class="form-textarea-footer">
            <small class="form-hint">Minimum 5 characters. Keep it clean and authentic.</small>
            <small class="char-counter" id="reviewCharCounter">0 / 1000</small>
          </div>
        </div>

        <div class="review-form-actions" style="display: flex; gap: 12px; align-items: center; margin-top: 14px;">
          <button type="submit" class="btn btn-primary btn-md" id="submitReviewBtn" style="background: linear-gradient(135deg, #fb7185 0%, #e11d48 100%); color: #fff; border: none; font-weight: 700; border-radius: 10px; padding: 10px 24px; box-shadow: 0 4px 14px rgba(244, 63, 94, 0.28);">
            <span>✨</span> Submit Review
          </button>
          <button type="button" class="btn btn-secondary btn-md" onclick="toggleWriteReviewForm(false)" style="border-radius: 10px; padding: 10px 20px;">
            Cancel
          </button>
        </div>
      </form>
    </div>
  `;

  // Live character counter
  const commentArea = document.getElementById('reviewComment');
  const counter = document.getElementById('reviewCharCounter');
  if (commentArea && counter) {
    commentArea.addEventListener('input', () => {
      const len = commentArea.value.length;
      counter.textContent = `${len} / 1000`;
      counter.style.color = len > 950 ? '#e74c3c' : 'var(--text-light)';
    });
  }
}

// Toggle Review Form Expand / De-expand
function toggleWriteReviewForm(forceOpen) {
  const formCard = document.getElementById('reviewFormCard');
  const toggleBtn = document.getElementById('btnToggleWriteReview');
  const toggleIcon = document.getElementById('writeReviewToggleIcon');
  const toggleText = document.getElementById('writeReviewToggleText');
  if (!formCard) return;

  const isCurrentlyOpen = formCard.style.display !== 'none';
  const shouldOpen = forceOpen !== undefined ? forceOpen : !isCurrentlyOpen;

  if (shouldOpen) {
    formCard.style.display = 'block';
    if (toggleIcon) toggleIcon.textContent = '−';
    if (toggleText) toggleText.textContent = 'Close Review';
    if (toggleBtn) {
      toggleBtn.classList.add('active');
      toggleBtn.setAttribute('aria-expanded', 'true');
    }
    const nameInput = document.getElementById('reviewUserName');
    if (nameInput) setTimeout(() => nameInput.focus(), 120);
  } else {
    formCard.style.display = 'none';
    if (toggleIcon) toggleIcon.textContent = '+';
    if (toggleText) toggleText.textContent = 'Write a Review';
    if (toggleBtn) {
      toggleBtn.classList.remove('active');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }
  }
}

function selectStarRating(rating) {
  ProductState.selectedReviewRating = rating;
  const input = document.getElementById('reviewRatingInput');
  if (input) input.value = rating;

  const buttons = document.querySelectorAll('#starRatingPicker .star-picker-btn');
  buttons.forEach(btn => {
    const starNum = Number(btn.getAttribute('data-star'));
    btn.classList.toggle('active', starNum <= rating);
  });

  const label = document.getElementById('starPickerLabel');
  const labels = {
    5: '5.0 — Excellent, ultra-soft & perfect fit!',
    4: '4.0 — Very good quality and comfort',
    3: '3.0 — Average, meets expectations',
    2: '2.0 — Needs improvement in sizing or fabric',
    1: '1.0 — Disappointed with product'
  };
  if (label) label.textContent = labels[rating] || `${rating}.0 Stars`;
}

async function handleProductReviewSubmit(event) {
  if (event) event.preventDefault();
  const prod = ProductState.selectedProduct;
  if (!prod) return;

  // 1. Anti-spam Honeypot Check
  const hp = document.getElementById('reviewHpTrap')?.value;
  if (hp && hp.trim().length > 0) {
    showToast('🎉 Thank you! Your review has been submitted.', 'success');
    return;
  }

  // 2. Anti-spam Rate Limiting (Cooldown: 20s)
  const lastSubmit = localStorage.getItem('ik_last_review_submit_time');
  const now = Date.now();
  if (lastSubmit && (now - Number(lastSubmit)) < 20000) {
    const waitSec = Math.ceil((20000 - (now - Number(lastSubmit))) / 1000);
    showToast(`Please wait ${waitSec} second${waitSec === 1 ? '' : 's'} before submitting another review.`, 'warning');
    return;
  }

  // 3. Extract and Validate Inputs
  const nameInput = document.getElementById('reviewUserName');
  const commentInput = document.getElementById('reviewComment');
  const ratingInput = document.getElementById('reviewRatingInput');

  const userName = (nameInput?.value || '').trim();
  const comment = (commentInput?.value || '').trim();
  const rating = Math.min(5, Math.max(1, parseInt(ratingInput?.value || '5', 10)));

  if (!userName || userName.length < 2) {
    showToast('Please enter your name (at least 2 characters).', 'warning');
    if (nameInput) nameInput.focus();
    return;
  }

  if (userName.length > 50) {
    showToast('Name must be 50 characters or fewer.', 'warning');
    if (nameInput) nameInput.focus();
    return;
  }

  // Anti-spam URL/script check on name
  const urlRegex = /(https?:\/\/|www\.|\.com|\.org|\.net|<script)/i;
  if (urlRegex.test(userName)) {
    showToast('Please enter a valid name without web links or symbols.', 'warning');
    if (nameInput) nameInput.focus();
    return;
  }

  if (!comment || comment.length < 5) {
    showToast('Please write a review of at least 5 characters.', 'warning');
    if (commentInput) commentInput.focus();
    return;
  }

  if (comment.length > 1000) {
    showToast('Review text must be 1000 characters or fewer.', 'warning');
    if (commentInput) commentInput.focus();
    return;
  }

  // Anti-spam keyword check on comment
  const spamRegex = /(https?:\/\/|www\.|buy\s+now|casino|crypto|viagra|whatsapp:?\s*\+|telegram)/i;
  if (spamRegex.test(comment)) {
    showToast('Links and promotional content are not permitted in reviews.', 'warning');
    return;
  }

  // Repeating character spam check
  if (/(.)\1{9,}/.test(comment)) {
    showToast('Please write a genuine, meaningful review.', 'warning');
    return;
  }

  // 4. Submit Review
  const submitBtn = document.getElementById('submitReviewBtn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>⏳</span> Submitting Review...';
  }

  const user = Api.getCurrentUser();
  const userEmail = user?.email || '';

  const newReview = {
    productId: prod.id,
    productName: prod.name,
    userName: userName,
    userEmail: userEmail,
    rating: rating,
    headline: comment.length > 50 ? comment.substring(0, 47) + '...' : comment,
    comment: comment,
    packSize: '',
    isVerifiedBuyer: false,
    helpfulCount: 0
  };

  try {
    await Api.saveProductReview(newReview);
    localStorage.setItem('ik_last_review_submit_time', String(Date.now()));
    showToast('🎉 Thank you! Your review has been submitted.', 'success');

    // Reset page to 1 so the newly submitted review shows at the top
    ProductState.reviewPage = 1;

    // Reload and re-render reviews
    await loadAndRenderProductReviews(prod);

    // Reset textarea
    if (commentInput) commentInput.value = '';
    const counter = document.getElementById('reviewCharCounter');
    if (counter) counter.textContent = '0 / 1000';
  } catch (err) {
    console.error('Failed to submit review:', err);
    showToast('Failed to save review. Please try again.', 'warning');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>✨</span> Submit Review';
    }
  }
}

function onReviewFilterChange() {
  const sortSelect = document.getElementById('reviewSortSelect');
  const ratingFilter = document.getElementById('reviewRatingFilter');

  const sortBy = sortSelect ? sortSelect.value : 'recent';
  const starFilter = ratingFilter ? ratingFilter.value : 'all';

  let list = [...(ProductState.reviews || [])];

  // Filter by star
  if (starFilter !== 'all') {
    const starNum = Number(starFilter);
    list = list.filter(r => Math.round(Number(r.rating || 5)) === starNum);
  }

  // Sort
  if (sortBy === 'recent') {
    list.sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));
  } else if (sortBy === 'highest') {
    list.sort((a, b) => (Number(b.rating || 5) - Number(a.rating || 5)) || (new Date(b.date) - new Date(a.date)));
  } else if (sortBy === 'helpful') {
    list.sort((a, b) => (Number(b.helpfulCount || 0) - Number(a.helpfulCount || 0)));
  }

  ProductState.filteredReviews = list;
  ProductState.reviewPage = 1; // Reset to page 1 on filter change
  renderCustomerReviewsList();
}

function renderCustomerReviewsList() {
  const container = document.getElementById('customerReviewsList');
  const countTag = document.getElementById('reviewsCountTag');
  const controlsRow = document.querySelector('.reviews-controls-row');
  const paginationWrap = document.getElementById('reviewsPaginationWrap');
  if (!container) return;

  const allReviews = ProductState.reviews || [];
  const reviews = ProductState.filteredReviews || [];
  const total = reviews.length;

  // If there are zero reviews for this product at all
  if (allReviews.length === 0) {
    if (controlsRow) controlsRow.style.display = 'none';
    if (paginationWrap) paginationWrap.innerHTML = '';
    if (countTag) countTag.textContent = '0 customer reviews';
    container.innerHTML = `
      <div class="empty-reviews-state">
        <span style="font-size: 44px;">🌸</span>
        <h4 style="margin: 10px 0 6px 0; color: #334155;">No Customer Reviews Yet</h4>
        <p style="color: #64748b; font-size: 14px; max-width: 480px; margin: 0 auto;">
          Be the first parent to share your experience with this organic cotton clothing!
        </p>
      </div>
    `;
    return;
  }

  // If reviews exist, make sure controls row is visible
  if (controlsRow) controlsRow.style.display = 'flex';

  if (total === 0) {
    if (paginationWrap) paginationWrap.innerHTML = '';
    if (countTag) countTag.innerHTML = `Showing <strong>0</strong> of ${allReviews.length} reviews`;
    container.innerHTML = `
      <div class="empty-reviews-state">
        <span style="font-size: 40px;">🔍</span>
        <h4>No reviews found matching this filter</h4>
        <p>Try switching to "All Star Ratings" to see all feedback from loving parents.</p>
        <button type="button" class="btn btn-secondary btn-sm" onclick="resetReviewFilters()">Reset Filters</button>
      </div>
    `;
    return;
  }

  // Pagination calculations: exactly 2 reviews per page!
  const totalPages = Math.max(1, Math.ceil(total / REVIEWS_PER_PAGE));
  if (!ProductState.reviewPage || ProductState.reviewPage < 1) {
    ProductState.reviewPage = 1;
  }
  if (ProductState.reviewPage > totalPages) {
    ProductState.reviewPage = totalPages;
  }

  const currentPage = ProductState.reviewPage;
  const startIdx = (currentPage - 1) * REVIEWS_PER_PAGE;
  const endIdx = startIdx + REVIEWS_PER_PAGE;
  const pageReviews = reviews.slice(startIdx, endIdx);

  if (countTag) {
    countTag.innerHTML = `Showing <strong>${startIdx + 1}–${Math.min(endIdx, total)}</strong> of <strong>${total}</strong> review${total === 1 ? '' : 's'}`;
  }

  container.innerHTML = pageReviews.map(rev => {
    const rating = Math.min(5, Math.max(1, Math.round(Number(rev.rating || 5))));
    const starStr = '★'.repeat(rating) + '☆'.repeat(5 - rating);
    const initials = (rev.userName || 'Customer')
      .split(' ')
      .map(n => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();

    const formattedDate = formatReviewDate(rev.date || rev.createdAt);
    const headline = rev.headline || rev.title || '';
    const comment = rev.comment || rev.body || '';

    return `
      <div class="customer-review-card" data-review-id="${rev.id}">
        <div class="review-card-header">
          <div class="reviewer-profile">
            <div class="reviewer-avatar">${initials}</div>
            <div class="reviewer-details">
              <div class="reviewer-name-row">
                <span class="reviewer-name">${escapeHtml(rev.userName || 'Customer')}</span>
                ${rev.isVerifiedBuyer ? `
                  <span class="verified-purchase-badge">
                    <span class="badge-icon">✓</span> Verified Buyer
                  </span>
                ` : `
                  <span class="community-review-badge">
                    <span class="badge-icon">💬</span> Verified Parent
                  </span>
                `}
              </div>
              <div class="review-sub-meta">
                <span class="review-date">${formattedDate}</span>
                ${rev.packSize ? `<span class="review-pack-pill">Pack: ${escapeHtml(rev.packSize)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="review-card-rating">
            <span class="review-stars">${starStr}</span>
            <span class="review-rating-score">${rating}.0</span>
          </div>
        </div>

        ${headline && headline !== comment ? `<h4 class="review-headline">${escapeHtml(headline)}</h4>` : ''}
        ${comment ? `<p class="review-comment-body">${escapeHtml(comment)}</p>` : ''}

        <div class="review-card-footer">
          <div class="helpful-vote-row">
            <span class="helpful-prompt">Was this review helpful?</span>
            <button type="button" class="helpful-btn" onclick="voteHelpful('${rev.id}', this)" id="voteBtn_${rev.id}">
              <span class="thumb-icon">👍</span> Helpful (<span class="vote-count">${rev.helpfulCount || 0}</span>)
            </button>
          </div>
          <div class="authentic-tag">
            <span>🌿</span> Parent Feedback
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Render Previous and Next pagination buttons
  if (paginationWrap) {
    paginationWrap.innerHTML = `
      <div class="reviews-pagination-bar">
        <button type="button" class="btn-review-nav" id="prevReviewBtn" 
          onclick="changeReviewPage(-1)" 
          ${currentPage <= 1 ? 'disabled' : ''} 
          aria-label="Previous 2 reviews">
          <span class="arrow">←</span> Previous
        </button>

        <div class="reviews-page-status">
          <span class="reviews-page-badge">Page <strong>${currentPage}</strong> of <strong>${totalPages}</strong></span>
          <span class="reviews-page-sub">Showing reviews ${startIdx + 1}–${Math.min(endIdx, total)} of ${total}</span>
        </div>

        <button type="button" class="btn-review-nav" id="nextReviewBtn" 
          onclick="changeReviewPage(1)" 
          ${currentPage >= totalPages ? 'disabled' : ''} 
          aria-label="Next 2 reviews">
          Next <span class="arrow">→</span>
        </button>
      </div>
    `;
  }
}

function changeReviewPage(delta) {
  const reviews = ProductState.filteredReviews || [];
  const total = reviews.length;
  const totalPages = Math.max(1, Math.ceil(total / REVIEWS_PER_PAGE));
  const newPage = (ProductState.reviewPage || 1) + delta;

  if (newPage >= 1 && newPage <= totalPages) {
    ProductState.reviewPage = newPage;
    renderCustomerReviewsList();
    const listElem = document.getElementById('customerReviewsList');
    if (listElem) {
      listElem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function resetReviewFilters() {
  const sortSelect = document.getElementById('reviewSortSelect');
  const ratingFilter = document.getElementById('reviewRatingFilter');
  if (sortSelect) sortSelect.value = 'recent';
  if (ratingFilter) ratingFilter.value = 'all';
  ProductState.reviewPage = 1;
  onReviewFilterChange();
}

async function voteHelpful(reviewId, btnEl) {
  if (!reviewId || !btnEl) return;
  if (btnEl.classList.contains('voted')) {
    showToast('You already voted this review as helpful!', 'info');
    return;
  }

  btnEl.classList.add('voted');
  const newCount = await Api.voteReviewHelpful(reviewId);
  const countSpan = btnEl.querySelector('.vote-count');
  if (countSpan && newCount !== false) {
    countSpan.textContent = newCount;
  }
  showToast('Thanks for your feedback!', 'success');
}

function formatReviewDate(dateStr) {
  if (!dateStr) return 'Recently';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch (e) {
    return dateStr;
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}







// ===================== DYNAMIC COMBO SELECTION LOGIC =====================
function renderProductComboSelectionHtml(prod) {
  if (!prod) return '';
  const combos = (ProductState.comboConfigs && ProductState.comboConfigs.length)
    ? ProductState.comboConfigs
    : JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');

  const config = combos.find(c => (c.productId === prod.id || c.productId === String(prod.id)) && c.active !== false);
  if (!config || !config.varieties || config.varieties.length === 0) {
    ProductState.activeComboConfig = null;
    return '';
  }

  ProductState.activeComboConfig = config;
  const limit = config.selectionLimit || 4;
  const selected = ProductState.selectedComboVarieties || [];

  return `
    <div class="combo-selection-box" id="comboSelectionBox">
      <div class="combo-selection-top">
        <div class="combo-title-wrap">
          <h3 class="combo-title">Customize Your Mom & Baby Matching Combo</h3>
          <p class="combo-subtitle">${escapeHtml(config.instructions || `Choose any ${limit} varieties of your choice`)}</p>
        </div>
        <div class="combo-counter-pill ${selected.length === limit ? 'completed' : ''}" id="comboCounterPill">
          <span id="comboCounterText">${selected.length === limit ? `${selected.length} / ${limit} Selected (Ready)` : `${selected.length} / ${limit} Selected`}</span>
        </div>
      </div>

      <div class="combo-varieties-grid" id="comboVarietiesGrid">
        ${config.varieties.map((v, i) => {
          const isChecked = selected.includes(v);
          return `
            <label class="combo-variety-card ${isChecked ? 'selected' : ''}" id="variety-card-${i}">
              <input type="checkbox" class="combo-variety-check" value="${escapeHtml(v)}" ${isChecked ? 'checked' : ''} onchange="onComboVarietyChange(this, ${limit}, ${i})">
              <span class="combo-variety-label">${escapeHtml(v)}</span>
            </label>
          `;
        }).join('')}
      </div>

      <div class="combo-status-note ${selected.length === limit ? 'ready' : ''}" id="comboStatusNote">
        <span>${selected.length === limit ? `All ${limit} varieties selected! You can now add to cart.` : `Please choose <strong>${limit - selected.length}</strong> more ${limit - selected.length === 1 ? 'variety' : 'varieties'} to complete your combo pack.`}</span>
      </div>
    </div>
  `;
}

async function setupProductComboSelection(prod) {
  if (!prod) return;
  const container = document.getElementById('comboSelectionContainer');
  if (!container) return;

  // If already rendered synchronously, no layout work needed
  if (document.getElementById('comboSelectionBox')) return;

  try {
    const config = await Api.getComboConfigByProduct(prod.id);
    if (config && config.active !== false && config.varieties && config.varieties.length > 0) {
      ProductState.activeComboConfig = config;
      container.innerHTML = renderProductComboSelectionHtml(prod);
    }
  } catch (err) {
    console.error('Failed to load combo config for product:', err);
  }
}

function onComboVarietyChange(checkbox, limit, index) {
  const card = document.getElementById(`variety-card-${index}`);
  const val = checkbox.value;

  if (checkbox.checked) {
    if (ProductState.selectedComboVarieties.length >= limit) {
      checkbox.checked = false;
      showToast(`You can choose up to ${limit} varieties for this combo pack. Please uncheck one to change your selection.`, 'warning');
      const pill = document.getElementById('comboCounterPill');
      if (pill) {
        pill.style.transform = 'scale(1.1)';
        setTimeout(() => { if (pill) pill.style.transform = 'scale(1)'; }, 200);
      }
      return;
    }
    ProductState.selectedComboVarieties.push(val);
    if (card) card.classList.add('selected');
  } else {
    ProductState.selectedComboVarieties = ProductState.selectedComboVarieties.filter(v => v !== val);
    if (card) card.classList.remove('selected');
  }

  updateComboSelectionUI(limit);
}

function updateComboSelectionUI(limit) {
  const count = (ProductState.selectedComboVarieties || []).length;
  const pill = document.getElementById('comboCounterPill');
  const counterText = document.getElementById('comboCounterText');
  const note = document.getElementById('comboStatusNote');

  if (pill && counterText) {
    if (count === limit) {
      pill.classList.add('completed');
      counterText.innerHTML = `${count} / ${limit} Selected (Ready)`;
    } else {
      pill.classList.remove('completed');
      counterText.textContent = `${count} / ${limit} Selected`;
    }
  }

  if (note) {
    if (count === limit) {
      note.className = 'combo-status-note ready';
      note.innerHTML = `<span>All ${limit} varieties selected! You can now add to cart.</span>`;
    } else {
      note.className = 'combo-status-note';
      const remaining = limit - count;
      note.innerHTML = `<span>Please choose <strong>${remaining}</strong> more ${remaining === 1 ? 'variety' : 'varieties'} to complete your combo pack.</span>`;
    }
  }
}

window.onComboVarietyChange = onComboVarietyChange;
window.renderProductComboSelectionHtml = renderProductComboSelectionHtml;
window.setupProductComboSelection = setupProductComboSelection;
