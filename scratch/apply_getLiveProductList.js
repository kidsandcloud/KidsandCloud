const fs = require('fs');

console.log('--- Applying getLiveProductList across all cart & checkout files ---');

function safeReplace(content, searchPattern, replacement) {
  if (content.includes(searchPattern)) {
    return content.replace(searchPattern, replacement);
  }
  const isCrlf = content.includes('\r\n');
  const normalizedContent = content.replace(/\r\n/g, '\n');
  const normalizedSearch = searchPattern.replace(/\r\n/g, '\n');
  const normalizedReplacement = replacement.replace(/\r\n/g, '\n');

  if (normalizedContent.includes(normalizedSearch)) {
    let res = normalizedContent.replace(normalizedSearch, normalizedReplacement);
    if (isCrlf) {
      res = res.replace(/\n/g, '\r\n');
    }
    return res;
  }
  return null;
}

const getLiveProductListFn = `  function getLiveProductList() {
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
  }`;

// 1. CART-DRAWER.JS
function patchCartDrawer(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Insert getLiveProductList helper near top of IIFE
  const topTarget = `  function initCartDrawerDOM() {`;
  if (!content.includes('function getLiveProductList()')) {
    content = safeReplace(content, topTarget, `${getLiveProductListFn}\n\n  function initCartDrawerDOM() {`);
  }

  // Replace cachedProds extraction in renderCartDrawer
  const oldRawProdsBlock = `    let rawProds = [];
    try {
      if (typeof Api !== 'undefined' && Array.isArray(Api._memoryCache?.['products_active']) && Api._memoryCache['products_active'].length) {
        rawProds = Api._memoryCache['products_active'];
      } else if (typeof Api !== 'undefined' && Array.isArray(Api._memoryCache?.['products_all']) && Api._memoryCache['products_all'].length) {
        rawProds = Api._memoryCache['products_all'];
      } else if (typeof MainState !== 'undefined' && Array.isArray(MainState.products)) {
        rawProds = MainState.products;
      } else if (typeof ProductState !== 'undefined' && Array.isArray(ProductState.products)) {
        rawProds = ProductState.products;
      } else if (typeof INITIAL_PRODUCTS !== 'undefined' && Array.isArray(INITIAL_PRODUCTS)) {
        rawProds = INITIAL_PRODUCTS;
      } else {
        const raw = localStorage.getItem('ik_products');
        rawProds = raw ? JSON.parse(raw) : [];
      }
    } catch (e) { rawProds = []; }
    const cachedProds = Array.isArray(rawProds) ? rawProds : [];`;

  const newRawProdsBlock = `    const cachedProds = getLiveProductList();`;

  const resRaw = safeReplace(content, oldRawProdsBlock, newRawProdsBlock);
  if (resRaw) {
    content = resRaw;
    console.log('Patched cachedProds in', filePath);
  } else {
    console.warn('oldRawProdsBlock not found in', filePath);
  }

  // Ensure openCartDrawer triggers product fetch and re-render if memory cache empty
  const openTarget = `    // Ensure drawer is fully in viewport and rendered`;
  const openReplace = `    // Trigger live products refresh in background if cache empty so real images hydrate
    if (typeof Api !== 'undefined' && typeof Api.getProducts === 'function') {
      Api.getProducts().then(function () {
        renderCartDrawer();
      }).catch(function () {});
    }

    // Ensure drawer is fully in viewport and rendered`;

  if (content.includes(openTarget) && !content.includes('Trigger live products refresh in background')) {
    content = safeReplace(content, openTarget, openReplace);
    console.log('Patched openCartDrawer in', filePath);
  }

  fs.writeFileSync(filePath, content, 'utf8');
}

patchCartDrawer('../js/cart-drawer.js');
patchCartDrawer('../frontend/js/cart-drawer.js');

// 2. CART.JS
function patchCart(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Insert getLiveProductList if missing
  if (!content.includes('function getLiveProductList()')) {
    content = `${getLiveProductListFn}\n\n` + content;
  }

  const oldActiveProds = `    let activeProds = [];
    try {
      if (typeof Api !== 'undefined' && Array.isArray(Api._memoryCache?.['products_active']) && Api._memoryCache['products_active'].length) {
        activeProds = Api._memoryCache['products_active'];
      } else {
        const raw = localStorage.getItem('ik_products');
        activeProds = raw ? JSON.parse(raw) : [];
      }
    } catch (e) { activeProds = []; }`;

  const newActiveProds = `    const activeProds = getLiveProductList();`;

  const res = safeReplace(content, oldActiveProds, newActiveProds);
  if (res) {
    content = res;
    console.log('Patched activeProds in', filePath);
  } else {
    console.warn('oldActiveProds not found in', filePath);
  }

  fs.writeFileSync(filePath, content, 'utf8');
}

