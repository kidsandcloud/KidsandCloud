const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const frontendDir = path.resolve(rootDir, 'frontend');

console.log('Root dir:', rootDir);
console.log('Frontend dir:', frontendDir);

// 1. Update CSS files
function updateStyleCss(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Remove @import Google Fonts
  content = content.replace(/@import\s+url\('https:\/\/fonts\.googleapis\.com\/css2\?[^']+'\);\r?\n?/, '');

  // Add content-visibility to .product-card if not already present
  if (!content.includes('content-visibility: auto;\r\n  contain-intrinsic-size: auto 380px') &&
      !content.includes('content-visibility: auto;\n  contain-intrinsic-size: auto 380px')) {
    content = content.replace(
      /\.product-card\s*\{([^}]+)\}/,
      (match, p1) => {
        if (p1.includes('content-visibility')) return match;
        return `.product-card {${p1}  content-visibility: auto;\n  contain-intrinsic-size: auto 380px;\n}`;
      }
    );
  }

  // Append modern rendering containment at the bottom if not present
  if (!content.includes('/* Modern High-Performance Layout Containment */')) {
    content += `\n/* Modern High-Performance Layout Containment */
.home-categories-grid,
.featured-combos-grid,
.catalog-products-grid {
  contain: layout style;
}

.section-features,
.section-about,
.section-reviews,
.section-faq,
.site-footer,
.footer-main {
  content-visibility: auto;
  contain-intrinsic-size: auto 450px;
}
`;
  }

  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Updated style.css:', filePath);
}

