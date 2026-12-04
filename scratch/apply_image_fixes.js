const fs = require('fs');
const path = require('path');

function safeReplace(filePath, target, replacement) {
  let content = fs.readFileSync(filePath, 'utf8');
  const normalizedContent = content.replace(/\r\n/g, '\n');
  const normalizedTarget = target.replace(/\r\n/g, '\n');
  const normalizedReplacement = replacement.replace(/\r\n/g, '\n');
  if (normalizedContent.includes(normalizedReplacement)) {
    console.log(`Already applied in ${filePath}`);
    return;
  }
  if (!normalizedContent.includes(normalizedTarget)) {
    console.error(`Target not found in ${filePath}!`);
    console.error('Target preview:', normalizedTarget.substring(0, 100));
    process.exit(1);
  }
  const isCrlf = content.includes('\r\n');
  const updatedNormalized = normalizedContent.replace(normalizedTarget, normalizedReplacement);
  const finalContent = isCrlf ? updatedNormalized.replace(/\n/g, '\r\n') : updatedNormalized;
  fs.writeFileSync(filePath, finalContent, 'utf8');
  console.log(`Updated ${filePath}`);
}

function updatePairedFiles(relPath, target, replacement) {
  const file1 = path.resolve(__dirname, '..', relPath);
  const file2 = path.resolve(__dirname, '..', 'frontend', relPath);
  safeReplace(file1, target, replacement);
  if (fs.existsSync(file2)) {
    safeReplace(file2, target, replacement);
  }
}

// 1. Update cart-drawer.js
console.log('--- Updating cart-drawer.js ---');
const cartDrawerTarget1 = `    try {
      const rawSession = sessionStorage.getItem('ik_cache_products');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length) return parsed.data;
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}`;

const cartDrawerRepl1 = `    try {
      const rawSession = sessionStorage.getItem('ik_cache_products_active') || sessionStorage.getItem('ik_cache_products');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length) return parsed.data;
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}`;
updatePairedFiles('js/cart-drawer.js', cartDrawerTarget1, cartDrawerRepl1);

const cartDrawerTarget2 = `    body.innerHTML = cart.map((item, idx) => {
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
        imgSrc = '/assets/images/ilampiraikitchens.png';
      }`;

const cartDrawerRepl2 = `    body.innerHTML = cart.map((item, idx) => {
      if (!item) return '';
      const isRealImage = function (url) {
        return typeof url === 'string' &&
          url.trim().length > 0 &&
          !url.includes('placeholder-spice.svg') &&
          !url.includes('data:image/svg+xml') &&
          !url.includes('ilampiraikitchens.png');
      };
      const staticImg = (item.id && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[item.id]) ||
                        (item.name && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[item.name.trim().toLowerCase()]);
      const prodMatch = cachedProds.find(p => p && (
        (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
        (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
      ));
      let imgSrc = null;
      if (prodMatch && isRealImage(prodMatch.image || prodMatch.imageUrl)) {
        imgSrc = prodMatch.image || prodMatch.imageUrl;
      } else if (isRealImage(item.image || item.imageUrl)) {
        imgSrc = item.image || item.imageUrl;
      } else if (isRealImage(staticImg)) {
        imgSrc = staticImg;
      } else {
        imgSrc = '/assets/images/ilampiraikitchens.png';
      }`;
updatePairedFiles('js/cart-drawer.js', cartDrawerTarget2, cartDrawerRepl2);

const cartDrawerTarget3 = `      initCartDrawerDOM();

      const overlay = document.getElementById('cartDrawerOverlay');`;

const cartDrawerRepl3 = `      initCartDrawerDOM();

      if (typeof Api !== 'undefined' && typeof Api.getProducts === 'function') {
        const mem = typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null;
        if (!mem || !mem.length) {
          Api.getProducts().catch(() => {});
        }
      }

      const overlay = document.getElementById('cartDrawerOverlay');`;
updatePairedFiles('js/cart-drawer.js', cartDrawerTarget3, cartDrawerRepl3);

console.log('--- Updating checkout.js ---');
// 2. Update checkout.js
const checkoutTarget1 = `    try {
      const rawSession = sessionStorage.getItem('ik_cache_products');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length) return parsed.data;
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}`;

const checkoutRepl1 = `    try {
      const rawSession = sessionStorage.getItem('ik_cache_products_active') || sessionStorage.getItem('ik_cache_products');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length) return parsed.data;
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}`;
updatePairedFiles('js/checkout.js', checkoutTarget1, checkoutRepl1);

