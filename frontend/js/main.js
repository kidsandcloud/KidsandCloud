/**
 * KidsandCloud — MAIN / HOME PAGE LOGIC (js/main.js)
 * Manages Homepage, Hero, Dynamic Category Cards, Featured Bestsellers & Cart Sync
 */

const MainState = {
  products: [],
  categories: [],
  subcategories: [],
  cart: JSON.parse(localStorage.getItem('ik_cart') || '[]'),
  wishlist: JSON.parse(localStorage.getItem('ik_wishlist') || '[]')
};

document.addEventListener('DOMContentLoaded', async () => {
  await loadHomeData();
  setupHomeEventListeners();
  updateCartBadge();
  updateWishlistBadge();
  syncNavAccountState();
});

function syncNavAccountState() {
  if (typeof syncGlobalGoogleAuthUI === 'function') {
    syncGlobalGoogleAuthUI();
  }
}

window.addEventListener('ik:products-updated', (e) => {
  if (e.detail && Array.isArray(e.detail)) {
    MainState.products = e.detail;
    renderFeaturedCombos();
    initializeRandomHeroProduct();
  }
});

window.addEventListener('storage', (e) => {
  if (e.key === 'ik_products' && e.newValue) {
    try {
      const updated = JSON.parse(e.newValue);
      if (Array.isArray(updated)) {
        MainState.products = updated.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
        renderFeaturedCombos();
        initializeRandomHeroProduct();
      }
    } catch (err) {}
  }
});


// Load Products, Categories, Subcategories with Parallel Fetch & Warm Start
// Load Products, Categories, Subcategories with Parallel Fetch & Warm Start
async function loadHomeData() {
  // 1. Instant Warm-Start for all visual sections (0ms paint for zero layout shift)
  renderCustomerReviewsCarousel();
  renderCustomerGalleryCarousel();

  // Load from IndexedDB (IkDb) / Memory (2-5ms) with full Base64 images
  let cachedProds = [];
  let cachedCats = [];
  let cachedSubs = [];

  try {
    if (typeof Api !== 'undefined' && typeof Api.getCachedProducts === 'function') {
      cachedProds = await Api.getCachedProducts(false);
    }
  } catch (e) {}

  try {
    if (typeof Api !== 'undefined' && typeof Api.getCachedCategories === 'function') {
      cachedCats = await Api.getCachedCategories();
    } else {
      cachedCats = JSON.parse(localStorage.getItem('ik_categories') || '[]');
    }
  } catch (e) {}

  try {
    if (typeof Api !== 'undefined' && typeof Api.getCachedSubcategories === 'function') {
      cachedSubs = await Api.getCachedSubcategories();
    } else {
      cachedSubs = JSON.parse(localStorage.getItem('ik_subcategories') || '[]');
    }
  } catch (e) {}

  const hasLocalDeletions = (() => {
    try { return JSON.parse(localStorage.getItem('ik_deleted_products') || '[]').length > 0; } catch (e) { return false; }
  })();

  if ((!cachedProds || !cachedProds.length) && !hasLocalDeletions && typeof INITIAL_PRODUCTS !== 'undefined' && INITIAL_PRODUCTS.length) {
    cachedProds = INITIAL_PRODUCTS;
  }
  if ((!cachedCats || !cachedCats.length) && typeof INITIAL_CATEGORIES !== 'undefined' && INITIAL_CATEGORIES.length) {
    cachedCats = INITIAL_CATEGORIES;
  }
  if ((!cachedSubs || !cachedSubs.length) && typeof INITIAL_SUBCATEGORIES !== 'undefined' && INITIAL_SUBCATEGORIES.length) {
    cachedSubs = INITIAL_SUBCATEGORIES;
  }

  MainState.products = Array.isArray(cachedProds) ? cachedProds : [];
  MainState.categories = Array.isArray(cachedCats) ? cachedCats : [];
  MainState.subcategories = Array.isArray(cachedSubs) ? cachedSubs : [];
  renderHeaderNavCategories();
  renderHomeCategoryCards();
  if (MainState.products.length) {
    renderFeaturedCombos();
    initializeRandomHeroProduct();
  }

  // 2. Non-blocking parallel background network revalidation
  Promise.allSettled([
    Api.getProducts({ forceRefresh: true }),
    Api.getCategories({ forceRefresh: true }),
    Api.getSubcategories({ forceRefresh: true })
  ]).then(([prodsRes, catsRes, subsRes]) => {
    let hasChanges = false;
    let productsUpdated = false;
    if (prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value)) {
      MainState.products = prodsRes.value;
      hasChanges = true;
      productsUpdated = true;
    }
    if (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value)) {
      MainState.categories = catsRes.value;
      hasChanges = true;
    }
    if (subsRes.status === 'fulfilled' && Array.isArray(subsRes.value)) {
      MainState.subcategories = subsRes.value;
      hasChanges = true;
    }
    if (hasChanges) {
      renderHeaderNavCategories();
      renderHomeCategoryCards();
      renderFeaturedCombos();
      if (productsUpdated && !currentHeroProdId) {
        initializeRandomHeroProduct();
      }
    }
  }).catch(() => {});
}

// Random Hero Featured Product Rotation (Changes every 15 seconds)
let heroRotationInterval = null;
let currentHeroProdId = null;

function initializeRandomHeroProduct() {
  if (!MainState.products || !MainState.products.length) return;

  // Pick initial random product
  pickAndDisplayRandomHeroProduct();

  // Clear any existing interval to prevent duplicates
  if (heroRotationInterval) clearInterval(heroRotationInterval);

  // Rotate every 15 seconds (15 * 1000 ms = 15,000 ms)
  heroRotationInterval = setInterval(() => {
    pickAndDisplayRandomHeroProduct();
  }, 15 * 1000);
}

