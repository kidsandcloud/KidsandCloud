// Helper function to match clothing sizes flexibly (e.g. S, M, L, XL, XXL, XXXL, 0/Newborn, Other)
function matchClothingSize(variantSize, selectedSizes) {
  if (!variantSize) return false;
  const v = String(variantSize).trim().toLowerCase();
  
  return selectedSizes.some(sel => {
    const s = String(sel).trim().toLowerCase();
    
    if (s === 'other') {
      const standardSingle = ['0', 'o', 'xs', 's', 'm', 'l', 'xl', 'xxl', 'xxxl', '2xl', '3xl'];
      return !standardSingle.includes(v);
    }
    
    if (s === '0' || s === 'o') {
      return v === '0' || v === 'o' || v.includes('0m') || v.includes('0-') || v.includes('newborn') || v.includes('birth');
    }
    
    if (s === 's') {
      return v === 's' || v.startsWith('s ') || v.includes('s to ') || v.includes('s-') || v === 'small';
    }
    
    if (s === 'm') {
      return v === 'm' || v.includes('s to ') || v.includes('to m') || v.includes('m-') || v === 'medium';
    }
    
    if (s === 'l') {
      return v === 'l' || v.includes('s to ') || v.includes('to l') || v.includes('to xl') || v.includes('l-') || v === 'large';
    }
    
    if (s === 'xl') {
      return v === 'xl' || v.includes('to xl') || v.includes('s to xl') || v.includes('xl-');
    }
    
    if (s === 'xxl') {
      return v === 'xxl' || v === '2xl';
    }
    
    if (s === 'xxxl') {
      return v === 'xxxl' || v === '3xl';
    }
    
    return v === s || v.includes(s);
  });
}
/**
 * KidsandCloud — CATALOG PAGE LOGIC (js/catalog.js)
 * Manages the Complete Baby & Mother Clothing Catalog:
 * Category switching, Subcategories, Size Filtering, Sorting, Search, Pagination & Cart integration
 */

const CatalogState = {
  products: [],
  categories: [],
  subcategories: [],
  cart: JSON.parse(localStorage.getItem('ik_cart') || '[]'),
  wishlist: JSON.parse(localStorage.getItem('ik_wishlist') || '[]'),
  activeCategory: 'all',
  activeSubcategory: 'all',
  searchQuery: '',
  currentPage: 1,
  pageSize: 12
};

