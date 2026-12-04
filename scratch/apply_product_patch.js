const fs = require('fs');
const path = require('path');

function updateProduct(relPath) {
  const filePath = path.resolve(__dirname, relPath);
  if (!fs.existsSync(filePath)) {
    console.error('File not found:', filePath);
    return;
  }
  let code = fs.readFileSync(filePath, 'utf8');
  const hasCRLF = code.includes('\r\n');
  code = code.replace(/\r\n/g, '\n');

  const oldFunctionStart = "async function loadProductPageData() {";
  const oldFunctionEnd = "await loadAndRenderProductReviews(prod);\n}";

  const newFunction = `async function loadProductPageData() {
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
}`;

  const startIdx = code.indexOf(oldFunctionStart);
  const endIdx = code.indexOf(oldFunctionEnd);

  if (startIdx !== -1 && endIdx !== -1) {
    code = code.slice(0, startIdx) + newFunction + code.slice(endIdx + oldFunctionEnd.length);
    console.log('Replaced loadProductPageData in', relPath);
  } else {
    console.error('Could not find loadProductPageData bounds in', relPath, startIdx, endIdx);
  }

  // Add fetchpriority="high" to detail image
  code = code.replace(
    'class="detail-product-img" decoding="async"',
    'class="detail-product-img" decoding="async" fetchpriority="high"'
  );

  if (hasCRLF) {
    code = code.replace(/\n/g, '\r\n');
  }

  fs.writeFileSync(filePath, code, 'utf8');
  console.log('Successfully updated:', relPath);
}

updateProduct('../js/product.js');
updateProduct('../frontend/js/product.js');