function pickAndDisplayRandomHeroProduct() {
  const activeCategories = (MainState.categories || []).filter(c => !c.status || c.status.toLowerCase() === 'active');
  const validCatSlugs = new Set(activeCategories.map(c => (c.slug || c.id || '').toLowerCase()));
  const validCatNames = new Set(activeCategories.map(c => (c.name || '').toLowerCase()));

  // Only consider products belonging to active created categories, or fall back to all active products
  let products = (MainState.products || []).filter(p => (!p.status || (p.status.toLowerCase() !== 'archived' && p.status.toLowerCase() !== 'inactive')));
  if (activeCategories.length > 0) {
    const matched = products.filter(p => {
      const catSlug = (p.category || '').toLowerCase();
      const catName = (p.categoryName || '').toLowerCase();
      return validCatSlugs.has(catSlug) || validCatNames.has(catName) || validCatSlugs.has(catName);
    });
    if (matched && matched.length > 0) {
      products = matched;
    }
  }

  if (!products || !products.length) return;

  const box = document.getElementById('heroFeaturedBox');
  const badgeEl = document.getElementById('heroFeatureBadge');
  const mediaEl = document.getElementById('heroFeatureMedia');
  const titleEl = document.getElementById('heroFeatureTitle');
  const descEl = document.getElementById('heroFeatureDesc');
  const priceEl = document.getElementById('heroFeaturePrice');
  const btnEl = document.getElementById('heroFeatureBtn');

  if (!box || !btnEl) return;

  // Pick a random product different from the current one if more than 1 exist
  let pool = products;
  if (products.length > 1 && currentHeroProdId) {
    pool = products.filter(p => p.id !== currentHeroProdId);
    if (!pool.length) pool = products;
  }
  const randomProd = pool[Math.floor(Math.random() * pool.length)];
  if (!randomProd) return;
  currentHeroProdId = randomProd.id;

  // Smooth fade-out and fade-in transition
  box.style.opacity = '0';
  box.style.transform = 'translateY(10px)';

  setTimeout(() => {
    // 1. Badge
    if (badgeEl) {
      badgeEl.textContent = randomProd.badge ? randomProd.badge : (randomProd.comboType ? randomProd.comboType : 'Authentic Heritage');
    }

    // 2. Media / Image — Always display real product image
    if (mediaEl) {
      let prodImg = randomProd.image || randomProd.imageUrl;
      if (!prodImg) {
        const n = (randomProd.name || '').toLowerCase();
        const c = (randomProd.category || randomProd.categoryName || '').toLowerCase();
        if (n.includes('mom') || c.includes('mother') || c.includes('maternity')) prodImg = 'assets/images/placeholder-mom.svg';
        else if (n.includes('combo') || c.includes('matching') || c.includes('gift')) prodImg = 'assets/images/placeholder-combo.svg';
        else prodImg = 'assets/images/placeholder-baby.svg';
      }

      mediaEl.innerHTML = `
        <div class="home-hero-media-box">
          <img src="${prodImg}" alt="${randomProd.name}" class="home-hero-img" loading="eager" onerror="this.src='assets/images/placeholder-baby.svg';">
        </div>
      `;
    }

    // 3. Title
    if (titleEl) {
      titleEl.textContent = randomProd.name;
    }

    // 4. Description
    if (descEl) {
      descEl.textContent = randomProd.description
        ? (randomProd.description.length > 75 ? randomProd.description.substring(0, 72) + '...' : randomProd.description)
        : 'Gentle, breathable organic cotton clothing for babies &amp; comfortable nursing outfits for mothers.';
    }

    // 5. Price
    const sizeOpt = (randomProd.sizes && randomProd.sizes[0]) || (randomProd.weights && randomProd.weights[0]) || { price: 199, originalPrice: 250 };
    if (priceEl) {
      priceEl.innerHTML = `₹${sizeOpt.price} ${sizeOpt.originalPrice ? `<span style="font-size: 14px; text-decoration: line-through; opacity: 0.7;">₹${sizeOpt.originalPrice}</span>` : ''}`;
    }

    // 6. "Order Now" button linking to that exact product page
    btnEl.href = `/product.html?id=${encodeURIComponent(randomProd.id)}`;
    btnEl.textContent = 'Order Now';

    // Fade back in
    box.style.opacity = '1';
    box.style.transform = 'translateY(0)';
  }, 300);
}

// Mobile Menu Drawer Toggle
function toggleMobileMenu(isOpen) {
  const drawer = document.getElementById('mobileMenuDrawer');
  const overlay = document.getElementById('mobileMenuOverlay');
  if (drawer) drawer.classList.toggle('active', isOpen);
  if (overlay) overlay.classList.toggle('active', isOpen);
  document.body.style.overflow = isOpen ? 'hidden' : '';
}

// Desktop Header Dropdown Toggle & Click-outside Handling
function toggleNavDropdown(e, linkEl) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  const item = linkEl ? linkEl.closest('.nav-item-dropdown') : null;
  if (!item) return;
  const isAlreadyOpen = item.classList.contains('is-open');
  closeAllNavDropdowns();
  if (!isAlreadyOpen) {
    if (window.positionDropdownMenu) window.positionDropdownMenu(item);
    item.classList.add('is-open');
  }
}

function closeAllNavDropdowns() {
  document.querySelectorAll('.nav-item-dropdown.is-open').forEach(el => el.classList.remove('is-open'));
}

window.toggleNavDropdown = toggleNavDropdown;
window.closeAllNavDropdowns = closeAllNavDropdowns;
window.renderHeaderNavCategories = renderHeaderNavCategories;

document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-item-dropdown')) {
    closeAllNavDropdowns();
  }
});

