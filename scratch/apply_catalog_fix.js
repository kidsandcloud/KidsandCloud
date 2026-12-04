const fs = require('fs');
const path = require('path');

const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, 'clean_baseline_data.json'), 'utf8'));

// 1. UPDATE js/api.js & frontend/js/api.js
function updateApiJs(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Replace INITIAL_PRODUCTS & INITIAL_CATEGORIES
  const initProductsStr = 'const INITIAL_PRODUCTS = ' + JSON.stringify(baseline.products) + ';';
  const initCategoriesStr = 'const INITIAL_CATEGORIES = ' + JSON.stringify(baseline.categories) + ';';
  const initSubcategoriesStr = 'const INITIAL_SUBCATEGORIES = ' + JSON.stringify(baseline.subcategories) + ';';

  content = content.replace(/const INITIAL_PRODUCTS = \[\];/, initProductsStr);
  content = content.replace(/const INITIAL_CATEGORIES = \[\];/, initCategoriesStr + '\n' + initSubcategoriesStr);

  // Increase getProducts timeout from 4500 to 15000
  content = content.replace(
    /const res = await this\._fastFetch\(fetchUrl, \{\}, 4500\);/,
    'const res = await this._fastFetch(fetchUrl, {}, 15000);'
  );

  // Increase getCategories & getSubcategories timeout
  content = content.replace(
    /const res = await this\._fastFetch\(`\$\{API_BASE_URL\}\/categories`, \{\}, forceRefresh \? 10000 : 3500\);/,
    'const res = await this._fastFetch(`${API_BASE_URL}/categories`, {}, forceRefresh ? 12000 : 10000);'
  );
  content = content.replace(
    /const res = await this\._fastFetch\(`\$\{API_BASE_URL\}\/subcategories`, \{\}, forceRefresh \? 10000 : 3500\);/,
    'const res = await this._fastFetch(`${API_BASE_URL}/subcategories`, {}, forceRefresh ? 12000 : 10000);'
  );

  // Fallback to INITIAL_PRODUCTS if localStorage has no products
  const fallbackTarget = 'return [];\n  },\n\n  async getProductById(id) {';
  const fallbackReplacement = `if (INITIAL_PRODUCTS && INITIAL_PRODUCTS.length) {
      return INITIAL_PRODUCTS.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    }
    return [];
  },

  async getProductById(id) {`;
  content = content.replace(fallbackTarget, fallbackReplacement);

  // In getCategories fallback, return INITIAL_CATEGORIES if localStorage empty
  content = content.replace(
    /return fallbackCategories;\n  },\n\n  async addCategory\(category\) \{/,
    `if (INITIAL_CATEGORIES && INITIAL_CATEGORIES.length) {
      return INITIAL_CATEGORIES.filter(c => !c.status || c.status.toLowerCase() !== 'inactive');
    }
    return fallbackCategories;
  },

  async addCategory(category) {`
  );

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[${filePath}] Updated api.js with baseline data and increased timeouts!`);
}

// 2. UPDATE js/catalog.js & frontend/js/catalog.js
function updateCatalogJs(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Fix DOMContentLoaded / readystate check
  const domTarget = `document.addEventListener('DOMContentLoaded', () => {
  // 1. Immediately parse URL params so activeCategory is set at 0ms BEFORE any rendering!
  handleUrlParams(false);

  // 2. Instant warm-start from local storage (0ms instant render of selected category & products)
  loadCatalogData();

  // 3. Setup event listeners, badges, and user auth state
  setupCatalogEventListeners();
  updateCartBadge();
  updateWishlistBadge();
  syncNavAccountState();
});`;

  const domReplacement = `function initCatalogPage() {
  // 1. Immediately parse URL params so activeCategory is set at 0ms BEFORE any rendering!
  handleUrlParams(false);

  // 2. Instant warm-start from local storage or bundled baseline
  loadCatalogData();

  // 3. Setup event listeners, badges, and user auth state
  setupCatalogEventListeners();
  updateCartBadge();
  updateWishlistBadge();
  syncNavAccountState();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCatalogPage);
} else {
  initCatalogPage();
}`;

  content = content.replace(domTarget, domReplacement);

  // Fix loadCatalogData to use Promise.allSettled and fallback gracefully
  const loadDataTarget = `  // 2. Parallel background network revalidation (Stale-While-Revalidate - does not block UI)
  try {
    const [prods, cats, subs] = await Promise.all([
      Api.getProducts(),
      Api.getCategories(),
      Api.getSubcategories()
    ]);

    if (prods && prods.length) CatalogState.products = prods.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    if (cats && cats.length) CatalogState.categories = cats;
    if (subs && subs.length) CatalogState.subcategories = subs;

    renderHeaderNavCategories();
    renderCatalogCategoryFilters();
    renderCatalogSubcategoryPills();
    renderMobileCategoryChips();
    renderProductsGrid();
  } catch (err) {
    console.warn('[Catalog] Background revalidation note:', err.message || err);
  }`;

  const loadDataReplacement = `  // If cached data was empty, populate from Api's embedded baseline immediately
  if (!CatalogState.products || !CatalogState.products.length) {
    if (typeof INITIAL_PRODUCTS !== 'undefined' && INITIAL_PRODUCTS && INITIAL_PRODUCTS.length) {
      CatalogState.products = INITIAL_PRODUCTS.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      CatalogState.categories = (typeof INITIAL_CATEGORIES !== 'undefined' && INITIAL_CATEGORIES) ? INITIAL_CATEGORIES : [];
      CatalogState.subcategories = (typeof INITIAL_SUBCATEGORIES !== 'undefined' && INITIAL_SUBCATEGORIES) ? INITIAL_SUBCATEGORIES : [];
      renderHeaderNavCategories();
      renderCatalogCategoryFilters();
      renderCatalogSubcategoryPills();
      renderMobileCategoryChips();
      renderProductsGrid();
    }
  }

  // 2. Parallel background network revalidation (using allSettled so one slow endpoint never blocks others)
  try {
    const [prodRes, catRes, subRes] = await Promise.allSettled([
      Api.getProducts(),
      Api.getCategories(),
      Api.getSubcategories()
    ]);

    const prods = prodRes.status === 'fulfilled' ? prodRes.value : null;
    const cats = catRes.status === 'fulfilled' ? catRes.value : null;
    const subs = subRes.status === 'fulfilled' ? subRes.value : null;

    if (prods && prods.length) CatalogState.products = prods.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    if (cats && cats.length) CatalogState.categories = cats;
    if (subs && subs.length) CatalogState.subcategories = subs;

    renderHeaderNavCategories();
    renderCatalogCategoryFilters();
    renderCatalogSubcategoryPills();
    renderMobileCategoryChips();
    renderProductsGrid();
  } catch (err) {
    console.warn('[Catalog] Background revalidation note:', err.message || err);
  }`;

  content = content.replace(loadDataTarget, loadDataReplacement);

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[${filePath}] Updated catalog.js with resilient initialization!`);
}