patchCart('../js/cart.js');
patchCart('../frontend/js/cart.js');

// 3. CHECKOUT.JS
function patchCheckout(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Insert getLiveProductList if missing
  if (!content.includes('function getLiveProductList()')) {
    content = `${getLiveProductListFn}\n\n` + content;
  }

  const oldCheckoutProds = `      const cachedProds = (typeof CheckoutState !== 'undefined' && CheckoutState.products && CheckoutState.products.length)
        ? CheckoutState.products
        : (typeof Api !== 'undefined' && Array.isArray(Api._memoryCache?.['products_active']) && Api._memoryCache['products_active'].length
            ? Api._memoryCache['products_active']
            : JSON.parse(localStorage.getItem('ik_products') || '[]'));`;

  const newCheckoutProds = `      const cachedProds = (typeof CheckoutState !== 'undefined' && CheckoutState.products && CheckoutState.products.length)
        ? CheckoutState.products
        : getLiveProductList();`;

  const res = safeReplace(content, oldCheckoutProds, newCheckoutProds);
  if (res) {
    content = res;
    console.log('Patched checkout cachedProds in', filePath);
  } else {
    console.warn('oldCheckoutProds not found in', filePath);
  }

  fs.writeFileSync(filePath, content, 'utf8');
}

patchCheckout('../js/checkout.js');
patchCheckout('../frontend/js/checkout.js');

// 4. MAIN.JS, CATALOG.JS, PRODUCT.JS (ADDTOCART)
function patchAdd(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  const oldAddMatch = `  let imageSrc = product.image || product.imageUrl || null;
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    const liveMatch = (typeof Api !== 'undefined' && Array.isArray(Api._memoryCache?.['products_active']))
      ? Api._memoryCache['products_active'].find(p => p.id === product.id)
      : null;
    if (liveMatch && liveMatch.image && !liveMatch.image.includes('placeholder-spice.svg')) {
      imageSrc = liveMatch.image;
    }
  }`;

  const newAddMatch = `  let imageSrc = product.image || product.imageUrl || null;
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

  const res = safeReplace(content, oldAddMatch, newAddMatch);
  if (res) {
    content = res;
    console.log('Patched addToCart liveMatch in', filePath);
  } else {
    console.warn('oldAddMatch not found in', filePath);
  }

  fs.writeFileSync(filePath, content, 'utf8');
}

patchAdd('../js/main.js');
patchAdd('../frontend/js/main.js');
patchAdd('../js/catalog.js');
patchAdd('../frontend/js/catalog.js');

// 5. PRODUCT.JS
function patchProductAdd(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  const oldProdMatch = `  let imageSrc = prod.image || prod.imageUrl || null;
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    const liveMatch = (typeof Api !== 'undefined' && Array.isArray(Api._memoryCache?.['products_active']))
      ? Api._memoryCache['products_active'].find(p => p.id === prod.id)
      : null;
    if (liveMatch && liveMatch.image && !liveMatch.image.includes('placeholder-spice.svg')) {
      imageSrc = liveMatch.image;
    }
  }`;

  const newProdMatch = `  let imageSrc = prod.image || prod.imageUrl || null;
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    const liveProds = (typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null) ||
                      (typeof Api !== 'undefined' ? Api._memoryCache?.['products_active']?.data : null) ||
                      (typeof ProductState !== 'undefined' ? ProductState.products : null) || [];
    const liveMatch = (liveProds || []).find(p => p && (p.id === prod.id || (p.name && prod.name && p.name.trim().toLowerCase() === prod.name.trim().toLowerCase())));
    if (liveMatch && (liveMatch.image || liveMatch.imageUrl) && !(liveMatch.image || liveMatch.imageUrl).includes('placeholder-spice.svg')) {
      imageSrc = liveMatch.image || liveMatch.imageUrl;
    }
  }`;

  const res = safeReplace(content, oldProdMatch, newProdMatch);
  if (res) {
    content = res;
    console.log('Patched product.js liveMatch in', filePath);
  } else {
    console.warn('oldProdMatch not found in', filePath);
  }

  fs.writeFileSync(filePath, content, 'utf8');
}

patchProductAdd('../js/product.js');
patchProductAdd('../frontend/js/product.js');

console.log('--- Finished getLiveProductList patches! ---');