const checkoutTarget2 = `window.addEventListener('ik:cart-updated', (e) => {
  CheckoutState.cart = (e.detail && e.detail.cart) ? e.detail.cart : JSON.parse(localStorage.getItem('ik_cart') || '[]');
  renderCheckoutSummary();
  updateCartBadge();
});`;

const checkoutRepl2 = `window.addEventListener('ik:cart-updated', (e) => {
  CheckoutState.cart = (e.detail && e.detail.cart) ? e.detail.cart : JSON.parse(localStorage.getItem('ik_cart') || '[]');
  renderCheckoutSummary();
  updateCartBadge();
});

window.addEventListener('ik:products-updated', (e) => {
  if (e.detail && Array.isArray(e.detail) && e.detail.length) {
    CheckoutState.products = e.detail;
  }
  renderCheckoutSummary();
});`;
updatePairedFiles('js/checkout.js', checkoutTarget2, checkoutRepl2);

const checkoutTarget3 = `  try {
    const [zonesRes, rulesRes, couponsRes, catsRes] = await Promise.allSettled([
      Api.getShippingZones(),
      Api.getShippingRules(),
      Api.getCoupons(),
      Api.getCategories()
    ]);
    if (zonesRes.status === 'fulfilled') CheckoutState.shippingZones = zonesRes.value || [];
    if (rulesRes.status === 'fulfilled') CheckoutState.shippingRules = rulesRes.value || [];
    if (couponsRes.status === 'fulfilled') CheckoutState.coupons = couponsRes.value || [];
    if (catsRes.status === 'fulfilled') CheckoutState.categories = catsRes.value || [];
  } catch (err) {
    console.warn('[Checkout] Background fetch error:', err);
  }`;

const checkoutRepl3 = `  try {
    const [zonesRes, rulesRes, couponsRes, catsRes, prodsRes] = await Promise.allSettled([
      Api.getShippingZones(),
      Api.getShippingRules(),
      Api.getCoupons(),
      Api.getCategories(),
      Api.getProducts()
    ]);
    if (zonesRes.status === 'fulfilled') CheckoutState.shippingZones = zonesRes.value || [];
    if (rulesRes.status === 'fulfilled') CheckoutState.shippingRules = rulesRes.value || [];
    if (couponsRes.status === 'fulfilled') CheckoutState.coupons = couponsRes.value || [];
    if (catsRes.status === 'fulfilled') CheckoutState.categories = catsRes.value || [];
    if (prodsRes && prodsRes.status === 'fulfilled') {
      CheckoutState.products = prodsRes.value || [];
      renderCheckoutSummary();
    }
  } catch (err) {
    console.warn('[Checkout] Background fetch error:', err);
  }`;
updatePairedFiles('js/checkout.js', checkoutTarget3, checkoutRepl3);

const checkoutTarget4 = `      const isRealImg = function (url) {
        return typeof url === 'string' &&
          url.trim().length > 0 &&
          !url.includes('placeholder-spice.svg') &&
          !url.includes('data:image/svg+xml');
      };

      summaryElem.innerHTML = CheckoutState.cart.map((item, idx) => {
        const prodMatch = (cachedProds || []).find(p => p && (
          (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
          (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
        ));
        const finalImg = (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl) ? (prodMatch.image || prodMatch.imageUrl) : null) ||
                         (isRealImg(item.image || item.imageUrl) ? (item.image || item.imageUrl) : null) ||
                         'assets/images/ilampiraikitchens.png';`;

const checkoutRepl4 = `      const isRealImg = function (url) {
        return typeof url === 'string' &&
          url.trim().length > 0 &&
          !url.includes('placeholder-spice.svg') &&
          !url.includes('data:image/svg+xml') &&
          !url.includes('ilampiraikitchens.png');
      };

      summaryElem.innerHTML = CheckoutState.cart.map((item, idx) => {
        const staticImg = (item.id && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[item.id]) ||
                          (item.name && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[item.name.trim().toLowerCase()]);
        const prodMatch = (cachedProds || []).find(p => p && (
          (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
          (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
        ));
        const finalImg = (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl) ? (prodMatch.image || prodMatch.imageUrl) : null) ||
                         (isRealImg(item.image || item.imageUrl) ? (item.image || item.imageUrl) : null) ||
                         (isRealImg(staticImg) ? staticImg : null) ||
                         'assets/images/ilampiraikitchens.png';`;
updatePairedFiles('js/checkout.js', checkoutTarget4, checkoutRepl4);

console.log('--- Updating cart.js ---');
// 3. Update cart.js
const cartTarget1 = `    try {
      const rawSession = sessionStorage.getItem('ik_cache_products');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length) return parsed.data;
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}`;