// Helper to normalize strings for forgiving matching (e.g., "soup-mix", "Soup Mix", "SoupMix", "soup_mix")
function normalizeMatchKey(str) {
  return (str || '').toString().toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Check if a category object matches the currently active category key
function isCategoryActive(cat, activeKey) {
  if (!cat || !activeKey) return false;
  if (activeKey === 'all') return false;

  const rawKey = (activeKey || '').toLowerCase().trim();
  const normKey = normalizeMatchKey(rawKey);

  const cId = (cat.id || '').toLowerCase().trim();
  const cSlug = (cat.slug || '').toLowerCase().trim();
  const cName = (cat.name || '').toLowerCase().trim();

  if (cId === rawKey || cSlug === rawKey || cName === rawKey) return true;
  if ((cId && normalizeMatchKey(cId) === normKey) ||
      (cSlug && normalizeMatchKey(cSlug) === normKey) ||
      (cName && normalizeMatchKey(cName) === normKey)) {
    return true;
  }

  // Combo matching (e.g. 'combos', 'matching-combos', 'gift-boxes')
  if ((rawKey.includes('combo') || normKey.includes('combo')) &&
      (cSlug.includes('combo') || cName.includes('combo') || cId.includes('combo'))) {
    return true;
  }

  // Soup mix matching (e.g. 'soup', 'soup-mix', 'soupmix')
  if ((rawKey.includes('soup') || normKey.includes('soup')) &&
      (cSlug.includes('soup') || cName.includes('soup') || cId.includes('soup'))) {
    return true;
  }

  return false;
}

// Check if a subcategory belongs to a specific parent category
function subcategoryBelongsToCategory(sub, targetCatKey, categories = []) {
  if (!sub || !sub.parent || !targetCatKey || targetCatKey === 'all') return false;
  const rawKey = (targetCatKey || '').toLowerCase().trim();
  const normKey = normalizeMatchKey(rawKey);

  const activeCatObj = (categories || []).find(c => isCategoryActive(c, rawKey));
  const validParents = new Set([rawKey, normKey]);

  if (activeCatObj) {
    if (activeCatObj.id) {
      validParents.add(activeCatObj.id.toLowerCase().trim());
      validParents.add(normalizeMatchKey(activeCatObj.id));
    }
    if (activeCatObj.slug) {
      validParents.add(activeCatObj.slug.toLowerCase().trim());
      validParents.add(normalizeMatchKey(activeCatObj.slug));
    }
    if (activeCatObj.name) {
      validParents.add(activeCatObj.name.toLowerCase().trim());
      validParents.add(normalizeMatchKey(activeCatObj.name));
    }
  }

  const subParent = (sub.parent || '').toLowerCase().trim();
  const subParentNorm = normalizeMatchKey(subParent);

  return validParents.has(subParent) || validParents.has(subParentNorm);
}

// Comprehensive product category matcher supporting custom categories, slugs, IDs, and names
function productMatchesCategory(prod, targetCatKey, categories = []) {
  if (!targetCatKey || targetCatKey === 'all') return true;

  const rawTarget = (targetCatKey || '').toLowerCase().trim();
  const normTarget = normalizeMatchKey(rawTarget);

  const matchedCat = (categories || []).find(c => isCategoryActive(c, rawTarget));

  const validKeys = new Set([rawTarget, normTarget]);
  if (matchedCat) {
    if (matchedCat.id) {
      validKeys.add(matchedCat.id.toLowerCase().trim());
      validKeys.add(normalizeMatchKey(matchedCat.id));
    }
    if (matchedCat.slug) {
      validKeys.add(matchedCat.slug.toLowerCase().trim());
      validKeys.add(normalizeMatchKey(matchedCat.slug));
    }
    if (matchedCat.name) {
      validKeys.add(matchedCat.name.toLowerCase().trim());
      validKeys.add(normalizeMatchKey(matchedCat.name));
    }
  }

  const pCat = (prod.category || '').toLowerCase().trim();
  const pCatNorm = normalizeMatchKey(prod.category);
  const pName = (prod.categoryName || '').toLowerCase().trim();
  const pNameNorm = normalizeMatchKey(prod.categoryName);

  // Exact or normalized match on assigned category or categoryName
  if (validKeys.has(pCat) || validKeys.has(pCatNorm) ||
      validKeys.has(pName) || validKeys.has(pNameNorm)) {
    return true;
  }

  if (matchedCat) {
    const catNameLower = (matchedCat.name || '').toLowerCase().trim();
    if (catNameLower && (pCat === catNameLower || pName === catNameLower)) {
      return true;
    }
  }

  return false;
}

function initCatalogPage() {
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
}

window.addEventListener('popstate', () => {
  handleUrlParams(true);
});

function syncNavAccountState() {
  if (typeof syncGlobalGoogleAuthUI === 'function') {
    syncGlobalGoogleAuthUI();
  }
}

window.addEventListener('ik:products-updated', (e) => {
  if (e.detail && Array.isArray(e.detail)) {
    CatalogState.products = e.detail.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
    renderProductsGrid();
  }
});

// Load Products, Categories, Subcategories with Warm-Start & Non-Blocking Background Revalidation
async function loadCatalogData() {
  // 1. Instant Warm Start from IndexedDB (IkDb) / Memory (0ms - 5ms render with all high-res photos)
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

  CatalogState.products = Array.isArray(cachedProds)
    ? cachedProds.filter(p => !p.status || p.status.toLowerCase() !== 'inactive')
    : [];
  CatalogState.categories = Array.isArray(cachedCats) ? cachedCats : [];
  CatalogState.subcategories = Array.isArray(cachedSubs) ? cachedSubs : [];
  renderHeaderNavCategories();
  renderCatalogCategoryFilters();
  renderCatalogSubcategoryPills();
  renderMobileCategoryChips();
  renderProductsGrid();

  // 2. Non-blocking parallel background network revalidation
  Promise.allSettled([
    Api.getProducts({ forceRefresh: true }),
    Api.getCategories({ forceRefresh: true }),
    Api.getSubcategories({ forceRefresh: true })
  ]).then(([prodRes, catRes, subRes]) => {
    let hasChanges = false;
    const prods = prodRes.status === 'fulfilled' ? prodRes.value : null;
    const cats = catRes.status === 'fulfilled' ? catRes.value : null;
    const subs = subRes.status === 'fulfilled' ? subRes.value : null;

    if (prods && Array.isArray(prods)) {
      CatalogState.products = prods.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      hasChanges = true;
    }
    if (cats && Array.isArray(cats)) {
      CatalogState.categories = cats;
      hasChanges = true;
    }
    if (subs && Array.isArray(subs)) {
      CatalogState.subcategories = subs;
      hasChanges = true;
    }

    if (hasChanges) {
      renderHeaderNavCategories();
      renderCatalogCategoryFilters();
      renderCatalogSubcategoryPills();
      renderMobileCategoryChips();
      renderProductsGrid();
    }
  }).catch(err => {
    console.warn('[Catalog] Background revalidation note:', err.message || err);
  });
}

// Handle query params like ?cat=mom-baby-matching or ?search=romper
function handleUrlParams(shouldRender = true) {
  const urlParams = new URLSearchParams(window.location.search);
  const cat = urlParams.get('cat');
  const subcat = urlParams.get('subcat');
  const search = urlParams.get('search');

  if (cat) {
    CatalogState.activeCategory = cat;
  }
  if (subcat) {
    CatalogState.activeSubcategory = subcat;
  }
  if (search) {
    CatalogState.searchQuery = search.trim();
    const searchInput = document.getElementById('navSearchInput');
    if (searchInput) searchInput.value = CatalogState.searchQuery;
  } else {
    CatalogState.searchQuery = '';
  }

  if (shouldRender) {
    CatalogState.currentPage = 1;
    renderCatalogCategoryFilters();
    renderCatalogSubcategoryPills();
    renderMobileCategoryChips();
    renderProductsGrid();
    renderHeaderNavCategories();
  }
}

// Mobile Menu Drawer Toggle
function toggleMobileMenu(isOpen) {
  const drawer = document.getElementById('mobileMenuDrawer');
  const overlay = document.getElementById('mobileMenuOverlay');
  if (drawer) drawer.classList.toggle('active', isOpen);
  if (overlay) overlay.classList.toggle('active', isOpen);
  document.body.style.overflow = isOpen ? 'hidden' : '';
}

// Category & Subcategory Selection
function selectNavCategory(catKey) {
  CatalogState.activeCategory = catKey;
  CatalogState.activeSubcategory = 'all';
  CatalogState.currentPage = 1;

  // Update URL search param without reload
  const url = new URL(window.location);
  if (catKey === 'all') {
    url.searchParams.delete('cat');
  } else {
    url.searchParams.set('cat', catKey);
  }
  url.searchParams.delete('subcat');
  window.history.replaceState({}, '', url);

  renderCatalogCategoryFilters();
  renderCatalogSubcategoryPills();
  renderMobileCategoryChips();
  renderProductsGrid();
  renderHeaderNavCategories();
}

function selectSubcategoryFilter(subcatName) {
  CatalogState.activeSubcategory = subcatName;
  CatalogState.currentPage = 1;

  const url = new URL(window.location);
  if (subcatName === 'all') {
    url.searchParams.delete('subcat');
  } else {
    url.searchParams.set('subcat', subcatName);
  }
  window.history.replaceState({}, '', url);

  renderCatalogSubcategoryPills();
  renderProductsGrid();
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
window.selectNavCategory = selectNavCategory;
window.selectSubcategoryFilter = selectSubcategoryFilter;
window.renderHeaderNavCategories = renderHeaderNavCategories;
window.toggleMobileMenu = toggleMobileMenu;
window.toggleCatalogMobileSubcats = toggleCatalogMobileSubcats;
window.selectMobileCategory = selectMobileCategory;
window.selectMobileSubcategory = selectMobileSubcategory;
window.renderMobileCategoryChips = renderMobileCategoryChips;
window.renderMobileSubcatChips = renderMobileSubcatChips;
window.filterWishlistOnly = filterWishlistOnly;

document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-item-dropdown')) {
    closeAllNavDropdowns();
  }
});