// Helper to determine if a subcategory belongs to a parent category
function subcategoryBelongsToCategory(sub, targetCatKey, categories = []) {
  if (!sub || !sub.parent || !targetCatKey || targetCatKey === 'all') return false;
  const rawKey = (targetCatKey || '').toLowerCase().trim();
  const normKey = rawKey.replace(/[^a-z0-9]/g, '');

  const activeCatObj = (categories || []).find(c => {
    const cId = (c.id || '').toLowerCase().trim();
    const cSlug = (c.slug || '').toLowerCase().trim();
    const cName = (c.name || '').toLowerCase().trim();
    return cId === rawKey || cSlug === rawKey || cName === rawKey ||
           (cSlug && cSlug.replace(/[^a-z0-9]/g, '') === normKey) ||
           (cName && cName.replace(/[^a-z0-9]/g, '') === normKey);
  });

  const validParents = new Set([rawKey, normKey]);
  if (activeCatObj) {
    if (activeCatObj.id) { validParents.add(activeCatObj.id.toLowerCase().trim()); validParents.add(activeCatObj.id.toLowerCase().replace(/[^a-z0-9]/g, '')); }
    if (activeCatObj.slug) { validParents.add(activeCatObj.slug.toLowerCase().trim()); validParents.add(activeCatObj.slug.toLowerCase().replace(/[^a-z0-9]/g, '')); }
    if (activeCatObj.name) { validParents.add(activeCatObj.name.toLowerCase().trim()); validParents.add(activeCatObj.name.toLowerCase().replace(/[^a-z0-9]/g, '')); }
  }

  const subParent = (sub.parent || '').toLowerCase().trim();
  const subParentNorm = subParent.replace(/[^a-z0-9]/g, '');
  return validParents.has(subParent) || validParents.has(subParentNorm);
}

// Render dynamic created categories in Header Nav & Left-side Mobile Drawer
function renderHeaderNavCategories() {
  const navContainer = document.getElementById('mainHeaderNavLinks');
  const mobileCatList = document.getElementById('mobileCategoriesList');
  const footerCatList = document.getElementById('footerCategoriesList');

  const categories = MainState.categories || [];
  const subcategories = MainState.subcategories || [];

  // ── Desktop Header Navbar ────────────────────────────────────
  if (navContainer) {
    let html = `
      <li><a href="/" class="nav-link active">Home</a></li>
      <li><a href="/catalog.html" class="nav-link">All Products</a></li>
    `;

    categories.forEach(cat => {
      const catKey = cat.slug || cat.id;
      const catSubs = subcategories.filter(s =>
        subcategoryBelongsToCategory(s, catKey, categories)
      );

      if (catSubs.length === 0) {
        // Simple link — no dropdown
        html += `
          <li>
            <a href="catalog.html?cat=${encodeURIComponent(catKey)}" class="nav-link">
              ${cat.name}
            </a>
          </li>
        `;
      } else {
        // Dropdown with subcategories
        const subItems = catSubs.map(sub => `
          <a href="catalog.html?cat=${encodeURIComponent(catKey)}&subcat=${encodeURIComponent(sub.name)}"
             class="nav-dropdown-item" onclick="closeAllNavDropdowns();">
            <span>${sub.name}</span>
          </a>
        `).join('');

        html += `
          <li class="nav-item-dropdown">
            <a href="javascript:void(0)" class="nav-link" aria-haspopup="true" onclick="toggleNavDropdown(event, this)">
              ${cat.name}
              <svg width="11" height="7" viewBox="0 0 11 7" fill="none" style="opacity:0.6;transition:transform 0.2s" aria-hidden="true">
                <path d="M1 1L5.5 6L10 1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </a>
            <ul class="nav-dropdown-menu" role="menu">
              ${subItems}
              <a href="catalog.html?cat=${encodeURIComponent(catKey)}" class="nav-dropdown-item view-all-sub" onclick="closeAllNavDropdowns();">
                View All ${cat.name}
              </a>
            </ul>
          </li>
        `;
      }
    });

    navContainer.innerHTML = html;
  }

  // ── Mobile Left Drawer Menu ──────────────────────────────────
  if (mobileCatList) {
    mobileCatList.innerHTML = categories.map(cat => {
      const catKey = cat.slug || cat.id;
      const catSubs = subcategories.filter(s =>
        subcategoryBelongsToCategory(s, catKey, categories)
      );

      let subHtml = '';
      if (catSubs.length > 0) {
        subHtml = `
          <ul class="mobile-subcat-list">
            <li>
              <a class="mobile-subcat-item view-all-sub"
                 href="catalog.html?cat=${encodeURIComponent(catKey)}"
                 onclick="toggleMobileMenu(false);">
                <span>View All ${cat.name} →</span>
              </a>
            </li>
            ${catSubs.map(sub => `
              <li>
                <a class="mobile-subcat-item"
                   href="catalog.html?cat=${encodeURIComponent(catKey)}&subcat=${encodeURIComponent(sub.name)}"
                   onclick="toggleMobileMenu(false);">
                  <span>${sub.name}</span>
                </a>
              </li>
            `).join('')}
          </ul>
        `;
      }

      const catImg = cat.image || cat.imageUrl || 'assets/images/placeholder-baby.svg';

      return `
        <li>
          <div style="display:flex;align-items:center;width:100%;justify-content:space-between;">
            <a class="mobile-nav-item" href="catalog.html?cat=${encodeURIComponent(catKey)}"
               onclick="toggleMobileMenu(false);" style="flex:1;">
              <img src="${catImg}" alt="${cat.name}" style="width:20px;height:20px;border-radius:4px;object-fit:cover;margin-right:8px;" onerror="this.style.display='none'">
              <span>${cat.name}</span>
            </a>
            ${catSubs.length > 0 ? `
              <button type="button" class="mobile-cat-expand-btn" onclick="toggleMobileSubcats(event, '${catKey}')"
                style="background:none;border:none;padding:10px 14px;cursor:pointer;color:inherit;display:flex;align-items:center;" aria-label="Toggle ${cat.name} subcategories">
                <span class="mobile-cat-expand-arrow" id="arrow-${catKey}" style="font-size:11px;opacity:0.6;display:inline-block;transition:transform 0.2s;">▼</span>
              </button>
            ` : ''}
          </div>
          ${catSubs.length > 0 ? `<div id="mobile-subs-${catKey}" style="display:none;">${subHtml}</div>` : ''}
        </li>
      `;
    }).join('');
  }

  // ── Footer Categories List ───────────────────────────────────
  if (footerCatList && categories && categories.length > 0) {
    footerCatList.innerHTML = categories.map(cat => {
      const catKey = cat.slug || cat.id;
      return `<li><a href="/catalog.html?cat=${encodeURIComponent(catKey)}" style="color: #64748b; text-decoration: none;">${cat.name}</a></li>`;
    }).join('');
  }
}