const cartRepl1 = `    try {
      const rawSession = sessionStorage.getItem('ik_cache_products_active') || sessionStorage.getItem('ik_cache_products');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length) return parsed.data;
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}`;
updatePairedFiles('js/cart.js', cartTarget1, cartRepl1);

const cartTarget2 = `    const isRealImg = function (url) {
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
        imgSrc = 'assets/images/ilampiraikitchens.png';
      }`;

const cartRepl2 = `    const isRealImg = function (url) {
      return typeof url === 'string' &&
        url.trim().length > 0 &&
        !url.includes('placeholder-spice.svg') &&
        !url.includes('data:image/svg+xml') &&
        !url.includes('ilampiraikitchens.png');
    };

    const activeProds = getLiveProductList();

    cartTableBody.innerHTML = CartState.cart.map((item, idx) => {
      const staticImg = (item.id && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[item.id]) ||
                        (item.name && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[item.name.trim().toLowerCase()]);
      const prodMatch = (activeProds || []).find(p => p && (
        (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
        (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
      ));

      let imgSrc = null;
      if (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl)) {
        imgSrc = prodMatch.image || prodMatch.imageUrl;
      } else if (isRealImg(item.image || item.imageUrl)) {
        imgSrc = item.image || item.imageUrl;
      } else if (isRealImg(staticImg)) {
        imgSrc = staticImg;
      } else {
        imgSrc = 'assets/images/ilampiraikitchens.png';
      }`;
updatePairedFiles('js/cart.js', cartTarget2, cartRepl2);

const cartTarget3 = `const CartState = {
  cart: JSON.parse(localStorage.getItem('ik_cart') || '[]'),
  categories: []
};`;

const cartRepl3 = `const CartState = {
  cart: JSON.parse(localStorage.getItem('ik_cart') || '[]'),
  categories: []
};

window.addEventListener('ik:cart-updated', (e) => {
  CartState.cart = (e.detail && e.detail.cart) ? e.detail.cart : JSON.parse(localStorage.getItem('ik_cart') || '[]');
  renderCartView();
  updateCartBadge();
});

window.addEventListener('ik:products-updated', (e) => {
  renderCartView();
});`;
updatePairedFiles('js/cart.js', cartTarget3, cartRepl3);

const cartTarget4 = `async function loadCartPageData() {
  try {
    CartState.categories = await Api.getCategories();
    renderHeaderNavCategories();
  } catch (e) {
    console.warn('Failed to load categories for nav:', e);
  }
}`;

const cartRepl4 = `async function loadCartPageData() {
  try {
    CartState.categories = await Api.getCategories();
    renderHeaderNavCategories();
  } catch (e) {
    console.warn('Failed to load categories for nav:', e);
  }
  if (typeof Api !== 'undefined' && typeof Api.getProducts === 'function') {
    Api.getProducts().then(() => renderCartView()).catch(() => {});
  }
}`;
updatePairedFiles('js/cart.js', cartTarget4, cartRepl4);

console.log('--- Updating saveCartSafely in cart.js, catalog.js, main.js, product.js ---');
// 4. Update saveCartSafely across files
const saveCartSafelyTarget = `function saveCartSafely(cart) {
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
}`;

const saveCartSafelyRepl = `function saveCartSafely(cart) {
  try {
    localStorage.setItem('ik_cart', JSON.stringify(cart));
  } catch (err) {
    console.warn('LocalStorage error, saving lightweight cart:', err);
    try {
      const light = cart.map(item => {
        let cleanImg = item.image;
        if (typeof cleanImg === 'string' && cleanImg.startsWith('data:') && cleanImg.length > 5000) {
          cleanImg = (item.id && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[item.id]) ||
                     (item.name && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[item.name.trim().toLowerCase()]) ||
                     null;
        }
        return { ...item, image: cleanImg };
      });
      localStorage.setItem('ik_cart', JSON.stringify(light));
    } catch (e) {
      console.error('Failed to save cart:', e);
    }
  }
}`;

updatePairedFiles('js/cart.js', saveCartSafelyTarget, saveCartSafelyRepl);
updatePairedFiles('js/catalog.js', saveCartSafelyTarget, saveCartSafelyRepl);
updatePairedFiles('js/main.js', saveCartSafelyTarget, saveCartSafelyRepl);
updatePairedFiles('js/product.js', saveCartSafelyTarget, saveCartSafelyRepl);