// 3. UPDATE css/catalog.css & frontend/css/catalog.css
function updateCatalogCss(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  if (!content.includes('skeletonShimmer')) {
    const skeletonCss = `
/* Skeleton Placeholder Animation for Instant Visual Feedback */
.skeleton-card {
  pointer-events: none;
  background: #ffffff;
  border: 1px solid var(--border-light, #e2e8f0);
  border-radius: var(--radius-md, 12px);
  overflow: hidden;
}
.skeleton-img {
  width: 100%;
  aspect-ratio: 1;
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: skeletonShimmer 1.5s infinite;
}
.skeleton-content {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.skeleton-line {
  height: 12px;
  border-radius: 4px;
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: skeletonShimmer 1.5s infinite;
}
@keyframes skeletonShimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
`;
    content += '\n' + skeletonCss;
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`[${filePath}] Added skeleton CSS!`);
  }
}

// 4. UPDATE catalog.html & frontend/catalog.html with skeleton cards inside products grid
function updateCatalogHtml(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  const gridTarget = `<div class="products-grid" id="catalogProductsGrid">\n            <!-- Rendered by js/catalog.js -->\n          </div>`;
  const gridReplacement = `<div class="products-grid" id="catalogProductsGrid">
            <!-- Loading skeleton placeholders -->
            <div class="product-card skeleton-card">
              <div class="skeleton-img"></div>
              <div class="skeleton-content">
                <div class="skeleton-line" style="width: 35%;"></div>
                <div class="skeleton-line" style="width: 80%; height: 16px;"></div>
                <div class="skeleton-line" style="width: 50%;"></div>
                <div class="skeleton-line" style="width: 90%; height: 32px; margin-top: 10px;"></div>
              </div>
            </div>
            <div class="product-card skeleton-card">
              <div class="skeleton-img"></div>
              <div class="skeleton-content">
                <div class="skeleton-line" style="width: 35%;"></div>
                <div class="skeleton-line" style="width: 80%; height: 16px;"></div>
                <div class="skeleton-line" style="width: 50%;"></div>
                <div class="skeleton-line" style="width: 90%; height: 32px; margin-top: 10px;"></div>
              </div>
            </div>
            <div class="product-card skeleton-card">
              <div class="skeleton-img"></div>
              <div class="skeleton-content">
                <div class="skeleton-line" style="width: 35%;"></div>
                <div class="skeleton-line" style="width: 80%; height: 16px;"></div>
                <div class="skeleton-line" style="width: 50%;"></div>
                <div class="skeleton-line" style="width: 90%; height: 32px; margin-top: 10px;"></div>
              </div>
            </div>
          </div>`;

  if (content.includes(gridTarget)) {
    content = content.replace(gridTarget, gridReplacement);
  }

  // Mobile drawer All Products link
  content = updateMobileNavCatalogLink(content);

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[${filePath}] Updated catalog.html with skeleton placeholders!`);
}

// Helper to update mobile nav catalog link across all html files
function updateMobileNavCatalogLink(content) {
  const oldMobileLink = `<a href="/catalog.html" class="mobile-nav-item" onclick="toggleMobileMenu(false);">\n            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="m-svg-icon"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect></svg>\n            <span>All Products</span>\n          </a>`;
  
  const newMobileLink = `<a href="/catalog.html" class="mobile-nav-item" onclick="if(window.location.pathname.includes('catalog.html')){if(typeof selectNavCategory==='function'){selectNavCategory('all');toggleMobileMenu(false);return false;}}toggleMobileMenu(false);">\n            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="m-svg-icon"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect></svg>\n            <span>All Products (Catalog)</span>\n          </a>`;

  return content.replace(oldMobileLink, newMobileLink);
}

// 5. UPDATE index.html & frontend/index.html with "View All Products" buttons
function updateIndexHtml(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Add "View All Products" button under homeCategoriesGrid
  const catGridTarget = `<div class="categories-grid" id="homeCategoriesGrid">\n        <!-- Dynamically rendered via js/main.js?v=93 from Api.getCategories() -->\n      </div>`;
  const catGridReplacement = `<div class="categories-grid" id="homeCategoriesGrid">\n        <!-- Dynamically rendered via js/main.js?v=93 from Api.getCategories() -->\n      </div>\n      <div style="text-align: center; margin-top: 28px;">\n        <a href="/catalog.html" class="btn btn-secondary" style="display: inline-flex; align-items: center; gap: 8px; font-weight: 600; padding: 12px 28px; border-radius: 999px; text-decoration: none; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">\n          <span>View All Products</span>\n          <span style="font-size: 16px;">&rarr;</span>\n        </a>\n      </div>`;

  if (content.includes(catGridTarget)) {
    content = content.replace(catGridTarget, catGridReplacement);
  }

  // Add "Explore Complete Catalog" button under featuredCombosGrid
  const comboGridTarget = `<div class="products-grid" id="featuredCombosGrid">\n        <!-- Dynamically populated via js/main.js?v=93 -->\n      </div>`;
  const comboGridReplacement = `<div class="products-grid" id="featuredCombosGrid">\n        <!-- Dynamically populated via js/main.js?v=93 -->\n      </div>\n      <div style="text-align: center; margin-top: 28px;">\n        <a href="/catalog.html" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 8px; font-weight: 600; padding: 13px 32px; border-radius: 999px; text-decoration: none; box-shadow: 0 4px 14px rgba(22, 51, 35, 0.2);">\n          <span>Explore Complete Catalog</span>\n          <span style="font-size: 16px;">&rarr;</span>\n        </a>\n      </div>`;

  if (content.includes(comboGridTarget)) {
    content = content.replace(comboGridTarget, comboGridReplacement);
  }

  content = updateMobileNavCatalogLink(content);

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[${filePath}] Updated index.html with View All buttons!`);
}

// 6. UPDATE other HTML pages (cart, checkout, product, track-order)
function updateOtherHtml(filePath) {
  if (!fs.existsSync(filePath)) return;
  let content = fs.readFileSync(filePath, 'utf8');
  content = updateMobileNavCatalogLink(content);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[${filePath}] Updated mobile nav link!`);
}

// Execute all updates
updateApiJs(path.join(__dirname, '../js/api.js'));
updateApiJs(path.join(__dirname, '../frontend/js/api.js'));

updateCatalogJs(path.join(__dirname, '../js/catalog.js'));
updateCatalogJs(path.join(__dirname, '../frontend/js/catalog.js'));

updateCatalogCss(path.join(__dirname, '../css/style.css'));
updateCatalogCss(path.join(__dirname, '../frontend/css/style.css'));

updateCatalogHtml(path.join(__dirname, '../catalog.html'));
updateCatalogHtml(path.join(__dirname, '../frontend/catalog.html'));

updateIndexHtml(path.join(__dirname, '../index.html'));
updateIndexHtml(path.join(__dirname, '../frontend/index.html'));

const otherHtmlFiles = [
  'cart.html', 'frontend/cart.html',
  'checkout.html', 'frontend/checkout.html',
  'product.html', 'frontend/product.html',
  'track-order.html', 'frontend/track-order.html',
  'login.html', 'frontend/login.html'
];
otherHtmlFiles.forEach(f => updateOtherHtml(path.join(__dirname, '..', f)));

console.log('\nAll updates applied successfully!');