// Toggle mobile drawer subcategory expand/collapse
function toggleMobileSubcats(event, catKey) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const panel = document.getElementById(`mobile-subs-${catKey}`);
  const arrow = document.getElementById(`arrow-${catKey}`);
  if (!panel) return;
  const isOpen = panel.style.display !== 'none';
  panel.style.display = isOpen ? 'none' : 'block';
  if (arrow) arrow.style.transform = isOpen ? '' : 'rotate(180deg)';
}
window.toggleMobileSubcats = toggleMobileSubcats;
window.toggleCatalogMobileSubcats = toggleMobileSubcats;

// Dynamically render category cards on Homepage linking to catalog.html?cat=...
function renderHomeCategoryCards() {
  const container = document.getElementById('homeCategoriesGrid');
  if (!container) return;

  const cats = (MainState.categories || []).filter(c => !c.status || c.status.toLowerCase() === 'active');
  if (!cats.length) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 32px; color: var(--text-muted);">
        <p>No categories added yet. Create categories in the Admin Dashboard.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = cats.map(cat => {
    const catKey = cat.slug || cat.id;
    const subCount = (MainState.subcategories || []).filter(s =>
      s.parent && s.parent.toLowerCase() === (cat.name || '').toLowerCase()
    ).length;
    const countLabel = subCount > 0 ? `${subCount} Subcategories` : (cat.description || 'Authentic Handcrafted');
    const catImg = cat.image || cat.imageUrl || 'assets/images/placeholder-baby.svg';

    return `
      <a href="catalog.html?cat=${encodeURIComponent(catKey)}" class="category-card" style="text-decoration: none;">
        <div class="category-card-img-wrap">
          <img src="${catImg}" alt="${cat.name}" class="category-card-img" loading="lazy" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg'">
        </div>
        <div class="category-name">${cat.name}</div>
      </a>
    `;
  }).join('');
}