function updateAdminCss(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  // Remove @import
  content = content.replace(/@import\s+url\('https:\/\/fonts\.googleapis\.com\/css2\?[^']+'\);\r?\n?/, '');

  if (!content.includes('/* Admin Rendering Containment */')) {
    content += `\n/* Admin Rendering Containment */
.admin-card, .admin-table-card {
  content-visibility: auto;
  contain-intrinsic-size: auto 300px;
}
`;
  }
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Updated admin.css:', filePath);
}

// 2. Update catalog.js (Progressive 2-stage card rendering & image decoding)
function updateCatalogJs(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Replace renderProductsGrid with progressive 2-stage rendering
  const oldRenderGridRegex = /function renderProductsGrid\(productsToRender\) \{[\s\S]*?grid\.innerHTML = filtered\.map\(\(prod, idx\) => createProductCardHTML\(prod, idx\)\)\.join\(''\);\r?\n\s*setupLazyImageObserver\(grid\);\r?\n\}/;
  
  const newRenderGrid = `let _catalogRenderSeq = 0;
function renderProductsGrid(productsToRender) {
  const currentSeq = ++_catalogRenderSeq;
  const grid = document.getElementById('catalogProductsGrid');
  if (!grid) return;

  const prods = productsToRender || CatalogState.products || [];
  const filtered = filterProducts(prods);

  // Sorting
  const sortVal = CatalogState.sortBy || 'default';
  if (sortVal === 'price-low') {
    filtered.sort((a, b) => (a.sizes || a.weights || [{}])[0].price - (b.sizes || b.weights || [{}])[0].price);
  } else if (sortVal === 'price-high') {
    filtered.sort((a, b) => (b.sizes || b.weights || [{}])[0].price - (a.sizes || a.weights || [{}])[0].price);
  } else if (sortVal === 'rating') {
    filtered.sort((a, b) => b.rating - a.rating);
  }

  const countElem = document.getElementById('catalogCount');
  if (countElem) {
    let catLabel = 'All Categories';
    if (CatalogState.activeCategory !== 'all') {
      const activeCatObj = (CatalogState.categories || []).find(c => isCategoryActive(c, CatalogState.activeCategory));
      catLabel = activeCatObj ? activeCatObj.name : CatalogState.activeCategory;
    }
    const subLabel = CatalogState.activeSubcategory && CatalogState.activeSubcategory !== 'all' ? \` &middot; "\${CatalogState.activeSubcategory}"\` : '';
    countElem.innerHTML = \`Showing <strong>\${filtered.length}</strong> products in <strong>\${catLabel}</strong>\${subLabel}\`;
  }

  if (filtered.length === 0) {
    grid.innerHTML = \`
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px;">
        <div style="font-size: 48px; margin-bottom: 12px;">🔍</div>
        <h3>No products found</h3>
        <p style="color: var(--text-muted); margin-bottom: 16px;">Try adjusting your category or subcategory selection.</p>
        <button class="btn btn-secondary btn-sm" onclick="selectSubcategoryFilter('all'); selectNavCategory('all');">Reset Filters</button>
      </div>\`;
    return;
  }

  // Progressive 2-Stage Card Rendering:
  // Stage 1: Render top 8 cards instantly for 0ms First Paint
  // Stage 2: Render remaining off-screen cards in next animation frame
  if (filtered.length <= 8) {
    grid.innerHTML = filtered.map((prod, idx) => createProductCardHTML(prod, idx)).join('');
    setupLazyImageObserver(grid);
  } else {
    const initialBatch = filtered.slice(0, 8);
    const remainingBatch = filtered.slice(8);
    grid.innerHTML = initialBatch.map((prod, idx) => createProductCardHTML(prod, idx)).join('');
    setupLazyImageObserver(grid);

    requestAnimationFrame(() => {
      if (currentSeq !== _catalogRenderSeq) return;
      const remainingHtml = remainingBatch.map((prod, idx) => createProductCardHTML(prod, idx + 8)).join('');
      grid.insertAdjacentHTML('beforeend', remainingHtml);
      setupLazyImageObserver(grid);
    });
  }
}`;

  if (oldRenderGridRegex.test(content)) {
    content = content.replace(oldRenderGridRegex, newRenderGrid);
    console.log('Replaced renderProductsGrid in', filePath);
  } else {
    console.log('WARNING: oldRenderGridRegex did not match in', filePath);
  }

  // Update setupLazyImageObserver to query img.ik-lazy-img[data-src]
  content = content.replace(
    /const lazyImgs = container\.querySelectorAll\('img\.ik-lazy-img'\);/g,
    "const lazyImgs = container.querySelectorAll('img.ik-lazy-img[data-src]');"
  );

  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Updated catalog.js:', filePath);
}

// 3. Update main.js
function updateMainJs(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Fix renderFeaturedCombos: pass index and call setupLazyImageObserver
  content = content.replace(
    /container\.innerHTML = displayProducts\.map\(prod => createProductCardHTML\(prod\)\)\.join\(''\);/,
    "container.innerHTML = displayProducts.map((prod, idx) => createProductCardHTML(prod, idx)).join('');\n    setupLazyImageObserver(container);"
  );

  // Fix home category images decoding
  content = content.replace(
    /class="category-card-img" loading="lazy"/g,
    'class="category-card-img" loading="lazy" decoding="async"'
  );

  // Fix hero image
  content = content.replace(
    /class="home-hero-img" loading="eager"/g,
    'class="home-hero-img" loading="eager" decoding="async" fetchpriority="high"'
  );

  // Update setupLazyImageObserver
  content = content.replace(
    /const lazyImgs = container\.querySelectorAll\('img\.ik-lazy-img'\);/g,
    "const lazyImgs = container.querySelectorAll('img.ik-lazy-img[data-src]');"
  );

  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Updated main.js:', filePath);
}

// 4. Update cart-drawer.js and cart.js
function updateCartFiles(drawerPath, cartPath) {
  let drawer = fs.readFileSync(drawerPath, 'utf8');
  drawer = drawer.replace(
    /class="cart-drawer-item-img"/g,
    'class="cart-drawer-item-img" loading="lazy" decoding="async"'
  );
  fs.writeFileSync(drawerPath, drawer, 'utf8');
  console.log('Updated cart-drawer.js:', drawerPath);

  let cart = fs.readFileSync(cartPath, 'utf8');
  cart = cart.replace(
    /class="cart-prod-thumb"/g,
    'class="cart-prod-thumb" loading="lazy" decoding="async"'
  );
  fs.writeFileSync(cartPath, cart, 'utf8');
  console.log('Updated cart.js:', cartPath);
}

// 5. Update HTML files
const combinedFontLink = `<link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,600&family=Outfit:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap" rel="stylesheet">`;

const adminFontLink = `<link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">`;

function updateHtmlFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  const fileName = path.basename(filePath);

  // 1. Remove anti-cache meta tags that kill bfcache
  content = content.replace(/\s*<meta http-equiv="Cache-Control"[^>]*>/gi, '');
  content = content.replace(/\s*<meta http-equiv="Pragma"[^>]*>/gi, '');
  content = content.replace(/\s*<meta http-equiv="Expires"[^>]*>/gi, '');

  // 2. Add defer to security.js
  content = content.replace(
    /<script\s+src="\/js\/security\.js\?v=\d+"><\/script>/gi,
    '<script defer src="/js/security.js?v=1110"></script>'
  );

  // 3. Ensure fonts are in <head>
  if (fileName === 'admin.html') {
    if (!content.includes('family=Inter')) {
      content = content.replace(
        /<link rel="stylesheet" href="\/css\/style\.css/i,
        `${adminFontLink}\n  <link rel="stylesheet" href="/css/style.css`
      );
    }
  } else {
    // Replace partial Google font links with combinedFontLink
    const fontRegex = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">[\s\S]*?<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+" rel="stylesheet">/;
    if (fontRegex.test(content)) {
      content = content.replace(fontRegex, combinedFontLink);
    } else if (!content.includes('family=Cormorant+Garamond')) {
      content = content.replace(
        /<link rel="stylesheet" href="\/css\/style\.css/i,
        `${combinedFontLink}\n  <link rel="stylesheet" href="/css/style.css`
      );
    }
  }

  // 4. Bump ?v=1109 to ?v=1110 for all CSS and JS references
  content = content.replace(/(\.css|\.js)\?v=1109/g, '$1?v=1110');

  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Updated HTML:', filePath);
}