// Render Header Navigation Categories (with hover & click dropdowns for subcategories)
function renderHeaderNavCategories() {
  const navContainer = document.getElementById('mainHeaderNavLinks');
  const mobileCatList = document.getElementById('mobileCategoriesList');

  const categories = CatalogState.categories || [];
  const subcategories = CatalogState.subcategories || [];

  // ── Desktop Header Navbar ────────────────────────────────────
  if (navContainer) {
    const isAllProd = CatalogState.activeCategory === 'all';
    let html = `
      <li><a href="/" class="nav-link">Home</a></li>
      <li><a href="javascript:void(0)" class="nav-link ${isAllProd ? 'active' : ''}"
             onclick="selectNavCategory('all')">All Products</a></li>
    `;

    categories.forEach(cat => {
      const catKey = cat.slug || cat.id;
      const isActive = isCategoryActive(cat, CatalogState.activeCategory);
      const catSubs = subcategories.filter(s =>
        subcategoryBelongsToCategory(s, catKey, categories)
      );

      if (catSubs.length === 0) {
        html += `
          <li>
            <a href="javascript:void(0)" class="nav-link ${isActive ? 'active' : ''}"
               onclick="selectNavCategory('${catKey}')">
              ${cat.name}
            </a>
          </li>
        `;
      } else {
        const subItems = catSubs.map(sub => `
          <a href="javascript:void(0)"
             class="nav-dropdown-item ${CatalogState.activeSubcategory === sub.name ? 'active' : ''}"
             onclick="selectNavCategory('${catKey}'); selectSubcategoryFilter('${sub.name.replace(/'/g, "\\'")}'); closeAllNavDropdowns();">
            <span>${sub.name}</span>
          </a>
        `).join('');

        html += `
          <li class="nav-item-dropdown">
            <a href="javascript:void(0)" class="nav-link ${isActive ? 'active' : ''}"
               aria-haspopup="true" onclick="toggleNavDropdown(event, this)">
              ${cat.name}
              <svg width="11" height="7" viewBox="0 0 11 7" fill="none" style="opacity:0.6;transition:transform 0.2s" aria-hidden="true">
                <path d="M1 1L5.5 6L10 1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </a>
            <ul class="nav-dropdown-menu" role="menu">
              ${subItems}
              <a href="javascript:void(0)" class="nav-dropdown-item view-all-sub"
                 onclick="selectNavCategory('${catKey}'); selectSubcategoryFilter('all'); closeAllNavDropdowns();">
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
      const isActive = isCategoryActive(cat, CatalogState.activeCategory);
      const catSubs = subcategories.filter(s =>
        subcategoryBelongsToCategory(s, catKey, categories)
      );

      let subHtml = '';
      if (catSubs.length > 0) {
        subHtml = `
          <ul class="mobile-subcat-list">
            ${catSubs.map(sub => `
              <li>
                <a class="mobile-subcat-item ${CatalogState.activeSubcategory === sub.name ? 'active' : ''}"
                   href="javascript:void(0)"
                   onclick="selectNavCategory('${catKey}'); selectSubcategoryFilter('${sub.name.replace(/'/g, "\\'")}'); toggleMobileMenu(false);">
                  <span>${sub.icon || '🍱'}</span>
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
            <a class="mobile-nav-item ${isActive ? 'active' : ''}" href="javascript:void(0)"
               onclick="selectNavCategory('${catKey}'); toggleMobileMenu(false);" style="flex:1;padding-right:0;">
              <img src="${catImg}" alt="${cat.name}" style="width:20px;height:20px;border-radius:4px;object-fit:cover;margin-right:8px;" onerror="this.style.display='none'">
              <span>${cat.name}</span>
            </a>
            ${catSubs.length > 0 ? `
              <button type="button" class="mobile-cat-expand-btn" onclick="toggleCatalogMobileSubcats(event, '${catKey}')"
                style="background:none;border:none;padding:12px 14px;cursor:pointer;color:inherit;display:flex;align-items:center;" aria-label="Toggle ${cat.name} subcategories">
                <span id="arrow-${catKey}" style="font-size:11px;opacity:0.6;display:inline-block;transition:transform 0.2s;">▼</span>
              </button>
            ` : ''}
          </div>
          ${catSubs.length > 0 ? `
            <div id="mobile-subs-${catKey}" style="display:none;">
              <ul class="mobile-subcat-list">
                <li>
                  <a class="mobile-subcat-item ${CatalogState.activeSubcategory === 'all' && isActive ? 'active' : ''}"
                     href="javascript:void(0)"
                     onclick="selectNavCategory('${catKey}'); selectSubcategoryFilter('all'); toggleMobileMenu(false);">
                    <span>👉</span>
                    <span>View All ${cat.name}</span>
                  </a>
                </li>
                ${catSubs.map(sub => `
                  <li>
                    <a class="mobile-subcat-item ${CatalogState.activeSubcategory === sub.name ? 'active' : ''}"
                       href="javascript:void(0)"
                       onclick="selectNavCategory('${catKey}'); selectSubcategoryFilter('${sub.name.replace(/'/g, "\\'")}'); toggleMobileMenu(false);">
                      <span>${sub.icon || '🍱'}</span>
                      <span>${sub.name}</span>
                    </a>
                  </li>
                `).join('')}
              </ul>
            </div>
          ` : ''}
        </li>
      `;
    }).join('');
  }
}

// Toggle mobile drawer subcategory panel for catalog page
function toggleCatalogMobileSubcats(event, catKey) {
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

// Render Category filter radios in sidebar
function renderCatalogCategoryFilters() {
  const container = document.getElementById('catalogCategoryFilters');
  if (!container) return;

  const isAll = CatalogState.activeCategory === 'all';
  let html = `
    <label class="filter-checkbox">
      <input type="radio" name="catRadio" value="all" ${isAll ? 'checked' : ''}
        onchange="selectNavCategory('all')">
      All Products
    </label>
  `;

  (CatalogState.categories || []).forEach(cat => {
    const catKey = cat.slug || cat.id;
    const isChecked = isCategoryActive(cat, CatalogState.activeCategory);
    const catImg = cat.image || cat.imageUrl || 'assets/images/placeholder-baby.svg';
    html += `
      <label class="filter-checkbox" style="display:flex;align-items:center;gap:8px;">
        <input type="radio" name="catRadio" value="${catKey}" ${isChecked ? 'checked' : ''}
          onchange="selectNavCategory('${catKey}')">
        <img src="${catImg}" alt="${cat.name}" style="width:20px;height:20px;border-radius:4px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">
        <span>${cat.name}</span>
      </label>
    `;
  });

  container.innerHTML = html;
}

// Render Subcategory filter in sidebar
function renderCatalogSubcategoryPills() {
  const sidebarContainer = document.getElementById('catalogSubcategoryFilters');
  if (!sidebarContainer) return;
  const filterGroup = sidebarContainer.closest('.filter-group');

  if (CatalogState.activeCategory === 'all') {
    if (filterGroup) filterGroup.style.display = 'none';
    sidebarContainer.innerHTML = '';
    return;
  }

  // Filter ONLY child subcategories belonging to the active category
  const subsToShow = (CatalogState.subcategories || []).filter(s =>
    subcategoryBelongsToCategory(s, CatalogState.activeCategory, CatalogState.categories)
  );

  if (subsToShow.length === 0) {
    if (filterGroup) filterGroup.style.display = 'none';
    sidebarContainer.innerHTML = '';
    return;
  }

  if (filterGroup) filterGroup.style.display = 'block';

  const isAllSub = !CatalogState.activeSubcategory || CatalogState.activeSubcategory === 'all';
  let sideHtml = `
    <label class="filter-checkbox">
      <input type="radio" name="subcatRadio" value="all" ${isAllSub ? 'checked' : ''}
        onchange="selectSubcategoryFilter('all')">
      All Subcategories
    </label>
  `;

  subsToShow.forEach(sub => {
    const isSubActive = CatalogState.activeSubcategory && CatalogState.activeSubcategory.toLowerCase() === sub.name.toLowerCase();
    sideHtml += `
      <label class="filter-checkbox">
        <input type="radio" name="subcatRadio" value="${sub.name.replace(/'/g, "\\'")}" ${isSubActive ? 'checked' : ''}
          onchange="selectSubcategoryFilter('${sub.name.replace(/'/g, "\\'")}')">
        ${sub.icon || '🌸'} ${sub.name}
      </label>
    `;
  });

  sidebarContainer.innerHTML = sideHtml;
}

// ============================================================
// MOBILE CATEGORY & SUBCATEGORY CHIP BAR
// ============================================================

/** Render category chips in the mobile bar */
function renderMobileCategoryChips() {
  const chipsEl = document.getElementById('mobileCatChips');
  const allBtn  = document.getElementById('mobileCatAll');
  if (!chipsEl) return;

  const isAll = CatalogState.activeCategory === 'all';
  if (allBtn) allBtn.classList.toggle('active', isAll);

  chipsEl.innerHTML = (CatalogState.categories || []).map(cat => {
    const catKey  = cat.slug || cat.id;
    const isActive = isCategoryActive(cat, CatalogState.activeCategory);
    const catImg = cat.image || cat.imageUrl || 'assets/images/placeholder-baby.svg';
    return `<button class="mobile-cat-chip ${isActive ? 'active' : ''}"
      onclick="selectMobileCategory('${catKey}')">
      <img src="${catImg}" alt="${cat.name}" style="width:18px;height:18px;border-radius:3px;object-fit:cover;vertical-align:middle;margin-right:5px;" onerror="this.style.display='none'">${cat.name}
    </button>`;
  }).join('');

  // Auto-scroll active chip into view horizontally
  try {
    const activeChip = isAll ? allBtn : chipsEl.querySelector('.mobile-cat-chip.active');
    if (activeChip && typeof activeChip.scrollIntoView === 'function') {
      activeChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  } catch (e) {}

  // Re-render subcategory row based on current state
  renderMobileSubcatChips();
}

/** Render subcategory chips for the currently active category */
function renderMobileSubcatChips() {
  const subcatRow  = document.getElementById('mobileSubcatRow');
  const chipsEl    = document.getElementById('mobileSubcatChips');
  const allSubBtn  = document.getElementById('mobileSubcatAll');
  if (!subcatRow || !chipsEl) return;

  if (CatalogState.activeCategory === 'all') {
    subcatRow.style.display = 'none';
    return;
  }

  // Find ONLY child subcategories for active category
  const subs = (CatalogState.subcategories || []).filter(s =>
    subcategoryBelongsToCategory(s, CatalogState.activeCategory, CatalogState.categories)
  );

  if (subs.length === 0) {
    subcatRow.style.display = 'none';
    return;
  }

  subcatRow.style.display = 'flex';
  const isAllSub = CatalogState.activeSubcategory === 'all' || !CatalogState.activeSubcategory;
  if (allSubBtn) allSubBtn.classList.toggle('active', isAllSub);

  chipsEl.innerHTML = subs.map(sub => {
    const isActive = CatalogState.activeSubcategory &&
      CatalogState.activeSubcategory.toLowerCase() === sub.name.toLowerCase();
    return `<button class="mobile-subcat-chip ${isActive ? 'active' : ''}"
      onclick="selectMobileSubcategory('${sub.name.replace(/'/g, "\\'")}')">
      ${sub.icon || ''} ${sub.name}
    </button>`;
  }).join('');

  // Auto-scroll active subcategory chip into view horizontally
  try {
    const activeSubChip = isAllSub ? allSubBtn : chipsEl.querySelector('.mobile-subcat-chip.active');
    if (activeSubChip && typeof activeSubChip.scrollIntoView === 'function') {
      activeSubChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  } catch (e) {}
}

/** Called when a mobile category chip is tapped */
function selectMobileCategory(catKey) {
  selectNavCategory(catKey);
}

/** Called when a mobile subcategory chip is tapped */
function selectMobileSubcategory(subcatName) {
  selectSubcategoryFilter(subcatName);
  renderMobileSubcatChips();
}

// Render Products Grid

function renderProductsGrid() {
  const grid = document.getElementById('catalogProductsGrid');
  if (!grid) return;

  let filtered = (CatalogState.products || []).filter(p => !p.status || p.status.toLowerCase() !== 'inactive');

  // 1. Only filter out products if their category exists and is explicitly inactive
  const inactiveCategories = (CatalogState.categories || []).filter(c => c.status && c.status.toLowerCase() !== 'active');
  const inactiveCatSlugs = new Set(inactiveCategories.map(c => (c.slug || c.id || '').toLowerCase()));
  const inactiveCatNames = new Set(inactiveCategories.map(c => (c.name || '').toLowerCase()));

  if (inactiveCatSlugs.size > 0 || inactiveCatNames.size > 0) {
    filtered = filtered.filter(p => {
      const pCat = (p.category || '').toLowerCase();
      const pName = (p.categoryName || '').toLowerCase();
      return !inactiveCatSlugs.has(pCat) && !inactiveCatNames.has(pName);
    });
  }

  // 2. Specific Category filter
  if (CatalogState.activeCategory === 'wishlist') {
    const wishlist = JSON.parse(localStorage.getItem('ik_wishlist') || '[]');
    filtered = filtered.filter(p => wishlist.includes(p.id));
  } else if (CatalogState.activeCategory !== 'all') {
    filtered = filtered.filter(p => productMatchesCategory(p, CatalogState.activeCategory, CatalogState.categories));
  }

  // Subcategory filter
  if (CatalogState.activeSubcategory && CatalogState.activeSubcategory !== 'all') {
    const targetSub = CatalogState.activeSubcategory.toLowerCase();
    filtered = filtered.filter(p => {
      return (
        (p.subcategory && p.subcategory.toLowerCase() === targetSub) ||
        (p.comboType && p.comboType.toLowerCase() === targetSub) ||
        (p.name && p.name.toLowerCase().includes(targetSub))
      );
    });
  }

  // Clothing Size filter
  const selectedSizeCheckboxes = Array.from(document.querySelectorAll('.filter-weight:checked')).map(cb => cb.value);
  if (selectedSizeCheckboxes.length > 0) {
    filtered = filtered.filter(p => {
      const variants = p.sizes || p.weights || [];
      return variants.some(v => matchClothingSize(v.size || v.weight, selectedSizeCheckboxes));
    });
  }

  // Search query filter
  if (CatalogState.searchQuery) {
    const q = CatalogState.searchQuery.toLowerCase();
    filtered = filtered.filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      (p.categoryName || '').toLowerCase().includes(q) ||
      (p.subcategory || '').toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    );
  }

  // Sort
  const sortVal = document.getElementById('sortSelect')?.value || 'featured';
  const getBasePrice = (p) => {
    const vars = (p.sizes && p.sizes.length) ? p.sizes : ((p.weights && p.weights.length) ? p.weights : []);
    return Number((vars[0] && vars[0].price) || 0);
  };
  if (sortVal === 'price-low') {
    filtered.sort((a, b) => getBasePrice(a) - getBasePrice(b));
  } else if (sortVal === 'price-high') {
    filtered.sort((a, b) => getBasePrice(b) - getBasePrice(a));
  } else if (sortVal === 'rating') {
    filtered.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
  }

  const countElem = document.getElementById('catalogCount');
  if (countElem) {
    if (CatalogState.searchQuery) {
      countElem.innerHTML = `Found <strong>${filtered.length}</strong> items for "<strong>${CatalogState.searchQuery.replace(/</g, '&lt;')}</strong>"`;
    } else {
      let catLabel = 'All Categories';
      if (CatalogState.activeCategory !== 'all') {
        const activeCatObj = (CatalogState.categories || []).find(c => isCategoryActive(c, CatalogState.activeCategory));
        catLabel = activeCatObj ? activeCatObj.name : CatalogState.activeCategory;
      }
      const subLabel = CatalogState.activeSubcategory && CatalogState.activeSubcategory !== 'all' ? ` &middot; "${CatalogState.activeSubcategory}"` : '';
      countElem.innerHTML = `Showing <strong>${filtered.length}</strong> products in <strong>${catLabel}</strong>${subLabel}`;
    }
  }

  if (filtered.length === 0) {
    renderCatalogPagination(0);
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px;">
        <div style="font-size: 48px; margin-bottom: 12px;">🔍</div>
        <h3>No products found</h3>
        <p style="color: var(--text-muted); margin-bottom: 16px;">Try adjusting your search, category, or size selection.</p>
        <button class="btn btn-secondary btn-sm" onclick="CatalogState.searchQuery=''; const si=document.getElementById('navSearchInput'); if(si) si.value=''; selectSubcategoryFilter('all'); selectNavCategory('all');">Reset Filters</button>
      </div>`;
    return;
  }

  const pageSize = CatalogState.pageSize || 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  if (!CatalogState.currentPage || CatalogState.currentPage < 1) CatalogState.currentPage = 1;
  if (CatalogState.currentPage > totalPages) CatalogState.currentPage = totalPages;

  const startIdx = (CatalogState.currentPage - 1) * pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + pageSize);

  grid.innerHTML = pageItems.map((prod, idx) => createProductCardHTML(prod, idx)).join('');
  setupLazyImageObserver(grid);
  renderCatalogPagination(filtered.length);
}

function renderCatalogPagination(totalItems) {
  const wrap = document.getElementById('catalogPagination');
  const pagesEl = document.getElementById('paginationPages');
  const prevBtn = document.getElementById('paginationPrevBtn');
  const nextBtn = document.getElementById('paginationNextBtn');
  if (!wrap || !pagesEl) return;

  const pageSize = CatalogState.pageSize || 12;
  const totalPages = Math.ceil(totalItems / pageSize);
  if (totalPages <= 1) {
    wrap.style.display = 'none';
    pagesEl.innerHTML = '';
    return;
  }

  const cur = CatalogState.currentPage || 1;
  wrap.style.display = 'flex';
  if (prevBtn) {
    prevBtn.disabled = cur <= 1;
    prevBtn.classList.toggle('disabled', cur <= 1);
  }
  if (nextBtn) {
    nextBtn.disabled = cur >= totalPages;
    nextBtn.classList.toggle('disabled', cur >= totalPages);
  }

  let html = '';
  for (let p = 1; p <= totalPages; p++) {
    html += `<button type="button" class="pagination-page-btn ${p === cur ? 'active' : ''}" onclick="goToCatalogPage(${p})">${p}</button>`;
  }
  pagesEl.innerHTML = html;
}

function changeCatalogPage(delta) {
  goToCatalogPage((CatalogState.currentPage || 1) + delta);
}

function goToCatalogPage(page) {
  CatalogState.currentPage = Math.max(1, Number(page) || 1);
  renderProductsGrid();
  const grid = document.getElementById('catalogProductsGrid');
  if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
window.changeCatalogPage = changeCatalogPage;
window.goToCatalogPage = goToCatalogPage;

// Create Card HTML linking to product.html?id=prodId
function createProductCardHTML(prod, index = 0) {
  const variants = prod.sizes || prod.weights || [];
  const getVarStock = (v) => (v && v.stock !== undefined && v.stock !== null) ? Number(v.stock) : Number(prod.stock !== undefined && prod.stock !== null ? prod.stock : 25);
  const allOos = variants.length > 0 ? variants.every(v => getVarStock(v) <= 0) : (Number(prod.stock !== undefined && prod.stock !== null ? prod.stock : 25) <= 0);
  const firstInStock = variants.find(v => getVarStock(v) > 0) || variants[0];
  const defaultVariant = firstInStock || {};
  const isWishlisted = CatalogState.wishlist.includes(prod.id);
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
              onclick="selectCardSize('${prod.id}', '${safeLabel}', ${v.price}, ${v.originalPrice || 0}, this, event)">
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

function selectCardSize(productId, sizeLabel, price, origPrice, pillElement, event) {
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
// Backward-compat alias
const selectCardWeight = selectCardSize;

// Quick Add to Cart
function quickAddToCart(productId, event) {
  event.stopPropagation();
  const prod = CatalogState.products.find(p => p.id === productId);
  if (!prod) return;

  const variants = prod.sizes || prod.weights || [];
  const card = event.target.closest('.product-card');
  const selectedLabel = card?.dataset.selectedSize || card?.dataset.selectedWeight || (variants[0] && (variants[0].size || variants[0].weight));
  const variantObj = variants.find(v => (v.size || v.weight) === selectedLabel) || variants[0] || {};

  addToCart(prod, variantObj, 1);
  showToast(`Added ${prod.name} (${variantObj.size || variantObj.weight || ''}) to your cart! 🛒`);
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
      weight: sizeLabel,  // backward compat for cart page
      price: variantObj.price,
      qty: qty
    });
  }

  saveCartSafely(cart);
  CatalogState.cart = cart;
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
    showToast('Added to your wishlist ❤️');
  }

  localStorage.setItem('ik_wishlist', JSON.stringify(wishlist));
  CatalogState.wishlist = wishlist;
  updateWishlistBadge();
  renderProductsGrid();
}

function updateWishlistBadge() {
  const wishlist = JSON.parse(localStorage.getItem('ik_wishlist') || '[]');
  const badge = document.getElementById('navWishlistCount');
  if (badge) badge.textContent = wishlist.length;
  const mobileBadge = document.getElementById('mobileDrawerWishlistBadge');
  if (mobileBadge) mobileBadge.textContent = wishlist.length;
}

function filterWishlistOnly() {
  CatalogState.activeCategory = 'wishlist';
  CatalogState.activeSubcategory = 'all';
  renderProductsGrid();
  renderCatalogCategoryFilters();
}
window.filterWishlistOnly = filterWishlistOnly;

// Live Search
function handleSearch(query) {
  CatalogState.searchQuery = (query || '').trim();
  CatalogState.currentPage = 1;
  renderProductsGrid();
}

// Toast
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

// Event Listeners
function setupCatalogEventListeners() {
  const searchInput = document.getElementById('navSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => handleSearch(e.target.value));
  }

  document.querySelectorAll('.filter-weight').forEach(cb => {
    cb.addEventListener('change', () => { CatalogState.currentPage = 1; renderProductsGrid(); });
  });

  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => { CatalogState.currentPage = 1; renderProductsGrid(); });
  }
}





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