// Deterministic daily seeded PRNG so Bestselling shows 10 random products and refreshes once every 1 day
function getDailyRandomProducts(products, count = 10) {
  if (!Array.isArray(products) || products.length === 0) return [];
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let seed = 2166136261;
  for (let i = 0; i < dayKey.length; i++) {
    seed ^= dayKey.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const rng = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pool = [...products].sort((a, b) => String(a.id || a.name || '').localeCompare(String(b.id || b.name || '')));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

// Render Bestselling Products on Homepage (Randomly 10 active products, rotating once every 1 day)
function renderFeaturedCombos() {
  const container = document.getElementById('featuredCombosGrid');
  if (!container) return;

  // Filter out any archived or inactive products
  const activeProducts = (MainState.products || []).filter(p => !p.status || (p.status.toLowerCase() !== 'archived' && p.status.toLowerCase() !== 'inactive'));
  const displayProducts = getDailyRandomProducts(activeProducts, 10);

  if (displayProducts.length > 0) {
    container.innerHTML = displayProducts.map((prod, idx) => createProductCardHTML(prod, idx)).join('');
    setupLazyImageObserver(container);
  } else {
    container.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 24px; color: var(--text-muted);"><a href="/catalog.html" class="btn btn-primary btn-sm">Explore All Products &rarr;</a></div>`;
  }
}

function createProductCardHTML(prod, index = 0) {
  const variants = prod.sizes || prod.weights || [];
  const getVarStock = (v) => (v && v.stock !== undefined && v.stock !== null) ? Number(v.stock) : Number(prod.stock !== undefined && prod.stock !== null ? prod.stock : 25);
  const allOos = variants.length > 0 ? variants.every(v => getVarStock(v) <= 0) : (Number(prod.stock !== undefined && prod.stock !== null ? prod.stock : 25) <= 0);
  const firstInStock = variants.find(v => getVarStock(v) > 0) || variants[0];
  const defaultVariant = firstInStock || {};
  const isWishlisted = MainState.wishlist.includes(prod.id);
  const prodImg = prod.image || prod.imageUrl;
  const isAboveFold = (typeof index === 'number' && index < 4);
  const skeletonSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 300'%3E%3Crect width='100%25' height='100%25' fill='%23f8fafc'/%3E%3C/svg%3E";

  const mediaHtml = prodImg
    ? (isAboveFold
        ? `<img src="${prodImg}" alt="${prod.name}" class="product-card-img" decoding="async" fetchpriority="high" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg';">`
        : `<img src="${skeletonSvg}" data-src="${prodImg}" alt="${prod.name}" class="product-card-img ik-lazy-img" decoding="async" loading="lazy" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg';">`)
    : `<div class="product-emoji-icon">${(prod.emoji && prod.emoji !== '🥘' ? prod.emoji : '👶')}</div>`;

  return `
    <div class="product-card" data-product-id="${prod.id}">
      <a href="product.html?id=${prod.id}" class="product-image-wrap" style="text-decoration: none; position: relative;">
        ${mediaHtml}
        ${allOos ? `<span style="position:absolute;top:10px;left:10px;background:#dc2626;color:#fff;font-weight:800;font-size:11px;padding:4px 10px;border-radius:6px;letter-spacing:0.04em;z-index:2;">OUT OF STOCK</span>` : ''}
      </a>

      <div class="product-content">
        <span class="product-category-label">${prod.comboType || prod.categoryName || prod.category || "Newborn Essentials"}</span>
        <h3 class="product-title">
          <a href="product.html?id=${prod.id}" style="color: inherit; text-decoration: none;">${prod.name}</a>
        </h3>

        <div class="product-rating">
          ${prod.reviewsCount > 0 ? `
            <span class="stars">${'★'.repeat(Math.round(prod.rating || 5))}${'☆'.repeat(5 - Math.round(prod.rating || 5))}</span>
            <span style="font-weight: 700;">${prod.rating}</span>
            <span class="review-count">(${prod.reviewsCount})</span>
          ` : `
            <span class="stars" style="color: #cbd5e1;">☆☆☆☆☆</span>
            <span class="review-count" style="color: #94a3b8; font-size: 12px;">No reviews yet</span>
          `}
        </div>

        <div class="weight-selector-row">
          ${variants.map((v, idx) => {
            const label = v.size || v.weight || '';
            const safeLabel = String(label).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            const vOos = getVarStock(v) <= 0;
            const isSel = (v === firstInStock && !vOos);
            return `
            <button class="weight-pill ${isSel ? 'selected' : ''}" ${vOos ? 'disabled' : ''} style="${vOos ? 'opacity:0.45 !important;cursor:not-allowed !important;text-decoration:line-through !important;' : ''}"
              onclick="selectCardWeight('${prod.id}', '${safeLabel}', ${v.price}, ${v.originalPrice || 0}, this, event)">
              ${label}
            </button>
          `;
          }).join('')}
        </div>

        <div class="product-card-footer">
          <div class="price-box">
            <span class="price-current" id="price-display-${prod.id}">₹${defaultVariant.price || 0}</span>
            ${defaultVariant.originalPrice ? `<span class="price-original" id="orig-display-${prod.id}">₹${defaultVariant.originalPrice}</span>` : ''}
          </div>
          <button class="btn btn-card-add btn-primary btn-sm" ${allOos ? 'disabled style="opacity:0.55;cursor:not-allowed;background:#64748b;border-color:#64748b;"' : ''} onclick="quickAddToCart('${prod.id}', event)">
            ${allOos ? 'Out of Stock' : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px;"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>Add to Cart'}
          </button>
        </div>
      </div>
    </div>
  `;
}

function selectCardWeight(productId, sizeLabel, price, origPrice, pillElement, event) {
  event.stopPropagation();
  const card = pillElement.closest('.product-card');
  card.querySelectorAll('.weight-pill').forEach(p => p.classList.remove('selected'));
  pillElement.classList.add('selected');

  const priceElem = card.querySelector(`#price-display-${productId}`);
  if (priceElem) priceElem.textContent = `₹${price}`;

  const origElem = card.querySelector(`#orig-display-${productId}`);
  if (origElem && origPrice) origElem.textContent = `₹${origPrice}`;

  card.dataset.selectedSize = sizeLabel;
  card.dataset.selectedPrice = price;
}

// Quick Add to Cart
function quickAddToCart(productId, event) {
  event.stopPropagation();
  const prod = MainState.products.find(p => p.id === productId);
  if (!prod) return;

  const variants = prod.sizes || prod.weights || [];
  const card = event.target.closest('.product-card');
  const selectedLabel = card?.dataset.selectedSize || card?.dataset.selectedWeight || (variants[0] && (variants[0].size || variants[0].weight));
  const variantObj = variants.find(v => (v.size || v.weight) === selectedLabel) || variants[0] || {};

  addToCart(prod, variantObj, 1);
  showToast(`Added ${prod.name} (${variantObj.size || variantObj.weight || ''}) to your cart!`);
}

function addToCart(product, variantObj, qty = 1) {
  let cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  const sizeLabel = variantObj.size || variantObj.weight || '';
  const existingIdx = cart.findIndex(
    item => item.id === product.id && (item.size || item.weight) === sizeLabel
  );

  let imageSrc = product.image || product.imageUrl || null;
  if (!imageSrc || imageSrc.includes('placeholder-spice.svg')) {
    const liveProds = (typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? Api._getMemory('products_active') : null) ||
                      (typeof Api !== 'undefined' ? Api._memoryCache?.['products_active']?.data : null) ||
                      (typeof MainState !== 'undefined' ? MainState.products : null) ||
                      (typeof CatalogState !== 'undefined' ? CatalogState.products : null) || [];
    const liveMatch = (liveProds || []).find(p => p && (p.id === product.id || (p.name && product.name && p.name.trim().toLowerCase() === product.name.trim().toLowerCase())));
    if (liveMatch && (liveMatch.image || liveMatch.imageUrl) && !(liveMatch.image || liveMatch.imageUrl).includes('placeholder-spice.svg')) {
      imageSrc = liveMatch.image || liveMatch.imageUrl;
    }
  }

  if (existingIdx >= 0) {
    cart[existingIdx].qty += qty;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      emoji: product.emoji,
      image: imageSrc,
      size: sizeLabel,
      weight: sizeLabel,
      price: variantObj.price,
      qty: qty
    });
  }

  saveCartSafely(cart);
  MainState.cart = cart;
  updateCartBadge();

  // Meta Pixel: AddToCart
  try {
    if (typeof fbq === 'function') {
      fbq('track', 'AddToCart', {
        content_name: product.name,
        content_ids: [product.id],
        content_type: 'product',
        value: variantObj.price * qty,
        currency: 'INR'
      });
    }
  } catch (e) {}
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

function updateCartBadge() {
  const cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  const count = cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
  const badge = document.getElementById('navCartCount');
  if (badge) badge.textContent = count;
  const mobileBadge = document.getElementById('mobileDrawerCartBadge');
  if (mobileBadge) mobileBadge.textContent = count;
}

// Wishlist
function toggleWishlist(productId, event) {
  if (event) event.stopPropagation();

  let wishlist = JSON.parse(localStorage.getItem('ik_wishlist') || '[]');
  const idx = wishlist.indexOf(productId);
  if (idx >= 0) {
    wishlist.splice(idx, 1);
    showToast('Removed from wishlist');
  } else {
    wishlist.push(productId);
    showToast('Added to your wishlist');
  }

  localStorage.setItem('ik_wishlist', JSON.stringify(wishlist));
  MainState.wishlist = wishlist;
  updateWishlistBadge();
  renderFeaturedCombos();
}

function updateWishlistBadge() {
  const wishlist = JSON.parse(localStorage.getItem('ik_wishlist') || '[]');
  const badge = document.getElementById('navWishlistCount');
  if (badge) badge.textContent = wishlist.length;
  const mobileBadge = document.getElementById('mobileDrawerWishlistBadge');
  if (mobileBadge) mobileBadge.textContent = wishlist.length;
}

// Toast
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${type === 'success' ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#eab308" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>'}</span> <div>${message}</div>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// Search modal is provided globally by api.js (#searchModalOverlay).
// Search & Event Listeners
function setupHomeEventListeners() {
  const searchInput = document.getElementById('navSearchInput');
  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = searchInput.value.trim();
        window.location.href = `/catalog.html?search=${encodeURIComponent(val)}`;
      }
    });
  }
}

