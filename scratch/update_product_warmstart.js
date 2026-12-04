const fs = require('fs');
const path = require('path');

function updateProductJs(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  const oldLoadPattern = /async function loadProductPageData\(\) \{[\s\S]*?renderProductDetail\(prod\);[\s\S]*?await loadAndRenderProductReviews\(prod\);\s*\}/;

  const newLoad = `async function loadProductPageData() {
  const urlParams = new URLSearchParams(window.location.search);
  const prodId = urlParams.get('id');

  // 1. Instant Warm Start from local storage or embedded baseline (0ms render)
  let cachedProds = JSON.parse(localStorage.getItem('ik_products') || '[]');
  let cachedCats = JSON.parse(localStorage.getItem('ik_categories') || '[]');
  let cachedCombos = JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');

  if (!cachedProds.length && typeof INITIAL_PRODUCTS !== 'undefined' && INITIAL_PRODUCTS.length) {
    cachedProds = INITIAL_PRODUCTS;
  }
  if (!cachedCats.length && typeof INITIAL_CATEGORIES !== 'undefined' && INITIAL_CATEGORIES.length) {
    cachedCats = INITIAL_CATEGORIES;
  }

  ProductState.comboConfigs = cachedCombos;
  if (cachedProds && cachedProds.length) {
    ProductState.products = cachedProds.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    ProductState.categories = cachedCats;
    renderHeaderNavCategories();
    let initialProd = prodId
      ? ProductState.products.find(p => p.id === prodId || (p.name && p.name.toLowerCase() === prodId.toLowerCase()))
      : ProductState.products[0];
    if (initialProd && (!initialProd.status || initialProd.status.toLowerCase() !== 'inactive')) {
      renderProductDetail(initialProd);
      renderRelatedProducts(initialProd);
    }
  }

  // 2. Parallel network revalidation (using allSettled so slow/failed endpoint never blocks rendering)
  try {
    const [prodsRes, catsRes, combosRes, rulesRes] = await Promise.allSettled([
      Api.getProducts(),
      Api.getCategories(),
      Api.getComboConfigs(),
      (typeof Api.getShippingRules === 'function' ? Api.getShippingRules() : Promise.resolve([]))
    ]);

    const prods = (prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value)) ? prodsRes.value : null;
    const cats = (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value)) ? catsRes.value : null;
    const combos = (combosRes.status === 'fulfilled' && Array.isArray(combosRes.value)) ? combosRes.value : null;
    const shippingRules = (rulesRes.status === 'fulfilled' && Array.isArray(rulesRes.value)) ? rulesRes.value : null;

    if (prods && prods.length) ProductState.products = prods.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    if (cats && cats.length) ProductState.categories = cats;
    if (combos && combos.length) ProductState.comboConfigs = combos;
    if (shippingRules && shippingRules.length) ProductState.shippingRules = shippingRules;
    renderHeaderNavCategories();

    let prod = null;
    if (prodId) {
      prod = ProductState.products.find(p => p.id === prodId || (p.name && p.name.toLowerCase() === prodId.toLowerCase()));
      if (!prod) {
        try {
          prod = await Api.getProductById(prodId);
        } catch (e) {
          prod = null;
        }
      }
    } else if (ProductState.products.length > 0) {
      prod = ProductState.products[0];
    }

    if (prod && (!prod.status || prod.status.toLowerCase() !== 'inactive')) {
      renderProductDetail(prod);
      renderRelatedProducts(prod);
      await loadAndRenderProductReviews(prod);
    } else if (!ProductState.selectedProduct) {
      renderProductNotFound();
    }
  } catch (err) {
    console.warn('[Product] Background fetch note:', err);
  }
}`;

  content = content.replace(oldLoadPattern, newLoad);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Updated ${filePath}`);
}

updateProductJs(path.resolve(__dirname, '..', 'js', 'product.js'));
updateProductJs(path.resolve(__dirname, '..', 'frontend', 'js', 'product.js'));