// Execute on both root and frontend
[
  path.join(rootDir, 'css', 'style.css'),
  path.join(frontendDir, 'css', 'style.css')
].forEach(updateStyleCss);

[
  path.join(rootDir, 'css', 'admin.css'),
  path.join(frontendDir, 'css', 'admin.css')
].forEach(updateAdminCss);

[
  path.join(rootDir, 'js', 'catalog.js'),
  path.join(frontendDir, 'js', 'catalog.js')
].forEach(updateCatalogJs);

[
  path.join(rootDir, 'js', 'main.js'),
  path.join(frontendDir, 'js', 'main.js')
].forEach(updateMainJs);

updateCartFiles(
  path.join(rootDir, 'js', 'cart-drawer.js'),
  path.join(rootDir, 'js', 'cart.js')
);
updateCartFiles(
  path.join(frontendDir, 'js', 'cart-drawer.js'),
  path.join(frontendDir, 'js', 'cart.js')
);

const htmlFiles = [
  'admin.html',
  'cart.html',
  'catalog.html',
  'checkout.html',
  'dashboard.html',
  'index.html',
  'login.html',
  'product.html',
  'retrunpolicy.html',
  'returnpolicy.html',
  'shippingpolicy.html',
  'track-order.html'
];

htmlFiles.forEach(f => {
  const p1 = path.join(rootDir, f);
  if (fs.existsSync(p1)) updateHtmlFile(p1);
  const p2 = path.join(frontendDir, f);
  if (fs.existsSync(p2)) updateHtmlFile(p2);
});

console.log('All rendering optimizations applied successfully!');