// ============================================================
// CUSTOMER REVIEWS CAROUSEL & MODAL LOGIC
// ============================================================
let homeApprovedReviews = [];
let currentModalReviewIndex = -1;

function applyReviewsCarouselUI(reviews) {
  const container = document.getElementById('homeReviewsCarousel');
  const prevBtn = document.getElementById('reviewPrevBtn');
  const nextBtn = document.getElementById('reviewNextBtn');
  if (!container) return;

  if (!reviews || !reviews.length) {
    container.innerHTML = `<div style="padding: 30px; text-align: center; color: var(--text-muted); width: 100%;">No approved customer reviews yet.</div>`;
    return;
  }

  const avatarColors = ['#10b981', '#f97316', '#007f54', '#059669', '#3b82f6', '#8b5cf6', '#d97706'];

  container.innerHTML = reviews.map((rev, index) => {
    const starCount = Math.max(1, Math.min(5, Number(rev.rating || 5)));
    const stars = '★'.repeat(starCount) + '☆'.repeat(5 - starCount);
    const snippet = (rev.comment || rev.body || '').trim();
    const headline = (rev.headline || rev.title || '').trim();
    const author = rev.userName || 'Verified Customer';
    const initial = (author.charAt(0) || 'K').toUpperCase();
    const avatarColor = avatarColors[index % avatarColors.length];
    const prodName = rev.productName || 'Organic Cotton Baby Wear';

    const bodyContent = headline && headline !== snippet
      ? `<strong style="color: #002a20; display: block; margin-bottom: 4px;">${headline}</strong>${snippet}`
      : snippet;

    return `
      <div class="review-carousel-card" onclick="openReviewModal('${rev.id}')" title="Click to read complete review">
        <div class="review-card-top-row">
          <div class="review-card-avatar" style="background: ${avatarColor};">${initial}</div>
          <div class="review-card-user-meta">
            <div class="review-card-author-name">${author}</div>
            <div class="review-card-verified-tag">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              Verified buyer
            </div>
          </div>
        </div>

        <div class="review-card-stars-row">${stars}</div>

        <div class="review-card-text">${bodyContent}</div>

        <div class="review-card-product-pill" title="${prodName}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
          <span>${prodName}</span>
        </div>
      </div>
    `;
  }).join('');

  // Setup arrow buttons smooth scrolling
  if (prevBtn) {
    prevBtn.onclick = () => {
      const scrollAmount = container.clientWidth > 600 ? 340 : 290;
      container.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    };
  }
  if (nextBtn) {
    nextBtn.onclick = () => {
      const scrollAmount = container.clientWidth > 600 ? 340 : 290;
      container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    };
  }
}

function renderCustomerReviewsCarousel() {
  const container = document.getElementById('homeReviewsCarousel');
  if (!container) return;

  // 1. Instant 0ms Paint from local storage
  
  // Authentic Fallback Reviews if initial fetch or storage is empty
  const defaultReviewsFallback = [
    {
      id: 'rev-def-1',
      userName: 'Anitha Ramesh',
      rating: 5,
      headline: 'So Soft & Breathable! 🌸',
      comment: 'Pure 100% organic cotton with zero rough seams. My newborn sleeps so comfortably in these jablas.',
      productName: 'Organic Cotton Newborn Jabla & Nappy Set'
    },
    {
      id: 'rev-def-2',
      userName: 'Priya Karthik',
      rating: 5,
      headline: 'Top Notch Quality 👍',
      comment: 'Super soft 100% organic cotton! Gentle on baby skin and the concealed nursing zip is a lifesaver.',
      productName: 'Mom & Baby Matching Floral Set'
    },
    {
      id: 'rev-def-3',
      userName: 'Nivetha S.',
      rating: 5,
      headline: 'Comfortable Maternity Fit',
      comment: 'The product arrived very fast, neatly packed. The hidden feeding zippers are completely discreet and super convenient.',
      productName: 'Maternity & Concealed Nursing Maxi Dress'
    },
    {
      id: 'rev-def-4',
      userName: 'Divya Subramanian',
      rating: 5,
      headline: 'Thoughtful Welcome Baby Gift',
      comment: 'Ordered the newborn hamper for my sister’s baby shower. Beautiful packaging and wonderfully soft muslin swaddles!',
      productName: 'Newborn Welcome Deluxe 7-Piece Baby Gift Box'
    }
  ];

  const local = localStorage.getItem('ik_reviews');
  if (local) {
    try {
      const parsed = JSON.parse(local);
      const approved = (parsed || []).filter(r => !r.hidden && (r.rating >= 4 || !r.rating));
      if (approved.length) {
        homeApprovedReviews = approved;
        applyReviewsCarouselUI(approved);
      }
    } catch (e) {}
  }

  // 2. Parallel Background network sync
  Api.getApprovedCustomerReviews().then(reviews => {
    if (reviews && reviews.length) {
      homeApprovedReviews = reviews;
      applyReviewsCarouselUI(reviews);
    } else if (!homeApprovedReviews.length) {
      homeApprovedReviews = defaultReviewsFallback;
      applyReviewsCarouselUI(defaultReviewsFallback);
    }
  }).catch(() => {
    if (!homeApprovedReviews.length) {
      homeApprovedReviews = defaultReviewsFallback;
      applyReviewsCarouselUI(defaultReviewsFallback);
    }
  });
}

