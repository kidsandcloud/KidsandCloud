const fs = require('fs');
const path = require('path');

function updateCatalog(relPath) {
  const filePath = path.resolve(__dirname, relPath);
  if (!fs.existsSync(filePath)) {
    console.error('File not found:', filePath);
    return;
  }
  let code = fs.readFileSync(filePath, 'utf8');

  // 1. Warm start with getCachedProducts
  const oldWarmStart = `  // 1. Instant Warm Start from local baseline (0ms render with URL category applied)
  const cachedProds = JSON.parse(localStorage.getItem('ik_products') || '[]');
  const cachedCats = JSON.parse(localStorage.getItem('ik_categories') || '[]');
  const cachedSubs = JSON.parse(localStorage.getItem('ik_subcategories') || '[]');
  if (cachedProds && cachedProds.length) {
    CatalogState.products = cachedProds.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    CatalogState.categories = cachedCats;
    CatalogState.subcategories = cachedSubs;
    renderHeaderNavCategories();
    renderCatalogCategoryFilters();
    renderCatalogSubcategoryPills();
    renderMobileCategoryChips();
    renderProductsGrid();
  }`;

  const newWarmStart = `  // 1. Instant Warm Start from IndexedDB / Memory (0ms - 5ms render with real photos!)
  let cachedProds = [];
  if (typeof Api !== 'undefined' && typeof Api.getCachedProducts === 'function') {
    try {
      cachedProds = await Api.getCachedProducts();
    } catch (e) {}
  }
  if (!cachedProds || !cachedProds.length) {
    cachedProds = JSON.parse(localStorage.getItem('ik_products') || '[]');
  }
  const cachedCats = JSON.parse(localStorage.getItem('ik_categories') || '[]');
  const cachedSubs = JSON.parse(localStorage.getItem('ik_subcategories') || '[]');
  if (cachedProds && cachedProds.length) {
    CatalogState.products = cachedProds.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    CatalogState.categories = cachedCats;
    CatalogState.subcategories = cachedSubs;
    renderHeaderNavCategories();
    renderCatalogCategoryFilters();
    renderCatalogSubcategoryPills();
    renderMobileCategoryChips();
    renderProductsGrid();
  }`;

  if (code.includes(oldWarmStart)) {
    code = code.replace(oldWarmStart, newWarmStart);
  }

  // 2. createProductCardHTML with eager first 4 cards + lazy observer for others
  const oldCreateCard = `// Create Card HTML linking to product.html?id=prodId
function createProductCardHTML(prod) {
  const variants = prod.sizes || prod.weights || [];
  const defaultVariant = variants[0] || {};
  const isWishlisted = CatalogState.wishlist.includes(prod.id);
  const prodImg = prod.image || prod.imageUrl;
  const mediaHtml = prodImg
    ? \`<img src="\${prodImg}" alt="\${prod.name}" class="product-card-img" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`
    : \`<div class="product-emoji-icon">\${prod.emoji || '🥘'}</div>\`;`;

  const newCreateCard = `// Create Card HTML linking to product.html?id=prodId
function createProductCardHTML(prod, index = 0) {
  const variants = prod.sizes || prod.weights || [];
  const defaultVariant = variants[0] || {};
  const isWishlisted = CatalogState.wishlist.includes(prod.id);
  const prodImg = prod.image || prod.imageUrl;
  const isAboveFold = (typeof index === 'number' && index < 4);
  const skeletonSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 300'%3E%3Crect width='100%25' height='100%25' fill='%23f8fafc'/%3E%3C/svg%3E";

  const mediaHtml = prodImg
    ? (isAboveFold
        ? \`<img src="\${prodImg}" alt="\${prod.name}" class="product-card-img" decoding="async" fetchpriority="high" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`
        : \`<img src="\${skeletonSvg}" data-src="\${prodImg}" alt="\${prod.name}" class="product-card-img ik-lazy-img" decoding="async" loading="lazy" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`)
    : \`<div class="product-emoji-icon">\${prod.emoji || '🥘'}</div>\`;`;

  if (code.includes(oldCreateCard)) {
    code = code.replace(oldCreateCard, newCreateCard);
  }

  // 3. renderProductsGrid map with index and setupLazyImageObserver
  const oldGridRender = `  grid.innerHTML = filtered.map(prod => createProductCardHTML(prod)).join('');`;
  const newGridRender = `  grid.innerHTML = filtered.map((prod, idx) => createProductCardHTML(prod, idx)).join('');\n  setupLazyImageObserver(grid);`;
  if (code.includes(oldGridRender)) {
    code = code.replace(oldGridRender, newGridRender);
  }

  // 4. search results map with index and setupLazyImageObserver
  const oldSearchRender = `  grid.innerHTML = results.map(prod => createProductCardHTML(prod)).join('');`;
  const newSearchRender = `  grid.innerHTML = results.map((prod, idx) => createProductCardHTML(prod, idx)).join('');\n  setupLazyImageObserver(grid);`;
  if (code.includes(oldSearchRender)) {
    code = code.replace(oldSearchRender, newSearchRender);
  }

  // 5. Add setupLazyImageObserver function if not present
  const lazyObserverCode = `
// High-Speed Progressive Image Loader using IntersectionObserver
function setupLazyImageObserver(container) {
  if (!container) return;
  const lazyImgs = container.querySelectorAll('img.ik-lazy-img');
  if (!lazyImgs.length) return;

  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.dataset.src) {
            img.src = img.dataset.src;
            img.onload = () => img.classList.add('ik-lazy-loaded');
            delete img.dataset.src;
          }
          obs.unobserve(img);
        }
      });
    }, { rootMargin: '350px 0px 350px 0px' });

    lazyImgs.forEach(img => observer.observe(img));
  } else {
    lazyImgs.forEach(img => {
      if (img.dataset.src) {
        img.src = img.dataset.src;
        delete img.dataset.src;
      }
    });
  }
}
`;

  if (!code.includes('function setupLazyImageObserver')) {
    code += lazyObserverCode;
  }

  fs.writeFileSync(filePath, code, 'utf8');
  console.log('Successfully updated catalog:', relPath);
}

updateCatalog('../js/catalog.js');
updateCatalog('../frontend/js/catalog.js');