console.log('--- Updating addToCart image fallback in catalog.js, main.js, product.js ---');
// 5. Update addToCart in catalog.js
const catalogAddTarget = `  let imageSrc = product.image || product.imageUrl || null;
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    const liveProds = (typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null) ||
                      (typeof Api !== 'undefined' ? Api._memoryCache?.['products_active']?.data : null) ||
                      (typeof MainState !== 'undefined' ? MainState.products : null) ||
                      (typeof CatalogState !== 'undefined' ? CatalogState.products : null) || [];
    const liveMatch = (liveProds || []).find(p => p && (p.id === product.id || (p.name && product.name && p.name.trim().toLowerCase() === product.name.trim().toLowerCase())));
    if (liveMatch && (liveMatch.image || liveMatch.imageUrl) && !(liveMatch.image || liveMatch.imageUrl).includes('placeholder-spice.svg')) {
      imageSrc = liveMatch.image || liveMatch.imageUrl;
    }
  }`;

const catalogAddRepl = `  let imageSrc = product.image || product.imageUrl || null;
  const staticFallback = (product.id && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[product.id]) ||
                         (product.name && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[product.name.trim().toLowerCase()]);
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    if (staticFallback) {
      imageSrc = staticFallback;
    } else {
      const liveProds = (typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null) ||
                        (typeof Api !== 'undefined' ? Api._memoryCache?.['products_active']?.data : null) ||
                        (typeof MainState !== 'undefined' ? MainState.products : null) ||
                        (typeof CatalogState !== 'undefined' ? CatalogState.products : null) || [];
      const liveMatch = (liveProds || []).find(p => p && (p.id === product.id || (p.name && product.name && p.name.trim().toLowerCase() === product.name.trim().toLowerCase())));
      if (liveMatch && (liveMatch.image || liveMatch.imageUrl) && !(liveMatch.image || liveMatch.imageUrl).includes('placeholder-spice.svg')) {
        imageSrc = liveMatch.image || liveMatch.imageUrl;
      }
    }
  }`;
updatePairedFiles('js/catalog.js', catalogAddTarget, catalogAddRepl);

// 6. Update addToCart in main.js
const mainAddTarget = `  let imageSrc = product.image || product.imageUrl || null;
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    const liveProds = (typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null) ||
                      (typeof Api !== 'undefined' ? Api._memoryCache?.['products_active']?.data : null) ||
                      (typeof MainState !== 'undefined' ? MainState.products : null) ||
                      (typeof CatalogState !== 'undefined' ? CatalogState.products : null) || [];
    const liveMatch = (liveProds || []).find(p => p && (p.id === product.id || (p.name && product.name && p.name.trim().toLowerCase() === product.name.trim().toLowerCase())));
    if (liveMatch && (liveMatch.image || liveMatch.imageUrl) && !(liveMatch.image || liveMatch.imageUrl).includes('placeholder-spice.svg')) {
      imageSrc = liveMatch.image || liveMatch.imageUrl;
    }
  }`;
updatePairedFiles('js/main.js', mainAddTarget, catalogAddRepl);

// 7. Update addToCart in product.js
const productAddTarget = `  let imageSrc = prod.image || prod.imageUrl || null;
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    const liveProds = (typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null) ||
                      (typeof Api !== 'undefined' ? Api._memoryCache?.['products_active']?.data : null) ||
                      (typeof ProductState !== 'undefined' ? ProductState.products : null) || [];
    const liveMatch = (liveProds || []).find(p => p && (p.id === prod.id || (p.name && prod.name && p.name.trim().toLowerCase() === prod.name.trim().toLowerCase())));
    if (liveMatch && (liveMatch.image || liveMatch.imageUrl) && !(liveMatch.image || liveMatch.imageUrl).includes('placeholder-spice.svg')) {
      imageSrc = liveMatch.image || liveMatch.imageUrl;
    }
  }`;

const productAddRepl = `  let imageSrc = prod.image || prod.imageUrl || null;
  const staticFallback = (prod.id && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[prod.id]) ||
                         (prod.name && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[prod.name.trim().toLowerCase()]);
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    if (staticFallback) {
      imageSrc = staticFallback;
    } else {
      const liveProds = (typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null) ||
                        (typeof Api !== 'undefined' ? Api._memoryCache?.['products_active']?.data : null) ||
                        (typeof ProductState !== 'undefined' ? ProductState.products : null) || [];
      const liveMatch = (liveProds || []).find(p => p && (p.id === prod.id || (p.name && prod.name && p.name.trim().toLowerCase() === prod.name.trim().toLowerCase())));
      if (liveMatch && (liveMatch.image || liveMatch.imageUrl) && !(liveMatch.image || liveMatch.imageUrl).includes('placeholder-spice.svg')) {
        imageSrc = liveMatch.image || liveMatch.imageUrl;
      }
    }
  }`;
updatePairedFiles('js/product.js', productAddTarget, productAddRepl);

console.log('ALL EDITS APPLIED SUCCESSFULLY!');