function openReviewModal(reviewId) {
  const modal = document.getElementById('reviewDetailModal');
  if (!modal || !homeApprovedReviews.length) return;

  const idx = homeApprovedReviews.findIndex(r => r.id === reviewId);
  if (idx < 0) return;

  currentModalReviewIndex = idx;
  populateReviewModal(homeApprovedReviews[idx]);
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function populateReviewModal(rev) {
  if (!rev) return;
  const starsEl = document.getElementById('modalReviewStars');
  const headlineEl = document.getElementById('modalReviewHeadline');
  const bodyEl = document.getElementById('modalReviewBody');
  const authorEl = document.getElementById('modalReviewAuthor');
  const dateEl = document.getElementById('modalReviewDate');
  const productEl = document.getElementById('modalReviewProduct');
  const photoWrap = document.getElementById('modalReviewPhotoWrap');
  const photoEl = document.getElementById('modalReviewPhoto');
  const helpfulEl = document.getElementById('modalReviewHelpful');

  const ratingNum = Math.max(1, Math.min(5, Number(rev.rating || 5)));
  if (starsEl) starsEl.innerHTML = `${'⭐'.repeat(ratingNum)} <strong style="font-size:15px; color:#19241e; margin-left:6px;">${ratingNum}.0 / 5</strong>`;
  if (headlineEl) headlineEl.textContent = rev.headline || rev.title || 'Verified Customer Review';
  if (bodyEl) bodyEl.textContent = rev.comment || rev.body || '';
  if (authorEl) authorEl.textContent = rev.userName || 'Valued Customer';
  if (dateEl) dateEl.textContent = rev.date ? `Reviewed on ${rev.date}` : 'Verified Purchase';
  if (productEl) productEl.textContent = `Product: ${rev.productName || 'KidsandCloud Collection'}`;
  if (helpfulEl) helpfulEl.textContent = rev.helpfulCount || 0;

  if (photoWrap && photoEl) {
    if (rev.imageUrl) {
      photoEl.src = rev.imageUrl;
      photoWrap.style.display = 'block';
    } else {
      photoWrap.style.display = 'none';
      photoEl.src = '';
    }
  }
}

function closeReviewModal() {
  const modal = document.getElementById('reviewDetailModal');
  if (!modal) return;
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

function navigateModalReview(delta) {
  if (!homeApprovedReviews.length) return;
  currentModalReviewIndex = (currentModalReviewIndex + delta + homeApprovedReviews.length) % homeApprovedReviews.length;
  populateReviewModal(homeApprovedReviews[currentModalReviewIndex]);
}


// ============================================================
// CUSTOMER MOMENTS GALLERY CAROUSEL & LIGHTBOX
// ============================================================
let homeGalleryImages = [];
let currentLightboxIndex = -1;

function applyGalleryCarouselUI(images) {
  const container = document.getElementById('homeGalleryCarousel');
  const prevBtn = document.getElementById('galleryPrevBtn');
  const nextBtn = document.getElementById('galleryNextBtn');
  if (!container) return;

  if (!images || !images.length) {
    container.innerHTML = `<div style="padding: 30px; text-align: center; color: var(--text-muted); width: 100%;">No gallery photos uploaded yet.</div>`;
    return;
  }

  container.innerHTML = images.map((item) => {
    const caption = item.caption || 'Precious mom & baby moments';
    const customer = item.customerName || 'Happy Parent';
    const tag = item.productTag || 'KidsandCloud Special';

    return `
      <div class="gallery-carousel-card" onclick="openGalleryLightbox('${item.id}')" title="Click to view full photo">
        <img src="${item.imageUrl}" alt="${caption}" class="gallery-carousel-img" loading="lazy" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg'">
        <div class="gallery-zoom-badge">🔍</div>
        <div class="gallery-carousel-overlay">
          <span style="font-size: 11px; color: #4ade80; font-weight: 700; margin-bottom: 4px;">${tag}</span>
          <div class="gallery-card-caption">${caption}</div>
          <div class="gallery-card-author">👤 ${customer}</div>
        </div>
      </div>
    `;
  }).join('');

  // Setup arrow buttons smooth scrolling
  if (prevBtn) {
    prevBtn.onclick = () => {
      const scrollAmount = container.clientWidth > 600 ? 300 : 250;
      container.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    };
  }
  if (nextBtn) {
    nextBtn.onclick = () => {
      const scrollAmount = container.clientWidth > 600 ? 300 : 250;
      container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    };
  }
}

function renderCustomerGalleryCarousel() {
  const container = document.getElementById('homeGalleryCarousel');
  if (!container) return;

  // 1. Instant 0ms Paint from local storage
  const local = localStorage.getItem('ik_gallery_images');
  if (local) {
    try {
      const parsed = JSON.parse(local);
      const active = (parsed || []).filter(g => g.active !== false);
      if (active.length) {
        homeGalleryImages = active;
        applyGalleryCarouselUI(active);
      }
    } catch (e) {}
  }

  // 2. Parallel Background network sync
  Api.getGalleryImages(false).then(images => {
    if (images && images.length) {
      homeGalleryImages = images;
      applyGalleryCarouselUI(images);
    }
  }).catch(() => {});
}

function openGalleryLightbox(imageId) {
  const modal = document.getElementById('galleryLightboxModal');
  if (!modal || !homeGalleryImages.length) return;

  const idx = homeGalleryImages.findIndex(g => g.id === imageId);
  if (idx < 0) return;

  currentLightboxIndex = idx;
  populateGalleryLightbox(homeGalleryImages[idx]);
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function populateGalleryLightbox(item) {
  if (!item) return;
  const imgEl = document.getElementById('lightboxImg');
  const captionEl = document.getElementById('lightboxCaption');
  const customerEl = document.getElementById('lightboxCustomer');
  const tagEl = document.getElementById('lightboxProductTag');
  const counterEl = document.getElementById('lightboxCounter');

  if (imgEl) imgEl.src = item.imageUrl || '';
  if (captionEl) captionEl.textContent = item.caption || '';
  if (customerEl) customerEl.textContent = `Shared by ${item.customerName || 'Our Customer'}`;
  if (tagEl) tagEl.textContent = item.productTag || 'KidsandCloud Collection';
  if (counterEl) counterEl.textContent = `${currentLightboxIndex + 1} / ${homeGalleryImages.length}`;
}

function closeGalleryLightbox() {
  const modal = document.getElementById('galleryLightboxModal');
  if (!modal) return;
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

function navigateGalleryLightbox(delta) {
  if (!homeGalleryImages.length) return;
  currentLightboxIndex = (currentLightboxIndex + delta + homeGalleryImages.length) % homeGalleryImages.length;
  populateGalleryLightbox(homeGalleryImages[currentLightboxIndex]);
}

// Modal Backdrop Click & Keyboard Listeners
document.addEventListener('DOMContentLoaded', () => {
  const revModal = document.getElementById('reviewDetailModal');
  if (revModal) {
    revModal.addEventListener('click', (e) => {
      if (e.target === revModal) closeReviewModal();
    });
  }

  const galModal = document.getElementById('galleryLightboxModal');
  if (galModal) {
    galModal.addEventListener('click', (e) => {
      if (e.target === galModal) closeGalleryLightbox();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeReviewModal();
      closeGalleryLightbox();
    } else if (e.key === 'ArrowLeft') {
      if (revModal && revModal.classList.contains('open')) navigateModalReview(-1);
      if (galModal && galModal.classList.contains('open')) navigateGalleryLightbox(-1);
    } else if (e.key === 'ArrowRight') {
      if (revModal && revModal.classList.contains('open')) navigateModalReview(1);
      if (galModal && galModal.classList.contains('open')) navigateGalleryLightbox(1);
    }
  });
});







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

// Keep sticky navbar aligned directly below the sticky announcement bar
(function initStickyHeaderOffset() {
  function updateOffset() {
    const ann = document.querySelector('.top-announcement');
    const h = ann && !ann.classList.contains('announcement-hidden') ? ann.offsetHeight : 0;
    document.documentElement.style.setProperty('--announcement-h', h + 'px');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindObservers);
  } else {
    bindObservers();
  }
  function bindObservers() {
    updateOffset();
    const ann = document.querySelector('.top-announcement');
    if (ann) {
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(updateOffset).observe(ann);
      }
      if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(updateOffset).observe(ann, { attributes: true, childList: true, subtree: true });
      }
    }
    window.addEventListener('resize', updateOffset);
  }
})();

// Shoppable Video Reels Carousel (reads from /api/reels with localStorage fallback)
window.renderShoppableReels = function () {
  var section = document.getElementById('kcReelsSection');
  var track = document.getElementById('kcReelsTrack');
  if (!section || !track) return;
  function drawReels(reels) {
    if (!Array.isArray(reels) || reels.length === 0) {
      section.style.display = 'none';
      return;
    }
    section.style.display = 'block';
    track.innerHTML = reels.map(function (r, idx) {
    var url = (r.videoUrl || '').trim();
    var mediaHtml = '';
    if (/youtube\.com|youtu\.be/i.test(url)) {
      var ytId = '';
      var m1 = url.match(/shorts\/([a-zA-Z0-9_-]+)/);
      var m2 = url.match(/[?&]v=([a-zA-Z0-9_-]+)/);
      var m3 = url.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
      ytId = (m1 && m1[1]) || (m2 && m2[1]) || (m3 && m3[1]) || '';
      mediaHtml = '<iframe loading="lazy" src="https://www.youtube.com/embed/' + ytId + '?autoplay=0&mute=1&loop=1&playlist=' + ytId + '" allow="autoplay; encrypted-media" allowfullscreen></iframe>';
    } else if (/instagram\.com\/(reel|p)\//i.test(url)) {
      var cleanIg = url.split('?')[0].replace(/\/$/, '') + '/embed';
      mediaHtml = '<iframe loading="lazy" src="' + cleanIg + '" allowtransparency="true" allowfullscreen></iframe>';
    } else {
      mediaHtml = '<video id="kcReelVid_' + idx + '" src="' + url + '" preload="metadata" autoplay muted loop playsinline onclick="this.muted=!this.muted; var b=this.nextElementSibling; if(b)b.textContent=this.muted?\'🔇\':\'🔊\';" style="cursor:pointer;"></video>' +
        '<button type="button" class="kc-reel-mute-btn" onclick="var v=document.getElementById(\'kcReelVid_' + idx + '\'); if(v){v.muted=!v.muted; this.textContent=v.muted?\'🔇\':\'🔊\';}" aria-label="Toggle sound">🔇</button>';
    }
    var allProds = (window.AppState && window.AppState.products) || window.allProducts || [];
    var matchedProd = r.productId ? allProds.find(function (p) { return String(p.id) === String(r.productId); }) : null;
    var prodImg = (matchedProd && (matchedProd.image || matchedProd.imageUrl)) || r.productImage || '';
    var thumbHtml = prodImg ? '<img src="' + prodImg + '" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:8px;background:#fff;flex-shrink:0;">' : '';
    var prodName = r.productName || (matchedProd && matchedProd.name) || 'Shop Now';
    var prodPrice = r.productPrice || (matchedProd && matchedProd.price) || '0';
    var prodBar = r.productId ? (
      '<div style="position:absolute;bottom:10px;left:10px;right:10px;background:rgba(15,23,42,0.75);backdrop-filter:blur(8px);border-radius:12px;padding:10px;color:#fff;z-index:4;">' +
        '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">' +
          thumbHtml +
          '<div style="min-width:0;flex:1;">' +
            '<div style="font-family:\'Inter\',sans-serif !important;font-size:13px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + prodName + '</div>' +
            '<div style="font-family:\'Inter\',sans-serif !important;font-size:13px;font-weight:600;color:#e2e8f0;margin-top:2px;">₹' + prodPrice + '</div>' +
          '</div>' +
        '</div>' +
        '<a href="/product.html?id=' + r.productId + '" style="display:block;width:100%;text-align:center;background:#ffffff;color:#0f172a;border-radius:8px;padding:7px 10px;font-family:\'Inter\',sans-serif !important;font-size:13px;font-weight:700;text-decoration:none;box-sizing:border-box;">Shop Now</a>' +
      '</div>'
    ) : '';
    return '<div class="kc-reel-card"><div class="kc-reel-media-wrap">' + mediaHtml + prodBar + '</div></div>';
    }).join('');
  }
  fetch('/api/reels').then(function (r) { return r.json(); }).then(drawReels).catch(function () {
    try { drawReels(JSON.parse(localStorage.getItem('kc_shoppable_reels') || '[]')); } catch (e) {}
  });
};
document.addEventListener('DOMContentLoaded', function () {
  if (window.renderShoppableReels) window.renderShoppableReels();
});
