/**
 * KidsandCloud — ADMIN BUSINESS MANAGER SCRIPT
 * Implements sidebar sections: Orders, Products, Users, Subcategories, Shipping, Blogs, Inventory Alerts, Best Sellers
 */

// Admin Toast Notification (non-blocking feedback)
function showAdminToast(message, type = 'success') {
  let toast = document.getElementById('adminToastNotif');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'adminToastNotif';
    toast.style.cssText = `
      position: fixed; bottom: 24px; right: 24px; z-index: 99999;
      padding: 14px 22px; border-radius: 10px; font-size: 14px; font-weight: 600;
      color: #fff; box-shadow: 0 6px 24px rgba(0,0,0,0.18);
      transition: opacity 0.35s ease, transform 0.35s ease;
      max-width: 380px; line-height: 1.5;
    `;
    document.body.appendChild(toast);
  }
  toast.style.background = type === 'error' ? '#ef4444' : '#059669';
  toast.textContent = message;
  toast.style.opacity = '1';
  toast.style.transform = 'translateY(0)';
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
  }, 3200);
}

async function hydrateAndRenderAdminDashboard() {
  // 1. Instant local render (0ms wait) so orders & stats show up immediately on full page load
  try {
    AdminState.orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
    AdminState.abandonedCheckouts = JSON.parse(localStorage.getItem('ik_abandoned_checkouts') || '[]');
    AdminState.products = JSON.parse(localStorage.getItem('ik_products') || '[]');
    const cachedCod = localStorage.getItem('ik_cod_enabled');
    if (cachedCod !== null) {
      const codSelect = document.getElementById('adminCodStatusSelect');
      if (codSelect) codSelect.value = (cachedCod === 'false' ? 'false' : 'true');
      updateCodAdminBadgePreview(cachedCod === 'false' ? 'false' : 'true');
    }
    autoEnrichOrders();
    renderOrdersTable();
    updateStatCards();
    renderAbandonedCheckoutsTable();
  } catch (e) {
    console.warn('[Admin] Local instant render notice:', e);
  }

  // 2. Fetch live data from server and refresh UI
  try {
    await loadAdminData();
  } catch (err) {
    console.error('[Admin] loadAdminData failed:', err);
  }

  // 3. Ensure all views are rendered
  try {
    renderOrdersTable();
    renderProductsTable();
    initDefaultProductVariants();
    renderInventoryAlerts();
    renderBestSellers();
    renderUsersList();
    renderCategoriesTable();
    renderSubcategories();
    renderShippingSettings();
    renderCouponsTable();
    renderComboConfigsTable();
    renderAbandonedCheckoutsTable();
    populateComboProductDropdown();
  } catch (e) {
    console.error('[Admin] UI completion error:', e);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  checkAdminAuth();
  setupSidebarNavigation();
  if (typeof checkNotificationPermissionUI === 'function') {
    checkNotificationPermissionUI();
  }

  const isLoggedIn = sessionStorage.getItem('ik_admin_logged_in') === 'true' && Boolean(sessionStorage.getItem('ik_admin_token'));
  if (!isLoggedIn) {
    return;
  }

  await hydrateAndRenderAdminDashboard();

  // If ?id=prodId is passed in URL, automatically navigate to products tab and open for editing
  const urlParams = new URLSearchParams(window.location.search);
  const editId = urlParams.get('id');
  if (editId) {
    switchAdminTab('products');
    setTimeout(() => { editProduct(editId); }, 150);
  }
});

// Admin Authentication State & Helpers
async function sha256HexAdmin(text) {
  try {
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode(text);
      const hashBuf = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) { }
  return '';
}

function checkAdminAuth() {
  const isLocalHost = typeof window !== 'undefined' && window.location && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.startsWith('192.168.') ||
    window.location.hostname.startsWith('10.')
  );
  const token = sessionStorage.getItem('ik_admin_token');
  // On live production server, unsigned local dev tokens cannot pass AdminAuthFilter
  if (!isLocalHost && token && (token.startsWith('admin-token-') || token.startsWith('local-admin-token-'))) {
    sessionStorage.removeItem('ik_admin_token');
    sessionStorage.removeItem('ik_admin_logged_in');
  }

  // Check active session with valid backend admin token
  const isLoggedIn = sessionStorage.getItem('ik_admin_logged_in') === 'true' && Boolean(sessionStorage.getItem('ik_admin_token'));
  const loginScreen = document.getElementById('adminLoginScreen');
  const appShell = document.getElementById('adminAppShell');

  if (!isLoggedIn) {
    if (loginScreen) loginScreen.style.setProperty('display', 'flex', 'important');
    if (appShell) appShell.style.setProperty('display', 'none', 'important');
  } else {
    if (loginScreen) loginScreen.style.setProperty('display', 'none', 'important');
    if (appShell) {
      appShell.style.setProperty('display', 'flex', 'important');
      appShell.style.flexDirection = 'column';
    }
  }
}

async function handleAdminLogin(event) {
  if (event) event.preventDefault();
  const user = (document.getElementById('adminLoginUser').value || '').trim().toLowerCase();
  const pass = (document.getElementById('adminLoginPass').value || '').trim();
  const errBox = document.getElementById('loginErrorMessage');
  const submitBtn = event && event.target ? event.target.querySelector('button[type="submit"]') : null;

  if (!user || !pass) {
    if (errBox) {
      errBox.textContent = 'Please enter both username and password.';
      errBox.style.display = 'block';
    }
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Verifying...';
  }

  // 1. ALWAYS verify against backend to obtain a signed server token for AdminAuthFilter
  try {
    const res = await fetch(`${API_BASE_URL}/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: user, password: pass })
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok && data && data.token) {
      sessionStorage.setItem('ik_admin_token', data.token);
      sessionStorage.setItem('ik_admin_logged_in', 'true');
      localStorage.removeItem('ik_admin_logged_in');
      if (errBox) errBox.style.display = 'none';
      checkAdminAuth();
      if (typeof showAdminToast === 'function') {
        showAdminToast('Welcome, Administrator!');
      }
      hydrateAndRenderAdminDashboard();
    } else {
      if (errBox) {
        errBox.textContent = (data && data.message && data.message !== 'OK') ? data.message : 'Invalid administrator credentials. Access denied.';
        errBox.style.display = 'block';
      } else {
        alert((data && data.message) || 'Invalid administrator credentials.');
      }
    }
  } catch (err) {
    console.warn('[Admin] Server authentication unreachable:', err);
    if (errBox) {
      errBox.textContent = 'Unable to reach authentication server. Please ensure the backend is running.';
      errBox.style.display = 'block';
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '🔐 Sign In to Admin Dashboard';
    }
  }
}

function handleAdminLogout(event) {
  if (event) event.preventDefault();
  sessionStorage.removeItem('ik_admin_token');
  sessionStorage.removeItem('ik_admin_logged_in');
  localStorage.removeItem('ik_admin_logged_in');
  checkAdminAuth();
  showAdminToast('Successfully logged out.', 'info');
}

// Admin State
const AdminState = {
  activeTab: 'orders',
  orders: [],
  products: [],
  categories: [],
  registeredUsers: [],
  customers: [],
  customerFilter: 'all',
  customerSearch: '',
  users: [],
  subcategories: [],
  shippingZones: [],
  coupons: [],
  combos: [],
  comboVarietiesDraft: [],
  abandonedCheckouts: [],
  abandonedFilter: 'all',
  abandonedSearch: ''
};

async function loadAdminData() {
  // Stage 0: Instant 0ms Paint from cached IndexedDB & localStorage
  try {
    const deletedIds = new Set(JSON.parse(localStorage.getItem('ik_deleted_orders') || '["IK-2026-5976"]'));
    const cachedOrders = JSON.parse(localStorage.getItem('ik_orders') || '[]').filter(o => o && o.id && !deletedIds.has(o.id));
    const cachedAbn = JSON.parse(localStorage.getItem('ik_abandoned_checkouts') || '[]');
    if (cachedOrders.length) AdminState.orders = cachedOrders;
    if (cachedAbn.length) AdminState.abandonedCheckouts = cachedAbn;
    if (cachedOrders.length || cachedAbn.length) {
      autoEnrichOrders();
      renderOrdersTable();
      updateStatCards();
      renderAbandonedCheckoutsTable();
    }

    if (typeof Api !== 'undefined' && typeof Api.getCachedProducts === 'function') {
      Api.getCachedProducts(true).then(cp => {
        if (cp && cp.length && (!AdminState.products || !AdminState.products.length)) {
          AdminState.products = cp;
          renderProductsTable();
        }
      }).catch(() => { });
    }
    if (typeof Api !== 'undefined' && typeof Api.getCachedCategories === 'function') {
      Api.getCachedCategories().then(cc => {
        if (cc && cc.length && (!AdminState.categories || !AdminState.categories.length)) {
          AdminState.categories = cc;
          renderCategoriesTable();
        }
      }).catch(() => { });
    }
  } catch (e) { }

  try {
    // Stage 1: Load Orders & Abandoned Checkouts with top priority (fastest UI display)
    const [ordersRes, abandonedRes] = await Promise.allSettled([
      Api.getOrders(),
      Api.getAbandonedCheckouts()
    ]);

    if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value)) {
      const deletedIds = new Set(JSON.parse(localStorage.getItem('ik_deleted_orders') || '["IK-2026-5976"]'));
      AdminState.orders = ordersRes.value.filter(o => o && o.id && !deletedIds.has(o.id));
      try { localStorage.setItem('ik_orders', JSON.stringify(AdminState.orders)); } catch (e) { }
    }
    if (abandonedRes.status === 'fulfilled' && Array.isArray(abandonedRes.value)) {
      AdminState.abandonedCheckouts = abandonedRes.value;
      try { localStorage.setItem('ik_abandoned_checkouts', JSON.stringify(abandonedRes.value)); } catch (e) { }
    }

    // Immediately render active view
    autoEnrichOrders();
    renderOrdersTable();
    updateStatCards();
    renderAbandonedCheckoutsTable();

    // Stage 2: Secondary data loaded in parallel using memory cache (no forced database thrashing)
    const results = await Promise.allSettled([
      Api.getProducts(),
      Api.getCategories(),
      Api.getSubcategories(),
      Api.getShippingZones(),
      Api.getCoupons(),
      Api.getRegisteredUsers(),
      Api.getComboConfigs()
    ]);

    const [productsRes, categoriesRes, subcategoriesRes, shippingZonesRes, couponsRes, registeredUsersRes, combosRes] = results;

    if (productsRes.status === 'fulfilled' && Array.isArray(productsRes.value)) {
      AdminState.products = productsRes.value;
    }
    if (categoriesRes.status === 'fulfilled' && Array.isArray(categoriesRes.value)) {
      AdminState.categories = categoriesRes.value;
    }
    if (subcategoriesRes.status === 'fulfilled' && Array.isArray(subcategoriesRes.value)) {
      AdminState.subcategories = subcategoriesRes.value;
    }
    if (shippingZonesRes.status === 'fulfilled' && Array.isArray(shippingZonesRes.value)) {
      AdminState.shippingZones = shippingZonesRes.value;
    }
    if (couponsRes.status === 'fulfilled' && Array.isArray(couponsRes.value)) {
      AdminState.coupons = couponsRes.value;
    }
    if (registeredUsersRes.status === 'fulfilled' && Array.isArray(registeredUsersRes.value)) {
      AdminState.registeredUsers = registeredUsersRes.value;
    }
    if (combosRes.status === 'fulfilled' && Array.isArray(combosRes.value)) {
      AdminState.combos = combosRes.value;
    }
  } catch (fetchErr) {
    console.warn('[Admin] Background fetch error:', fetchErr);
  }

  // Sync Cash on Delivery (COD) Admin Status
  try {
    const codEnabled = await Api.getCodEnabled();
    const codSelect = document.getElementById('adminCodStatusSelect');
    if (codSelect) {
      codSelect.value = codEnabled ? 'true' : 'false';
    }
    updateCodAdminBadgePreview(codEnabled ? 'true' : 'false');
  } catch (e) { }

  // Always enrich and render UI with whatever was loaded
  try {
    autoEnrichOrders();
    buildCustomerDatabase();
    renderUsersList();
    updateStatCards();
    renderCategoriesTable();
    syncCategoryDropdowns();
    syncSubcategoriesDropdownForProduct();
    renderProductsTable();
    renderOrdersTable();
    renderSubcategories();
    renderInventoryAlerts();
    renderBestSellers();
    renderShippingSettings();
    renderCouponsTable();
    renderComboConfigsTable();
    renderAbandonedCheckoutsTable();
    populateComboProductDropdown();
    if (typeof loadAdminSiteControl === 'function') {
      loadAdminSiteControl();
    }
    if (typeof initOrderLiveMonitoring === 'function') {
      initOrderLiveMonitoring();
    }
    if (typeof checkNotificationPermissionUI === 'function') {
      checkNotificationPermissionUI();
    }
  } catch (renderErr) {
    console.error('[Admin] Error rendering admin views:', renderErr);
    try { renderOrdersTable(); } catch (e) { }
  }
}

// Sidebar Tab Switcher
function setupSidebarNavigation() {
  const items = document.querySelectorAll('.sidebar-item[data-tab]');
  items.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const tabName = item.getAttribute('data-tab');
      switchAdminTab(tabName);
    });
  });
}

// ==========================================================================
// MOBILE RESPONSIVE SIDEBAR DRAWER CONTROLS
// ==========================================================================
function toggleAdminSidebar(forceState) {
  const sidebar = document.getElementById('adminSidebar');
  const backdrop = document.getElementById('ikDrawerBackdrop');
  const btn = document.getElementById('ikMobileMenuBtn');
  if (!sidebar) return;

  const isOpen = (typeof forceState === 'boolean')
    ? forceState
    : !sidebar.classList.contains('sidebar-open');

  if (isOpen) {
    sidebar.classList.add('sidebar-open');
    if (backdrop) backdrop.classList.add('active');
    if (btn) btn.classList.add('active');
    document.body.classList.add('sidebar-active');
  } else {
    sidebar.classList.remove('sidebar-open');
    if (backdrop) backdrop.classList.remove('active');
    if (btn) btn.classList.remove('active');
    document.body.classList.remove('sidebar-active');
  }
}

function closeMobileSidebar() {
  toggleAdminSidebar(false);
}

// Close drawer on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeMobileSidebar();
  }
});

function switchAdminTab(tabName) {
  // Auto-close mobile drawer when switching tabs on mobile
  if (window.innerWidth <= 820) {
    closeMobileSidebar();
  }

  // Update active state on mobile horizontal quick tab bar
  document.querySelectorAll('.ik-tab-pill[data-tab]').forEach(pill => {
    pill.classList.toggle('active', pill.getAttribute('data-tab') === tabName);
  });

  AdminState.activeTab = tabName;

  // Update active sidebar item
  document.querySelectorAll('.sidebar-item[data-tab]').forEach(item => {
    item.classList.toggle('active', item.getAttribute('data-tab') === tabName);
  });

  // Switch visible tab panel
  document.querySelectorAll('.admin-tab-content').forEach(panel => {
    panel.classList.toggle('active', panel.id === `tab-${tabName}`);
  });

  // Update header title
  const titleMap = {
    'orders': 'Orders Management',
    'products': 'Product Catalog & Pricing',
    'categories': 'Categories & Taxonomies',
    'users': 'Customer Database',
    'subcategories': 'Subcategories & Taxonomies',
    'shipping': 'Shipping Zones & Logistics',
    'coupons': 'Promotional Coupons & Discounts',
    'inventory': 'Inventory Alerts & Stock Warning',
    'bestsellers': 'Best Sellers & Stock Analytics',
    'reviews': 'Customer Reviews & Shopping Experiences',
    'gallery': 'Customer Moments Gallery',
    'announcement': 'Store Announcement Bar Manager',
    'websitecontrol': 'Website Control & Maintenance Mode Hub',
    'email': 'Gmail Email Automation (smtp.gmail.com)',
    'combos': 'Mom & Baby Matching Sets Management',
    'abandoned': 'Abandoned Checkouts & Unpaid Orders',
    'whatsapp-orders': 'WhatsApp Converted Orders & Fulfillment',
    'analytics': 'Daily Website Visitors & Meta Ad Tracker'
  };

  // Load tab data when activated
  if (tabName === 'analytics') {
    loadVisitorAnalytics();
  } else if (tabName === 'whatsapp-orders') {
    renderWhatsappOrdersTable();
  } else if (tabName === 'abandoned') {
    renderAbandonedCheckoutsTable();
  } else if (tabName === 'reviews') {
    loadAdminReviews();
  } else if (tabName === 'gallery') {
    loadAdminGallery();
  } else if (tabName === 'announcement') {
    loadAdminAnnouncement();
  } else if (tabName === 'websitecontrol') {
    loadAdminSiteControl();
  } else if (tabName === 'categories') {
    renderCategoriesTable();
  } else if (tabName === 'subcategories') {
    syncCategoryDropdowns();
    renderSubcategories();
  } else if (tabName === 'products') {
    syncCategoryDropdowns();
    syncSubcategoriesDropdownForProduct();
    renderProductsTable();
  } else if (tabName === 'orders') {
    renderOrdersTable();
  } else if (tabName === 'inventory') {
    renderInventoryAlerts();
  } else if (tabName === 'bestsellers') {
    renderBestSellers();
  } else if (tabName === 'shipping') {
    renderShippingSettings();
  } else if (tabName === 'coupons') {
    renderCouponsTable();
  } else if (tabName === 'combos') {
    renderComboConfigsTable();
    renderAbandonedCheckoutsTable();
    populateComboProductDropdown();
  } else if (tabName === 'users') {
    renderUsersList();
  }

  const pageTitle = document.getElementById('adminPageTitle');
  if (pageTitle) pageTitle.textContent = titleMap[tabName] || 'Admin Dashboard';
}

function isWhatsappOrder(order) {
  if (!order) return false;
  if (order.orderSource === 'WHATSAPP') return true;
  const pm = (order.paymentMethod || '').toLowerCase();
  if (pm.includes('whatsapp') || pm.includes('upi_direct')) return true;
  const os = (order.orderSource || '').toLowerCase();
  if (os.includes('whatsapp')) return true;
  const notes = (order.notes || '').toLowerCase();
  if (notes.includes('whatsapp')) return true;
  if (Array.isArray(order.paymentHistory)) {
    const hasWaHist = order.paymentHistory.some(p => {
      const cb = (p.collectedBy || '').toLowerCase();
      const n = (p.notes || '').toLowerCase();
      return cb.includes('whatsapp') || n.includes('whatsapp');
    });
    if (hasWaHist) return true;
  }
  return false;
}
window.isWhatsappOrder = isWhatsappOrder;

function updateWhatsappStatCards() {
  const waOrders = (AdminState.orders || []).filter(isWhatsappOrder);
  const waTotalRev = waOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const waCount = waOrders.length;
  const waPendingCount = waOrders.filter(o => (o.status || '').toLowerCase() === 'pending').length;
  const waAvg = waCount > 0 ? Math.round(waTotalRev / waCount) : 0;

  const revEl = document.getElementById('waTotalRevenue');
  const countEl = document.getElementById('waTotalOrdersCount');
  const pendingEl = document.getElementById('waPendingShipmentCount');
  const avgEl = document.getElementById('waAvgOrderValue');

  if (revEl) revEl.textContent = `₹${waTotalRev.toLocaleString('en-IN')}`;
  if (countEl) countEl.textContent = `${waCount} Order${waCount === 1 ? '' : 's'}`;
  if (pendingEl) pendingEl.textContent = `${waPendingCount} Pending`;
  if (avgEl) avgEl.textContent = `₹${waAvg.toLocaleString('en-IN')}`;
}
window.updateWhatsappStatCards = updateWhatsappStatCards;

function updateStatCards() {
  if (typeof Api !== 'undefined' && typeof Api.getVisitorAnalytics === 'function') {
    Api.getVisitorAnalytics().then(d => {
      if (d) {
        const b = document.getElementById('sidebarVisitorsBadge');
        if (b) b.textContent = `${d.todayTotalVisitors || 0} TODAY`;
      }
    }).catch(() => { });
  }
  const allOrders = AdminState.orders || [];
  const totalRev = allOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const totalOrders = allOrders.length;
  const lowStockCount = (AdminState.products || []).filter(p => (p.stock || 0) < 20).length;

  // Calculate Today's / Filtered Date (IST) Orders and Revenue
  const dateInput = document.getElementById('orderDateFilter');
  const activeFilterDate = (dateInput && dateInput.value) ? dateInput.value.trim() : (typeof orderFilterState !== 'undefined' && orderFilterState.date ? orderFilterState.date : '');
  const isDateFiltered = Boolean(activeFilterDate);

  const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const targetDateYMD = isDateFiltered ? activeFilterDate : todayIST;

  let displayDate = targetDateYMD;
  try {
    const parts = targetDateYMD.split('-');
    if (parts.length === 3) {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const mIdx = parseInt(parts[1], 10) - 1;
      displayDate = `${parts[2]}-${monthNames[mIdx] || parts[1]}-${parts[0]}`;
    }
  } catch (e) { }

  const targetOrders = allOrders.filter(o => getOrderDateYMD(o) === targetDateYMD);
  const targetRev = targetOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const targetCount = targetOrders.length;

  const statRevenueLabel = document.getElementById('adminRevenueCardLabel');
  const statRevenueBadge = document.getElementById('adminRevenueCardBadge');
  const statOrdersLabel = document.getElementById('adminOrdersCardLabel');
  const statOrdersBadge = document.getElementById('adminOrdersCardBadge');

  const statTodayRev = document.getElementById('adminTodayRevenue');
  const statTodayRevSub = document.getElementById('adminTodayRevenueSub');
  const statTodayOrders = document.getElementById('adminTodayOrders');
  const statTodayOrdersSub = document.getElementById('adminTodayOrdersSub');

  if (isDateFiltered) {
    if (statRevenueLabel) statRevenueLabel.textContent = 'Date Revenue';
    if (statRevenueBadge) {
      statRevenueBadge.textContent = displayDate;
      statRevenueBadge.style.background = '#fef3c7';
      statRevenueBadge.style.color = '#b45309';
    }
    if (statTodayRev) statTodayRev.textContent = `₹${targetRev.toLocaleString('en-IN')}`;
    if (statTodayRevSub) statTodayRevSub.textContent = `${targetCount} order${targetCount === 1 ? '' : 's'} placed on ${displayDate}`;

    if (statOrdersLabel) statOrdersLabel.textContent = 'Date Orders';
    if (statOrdersBadge) {
      statOrdersBadge.textContent = displayDate;
      statOrdersBadge.style.background = '#eff6ff';
      statOrdersBadge.style.color = '#1d4ed8';
    }
    if (statTodayOrders) statTodayOrders.textContent = targetCount;
    if (statTodayOrdersSub) statTodayOrdersSub.textContent = targetCount > 0 ? `Confirmed orders on ${displayDate}` : `No orders on ${displayDate}`;
  } else {
    if (statRevenueLabel) statRevenueLabel.textContent = 'Today Revenue';
    if (statRevenueBadge) {
      statRevenueBadge.textContent = 'TODAY';
      statRevenueBadge.style.background = '#dcfce7';
      statRevenueBadge.style.color = '#15803d';
    }
    if (statTodayRev) statTodayRev.textContent = `₹${targetRev.toLocaleString('en-IN')}`;
    if (statTodayRevSub) statTodayRevSub.textContent = `${targetCount} order${targetCount === 1 ? '' : 's'} placed today (IST)`;

    if (statOrdersLabel) statOrdersLabel.textContent = 'Today Orders';
    if (statOrdersBadge) {
      statOrdersBadge.textContent = 'TODAY';
      statOrdersBadge.style.background = '#eff6ff';
      statOrdersBadge.style.color = '#1d4ed8';
    }
    if (statTodayOrders) statTodayOrders.textContent = targetCount;
    if (statTodayOrdersSub) statTodayOrdersSub.textContent = targetCount > 0 ? "Today's confirmed orders" : 'No orders yet today';
  }

  const waOrders = allOrders.filter(isWhatsappOrder);
  const waTotalRev = waOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const onlineOrders = allOrders.filter(o => !isWhatsappOrder(o));
  const onlineRev = onlineOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

  const statSales = document.getElementById('adminTotalSales');
  const statOrders = document.getElementById('adminTotalOrders');
  const statProducts = document.getElementById('adminTotalProducts');
  const statAlerts = document.getElementById('adminTotalAlerts');
  const statSalesSub = document.getElementById('adminTotalSalesSub');

  if (statSales) statSales.textContent = `₹${totalRev.toLocaleString('en-IN')}`;
  if (statOrders) statOrders.textContent = totalOrders;
  if (statProducts) statProducts.textContent = (AdminState.products || []).length;
  if (statAlerts) statAlerts.textContent = lowStockCount;

  if (statSalesSub) {
    if (waOrders.length > 0) {
      statSalesSub.innerHTML = `<span style="color:#059669; font-weight:700;">Online: ₹${onlineRev.toLocaleString('en-IN')}</span> + <span style="color:#16a34a; font-weight:700;">WhatsApp: ₹${waTotalRev.toLocaleString('en-IN')}</span>`;
    } else {
      statSalesSub.textContent = 'From online & WhatsApp customer orders';
    }
  }

  // Update WhatsApp sidebar badge
  const waBadge = document.getElementById('sidebarWhatsappOrdersBadge');
  if (waBadge) {
    if (waOrders.length > 0) {
      waBadge.textContent = waOrders.length;
      waBadge.style.display = 'inline-block';
    } else {
      waBadge.style.display = 'none';
    }
  }

  updateWhatsappStatCards();
}

// ==========================================================================
// 1. ORDERS TABLE & FULFILLMENT / SHIPMENT MANAGEMENT
// ==========================================================================

function getOrderDateYMD(order) {
  if (!order) return '';

  // 1. If orderTimeIST exists: e.g. '02 Nov 2026, 03:49 PM IST' or '29 Oct 2026, 01:35 AM IST'
  if (order.orderTimeIST) {
    const rawDatePart = String(order.orderTimeIST).split(',')[0].trim();
    const parts = rawDatePart.replace(/-/g, ' ').split(/\s+/);
    if (parts.length === 3) {
      const day = parts[0].padStart(2, '0');
      const monStr = parts[1].toLowerCase().slice(0, 3);
      const yr = parts[2];
      const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
      if (months[monStr] && yr.length === 4) {
        return `${yr}-${months[monStr]}-${day}`;
      }
    }
  }

  // 2. If order.date is in YYYY-MM-DD format
  if (order.date && /^\d{4}-\d{2}-\d{2}$/.test(String(order.date).trim())) {
    return String(order.date).trim();
  }

  // 3. If order.date is '02 Nov 2026' or '02-Nov-2026'
  if (order.date) {
    const parts = String(order.date).trim().replace(/-/g, ' ').split(/\s+/);
    if (parts.length === 3) {
      const day = parts[0].padStart(2, '0');
      const monStr = parts[1].toLowerCase().slice(0, 3);
      const yr = parts[2];
      const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
      if (months[monStr] && yr.length === 4) {
        return `${yr}-${months[monStr]}-${day}`;
      }
    }
  }

  // 4. If createdAt exists (ISO timestamp), convert to IST date (YYYY-MM-DD)
  if (order.createdAt) {
    const d = new Date(order.createdAt);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    }
  }

  // 5. Native JS Date parse
  if (order.date) {
    const d = new Date(order.date);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    }
  }

  return '';
}
window.getOrderDateYMD = getOrderDateYMD;

const orderFilterState = {
  search: '',
  date: '',
  paymentMethod: 'ALL',
  paymentStatus: 'ALL',
  orderStatus: 'ALL'
};

function applyOrderFilters() {
  const sInput = document.getElementById('orderSearchInput');
  const dInput = document.getElementById('orderDateFilter');
  const pmInput = document.getElementById('orderPaymentMethodFilter');
  const psInput = document.getElementById('orderPaymentStatusFilter');
  const osInput = document.getElementById('orderStatusFilter');

  if (sInput) orderFilterState.search = sInput.value.trim().toLowerCase();
  if (dInput) orderFilterState.date = dInput.value;
  if (pmInput) orderFilterState.paymentMethod = pmInput.value.toUpperCase();
  if (psInput) orderFilterState.paymentStatus = psInput.value.toUpperCase();
  if (osInput) orderFilterState.orderStatus = osInput.value;

  renderOrdersTable();
  if (typeof updateStatCards === 'function') updateStatCards();
}

function resetOrderFilters() {
  orderFilterState.search = '';
  orderFilterState.date = '';
  orderFilterState.paymentMethod = 'ALL';
  orderFilterState.paymentStatus = 'ALL';
  orderFilterState.orderStatus = 'ALL';

  const sInput = document.getElementById('orderSearchInput');
  const dInput = document.getElementById('orderDateFilter');
  const pmInput = document.getElementById('orderPaymentMethodFilter');
  const psInput = document.getElementById('orderPaymentStatusFilter');
  const osInput = document.getElementById('orderStatusFilter');

  if (sInput) sInput.value = '';
  if (dInput) dInput.value = '';
  if (pmInput) pmInput.value = 'ALL';
  if (psInput) psInput.value = 'ALL';
  if (osInput) osInput.value = 'ALL';

  renderOrdersTable();
  if (typeof updateStatCards === 'function') updateStatCards();
}

function renderOrdersTable() {
  const tbody = document.getElementById('adminOrdersTableBody');
  const statsSummary = document.getElementById('ordersStatsSummary');
  if (!tbody) return;

  // Online orders only; WhatsApp orders are shown exclusively in the "WhatsApp Orders" tab!
  const onlineOrders = (AdminState.orders || []).filter(o => !isWhatsappOrder(o));

  // Filter orders
  const filteredOrders = onlineOrders.filter(order => {
    // 1. Search text filter
    if (orderFilterState.search) {
      const q = orderFilterState.search;
      const idMatch = (order.id || '').toLowerCase().includes(q);
      const nameMatch = (order.customer?.name || '').toLowerCase().includes(q);
      const phoneMatch = (order.customer?.phone || '').toLowerCase().includes(q);
      const emailMatch = (order.customer?.email || '').toLowerCase().includes(q);
      const stateMatch = (order.shippingState || order.customer?.state || '').toLowerCase().includes(q);
      const rzpMatch = (order.razorpayPaymentId || '').toLowerCase().includes(q) || (order.razorpayOrderId || '').toLowerCase().includes(q);
      if (!idMatch && !nameMatch && !phoneMatch && !emailMatch && !stateMatch && !rzpMatch) {
        return false;
      }
    }

    // 2. Date filter (YYYY-MM-DD - Robust IST multi-format matching)
    if (orderFilterState.date) {
      const orderDate = getOrderDateYMD(order);
      if (orderDate !== orderFilterState.date) {
        return false;
      }
    }

    // 3. Payment Method filter
    if (orderFilterState.paymentMethod !== 'ALL') {
      const method = (order.paymentMethod || 'PREPAID').toUpperCase();
      if (method !== orderFilterState.paymentMethod) {
        return false;
      }
    }

    // 4. Payment Status filter
    if (orderFilterState.paymentStatus !== 'ALL') {
      const pStatus = (order.paymentStatus || 'PAID').toUpperCase();
      if (pStatus !== orderFilterState.paymentStatus) {
        return false;
      }
    }

    // 5. Fulfillment Status filter
    if (orderFilterState.orderStatus !== 'ALL') {
      const status = (order.status || 'Pending').toLowerCase();
      if (status !== orderFilterState.orderStatus.toLowerCase()) {
        return false;
      }
    }

    return true;
  });

  // Update Orders header stats summary (dynamically shows filtered count & revenue when filter active)
  if (statsSummary) {
    const isFiltered = Boolean(orderFilterState.date || orderFilterState.search || orderFilterState.paymentMethod !== 'ALL' || orderFilterState.paymentStatus !== 'ALL' || orderFilterState.orderStatus !== 'ALL');
    const totalOrders = onlineOrders.length;
    const paidOrders = onlineOrders.filter(o => (o.paymentStatus || '').toLowerCase() === 'paid').length;
    const partialOrders = onlineOrders.filter(o => (o.paymentStatus || '').toLowerCase() === 'partially paid').length;
    const codOrders = onlineOrders.filter(o => (o.paymentMethod || '').toLowerCase() === 'cod').length;

    if (isFiltered) {
      const filteredRev = filteredOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
      const filteredPaid = filteredOrders.filter(o => (o.paymentStatus || '').toLowerCase() === 'paid').length;
      const filteredPartial = filteredOrders.filter(o => (o.paymentStatus || '').toLowerCase() === 'partially paid').length;
      const filteredCod = filteredOrders.filter(o => (o.paymentMethod || '').toLowerCase() === 'cod').length;

      statsSummary.innerHTML = `
        <span style="background: #e0f2fe; color: #0369a1; padding: 4px 12px; border-radius: 20px; font-weight: 700;">Filtered Orders: ${filteredOrders.length} (₹${filteredRev.toLocaleString('en-IN')})</span>
        <span style="background: #dcfce7; color: #15803d; padding: 4px 10px; border-radius: 20px;">Paid: ${filteredPaid}</span>
        ${filteredPartial > 0 ? `<span style="background: #ffedd5; color: #c2410c; padding: 4px 10px; border-radius: 20px;">Partially Paid (COD): ${filteredPartial}</span>` : ''}
        ${filteredCod > 0 ? `<span style="background: #f1f5f9; color: #475569; padding: 4px 10px; border-radius: 20px;">COD: ${filteredCod}</span>` : ''}
        <span style="background: #f8fafc; color: #64748b; padding: 4px 10px; border-radius: 20px; border: 1px dashed #cbd5e1;">All Time: ${totalOrders}</span>
      `;
    } else {
      statsSummary.innerHTML = `
        <span style="background: #e2e8f0; color: #334155; padding: 4px 10px; border-radius: 20px;">Total: ${totalOrders}</span>
        <span style="background: #dcfce7; color: #15803d; padding: 4px 10px; border-radius: 20px;">Paid: ${paidOrders}</span>
        <span style="background: #ffedd5; color: #c2410c; padding: 4px 10px; border-radius: 20px;">Partially Paid (COD): ${partialOrders}</span>
        <span style="background: #f1f5f9; color: #475569; padding: 4px 10px; border-radius: 20px;">COD Orders: ${codOrders}</span>
      `;
    }
  }

  if (filteredOrders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 36px; color: var(--admin-muted);">No orders match the selected filters.</td></tr>`;
    return;
  }

  tbody.innerHTML = filteredOrders.map(order => {
    const trk = order.tracking || null;
    const hasTracking = trk && (trk.trackingNumber || trk.carrier);
    const isCod = (order.paymentMethod || '').toUpperCase() === 'COD';
    const shippingState = order.shippingState || order.customer?.state || 'Tamil Nadu';

    // Format IST Timestamp
    const istTimeDisplay = order.orderTimeIST || (order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST' : `${order.date || '2026-10-23'} IST`);

    // Payment Status Pill Styling
    const pStatus = (order.paymentStatus || (isCod ? 'Partially Paid' : 'Paid'));
    let pillClass = 'delivered';
    let pillBg = '#dcfce7';
    let pillColor = '#15803d';

    if (pStatus.toLowerCase() === 'partially paid') {
      pillBg = '#ffedd5';
      pillColor = '#c2410c';
    } else if (pStatus.toLowerCase() === 'unpaid') {
      pillBg = '#fee2e2';
      pillColor = '#b91c1c';
    } else if (pStatus.toLowerCase() === 'pending') {
      pillBg = '#fef3c7';
      pillColor = '#b45309';
    }

    const subtotal = order.subtotal || order.items?.reduce((sum, item) => sum + (item.price * item.qty), 0) || order.totalAmount;
    const discount = order.discount || 0;
    const delivery = order.deliveryFee !== undefined ? order.deliveryFee : (isCod ? 100 : 40);
    const total = order.totalAmount || Math.max(0, (subtotal + delivery) - discount);
    const amountPaid = order.amountPaid !== undefined ? order.amountPaid : (isCod ? 100 : total);
    const balanceDue = order.balanceDue !== undefined ? order.balanceDue : (isCod ? Math.max(0, total - 100) : 0);
    const courierCollect = order.courierCollectionAmount !== undefined ? order.courierCollectionAmount : balanceDue;

    return `
      <tr>
        <!-- 1. Order ID & Date/Time (IST) -->
        <td>
          <a href="javascript:void(0)" onclick="viewOrderReceipt('${order.id}')" style="font-weight: 800; font-size: 14px; color: var(--admin-blue); text-decoration: underline;" title="View Details & Receipt">#${order.id}</a>
          <div style="font-size: 11.5px; color: #475569; margin-top: 3px; font-weight: 600;">
            📅 ${istTimeDisplay}
          </div>
          <div style="font-size: 11px; color: var(--admin-muted); margin-top: 2px;">
            Date: ${order.date || 'Today'}
          </div>
          <div class="ik-mobile-only" style="margin-top: 6px;">
            <button type="button" onclick="viewOrderReceipt('${order.id}')" class="btn-sm" style="background: #0284c7; color: #ffffff; border: none; padding: 4px 8px; border-radius: 5px; font-size: 11px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;" title="View Details & Receipt">
              👁️ View Details
            </button>
          </div>
        </td>

        <!-- 2. Customer & Shipping State -->
        <td>
          <div style="font-weight: 700; color: #0f172a; font-size: 13.5px;">👤 ${order.customer?.name || 'Customer'}</div>
          <div style="font-size: 12px; color: #334155; margin-top: 2px;">
            <a href="tel:${order.customer?.phone || ''}" style="color: inherit; text-decoration: none;">📞 ${order.customer?.phone || 'N/A'}</a>
          </div>
          ${(order.customer?.phone || '').replace(/\D/g, '') ? `
            <div style="margin-top: 4px; display: flex; gap: 4px; align-items: center; flex-wrap: wrap;">
              <a href="https://wa.me/${(order.customer.phone.replace(/\D/g, '').length === 10 ? '91' : '') + order.customer.phone.replace(/\D/g, '')}?text=${encodeURIComponent('Vanakkam ' + (order.customer.name || '') + '! This is KidsandCloud regarding your Order #' + order.id + '.')}" target="_blank" rel="noopener noreferrer" style="font-size: 10.5px; color: #15803d; font-weight: 700; text-decoration: none; background: #dcfce7; border: 1px solid #bbf7d0; padding: 2px 6px; border-radius: 4px; display: inline-flex; align-items: center; gap: 2px;" title="Chat on WhatsApp">💬 WA</a>
              <a href="tel:${order.customer.phone}" style="font-size: 10.5px; color: #1d4ed8; font-weight: 700; text-decoration: none; background: #eff6ff; border: 1px solid #bfdbfe; padding: 2px 6px; border-radius: 4px; display: inline-flex; align-items: center; gap: 2px;" title="Call Customer">📞 Call</a>
              <button type="button" onclick="sendOrderWhatsappInvoice('${order.id}')" style="font-size: 10.5px; color: #047857; font-weight: 700; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 2px 6px; border-radius: 4px; cursor: pointer; display: inline-flex; align-items: center; gap: 2px;" title="Send Full Order Invoice via WhatsApp">🧾 WA Invoice</button>
            </div>
          ` : ''}
          ${order.customer?.email ? `
            <div style="font-size: 11px; color: #64748b; margin-top: 2px;">✉️ ${order.customer.email}</div>
          ` : `
            <div style="font-size: 11px; color: #b45309; background: #fef3c7; border: 1px solid #fde68a; padding: 1px 6px; border-radius: 4px; display: inline-block; margin-top: 3px; font-weight: 600;">📱 No Email (WhatsApp Invoice)</div>
          `}
          ${(order.customer?.address || order.customer?.city || order.customer?.pincode) ? `
            <div style="font-size: 11.5px; color: #334155; margin-top: 5px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 5px 8px; border-radius: 6px; line-height: 1.4;">
              🏠 <strong>${[order.customer?.address, order.customer?.city].filter(Boolean).join(', ')}</strong>${order.customer?.pincode ? ` - <span style="font-weight:700; color:#0f172a;">${order.customer.pincode}</span>` : ''}
            </div>
          ` : ''}
          <div style="margin-top: 5px;">
            <span style="font-size: 11.5px; font-weight: 700; background: ${shippingState.toLowerCase().includes('tamil') ? '#dcfce7' : '#eff6ff'}; color: ${shippingState.toLowerCase().includes('tamil') ? '#166534' : '#1d4ed8'}; padding: 2px 8px; border-radius: 6px; display: inline-flex; align-items: center; gap: 4px;">
              🚚 ${shippingState}
            </span>
          </div>
        </td>

        <!-- 3. Items & Quantities -->
        <td style="font-size: 12.5px; line-height: 1.4;">
          ${(order.items && order.items.length > 0) ? order.items.map(i => `
            <div style="margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px dashed #e2e8f0;">
              <strong>${i.qty || 1}×</strong> <span style="font-weight: 700; color: #0f172a;">${i.name}</span>
              ${i.weight ? `<span style="background:#f1f5f9; color:#475569; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:600; margin-left: 4px;">${i.weight}</span>` : ''}
              ${(i.selectedVarieties?.length || i.varieties?.length) ? `
                <div style="margin-top:3px; font-size:11px; color:#15803d; background:#ecfdf5; border:1px solid #bbf7d0; padding:3px 7px; border-radius:5px; line-height: 1.35;">
                  🌿 <strong>Combo:</strong> ${(i.selectedVarieties || i.varieties).join(', ')}
                </div>` : ''}
            </div>
          `).join('') : `
            <div style="font-size: 11.5px; color: #b45309; background: #fef3c7; border: 1px solid #fde68a; padding: 4px 8px; border-radius: 6px; font-weight: 600;">
              ⚠️ Missing Item Info (Click View Details)
            </div>
          `}
        </td>

        <!-- 4. Order Financials -->
        <td>
          <div style="font-size: 12px; color: #64748b;">Subtotal: <strong>₹${subtotal}</strong></div>
          ${discount > 0 ? `<div style="font-size: 12px; color: #16a34a;">Discount: <strong>-₹${discount}</strong></div>` : ''}
          <div style="font-size: 12px; color: #64748b;">Shipping: <strong>₹${delivery}</strong></div>
          <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 4px; border-top: 1px dashed #e2e8f0; padding-top: 3px;">
            Total: ₹${total}
          </div>
        </td>

        <!-- 5. Payment Details -->
        <td>
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
            <span style="font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 6px; background: ${isCod ? '#fef3c7' : '#e0f2fe'}; color: ${isCod ? '#b45309' : '#0369a1'};">
              ${isCod ? '💵 COD' : '💳 PREPAID'}
            </span>
            <span style="font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 6px; background: ${pillBg}; color: ${pillColor};">
              ${pStatus}
            </span>
          </div>

          <div style="font-size: 12px; color: #166534;">Paid Online: <strong>₹${amountPaid}</strong></div>

          ${isCod || balanceDue > 0 ? `
            <div style="font-size: 12px; color: #c2410c; font-weight: 700; margin-top: 2px;">
              Courier Due: ₹${courierCollect}
            </div>
          ` : `
            <div style="font-size: 11.5px; color: #64748b; margin-top: 2px;">Balance Due: ₹0</div>
          `}

          ${order.razorpayPaymentId ? `
            <div style="font-size: 10px; font-family: monospace; color: #64748b; margin-top: 4px; word-break: break-all;">
              Pay ID: ${order.razorpayPaymentId}
            </div>
          ` : ''}
        </td>

        <!-- 6. Fulfillment Status & Shipment -->
        <td>
          <div style="display: flex; flex-direction: column; gap: 6px; min-width: 190px;">
            <select onchange="handleOrderStatusChange('${order.id}', this.value)" style="padding: 4px 8px; border-radius: 6px; font-size: 12px; font-weight: 600;">
              <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>⏳ Pending</option>
              <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>📦 Processing</option>
              <option value="Shipped" ${order.status === 'Shipped' ? 'selected' : ''}>🚚 Shipped</option>
              <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>✅ Delivered</option>
              <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>❌ Cancelled</option>
            </select>

            ${hasTracking ? `
              <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 5px 8px; font-size: 11.5px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <strong style="color: #166534; font-size: 11px;">🚚 ${trk.carrier || 'Delhivery'}</strong>
                  <button type="button" onclick="openShipmentModal('${order.id}')" style="border: none; background: transparent; color: #0284c7; cursor: pointer; text-decoration: underline; font-size: 11px;">Edit</button>
                </div>
                <div style="font-family: monospace; font-weight: 700; color: #0f172a; margin-top: 2px;">
                  AWB: ${trk.trackingNumber}
                </div>
              </div>
            ` : `
              <button type="button" onclick="openShipmentModal('${order.id}')" class="btn-admin" style="background: #f8fafc; border: 1px dashed #cbd5e1; color: #475569; font-size: 11px; padding: 4px 6px; border-radius: 6px; cursor: pointer; width: 100%; text-align: left; display: flex; justify-content: space-between;">
                <span>➕ Add Tracking</span>
                <span>🚚</span>
              </button>
            `}
          </div>
        </td>

        <!-- 7. Actions -->
        <td>
          <div style="display: flex; flex-direction: column; gap: 5px;">
            <button class="btn-admin btn-admin-outline" style="padding: 4px 10px; font-size: 12px;" onclick="viewOrderReceipt('${order.id}')">
              👁️ View Receipt & Payments
            </button>
            ${isCod && balanceDue > 0 ? `
              <button class="btn-admin" style="padding: 4px 10px; font-size: 11.5px; background: #ecfdf5; border: 1px solid #10b981; color: #047857; font-weight: 700; cursor: pointer;" onclick="promptCourierCollectionModal('${order.id}')">
                💰 Collect ₹${courierCollect} Cash
              </button>
            ` : ''}
            <button class="btn-admin btn-admin-outline" style="padding: 4px 10px; font-size: 11.5px; background: #f8fafc;" onclick="openShipmentModal('${order.id}')">
              🚚 Shipment Info
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

let currentModalOrderId = null;
let currentShipmentOrderId = null;

async function handleOrderStatusChange(orderId, newStatus) {
  const ord = AdminState.orders.find(o => o.id === orderId);
  const nowIST = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }) + ' IST';

  await Api.updateOrderStatus(orderId, newStatus);
  if (ord) {
    ord.status = newStatus;
    ord.statusTimestamps = ord.statusTimestamps || {};
    ord.statusTimestamps[newStatus] = nowIST;
    if (newStatus === 'Processing') ord.processingDate = nowIST;
    else if (newStatus === 'Shipped') ord.shippedDate = nowIST;
    else if (newStatus === 'Delivered') ord.deliveredDate = nowIST;
    else if (newStatus === 'Cancelled') ord.cancelledDate = nowIST;
  }
  renderOrdersTable();
  if (currentModalOrderId === orderId && typeof viewOrderReceipt === 'function') {
    viewOrderReceipt(orderId);
  }

  if (newStatus === 'Shipped' && (!ord.tracking || !ord.tracking.trackingNumber)) {
    openShipmentModal(orderId);
  }
}

async function deleteAdminOrder(orderId) {
  if (!confirm(`Are you sure you want to completely remove order #${orderId}? This cannot be undone.`)) {
    return;
  }
  try {
    await Api.deleteOrder(orderId);
    AdminState.orders = (AdminState.orders || []).filter(o => o && o.id !== orderId);
    renderOrdersTable();
    updateStatCards();
    showAdminToast(`Order #${orderId} deleted permanently.`, 'success');
  } catch (err) {
    showAdminToast('Failed to delete order: ' + (err.message || 'Error occurred'), 'error');
  }
}
window.deleteAdminOrder = deleteAdminOrder;

// Shipment Details Modal (Create, Edit, Update, Delete)
function openShipmentModal(orderId) {
  currentShipmentOrderId = orderId;
  const ord = AdminState.orders.find(o => o.id === orderId);
  if (!ord) return;

  const modal = document.getElementById('adminShipmentModal');
  const orderIdSpan = document.getElementById('shipmentModalOrderId');
  const customerSpan = document.getElementById('shipmentModalCustomer');
  const numberInput = document.getElementById('shipmentTrackingNumber');
  const carrierInput = document.getElementById('shipmentCarrier');
  const urlInput = document.getElementById('shipmentTrackingUrl');
  const notesInput = document.getElementById('shipmentNotes');
  const deleteBtn = document.getElementById('shipmentDeleteBtn');

  if (orderIdSpan) orderIdSpan.textContent = `#${ord.id}`;
  if (customerSpan) customerSpan.textContent = `${ord.customer?.name || 'Customer'} (${ord.customer?.city || ''}, ${ord.customer?.state || ''})`;

  const trk = ord.tracking || {};
  if (numberInput) numberInput.value = trk.trackingNumber || '';
  if (carrierInput) carrierInput.value = trk.carrier || 'Delhivery Express';
  if (urlInput) urlInput.value = trk.trackingUrl || '';
  if (notesInput) notesInput.value = trk.notes || '';

  // Show or hide delete button based on whether tracking info exists
  if (deleteBtn) {
    deleteBtn.style.display = (trk.trackingNumber || trk.carrier) ? 'inline-block' : 'none';
  }
  const sendWaBtn = document.getElementById('shipmentSendWaBtn');
  if (sendWaBtn) {
    sendWaBtn.style.display = (trk.trackingNumber || trk.carrier) ? 'inline-block' : 'none';
  }

  if (modal) modal.classList.add('active');
}

function closeShipmentModal() {
  const modal = document.getElementById('adminShipmentModal');
  if (modal) modal.classList.remove('active');
  currentShipmentOrderId = null;
}

async function handleSaveShipmentDetails(event) {
  if (event) event.preventDefault();
  if (!currentShipmentOrderId) return;

  const orderId = currentShipmentOrderId;
  const trackingNumber = (document.getElementById('shipmentTrackingNumber')?.value || '').trim();
  const carrier = (document.getElementById('shipmentCarrier')?.value || '').trim();
  const trackingUrl = (document.getElementById('shipmentTrackingUrl')?.value || '').trim();
  const notes = (document.getElementById('shipmentNotes')?.value || '').trim();

  if (!trackingNumber) {
    alert('Please enter a tracking number / AWB.');
    return;
  }

  const trackingPayload = {
    trackingNumber,
    carrier: carrier || 'Standard Logistics',
    trackingUrl: trackingUrl || (carrier.toLowerCase().includes('delhivery') ? `https://www.delhivery.com/track/package/${trackingNumber}` : ''),
    notes,
    shippedDate: new Date().toISOString(),
    estimatedDelivery: 'Within 3-5 Business Days',
    updatedAt: new Date().toISOString()
  };

  await Api.updateOrderTracking(orderId, trackingPayload);

  // Update in local AdminState
  const ord = AdminState.orders.find(o => o.id === orderId);
  if (ord) {
    ord.tracking = trackingPayload;
    if (ord.status !== 'Delivered') {
      ord.status = 'Shipped';
      const nowIST = new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }) + ' IST';
      ord.statusTimestamps = ord.statusTimestamps || {};
      ord.statusTimestamps['Shipped'] = nowIST;
      ord.shippedDate = nowIST;
    }
  }

  closeShipmentModal();
  renderOrdersTable();
  if (currentModalOrderId === orderId && typeof viewOrderReceipt === 'function') {
    viewOrderReceipt(orderId);
  }
}

function confirmDeleteShipment(orderId) {
  if (!confirm(`Are you sure you want to delete shipment tracking details for order #${orderId}? Customer tracking info will be cleared.`)) {
    return;
  }
  executeDeleteShipment(orderId);
}

async function executeDeleteShipment(orderId) {
  const targetId = orderId || currentShipmentOrderId;
  if (!targetId) return;

  await Api.deleteOrderTracking(targetId);

  const ord = AdminState.orders.find(o => o.id === targetId);
  if (ord) {
    delete ord.tracking;
    if (ord.status === 'Shipped') ord.status = 'Processing';
  }

  closeShipmentModal();
  renderOrdersTable();
  if (currentModalOrderId === targetId && typeof viewOrderReceipt === 'function') {
    viewOrderReceipt(targetId);
  }
}

function promptCourierCollectionModal(orderId) {
  viewOrderReceipt(orderId);
  setTimeout(() => {
    const collInput = document.getElementById('collectAmountInput');
    if (collInput) collInput.focus();
  }, 200);
}

function viewOrderReceipt(orderId) {
  const ord = AdminState.orders.find(o => o.id === orderId);
  if (!ord) return;

  currentModalOrderId = orderId;
  const modal = document.getElementById('adminOrderModal');
  const titleId = document.getElementById('modalOrderId');
  const body = document.getElementById('modalOrderBody');
  const statusSelect = document.getElementById('modalStatusSelect');

  if (titleId) titleId.textContent = `#${ord.id}`;
  if (statusSelect) statusSelect.value = ord.status || 'Pending';

  const isCod = (ord.paymentMethod || '').toUpperCase() === 'COD';
  const subtotal = ord.subtotal || ord.items?.reduce((sum, item) => sum + (item.price * item.qty), 0) || ord.totalAmount;
  const discount = ord.discount || 0;
  const delivery = ord.deliveryFee !== undefined ? ord.deliveryFee : (isCod ? 100 : 40);
  const total = ord.totalAmount || Math.max(0, (subtotal + delivery) - discount);
  const amountPaid = ord.amountPaid !== undefined ? ord.amountPaid : (isCod ? 100 : total);
  const balanceDue = ord.balanceDue !== undefined ? ord.balanceDue : (isCod ? Math.max(0, total - 100) : 0);
  const courierCollect = ord.courierCollectionAmount !== undefined ? ord.courierCollectionAmount : balanceDue;
  const shippingState = ord.shippingState || ord.customer?.state || 'Tamil Nadu';
  const istTime = ord.orderTimeIST || (ord.createdAt ? new Date(ord.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : `${ord.date || 'Today'} IST`);

  // Payment status badge
  const pStatus = ord.paymentStatus || (isCod ? 'Partially Paid' : 'Paid');
  let pillBg = '#dcfce7';
  let pillColor = '#15803d';
  if (pStatus.toLowerCase() === 'partially paid') {
    pillBg = '#ffedd5';
    pillColor = '#c2410c';
  } else if (pStatus.toLowerCase() === 'unpaid') {
    pillBg = '#fee2e2';
    pillColor = '#b91c1c';
  } else if (pStatus.toLowerCase() === 'pending') {
    pillBg = '#fef3c7';
    pillColor = '#b45309';
  }

  // Payment History Audit Trail rows
  const historyList = ord.paymentHistory || [];
  let paymentHistoryHtml = '';
  if (historyList.length > 0) {
    paymentHistoryHtml = `
      <div style="margin-top: 20px;">
        <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 8px;">
          📜 Payment & Collection Audit Trail (${historyList.length} transaction${historyList.length > 1 ? 's' : ''})
        </div>
        <table class="admin-modal-table" style="font-size: 12px;">
          <thead>
            <tr>
              <th>Type</th>
              <th>Amount</th>
              <th>Date & Time (IST)</th>
              <th>Transaction / Reference</th>
              <th>Collected By</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            ${historyList.map(h => `
              <tr>
                <td><strong style="color: ${h.type === 'COURIER_COLLECTION' ? '#c2410c' : '#15803d'};">${h.type}</strong></td>
                <td><strong>₹${h.amount}</strong></td>
                <td>${h.date || 'N/A'}</td>
                <td><code>${h.transactionId || 'N/A'}</code></td>
                <td>${h.collectedBy || 'Customer Online'}</td>
                <td style="font-size: 11px; color: #64748b;">${h.notes || '-'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // Admin Payment Controls Box: Record courier cash collection if balance is remaining
  let courierCollectionControlHtml = '';
  if (balanceDue > 0) {
    courierCollectionControlHtml = `
      <div style="margin-top: 18px; background: #fffbeb; border: 1.5px solid #fde68a; border-radius: 10px; padding: 16px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 20px;">💰</span>
            <strong style="color: #92400e; font-size: 14px;">Admin Payment Control: Record Courier Cash Collection</strong>
          </div>
          <span style="background: #fed7aa; color: #9a3412; font-weight: 800; font-size: 12px; padding: 2px 8px; border-radius: 6px;">
            Balance Due: ₹${balanceDue}
          </span>
        </div>
        <p style="font-size: 12.5px; color: #78350f; margin: 0 0 12px 0;">
          When courier delivery agent confirms receiving remaining cash from the customer, record the collected amount below. 
          When full balance is accounted for, the order's payment status automatically updates to <strong>Paid</strong> with audit log.
        </p>

        <form onsubmit="handleCourierCollectionSubmit(event, '${ord.id}')" style="display: grid; grid-template-columns: 140px 1fr auto; gap: 10px; align-items: flex-end;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: #92400e; text-transform: uppercase; display: block; margin-bottom: 4px;">Amount Collected (₹)</label>
            <input type="number" id="collectAmountInput" class="admin-input" min="1" max="${balanceDue}" value="${balanceDue}" required style="width: 100%; font-weight: 700; background: #ffffff;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: #92400e; text-transform: uppercase; display: block; margin-bottom: 4px;">Collection Reference / Notes</label>
            <input type="text" id="collectNotesInput" class="admin-input" placeholder="e.g. Cash collected by Delhivery agent / Courier receipt verified" value="Courier cash collected upon delivery" required style="width: 100%; background: #ffffff;">
          </div>
          <div>
            <button type="submit" class="btn-admin btn-admin-primary" style="background: #15803d; border-color: #15803d; height: 38px; white-space: nowrap;">
              ✓ Record Cash Collection
            </button>
          </div>
        </form>
      </div>
    `;
  } else if (isCod) {
    courierCollectionControlHtml = `
      <div style="margin-top: 16px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px 14px; font-size: 12.5px; color: #166534; display: flex; align-items: center; justify-content: space-between;">
        <span>✅ <strong>Full Amount Accounted For:</strong> Both ₹100 online advance and ₹${total - 100} courier cash balance were verified. Order is fully Paid.</span>
        <span class="badge badge-success">Paid in Full</span>
      </div>
    `;
  }

  if (body) {
    body.innerHTML = `
      <!-- Information Cards -->
      <div class="modal-info-grid">
        <div class="info-block">
          <div class="info-block-title">👤 Customer Information</div>
          <p><strong>Name:</strong> ${ord.customer?.name || 'Customer'}</p>
          <p><strong>Phone:</strong> <a href="tel:${ord.customer?.phone}" style="color: var(--admin-blue); text-decoration: none;">${ord.customer?.phone || 'N/A'}</a></p>
          <p><strong>Email:</strong> ${ord.customer?.email ? `<a href="mailto:${ord.customer.email}" style="color: var(--admin-blue); text-decoration: none;">${ord.customer.email}</a>` : `<span style="color: #b45309; font-weight: 600; font-size: 11.5px; background: #fef3c7; padding: 1px 6px; border-radius: 4px;">📱 Optional - Not Provided (WhatsApp Invoice)</span>`}</p>
          <p style="margin-top: 6px;">
            <strong>Order Creation (IST):</strong><br>
            <span style="color: #0f172a; font-weight: 700;">📅 ${istTime}</span>
          </p>
          <p style="font-size: 11px; color: var(--admin-muted); margin-top: 2px;">
            (System Creation Date remains permanently fixed: ${ord.date || 'Today'})
          </p>
        </div>

        <div class="info-block">
          <div class="info-block-title">🚚 Shipping & Payment Status</div>
          <p><strong>Delivery Address:</strong></p>
          <p style="color: var(--admin-muted); margin-bottom: 4px;">
            ${ord.customer?.address || 'Address provided'}, ${ord.customer?.city || ''} - ${ord.customer?.pincode || ''}
          </p>
          <p style="margin-bottom: 8px;">
            <strong>Shipping State:</strong> 
            <span style="font-weight: 700; color: #1e40af; background: #eff6ff; padding: 2px 8px; border-radius: 6px;">
              📍 ${shippingState}
            </span>
          </p>

          <div style="margin-top: 8px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px;">
            <span style="font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: 6px; background: ${isCod ? '#fef3c7' : '#e0f2fe'}; color: ${isCod ? '#b45309' : '#0369a1'};">
              Method: ${ord.paymentMethod || 'Prepaid'}
            </span>
            <span style="font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: 6px; background: ${pillBg}; color: ${pillColor};">
              Status: ${pStatus}
            </span>
          </div>

          ${ord.razorpayPaymentId ? `
            <div style="font-size: 11px; color: #475569; margin-top: 8px; font-family: monospace;">
              Razorpay Pay ID: <strong>${ord.razorpayPaymentId}</strong><br>
              ${ord.razorpayOrderId ? `Razorpay Order ID: <strong>${ord.razorpayOrderId}</strong>` : ''}
            </div>
          ` : ''}

          ${ord.tracking ? `
            <div style="margin-top: 10px; padding: 8px; background: #f0fdf4; border-radius: 6px; border: 1px solid #bbf7d0; font-size: 12px;">
              <div style="font-weight: 700; color: #166534; display: flex; justify-content: space-between;">
                <span>🚚 ${ord.tracking.carrier || 'Courier Partner'}</span>
                <a href="javascript:void(0)" onclick="closeAdminOrderModal(); openShipmentModal('${ord.id}')" style="color: #0284c7; text-decoration: underline;">Edit</a>
              </div>
              <div style="font-family: monospace; font-weight: 600; margin-top: 2px;">Tracking No: ${ord.tracking.trackingNumber}</div>
            </div>
          ` : `
            <div style="margin-top: 10px;">
              <button class="btn-admin btn-admin-outline" style="font-size: 11px; padding: 4px 8px; width: 100%; text-align: center;" onclick="closeAdminOrderModal(); openShipmentModal('${ord.id}')">
                ➕ Add Shipment / Tracking Details
              </button>
            </div>
          `}

          ${(ord.statusTimestamps || ord.processingDate || ord.shippedDate || ord.deliveredDate) ? `
            <div style="margin-top: 10px; padding: 8px 10px; background: #f8fafc; border-radius: 6px; border: 1px solid #e2e8f0; font-size: 11.5px; line-height: 1.5;">
              <div style="font-weight: 700; color: #334155; margin-bottom: 2px;">⏱️ Status Timeline:</div>
              ${ord.orderTimeIST || ord.date ? `<div>• <strong>Placed:</strong> ${ord.orderTimeIST || ord.date}</div>` : ''}
              ${ord.processingDate || ord.statusTimestamps?.Processing ? `<div>• <strong>Packing:</strong> ${ord.processingDate || ord.statusTimestamps?.Processing}</div>` : ''}
              ${ord.shippedDate || ord.statusTimestamps?.Shipped || ord.tracking?.shippedDate ? `<div>• <strong>Shipped:</strong> ${ord.shippedDate || ord.statusTimestamps?.Shipped || ord.tracking?.shippedDate}</div>` : ''}
              ${ord.deliveredDate || ord.statusTimestamps?.Delivered ? `<div>• <strong>Delivered:</strong> ${ord.deliveredDate || ord.statusTimestamps?.Delivered}</div>` : ''}
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Items Table -->
      <div style="margin-bottom: 8px; font-size: 14px; font-weight: 700;">📦 Ordered Items & Pack Sizes</div>
      <table class="admin-modal-table">
        <thead>
          <tr>
            <th>Item Details</th>
            <th>Pack Size</th>
            <th>Unit Price</th>
            <th>Qty</th>
            <th style="text-align: right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${(ord.items || []).map(item => {
            const matchedProd = (AdminState.products || []).find(p =>
              (item.id && p.id === item.id) ||
              (item.productId && p.id === item.productId) ||
              (item.name && p.name && p.name.toLowerCase() === item.name.toLowerCase())
            );
            const itemImg = item.image || item.imageUrl || (matchedProd && (matchedProd.image || matchedProd.imageUrl)) || '/assets/images/placeholder-baby.svg';
            return `
            <tr>
              <td>
                <div style="display:flex;align-items:center;gap:10px;">
                  <img src="${itemImg}" alt="${item.name || 'Item'}" style="width:44px;height:44px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0;flex-shrink:0;" onerror="this.onerror=null;this.src='/assets/images/placeholder-baby.svg';">
                  <div>
                    <strong>${item.name}</strong>${item.selectedVarieties && item.selectedVarieties.length ? `<div style="margin-top:4px;font-size:11.5px;color:#15803d;background:#ecfdf5;padding:4px 8px;border-radius:6px;border:1px solid #bbf7d0;display:inline-block;"><strong>🌿 Selected Varieties:</strong><br>${item.selectedVarieties.join(' • ')}</div>` : ''}
                  </div>
                </div>
              </td>
              <td><span class="badge badge-primary">${item.weight || 'Standard'}</span></td>
              <td>₹${item.price}</td>
              <td><strong>${item.qty}</strong></td>
              <td style="text-align: right; font-weight: 700;">₹${item.price * item.qty}</td>
            </tr>
          `; }).join('')}
        </tbody>
      </table>

      <!-- Order Financial Summary -->
      <div class="modal-summary-box">
        <div class="modal-summary-row">
          <span>Items Subtotal:</span>
          <strong>₹${subtotal}</strong>
        </div>
        ${discount > 0 ? `
          <div class="modal-summary-row">
            <span>Coupon / Festive Discount (${ord.appliedCoupon || 'COUPON'}):</span>
            <strong style="color: var(--admin-green);">-₹${discount}</strong>
          </div>
          <div class="modal-summary-row" style="color: #475569; font-weight: 600;">
            <span>Subtotal after Discount:</span>
            <strong>₹${Math.max(0, subtotal - discount)}</strong>
          </div>
        ` : ''}
        <div class="modal-summary-row">
          <span>Shipping Charge (${shippingState}):</span>
          <span>${delivery === 0 ? '<span class="badge badge-success">FREE</span>' : `+₹${delivery}`}</span>
        </div>
        <div class="modal-summary-row total">
          <span>Final Total Order Amount:</span>
          <span style="color: var(--admin-blue);">₹${total}</span>
        </div>

        <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 13px;">
          <div class="modal-summary-row" style="color: #166534; font-weight: 700;">
            <span>Amount Paid Online (Verified):</span>
            <span>₹${amountPaid}</span>
          </div>
          <div class="modal-summary-row" style="color: ${balanceDue > 0 ? '#c2410c' : '#64748b'}; font-weight: 800;">
            <span>Remaining Balance Due:</span>
            <span>₹${balanceDue}</span>
          </div>
          ${isCod ? `
            <div class="modal-summary-row" style="color: #ea580c; font-weight: 700; font-size: 12.5px;">
              <span>Courier Collection Amount:</span>
              <span>₹${courierCollect}</span>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Admin Courier Collection Controls -->
      ${courierCollectionControlHtml}

      <!-- Confirmation Email & WhatsApp Invoice Action Banner -->
      ${(() => {
        const hasTracking = !!(ord.tracking && (ord.tracking.trackingNumber || ord.tracking.carrier));
        return `
        <div style="margin-top: 16px; background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 14px 16px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;">
          <div>
            <div style="font-size: 13px; font-weight: 700; color: #0f172a;">📄 Customer Invoice &amp; Shipment Dispatch</div>
            <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
              ${ord.customer?.email ? `
                Email: <strong>${ord.customer.email}</strong> &bull; Status: <span style="font-weight: 600; color: ${ord.confirmationEmailSent ? '#15803d' : '#b45309'};">${ord.confirmationEmailSent ? 'Sent &#9989;' : 'Pending / Not Sent'}</span>
              ` : `
                <span style="color: #b45309; font-weight: 600;">📱 No email provided &mdash; Customer receives invoice directly via WhatsApp (${ord.customer?.phone || 'N/A'})</span>
              `}
              ${hasTracking ? `
                <span style="margin-left: 6px; padding-left: 6px; border-left: 1px solid #cbd5e1; color: #0369a1; font-weight: 600;">
                  🚚 ${ord.tracking.carrier || 'Courier'}: <strong>${ord.tracking.trackingNumber}</strong>
                </span>
              ` : ''}
            </div>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
            <button type="button" class="btn-admin" style="background: #25D366; border-color: #22c55e; color: #ffffff; font-size: 12px; font-weight: 700; padding: 7px 14px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;" onclick="sendOrderWhatsappInvoice('${ord.id}')" title="Send Order Confirmation & Invoice receipt via WhatsApp">
              💬 Send WhatsApp Invoice
            </button>
            ${hasTracking ? `
              <button type="button" id="btnWhatsappShipmentModal" class="btn-admin" style="background: #0284c7; border-color: #0284c7; color: #ffffff; font-size: 12px; font-weight: 700; padding: 7px 14px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 1px 2px rgba(2,132,199,0.25);" onclick="sendOrderWhatsappShipment('${ord.id}')" title="Send courier AWB tracking, ordered items, and delivery address to customer via WhatsApp">
                🚚 Send WhatsApp Shipment
              </button>
            ` : `
              <button type="button" id="btnWhatsappShipmentModal" class="btn-admin" disabled style="background: #cbd5e1; border-color: #94a3b8; color: #64748b; font-size: 12px; font-weight: 700; padding: 7px 14px; border-radius: 6px; cursor: not-allowed; opacity: 0.65; display: inline-flex; align-items: center; gap: 6px;" title="Shipment tracking details not added yet. Add tracking to enable WhatsApp shipment dispatch.">
                🚚 Send WhatsApp Shipment (Add Tracking First)
              </button>
            `}
            ${ord.customer?.email ? `
              <button type="button" id="btnResendEmailModal" class="btn-admin" style="background: #15803d; border-color: #15803d; color: #ffffff; font-size: 12px; font-weight: 700; padding: 7px 14px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;" onclick="resendOrderConfirmationEmail('${ord.id}')">
                📨 Resend Confirmation Email
              </button>
            ` : ''}
          </div>
        </div>
        `;
      })()}

      <!-- Payment Audit Trail -->
      ${paymentHistoryHtml}
    `;
  }

  if (modal) modal.classList.add('active');
}

async function handleCourierCollectionSubmit(event, orderId) {
  if (event) event.preventDefault();

  const amountInput = document.getElementById('collectAmountInput');
  const notesInput = document.getElementById('collectNotesInput');
  if (!amountInput) return;

  const amount = parseFloat(amountInput.value);
  const notes = (notesInput?.value || '').trim();

  if (isNaN(amount) || amount <= 0) {
    alert('Please enter a valid positive collection amount');
    return;
  }

  const ord = AdminState.orders.find(o => o.id === orderId);
  if (!ord) return;

  if (amount > (ord.balanceDue || ord.courierCollectionAmount)) {
    alert(`Collection amount (₹${amount}) cannot exceed the remaining balance due (₹${ord.balanceDue})`);
    return;
  }

  try {
    const updated = await Api.collectCourierPayment(orderId, {
      amount,
      notes: notes || 'Courier cash collection received upon delivery',
      collectedBy: 'Admin'
    });

    if (updated) {
      const idx = AdminState.orders.findIndex(o => o.id === orderId);
      if (idx >= 0) AdminState.orders[idx] = updated;
    }

    renderOrdersTable();
    viewOrderReceipt(orderId);
    alert(`✅ Successfully recorded cash collection of ₹${amount} for order #${orderId}! Payment status updated.`);
  } catch (err) {
    alert('Failed to record collection: ' + (err.message || 'Please try again.'));
  }
}

function closeAdminOrderModal() {
  const modal = document.getElementById('adminOrderModal');
  if (modal) modal.classList.remove('active');
}

async function handleModalStatusUpdate(newStatus) {
  if (!currentModalOrderId) return;
  await handleOrderStatusChange(currentModalOrderId, newStatus);
}


// ==========================================================================
// IMAGE RESIZING & COMPRESSION HELPER (Canvas-based)
// Downscales high-resolution camera photos (2MB-10MB) to ~80KB-120KB JPEG
// Prevents Nginx 413 "Request Entity Too Large" and upload timeouts
// ==========================================================================
function compressImageFile(file, maxWidth = 800, maxHeight = 800, quality = 0.80) {
  return new Promise((resolve) => {
    if (!file) return resolve('');
    if (!file.type || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
      const rawDataUrl = e.target.result;
      const img = new Image();
      img.onload = function () {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        // Fill background for PNG transparency before JPEG conversion
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        // Draw the uploaded image onto the canvas
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
        // Use JPEG compression (0.80) for lightweight, high-clarity web-ready payload (~40KB)
        const mime = (file.type === 'image/webp') ? 'image/webp' : 'image/jpeg';
        const compressed = canvas.toDataURL(mime, quality || 0.80);
        resolve(compressed);
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function compressBase64Image(base64Str, maxWidth = 800, maxHeight = 800, quality = 0.80) {
  return new Promise((resolve) => {
    if (!base64Str || typeof base64Str !== 'string' || !base64Str.startsWith('data:image/')) {
      return resolve(base64Str || '');
    }
    const img = new Image();
    img.onload = function () {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxWidth || height > maxHeight) {
        if (width > height) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/jpeg', quality || 0.80);
      resolve(compressed);
    };
    img.onerror = () => resolve(base64Str);
    img.src = base64Str;
  });
}
window.compressBase64Image = compressBase64Image;

window._kcPendingGallery = window._kcPendingGallery || [];

async function compressImageUnder100Kb(file) {
  let quality = 0.80;
  let maxDim = 800;
  let compressed = await compressImageFile(file, maxDim, maxDim, quality);
  while (compressed && compressed.length > 100 * 1024 && quality > 0.25) {
    quality -= 0.12;
    compressed = await compressImageFile(file, maxDim, maxDim, quality);
  }
  if (compressed && compressed.length > 100 * 1024) {
    compressed = await compressImageFile(file, 550, 550, 0.55);
  }
  return compressed;
}

function renderKcProductThumbnails(prefix) {
  const row = document.getElementById('kcGalleryPreviewRow');
  const hiddenData = document.getElementById(`${prefix}ImageData`);
  const preview = document.getElementById(`${prefix}ImagePreview`);
  const nameEl = document.getElementById(`${prefix}ImageName`);
  const wrapper = document.getElementById(`${prefix}ImagePreviewWrapper`);
  const mainImg = hiddenData ? hiddenData.value.trim() : '';
  const extra = Array.isArray(window._kcPendingGallery) ? window._kcPendingGallery.filter(Boolean) : [];
  const allImgs = (mainImg ? [mainImg] : []).concat(extra.filter(u => u !== mainImg));

  if (mainImg) {
    if (preview) preview.src = mainImg;
    if (wrapper) wrapper.style.display = 'flex';
    if (nameEl) nameEl.textContent = allImgs.length > 1 ? `${allImgs.length} images selected` : 'Current Product Image';
  } else {
    if (preview) preview.src = '';
    if (wrapper) wrapper.style.display = 'none';
  }

  if (!row) return;
  row.innerHTML = '';
  allImgs.forEach((src, idx) => {
    const box = document.createElement('div');
    box.style.cssText = 'position:relative;width:60px;height:60px;border-radius:8px;overflow:hidden;border:2px solid ' + (idx === 0 ? '#2563eb' : '#cbd5e1') + ';flex-shrink:0;';
    const img = document.createElement('img');
    img.src = src;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
    box.appendChild(img);
    if (idx === 0) {
      const badge = document.createElement('span');
      badge.textContent = 'Main';
      badge.style.cssText = 'position:absolute;left:2px;bottom:2px;background:#2563eb;color:#fff;font-size:9px;font-weight:700;padding:1px 4px;border-radius:4px;';
      box.appendChild(badge);
    }
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '×';
    rm.title = 'Remove image';
    rm.style.cssText = 'position:absolute;top:2px;right:2px;width:18px;height:18px;border:none;border-radius:50%;background:rgba(15,23,42,0.75);color:#fff;font-size:12px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;';
    rm.onclick = function () {
      if (idx === 0) {
        const nextMain = extra.shift() || '';
        if (hiddenData) hiddenData.value = nextMain;
        window._kcPendingGallery = extra;
      } else {
        window._kcPendingGallery = extra.filter((_, i) => i !== (idx - 1));
      }
      renderKcProductThumbnails(prefix);
    };
    box.appendChild(rm);
    row.appendChild(box);
  });
}

// Image File Selector & Smart Compressor (supports single & multiple selection)
async function handleImageFileSelect(event, prefix) {
  const files = Array.from((event.target && event.target.files) || []);
  if (!files.length) return;

  const preview = document.getElementById(`${prefix}ImagePreview`);
  const nameEl = document.getElementById(`${prefix}ImageName`);
  const wrapper = document.getElementById(`${prefix}ImagePreviewWrapper`);
  const hiddenData = document.getElementById(`${prefix}ImageData`);
  if (nameEl) nameEl.textContent = `Optimizing ${files.length} image(s)...`;
  if (wrapper) wrapper.style.display = 'flex';

  const compressedList = await Promise.all(files.map(f => compressImageUnder100Kb(f)));
  const valid = compressedList.filter(Boolean);
  if (!valid.length) return;

  const currentMain = hiddenData ? hiddenData.value.trim() : '';
  if (valid.length > 1 || !currentMain) {
    if (hiddenData) hiddenData.value = valid[0];
    if (preview) preview.src = valid[0];
    if (valid.length > 1) {
      window._kcPendingGallery = valid.slice(1);
    }
  } else {
    window._kcPendingGallery = (Array.isArray(window._kcPendingGallery) ? window._kcPendingGallery : []).concat(valid);
  }
  if (event.target) event.target.value = '';
  renderKcProductThumbnails(prefix);
}

function removeSelectedImage(prefix) {
  const fileInput = document.getElementById(`${prefix}ImageFile`);
  if (fileInput) fileInput.value = '';
  document.getElementById(`${prefix}ImageData`).value = '';
  document.getElementById(`${prefix}ImagePreview`).src = '';
  document.getElementById(`${prefix}ImagePreviewWrapper`).style.display = 'none';
  window._kcPendingGallery = [];
  const row = document.getElementById('kcGalleryPreviewRow');
  if (row) row.innerHTML = '';
}

// Dynamic Variants Builder
function initDefaultProductVariants() {
  const container = document.getElementById('newProdVariantsList');
  if (!container) return;
  container.innerHTML = '';
  addVariantRow('newProd', '0', 299, 399, 50);
  addVariantRow('newProd', 'S', 349, 449, 50);
  addVariantRow('newProd', 'M', 399, 499, 50);
  addVariantRow('newProd', 'L', 449, 549, 50);
  addVariantRow('newProd', 'XL', 499, 599, 50);
}

function addVariantRow(prefix, size = '250g', price = 150, origPrice = 190, stock = 50) {
  const container = document.getElementById(`${prefix}VariantsList`);
  if (!container) return;

  const row = document.createElement('div');
  row.className = 'variant-row';
  row.innerHTML = `
    <input type="text" class="v-weight" value="${size}" placeholder="Size (e.g. 0, S, M, L, XL, XXL, XXXL, Other)" required>
    <input type="number" class="v-price" value="${price}" min="1" placeholder="Selling Price (₹)" required>
    <input type="number" class="v-orig-price" value="${origPrice}" min="1" placeholder="MRP Price (₹)">
    <input type="number" class="v-stock" value="${stock}" min="0" placeholder="Stock">
    <button type="button" class="btn-del-variant" onclick="removeVariantRow(this)" title="Delete variant">✕</button>
  `;
  container.appendChild(row);
}

function removeVariantRow(btn) {
  const container = btn.closest('.variants-list');
  if (container.children.length <= 1) {
    alert('At least one clothing size variant is required!');
    return;
  }
  btn.closest('.variant-row').remove();
}

// Active Products Catalog Table
function renderProductsTable() {
  const tbody = document.getElementById('adminProductsTableBody');
  if (!tbody) return;

  if (AdminState.products.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:32px;">No products in catalog.</td></tr>`;
    return;
  }

  tbody.innerHTML = AdminState.products.map(prod => {
    const thumbHtml = prod.image
      ? `<div style="position:relative; width:44px; height:44px; display:inline-block;">
           <img src="${prod.image}" alt="${prod.name}" style="width: 44px; height: 44px; object-fit: cover; border-radius: 8px; border: 1px solid var(--admin-border);"/>
           <label title="Change photo" style="position:absolute; bottom:-3px; right:-3px; background:#0f172a; color:#fff; font-size:10px; width:18px; height:18px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; box-shadow:0 1px 4px rgba(0,0,0,0.4);">
             📷<input type="file" accept="image/*" style="display:none;" onchange="quickUploadProductImage(event, '${prod.id}')">
           </label>
         </div>`
      : `<div style="position:relative; width:44px; height:44px; display:inline-block;">
           <span style="font-size: 26px;">${prod.emoji || '👶'}</span>
           <label title="Upload photo" style="position:absolute; bottom:-3px; right:-3px; background:#f43f5e; color:#fff; font-size:11px; width:20px; height:20px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; box-shadow:0 2px 6px rgba(244,63,94,0.5);">
             ➕<input type="file" accept="image/*" style="display:none;" onchange="quickUploadProductImage(event, '${prod.id}')">
           </label>
         </div>`;

    const isActive = !prod.status || prod.status.toLowerCase() !== 'inactive';
    const statusBadge = isActive
      ? `<span class="badge" style="background:#dcfce7; color:#15803d; font-weight:700; font-size:11.5px; padding:3px 8px; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; gap:4px;" onclick="quickToggleProductStatus('${prod.id}')" title="Click to hide from store">🟢 Active</span>`
      : `<span class="badge" style="background:#fee2e2; color:#b91c1c; font-weight:700; font-size:11.5px; padding:3px 8px; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; gap:4px;" onclick="quickToggleProductStatus('${prod.id}')" title="Click to show in store">🔴 Inactive (Hidden)</span>`;

    return `
      <tr>
        <td style="width: 60px;">${thumbHtml}</td>
        <td>
          <strong>${prod.name}</strong>
          <div style="font-size: 12px; color: var(--admin-muted);">${prod.comboType || prod.categoryName}</div>
        </td>
        <td>
          ${statusBadge}
        </td>
        <td>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            ${(prod.sizes || prod.weights || []).map(v => {
      const label = v.size || v.weight;
      return `
              <span class="badge badge-primary" style="font-size: 11px;">
                ${label}: ₹${v.price} ${v.originalPrice ? `<span style="text-decoration: line-through; opacity: 0.7;">₹${v.originalPrice}</span>` : ''}
              </span>
            `;
    }).join('')}
          </div>
        </td>
        <td>
          <strong style="color: ${(prod.stock || 0) < 20 ? 'var(--admin-red)' : 'var(--admin-green)'};">
            ${prod.stock || 0} units
          </strong>
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button class="btn-admin btn-admin-outline" style="padding: 5px 9px; font-size: 11.5px; margin-right: 4px;" onclick="quickToggleProductStatus('${prod.id}')" title="${isActive ? 'Hide product from store' : 'Show product in store'}">
            ${isActive ? '👁️ Hide' : '👁️ Show'}
          </button>
          <button class="btn-admin btn-admin-outline" style="padding: 5px 12px; font-size: 12px; margin-right: 6px;" onclick="editProduct('${prod.id}')">
            ✏️ Edit
          </button>
          <button class="btn-admin btn-admin-outline" style="padding: 5px 10px; font-size: 12px; color: var(--admin-red);" onclick="deleteProduct('${prod.id}')">
            🗑️ Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');
  if (typeof renderFreeShippingProductsChecklist === 'function') {
    renderFreeShippingProductsChecklist();
  }
}

// Edit Mode
async function editProduct(productId) {
  const prod = AdminState.products.find(p => p.id === productId);
  if (!prod) return;

  switchAdminTab('products');

  // Set edit state
  document.getElementById('editingProductId').value = prod.id;
  document.getElementById('productFormTitle').innerHTML = `✏️ Edit Product: <span style="color: var(--admin-blue);">${prod.name}</span>`;
  document.getElementById('saveProductSubmitBtn').textContent = '💾 Update Product Changes';
  document.getElementById('cancelEditBtn').style.display = 'inline-flex';

  // Fill in fields
  document.getElementById('newProdName').value = prod.name;
  document.getElementById('newProdCategory').value = prod.category;
  syncSubcategoriesDropdownForProduct(prod.subcategory || '');
  document.getElementById('newProdComboType').value = prod.comboType || '';
  document.getElementById('newProdBadge').value = prod.badge || '';
  document.getElementById('newProdEmoji').value = prod.emoji || '🍱';
  document.getElementById('newProdStock').value = prod.stock || 50;
  if (document.getElementById('newProdStatus')) {
    document.getElementById('newProdStatus').value = (prod.status && prod.status.toLowerCase() === 'inactive') ? 'inactive' : 'active';
  }
  document.getElementById('newProdDesc').value = prod.description || '';
  if (document.getElementById('newProdIngredients')) {
    document.getElementById('newProdIngredients').value = prod.ingredients || '';
  }

  // Fill in Image & Extra Gallery Images
  let existingGallery = Array.isArray(prod.images) ? prod.images.slice() : null;
  if (!existingGallery) {
    existingGallery = [];
    try {
      const savedGal = JSON.parse(localStorage.getItem('kc_product_gallery_' + prod.id) || '[]');
      if (Array.isArray(savedGal) && savedGal.length) existingGallery = savedGal;
    } catch (e) {}
  }

  let curImg = prod.image || prod.imageUrl;
  if (!curImg && typeof IkDb !== 'undefined') {
    try {
      const stored = await IkDb.get('prod_' + prod.id);
      if (stored && (stored.image || stored.imageUrl)) {
        curImg = stored.image || stored.imageUrl;
        prod.image = curImg;
        prod.imageUrl = curImg;
      }
    } catch (e) { }
  }
  if (curImg) {
    document.getElementById('newProdImageData').value = curImg;
    window._kcPendingGallery = existingGallery.slice();
    renderKcProductThumbnails('newProd');
  } else {
    removeSelectedImage('newProd');
  }

  // Fill in Variants
  const variantsList = document.getElementById('newProdVariantsList');
  if (variantsList) {
    variantsList.innerHTML = '';
    const variants = prod.sizes || prod.weights || [];
    if (variants.length > 0) {
      variants.forEach(v => {
        const label = v.size || v.weight;
        addVariantRow('newProd', label, v.price, v.originalPrice || (v.price + 30), v.stock || prod.stock);
      });
    } else {
      addVariantRow('newProd', 'M', 599, 799, prod.stock);
    }
  }

  // Smooth scroll to form
  document.getElementById('adminProductForm').scrollIntoView({ behavior: 'smooth' });
}

function cancelProductEditMode() {
  document.getElementById('editingProductId').value = '';
  document.getElementById('productFormTitle').textContent = '➕ Add New Baby & Mother Clothing Product';
  document.getElementById('saveProductSubmitBtn').textContent = '💾 Save Product to Catalog';
  document.getElementById('cancelEditBtn').style.display = 'none';

  document.getElementById('adminProductForm').reset();
  if (document.getElementById('newProdStatus')) {
    document.getElementById('newProdStatus').value = 'active';
  }
  if (document.getElementById('newProdIngredients')) {
    document.getElementById('newProdIngredients').value = '';
  }
  removeSelectedImage('newProd');
  syncSubcategoriesDropdownForProduct();
  initDefaultProductVariants();
}

// Add or Update Product Handler
async function handleAddProductForm(event) {
  event.preventDefault();

  const editingId = document.getElementById('editingProductId').value;
  const existing = editingId ? (AdminState.products || []).find(p => p.id === editingId) : null;
  const name = document.getElementById('newProdName').value.trim();
  const category = document.getElementById('newProdCategory').value;
  if (!category) {
    alert('Please select a Category from the dropdown.');
    document.getElementById('newProdCategory').focus();
    return;
  }

  const subcategory = document.getElementById('newProdSubcategory') ? document.getElementById('newProdSubcategory').value : '';
  const comboType = document.getElementById('newProdComboType').value.trim();
  const badge = document.getElementById('newProdBadge').value.trim() || 'Bestseller';
  const emoji = document.getElementById('newProdEmoji').value.trim() || '🍱';
  const stock = parseInt(document.getElementById('newProdStock').value || 50);
  const status = document.getElementById('newProdStatus') ? document.getElementById('newProdStatus').value : (existing ? (existing.status || 'active') : 'active');
  const desc = document.getElementById('newProdDesc').value.trim();
  const ingredients = document.getElementById('newProdIngredients') ? document.getElementById('newProdIngredients').value.trim() : '';
  let image = document.getElementById('newProdImageData').value.trim();
  // Preserve existing product image when editing if not uploading a new one
  if (!image && existing && (existing.image || existing.imageUrl)) {
    image = existing.image || existing.imageUrl;
  }

  // Automatically compress any future product image if base64 > 35KB before saving
  if (image && typeof image === 'string' && image.startsWith('data:image/') && image.length > 35000) {
    try {
      image = await compressBase64Image(image, 800, 800, 0.80);
    } catch (e) { }
  }

  // Extract Variants
  const variantRows = document.querySelectorAll('#newProdVariantsList .variant-row');
  const sizes = [];
  variantRows.forEach(row => {
    const size = row.querySelector('.v-weight').value.trim();
    const price = parseFloat(row.querySelector('.v-price').value) || 0;
    const originalPrice = parseFloat(row.querySelector('.v-orig-price').value) || (price + 25);
    const rawVStock = parseInt(row.querySelector('.v-stock').value, 10);
    const vStock = isNaN(rawVStock) ? stock : rawVStock;
    if (size && price > 0) {
      sizes.push({
        size,
        weight: size,  // backward compatibility
        price,
        originalPrice,
        cost: Math.round(price * 0.5),
        stock: vStock
      });
    }
  });

  if (sizes.length === 0) {
    alert('Please define at least one valid size variant (size & price).');
    return;
  }

  const categoryNameMap = {
    'newborn-essentials': 'Newborn Essentials',
    'baby-girl': 'Baby Girl (0-24M)',
    'baby-boy': 'Baby Boy (0-24M)',
    'mother-maternity-feeding': 'Mother Maternity & Feeding',
    'mom-baby-matching': 'Mom & Baby Matching',
    'baby-hampers-gift-sets': 'Baby Hampers & Gift Sets',
    'combos': 'Mom & Baby Combos & Gift Boxes'
  };

  // Dynamically resolve category name from AdminState.categories or fallback
  const matchedCat = (AdminState.categories || []).find(c =>
    (c.slug && c.slug.toLowerCase() === category.toLowerCase()) ||
    (c.id && c.id.toLowerCase() === category.toLowerCase()) ||
    (c.name && c.name.toLowerCase() === category.toLowerCase())
  );
  const resolvedCategoryName = matchedCat ? matchedCat.name : (categoryNameMap[category] || category || 'Newborn Essentials');
  const resolvedCategoryKey = matchedCat ? (matchedCat.slug || matchedCat.id) : category;

  const productData = {
    id: editingId || ('prod-' + Date.now()),
    name,
    category: resolvedCategoryKey,
    categoryName: resolvedCategoryName,
    subcategory: subcategory || undefined,
    comboType,
    badge,
    emoji,
    image: image || null,
    imageUrl: image || null,
    images: Array.isArray(window._kcPendingGallery) ? window._kcPendingGallery.slice() : [],
    weights: sizes,  // backward compatibility key
    sizes,
    rating: existing ? (existing.rating !== undefined ? existing.rating : 0) : 0,
    reviewsCount: existing ? (existing.reviewsCount !== undefined ? existing.reviewsCount : 0) : 0,
    description: desc,
    ingredients: ingredients || '100% Pure GOTS organic cotton, ultra-soft and baby-safe with zero harmful chemicals.',
    stock,
    status,
    isBestseller: badge.toLowerCase().includes('bestseller')
  };

  const submitBtn = document.getElementById('saveProductSubmitBtn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ Saving to Database...';
  }

  let savedResult = null;
  try {
    savedResult = await Api.saveProduct(productData);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '💾 Save Product to Catalog';
    }
  }

  // Update in memory state
  if (editingId) {
    const idx = (AdminState.products || []).findIndex(p => p.id === editingId);
    if (idx >= 0) AdminState.products[idx] = savedResult || productData;
  } else {
    AdminState.products = AdminState.products || [];
    AdminState.products.unshift(savedResult || productData);
  }

  // Clear all caches so changes reflect immediately across admin and storefront
  try {
    sessionStorage.removeItem('ik_cache_products');
    sessionStorage.removeItem('ik_cache_products_all');
    sessionStorage.removeItem('ik_cache_products_active');
  } catch (e) { }

  const sentGallery = Array.isArray(productData.images) && productData.images.length > 0;
  const savedGalleryOk = savedResult && Array.isArray(savedResult.images) && savedResult.images.length > 0;
  if (savedGalleryOk) {
    try { localStorage.setItem('kc_product_gallery_' + (savedResult.id || productData.id), JSON.stringify(savedResult.images)); } catch (e) {}
  } else if (savedResult && !savedResult._serverError && sentGallery) {
    try { localStorage.removeItem('kc_product_gallery_' + (savedResult.id || productData.id)); } catch (e) {}
  }

  if (savedResult && savedResult._serverError) {
    alert(`⚠️ Warning: Product "${name}" saved in browser, but server returned: ${savedResult._serverError}`);
  } else if (sentGallery && !savedGalleryOk) {
    alert(`⚠️ Product "${name}" saved, but the server backend did NOT store Extra Gallery Images. Rebuild & restart the backend JAR on the server.`);
  } else {
    alert(`✅ Product "${name}" saved and synced to database with ${sizes.length} variants!`);
  }

  renderProductsTable();
  renderInventoryAlerts();
  renderBestSellers();
  updateStatCards();
  cancelProductEditMode();
}

// Universal In-App Modal Delete System
let pendingDeleteCallback = null;

function showDeleteModal({ title, message, onConfirm }) {
  const modal = document.getElementById('deleteConfirmModal');
  const titleEl = document.getElementById('deleteModalTitle');
  const msgEl = document.getElementById('deleteConfirmMessage');

  if (titleEl) titleEl.textContent = title || '🗑️ Confirm Deletion';
  if (msgEl) msgEl.innerHTML = message || 'Are you sure you want to permanently delete this item?';
  pendingDeleteCallback = onConfirm;

  if (modal) modal.classList.add('active');
}

function closeDeleteConfirmModal() {
  pendingDeleteCallback = null;
  const modal = document.getElementById('deleteConfirmModal');
  if (modal) modal.classList.remove('active');
}

async function executeDeleteAction() {
  const cb = pendingDeleteCallback;
  closeDeleteConfirmModal();
  if (typeof cb === 'function') {
    await cb();
  }
}

async function quickToggleProductStatus(productId) {
  const prod = (AdminState.products || []).find(p => p.id === productId);
  if (!prod) return;

  const prevStatus = (prod.status && prod.status.toLowerCase() === 'inactive') ? 'inactive' : 'active';
  const nextStatus = prevStatus === 'active' ? 'inactive' : 'active';

  try {
    let updated = null;
    if (typeof Api.toggleProductStatus === 'function') {
      updated = await Api.toggleProductStatus(productId);
    }
    const finalStatus = (updated && updated.status) ? updated.status : nextStatus;
    if (updated && updated.id) {
      const idx = AdminState.products.findIndex(p => p.id === productId);
      if (idx >= 0) AdminState.products[idx] = { ...prod, ...updated, status: finalStatus };
    } else {
      prod.status = nextStatus;
      await Api.saveProduct(prod);
    }
    renderProductsTable();
    renderInventoryAlerts();
    renderBestSellers();
    updateStatCards();
    const isNowActive = String(finalStatus).toLowerCase() !== 'inactive';
    if (typeof showAdminToast === 'function') {
      showAdminToast(isNowActive ? `🟢 "${prod.name}" is now visible in store!` : `🔴 "${prod.name}" hidden from store.`);
    }
  } catch (err) {
    console.error('[Admin] Failed to toggle product status:', err);
    if (typeof showAdminToast === 'function') {
      showAdminToast('Failed to update product visibility: ' + (err.message || 'Error'), 'error');
    }
  }
}
window.quickToggleProductStatus = quickToggleProductStatus;

function deleteProduct(productId) {
  const prod = AdminState.products.find(p => p.id === productId);
  const name = prod ? prod.name : 'this product';

  showDeleteModal({
    title: '🗑️ Delete Product',
    message: `Are you sure you want to permanently delete the recipe product <strong>"${name}"</strong> from your active catalog?`,
    onConfirm: async () => {
      await Api.deleteProduct(productId);
      AdminState.products = AdminState.products.filter(p => p.id !== productId);
      renderProductsTable();
      renderInventoryAlerts();
      renderBestSellers();
      updateStatCards();
    }
  });
}


// 3. INVENTORY ALERTS
function renderInventoryAlerts() {
  const container = document.getElementById('inventoryAlertsList');
  if (!container) return;

  const lowStock = AdminState.products.filter(p => (p.stock || 0) <= 25);
  container.innerHTML = lowStock.map(p => `
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--admin-border); background: ${p.stock <= 15 ? '#fff5f5' : '#fff'};">
      <div style="display: flex; align-items: center; gap: 12px;">
        <span style="font-size: 26px;">${p.emoji}</span>
        <div>
          <strong>${p.name}</strong>
          <div style="font-size: 13px; color: var(--admin-muted);">${p.comboType} &middot; Restock Recommended</div>
        </div>
      </div>
      <div>
        <span class="status-pill ${p.stock <= 15 ? 'cancelled' : 'pending'}">${p.stock} units remaining</span>
        <button class="btn-admin btn-admin-primary" style="margin-left: 12px; padding: 6px 12px; font-size: 12px;" onclick="restockProduct('${p.id}')">
          ➕ Restock +50
        </button>
      </div>
    </div>
  `).join('');
}

async function restockProduct(productId) {
  const prod = AdminState.products.find(p => p.id === productId);
  if (!prod) return;
  prod.stock = (prod.stock || 0) + 50;
  await Api.saveProduct(prod);
  renderInventoryAlerts();
  renderProductsTable();
  updateStatCards();
  alert(`Added 50 units to stock for ${prod.name}`);
}

// 4. BEST SELLERS & STOCK
function renderBestSellers() {
  const container = document.getElementById('bestSellersTableBody');
  if (!container) return;

  const bestSellers = AdminState.products.filter(p => {
    const badgeStr = (p.badge || '').trim().toLowerCase();
    if (badgeStr) {
      return badgeStr.includes('bestseller');
    }
    return !!p.isBestseller;
  });
  container.innerHTML = bestSellers.map(p => `
    <tr>
      <td><span style="font-size: 24px;">${p.emoji}</span></td>
      <td><strong>${p.name}</strong></td>
      <td>${p.comboType}</td>
      <td>★ ${p.rating} (${p.reviewsCount} reviews)</td>
      <td><span class="badge badge-success">High Demand</span></td>
      <td><strong>${p.stock} in stock</strong></td>
    </tr>
  `).join('');
}

// ==========================================================================
// 5. CUSTOMER DATABASE & PROFILES (PURCHASED & LOGIN CUSTOMERS)
// ==========================================================================

function autoEnrichOrders() {
  const abnList = AdminState.abandonedCheckouts || [];
  if (!abnList.length || !AdminState.orders || !AdminState.orders.length) return;

  AdminState.orders.forEach(order => {
    const isValued = !order.customer?.name || order.customer.name === 'Valued Customer' || order.customer.name === 'Customer';
    const noItems = !order.items || order.items.length === 0;
    const noAddress = !order.customer?.address;

    if ((isValued || noItems || noAddress) && abnList.length > 0) {
      const rawPhone = (order.customer?.phone || '').replace(/\D/g, '');
      const cleanPhone = rawPhone.length >= 10 ? rawPhone.slice(-10) : '';
      const orderEmail = (order.customer?.email || '').trim().toLowerCase();

      const match = abnList.find(a =>
        (a.recoveredOrderId && a.recoveredOrderId === order.id) ||
        (cleanPhone && a.customer?.phone && a.customer.phone.replace(/\D/g, '').endsWith(cleanPhone)) ||
        (orderEmail && a.customer?.email && a.customer.email.trim().toLowerCase() === orderEmail) ||
        (order.totalAmount && a.totalAmount && Math.abs(order.totalAmount - a.totalAmount) < 1)
      );

      if (match) {
        let changed = false;
        if (!order.customer) order.customer = {};
        if (isValued && match.customer?.name) {
          order.customer.name = match.customer.name;
          changed = true;
        }
        if (!order.customer.address && match.customer?.address) {
          order.customer.address = match.customer.address;
          changed = true;
        }
        if (!order.customer.city && match.customer?.city) {
          order.customer.city = match.customer.city;
          changed = true;
        }
        if (!order.customer.pincode && match.customer?.pincode) {
          order.customer.pincode = match.customer.pincode;
          changed = true;
        }
        if ((!order.customer.state || order.customer.state === 'Tamil Nadu') && match.customer?.state) {
          order.customer.state = match.customer.state;
          changed = true;
        }
        if (noItems && match.items && match.items.length > 0) {
          order.items = JSON.parse(JSON.stringify(match.items));
          changed = true;
        }
        if (match.subtotal && (!order.subtotal || order.subtotal === order.totalAmount)) {
          order.subtotal = match.subtotal;
          changed = true;
        }
        if (match.deliveryFee && !order.deliveryFee) {
          order.deliveryFee = match.deliveryFee;
          changed = true;
        }
        if (match.discount && !order.discount) {
          order.discount = match.discount;
          changed = true;
        }
        if (match.appliedCoupon && !order.appliedCoupon) {
          order.appliedCoupon = match.appliedCoupon;
          changed = true;
        }
        if (match.shippingState && !order.shippingState) {
          order.shippingState = match.shippingState;
          changed = true;
        }

        // Persist healed order back to backend so database is permanently fixed
        if (changed && order.id && typeof Api !== 'undefined' && typeof Api.saveOrder === 'function') {
          Api.saveOrder(order).catch(e => console.warn('[AutoEnrich] Could not persist healed order', order.id, e));
        }
      }
    }
  });
}

function buildCustomerDatabase() {
  const customerMap = new Map();

  function getCustomerKey(email, phone, name) {
    if (email && email.trim()) return 'email:' + email.trim().toLowerCase();
    if (phone && phone.trim()) {
      const cleanPhone = phone.trim().replace(/[^0-9]/g, '');
      if (cleanPhone.length >= 10) return 'phone:' + cleanPhone.slice(-10);
    }
    return 'name:' + (name || 'guest').trim().toLowerCase();
  }

  // 1. Process orders (Purchased Customers)
  const orders = AdminState.orders || [];
  orders.forEach(o => {
    const cust = o.customer || {};
    const email = (cust.email || '').trim().toLowerCase();
    const phone = (cust.phone || '').trim();
    const name = (cust.name || 'Valued Customer').trim();
    const key = getCustomerKey(email, phone, name);

    if (!customerMap.has(key)) {
      customerMap.set(key, {
        id: 'cust-' + (customerMap.size + 1),
        name: name,
        email: email,
        phone: phone,
        address: cust.address || '',
        city: cust.city || '—',
        state: cust.state || o.shippingState || '—',
        pincode: cust.pincode || '',
        isPurchased: true,
        isRegistered: false,
        authProvider: null,
        emailVerified: false,
        phoneVerified: false,
        orders: [],
        totalOrders: 0,
        lifetimeSpent: 0,
        lastOrderDate: o.date || (o.createdAt ? o.createdAt.split('T')[0] : null),
        lastActivity: o.date || (o.createdAt ? o.createdAt.split('T')[0] : null)
      });
    }

    const entry = customerMap.get(key);
    entry.orders.push(o);
    entry.totalOrders += 1;
    entry.lifetimeSpent += Number(o.totalAmount || 0);

    if (!entry.address && cust.address) entry.address = cust.address;
    if ((!entry.city || entry.city === '—') && cust.city) entry.city = cust.city;
    if ((!entry.state || entry.state === '—') && (cust.state || o.shippingState)) entry.state = cust.state || o.shippingState;
    if (!entry.pincode && cust.pincode) entry.pincode = cust.pincode;

    const orderDate = o.date || (o.createdAt ? o.createdAt.split('T')[0] : null);
    if (orderDate && (!entry.lastOrderDate || orderDate > entry.lastOrderDate)) {
      entry.lastOrderDate = orderDate;
      entry.lastActivity = orderDate;
    }
  });

  // 2. Process registered / login accounts
  const regUsers = AdminState.registeredUsers || [];
  regUsers.forEach(u => {
    const email = (u.email || '').trim().toLowerCase();
    const phone = (u.phone || '').trim();
    const name = (u.name || (email ? email.split('@')[0] : 'Registered User')).trim();
    const key = getCustomerKey(email, phone, name);

    let entry = customerMap.get(key);
    if (!entry) {
      for (const existing of customerMap.values()) {
        const matchEmail = email && existing.email && existing.email.toLowerCase() === email;
        const matchPhone = phone && existing.phone && existing.phone.replace(/[^0-9]/g, '').slice(-10) === phone.replace(/[^0-9]/g, '').slice(-10);
        if (matchEmail || matchPhone) {
          entry = existing;
          break;
        }
      }
    }

    const primaryAddr = (u.addresses && u.addresses.length > 0) ? u.addresses[0] : null;

    if (entry) {
      entry.isRegistered = true;
      entry.authProvider = u.authProvider || entry.authProvider || 'EMAIL';
      entry.emailVerified = u.emailVerified !== undefined ? u.emailVerified : true;
      entry.phoneVerified = u.phoneVerified !== undefined ? u.phoneVerified : false;
      entry.picture = u.picture || entry.picture;
      if (u.id) entry.userId = u.id;
      if (u.createdAt && !entry.lastActivity) entry.lastActivity = u.createdAt.split('T')[0];
      if (primaryAddr) {
        if (!entry.address) entry.address = primaryAddr.addressLine || '';
        if (!entry.city || entry.city === '—') entry.city = primaryAddr.city || '';
        if (!entry.state || entry.state === '—') entry.state = primaryAddr.state || '';
        if (!entry.pincode) entry.pincode = primaryAddr.pincode || '';
      }
    } else {
      const regDate = u.createdAt ? (typeof u.createdAt === 'string' ? u.createdAt.split('T')[0] : '2026-10-24') : '2026-10-24';
      customerMap.set(key, {
        id: u.id || ('usr-' + (customerMap.size + 1)),
        userId: u.id,
        name: name,
        email: email,
        phone: phone,
        address: primaryAddr ? (primaryAddr.addressLine || '') : '',
        city: primaryAddr ? (primaryAddr.city || '—') : '—',
        state: primaryAddr ? (primaryAddr.state || '—') : '—',
        pincode: primaryAddr ? (primaryAddr.pincode || '') : '',
        isPurchased: false,
        isRegistered: true,
        authProvider: u.authProvider || 'EMAIL',
        emailVerified: u.emailVerified !== undefined ? u.emailVerified : false,
        phoneVerified: u.phoneVerified !== undefined ? u.phoneVerified : false,
        picture: u.picture || '',
        orders: [],
        totalOrders: 0,
        lifetimeSpent: 0,
        lastOrderDate: null,
        lastActivity: regDate
      });
    }
  });

  // Only real customers: no demo seeds
  AdminState.customers = Array.from(customerMap.values()).sort((a, b) => {
    if (b.lifetimeSpent !== a.lifetimeSpent) return b.lifetimeSpent - a.lifetimeSpent;
    return b.totalOrders - a.totalOrders;
  });
}

function renderUsersList() {
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;

  if (!AdminState.customers || AdminState.customers.length === 0) {
    buildCustomerDatabase();
  }

  const allCustomers = AdminState.customers || [];
  const filter = AdminState.customerFilter || 'all';
  const query = (AdminState.customerSearch || '').trim().toLowerCase();

  // 1. Calculate KPI Metrics
  const totalCount = allCustomers.length;
  const purchasedCount = allCustomers.filter(c => c.isPurchased).length;
  const registeredCount = allCustomers.filter(c => c.isRegistered).length;
  const regBuyerCount = allCustomers.filter(c => c.isPurchased && c.isRegistered).length;
  const guestCount = allCustomers.filter(c => c.isPurchased && !c.isRegistered).length;
  const totalSpent = allCustomers.reduce((acc, c) => acc + (c.lifetimeSpent || 0), 0);

  // Update Summary KPI Cards
  const sumTotalEl = document.getElementById('custSummaryTotal');
  const sumPurchasedEl = document.getElementById('custSummaryPurchased');
  const sumRegEl = document.getElementById('custSummaryRegistered');
  const sumSpentEl = document.getElementById('custSummarySpent');

  if (sumTotalEl) sumTotalEl.textContent = totalCount;
  if (sumPurchasedEl) sumPurchasedEl.textContent = purchasedCount;
  if (sumRegEl) sumRegEl.textContent = registeredCount;
  if (sumSpentEl) sumSpentEl.textContent = '₹' + totalSpent.toLocaleString('en-IN');

  // Update Filter Pill Badges
  const pAll = document.getElementById('pillCountAll');
  const pPurchased = document.getElementById('pillCountPurchased');
  const pReg = document.getElementById('pillCountRegistered');
  const pRegBuyers = document.getElementById('pillCountRegBuyers');
  const pGuest = document.getElementById('pillCountGuest');

  if (pAll) pAll.textContent = totalCount;
  if (pPurchased) pPurchased.textContent = purchasedCount;
  if (pReg) pReg.textContent = registeredCount;
  if (pRegBuyers) pRegBuyers.textContent = regBuyerCount;
  if (pGuest) pGuest.textContent = guestCount;

  // 2. Filter Customers
  const filtered = allCustomers.filter(c => {
    if (filter === 'purchased' && !c.isPurchased) return false;
    if (filter === 'registered' && !c.isRegistered) return false;
    if (filter === 'registered_buyer' && (!c.isPurchased || !c.isRegistered)) return false;
    if (filter === 'guest' && (!c.isPurchased || c.isRegistered)) return false;

    if (query) {
      const matchName = (c.name || '').toLowerCase().includes(query);
      const matchEmail = (c.email || '').toLowerCase().includes(query);
      const matchPhone = (c.phone || '').toLowerCase().includes(query);
      const matchCity = (c.city || '').toLowerCase().includes(query);
      const matchState = (c.state || '').toLowerCase().includes(query);
      const matchOrder = (c.orders || []).some(o => (o.id || '').toLowerCase().includes(query));
      if (!matchName && !matchEmail && !matchPhone && !matchCity && !matchState && !matchOrder) {
        return false;
      }
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 40px; color: var(--admin-muted);">
          <div style="font-size: 32px; margin-bottom: 8px;">🔍</div>
          <div style="font-size: 15px; font-weight: 600; color: #1e293b;">No customers match your filter</div>
          <div style="font-size: 13px; margin-top: 4px;">Try modifying search keywords or switching customer segments.</div>
        </td>
      </tr>
    `;
    return;
  }

  const avatarColors = ['#ea580c', '#2563eb', '#16a34a', '#7c3aed', '#db2777', '#0891b2', '#d97706'];

  tbody.innerHTML = filtered.map((c, idx) => {
    const initials = (c.name || 'User')
      .split(' ')
      .filter(Boolean)
      .map(part => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    const color = avatarColors[idx % avatarColors.length];

    // Status Badge
    let accountBadge = '';
    if (c.isPurchased && c.isRegistered) {
      accountBadge = `<span class="badge badge-reg-buyer" style="font-size: 11px; padding: 3px 8px;">🌟 Registered Buyer</span>`;
    } else if (c.isPurchased && !c.isRegistered) {
      accountBadge = `<span class="badge badge-guest" style="font-size: 11px; padding: 3px 8px;">👤 Guest Purchaser</span>`;
    } else {
      accountBadge = `<span class="badge badge-registered" style="font-size: 11px; padding: 3px 8px;">🔑 Registered Member</span>`;
    }

    // Auth Provider Badge
    let authBadge = '';
    if (c.authProvider === 'GOOGLE') {
      authBadge = `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #1e40af; background: #eff6ff; padding: 2px 6px; border-radius: 4px; margin-top: 4px;">
        <svg width="11" height="11" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg> Google
      </span>`;
    } else if (c.authProvider === 'MOBILE_OTP') {
      authBadge = `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #047857; background: #ecfdf5; padding: 2px 6px; border-radius: 4px; margin-top: 4px;">📱 Mobile OTP</span>`;
    } else if (c.authProvider === 'EMAIL') {
      authBadge = `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #475569; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; margin-top: 4px;">✉️ Email Account</span>`;
    }

    const ordersBadge = c.totalOrders > 0
      ? `<span class="badge badge-success" style="font-size: 12px; font-weight: 700; padding: 4px 10px;">${c.totalOrders} ${c.totalOrders === 1 ? 'Order' : 'Orders'}</span>`
      : `<span style="color: #94a3b8; font-size: 12px; font-weight: 500;">0 Orders</span>`;

    const spentDisplay = c.lifetimeSpent > 0
      ? `<strong style="font-size: 14px; color: #0f172a;">₹${c.lifetimeSpent.toLocaleString('en-IN')}</strong>`
      : `<span style="color: #94a3b8; font-size: 13px;">₹0</span>`;

    const activityDisplay = c.lastOrderDate
      ? `<span style="font-size: 12px; color: #334155; font-weight: 600;">Ordered: ${c.lastOrderDate}</span>`
      : (c.lastActivity ? `<span style="font-size: 12px; color: #64748b;">Joined: ${c.lastActivity}</span>` : '—');

    return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 12px;">
            <div class="cust-avatar" style="background: ${color};">
              ${c.picture ? `<img src="${c.picture}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;" onerror="this.outerHTML='${initials}'">` : initials}
            </div>
            <div>
              <div style="font-weight: 700; color: #0f172a; font-size: 14px;">${c.name || 'Anonymous'}</div>
              <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
                ${c.isRegistered ? 'Verified Member' : 'Store Purchaser'}
              </div>
              <div class="ik-mobile-only" style="margin-top: 5px;">
                <button type="button" onclick="viewCustomerDetail('${c.id}')" style="background: #0284c7; color: #ffffff; border: none; padding: 3px 8px; border-radius: 5px; font-size: 11px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;" title="View Customer Profile & Orders">
                  👁️ View Details
                </button>
              </div>
            </div>
          </div>
        </td>

        <td>
          <div style="font-size: 13px;">
            ${c.email ? `<div style="color: #1e293b;"><a href="mailto:${c.email}" style="color: inherit; text-decoration: none;">📧 ${c.email}</a></div>` : '<div style="color: #94a3b8;">No email</div>'}
            ${c.phone ? `<div style="color: #475569; margin-top: 3px;"><a href="tel:${c.phone}" style="color: inherit; text-decoration: none;">📞 ${c.phone}</a></div>` : ''}
          </div>
        </td>

        <td>
          <div style="font-size: 13px; font-weight: 500; color: #1e293b;">${c.city || '—'}</div>
          <div style="font-size: 11px; color: #64748b;">${c.state || ''}</div>
        </td>

        <td>
          <div>${accountBadge}</div>
          <div>${authBadge}</div>
        </td>

        <td style="text-align: center;">
          ${ordersBadge}
        </td>

        <td style="text-align: right;">
          ${spentDisplay}
        </td>

        <td>
          ${activityDisplay}
        </td>

        <td style="text-align: center; white-space: nowrap;">
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 5px 12px; font-size: 12px;" onclick="viewCustomerDetail('${c.id}')">
            👁️ Details &amp; Orders
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function setCustomerSegmentFilter(segment) {
  AdminState.customerFilter = segment;
  document.querySelectorAll('.btn-customer-filter').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-cust-filter') === segment);
  });
  renderUsersList();
}

function handleCustomerSearch(query) {
  AdminState.customerSearch = query;
  renderUsersList();
}

function viewCustomerDetail(customerId) {
  const customer = (AdminState.customers || []).find(c => c.id === customerId);
  if (!customer) return;

  const modal = document.getElementById('customerDetailModal');
  const title = document.getElementById('modalCustomerTitle');
  const content = document.getElementById('customerModalContent');
  if (!modal || !content) return;

  if (title) {
    title.innerHTML = `<span>👤</span> Customer Profile: <strong>${customer.name}</strong>`;
  }

  let statusBadge = '';
  if (customer.isPurchased && customer.isRegistered) {
    statusBadge = `<span class="badge badge-reg-buyer" style="font-size: 12px; padding: 4px 10px;">🌟 Registered Buyer (Account + Purchases)</span>`;
  } else if (customer.isPurchased && !customer.isRegistered) {
    statusBadge = `<span class="badge badge-guest" style="font-size: 12px; padding: 4px 10px;">👤 Guest Purchaser</span>`;
  } else {
    statusBadge = `<span class="badge badge-registered" style="font-size: 12px; padding: 4px 10px;">🔑 Registered Member (Account Active)</span>`;
  }

  let ordersHtml = '';
  if (customer.orders && customer.orders.length > 0) {
    ordersHtml = `
      <div style="margin-top: 24px;">
        <h4 style="font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
          <span>📦 Order History (${customer.orders.length})</span>
          <span style="font-size: 13px; font-weight: 600; color: var(--admin-muted);">Total Spent: ₹${customer.lifetimeSpent.toLocaleString('en-IN')}</span>
        </h4>
        <div style="overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 10px;">
          <table class="admin-table" style="font-size: 13px;">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Date</th>
                <th>Items Ordered</th>
                <th>Payment</th>
                <th>Delivery Status</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${customer.orders.map(o => {
      const itemsSummary = (o.items || []).map(i => `${i.name || 'Garment item'} (${i.weight || i.size || ''} × ${i.qty || 1})`).join(', ') || 'Baby & Mother Clothing';
      const pMethod = o.paymentMethod || 'Prepaid';
      const pStatus = o.paymentStatus || 'Paid';
      const status = o.status || 'Delivered';

      return `
                  <tr>
                    <td><strong>${o.id}</strong></td>
                    <td style="color: #64748b; white-space: nowrap;">${o.date || (o.createdAt ? o.createdAt.split('T')[0] : '—')}</td>
                    <td style="max-width: 280px; font-size: 12px; color: #334155;">${itemsSummary}</td>
                    <td>
                      <span style="font-size: 11px; padding: 2px 6px; border-radius: 4px; background: #f1f5f9; color: #334155;">
                        ${pMethod} (${pStatus})
                      </span>
                    </td>
                    <td>
                      <span class="status-pill status-${status.toLowerCase()}" style="font-size: 11px;">
                        ${status}
                      </span>
                    </td>
                    <td style="text-align: right;"><strong>₹${(o.totalAmount || 0).toLocaleString('en-IN')}</strong></td>
                  </tr>
                `;
    }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else {
    ordersHtml = `
      <div style="margin-top: 24px; padding: 24px; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 10px; text-align: center;">
        <span style="font-size: 28px;">🛍️</span>
        <div style="font-weight: 600; color: #334155; margin-top: 6px;">No orders placed yet</div>
        <div style="font-size: 12px; color: #64748b; margin-top: 2px;">This customer has created an account and registered, but has not completed any checkouts yet.</div>
      </div>
    `;
  }

  content.innerHTML = `
    <div style="display: flex; gap: 20px; flex-wrap: wrap; background: #f8fafc; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; align-items: center;">
      <div class="cust-avatar" style="width: 56px; height: 56px; font-size: 20px; background: #ea580c;">
        ${(customer.name || 'U').charAt(0).toUpperCase()}
      </div>
      <div style="flex: 1; min-width: 220px;">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <h3 style="font-size: 18px; font-weight: 700; color: #0f172a; margin: 0;">${customer.name || 'Anonymous'}</h3>
          ${statusBadge}
        </div>
        <div style="font-size: 13px; color: #475569; margin-top: 6px; display: flex; gap: 16px; flex-wrap: wrap;">
          <span>📧 <strong>${customer.email || '—'}</strong></span>
          <span>📞 <strong>${customer.phone || '—'}</strong></span>
          <span>📍 <strong>${customer.city || '—'}, ${customer.state || ''} ${customer.pincode ? ('- ' + customer.pincode) : ''}</strong></span>
        </div>
        ${customer.address ? `<div style="font-size: 12px; color: #64748b; margin-top: 4px;">🏠 Full Delivery Address: ${customer.address}</div>` : ''}
      </div>
    </div>

    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-top: 18px;">
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px;">
        <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Total Orders</div>
        <div style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 2px;">${customer.totalOrders}</div>
      </div>
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px;">
        <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Lifetime Spent</div>
        <div style="font-size: 18px; font-weight: 700; color: #16a34a; margin-top: 2px;">₹${customer.lifetimeSpent.toLocaleString('en-IN')}</div>
      </div>
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px;">
        <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Auth Provider</div>
        <div style="font-size: 14px; font-weight: 700; color: #2563eb; margin-top: 4px;">${customer.authProvider || (customer.isPurchased ? 'Guest' : 'Email')}</div>
      </div>
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px;">
        <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Latest Activity</div>
        <div style="font-size: 14px; font-weight: 700; color: #475569; margin-top: 4px;">${customer.lastActivity || '—'}</div>
      </div>
    </div>

    ${ordersHtml}
  `;

  modal.classList.add('active');
}

function closeCustomerDetailModal() {
  const modal = document.getElementById('customerDetailModal');
  if (modal) modal.classList.remove('active');
}

function exportCustomersCSV() {
  const list = AdminState.customers || [];
  if (list.length === 0) {
    alert('No customer records to export.');
    return;
  }

  let csv = 'Customer Name,Email,Phone,City,State,Address,Account Type,Orders Placed,Lifetime Spent (INR),Last Order Date,Auth Provider\n';
  list.forEach(c => {
    let type = 'Guest Purchaser';
    if (c.isPurchased && c.isRegistered) type = 'Registered Buyer';
    else if (!c.isPurchased && c.isRegistered) type = 'Registered Member';

    csv += `"${c.name || ''}","${c.email || ''}","${c.phone || ''}","${c.city || ''}","${c.state || ''}","${(c.address || '').replace(/"/g, '""')}","${type}","${c.totalOrders}","${c.lifetimeSpent}","${c.lastOrderDate || ''}","${c.authProvider || 'None'}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', `kidsandcloud_customers_${new Date().toISOString().split('T')[0]}.csv`);
  a.click();
}

// ==========================================================================
// 6. CATEGORIES MANAGEMENT (CRUD: CREATE, EDIT, UPDATE, DELETE)
// ==========================================================================
function renderCategoriesTable() {
  const tbody = document.getElementById('categoriesTableBody');
  if (!tbody) return;

  const rows = (AdminState.categories || []).map((cat, index) => {
    if (!cat.id || cat.id === 'undefined') {
      cat.id = 'cat-' + (index + 1) + '-' + (cat.name || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }
    const isInactive = cat.status === 'Inactive';
    const statusBg = isInactive ? 'var(--admin-red-light)' : 'var(--admin-green-light)';
    const statusColor = isInactive ? 'var(--admin-red)' : 'var(--admin-green)';
    const slug = cat.slug || (cat.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

    // Count how many subcategories belong to this category
    const subCount = (AdminState.subcategories || []).filter(s =>
      s.parent && s.parent.toLowerCase() === (cat.name || '').toLowerCase()
    ).length;

    const catImage = cat.image || cat.imageUrl || 'assets/images/placeholder-baby.svg';

    return `
      <tr>
        <td style="text-align: center;">
          <img src="${catImage}" alt="${cat.name}" style="width: 44px; height: 44px; object-fit: cover; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block; vertical-align: middle;" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg'">
        </td>
        <td>
          <strong style="color: #0f172a; font-size: 14px;">${cat.name}</strong>
        </td>
        <td>
          <code style="font-size: 11px; background: #f1f5f9; padding: 3px 6px; border-radius: 4px; color: #475569;">${slug}</code>
        </td>
        <td>
          <span style="display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; background: ${statusBg}; color: ${statusColor};">
            ${cat.status || 'Active'}
          </span>
        </td>
        <td>
          <span class="badge badge-primary" style="font-size: 12px; padding: 4px 8px;">
            ${subCount} Subcategories
          </span>
        </td>
        <td>
          <div style="font-size: 12px; color: var(--admin-muted); max-width: 250px;">${cat.description || '—'}</div>
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 5px 12px; font-size: 12px; margin-right: 6px;" onclick="editCategory('${cat.id}')">
            ✏️ Edit
          </button>
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 5px 10px; font-size: 12px; color: var(--admin-red);" onclick="deleteCategory('${cat.id}')">
            🗑️ Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.innerHTML = rows.length ? rows : `<tr><td colspan="7" style="text-align: center; color: var(--admin-muted); padding: 32px;">No parent categories found. Click "+ New Category" above to create one!</td></tr>`;
}

function updateCatImagePreview(url) {
  const img = document.getElementById('catImagePreview');
  if (img) img.src = url || 'assets/images/placeholder-baby.svg';
}

function handleCatImageFileUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const urlInput = document.getElementById('catImageUrl');
  // Instant visual preview with zero memory overhead
  try {
    const blobUrl = URL.createObjectURL(file);
    updateCatImagePreview(blobUrl);
  } catch (err) { }

  // Compress image to lightweight web format before placing into form field
  compressImageFile(file, 400, 400, 0.78).then(compressed => {
    if (compressed && urlInput) {
      urlInput.value = compressed;
      updateCatImagePreview(compressed);
    }
  }).catch(() => {
    const reader = new FileReader();
    reader.onload = function (evt) {
      if (urlInput) urlInput.value = evt.target.result;
      updateCatImagePreview(evt.target.result);
    };
    reader.readAsDataURL(file);
  });
}

function autoGenerateCategorySlug(val) {
  const editingId = document.getElementById('editingCategoryId').value;
  const slugInput = document.getElementById('catSlug');
  if (!editingId && slugInput) {
    slugInput.value = (val || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
}

function startNewCategoryMode() {
  document.getElementById('editingCategoryId').value = '';
  document.getElementById('categoryFormTitle').innerHTML = '➕ Add New Category';
  document.getElementById('saveCatSubmitBtn').textContent = '💾 Save Category';
  document.getElementById('cancelCatEditBtn').style.display = 'none';

  document.getElementById('adminCategoryForm').reset();
  const imgInput = document.getElementById('catImageUrl');
  if (imgInput) imgInput.value = 'assets/images/placeholder-baby.svg';
  updateCatImagePreview('assets/images/placeholder-baby.svg');
  document.getElementById('catStatus').value = 'Active';

  const panel = document.getElementById('categoryFormPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth' });
  const input = document.getElementById('catName');
  if (input) input.focus();
}

function editCategory(categoryId) {
  const cat = (AdminState.categories || []).find(c => c.id === categoryId);
  if (!cat) return;

  switchAdminTab('categories');

  document.getElementById('editingCategoryId').value = cat.id;
  document.getElementById('categoryFormTitle').innerHTML = `✏️ Edit Category: <span style="color: var(--admin-blue);">${cat.name}</span>`;
  document.getElementById('saveCatSubmitBtn').textContent = '💾 Update Category Changes';
  document.getElementById('cancelCatEditBtn').style.display = 'inline-flex';

  document.getElementById('catName').value = cat.name || '';
  document.getElementById('catSlug').value = cat.slug || '';
  const imgVal = cat.image || cat.imageUrl || 'assets/images/placeholder-baby.svg';
  const imgInput = document.getElementById('catImageUrl');
  if (imgInput) imgInput.value = imgVal;
  updateCatImagePreview(imgVal);
  document.getElementById('catStatus').value = cat.status || 'Active';
  document.getElementById('catDesc').value = cat.description || '';

  const panel = document.getElementById('categoryFormPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth' });
  const input = document.getElementById('catName');
  if (input) input.focus();
}

function cancelCategoryEditMode() {
  document.getElementById('editingCategoryId').value = '';
  document.getElementById('categoryFormTitle').innerHTML = '➕ Add New Category';
  document.getElementById('saveCatSubmitBtn').textContent = '💾 Save Category';
  document.getElementById('cancelCatEditBtn').style.display = 'none';

  document.getElementById('adminCategoryForm').reset();
  const imgInput = document.getElementById('catImageUrl');
  if (imgInput) imgInput.value = 'assets/images/placeholder-baby.svg';
  updateCatImagePreview('assets/images/placeholder-baby.svg');
  document.getElementById('catStatus').value = 'Active';
}

async function handleCategorySubmit(event) {
  event.preventDefault();

  const editingId = document.getElementById('editingCategoryId').value;
  const name = document.getElementById('catName').value.trim();
  if (!name) {
    alert('Please enter a Category Name.');
    document.getElementById('catName').focus();
    return;
  }
  let slug = document.getElementById('catSlug').value.trim();
  if (!slug) {
    slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
  const image = (document.getElementById('catImageUrl')?.value || '').trim() || 'assets/images/placeholder-baby.svg';
  const status = document.getElementById('catStatus').value || 'Active';
  const description = document.getElementById('catDesc').value.trim();

  const categoryData = {
    id: editingId || ('cat-' + Date.now()),
    name,
    slug,
    image,
    imageUrl: image,
    status,
    description
  };

  const submitBtn = document.getElementById('saveCatSubmitBtn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ Saving to Database...';
  }

  let savedResult = null;
  try {
    savedResult = await Api.saveCategory(categoryData);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = editingId ? '💾 Update Category Changes' : '💾 Save Category';
    }
  }

  if (editingId) {
    const idx = (AdminState.categories || []).findIndex(c => c.id === editingId);
    if (idx >= 0) {
      AdminState.categories[idx] = savedResult || categoryData;
    }
  } else {
    AdminState.categories = AdminState.categories || [];
    AdminState.categories.unshift(savedResult || categoryData);
  }

  if (savedResult && savedResult._serverError) {
    alert(`⚠️ Warning: Category "${name}" saved locally, but server reported: ${savedResult._serverError}`);
  } else {
    alert(`✅ Category "${name}" saved and synced to database!`);
  }

  renderCategoriesTable();
  syncCategoryDropdowns();
  syncSubcategoriesDropdownForProduct();
  cancelCategoryEditMode();
}

function deleteCategory(categoryId) {
  if (!categoryId) return;
  const cat = (AdminState.categories || []).find(c => c.id === categoryId || c.name === categoryId);
  const name = cat ? cat.name : 'this category';
  const targetId = cat ? cat.id : categoryId;

  // Check if subcategories depend on this category
  const dependentSubs = (AdminState.subcategories || []).filter(s =>
    s.parent && s.parent.toLowerCase() === (name || '').toLowerCase()
  );

  let message = `Are you sure you want to permanently delete category <strong>"${name}"</strong>?`;
  if (dependentSubs.length > 0) {
    message += `<br><span style="color: var(--admin-red); font-size: 13px; margin-top: 6px; display: block;">⚠️ Warning: ${dependentSubs.length} subcategory(s) currently use this as their parent category.</span>`;
  }

  showDeleteModal({
    title: '🗑️ Delete Parent Category',
    message: message,
    onConfirm: async () => {
      await Api.deleteCategory(targetId);
      AdminState.categories = (AdminState.categories || []).filter(c => c.id !== targetId && c.name !== name);
      renderCategoriesTable();
      syncCategoryDropdowns();
      syncSubcategoriesDropdownForProduct();
    }
  });
}

function syncCategoryDropdowns() {
  // 1. Sync Subcategory Form's Parent Category Dropdown
  const subcatParentSelect = document.getElementById('subcatParent') || document.getElementById('subcatParentCategory');
  if (subcatParentSelect) {
    const currentVal = subcatParentSelect.value;
    subcatParentSelect.innerHTML = '<option value="">-- Select Parent Category --</option>';

    if (!AdminState.categories || AdminState.categories.length === 0) {
      const opt = document.createElement('option');
      opt.value = "";
      opt.disabled = true;
      opt.textContent = "-- No Categories Created Yet (Create in Categories Tab) --";
      subcatParentSelect.appendChild(opt);
    } else {
      AdminState.categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.name;
        opt.textContent = cat.name;
        if (cat.name === currentVal || (cat.slug && cat.slug === currentVal)) opt.selected = true;
        subcatParentSelect.appendChild(opt);
      });
    }
  }

  // 2. Sync Product Form's Category Dropdown
  const newProdCatSelect = document.getElementById('newProdCategory');
  if (newProdCatSelect) {
    const currentVal = newProdCatSelect.value;
    newProdCatSelect.innerHTML = '<option value="">-- Select Category --</option>';

    if (AdminState.categories && AdminState.categories.length > 0) {
      AdminState.categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.slug || cat.id;
        opt.textContent = cat.name;
        if (opt.value === currentVal || cat.name === currentVal || (cat.slug && cat.slug === currentVal) || (cat.id && cat.id === currentVal)) {
          opt.selected = true;
        }
        newProdCatSelect.appendChild(opt);
      });
    }
  }
}

// 7. SUBCATEGORIES MANAGEMENT (CREATE & EDIT MODE)
function renderSubcategories() {
  const tbody = document.getElementById('subcategoriesTableBody');
  const fallbackContainer = document.getElementById('subcategoriesList');
  if (!tbody && !fallbackContainer) return;

  const rows = (AdminState.subcategories || []).map((sub, index) => {
    if (!sub.id || sub.id === 'undefined') {
      sub.id = 'sub-' + (index + 1) + '-' + (sub.name || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }
    const isInactive = sub.status === 'Inactive';
    const statusBg = isInactive ? 'var(--admin-red-light)' : 'var(--admin-green-light)';
    const statusColor = isInactive ? 'var(--admin-red)' : 'var(--admin-green)';
    const itemCount = (sub.itemCount !== undefined && sub.itemCount !== null) ? sub.itemCount : 0;
    const slug = sub.slug || (sub.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

    return `
      <tr>
        <td style="font-size: 24px; text-align: center;">${sub.icon || '🍱'}</td>
        <td>
          <strong style="color: #0f172a; font-size: 14px;">${sub.name}</strong>
          ${sub.description ? `<div style="font-size: 12px; color: var(--admin-muted); margin-top: 3px;">${sub.description}</div>` : ''}
        </td>
        <td>
          <span class="badge badge-primary" style="font-size: 12px; padding: 4px 8px;">${sub.parent}</span>
        </td>
        <td>
          <code style="font-size: 11px; background: #f1f5f9; padding: 3px 6px; border-radius: 4px; color: #475569;">${slug}</code>
        </td>
        <td>
          <span style="display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; background: ${statusBg}; color: ${statusColor};">
            ${sub.status || 'Active'}
          </span>
        </td>
        <td>
          <strong>${itemCount} items</strong>
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 5px 12px; font-size: 12px; margin-right: 6px;" onclick="editSubcategory('${sub.id}')">
            ✏️ Edit
          </button>
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 5px 10px; font-size: 12px; color: var(--admin-red);" onclick="deleteSubcategory('${sub.id}')">
            🗑️ Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');

  if (tbody) {
    tbody.innerHTML = rows.length ? rows : `<tr><td colspan="7" style="text-align: center; color: var(--admin-muted); padding: 32px;">No subcategories found. Click "+ New Subcategory" above to add your first one!</td></tr>`;
  }
}

function startNewSubcategoryMode() {
  document.getElementById('editingSubcategoryId').value = '';
  document.getElementById('subcategoryFormTitle').innerHTML = '➕ Add New Subcategory';
  document.getElementById('saveSubcatSubmitBtn').textContent = '💾 Save Subcategory';
  document.getElementById('cancelSubcatEditBtn').style.display = 'none';

  document.getElementById('adminSubcategoryForm').reset();
  document.getElementById('subcatIcon').value = '🍱';
  document.getElementById('subcatStatus').value = 'Active';
  document.getElementById('subcatItemCount').value = '0';

  const panel = document.getElementById('subcategoryFormPanel');
  if (panel) {
    panel.scrollIntoView({ behavior: 'smooth' });
  }
  const input = document.getElementById('subcatName');
  if (input) input.focus();
}

function editSubcategory(subcategoryId) {
  const sub = AdminState.subcategories.find(s => s.id === subcategoryId);
  if (!sub) return;

  switchAdminTab('subcategories');

  document.getElementById('editingSubcategoryId').value = sub.id;
  document.getElementById('subcategoryFormTitle').innerHTML = `✏️ Edit Subcategory: <span style="color: var(--admin-blue);">${sub.name}</span>`;
  document.getElementById('saveSubcatSubmitBtn').textContent = '💾 Update Subcategory Changes';
  document.getElementById('cancelSubcatEditBtn').style.display = 'inline-flex';

  document.getElementById('subcatName').value = sub.name || '';
  const subcatParentEl = document.getElementById('subcatParent') || document.getElementById('subcatParentCategory');
  if (subcatParentEl) subcatParentEl.value = sub.parent || 'Combo Sets';
  document.getElementById('subcatIcon').value = sub.icon || '🍱';
  document.getElementById('subcatSlug').value = sub.slug || '';
  document.getElementById('subcatStatus').value = sub.status || 'Active';
  document.getElementById('subcatItemCount').value = sub.itemCount || 0;
  document.getElementById('subcatDesc').value = sub.description || '';

  const panel = document.getElementById('subcategoryFormPanel');
  if (panel) {
    panel.scrollIntoView({ behavior: 'smooth' });
  }
  const input = document.getElementById('subcatName');
  if (input) input.focus();
}

function cancelSubcategoryEditMode() {
  document.getElementById('editingSubcategoryId').value = '';
  document.getElementById('subcategoryFormTitle').innerHTML = '➕ Add New Subcategory';
  document.getElementById('saveSubcatSubmitBtn').textContent = '💾 Save Subcategory';
  document.getElementById('cancelSubcatEditBtn').style.display = 'none';

  document.getElementById('adminSubcategoryForm').reset();
  document.getElementById('subcatIcon').value = '🍱';
  document.getElementById('subcatStatus').value = 'Active';
  document.getElementById('subcatItemCount').value = '0';
}

async function handleSubcategorySubmit(event) {
  event.preventDefault();

  const editingId = document.getElementById('editingSubcategoryId').value;
  const name = document.getElementById('subcatName').value.trim();
  const parentSelect = document.getElementById('subcatParent') || document.getElementById('subcatParentCategory');
  const parent = parentSelect ? parentSelect.value : '';
  const icon = document.getElementById('subcatIcon').value.trim() || '🍱';
  let slug = document.getElementById('subcatSlug').value.trim();
  if (!slug) {
    slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
  const status = document.getElementById('subcatStatus').value;
  const itemCount = parseInt(document.getElementById('subcatItemCount').value) || 0;
  const description = document.getElementById('subcatDesc').value.trim();

  const subcategoryData = {
    id: editingId || ('sub-' + Date.now()),
    name,
    parent,
    icon,
    slug,
    status,
    itemCount,
    description
  };

  await Api.saveSubcategory(subcategoryData);

  if (editingId) {
    const idx = AdminState.subcategories.findIndex(s => s.id === editingId);
    if (idx >= 0) {
      AdminState.subcategories[idx] = subcategoryData;
    }
    alert(`Subcategory "${name}" updated successfully!`);
  } else {
    AdminState.subcategories.unshift(subcategoryData);
    alert(`Subcategory "${name}" created and added!`);
  }

  renderSubcategories();
  syncSubcategoriesDropdownForProduct();
  cancelSubcategoryEditMode();
}

function deleteSubcategory(subcategoryId) {
  if (!subcategoryId) return;
  const sub = AdminState.subcategories.find(s => s.id === subcategoryId || s.name === subcategoryId);
  const name = sub ? sub.name : 'this subcategory';
  const targetId = sub ? sub.id : subcategoryId;

  showDeleteModal({
    title: '🗑️ Delete Subcategory',
    message: `Are you sure you want to permanently delete the subcategory <strong>"${name}"</strong>?`,
    onConfirm: async () => {
      await Api.deleteSubcategory(targetId);
      AdminState.subcategories = AdminState.subcategories.filter(s => s.id !== targetId && s.name !== name);
      renderSubcategories();
      syncSubcategoriesDropdownForProduct();
    }
  });
}

function syncSubcategoriesDropdownForProduct(selectedSub) {
  const select = document.getElementById('newProdSubcategory');
  if (!select) return;

  const currentCategory = document.getElementById('newProdCategory') ? document.getElementById('newProdCategory').value.trim() : '';
  const currentVal = selectedSub !== undefined ? selectedSub : select.value;

  if (!currentCategory) {
    select.innerHTML = '<option value="">-- Select Category First --</option>';
    return;
  }

  // Filter ONLY subcategories that strictly belong to the selected category
  const filtered = (AdminState.subcategories || []).filter(sub =>
    subcategoryBelongsToCategory(sub, currentCategory, AdminState.categories)
  );

  if (filtered.length === 0) {
    select.innerHTML = '<option value="">-- No Subcategories for this Category --</option>';
    return;
  }

  select.innerHTML = '<option value="">-- Select Subcategory (Optional) --</option>';
  filtered.forEach(sub => {
    const opt = document.createElement('option');
    opt.value = sub.name;
    opt.textContent = `${sub.icon || '🍱'} ${sub.name}`;
    if (sub.name === currentVal || (sub.slug && sub.slug === currentVal)) opt.selected = true;
    select.appendChild(opt);
  });
}

// 7. SHIPPING SETTINGS (CRUD: CREATE, EDIT, UPDATE, DELETE BY STATE / UT)
function renderShippingSettings() {
  if (typeof renderFreeShippingRules === "function") { renderFreeShippingRules(); }

  const tbody = document.getElementById('shippingZonesTableBody');
  if (!tbody) return;

  const rows = (AdminState.shippingZones || []).map(z => {
    const stateName = z.state || z.zone || 'Unknown State';
    const numMatch = (z.rate || '').toString().match(/\d+/);
    const amount = numMatch ? numMatch[0] : (z.amount !== undefined ? z.amount : '40');
    const isInactive = z.status === 'Inactive';
    const statusBg = isInactive ? 'var(--admin-red-light)' : 'var(--admin-green-light)';
    const statusColor = isInactive ? 'var(--admin-red)' : 'var(--admin-green)';
    const toggleIcon = isInactive ? '🟢' : '⏸️';
    const toggleTitle = isInactive ? 'Activate this shipping zone' : 'Deactivate this shipping zone';

    return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 16px;">📍</span>
            <strong style="font-size: 14px; color: #0f172a;">${stateName}</strong>
          </div>${(() => {
        const rulesList = Array.isArray(AdminState.shippingRules) ? AdminState.shippingRules : (AdminState.shippingRules ? [AdminState.shippingRules] : []);
        const activeRules = rulesList.filter(r => r && r.enabled !== false);
        const matched = activeRules.find(r => {
          const scope = (r.stateScope || '').toLowerCase();
          const sName = stateName.toLowerCase();
          return scope === 'all' || sName.includes(scope) || scope.includes(sName) || (r.applyToTamilNaduOnly && (sName.includes('tamil nadu') || sName.includes('puducherry')));
        });
        if (!matched) return '';
        let label = 'Free Shipping';
        if (matched.mode === 'SPECIFIC_PRODUCT') label = '🎁 Free on Selected Products';
        else if (matched.mode === 'CART_AMOUNT') label = '🚚 Free over ₹' + (matched.minOrderAmount || 0);
        else if (matched.mode === 'ALL_INDIA') label = '🇮🇳 All-India Free over ₹' + (matched.minOrderAmount || 0);
        return '<div style="margin-top: 4px;"><span style="display: inline-flex; align-items: center; gap: 4px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 4px; padding: 2px 7px; font-size: 11px; font-weight: 600;">' + label + '</span></div>';
      })()}
        </td>
        <td>
          <strong style="color: var(--admin-blue); font-size: 15px;">₹${amount}</strong>
        </td>
        <td>
          <strong style="color: #0f172a; font-size: 13px;">${z.deliveryDays || '1 - 3 Days'}</strong>
        </td>
        <td>
          <span style="display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; background: ${statusBg}; color: ${statusColor};">
            ${z.status || 'Active'}
          </span>
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 5px 10px; font-size: 12px; margin-right: 6px;" title="${toggleTitle}" onclick="toggleShippingZoneStatus('${z.id}')">
            ${toggleIcon} ${isInactive ? 'Activate' : 'Deactivate'}
          </button>
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 5px 12px; font-size: 12px; margin-right: 6px;" onclick="editShippingZone('${z.id}')">
            ✏️ Edit
          </button>
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 5px 10px; font-size: 12px; color: var(--admin-red);" onclick="deleteShippingZone('${z.id}')">
            🗑️ Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.innerHTML = rows.length ? rows : `<tr><td colspan="5" style="text-align: center; color: var(--admin-muted); padding: 30px;">No shipping zones configured yet. Click "➕ Add Shipping Zone" above to add your first state.</td></tr>`;
}

async function toggleShippingZoneStatus(zoneId) {
  const zone = AdminState.shippingZones.find(z => z.id === zoneId);
  if (!zone) return;

  const currentStatus = zone.status || 'Active';
  const newStatus = currentStatus === 'Active' ? 'Inactive' : 'Active';
  zone.status = newStatus;

  await Api.saveShippingZone(zone);
  renderShippingSettings();

  const stateName = zone.state || zone.zone || 'Shipping Zone';
  showAdminToast(`"${stateName}" is now ${newStatus}. ${newStatus === 'Active' ? 'It is now visible on the checkout page.' : 'It is now hidden from customer checkout.'}`);
}

function startNewShippingZoneMode() {
  switchAdminTab('shipping');

  document.getElementById('editingShippingZoneId').value = '';
  document.getElementById('shippingFormTitle').textContent = '➕ Add Shipping Zone';
  document.getElementById('saveShippingSubmitBtn').textContent = '💾 Save Shipping Zone';
  document.getElementById('cancelShippingEditBtn').style.display = 'none';

  document.getElementById('adminShippingForm').reset();
  const stateSelect = document.getElementById('zoneStateSelect');
  if (stateSelect) stateSelect.value = '';
  const amountInput = document.getElementById('zoneShippingAmount');
  if (amountInput) amountInput.value = '';
  const daysInput = document.getElementById('zoneDeliveryDays');
  if (daysInput) daysInput.value = '1 - 3 Days';
  const statusSelect = document.getElementById('zoneStatus');
  if (statusSelect) statusSelect.value = 'Active';

  const panel = document.getElementById('shippingZoneFormPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth' });
  if (stateSelect) stateSelect.focus();
}

function editShippingZone(zoneId) {
  const zone = AdminState.shippingZones.find(z => z.id === zoneId);
  if (!zone) return;

  switchAdminTab('shipping');

  const stateName = zone.state || zone.zone || '';
  const numMatch = (zone.rate || '').toString().match(/\d+/);
  const amount = numMatch ? numMatch[0] : (zone.amount !== undefined ? zone.amount : '40');

  document.getElementById('editingShippingZoneId').value = zone.id;
  document.getElementById('shippingFormTitle').innerHTML = `✏️ Edit Shipping Zone: <span style="color: var(--admin-blue);">${stateName}</span>`;
  document.getElementById('saveShippingSubmitBtn').textContent = '💾 Update Shipping Zone';
  document.getElementById('cancelShippingEditBtn').style.display = 'inline-flex';

  const stateSelect = document.getElementById('zoneStateSelect');
  if (stateSelect) stateSelect.value = stateName;
  const amountInput = document.getElementById('zoneShippingAmount');
  if (amountInput) amountInput.value = amount;
  const daysInput = document.getElementById('zoneDeliveryDays');
  if (daysInput) daysInput.value = zone.deliveryDays || '1 - 3 Days';
  const statusSelect = document.getElementById('zoneStatus');
  if (statusSelect) statusSelect.value = zone.status || 'Active';

  const panel = document.getElementById('shippingZoneFormPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth' });
  if (amountInput) amountInput.focus();
}

function cancelShippingEditMode() {
  document.getElementById('editingShippingZoneId').value = '';
  document.getElementById('shippingFormTitle').textContent = '➕ Add Shipping Zone';
  document.getElementById('saveShippingSubmitBtn').textContent = '💾 Save Shipping Zone';
  document.getElementById('cancelShippingEditBtn').style.display = 'none';

  document.getElementById('adminShippingForm').reset();
  const daysInput = document.getElementById('zoneDeliveryDays');
  if (daysInput) daysInput.value = '1 - 3 Days';
  const statusSelect = document.getElementById('zoneStatus');
  if (statusSelect) statusSelect.value = 'Active';
}

async function handleShippingFormSubmit(event) {
  event.preventDefault();

  const editingId = document.getElementById('editingShippingZoneId').value;
  const state = document.getElementById('zoneStateSelect').value.trim();
  const amountVal = document.getElementById('zoneShippingAmount').value.trim();
  const deliveryDaysVal = (document.getElementById('zoneDeliveryDays')?.value || '').trim() || '1 - 3 Days';
  const statusVal = document.getElementById('zoneStatus')?.value || 'Active';
  const rateNum = parseInt(amountVal, 10);

  if (!state) {
    alert('Please select a State or Union Territory!');
    return;
  }
  if (isNaN(rateNum) || rateNum < 0) {
    alert('Please enter a valid shipping amount (₹)!');
    return;
  }

  // Duplicate Check: prevent adding multiple entries for the same state / UT
  const existingDup = (AdminState.shippingZones || []).find(z => {
    if (editingId && z.id === editingId) return false;
    const zState = (z.state || z.zone || '').trim().toLowerCase();
    return zState === state.toLowerCase();
  });

  if (existingDup) {
    alert(`A shipping zone for "${state}" already exists (Rate: ₹${existingDup.amount || existingDup.rate || rateNum}). Please edit the existing entry instead of creating a duplicate.`);
    return;
  }

  const zoneData = {
    id: editingId || ('zone-' + Date.now()),
    state: state,
    zone: state,
    amount: rateNum,
    rate: `₹${rateNum}`,
    deliveryDays: deliveryDaysVal,
    status: statusVal
  };

  await Api.saveShippingZone(zoneData);

  if (editingId) {
    const idx = AdminState.shippingZones.findIndex(z => z.id === editingId);
    if (idx >= 0) AdminState.shippingZones[idx] = zoneData;
    showAdminToast(`Shipping Zone "${state}" updated to ₹${rateNum}, Delivery: "${deliveryDaysVal}" (${statusVal})!`);
  } else {
    AdminState.shippingZones.push(zoneData);
    showAdminToast(`Shipping Zone "${state}" added with rate ₹${rateNum}, Delivery: "${deliveryDaysVal}" (${statusVal})!`);
  }

  renderShippingSettings();
  cancelShippingEditMode();
}

function deleteShippingZone(zoneId) {
  const zone = AdminState.shippingZones.find(z => z.id === zoneId);
  const name = zone ? (zone.state || zone.zone) : 'this shipping zone';

  showDeleteModal({
    title: '🗑️ Delete Shipping Zone',
    message: `Are you sure you want to permanently delete shipping rate for <strong>"${name}"</strong>? Customers will no longer be able to select this state at checkout.`,
    onConfirm: async () => {
      await Api.deleteShippingZone(zoneId);
      AdminState.shippingZones = AdminState.shippingZones.filter(z => z.id !== zoneId);
      renderShippingSettings();
    }
  });
}

// ==========================================================================
// COMPREHENSIVE ORDER CSV EXPORTER (WITH ZERO DATA LOSS)
// Exports all critical order details: Order ID, Date & Time, Customer, Address,
// Phone, Email, Amount, Payment Method, Payment ID, Razorpay Order ID,
// Detailed Product Breakdown (Name, Pack, Quantity, Line Price), and Status.
// ==========================================================================
function escapeCsv(val) {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""').replace(/[\r\n]+/g, ' ').trim();
  return `"${str}"`;
}

function exportOrdersCSV() {
  if (AdminState.activeTab === 'users') {
    exportCustomersCSV();
    return;
  }

  // Determine orders to export (supports date filter or full catalog)
  const allOrders = AdminState.orders || [];
  if (allOrders.length === 0) {
    alert('No orders available to export!');
    return;
  }

  // Check if a date filter is actively set in the admin filter bar
  const dateInput = document.getElementById('orderDateFilter');
  const activeDate = dateInput ? dateInput.value : (orderFilterState ? orderFilterState.date : '');

  let ordersToExport = allOrders;
  let fileLabel = 'all_orders';

  if (activeDate) {
    ordersToExport = allOrders.filter(o => {
      const orderDate = getOrderDateYMD(o);
      return orderDate === activeDate;
    });
    fileLabel = `orders_${activeDate}`;

    if (ordersToExport.length === 0) {
      if (!confirm(`No orders found specifically for date ${activeDate}. Would you like to export all ${allOrders.length} orders instead?`)) {
        return;
      }
      ordersToExport = allOrders;
      fileLabel = 'all_orders';
    }
  }

  // Build CSV Header
  const headers = [
    'Order ID',
    'Order Date (IST)',
    'Order Time (IST)',
    'Customer Name',
    'Customer Phone',
    'Customer Email',
    'Delivery Address',
    'City',
    'State',
    'Pincode',
    'Ordered Products Detail',
    'Total Quantity (Packs)',
    'Subtotal (INR)',
    'Discount (INR)',
    'Applied Coupon',
    'Delivery Fee (INR)',
    'Total Amount (INR)',
    'Payment Method',
    'Payment Status',
    'Razorpay Payment ID',
    'Razorpay Order ID',
    'Fulfillment Status',
    'Courier Partner',
    'Tracking Number / AWB',
    'Courier COD Collection (INR)'
  ];

  let csvContent = '\uFEFF' + headers.map(escapeCsv).join(',') + '\n';

  ordersToExport.forEach(o => {
    // 1. Date & Time Formatter
    let orderDateIST = o.date || '';
    let orderTimeIST = o.orderTimeIST || '';
    if (o.createdAt) {
      try {
        const d = new Date(o.createdAt);
        if (!orderDateIST) orderDateIST = d.toISOString().split('T')[0];
        if (!orderTimeIST) {
          orderTimeIST = d.toLocaleTimeString('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          }) + ' IST';
        }
      } catch (e) { }
    }

    // 2. Customer & Address
    const cust = o.customer || {};
    const custName = cust.name || '';
    const custPhone = cust.phone || '';
    const custEmail = cust.email || '';
    const custAddress = cust.address || '';
    const custCity = cust.city || '';
    const custState = cust.state || o.shippingState || '';
    const custPincode = cust.pincode || '';

    // 3. Ordered Products Detail String
    const items = o.items || [];
    const productsDetailStr = items.map(item => {
      const weightStr = (item.weight || item.size) ? ` (${item.weight || item.size})` : '';
      const priceStr = item.price ? ` @ Rs.${item.price}` : '';
      return `${item.name || 'Product'}${weightStr} x${item.qty || 1}${priceStr}`;
    }).join('; ');

    const totalQty = items.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);

    // 4. Financials
    const isCod = (o.paymentMethod || '').toUpperCase() === 'COD';
    const subtotal = o.subtotal !== undefined ? o.subtotal : (items.reduce((s, i) => s + ((i.price || 0) * (i.qty || 1)), 0) || o.totalAmount || 0);
    const discount = o.discount || 0;
    const coupon = o.appliedCoupon || '';
    const delivery = o.deliveryFee !== undefined ? o.deliveryFee : (isCod ? 100 : 40);
    const totalAmount = o.totalAmount || Math.max(0, (subtotal + delivery) - discount);

    // 5. Payment & Fulfillment
    const paymentMethod = o.paymentMethod || (isCod ? 'COD' : 'Prepaid');
    const paymentStatus = o.paymentStatus || (isCod ? 'Partially Paid' : 'Paid');
    const rzpPaymentId = o.razorpayPaymentId || '';
    const rzpOrderId = o.razorpayOrderId || '';
    const fulfillmentStatus = o.status || 'Pending';

    // 6. Courier & Tracking
    const tracking = o.tracking || {};
    const courierPartner = tracking.courierName || tracking.carrier || '';
    const trackingNumber = tracking.trackingNumber || '';
    const codCollection = o.courierCollectionAmount !== undefined ? o.courierCollectionAmount : (o.balanceDue !== undefined ? o.balanceDue : (isCod ? Math.max(0, totalAmount - 100) : 0));

    // Construct Row
    const row = [
      escapeCsv(o.id || ''),
      escapeCsv(orderDateIST),
      escapeCsv(orderTimeIST),
      escapeCsv(custName),
      escapeCsv(custPhone),
      escapeCsv(custEmail),
      escapeCsv(custAddress),
      escapeCsv(custCity),
      escapeCsv(custState),
      escapeCsv(custPincode),
      escapeCsv(productsDetailStr),
      escapeCsv(totalQty),
      escapeCsv(subtotal),
      escapeCsv(discount),
      escapeCsv(coupon),
      escapeCsv(delivery),
      escapeCsv(totalAmount),
      escapeCsv(paymentMethod),
      escapeCsv(paymentStatus),
      escapeCsv(rzpPaymentId),
      escapeCsv(rzpOrderId),
      escapeCsv(fulfillmentStatus),
      escapeCsv(courierPartner),
      escapeCsv(trackingNumber),
      escapeCsv(codCollection)
    ];

    csvContent += row.join(',') + '\n';
  });

  // Trigger Instant File Download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', `kidsandcloud_store_${fileLabel}_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);

  if (typeof showAdminToast === 'function') {
    showAdminToast(`📥 Exported ${ordersToExport.length} orders successfully!`);
  }
}
window.exportOrdersCSV = exportOrdersCSV;

// ==========================================================================
// RECOVER / SYNC MISSED RAZORPAY ORDERS
// ==========================================================================
function openRecoverOrderModal() {
  let modal = document.getElementById('recoverOrderModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'recoverOrderModal';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:15px;';
    modal.innerHTML = `
      <div style="background:#fff;border-radius:14px;max-width:540px;width:100%;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.25);position:relative;max-height:90vh;overflow-y:auto;font-family:inherit;">
        <button onclick="closeRecoverOrderModal()" style="position:absolute;top:16px;right:16px;background:none;border:none;font-size:22px;cursor:pointer;color:#666;">&times;</button>
        <h3 style="margin:0 0 8px;font-size:18px;color:#1e293b;display:flex;align-items:center;gap:8px;">
          <span>🔄</span> Recover Missed Razorpay Order
        </h3>
        <p style="font-size:13px;color:#64748b;margin:0 0 16px;">
          Manually restore orders where payment was debited via Razorpay. This will save the order to your database, update your dashboard, and send confirmation emails.
        </p>
        <form id="recoverOrderForm" onsubmit="submitRecoverOrder(event)">
          <div style="margin-bottom:12px;">
            <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">Razorpay Payment ID * (from Razorpay Dashboard)</label>
            <input type="text" id="recRzpPaymentId" required placeholder="e.g. pay_Pxxxxxxxxx" class="admin-input" style="width:100%;font-family:monospace;">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div>
              <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">Customer Name *</label>
              <input type="text" id="recCustName" required placeholder="Full Name" class="admin-input" style="width:100%;">
            </div>
            <div>
              <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">Customer Phone *</label>
              <input type="tel" id="recCustPhone" required placeholder="10-digit Mobile" class="admin-input" style="width:100%;">
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div>
              <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">Customer Email</label>
              <input type="email" id="recCustEmail" placeholder="customer@example.com" class="admin-input" style="width:100%;">
            </div>
            <div>
              <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">Total Amount Paid (₹) *</label>
              <input type="number" step="0.01" min="1" id="recTotalAmount" required placeholder="e.g. 350" class="admin-input" style="width:100%;">
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">Delivery Address *</label>
            <input type="text" id="recCustAddress" required placeholder="Door no, Street, Area" class="admin-input" style="width:100%;">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div>
              <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">City / Town *</label>
              <input type="text" id="recCustCity" required placeholder="City" class="admin-input" style="width:100%;">
            </div>
            <div>
              <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">State *</label>
              <input type="text" id="recCustState" required value="Tamil Nadu" class="admin-input" style="width:100%;">
            </div>
          </div>
          <div style="margin-bottom:16px;">
            <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">Order Items / Product Notes</label>
            <input type="text" id="recItemsDesc" placeholder="e.g. Organic Cotton Newborn Romper (0-3M) x 1" class="admin-input" style="width:100%;">
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" onclick="closeRecoverOrderModal()" class="btn-admin btn-admin-outline">Cancel</button>
            <button type="submit" id="recSubmitBtn" class="btn-admin btn-admin-primary" style="background:#0d5c3a;border-color:#0d5c3a;">💾 Save Order & Send Confirmation</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
  }
  modal.style.display = 'flex';
}

function closeRecoverOrderModal() {
  const modal = document.getElementById('recoverOrderModal');
  if (modal) modal.style.display = 'none';
}

async function submitRecoverOrder(e) {
  e.preventDefault();
  const btn = document.getElementById('recSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving Order... ⏳'; }

  try {
    const paymentId = document.getElementById('recRzpPaymentId').value.trim();
    const name = document.getElementById('recCustName').value.trim();
    const phone = document.getElementById('recCustPhone').value.trim();
    const email = document.getElementById('recCustEmail').value.trim();
    const amount = Number(document.getElementById('recTotalAmount').value);
    const address = document.getElementById('recCustAddress').value.trim();
    const city = document.getElementById('recCustCity').value.trim();
    const state = document.getElementById('recCustState').value.trim();
    const itemsDesc = document.getElementById('recItemsDesc').value.trim() || 'Custom Order Item';

    const now = new Date();
    const istTime = now.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    }) + ' IST';

    const orderData = {
      id: 'IK-' + now.getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000),
      date: now.toISOString().split('T')[0],
      createdAt: now.toISOString(),
      orderTimeIST: istTime,
      customer: {
        name,
        phone,
        email,
        address,
        city,
        state,
        pincode: ''
      },
      items: [
        {
          name: itemsDesc,
          weight: 'Standard',
          qty: 1,
          price: amount
        }
      ],
      subtotal: amount,
      discount: 0,
      deliveryFee: 0,
      shippingState: state,
      shippingZone: state,
      totalAmount: amount,
      paymentMethod: 'Prepaid',
      paymentStatus: 'Paid',
      amountPaid: amount,
      balanceDue: 0,
      courierCollectionAmount: 0,
      razorpayOrderId: 'order_manual_recovery',
      razorpayPaymentId: paymentId,
      razorpaySignature: 'manual_recovery_sig',
      status: 'Pending',
      paymentHistory: [
        {
          id: 'pay_rec_' + Date.now(),
          type: 'ONLINE_PREPAID',
          amount: amount,
          date: istTime,
          transactionId: paymentId,
          status: 'SUCCESS',
          collectedBy: 'Customer Online (Recovered)',
          notes: 'Recovered Razorpay Payment: ' + paymentId
        }
      ]
    };

    const saved = await Api.createOrder(orderData);
    alert('✅ Order successfully saved to database! Order ID: ' + (saved.id || orderData.id));
    closeRecoverOrderModal();
    await loadAdminData();
  } catch (err) {
    alert('Failed to save order: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Order & Send Confirmation'; }
  }
}

// ==========================================================================
// 8. COUPONS MANAGEMENT (CREATE, EDIT, ACTIVATE, DEACTIVATE, DELETE)
// ==========================================================================
function renderCouponsTable() {
  const tbody = document.getElementById('couponsTableBody');
  if (!tbody) return;

  const coupons = AdminState.coupons || [];

  if (coupons.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--admin-muted); padding: 30px;">No promotional coupons configured yet. Click "+ New Coupon" to create your first discount offer.</td></tr>`;
    return;
  }

  tbody.innerHTML = coupons.map(c => {
    const isActive = c.status !== 'Inactive';
    const statusBg = isActive ? 'var(--admin-green-light)' : 'var(--admin-red-light)';
    const statusColor = isActive ? 'var(--admin-green)' : 'var(--admin-red)';

    let discountBadge = '';
    if (c.discountType === 'percentage') {
      discountBadge = `<span style="font-weight: 700; color: #15803d; background: #dcfce7; padding: 2px 8px; border-radius: 4px;">${c.discountValue}% OFF</span>`;
    } else if (c.discountType === 'flat') {
      discountBadge = `<span style="font-weight: 700; color: #2563eb; background: #dbeafe; padding: 2px 8px; border-radius: 4px;">Flat ₹${c.discountValue} OFF</span>`;
    } else {
      discountBadge = `<span style="font-weight: 700; color: #b45309; background: #fef3c7; padding: 2px 8px; border-radius: 4px;">Free Shipping</span>`;
    }

    return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 16px;">🏷️</span>
            <div>
              <strong style="font-family: monospace; font-size: 14px; letter-spacing: 0.5px; color: #0f172a; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; border: 1px solid #cbd5e1;">${c.code}</strong>
            </div>
          </div>
        </td>
        <td>${discountBadge}</td>
        <td>
          <strong style="color: var(--text-main);">₹${c.minSpend || 0}</strong>
        </td>
        <td>
          ${(c.paymentMethodEligibility === 'PREPAID')
        ? '<span style="display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 6px; font-size: 11.5px; font-weight: 700; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd;">💳 Prepaid Only</span>'
        : (c.paymentMethodEligibility === 'COD')
          ? '<span style="display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 6px; font-size: 11.5px; font-weight: 700; background: #fef3c7; color: #b45309; border: 1px solid #fde68a;">💵 COD Only</span>'
          : '<span style="display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 6px; font-size: 11.5px; font-weight: 700; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;">🌐 Both (Prepaid &amp; COD)</span>'
      }
        </td>
        <td style="max-width: 280px; font-size: 13px; color: var(--admin-muted);">
          ${c.desc || 'No description provided'}
        </td>
        <td>
          <span style="display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; background: ${statusBg}; color: ${statusColor};">
            ${c.status || 'Active'}
          </span>
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 4px 10px; font-size: 12px; margin-right: 6px;" onclick="toggleCouponStatus('${c.id}')" title="${isActive ? 'Deactivate Coupon' : 'Activate Coupon'}">
            ${isActive ? '⏸️ Deactivate' : '▶️ Activate'}
          </button>
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 4px 10px; font-size: 12px; margin-right: 6px;" onclick="editCoupon('${c.id}')">
            ✏️ Edit
          </button>
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 4px 10px; font-size: 12px; color: var(--admin-red);" onclick="deleteCoupon('${c.id}')">
            🗑️ Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function startNewCouponMode() {
  document.getElementById('editingCouponId').value = '';
  document.getElementById('couponFormTitle').textContent = '➕ Create New Promotional Coupon';
  document.getElementById('saveCouponSubmitBtn').textContent = '💾 Save Coupon Code';
  document.getElementById('cancelCouponEditBtn').style.display = 'none';

  document.getElementById('adminCouponForm').reset();
  document.getElementById('couponDiscountType').value = 'percentage';
  onCouponTypeChange('percentage');
  document.getElementById('couponStatus').value = 'Active';
  document.getElementById('couponMinSpend').value = '299';
  const eligEl = document.getElementById('couponPaymentEligibility');
  if (eligEl) eligEl.value = 'BOTH';
  document.getElementById('couponDiscountValue').value = '10';

  const panel = document.getElementById('couponFormPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth' });
  const input = document.getElementById('couponCode');
  if (input) input.focus();
}

function onCouponTypeChange(type) {
  const valueGroup = document.getElementById('couponValueGroup');
  const valueLabel = document.getElementById('couponValueLabel');
  const valueInput = document.getElementById('couponDiscountValue');

  if (type === 'free_shipping') {
    if (valueGroup) valueGroup.style.display = 'none';
    if (valueInput) valueInput.removeAttribute('required');
  } else if (type === 'flat') {
    if (valueGroup) valueGroup.style.display = 'block';
    if (valueLabel) valueLabel.textContent = 'Discount Amount (₹ Flat) *';
    if (valueInput) {
      valueInput.placeholder = 'e.g. 50';
      valueInput.max = '10000';
      valueInput.setAttribute('required', 'required');
    }
  } else {
    if (valueGroup) valueGroup.style.display = 'block';
    if (valueLabel) valueLabel.textContent = 'Discount Value (Percentage %) *';
    if (valueInput) {
      valueInput.placeholder = 'e.g. 15';
      valueInput.max = '100';
      valueInput.setAttribute('required', 'required');
    }
  }
}

function editCoupon(couponId) {
  const coupon = (AdminState.coupons || []).find(c => c.id === couponId);
  if (!coupon) return;

  switchAdminTab('coupons');

  document.getElementById('editingCouponId').value = coupon.id;
  document.getElementById('couponFormTitle').innerHTML = `✏️ Edit Coupon: <span style="color: var(--admin-blue); font-family: monospace;">${coupon.code}</span>`;
  document.getElementById('saveCouponSubmitBtn').textContent = '💾 Update Coupon Code';
  document.getElementById('cancelCouponEditBtn').style.display = 'inline-flex';

  document.getElementById('couponCode').value = coupon.code || '';
  const type = coupon.discountType || (coupon.freeShipping ? 'free_shipping' : 'percentage');
  document.getElementById('couponDiscountType').value = type;
  onCouponTypeChange(type);

  document.getElementById('couponDiscountValue').value = coupon.discountValue !== undefined ? coupon.discountValue : (coupon.discountPercent || 10);
  document.getElementById('couponMinSpend').value = coupon.minSpend || 0;
  const editEligEl = document.getElementById('couponPaymentEligibility');
  if (editEligEl) editEligEl.value = coupon.paymentMethodEligibility || coupon.paymentEligibility || 'BOTH';
  document.getElementById('couponStatus').value = coupon.status || 'Active';
  document.getElementById('couponDesc').value = coupon.desc || '';

  const panel = document.getElementById('couponFormPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth' });
  const input = document.getElementById('couponCode');
  if (input) input.focus();
}

function cancelCouponEditMode() {
  document.getElementById('editingCouponId').value = '';
  document.getElementById('couponFormTitle').textContent = '➕ Create New Promotional Coupon';
  document.getElementById('saveCouponSubmitBtn').textContent = '💾 Save Coupon Code';
  document.getElementById('cancelCouponEditBtn').style.display = 'none';

  document.getElementById('adminCouponForm').reset();
  onCouponTypeChange('percentage');
}

async function handleCouponFormSubmit(event) {
  event.preventDefault();

  const editingId = document.getElementById('editingCouponId').value;
  const code = document.getElementById('couponCode').value.trim().toUpperCase();
  const discountType = document.getElementById('couponDiscountType').value;
  const discountValue = discountType === 'free_shipping' ? 0 : parseFloat(document.getElementById('couponDiscountValue').value || 0);
  const minSpend = parseFloat(document.getElementById('couponMinSpend').value || 0);
  const paymentMethodEligibility = document.getElementById('couponPaymentEligibility')?.value || 'BOTH';
  const status = document.getElementById('couponStatus').value;
  const desc = document.getElementById('couponDesc').value.trim();

  if (!code) {
    alert('Please provide a coupon code!');
    return;
  }

  // Duplicate check when creating
  if (!editingId) {
    const exists = (AdminState.coupons || []).some(c => c.code && c.code.toUpperCase() === code);
    if (exists) {
      alert(`Coupon code "${code}" already exists! Please use a unique code or edit the existing one.`);
      return;
    }
  }

  const couponData = {
    id: editingId || ('coup-' + Date.now()),
    code,
    discountType,
    discountValue,
    minSpend,
    paymentMethodEligibility,
    status,
    desc
  };

  await Api.saveCoupon(couponData);

  if (editingId) {
    const idx = AdminState.coupons.findIndex(c => c.id === editingId);
    if (idx >= 0) AdminState.coupons[idx] = couponData;
    alert(`Coupon "${code}" updated successfully!`);
  } else {
    AdminState.coupons.unshift(couponData);
    alert(`Coupon "${code}" created successfully!`);
  }

  renderCouponsTable();
  cancelCouponEditMode();
}

async function toggleCouponStatus(couponId) {
  const coupon = (AdminState.coupons || []).find(c => c.id === couponId);
  if (!coupon) return;

  const newStatus = coupon.status === 'Active' ? 'Inactive' : 'Active';
  coupon.status = newStatus;
  await Api.saveCoupon(coupon);
  renderCouponsTable();
  alert(`Coupon "${coupon.code}" status changed to: ${newStatus}`);
}

function deleteCoupon(couponId) {
  const coupon = (AdminState.coupons || []).find(c => c.id === couponId);
  const name = coupon ? coupon.code : 'this coupon';

  showDeleteModal({
    title: '🗑️ Delete Coupon Code',
    message: `Are you sure you want to permanently delete promotional coupon <strong>"${name}"</strong>? Customers will no longer be able to use it.`,
    onConfirm: async () => {
      await Api.deleteCoupon(couponId);
      AdminState.coupons = AdminState.coupons.filter(c => c.id !== couponId);
      renderCouponsTable();
    }
  });
}

// ============================================================
//  ADMIN — CUSTOMER REVIEWS MANAGEMENT
// ============================================================

let AdminReviewsAll = [];

async function loadAdminReviews() {
  AdminReviewsAll = await Api.getAllReviews();

  // Populate product filter dropdown
  const productSel = document.getElementById('adminReviewProductFilter');
  if (productSel) {
    const products = await Api.getProducts();
    productSel.innerHTML = '<option value="all">All Products</option>' +
      products.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
  }

  renderAdminReviews();
}

function renderAdminReviews() {
  const tbody = document.getElementById('adminReviewsTableBody');
  const statsEl = document.getElementById('adminReviewStats');
  if (!tbody) return;

  const productFilter = document.getElementById('adminReviewProductFilter')?.value || 'all';
  const starFilter = document.getElementById('adminReviewStarFilter')?.value || 'all';
  const searchQ = (document.getElementById('adminReviewSearch')?.value || '').trim().toLowerCase();

  let reviews = [...AdminReviewsAll];

  if (productFilter !== 'all') reviews = reviews.filter(r => r.productId === productFilter);
  if (starFilter !== 'all') reviews = reviews.filter(r => String(r.rating) === starFilter);
  if (searchQ) reviews = reviews.filter(r =>
    (r.userName || '').toLowerCase().includes(searchQ) ||
    (r.userEmail || '').toLowerCase().includes(searchQ) ||
    (r.title || r.headline || '').toLowerCase().includes(searchQ) ||
    (r.body || r.comment || '').toLowerCase().includes(searchQ)
  );

  // Stats
  if (statsEl) {
    const total = AdminReviewsAll.length;
    const avgRating = total ? (AdminReviewsAll.reduce((s, r) => s + Number(r.rating || 5), 0) / total).toFixed(1) : '0';
    const hidden = AdminReviewsAll.filter(r => r.hidden).length;
    statsEl.innerHTML = `
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:10px 18px;min-width:130px;">
        <div style="font-size:11px;color:#15803d;font-weight:700;text-transform:uppercase;">Total Reviews</div>
        <div style="font-size:24px;font-weight:800;color:#15803d;">${total}</div>
      </div>
      <div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:10px 18px;min-width:130px;">
        <div style="font-size:11px;color:#d97706;font-weight:700;text-transform:uppercase;">Avg. Rating</div>
        <div style="font-size:24px;font-weight:800;color:#d97706;">&#11088; ${avgRating}</div>
      </div>
      <div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;padding:10px 18px;min-width:130px;">
        <div style="font-size:11px;color:#e11d48;font-weight:700;text-transform:uppercase;">Hidden</div>
        <div style="font-size:24px;font-weight:800;color:#e11d48;">${hidden}</div>
      </div>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 18px;min-width:130px;">
        <div style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase;">Showing</div>
        <div style="font-size:24px;font-weight:800;color:#334155;">${reviews.length}</div>
      </div>
    `;
  }

  if (!reviews.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:36px;color:#94a3b8;">No reviews found matching your filters.</td></tr>`;
    return;
  }

  tbody.innerHTML = reviews.map((r, idx) => {
    const stars = '★'.repeat(Number(r.rating || 5)) + '☆'.repeat(5 - Number(r.rating || 5));
    const starColor = Number(r.rating) >= 4 ? '#f59e0b' : Number(r.rating) >= 3 ? '#f97316' : '#ef4444';
    const date = r.date ? new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
    const statusBadge = r.hidden
      ? `<span style="background:#fee2e2;color:#b91c1c;font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px;">Hidden</span>`
      : `<span style="background:#dcfce7;color:#15803d;font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px;">Visible</span>`;
    const fullBody = r.body || r.comment || '';
    const bodyPreview = fullBody.length > 80 ? fullBody.substring(0, 78) + '…' : (fullBody || '—');
    const prodId = r.productId || '—';

    return `<tr style="${r.hidden ? 'opacity:0.55;' : ''}">
      <td style="font-weight:600;color:#64748b;">${idx + 1}</td>
      <td>
        <div style="font-weight:700;font-size:13px;">${r.userName || 'Anonymous'}</div>
        <div style="font-size:11px;color:#94a3b8;">${r.userEmail || ''}</div>
      </td>
      <td style="font-size:12px;color:#475569;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${prodId}">${prodId}</td>
      <td style="color:${starColor};font-size:15px;letter-spacing:1px;">${stars}</td>
      <td>
        <div style="font-weight:700;font-size:13px;margin-bottom:3px;">${r.title || r.headline || '—'}</div>
        <div style="font-size:12px;color:#64748b;">${bodyPreview}</div>
      </td>
      <td style="font-size:12px;color:#64748b;">${date}</td>
      <td style="font-size:13px;font-weight:600;color:#475569;">&#128077; ${r.helpfulCount || 0}</td>
      <td>${statusBadge}</td>
      <td>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button onclick="openReviewEditModal('${r.id}')" title="Edit" style="background:#3b82f6;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-size:12px;cursor:pointer;">&#9998;</button>
          <button onclick="toggleReviewVisibility('${r.id}')" title="${r.hidden ? 'Show' : 'Hide'}" style="background:${r.hidden ? '#15803d' : '#f59e0b'};color:#fff;border:none;padding:5px 10px;border-radius:6px;font-size:12px;cursor:pointer;">${r.hidden ? '&#128065;' : '&#128683;'}</button>
          <button onclick="deleteAdminReview('${r.id}')" title="Delete" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-size:12px;cursor:pointer;">&#128465;</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function openReviewEditModal(reviewId) {
  const r = AdminReviewsAll.find(x => x.id === reviewId);
  if (!r) return;
  document.getElementById('editReviewId').value = r.id;
  document.getElementById('editReviewName').value = r.userName || '';
  document.getElementById('editReviewRating').value = String(r.rating || 5);
  document.getElementById('editReviewTitle').value = r.title || r.headline || '';
  document.getElementById('editReviewBody').value = r.body || r.comment || '';
  const modal = document.getElementById('adminReviewEditModal');
  if (modal) modal.style.display = 'flex';
}

function closeReviewEditModal() {
  const modal = document.getElementById('adminReviewEditModal');
  if (modal) modal.style.display = 'none';
}

async function saveReviewEdit() {
  const id = document.getElementById('editReviewId').value;
  const idx = AdminReviewsAll.findIndex(r => r.id === id);
  if (idx < 0) return;
  const newTitle = document.getElementById('editReviewTitle').value.trim();
  const newBody = document.getElementById('editReviewBody').value.trim();
  AdminReviewsAll[idx].userName = document.getElementById('editReviewName').value.trim();
  AdminReviewsAll[idx].rating = Number(document.getElementById('editReviewRating').value);
  AdminReviewsAll[idx].title = newTitle;
  AdminReviewsAll[idx].headline = newTitle;
  AdminReviewsAll[idx].body = newBody;
  AdminReviewsAll[idx].comment = newBody;
  await Api.saveProductReview(AdminReviewsAll[idx]);
  closeReviewEditModal();
  renderAdminReviews();
  showAdminToast('Review updated successfully! ✅', 'success');
}

async function toggleReviewVisibility(reviewId) {
  const updated = await Api.toggleReviewVisibility(reviewId);
  const idx = AdminReviewsAll.findIndex(r => r.id === reviewId);
  if (idx >= 0 && updated) {
    AdminReviewsAll[idx].hidden = updated.hidden;
  }
  renderAdminReviews();
  const isHidden = idx >= 0 && AdminReviewsAll[idx].hidden;
  const state = isHidden ? 'hidden from customers' : 'now visible to customers';
  showAdminToast(`Review is ${state} 👁️`, 'success');
}

function deleteAdminReview(reviewId) {
  const r = AdminReviewsAll.find(x => x.id === reviewId);
  const name = r ? (r.userName || 'this reviewer') : 'this reviewer';
  showDeleteModal({
    title: '🗑️ Delete Customer Review',
    message: `Are you sure you want to permanently delete the review by <strong>"${name}"</strong>? This cannot be undone.`,
    onConfirm: async () => {
      await Api.deleteReview(reviewId);
      AdminReviewsAll = AdminReviewsAll.filter(x => x.id !== reviewId);
      renderAdminReviews();
      showAdminToast('Review deleted permanently 🗑️', 'success');
    }
  });
}

function showAdminToast(message, type = 'success') {
  const existing = document.getElementById('adminToastNotif');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.id = 'adminToastNotif';
  toast.style.cssText = `position:fixed;bottom:24px;right:24px;z-index:999999;background:${type === 'success' ? '#15803d' : '#ef4444'};color:#fff;padding:12px 22px;border-radius:10px;font-size:14px;font-weight:600;box-shadow:0 6px 24px rgba(0,0,0,0.18);`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.4s'; setTimeout(() => toast.remove(), 400); }, 3000);
}

// Close edit modal when clicking backdrop
document.addEventListener('click', (e) => {
  const modal = document.getElementById('adminReviewEditModal');
  if (modal && e.target === modal) closeReviewEditModal();
});

// ==========================================================================
// STORE ANNOUNCEMENT BAR MANAGER
// ==========================================================================
async function loadAdminAnnouncement() {
  const config = await Api.fetchAnnouncementConfig();

  const textEl = document.getElementById('adminAnnouncementText');
  const enabledEl = document.getElementById('adminAnnouncementEnabled');
  const scrollEl = document.getElementById('adminAnnouncementScroll');

  if (textEl) textEl.value = config.text || '';
  if (enabledEl) enabledEl.checked = config.enabled !== false;
  if (scrollEl) scrollEl.checked = config.scroll === true;

  const legacyThemeMap = {
    'gradient-green': 'theme-blush',
    'gradient-amber': 'theme-pastel',
    'gradient-maroon': 'theme-lavender',
    'gradient-dark': 'theme-navy'
  };
  const rawTheme = config.bgColor || 'theme-blush';
  const theme = legacyThemeMap[rawTheme] || rawTheme;
  const radio = document.querySelector(`input[name="announcementTheme"][value="${theme}"]`) ||
    document.querySelector('input[name="announcementTheme"][value="theme-blush"]');
  if (radio) radio.checked = true;

  updateAnnouncementLivePreview();
}

function updateAnnouncementLivePreview() {
  const text = (document.getElementById('adminAnnouncementText')?.value || '').trim();
  const enabled = document.getElementById('adminAnnouncementEnabled')?.checked;
  const scroll = document.getElementById('adminAnnouncementScroll')?.checked;
  const theme = document.querySelector('input[name="announcementTheme"]:checked')?.value || 'theme-blush';

  // Status Labels
  const statusLabel = document.getElementById('adminAnnouncementStatusLabel');
  if (statusLabel) {
    if (enabled) {
      statusLabel.textContent = '✓ Active (Visible on all pages)';
      statusLabel.style.color = '#15803d';
    } else {
      statusLabel.textContent = '✕ Disabled (Hidden on all pages)';
      statusLabel.style.color = '#ef4444';
    }
  }

  const scrollLabel = document.getElementById('adminAnnouncementScrollLabel');
  if (scrollLabel) {
    if (scroll) {
      scrollLabel.textContent = '⚡ Scrolling Ticker (Smooth animation)';
      scrollLabel.style.color = '#2563eb';
    } else {
      scrollLabel.textContent = 'Static (Centered text)';
      scrollLabel.style.color = '#64748b';
    }
  }

  // Update theme radio borders
  const activeBorderMap = {
    'theme-blush': { border: '#e11d48', bg: '#fff1f2' },
    'theme-pastel': { border: '#db2777', bg: '#fdf2f8' },
    'theme-lavender': { border: '#7c3aed', bg: '#f5f3ff' },
    'theme-navy': { border: '#0f172a', bg: '#f8fafc' }
  };
  ['theme-blush', 'theme-pastel', 'theme-lavender', 'theme-navy'].forEach(t => {
    const label = document.getElementById(`themeLabel_${t}`);
    if (label) {
      if (t === theme) {
        const st = activeBorderMap[t] || activeBorderMap['theme-blush'];
        label.style.borderColor = st.border;
        label.style.borderWidth = '2px';
        label.style.background = st.bg;
      } else {
        label.style.borderColor = '#e2e8f0';
        label.style.borderWidth = '1px';
        label.style.background = '#ffffff';
      }
    }
  });

  // Live preview element
  const liveBar = document.getElementById('adminAnnouncementLiveBar');
  if (!liveBar) return;

  liveBar.setAttribute('data-bg-theme', theme || 'theme-blush');

  if (!enabled) {
    liveBar.style.opacity = '0.35';
    liveBar.title = 'Banner is currently disabled and hidden on customer pages';
  } else {
    liveBar.style.opacity = '1';
    liveBar.removeAttribute('title');
  }

  const displayText = text || '🎉 Welcome to KidsandCloud! Pure Organic Cotton Baby & Mother Clothing.';

  if (scroll) {
    liveBar.classList.add('announcement-scrolling');
    const itemHtml = `<span class="announcement-marquee-item">${displayText}</span><span class="announcement-marquee-divider">✦</span>`;
    liveBar.innerHTML = `<div class="announcement-marquee-track">${itemHtml.repeat(6)}</div>`;
  } else {
    liveBar.classList.remove('announcement-scrolling');
    liveBar.innerHTML = `<span>${displayText}</span>`;
  }
}

function applyAnnouncementPreset(presetId) {
  const textEl = document.getElementById('adminAnnouncementText');
  const scrollEl = document.getElementById('adminAnnouncementScroll');
  if (!textEl) return;

  if (presetId === 1) {
    textEl.value = '🎉 Welcome Offer: Use code KIDSANDCLOUD10 for 10% OFF! Free shipping across India on orders above ₹599!';
    if (scrollEl) scrollEl.checked = false;
  } else if (presetId === 2) {
    textEl.value = '🚚 Free Express Shipping across India on all orders above ₹799! 100% Pure Organic Cotton.';
    if (scrollEl) scrollEl.checked = true;
  } else if (presetId === 3) {
    textEl.value = '🌸 Weekend Special: Buy 2 Baby Outfits & Get Free Shipping! Use code KIDSANDCLOUD10';
    if (scrollEl) scrollEl.checked = false;
  }

  updateAnnouncementLivePreview();
  showAdminToast('Template applied! Click "Save Changes" to publish. ✨', 'success');
}

async function saveAdminAnnouncement() {
  const text = (document.getElementById('adminAnnouncementText')?.value || '').trim();
  const enabled = document.getElementById('adminAnnouncementEnabled')?.checked;
  const scroll = document.getElementById('adminAnnouncementScroll')?.checked;
  const bgColor = document.querySelector('input[name="announcementTheme"]:checked')?.value || 'theme-blush';

  if (!text && enabled) {
    showAdminToast('Please enter an announcement message before publishing.', 'error');
    return;
  }

  const newConfig = {
    enabled: enabled,
    text: text || '🎉 Welcome to KidsandCloud! Pure Organic Cotton Baby & Mother Clothing.',
    scroll: scroll,
    bgColor: bgColor
  };

  await Api.saveAnnouncementConfig(newConfig);
  updateAnnouncementLivePreview();
  showAdminToast('Announcement Bar updated & published live across all pages! 📢', 'success');
}

// ==========================================================================
// WEBSITE CONTROL & MAINTENANCE MODE MANAGER
// ==========================================================================
async function loadAdminSiteControl() {
  const config = await Api.fetchSiteControlConfig();

  const toggleEl = document.getElementById('adminMaintenanceToggle');
  const adminOnlyToggle = document.getElementById('adminOnlyAccessToggle');
  const titleEl = document.getElementById('adminMaintenanceTitle');
  const msgEl = document.getElementById('adminMaintenanceMessage');
  const downtimeEl = document.getElementById('adminMaintenanceDowntime');
  const whatsappEl = document.getElementById('adminMaintenanceWhatsApp');
  const phoneEl = document.getElementById('adminMaintenancePhone');

  if (toggleEl) toggleEl.checked = config.maintenanceMode === true;
  if (adminOnlyToggle) adminOnlyToggle.checked = config.adminOnlyAccess !== false;
  if (titleEl) titleEl.value = config.maintenanceTitle || "We're Currently Improving Our Website";
  if (msgEl) msgEl.value = config.maintenanceMessage || "KidsandCloud is currently undergoing scheduled updates and maintenance. We will be back online shortly! For urgent orders or inquiries, please contact us directly.";
  if (downtimeEl) downtimeEl.value = config.estimatedDowntime || "Back in a short while";
  if (whatsappEl) whatsappEl.value = config.contactWhatsApp || "916381901047";
  if (phoneEl) phoneEl.value = config.contactPhone || "+91 6381901047";

  updateAdminSiteControlUI(config);
  updateAdminOnlyAccessUI(config.adminOnlyAccess !== false);
}

function updateAdminOnlyAccessUI(enabled) {
  const statusEl = document.getElementById('adminOnlyStatusText');
  if (statusEl) {
    if (enabled) {
      statusEl.textContent = '✓ Enabled (Admin Can View)';
      statusEl.style.color = '#15803d';
      statusEl.style.background = '#ecfdf5';
      statusEl.style.borderColor = '#bbf7d0';
    } else {
      statusEl.textContent = '✕ Disabled (Strict Lockdown)';
      statusEl.style.color = '#dc2626';
      statusEl.style.background = '#fef2f2';
      statusEl.style.borderColor = '#fecaca';
    }
  }
}

async function handleAdminOnlyAccessToggle() {
  const toggle = document.getElementById('adminOnlyAccessToggle');
  const enabled = toggle ? toggle.checked : true;
  updateAdminOnlyAccessUI(enabled);

  await saveAdminSiteControl(true);

  if (enabled) {
    showAdminToast('Admin-Only Website View is ENABLED. You can browse the live site while customers see maintenance! 👁️', 'success');
  } else {
    showAdminToast('Admin-Only View is DISABLED. Strict lockdown enabled for all users.', 'info');
  }
}

function openWebsiteAsAdmin() {
  try {
    localStorage.setItem('ik_admin_bypass', 'true');
    sessionStorage.setItem('ik_admin_bypass', 'true');
    sessionStorage.removeItem('ik_preview_as_customer');
  } catch (e) { }

  window.open('/?admin_view=1', '_blank');
  showAdminToast('Opening website in Admin View mode! 🌐', 'success');
}

function copyAdminBypassLink() {
  const origin = window.location.origin || (window.location.protocol + '//' + window.location.host);
  const bypassUrl = `${origin}/?admin_view=1`;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(bypassUrl).then(() => {
      showCopyLinkSuccess();
    }).catch(() => {
      fallbackCopyText(bypassUrl);
    });
  } else {
    fallbackCopyText(bypassUrl);
  }
}

function showCopyLinkSuccess() {
  const msg = document.getElementById('copyLinkSuccessMsg');
  if (msg) {
    msg.style.display = 'inline';
    setTimeout(() => { msg.style.display = 'none'; }, 3000);
  }
  showAdminToast('Admin access link copied to clipboard! 📋', 'success');
}

function fallbackCopyText(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showCopyLinkSuccess();
  } catch (e) {
    showAdminToast('Could not copy link. URL is: ' + text, 'info');
  }
  document.body.removeChild(ta);
}

function updateAdminSiteControlUI(config) {
  const isMaintenance = config ? config.maintenanceMode === true : (document.getElementById('adminMaintenanceToggle')?.checked === true);

  // 1. Sidebar Badge
  const sidebarBadge = document.getElementById('sidebarMaintenanceBadge');
  if (sidebarBadge) {
    if (isMaintenance) {
      sidebarBadge.style.display = 'inline-block';
      sidebarBadge.textContent = 'ON';
      sidebarBadge.style.background = '#ef4444';
    } else {
      sidebarBadge.style.display = 'none';
    }
  }

  // 2. Topbar Status Pill
  const topbarPill = document.getElementById('topbarSiteStatusPill');
  const topbarDot = document.getElementById('topbarStatusDot');
  const topbarText = document.getElementById('topbarStatusText');
  if (topbarPill && topbarDot && topbarText) {
    if (isMaintenance) {
      topbarPill.style.background = '#fef2f2';
      topbarPill.style.borderColor = '#fecaca';
      topbarPill.style.color = '#b91c1c';
      topbarDot.style.background = '#ef4444';
      topbarDot.style.boxShadow = '0 0 0 2px rgba(239,68,68,0.3)';
      topbarText.textContent = 'Website: Under Maintenance (OFFLINE)';
    } else {
      topbarPill.style.background = '#f0fdf4';
      topbarPill.style.borderColor = '#bbf7d0';
      topbarPill.style.color = '#15803d';
      topbarDot.style.background = '#22c55e';
      topbarDot.style.boxShadow = '0 0 0 2px rgba(34,197,94,0.3)';
      topbarText.textContent = 'Website: Live';
    }
  }

  // 3. Tab Header Badge
  const headerBadge = document.getElementById('siteControlHeaderBadge');
  const headerDot = document.getElementById('siteControlHeaderDot');
  const headerText = document.getElementById('siteControlHeaderText');
  if (headerBadge && headerDot && headerText) {
    if (isMaintenance) {
      headerBadge.style.background = '#fef2f2';
      headerBadge.style.borderColor = '#fecaca';
      headerBadge.style.color = '#b91c1c';
      headerDot.style.background = '#ef4444';
      headerText.textContent = 'UNDER MAINTENANCE (CUSTOMERS BLOCKED)';
    } else {
      headerBadge.style.background = '#f0fdf4';
      headerBadge.style.borderColor = '#bbf7d0';
      headerBadge.style.color = '#15803d';
      headerDot.style.background = '#22c55e';
      headerText.textContent = 'LIVE STOREFRONT (NORMAL ACCESS)';
    }
  }

  // 4. Master Switch Card Styling & Status
  const switchCard = document.getElementById('masterSwitchCard');
  const switchTitle = document.getElementById('masterSwitchTitle');
  const switchSub = document.getElementById('masterSwitchSubtitle');
  const statusTag = document.getElementById('switchStatusTag');
  const alertBox = document.getElementById('masterSwitchAlert');
  const alertIcon = document.getElementById('masterSwitchAlertIcon');
  const alertText = document.getElementById('masterSwitchAlertText');

  if (switchCard && statusTag) {
    if (isMaintenance) {
      switchCard.style.borderColor = '#f87171';
      switchCard.style.background = '#fffaf0';
      if (switchTitle) switchTitle.textContent = 'Website Maintenance Mode: ON ⚠️';
      if (switchSub) switchSub.innerHTML = 'Currently: <strong style="color:#b91c1c;">ON (Maintenance Active)</strong> — Customers see the "Under Maintenance" message.';
      statusTag.textContent = 'MAINTENANCE (ON)';
      statusTag.style.background = '#fef2f2';
      statusTag.style.color = '#b91c1c';
      statusTag.style.borderColor = '#fecaca';

      if (alertBox) {
        alertBox.style.background = '#fff1f2';
        alertBox.style.borderColor = '#fecdd3';
        alertBox.style.color = '#9f1239';
      }
      if (alertIcon) alertIcon.textContent = '🚧';
      if (alertText) alertText.innerHTML = '<strong>Caution: Maintenance Mode is ACTIVE.</strong> All customer pages show the maintenance screen. Customers cannot browse products or place orders until you turn this switch OFF.';
    } else {
      switchCard.style.borderColor = '#bbf7d0';
      switchCard.style.background = '#ffffff';
      if (switchTitle) switchTitle.textContent = 'Website Maintenance Mode';
      if (switchSub) switchSub.innerHTML = 'Currently: <strong style="color:#15803d;">OFF (Website is Live)</strong> — Customers can browse and purchase normally.';
      statusTag.textContent = 'LIVE (OFF)';
      statusTag.style.background = '#ecfdf5';
      statusTag.style.color = '#047857';
      statusTag.style.borderColor = '#a7f3d0';

      if (alertBox) {
        alertBox.style.background = '#f8fafc';
        alertBox.style.borderColor = '#e2e8f0';
        alertBox.style.color = '#475569';
      }
      if (alertIcon) alertIcon.textContent = 'ℹ️';
      if (alertText) alertText.innerHTML = '<strong>Normal Store Mode:</strong> All customer storefront pages are active and visible. Turn this switch <strong>ON</strong> whenever you are working on the website or fixing a problem.';
    }
  }

  updateSiteControlLivePreview();
}

function updateSiteControlLivePreview() {
  const title = (document.getElementById('adminMaintenanceTitle')?.value || '').trim() || "We're Currently Improving Our Website";
  const msg = (document.getElementById('adminMaintenanceMessage')?.value || '').trim() || "KidsandCloud is currently undergoing scheduled updates and maintenance. We will be back online shortly! For urgent orders or inquiries, please contact us directly.";
  const downtime = (document.getElementById('adminMaintenanceDowntime')?.value || '').trim() || "Back in a short while";
  const phone = (document.getElementById('adminMaintenancePhone')?.value || '').trim() || "+91 6381901047";

  const previewTitle = document.getElementById('previewMaintenanceTitle');
  const previewMsg = document.getElementById('previewMaintenanceMessage');
  const previewDowntime = document.getElementById('previewMaintenanceDowntime');
  const previewPhone = document.getElementById('previewMaintenancePhone');

  if (previewTitle) previewTitle.textContent = title;
  if (previewMsg) previewMsg.textContent = msg;
  if (previewDowntime) previewDowntime.textContent = downtime;
  if (previewPhone) previewPhone.textContent = `📞 Call ${phone}`;
}

function setDowntimePreset(text) {
  const el = document.getElementById('adminMaintenanceDowntime');
  if (el) {
    el.value = text;
    updateSiteControlLivePreview();
  }
}

async function handleMaintenanceToggleChange() {
  const toggleEl = document.getElementById('adminMaintenanceToggle');
  const isNowActive = toggleEl ? toggleEl.checked : false;

  updateAdminSiteControlUI({ maintenanceMode: isNowActive });

  // Save instantly
  await saveAdminSiteControl(true);

  if (isNowActive) {
    showAdminToast('⚠️ Maintenance Mode is ON! Customers now see the Under Maintenance screen.', 'warning');
  } else {
    showAdminToast('🟢 Website is LIVE! Customer store is now fully visible and active.', 'success');
  }
}

async function saveAdminSiteControl(fromToggle = false) {
  const toggleEl = document.getElementById('adminMaintenanceToggle');
  const titleEl = document.getElementById('adminMaintenanceTitle');
  const msgEl = document.getElementById('adminMaintenanceMessage');
  const downtimeEl = document.getElementById('adminMaintenanceDowntime');
  const whatsappEl = document.getElementById('adminMaintenanceWhatsApp');
  const phoneEl = document.getElementById('adminMaintenancePhone');

  const currentCod = (document.getElementById('adminCodStatusSelect')?.value || localStorage.getItem('ik_cod_enabled')) !== 'false';
  const payload = {
    id: 'current',
    maintenanceMode: toggleEl ? toggleEl.checked : false,
    adminOnlyAccess: (document.getElementById('adminOnlyAccessToggle')?.checked !== false),
    adminSecretKey: 'ik_admin_access',
    maintenanceTitle: (titleEl?.value || '').trim() || "We're Currently Improving Our Website",
    maintenanceMessage: (msgEl?.value || '').trim() || "KidsandCloud is currently undergoing scheduled updates and maintenance. We will be back online shortly! For urgent orders or inquiries, please contact us directly.",
    estimatedDowntime: (downtimeEl?.value || '').trim() || "Back in a short while",
    contactWhatsApp: (whatsappEl?.value || '').trim() || "916381901047",
    contactPhone: (phoneEl?.value || '').trim() || "+91 6381901047",
    contactEmail: "care@kidsandcloud.shop",
    codEnabled: currentCod,
    updatedAt: new Date().toISOString(),
    updatedBy: "Admin"
  };

  const saved = await Api.saveSiteControlConfig(payload);
  updateAdminSiteControlUI(saved);

  if (!fromToggle) {
    showAdminToast('Website Control settings saved successfully! 🛠️', 'success');
  }
}

// ==========================================
// RESEND EMAIL AUTOMATION
// ==========================================================================
async function sendAdminResendTestEmail() {
  const recipientInput = document.getElementById('resendTestRecipientEmail');
  const sendBtn = document.getElementById('resendTestSendBtn');
  const resultBox = document.getElementById('resendTestResultBox');

  const toEmail = (recipientInput?.value || '').trim();
  if (!toEmail || !toEmail.includes('@')) {
    showAdminToast('Please enter a valid recipient email address.', 'error');
    if (recipientInput) recipientInput.focus();
    return;
  }

  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = '⏳ Dispatching via Resend SDK...';
  }
  if (resultBox) {
    resultBox.style.display = 'none';
  }

  try {
    const res = await fetch(`${API_BASE_URL}/email/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: toEmail })
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok && data.success) {
      if (resultBox) {
        resultBox.style.display = 'block';
        resultBox.style.background = '#f0fdf4';
        resultBox.style.border = '1px solid #bbf7d0';
        resultBox.style.color = '#166534';
        resultBox.innerHTML = `
          <strong>✅ Email Dispatched Successfully via Resend!</strong><br>
          Delivered test receipt to <strong>${toEmail}</strong>.<br>
          <small>Check your inbox or spam folder in a few seconds.</small>
        `;
      }
      showAdminToast('Live test email sent successfully via Resend! 🚀', 'success');
    } else {
      const errMsg = data.message || 'Error communicating with Resend API.';
      if (resultBox) {
        resultBox.style.display = 'block';
        resultBox.style.background = '#fffbeb';
        resultBox.style.border = '1px solid #fde68a';
        resultBox.style.color = '#92400e';
        resultBox.innerHTML = `
          <strong>⚠️ Resend Notice:</strong><br>
          ${errMsg}
        `;
      }
      showAdminToast('Resend notification received. See details in card.', 'warning');
    }
  } catch (err) {
    if (resultBox) {
      resultBox.style.display = 'block';
      resultBox.style.background = '#fef2f2';
      resultBox.style.border = '1px solid #fecaca';
      resultBox.style.color = '#991b1b';
      resultBox.innerHTML = `<strong>Network Error:</strong> Ensure the Spring Boot backend is running on port 8080.`;
    }
  } finally {
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = '🚀 Send Live Test Email via Resend';
    }
  }
}

// ============================================================
// CUSTOMER MOMENTS GALLERY MANAGER (Admin)
// ============================================================
let AdminGalleryAll = [];

async function loadAdminGallery() {
  const tbody = document.getElementById('adminGalleryTableBody');
  if (tbody) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:28px;color:#94a3b8;">Loading gallery images...</td></tr>`;
  }
  try {
    AdminGalleryAll = await Api.getGalleryImages(true);
    renderAdminGallery();
  } catch (err) {
    console.error('Error loading gallery images:', err);
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:28px;color:#ef4444;">Failed to load gallery images.</td></tr>`;
    }
  }
}

function renderAdminGallery() {
  const tbody = document.getElementById('adminGalleryTableBody');
  if (!tbody) return;

  if (!AdminGalleryAll || !AdminGalleryAll.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:#94a3b8;">No customer photos uploaded yet. Click "Upload New Photo" above to add one.</td></tr>`;
    return;
  }

  tbody.innerHTML = AdminGalleryAll.map((item, idx) => {
    const isAct = item.active !== false;
    const statusBadge = isAct
      ? `<span class="badge badge-success" style="font-size:11.5px;padding:3px 8px;">Active</span>`
      : `<span class="badge" style="background:#fee2e2;color:#991b1b;font-size:11.5px;padding:3px 8px;">Hidden</span>`;

    const toggleBtnLabel = isAct ? '👁️ Hide' : '✓ Show';
    const toggleBtnClass = isAct ? 'btn-admin-outline' : 'btn-admin-success';

    return `
      <tr>
        <td>
          <img src="${item.imageUrl}" alt="${item.caption || 'Gallery'}" style="width:54px;height:54px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0;display:block;" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg'">
        </td>
        <td>
          <div style="font-weight:600;font-size:13.5px;color:#1e293b;max-width:320px;line-height:1.4;">${item.caption || 'No caption'}</div>
          <small style="color:#64748b;font-size:11px;">Added: ${(item.createdAt || '').slice(0, 10)}</small>
        </td>
        <td>
          <span style="font-weight:600;color:#334155;">${item.customerName || 'Anonymous Customer'}</span>
        </td>
        <td>
          <span style="background:#f1f5f9;color:#0f766e;padding:3px 8px;border-radius:6px;font-size:12px;font-weight:600;">${item.productTag || 'General'}</span>
        </td>
        <td>${statusBadge}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn-admin btn-admin-outline btn-admin-xs" onclick="openEditGalleryModal('${item.id}')" title="Edit photo details">✏️ Edit</button>
            <button type="button" class="btn-admin ${toggleBtnClass} btn-admin-xs" onclick="toggleAdminGalleryStatus('${item.id}')" title="Toggle visibility">${toggleBtnLabel}</button>
            <button type="button" class="btn-admin btn-admin-danger btn-admin-xs" onclick="deleteAdminGalleryImage('${item.id}')" title="Delete photo">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function openAddGalleryModal() {
  document.getElementById('galleryModalTitle').textContent = '📸 Add Customer Moment Photo';
  document.getElementById('galleryEditId').value = '';
  document.getElementById('galleryImageUrl').value = '';
  document.getElementById('galleryCaption').value = '';
  document.getElementById('galleryCustomerName').value = '';
  document.getElementById('galleryProductTag').value = '';
  document.getElementById('galleryActive').checked = true;
  document.getElementById('galleryFileInput').value = '';

  const img = document.getElementById('galleryPreviewImg');
  const placeholder = document.getElementById('galleryPreviewPlaceholder');
  if (img) { img.src = ''; img.style.display = 'none'; }
  if (placeholder) placeholder.style.display = 'block';

  const modal = document.getElementById('adminGalleryModal');
  if (modal) modal.classList.add('active');
}

function openEditGalleryModal(id) {
  const item = AdminGalleryAll.find(g => g.id === id);
  if (!item) return;

  document.getElementById('galleryModalTitle').textContent = '✏️ Edit Customer Moment Photo';
  document.getElementById('galleryEditId').value = item.id;
  document.getElementById('galleryImageUrl').value = item.imageUrl || '';
  document.getElementById('galleryCaption').value = item.caption || '';
  document.getElementById('galleryCustomerName').value = item.customerName || '';
  document.getElementById('galleryProductTag').value = item.productTag || '';
  document.getElementById('galleryActive').checked = item.active !== false;
  document.getElementById('galleryFileInput').value = '';

  const img = document.getElementById('galleryPreviewImg');
  const placeholder = document.getElementById('galleryPreviewPlaceholder');
  if (img && item.imageUrl) {
    img.src = item.imageUrl;
    img.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
  }

  const modal = document.getElementById('adminGalleryModal');
  if (modal) modal.classList.add('active');
}

function closeAdminGalleryModal() {
  const modal = document.getElementById('adminGalleryModal');
  if (modal) modal.classList.remove('active');
}

function handleGalleryFileSelect(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
    const dataUrl = e.target.result;
    document.getElementById('galleryImageUrl').value = dataUrl;
    updateGalleryPreview();

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE_URL}/gallery/upload`, {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.imageUrl) {
          document.getElementById('galleryImageUrl').value = json.imageUrl;
          updateGalleryPreview();
        }
      }
    } catch (err) { }
  };
  reader.readAsDataURL(file);
}

function updateGalleryPreview() {
  const url = (document.getElementById('galleryImageUrl').value || '').trim();
  const img = document.getElementById('galleryPreviewImg');
  const placeholder = document.getElementById('galleryPreviewPlaceholder');

  if (url && img) {
    img.src = url;
    img.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
  } else {
    if (img) img.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
  }
}

async function saveAdminGalleryImage(event) {
  event.preventDefault();
  const id = document.getElementById('galleryEditId').value.trim();
  const imageUrl = document.getElementById('galleryImageUrl').value.trim();
  const caption = document.getElementById('galleryCaption').value.trim();
  const customerName = document.getElementById('galleryCustomerName').value.trim();
  const productTag = document.getElementById('galleryProductTag').value.trim();
  const active = document.getElementById('galleryActive').checked;

  if (!imageUrl) {
    alert('Please select a photo file or enter an image URL.');
    return;
  }
  if (!caption) {
    alert('Please enter a caption for this customer dish.');
    return;
  }

  const payload = {
    id: id || undefined,
    imageUrl,
    caption,
    customerName,
    productTag,
    active,
    rating: 5,
    sortOrder: AdminGalleryAll.length + 1
  };

  try {
    const saved = await Api.saveGalleryImage(payload);
    closeAdminGalleryModal();
    await loadAdminGallery();
    showAdminToast('Customer gallery photo saved successfully! 📸');
  } catch (err) {
    console.error('Failed to save gallery photo:', err);
    alert('Could not save photo. Please try again.');
  }
}

async function toggleAdminGalleryStatus(id) {
  try {
    await Api.toggleGalleryImage(id);
    await loadAdminGallery();
    showAdminToast('Gallery photo visibility updated');
  } catch (err) {
    console.error('Error toggling gallery status:', err);
  }
}

async function deleteAdminGalleryImage(id) {
  if (!confirm('Are you sure you want to delete this customer gallery photo?')) return;
  try {
    await Api.deleteGalleryImage(id);
    await loadAdminGallery();
    showAdminToast('Photo removed from gallery 🗑️');
  } catch (err) {
    console.error('Error deleting gallery photo:', err);
  }
}

// Global Order Filter & Payment Control Bindings
window.applyOrderFilters = typeof applyOrderFilters !== 'undefined' ? applyOrderFilters : null;
window.resetOrderFilters = typeof resetOrderFilters !== 'undefined' ? resetOrderFilters : null;
window.handleCourierCollectionSubmit = typeof handleCourierCollectionSubmit !== 'undefined' ? handleCourierCollectionSubmit : null;
window.promptCourierCollectionModal = typeof promptCourierCollectionModal !== 'undefined' ? promptCourierCollectionModal : null;
window.viewOrderReceipt = typeof viewOrderReceipt !== 'undefined' ? viewOrderReceipt : null;
window.closeAdminOrderModal = typeof closeAdminOrderModal !== 'undefined' ? closeAdminOrderModal : null;
window.handleModalStatusUpdate = typeof handleModalStatusUpdate !== 'undefined' ? handleModalStatusUpdate : null;


// ==========================================================================
// 1-CLICK BATCH COMPRESS & OPTIMIZE ALL EXISTING PRODUCT IMAGES
// Safely shrinks existing base64 product images by >70% with zero data loss
// ==========================================================================
async function optimizeAllExistingProductImages() {
  const btn = document.getElementById('optimizeImagesBtn');
  if (!confirm('⚡ Start 1-Click Image Optimization?\n\nThis will safely compress all product photos to web-optimized retina format (~35-45KB each).\n\n✓ Reduces MongoDB data size by >70%\n✓ Speeds up mobile loading significantly\n✓ 100% of product names, prices, stocks, and details remain safe\n\nProceed?')) {
    return;
  }

  try {
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Fetching products...';
    }

    const products = await Api.getProducts({ forceRefresh: true });
    if (!products || !products.length) {
      alert('No products found to optimize.');
      return;
    }

    let optimizedCount = 0;
    let savedBytes = 0;

    for (let i = 0; i < products.length; i++) {
      const prod = products[i];
      const img = prod.image || prod.imageUrl;

      if (btn) {
        btn.textContent = `⏳ Optimizing ${i + 1}/${products.length}: ${(prod.name || '').slice(0, 14)}...`;
      }

      // If image is a base64 string larger than 45KB, compress it
      if (img && typeof img === 'string' && img.startsWith('data:image/') && img.length > 45000) {
        const originalLen = img.length;
        const compressed = await compressBase64Image(img, 1200, 1200, 0.88);
        if (compressed && compressed.length < originalLen) {
          savedBytes += (originalLen - compressed.length);
          prod.image = compressed;
          prod.imageUrl = compressed;
          await Api.saveProduct(prod);
          optimizedCount++;
        }
      }
    }

    // Also optimize categories if they have large base64 images
    try {
      const categories = await Api.getCategories({ forceRefresh: true });
      for (const cat of categories) {
        const catImg = cat.image || cat.imageUrl;
        if (catImg && typeof catImg === 'string' && catImg.startsWith('data:image/') && catImg.length > 45000) {
          const originalLen = catImg.length;
          const compressed = await compressBase64Image(catImg, 400, 400, 0.75);
          if (compressed && compressed.length < originalLen) {
            savedBytes += (originalLen - compressed.length);
            cat.image = compressed;
            cat.imageUrl = compressed;
            await Api.saveCategory(cat);
          }
        }
      }
    } catch (e) { }

    const savedMB = (savedBytes / (1024 * 1024)).toFixed(2);
    if (typeof showAdminToast === 'function') {
      showAdminToast(`🎉 Successfully optimized ${optimizedCount} products! Saved ~${savedMB} MB.`);
    } else {
      alert(`🎉 Successfully optimized ${optimizedCount} products! Saved ~${savedMB} MB.`);
    }

    await loadAdminData();
    renderProductsTable();
    if (typeof renderCategoriesTable === 'function') renderCategoriesTable();
  } catch (err) {
    console.error('Error optimizing product images:', err);
    alert('An error occurred during optimization: ' + (err.message || err));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '⚡ 1-Click Compress &amp; Optimize Images';
    }
  }
}
window.optimizeAllExistingProductImages = optimizeAllExistingProductImages;






// ===================== ADMIN COMBO SELECTION CRUD MANAGER =====================
function renderComboConfigsTable(filterText = '') {
  const tbody = document.getElementById('combosTableBody');
  if (!tbody) return;

  const combos = AdminState.combos || [];
  const term = (filterText || '').trim().toLowerCase();
  const filtered = combos.filter(c => {
    if (!term) return true;
    const pName = (c.productName || '').toLowerCase();
    const vars = (c.varieties || []).join(' ').toLowerCase();
    return pName.includes(term) || vars.includes(term);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 36px 20px; color: var(--admin-muted);">
          <div style="font-size: 32px; margin-bottom: 8px;">🍱</div>
          <strong>No combo selections configured yet.</strong><br>
          <span style="font-size: 13px;">Use the form above to attach a selectable variety rule to any combo product!</span>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(c => {
    const prod = (AdminState.products || []).find(p => p.id === c.productId);
    const img = c.productImage || (prod ? (prod.image || prod.imageUrl) : null);
    const name = c.productName || (prod ? prod.name : ('Product #' + c.productId));
    const vars = c.varieties || [];
    const previewVars = vars.slice(0, 3).map(v => `<span style="font-size: 11px; background: #ecfdf5; color: #166534; padding: 2px 6px; border-radius: 4px; border: 1px solid #bbf7d0;">${v}</span>`).join(' ');
    const moreCount = vars.length > 3 ? `<span style="font-size: 11px; color: #64748b; font-weight: 600;">+${vars.length - 3} more</span>` : '';

    return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 10px;">
            ${img ? `<img src="${img}" alt="" style="width: 38px; height: 38px; object-fit: cover; border-radius: 6px; border: 1px solid #e2e8f0;" onerror="this.onerror=null;this.src='assets/images/placeholder-baby.svg';">` : '<span style="font-size: 22px;">🍱</span>'}
            <div>
              <strong style="color: #0f172a; font-size: 13.5px;">${name}</strong>
              <div style="font-size: 11.5px; color: var(--admin-muted);">Product ID: <code>${c.productId}</code></div>
            </div>
          </div>
        </td>
        <td>
          <span class="badge badge-primary" style="font-size: 12px; font-weight: 700; padding: 4px 10px;">
            Pick ${c.selectionLimit || 4} of ${vars.length}
          </span>
        </td>
        <td>
          <div style="display: flex; flex-wrap: wrap; gap: 4px; align-items: center; max-width: 320px;">
            ${previewVars} ${moreCount}
          </div>
        </td>
        <td>
          <span class="badge ${c.active !== false ? 'badge-success' : 'badge-danger'}">
            ${c.active !== false ? 'Active' : 'Inactive'}
          </span>
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button class="btn-admin btn-admin-outline" style="padding: 5px 10px; font-size: 12px;" onclick="editComboConfig('${c.id}')">
            ✏️ Edit
          </button>
          <a href="/product.html?id=${encodeURIComponent(c.productId)}" target="_blank" class="btn-admin btn-admin-outline" style="padding: 5px 10px; font-size: 12px; text-decoration: none; margin: 0 4px;" title="View on live store">
            👁️ View
          </a>
          <button class="btn-admin" style="padding: 5px 10px; font-size: 12px; background: #fef2f2; border: 1px solid #fecaca; color: #dc2626; cursor: pointer; border-radius: 6px;" onclick="deleteComboConfig('${c.id}')">
            🗑️ Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function filterComboConfigsTable(val) {
  renderComboConfigsTable(val);
}

function populateComboProductDropdown(selectedProductId = '') {
  const select = document.getElementById('comboProductSelect');
  if (!select) return;

  const products = AdminState.products || [];
  const searchInput = document.getElementById('comboProductSearchInput');
  const term = (searchInput ? searchInput.value : '').toLowerCase().trim();

  const filtered = products.filter(p => !term || (p.name || '').toLowerCase().includes(term));

  select.innerHTML = '<option value="">-- Select a Product to Attach Combos --</option>' +
    filtered.map(p => `
      <option value="${p.id}" ${p.id === selectedProductId ? 'selected' : ''}>
        ${p.name} (${p.categoryName || p.category || 'General'}) — ID: ${p.id}
      </option>
    `).join('');
}

function filterComboProductDropdown(query) {
  const currentVal = document.getElementById('comboProductSelect')?.value;
  populateComboProductDropdown(currentVal);
}

function onComboProductSelected(productId) {
  const preview = document.getElementById('comboProductPreview');
  if (!preview) return;
  if (!productId) {
    preview.style.display = 'none';
    return;
  }
  const prod = (AdminState.products || []).find(p => p.id === productId);
  if (prod) {
    preview.style.display = 'block';
    preview.innerHTML = `✓ Selected: <strong>${prod.name}</strong> (${(prod.sizes || prod.weights || []).length} pack sizes available)`;
  } else {
    preview.style.display = 'none';
  }
}

function setComboLimitPreset(limit) {
  const input = document.getElementById('comboSelectionLimit');
  if (input) input.value = limit;
  const instr = document.getElementById('comboInstructions');
  if (instr && (!instr.value || instr.value.includes('varieties of your choice'))) {
    instr.value = `Choose any ${limit} varieties of your choice`;
  }
}

function addComboVarietyFromInput() {
  const input = document.getElementById('newVarietyInput');
  if (!input) return;
  const val = input.value.trim();
  if (!val) return;

  if (!AdminState.comboVarietiesDraft) AdminState.comboVarietiesDraft = [];
  if (AdminState.comboVarietiesDraft.some(v => v.toLowerCase() === val.toLowerCase())) {
    showAdminToast('Variety "' + val + '" is already in the list.', 'error');
    return;
  }
  AdminState.comboVarietiesDraft.push(val);
  input.value = '';
  input.focus();
  renderComboVarietiesTags();
}

function removeComboVarietyTag(index) {
  if (!AdminState.comboVarietiesDraft) return;
  AdminState.comboVarietiesDraft.splice(index, 1);
  renderComboVarietiesTags();
}

function clearAllComboVarieties() {
  if (confirm('Clear all available varieties from this combo?')) {
    AdminState.comboVarietiesDraft = [];
    renderComboVarietiesTags();
  }
}

function loadPopularPodiPresets() {
  const presets = [
    'Newborn Kimono Bodysuit (0-3M)',
    'Organic Cotton Footie Sleepsuit (3-6M)',
    'Pastel Floral Romper (6-12M)',
    'Baby Boy Ribbed Cotton Set (3-6M)',
    'Baby Girl Frill Sleeve Frock (6-12M)',
    'Maternity Nursing Dress - Pink Blossom (M)',
    'Concealed Feeding A-Line Kurti - Sage (L)',
    'Mom & Baby Matching Co-ord Set (XL)',
    'Bamboo Cotton Swaddle Wrap',
    'Baby Muslin Washcloths & Bibs Set',
    'Pure Cotton Newborn Nappy Pack',
    'Baby Shower Deluxe Gift Hamper'
  ];

  if (!AdminState.comboVarietiesDraft) AdminState.comboVarietiesDraft = [];
  presets.forEach(p => {
    if (!AdminState.comboVarietiesDraft.includes(p)) {
      AdminState.comboVarietiesDraft.push(p);
    }
  });
  renderComboVarietiesTags();
  showAdminToast('Auto-filled 12 baby & mother apparel styles!');
}

function renderComboVarietiesTags() {
  const container = document.getElementById('comboVarietiesTagList');
  const badge = document.getElementById('comboVarietiesCountBadge');
  if (!container) return;

  const list = AdminState.comboVarietiesDraft || [];
  if (badge) {
    badge.textContent = `${list.length} ${list.length === 1 ? 'variety' : 'varieties'} available`;
  }

  if (list.length === 0) {
    container.innerHTML = `<span style="color: #94a3b8; font-size: 13px; padding: 6px;">No styles added yet. Type a style name above or click "Auto-Fill 12 Popular Baby & Mom Styles" to load presets.</span>`;
    return;
  }

  container.innerHTML = list.map((v, i) => `
    <span class="combo-variety-tag">
      <span>${v}</span>
      <button type="button" class="tag-remove" onclick="removeComboVarietyTag(${i})" title="Remove variety">&times;</button>
    </span>
  `).join('');
}

async function handleComboFormSubmit(e) {
  if (e) e.preventDefault();

  const editingId = document.getElementById('editingComboId')?.value;
  const productId = document.getElementById('comboProductSelect')?.value;
  const selectionLimit = parseInt(document.getElementById('comboSelectionLimit')?.value || 4);
  const instructions = document.getElementById('comboInstructions')?.value || `Choose any ${selectionLimit} varieties of your choice`;
  const active = document.getElementById('comboActiveToggle')?.checked ?? true;
  const varieties = AdminState.comboVarietiesDraft || [];

  if (!productId) {
    alert('Please select a product for this combo.');
    return;
  }
  if (selectionLimit <= 0) {
    alert('Selection limit must be at least 1.');
    return;
  }
  if (varieties.length < selectionLimit) {
    alert(`You must provide at least ${selectionLimit} varieties for customers to choose from (currently ${varieties.length} added).`);
    return;
  }

  const prod = (AdminState.products || []).find(p => p.id === productId);
  const comboPayload = {
    id: editingId || undefined,
    productId: productId,
    productName: prod ? prod.name : 'Combo Product',
    productImage: prod ? (prod.image || prod.imageUrl) : null,
    selectionLimit: selectionLimit,
    minSelection: selectionLimit,
    varieties: varieties,
    instructions: instructions,
    active: active
  };

  const submitBtn = document.getElementById('saveComboBtn');
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Saving...'; }

  try {
    let saved;
    if (editingId) {
      saved = await Api.updateComboConfig(editingId, comboPayload);
      showAdminToast('Combo configuration updated successfully!');
    } else {
      saved = await Api.saveComboConfig(comboPayload);
      showAdminToast('Combo configuration created successfully!');
    }

    AdminState.combos = await Api.getComboConfigs();
    renderComboConfigsTable();
    renderAbandonedCheckoutsTable();
    resetComboForm();
  } catch (err) {
    alert('Error saving combo configuration: ' + err.message);
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = '💾 Save Combo Configuration'; }
  }
}

function editComboConfig(id) {
  const c = (AdminState.combos || []).find(item => item.id === id);
  if (!c) return;

  document.getElementById('editingComboId').value = c.id;
  populateComboProductDropdown(c.productId);
  onComboProductSelected(c.productId);
  document.getElementById('comboSelectionLimit').value = c.selectionLimit || 4;
  document.getElementById('comboInstructions').value = c.instructions || `Choose any ${c.selectionLimit || 4} varieties of your choice`;
  document.getElementById('comboActiveToggle').checked = c.active !== false;

  AdminState.comboVarietiesDraft = [...(c.varieties || [])];
  renderComboVarietiesTags();

  const formTitle = document.getElementById('comboFormTitle');
  if (formTitle) formTitle.textContent = `✏️ Edit Combo Selection (${c.productName || c.productId})`;

  const panel = document.getElementById('comboFormPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function deleteComboConfig(id) {
  if (!confirm('Are you sure you want to delete this combo configuration?')) return;
  try {
    await Api.deleteComboConfig(id);
    AdminState.combos = (AdminState.combos || []).filter(c => c.id !== id);
    renderComboConfigsTable();
    renderAbandonedCheckoutsTable();
    showAdminToast('Combo configuration deleted.');
  } catch (err) {
    alert('Failed to delete combo: ' + err.message);
  }
}

function resetComboForm() {
  document.getElementById('editingComboId').value = '';
  document.getElementById('comboProductSearchInput').value = '';
  populateComboProductDropdown('');
  onComboProductSelected('');
  document.getElementById('comboSelectionLimit').value = '4';
  document.getElementById('comboInstructions').value = 'Choose any 4 varieties of your choice';
  document.getElementById('comboActiveToggle').checked = true;
  AdminState.comboVarietiesDraft = [];
  renderComboVarietiesTags();

  const formTitle = document.getElementById('comboFormTitle');
  if (formTitle) formTitle.textContent = '🍱 Configure Product Combo Selection';
}

window.renderComboConfigsTable = renderComboConfigsTable;
window.filterComboConfigsTable = filterComboConfigsTable;
window.populateComboProductDropdown = populateComboProductDropdown;
window.filterComboProductDropdown = filterComboProductDropdown;
window.onComboProductSelected = onComboProductSelected;
window.setComboLimitPreset = setComboLimitPreset;
window.addComboVarietyFromInput = addComboVarietyFromInput;
window.removeComboVarietyTag = removeComboVarietyTag;
window.clearAllComboVarieties = clearAllComboVarieties;
window.loadPopularPodiPresets = loadPopularPodiPresets;
window.loadPopularItemPresets = loadPopularPodiPresets;
window.showToast = showAdminToast;
window.handleComboFormSubmit = handleComboFormSubmit;
window.editComboConfig = editComboConfig;
window.deleteComboConfig = deleteComboConfig;
window.resetComboForm = resetComboForm;

// ===================== ABANDONED CHECKOUTS MANAGEMENT =====================
function renderAbandonedCheckoutsTable() {
  const tbody = document.getElementById('adminAbandonedTableBody');
  const countBadge = document.getElementById('sidebarAbandonedBadge');
  const totalCountEl = document.getElementById('abandonedTotalCount');
  const lostRevenueEl = document.getElementById('abandonedLostRevenue');
  const recoveredCountEl = document.getElementById('abandonedRecoveredCount');

  const checkouts = AdminState.abandonedCheckouts || [];
  const activeList = checkouts.filter(c => (c.status || '').toUpperCase() === 'ABANDONED');
  const recoveredList = checkouts.filter(c => (c.status || '').toUpperCase() === 'RECOVERED');
  const lostRevenue = activeList.reduce((sum, c) => sum + (Number(c.totalAmount) || 0), 0);

  if (countBadge) {
    if (activeList.length > 0) {
      countBadge.style.display = 'inline-block';
      countBadge.textContent = activeList.length;
    } else {
      countBadge.style.display = 'none';
    }
  }

  if (totalCountEl) totalCountEl.textContent = activeList.length;
  if (lostRevenueEl) lostRevenueEl.textContent = `₹${lostRevenue.toLocaleString('en-IN')}`;
  if (recoveredCountEl) recoveredCountEl.textContent = `${recoveredList.length} Recovered`;

  if (!tbody) return;

  let filtered = [...checkouts];
  const filter = AdminState.abandonedFilter || 'all';
  if (filter === 'abandoned') {
    filtered = filtered.filter(c => (c.status || '').toUpperCase() === 'ABANDONED');
  } else if (filter === 'recovered') {
    filtered = filtered.filter(c => (c.status || '').toUpperCase() === 'RECOVERED');
  }

  const query = (AdminState.abandonedSearch || '').trim().toLowerCase();
  if (query) {
    filtered = filtered.filter(c => {
      const cust = c.customer || {};
      const name = (cust.name || '').toLowerCase();
      const phone = (cust.phone || '').toLowerCase();
      const city = (cust.city || '').toLowerCase();
      const state = (cust.state || '').toLowerCase();
      return name.includes(query) || phone.includes(query) || city.includes(query) || state.includes(query);
    });
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 40px; color: var(--admin-muted);">
          <div style="font-size: 36px; margin-bottom: 8px;">🛒</div>
          <div style="font-size: 15px; font-weight: 600;">No abandoned checkouts found</div>
          <div style="font-size: 12px; margin-top: 4px;">When customers reach checkout, enter details, and leave without paying, they appear here.</div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(item => {
    const cust = item.customer || {};
    const items = item.items || [];
    const isRecovered = (item.status || '').toUpperCase() === 'RECOVERED';
    const cleanPhone = (cust.phone || '').replace(/[^0-9]/g, '');

    const itemsHtml = items.map(it => {
      const varietiesHtml = (it.selectedVarieties && it.selectedVarieties.length > 0)
        ? `<div style="font-size: 11px; color: #0284c7; margin-top: 2px;">Varieties: ${it.selectedVarieties.join(', ')}</div>`
        : '';
      return `
        <div style="margin-bottom: 6px; font-size: 12px;">
          <strong>${it.name || 'Product'}</strong> (${it.weight || 'Default'}) × ${it.qty || 1}
          ${varietiesHtml}
        </div>
      `;
    }).join('') || '<span style="color: var(--admin-muted); font-size: 11px;">Cart items info unavailable</span>';

    const customerFirstName = (cust.name || 'Customer').split(' ')[0];
    const itemsSummaryText = items.map(it => it.name).filter(Boolean).slice(0, 2).join(' & ') || 'your baby & maternity garment';
    const waText = encodeURIComponent(
      `Vanakkam ${customerFirstName}! 🙏\n\n` +
      `KidsandCloud- Enga website la neenga ${itemsSummaryText} order panna try pannenga, aana payment complete aagalanga.\n\n` +
      `Unga order-ah confirm panna ethavathu help venuma? Illana, neenga direct-ah GPay / PhonePe moolama pay panniyum order-ah confirm pannikkalam!\n\n` +
      `Order-ah continue panna oru "Hi" message anuppunga, naanga udane process panniduvom!`
    );
    const waUrl = cleanPhone ? `https://wa.me/91${cleanPhone.slice(-10)}?text=${waText}` : '#';
    const callUrl = cleanPhone ? `tel:+91${cleanPhone.slice(-10)}` : '#';

    return `
      <tr style="background: ${isRecovered ? '#f0fdf4' : '#ffffff'};">
        <td>
          <div style="font-weight: 600; font-size: 12px;">${item.checkoutTimeIST || item.createdAt || 'N/A'}</div>
          <a href="javascript:void(0)" onclick="openAbandonedDetailModal('${item.id}')" style="font-size: 11px; color: #0284c7; font-family: monospace; font-weight: 700; text-decoration: underline;" title="View Full Details">${item.id}</a>
          <div class="ik-mobile-only" style="margin-top: 6px; display: flex; gap: 4px; flex-wrap: wrap;">
            <button type="button" onclick="openAbandonedDetailModal('${item.id}')" class="btn-sm" style="background: #0284c7; color: #ffffff; border: none; padding: 4px 8px; border-radius: 5px; font-size: 11px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;" title="View Full Details">
              👁️ View Details
            </button>
            <button type="button" onclick="openConvertWhatsappModal('${item.id}')" class="btn-sm" style="background: #16a34a; color: #ffffff; border: none; padding: 4px 8px; border-radius: 5px; font-size: 11px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;" title="Convert to WhatsApp Order">
              💬 Convert
            </button>
          </div>
        </td>
        <td>
          <div style="font-weight: 700; color: var(--admin-text); font-size: 13px;">${cust.name || 'Anonymous Guest'}</div>
          <div style="font-size: 12px; font-weight: 600; color: #1e40af; margin-top: 2px;">
            📞 <a href="${callUrl}" style="color: inherit; text-decoration: underline;">${cust.phone || 'No phone'}</a>
          </div>
          <div style="font-size: 11px; color: var(--admin-muted); margin-top: 3px;" title="${cust.address || ''}">
            📍 ${[cust.city, cust.state, cust.pincode].filter(Boolean).join(', ') || 'Address not filled'}
          </div>
        </td>
        <td style="max-width: 260px;">
          ${itemsHtml}
        </td>
        <td>
          <div style="font-weight: 700; font-size: 14px; color: #047857;">₹${(item.totalAmount || 0).toLocaleString('en-IN')}</div>
          ${item.appliedCoupon ? `<div style="font-size: 10px; background: #fef3c7; color: #92400e; padding: 1px 5px; border-radius: 4px; display: inline-block; margin-top: 3px;">🎟️ ${item.appliedCoupon}</div>` : ''}
          <div style="font-size: 10px; color: var(--admin-muted); margin-top: 2px;">Sub: ₹${item.subtotal || 0} | Ship: ₹${item.deliveryFee || 0}</div>
        </td>
        <td>
          <span class="badge ${item.paymentMethod === 'COD' ? 'badge-cod' : 'badge-prepaid'}" style="font-size: 11px;">
            ${item.paymentMethod || 'Prepaid'}
          </span>
        </td>
        <td>
          ${isRecovered
        ? `<span style="background: #dcfce7; color: #15803d; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">✅ Recovered</span>
               ${item.recoveredOrderId ? `<div style="font-size: 10px; color: var(--admin-muted); margin-top: 2px;">Order: ${item.recoveredOrderId}</div>` : ''}`
        : `<span style="background: #ffedd5; color: #c2410c; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">⚠️ Unpaid / Abandoned</span>`
      }
          ${item.notes ? `<div style="font-size: 11px; color: #475569; background: #f1f5f9; padding: 3px 6px; border-radius: 4px; margin-top: 4px; font-style: italic;">📝 "${item.notes}"</div>` : ''}
        </td>
        <td>
          <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
            <!-- View Details Action -->
            <button type="button" onclick="openAbandonedDetailModal('${item.id}')" class="btn-sm" style="background: #0284c7; color: #ffffff; border: none; padding: 6px 10px; border-radius: 6px; font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="View Full Customer & Cart Details">
              👁️ View Details
            </button>

            <!-- Primary Action: Convert to WhatsApp Order -->
            <button type="button" onclick="openConvertWhatsappModal('${item.id}')" class="btn-sm" style="background: #16a34a; color: #ffffff; border: none; padding: 6px 11px; border-radius: 6px; font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 1px 2px rgba(0,0,0,0.1);" title="Convert this Abandoned Cart to Official WhatsApp Paid Order">
              💬 Convert to WhatsApp Order
            </button>

            ${cleanPhone ? `
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn-sm" style="background: #25d366; color: #fff; padding: 5px 9px; border-radius: 6px; text-decoration: none; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;" title="Chat with Customer on WhatsApp">
                Chat
              </a>
              <a href="${callUrl}" class="btn-sm" style="background: #3b82f6; color: #fff; padding: 5px 9px; border-radius: 6px; text-decoration: none; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;" title="Call Customer">
                📞 Call
              </a>
            ` : ''}

            ${(isRecovered && item.recoveredOrderId && item.recoveredOrderId.startsWith('IK-')) ? `
              <button type="button" onclick="viewOrderReceipt('${item.recoveredOrderId}')" class="btn-sm" style="background: #f0fdf4; border: 1px solid #86efac; color: #166534; padding: 5px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; cursor: pointer;" title="View Order Details">
                📦 #${item.recoveredOrderId}
              </button>
            ` : ''}

            <button onclick="handleEditAbandonedNotes('${item.id}', '${(item.notes || "").replace(/'/g, "\\'")}')" class="btn-sm" style="background: #f8fafc; border: 1px solid #cbd5e1; color: #475569; padding: 5px 8px; border-radius: 6px; font-size: 11px; cursor: pointer;" title="Add / Edit Follow-up Note">
              📝 Note
            </button>
            <button onclick="handleDeleteAbandonedCheckout('${item.id}')" class="btn-sm" style="background: #fff; border: 1px solid #fca5a5; color: #ef4444; padding: 5px 8px; border-radius: 6px; font-size: 11px; cursor: pointer;" title="Delete Record">
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterAbandonedCheckouts(filter) {
  AdminState.abandonedFilter = filter;
  document.getElementById('abnFilterAll')?.classList.toggle('active', filter === 'all');
  document.getElementById('abnFilterAbandoned')?.classList.toggle('active', filter === 'abandoned');
  document.getElementById('abnFilterRecovered')?.classList.toggle('active', filter === 'recovered');
  const buttons = [document.getElementById('abnFilterAll'), document.getElementById('abnFilterAbandoned'), document.getElementById('abnFilterRecovered')];
  buttons.forEach(b => {
    if (b) {
      b.style.background = b.classList.contains('active') ? '#0f172a' : '#ffffff';
      b.style.color = b.classList.contains('active') ? '#ffffff' : '#475569';
    }
  });
  renderAbandonedCheckoutsTable();
}

function searchAbandonedCheckouts(query) {
  AdminState.abandonedSearch = query;
  renderAbandonedCheckoutsTable();
}

async function refreshAbandonedCheckouts() {
  try {
    const data = await Api.getAbandonedCheckouts();
    AdminState.abandonedCheckouts = data || [];
    renderAbandonedCheckoutsTable();
    showAdminToast('Abandoned checkouts refreshed successfully', 'success');
  } catch (e) {
    showAdminToast('Failed to refresh abandoned checkouts', 'error');
  }
}

async function handleMarkAbandonedRecovered(id) {
  const orderId = prompt('Enter Confirmed Order ID (or leave blank to mark as manually recovered):', '');
  if (orderId === null) return;
  try {
    await Api.markAbandonedCheckoutRecovered(id, orderId || 'MANUAL_RECOVERY');
    const item = (AdminState.abandonedCheckouts || []).find(c => c.id === id);
    if (item) {
      item.status = 'RECOVERED';
      item.recoveredOrderId = orderId || 'MANUAL_RECOVERY';
    }
    renderAbandonedCheckoutsTable();
    showAdminToast('Checkout marked as RECOVERED! 🎉', 'success');
  } catch (e) {
    showAdminToast('Failed to update status', 'error');
  }
}

async function handleEditAbandonedNotes(id, currentNotes) {
  const notes = prompt('Enter follow-up note (e.g., "Sent WhatsApp offer", "Customer will order tomorrow"):', currentNotes || '');
  if (notes === null) return;
  try {
    await Api.updateAbandonedCheckoutNotes(id, notes);
    const item = (AdminState.abandonedCheckouts || []).find(c => c.id === id);
    if (item) item.notes = notes;
    renderAbandonedCheckoutsTable();
    showAdminToast('Follow-up note saved', 'success');
  } catch (e) {
    showAdminToast('Failed to save note', 'error');
  }
}

async function handleDeleteAbandonedCheckout(id) {
  if (!confirm('Are you sure you want to delete this abandoned checkout record?')) return;
  try {
    await Api.deleteAbandonedCheckout(id);
    AdminState.abandonedCheckouts = (AdminState.abandonedCheckouts || []).filter(c => c.id !== id);
    renderAbandonedCheckoutsTable();
    showAdminToast('Record deleted', 'success');
  } catch (e) {
    showAdminToast('Failed to delete', 'error');
  }
}

async function refreshOrdersData() {
  const btn = document.getElementById('refreshOrdersBtn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '🔄 Refreshing...';
  }
  try {
    const [orders, abandoned] = await Promise.all([
      Api.getOrders(),
      Api.getAbandonedCheckouts()
    ]);
    AdminState.orders = orders || [];
    AdminState.abandonedCheckouts = abandoned || [];
    autoEnrichOrders();
    buildCustomerDatabase();
    renderOrdersTable();
    updateStatCards();
    showAdminToast('Orders refreshed successfully!', 'success');
  } catch (err) {
    showAdminToast('Failed to refresh orders: ' + (err.message || 'Error'), 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '🔄 Refresh Orders';
    }
  }
}


async function handleConvertAbandonedToOrder(id) {
  const item = (AdminState.abandonedCheckouts || []).find(c => c.id === id);
  if (!item) return showAdminToast('Abandoned checkout record not found', 'error');

  const rzpPaymentId = prompt('Convert this abandoned checkout into an official Paid Order?\n\nEnter Razorpay Payment ID (e.g. pay_xxx from Razorpay Dashboard):', '');
  if (rzpPaymentId === null) return;

  const paymentId = rzpPaymentId.trim() || ('MANUAL_RECOVERY_' + Date.now());

  try {
    const cust = item.customer || {};
    const now = new Date();
    const istTime = now.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    }) + ' IST';

    const orderPayload = {
      customer: cust,
      items: item.items || [],
      subtotal: Number(item.subtotal || 0),
      discount: Number(item.discount || 0),
      deliveryFee: Number(item.deliveryFee || 0),
      shippingZone: item.shippingZone || cust.state || 'Tamil Nadu',
      shippingState: item.shippingState || cust.state || 'Tamil Nadu',
      totalAmount: Number(item.totalAmount || 0),
      paymentMethod: item.paymentMethod || 'Prepaid',
      paymentStatus: 'Paid',
      amountPaid: Number(item.totalAmount || 0),
      balanceDue: 0,
      courierCollectionAmount: 0,
      razorpayPaymentId: paymentId,
      razorpayOrderId: 'order_recovered',
      razorpaySignature: 'admin_manual_recovered',
      status: 'Pending',
      date: item.checkoutTimeIST ? item.checkoutTimeIST.split(',')[0] : istTime.split(',')[0],
      orderTimeIST: istTime,
      paymentHistory: [
        {
          id: 'pay_rec_' + Date.now(),
          type: 'ONLINE_PREPAID',
          amount: Number(item.totalAmount || 0),
          date: istTime,
          transactionId: paymentId,
          status: 'SUCCESS',
          collectedBy: 'Admin Recovery',
          notes: 'Converted from Abandoned Checkout (' + item.id + ') with Razorpay ID: ' + paymentId
        }
      ]
    };

    const savedOrder = await Api.createOrder(orderPayload);
    showAdminToast('Order ' + savedOrder.id + ' successfully created and confirmed! ??', 'success');

    const [orders, abandoned] = await Promise.all([Api.getOrders(), Api.getAbandonedCheckouts()]);
    AdminState.orders = orders || [];
    AdminState.abandonedCheckouts = abandoned || [];
    autoEnrichOrders();
    renderOrdersTable();
    renderAbandonedCheckoutsTable();
  } catch (err) {
    showAdminToast('Failed to convert to order: ' + (err.message || 'Error occurred'), 'error');
  }
}
window.handleConvertAbandonedToOrder = handleConvertAbandonedToOrder;

// ==========================================================================
// WHATSAPP ORDERS CONVERSION & DASHBOARD MANAGEMENT
// ==========================================================================

const waFilterState = {
  status: 'all',
  search: ''
};

function filterWhatsappOrders(status) {
  waFilterState.status = status;
  ['All', 'Pending', 'Shipped', 'Delivered'].forEach(s => {
    const btn = document.getElementById('waFilter' + s);
    if (btn) {
      const active = s.toLowerCase() === status.toLowerCase();
      btn.classList.toggle('active', active);
      btn.style.background = active ? '#0f172a' : '#ffffff';
      btn.style.color = active ? '#ffffff' : '#475569';
    }
  });
  renderWhatsappOrdersTable();
}
window.filterWhatsappOrders = filterWhatsappOrders;

function searchWhatsappOrders(query) {
  waFilterState.search = (query || '').trim().toLowerCase();
  renderWhatsappOrdersTable();
}
window.searchWhatsappOrders = searchWhatsappOrders;

async function refreshWhatsappOrders() {
  await refreshOrdersData();
  renderWhatsappOrdersTable();
}
window.refreshWhatsappOrders = refreshWhatsappOrders;

function renderWhatsappOrdersTable() {
  const tbody = document.getElementById('adminWhatsappOrdersTableBody');
  if (!tbody) return;

  const allWa = (AdminState.orders || []).filter(isWhatsappOrder);
  updateWhatsappStatCards();

  let filtered = allWa;

  if (waFilterState.status !== 'all') {
    filtered = filtered.filter(o => {
      const st = (o.status || '').toLowerCase();
      if (waFilterState.status === 'pending') return st === 'pending';
      if (waFilterState.status === 'shipped') return st === 'shipped' || st === 'dispatched';
      if (waFilterState.status === 'delivered') return st === 'delivered';
      return true;
    });
  }

  if (waFilterState.search) {
    const q = waFilterState.search;
    filtered = filtered.filter(o => {
      const idMatch = (o.id || '').toLowerCase().includes(q);
      const nameMatch = (o.customer?.name || '').toLowerCase().includes(q);
      const phoneMatch = (o.customer?.phone || '').includes(q);
      const cityMatch = (o.customer?.city || '').toLowerCase().includes(q);
      const rzpMatch = (o.razorpayPaymentId || '').toLowerCase().includes(q);
      return idMatch || nameMatch || phoneMatch || cityMatch || rzpMatch;
    });
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 48px 16px; color: var(--admin-muted);">
          <div style="font-size: 36px; margin-bottom: 8px;">💬</div>
          <div style="font-size: 15px; font-weight: 700; color: #1e293b;">No WhatsApp Converted Orders Found</div>
          <div style="font-size: 12.5px; margin-top: 4px;">
            ${allWa.length === 0 ? 'When customers pay via WhatsApp, convert them in Abandoned Checkouts using "💬 Convert to WhatsApp Order".' : 'No orders matched your search or status filter.'}
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(order => {
    const cust = order.customer || {};
    const trk = order.tracking || {};
    const hasTracking = trk && (trk.trackingNumber || trk.carrier || trk.courierName);
    const cleanPhone = (cust.phone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
    const waText = encodeURIComponent(`Hello ${cust.name || 'there'}! This is KidsandCloud regarding your Order #${order.id}. Total Amount: ₹${order.totalAmount}. Current Status: ${order.status || 'Pending'}.${hasTracking ? ` Courier: ${trk.carrier || trk.courierName || 'Delhivery'}, Tracking: ${trk.trackingNumber}` : ''}`);
    const waUrl = `https://wa.me/${waPhone}?text=${waText}`;

    // Items list
    const itemsHtml = (order.items || []).map(it => {
      let vars = '';
      if (Array.isArray(it.varieties) && it.varieties.length > 0) {
        vars = `<div style="font-size: 11px; color: #0284c7; margin-top: 2px;">Varieties: ${it.varieties.join(', ')}</div>`;
      }
      return `
        <div style="margin-bottom: 4px;">
          <strong>${it.name || 'Item'}</strong> <span style="font-size: 11px; color: #64748b;">(${it.weight || 'Std'})</span> × ${it.qty || 1}
          ${vars}
        </div>
      `;
    }).join('') || '<span style="color:#64748b; font-size:12px;">Standard Combo</span>';

    return `
      <tr>
        <td>
          <a href="javascript:void(0)" onclick="viewOrderReceipt('${order.id}')" style="font-weight: 800; font-size: 13.5px; color: #0284c7; text-decoration: none;">
            #${order.id}
          </a>
          <div style="font-size: 11px; color: var(--admin-muted); margin-top: 3px;">
            📅 ${order.orderTimeIST || order.date || 'Recent'}
          </div>
          <div style="font-size: 10px; background: #dcfce7; color: #166534; padding: 2px 6px; border-radius: 4px; display: inline-flex; align-items: center; gap: 3px; margin-top: 5px; font-weight: 700;">
            💬 WhatsApp Order
          </div>
          <div class="ik-mobile-only" style="margin-top: 6px;">
            <button type="button" onclick="viewOrderReceipt('${order.id}')" class="btn-sm" style="background: #0284c7; color: #ffffff; border: none; padding: 4px 8px; border-radius: 5px; font-size: 11px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;" title="View Details & Receipt">
              👁️ View Details
            </button>
          </div>
        </td>
        <td>
          <div style="font-weight: 700; color: #0f172a; font-size: 13.5px;">${cust.name || 'WhatsApp Customer'}</div>
          ${cleanPhone ? `
            <div style="margin-top: 3px; font-size: 12px;">
              <a href="tel:${cust.phone}" style="color: #0284c7; text-decoration: none; font-weight: 600;">📞 ${cust.phone}</a>
            </div>
            <div class="ik-mobile-only" style="margin-top: 4px; display: flex; gap: 4px; align-items: center; flex-wrap: wrap;">
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer" style="font-size: 10.5px; color: #15803d; font-weight: 700; text-decoration: none; background: #dcfce7; border: 1px solid #bbf7d0; padding: 2px 6px; border-radius: 4px; display: inline-flex; align-items: center; gap: 2px;">💬 WA</a>
              <a href="tel:${cust.phone}" style="font-size: 10.5px; color: #1d4ed8; font-weight: 700; text-decoration: none; background: #eff6ff; border: 1px solid #bfdbfe; padding: 2px 6px; border-radius: 4px; display: inline-flex; align-items: center; gap: 2px;">📞 Call</a>
            </div>
          ` : ''}
          ${cust.email ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px;">✉️ ${cust.email}</div>` : ''}
          <div style="font-size: 11.5px; color: #475569; margin-top: 4px; line-height: 1.35; max-width: 220px;">
            📍 ${[cust.address, cust.city, cust.state, cust.pincode].filter(Boolean).join(', ')}
          </div>
        </td>
        <td>
          <div style="font-size: 12.5px; line-height: 1.4;">
            ${itemsHtml}
          </div>
          <div style="font-size: 11px; color: var(--admin-muted); margin-top: 5px; border-top: 1px dashed #e2e8f0; padding-top: 4px;">
            Sub: ₹${order.subtotal || 0} | Ship: ₹${order.deliveryFee || 0}
          </div>
        </td>
        <td>
          <div style="font-weight: 800; font-size: 15px; color: #047857;">₹${(order.totalAmount || 0).toLocaleString('en-IN')}</div>
          <div style="margin-top: 4px;">
            <span style="background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 700;">
              ✅ ${order.paymentStatus || 'Paid'}
            </span>
          </div>
          <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
            ${order.paymentMethod || 'WhatsApp UPI'}
          </div>
          ${order.razorpayPaymentId ? `<div style="font-size: 10px; font-family: monospace; color: #94a3b8; margin-top: 2px;">Ref: ${order.razorpayPaymentId}</div>` : ''}
        </td>
        <td>
          <select onchange="handleOrderStatusChange('${order.id}', this.value)" class="form-input" style="padding: 5px 8px; font-size: 12px; font-weight: 700; border-radius: 6px; margin-bottom: 6px; width: 100%;">
            <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>⏳ Pending</option>
            <option value="Confirmed" ${order.status === 'Confirmed' ? 'selected' : ''}>✅ Confirmed</option>
            <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>⚙️ Processing</option>
            <option value="Shipped" ${order.status === 'Shipped' ? 'selected' : ''}>🚚 Dispatched / Shipped</option>
            <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>📦 Delivered</option>
            <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>❌ Cancelled</option>
          </select>

          ${hasTracking ? `
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 5px 8px; font-size: 11.5px;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <strong style="color: #166534; font-size: 11px;">🚚 ${trk.carrier || trk.courierName || 'Courier'}</strong>
                <button type="button" onclick="openShipmentModal('${order.id}')" style="border: none; background: transparent; color: #0284c7; cursor: pointer; text-decoration: underline; font-size: 11px;">Edit</button>
              </div>
              <div style="font-family: monospace; font-weight: 700; color: #0f172a; margin-top: 2px;">
                AWB: ${trk.trackingNumber}
              </div>
            </div>
          ` : `
            <button type="button" onclick="openShipmentModal('${order.id}')" class="btn-admin" style="background: #f8fafc; border: 1px dashed #cbd5e1; color: #475569; font-size: 11px; padding: 5px 8px; border-radius: 6px; cursor: pointer; width: 100%; text-align: left; display: flex; justify-content: space-between; align-items: center;">
              <span>+ Add Courier / AWB</span>
              <span>🚚</span>
            </button>
          `}
        </td>
        <td>
          <div style="display: flex; flex-direction: column; gap: 6px;">
            <button type="button" onclick="viewOrderReceipt('${order.id}')" class="btn-sm" style="background: #0284c7; color: #fff; border: none; padding: 5px 9px; border-radius: 6px; font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px;">
              👁️ View Details
            </button>
            ${cleanPhone ? `
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn-sm" style="background: #22c55e; color: #fff; padding: 5px 9px; border-radius: 6px; text-decoration: none; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 4px;" title="Chat with Customer on WhatsApp">
                💬 WhatsApp
              </a>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}
window.renderWhatsappOrdersTable = renderWhatsappOrdersTable;

function openConvertWhatsappModal(checkoutId) {
  const item = (AdminState.abandonedCheckouts || []).find(c => c.id === checkoutId);
  if (!item) return showAdminToast('Abandoned checkout record not found', 'error');

  const cust = item.customer || {};
  const idEl = document.getElementById('waConvertCheckoutId');
  if (idEl) idEl.value = item.id;

  const nameEl = document.getElementById('waModalCustName');
  if (nameEl) nameEl.textContent = cust.name || 'WhatsApp Customer';

  const phoneEl = document.getElementById('waModalCustPhone');
  if (phoneEl) phoneEl.textContent = '📞 ' + (cust.phone || 'No phone');

  const emailEl = document.getElementById('waModalCustEmail');
  if (emailEl) emailEl.textContent = '✉️ ' + (cust.email || 'No email');

  const addrEl = document.getElementById('waModalCustAddress');
  if (addrEl) {
    addrEl.textContent = [
      cust.address, cust.city, cust.state, cust.pincode
    ].filter(Boolean).join(', ') || 'No shipping address provided';
  }

  // Items list
  const itemsContainer = document.getElementById('waModalItemsList');
  if (itemsContainer) {
    if (Array.isArray(item.items) && item.items.length > 0) {
      itemsContainer.innerHTML = item.items.map(it => {
        let varsHtml = '';
        if (Array.isArray(it.varieties) && it.varieties.length > 0) {
          varsHtml = `<div style="font-size: 11px; color: #0284c7; margin-top: 2px;">Varieties: ${it.varieties.join(', ')}</div>`;
        }
        return `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px dashed #f1f5f9;">
            <div>
              <div style="font-weight: 600; font-size: 13px; color: #0f172a;">${it.name || 'Product'} × ${it.qty || 1} <span style="font-size: 11px; color: #64748b;">(${it.weight || 'Standard'})</span></div>
              ${varsHtml}
            </div>
            <div style="font-weight: 700; font-size: 13px; color: #047857;">₹${(it.price || 0) * (it.qty || 1)}</div>
          </div>
        `;
      }).join('');
    } else {
      itemsContainer.innerHTML = '<div style="color:#64748b; font-size:12px; font-style:italic;">No item details recorded</div>';
    }
  }

  const sub = Number(item.subtotal || 0);
  const ship = Number(item.deliveryFee || 0);
  const disc = Number(item.discount || 0);
  const total = Number(item.totalAmount || (sub + ship - disc));

  const subEl = document.getElementById('waModalFinancialsSubtotal');
  if (subEl) subEl.textContent = `Subtotal: ₹${sub} | Delivery: ₹${ship}${disc > 0 ? ` | Discount: -₹${disc}` : ''}`;

  const totalEl = document.getElementById('waModalFinancialsTotal');
  if (totalEl) totalEl.textContent = `Total: ₹${total}`;

  const amtInput = document.getElementById('waModalAmountReceived');
  if (amtInput) amtInput.value = total;

  const upiInput = document.getElementById('waModalUpiRef');
  if (upiInput) upiInput.value = '';

  const notesInput = document.getElementById('waModalNotes');
  if (notesInput) notesInput.value = item.notes ? `Follow-up note: ${item.notes}` : '';

  const modal = document.getElementById('convertWhatsappOrderModal');
  if (modal) modal.style.display = 'flex';
}
window.openConvertWhatsappModal = openConvertWhatsappModal;

function closeConvertWhatsappModal() {
  const modal = document.getElementById('convertWhatsappOrderModal');
  if (modal) modal.style.display = 'none';
}
window.closeConvertWhatsappModal = closeConvertWhatsappModal;

async function submitConvertWhatsappOrder(event) {
  if (event) event.preventDefault();
  const checkoutId = document.getElementById('waConvertCheckoutId')?.value;
  const item = (AdminState.abandonedCheckouts || []).find(c => c.id === checkoutId);
  if (!item) return showAdminToast('Abandoned checkout record not found', 'error');

  const submitBtn = document.getElementById('waModalSubmitBtn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '⏳ Converting &amp; Creating Order...';
  }

  try {
    const cust = item.customer || {};
    const amountReceived = Number(document.getElementById('waModalAmountReceived')?.value) || Number(item.totalAmount || 0);
    const paymentMethod = document.getElementById('waModalPaymentMethod')?.value || 'WhatsApp UPI';
    const upiRef = (document.getElementById('waModalUpiRef')?.value || '').trim();
    const notes = (document.getElementById('waModalNotes')?.value || '').trim();
    const sendEmail = document.getElementById('waModalSendEmail')?.checked ?? true;

    const now = new Date();
    const istTime = now.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    }) + ' IST';
    const istDate = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    const orderPayload = {
      customer: {
        name: cust.name || 'WhatsApp Customer',
        phone: cust.phone || '',
        email: cust.email || '',
        address: cust.address || '',
        city: cust.city || '',
        state: cust.state || 'Tamil Nadu',
        pincode: cust.pincode || '',
        landmark: cust.landmark || ''
      },
      items: item.items || [],
      subtotal: Number(item.subtotal || 0),
      discount: Number(item.discount || 0),
      appliedCoupon: item.appliedCoupon || null,
      deliveryFee: Number(item.deliveryFee || 0),
      shippingZone: item.shippingZone || cust.state || 'Tamil Nadu',
      shippingState: item.shippingState || cust.state || 'Tamil Nadu',
      totalAmount: amountReceived,
      paymentMethod: paymentMethod,
      paymentStatus: 'Paid',
      orderSource: 'WHATSAPP',
      amountPaid: amountReceived,
      balanceDue: 0,
      courierCollectionAmount: 0,
      razorpayPaymentId: upiRef || ('wa_pay_' + Date.now()),
      razorpayOrderId: 'wa_order_' + Date.now(),
      razorpaySignature: 'whatsapp_verified',
      status: 'Pending',
      date: istDate,
      orderTimeIST: istTime,
      notes: notes || 'Converted from WhatsApp checkout',
      paymentHistory: [
        {
          id: 'pay_wa_' + Date.now(),
          type: 'WHATSAPP_DIRECT',
          amount: amountReceived,
          date: istTime,
          transactionId: upiRef || ('WA-' + Date.now()),
          status: 'SUCCESS',
          collectedBy: 'WhatsApp Direct Payment',
          notes: notes || 'Converted from Abandoned Checkout (' + item.id + ')'
        }
      ]
    };

    const savedOrder = await Api.createOrder(orderPayload);
    await Api.markAbandonedCheckoutRecovered(item.id, savedOrder.id);

    if (sendEmail && cust.email && typeof Api.triggerEmailNotification === 'function') {
      try {
        await Api.triggerEmailNotification('ORDER_CREATED', savedOrder);
      } catch (emErr) {
        console.warn('[WhatsAppOrder] Email trigger notice:', emErr);
      }
    }

    closeConvertWhatsappModal();
    showAdminToast(`Order ${savedOrder.id} created from WhatsApp payment! 🎉`, 'success');

    // Reload orders and abandoned checkouts
    const [orders, abandoned] = await Promise.all([
      Api.getOrders(),
      Api.getAbandonedCheckouts()
    ]);
    AdminState.orders = orders || [];
    AdminState.abandonedCheckouts = abandoned || [];
    autoEnrichOrders();
    buildCustomerDatabase();
    renderOrdersTable();
    renderAbandonedCheckoutsTable();
    renderWhatsappOrdersTable();
    updateStatCards();

    // Switch to WhatsApp orders tab
    switchAdminTab('whatsapp-orders');
  } catch (err) {
    showAdminToast('Failed to convert WhatsApp order: ' + (err.message || 'Error occurred'), 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '✅ Confirm &amp; Create WhatsApp Order';
    }
  }
}
window.submitConvertWhatsappOrder = submitConvertWhatsappOrder;

function exportWhatsappOrdersCSV() {
  const waOrders = (AdminState.orders || []).filter(isWhatsappOrder);
  if (waOrders.length === 0) {
    return showAdminToast('No WhatsApp orders to export', 'error');
  }

  const headers = [
    'Order ID', 'Date IST', 'Customer Name', 'Phone', 'Email',
    'Delivery Address', 'City', 'State', 'Pincode', 'Items Summary',
    'Total Amount', 'Payment Method', 'Payment Status', 'Ref ID',
    'Fulfillment Status', 'Carrier', 'Tracking Number'
  ];

  const rows = waOrders.map(o => {
    const cust = o.customer || {};
    const trk = o.tracking || {};
    const itemsSummary = (o.items || []).map(i => {
      let desc = `${i.name} (${i.weight || ''}) x ${i.qty}`;
      if (Array.isArray(i.varieties) && i.varieties.length > 0) {
        desc += ` [${i.varieties.join('+')}]`;
      }
      return desc;
    }).join('; ');

    const clean = str => '"' + String(str || '').replace(/"/g, '""') + '"';

    return [
      clean(o.id),
      clean(o.orderTimeIST || o.date),
      clean(cust.name),
      clean(cust.phone),
      clean(cust.email),
      clean(cust.address),
      clean(cust.city),
      clean(cust.state),
      clean(cust.pincode),
      clean(itemsSummary),
      clean(o.totalAmount),
      clean(o.paymentMethod || 'WhatsApp UPI'),
      clean(o.paymentStatus || 'Paid'),
      clean(o.razorpayPaymentId || ''),
      clean(o.status || 'Pending'),
      clean(trk.carrier || trk.courierName || ''),
      clean(trk.trackingNumber || '')
    ].join(',');
  });

  const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `kidsandcloud_whatsapp_orders_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showAdminToast(`Exported ${waOrders.length} WhatsApp orders to CSV`, 'success');
}
window.exportWhatsappOrdersCSV = exportWhatsappOrdersCSV;

function openAdminOrderModal(orderId) {
  viewOrderReceipt(orderId);
}
window.openAdminOrderModal = openAdminOrderModal;
window.viewOrderReceipt = viewOrderReceipt;

// ==========================================================================
// ABANDONED CHECKOUT DETAILS MODAL
// ==========================================================================

function openAbandonedDetailModal(id) {
  const item = (AdminState.abandonedCheckouts || []).find(c => c.id === id);
  if (!item) return showAdminToast('Abandoned checkout record not found', 'error');

  const cust = item.customer || {};
  const isRecovered = (item.status || '').toUpperCase() === 'RECOVERED';
  const cleanPhone = (cust.phone || '').replace(/[^0-9]/g, '');
  const waPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
  const items = item.items || [];
  const itemsSummaryText = items.map(it => it.name).filter(Boolean).slice(0, 2).join(' & ') || 'your cart items';
  const waText = encodeURIComponent(
    `Vanakkam ${cust.name || 'Customer'}! 🙏\n\n` +
    `KidsandCloud- Enga website la neenga ${itemsSummaryText} order panna try pannenga, aana payment complete aagalanga.\n\n` +
    `Unga order-ah confirm panna ethavathu help venuma? Illana, neenga direct-ah GPay / PhonePe moolama pay panniyum order-ah confirm pannikkalam!\n\n` +
    `Order-ah continue panna oru "Hi" message anuppunga, naanga udane process panniduvom!`
  );
  const waUrl = cleanPhone ? `https://wa.me/${waPhone}?text=${waText}` : '#';
  const callUrl = cleanPhone ? `tel:+91${cleanPhone.slice(-10)}` : '#';

  const modal = document.getElementById('abandonedDetailModal');
  const titleId = document.getElementById('abnModalTitleId');
  const content = document.getElementById('abnModalContent');
  const footer = document.getElementById('abnModalFooter');

  if (titleId) titleId.textContent = '#' + item.id;

  const itemsHtml = items.map(it => {
    let varsHtml = '';
    if (Array.isArray(it.selectedVarieties) && it.selectedVarieties.length > 0) {
      varsHtml = `<div style="font-size: 11.5px; color: #0284c7; background: #f0f9ff; border: 1px solid #bae6fd; padding: 4px 8px; border-radius: 6px; margin-top: 4px;"><strong>🌿 Varieties:</strong> ${it.selectedVarieties.join(', ')}</div>`;
    } else if (Array.isArray(it.varieties) && it.varieties.length > 0) {
      varsHtml = `<div style="font-size: 11.5px; color: #0284c7; background: #f0f9ff; border: 1px solid #bae6fd; padding: 4px 8px; border-radius: 6px; margin-top: 4px;"><strong>🌿 Varieties:</strong> ${it.varieties.join(', ')}</div>`;
    }

    return `
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9;">
          <div style="font-weight: 700; color: #0f172a; font-size: 13.5px;">${it.name || 'Product'}</div>
          <div style="font-size: 11.5px; color: #64748b; margin-top: 2px;">Weight / Pack: <strong>${it.weight || 'Standard'}</strong></div>
          ${varsHtml}
        </td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; text-align: center; font-weight: 700; color: #334155;">
          ${it.qty || 1}
        </td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #475569;">
          ₹${it.price || 0}
        </td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 800; color: #047857;">
          ₹${(it.price || 0) * (it.qty || 1)}
        </td>
      </tr>
    `;
  }).join('') || '<tr><td colspan="4" style="text-align: center; color: #64748b; padding: 16px;">No items recorded in this cart</td></tr>';

  if (content) {
    content.innerHTML = `
      <!-- Top Overview Row -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px; margin-bottom: 20px;">
        <!-- Customer Profile Card -->
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
          <div style="font-size: 11px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
            👤 Customer Information
          </div>
          <div style="font-size: 16px; font-weight: 800; color: #0f172a;">${cust.name || 'Anonymous Guest'}</div>
          <div style="font-size: 13.5px; color: #1e40af; margin-top: 4px; font-weight: 600;">
            📞 <a href="${callUrl}" style="color: inherit; text-decoration: none;">${cust.phone || 'No phone'}</a>
          </div>
          <div style="font-size: 12.5px; color: #64748b; margin-top: 3px;">
            ✉️ ${cust.email || 'No email provided'}
          </div>
          <div style="margin-top: 10px; padding-top: 8px; border-top: 1px dashed #cbd5e1; font-size: 12px; color: #334155; line-height: 1.45;">
            <strong>📍 Shipping Address:</strong><br>
            ${[cust.address, cust.landmark, cust.city, cust.state, cust.pincode].filter(Boolean).join(', ') || 'Address not provided'}
          </div>
        </div>

        <!-- Checkout Status & Timing Card -->
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
          <div style="font-size: 11px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
            ⏱️ Checkout Activity &amp; Status
          </div>
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
            ${isRecovered
        ? `<span style="background: #dcfce7; color: #15803d; font-size: 12px; font-weight: 800; padding: 4px 10px; border-radius: 6px; display: inline-flex; align-items: center; gap: 4px;">✅ Recovered</span>`
        : `<span style="background: #ffedd5; color: #c2410c; font-size: 12px; font-weight: 800; padding: 4px 10px; border-radius: 6px; display: inline-flex; align-items: center; gap: 4px;">⚠️ Unpaid / Abandoned</span>`
      }
            <span style="font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; background: #e0f2fe; color: #0369a1;">
              ${item.paymentMethod || 'Prepaid'}
            </span>
          </div>
          <div style="font-size: 12.5px; color: #334155; margin-top: 6px;">
            <strong>Checkout Time:</strong> ${item.checkoutTimeIST || item.createdAt || 'N/A'}
          </div>
          ${item.razorpayOrderId ? `
            <div style="font-size: 11.5px; color: #64748b; font-family: monospace; margin-top: 4px;">
              Gateway Order: ${item.razorpayOrderId}
            </div>
          ` : ''}
          ${item.recoveredOrderId ? `
            <div style="font-size: 12.5px; color: #15803d; font-weight: 700; margin-top: 6px;">
              Converted Order: #${item.recoveredOrderId}
            </div>
          ` : ''}
          ${item.notes ? `
            <div style="margin-top: 10px; background: #fef3c7; border: 1px solid #fde68a; border-radius: 6px; padding: 6px 10px; font-size: 12px; color: #92400e;">
              <strong>📝 Internal Note:</strong> "${item.notes}"
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Items Table -->
      <div style="border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; margin-bottom: 16px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <thead>
            <tr style="background: #f1f5f9; text-align: left; font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase;">
              <th style="padding: 10px 12px;">Item &amp; Selected Varieties</th>
              <th style="padding: 10px 12px; text-align: center;">Qty</th>
              <th style="padding: 10px 12px; text-align: right;">Unit Price</th>
              <th style="padding: 10px 12px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
      </div>

      <!-- Financials Breakdown Card -->
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 18px; margin-left: auto; max-width: 320px;">
        <div style="display: flex; justify-content: space-between; font-size: 13px; color: #475569; margin-bottom: 6px;">
          <span>Subtotal:</span>
          <strong>₹${item.subtotal || 0}</strong>
        </div>
        ${item.discount > 0 ? `
          <div style="display: flex; justify-content: space-between; font-size: 13px; color: #16a34a; margin-bottom: 6px;">
            <span>Discount ${item.appliedCoupon ? `(${item.appliedCoupon})` : ''}:</span>
            <strong>-₹${item.discount}</strong>
          </div>
        ` : ''}
        <div style="display: flex; justify-content: space-between; font-size: 13px; color: #475569; margin-bottom: 8px;">
          <span>Delivery / Shipping:</span>
          <strong>₹${item.deliveryFee || 0}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 16px; font-weight: 800; color: #047857; border-top: 1px dashed #cbd5e1; padding-top: 8px;">
          <span>Cart Total:</span>
          <span>₹${(item.totalAmount || 0).toLocaleString('en-IN')}</span>
        </div>
      </div>
    `;
  }

  if (footer) {
    footer.innerHTML = `
      <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
        ${cleanPhone ? `
          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn-admin" style="background: #25d366; color: #fff; padding: 7px 14px; border-radius: 8px; font-size: 12.5px; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
            💬 WhatsApp Chat
          </a>
          <a href="${callUrl}" class="btn-admin" style="background: #3b82f6; color: #fff; padding: 7px 14px; border-radius: 8px; font-size: 12.5px; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
            📞 Call Customer
          </a>
        ` : ''}
        <button type="button" onclick="handleEditAbandonedNotes('${item.id}', '${(item.notes || "").replace(/'/g, "\\'")}')" class="btn-admin btn-admin-outline" style="font-size: 12.5px; padding: 7px 12px;">
          📝 Add Note
        </button>
      </div>

      <div style="display: flex; gap: 10px; align-items: center;">
        <button type="button" class="btn-admin btn-admin-outline" onclick="closeAbandonedDetailModal()">Close</button>
        <button type="button" class="btn-admin btn-admin-primary" style="background: #16a34a; border-color: #16a34a; font-weight: 700; font-size: 13px; display: inline-flex; align-items: center; gap: 6px;" onclick="closeAbandonedDetailModal(); openConvertWhatsappModal('${item.id}');">
          💬 Convert to WhatsApp Order
        </button>
      </div>
    `;
  }

  if (modal) modal.style.display = 'flex';
}
window.openAbandonedDetailModal = openAbandonedDetailModal;

function closeAbandonedDetailModal() {
  const modal = document.getElementById('abandonedDetailModal');
  if (modal) modal.style.display = 'none';
}
window.closeAbandonedDetailModal = closeAbandonedDetailModal;


// =========================================================================
// DAILY WEBSITE VISITOR & META AD ANALYTICS
// =========================================================================
async function loadVisitorAnalytics() {
  const container = document.getElementById('tab-analytics');
  if (!container) return;

  try {
    const data = await Api.getVisitorAnalytics();
    if (!data) return;

    // Update KPI Cards
    const todayVisitorsEl = document.getElementById('analyticsTodayVisitors');
    if (todayVisitorsEl) todayVisitorsEl.textContent = (data.todayTotalVisitors || 0).toLocaleString('en-IN');

    const todayViewsSubEl = document.getElementById('analyticsTodayViewsSub');
    if (todayViewsSubEl) todayViewsSubEl.textContent = `${(data.todayPageViews || 0).toLocaleString('en-IN')} total pageviews today`;

    const metaVisitorsEl = document.getElementById('analyticsMetaAdVisitors');
    if (metaVisitorsEl) metaVisitorsEl.textContent = (data.todayMetaAdVisitors || 0).toLocaleString('en-IN');

    const directVisitorsEl = document.getElementById('analyticsDirectVisitors');
    if (directVisitorsEl) directVisitorsEl.textContent = ((data.todayDirectVisitors || 0) + (data.todayOrganicVisitors || 0)).toLocaleString('en-IN');

    const deviceEl = document.getElementById('analyticsDeviceBreakdown');
    if (deviceEl) {
      const mob = data.mobileCount || 0;
      const dsk = data.desktopCount || 0;
      const total = mob + dsk;
      const mobPct = total > 0 ? Math.round((mob / total) * 100) : 0;
      const dskPct = total > 0 ? (100 - mobPct) : 0;
      deviceEl.textContent = `${mobPct}% Mobile`;
      const deviceSubEl = document.getElementById('analyticsDeviceSub');
      if (deviceSubEl) deviceSubEl.textContent = `${mob} Mobile · ${dsk} Desktop (${dskPct}%)`;
    }

    const updatedEl = document.getElementById('analyticsLastUpdated');
    if (updatedEl) {
      const now = new Date();
      updatedEl.textContent = `Live IST ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    }

    const sidebarBadge = document.getElementById('sidebarVisitorsBadge');
    if (sidebarBadge) {
      sidebarBadge.textContent = `${data.todayTotalVisitors || 0} TODAY`;
    }

    // Render Past 7 Days Table
    const trendTbody = document.getElementById('analyticsTrendTableBody');
    if (trendTbody && Array.isArray(data.past7Days)) {
      trendTbody.innerHTML = data.past7Days.map(d => {
        const isToday = d.date === data.todayDate;
        return `
          <tr style="${isToday ? 'background: #f0fdf4; font-weight: 700;' : ''}">
            <td>${d.date} ${isToday ? '<span style="color:#16a34a; font-size:11px;">(Today)</span>' : ''}</td>
            <td><strong style="color: #1d4ed8;">${d.totalVisitors}</strong></td>
            <td><span class="badge" style="background:#fdf2f8; color:#be185d; border:1px solid #fbcfe8;">${d.metaAdVisitors} Ads</span></td>
            <td>${Math.max(0, d.totalVisitors - d.metaAdVisitors)}</td>
            <td>${d.pageViews}</td>
          </tr>
        `;
      }).join('');
    }


    // Render Top Cities Table
    const topCitiesTbody = document.getElementById('analyticsTopCitiesTableBody');
    if (topCitiesTbody && Array.isArray(data.topCities)) {
      const totalVisitors = data.todayTotalVisitors || 1;
      topCitiesTbody.innerHTML = data.topCities.length > 0 ? data.topCities.map(c => {
        const share = Math.round((c.count / totalVisitors) * 100);
        return `
          <tr>
            <td>
              <div style="font-weight: 700; color: #1e3a8a; display: flex; align-items: center; gap: 6px;">
                <span>📍</span>
                <span>${c.city}</span>
              </div>
            </td>
            <td><strong>${c.count}</strong></td>
            <td>
              <div style="display: flex; align-items: center; gap: 6px;">
                <div style="flex: 1; height: 6px; background: #e2e8f0; border-radius: 3px; overflow: hidden; min-width: 40px;">
                  <div style="width: ${Math.min(100, share)}%; height: 100%; background: #10b981;"></div>
                </div>
                <span style="font-size: 11px; font-weight: 700; color: #047857;">${share}%</span>
              </div>
            </td>
          </tr>
        `;
      }).join('') : '<tr><td colspan="3" style="text-align:center; color:var(--admin-muted);">No city data recorded yet today.</td></tr>';
    }

    // Render Top Pages Table
    const topPagesTbody = document.getElementById('analyticsTopPagesTableBody');
    if (topPagesTbody && Array.isArray(data.topPages)) {
      const totalViews = data.todayPageViews || 1;
      topPagesTbody.innerHTML = data.topPages.length > 0 ? data.topPages.map(p => {
        const share = Math.round((p.views / totalViews) * 100);
        let label = p.path;
        if (label === '/' || label === '/index.html') label = '🏠 Storefront Homepage';
        else if (label.includes('product.html')) label = '🍱 4-in-1 Combo / Product Page';
        else if (label.includes('catalog.html')) label = '🛍️ Catalog / Category Page';
        else if (label.includes('cart.html')) label = '🛒 Shopping Cart';
        else if (label.includes('checkout.html')) label = '💳 Checkout Page';

        return `
          <tr>
            <td>
              <div style="font-weight: 600;">${label}</div>
              <div style="font-size: 11px; color: var(--admin-muted); font-family: monospace;">${p.path}</div>
            </td>
            <td><strong>${p.views}</strong></td>
            <td>
              <div style="display: flex; align-items: center; gap: 6px;">
                <div style="flex: 1; height: 6px; background: #e2e8f0; border-radius: 3px; overflow: hidden; min-width: 40px;">
                  <div style="width: ${share}%; height: 100%; background: #3b82f6;"></div>
                </div>
                <span style="font-size: 11px; font-weight: 700;">${share}%</span>
              </div>
            </td>
          </tr>
        `;
      }).join('') : '<tr><td colspan="3" style="text-align:center; color:var(--admin-muted);">No pageviews recorded yet today.</td></tr>';
    }

    // Render Recent Live Visitors Feed
    const recentTbody = document.getElementById('analyticsRecentTableBody');
    if (recentTbody && Array.isArray(data.recentVisits)) {
      recentTbody.innerHTML = data.recentVisits.length > 0 ? data.recentVisits.map(v => {
        let sourceBadge = '<span class="badge" style="background:#e0f2fe; color:#0369a1;">Direct</span>';
        if (v.source === 'meta_ad') {
          sourceBadge = '<span class="badge" style="background:#fdf2f8; color:#be185d; border:1px solid #fbcfe8;">📱 Meta Ad</span>';
        } else if (v.source === 'organic_search') {
          sourceBadge = '<span class="badge" style="background:#f0fdf4; color:#15803d; border:1px solid #bbf7d0;">🔍 Google Search</span>';
        } else if (v.source === 'referral') {
          sourceBadge = '<span class="badge" style="background:#fefce8; color:#a16207;">🌐 Referral</span>';
        }

        const deviceIcon = v.device === 'Mobile' ? '📱 Mobile' : '💻 Desktop';
        const locationText = v.city ? (v.state && v.state !== v.city ? `📍 ${v.city}, ${v.state}` : `📍 ${v.city}`) : '📍 Tamil Nadu';
        return `
          <tr>
            <td><small style="color:var(--admin-muted); font-size:11.5px;">${v.timeIST || 'Just now'}</small></td>
            <td><small style="font-weight:600; color:#1e3a8a;">${locationText}</small></td>
            <td>${sourceBadge}</td>
            <td><small>${deviceIcon}</small></td>
            <td><code style="font-size:11px;">${v.path || '/'}</code></td>
            <td><small style="color:var(--admin-muted);">${v.utmCampaign || (v.source === 'meta_ad' ? 'Instagram/FB Ad' : '—')}</small></td>
          </tr>
        `;
      }).join('') : '<tr><td colspan="6" style="text-align:center; color:var(--admin-muted);">Waiting for website visitors...</td></tr>';
    }
  } catch (err) {
    console.warn('[loadVisitorAnalytics] Error:', err);
  }
}
window.loadVisitorAnalytics = loadVisitorAnalytics;


// ==============================================================================
// FREE SHIPPING & LOGISTICS AUTOMATION LOGIC (MULTI-RULE CRUD)
// ==============================================================================

async function renderFreeShippingRules() {
  if (!AdminState.shippingRules || !Array.isArray(AdminState.shippingRules)) {
    try {
      const data = await Api.getShippingRules();
      AdminState.shippingRules = Array.isArray(data) ? data : [data];
    } catch (e) {
      AdminState.shippingRules = [{
        id: 'rule-default-combo',
        name: 'Tamil Nadu 4-in-1 Combo Free Delivery',
        enabled: true,
        mode: 'SPECIFIC_PRODUCT',
        minOrderAmount: 400,
        allowCouponsWithFreeShipping: false,
        eligibleProductIds: ['prod-1793427672604', 'prod-combos-4in1'],
        stateScope: 'Tamil Nadu',
        applyToTamilNaduOnly: true,
        bannerText: '🚚 FREE Delivery across Tamil Nadu on 4-in-1 Combo!'
      }];
    }
  }

  renderFreeShippingRulesTable();
  renderFreeShippingProductsChecklist();

  // If not editing, set defaults
  const editingId = document.getElementById('editingFreeShippingRuleId')?.value;
  if (!editingId) {
    const modeSelect = document.getElementById('fsRuleMode');
    onFreeShippingModeChange(modeSelect ? modeSelect.value : 'SPECIFIC_PRODUCT');
  }
}

function renderFreeShippingRulesTable() {
  const tbody = document.getElementById('fsRulesTableBody');
  const countBadge = document.getElementById('fsRulesCountBadge');
  if (!tbody) return;

  const rules = Array.isArray(AdminState.shippingRules) ? AdminState.shippingRules : [];
  if (countBadge) countBadge.textContent = `${rules.length} Rule${rules.length === 1 ? '' : 's'}`;

  if (rules.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 24px; color: var(--admin-muted);">No free shipping rules configured yet. Click "+ Create Free Shipping Rule" above.</td></tr>';
    return;
  }

  tbody.innerHTML = rules.map(rule => {
    let modeLabel = '';
    let modeBadge = '';
    if (rule.mode === 'SPECIFIC_PRODUCT') {
      modeLabel = 'Specific Product(s)';
      modeBadge = 'background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;';
    } else if (rule.mode === 'CART_AMOUNT') {
      modeLabel = 'Cart Amount';
      modeBadge = 'background: #fdf4ff; color: #9333ea; border: 1px solid #f0abfc;';
    } else if (rule.mode === 'ALL_INDIA') {
      modeLabel = 'All Over India';
      modeBadge = 'background: #eef2ff; color: #4338ca; border: 1px solid #c7d2fe;';
    } else {
      modeLabel = rule.mode || 'Standard';
      modeBadge = 'background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;';
    }

    let conditionText = '';
    if (rule.mode === 'SPECIFIC_PRODUCT') {
      const pCount = (rule.eligibleProductIds || []).length;
      conditionText = `🍱 ${pCount} Product${pCount === 1 ? '' : 's'} Selected`;
    } else {
      conditionText = `🛒 Order subtotal ${rule.minOrderAmount ? '₹' + rule.minOrderAmount + '+' : 'Free Always'}`;
    }

    const scopeText = rule.stateScope === 'ALL' ? '🌐 All India' : `📍 ${rule.stateScope || 'Tamil Nadu'}`;
    const allowCouponText = rule.allowCouponsWithFreeShipping ? '✅ Yes' : '❌ No';
    const isActive = rule.enabled !== false;
    const fee = (rule.shippingFee !== undefined && rule.shippingFee !== null) ? Number(rule.shippingFee) : 0;
    const feeBadge = fee === 0
      ? '<span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11.5px; font-weight: 700; background: #dcfce7; color: #166534; border: 1px solid #bbf7d0;">🟢 Free (₹0)</span>'
      : `<span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11.5px; font-weight: 700; background: #fef3c7; color: #b45309; border: 1px solid #fde68a;">🏷️ ₹${fee} Flat</span>`;

    return `
      <tr>
        <td>
          <strong style="color: #0f172a; font-size: 13.5px;">${rule.name || 'Free Shipping Offer'}</strong>
          ${rule.bannerText ? `<div style="font-size: 11px; color: var(--admin-muted); max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${rule.bannerText}</div>` : ''}
        </td>
        <td>
          <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 700; ${modeBadge}">
            ${modeLabel}
          </span>
        </td>
        <td>
          <span style="font-weight: 600; font-size: 12.5px; color: #334155;">${scopeText}</span>
        </td>
        <td>
          <span style="font-size: 12.5px; font-weight: 600; color: #0284c7;">${conditionText}</span>
        </td>
        <td>
          ${feeBadge}
        </td>
        <td>
          <span style="font-size: 12px; font-weight: 600;">${allowCouponText}</span>
        </td>
        <td>
          <span style="display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 700; background: ${isActive ? '#dbeafe' : '#f1f5f9'}; color: ${isActive ? '#1d4ed8' : '#64748b'};">
            ${isActive ? 'Active' : 'Inactive'}
          </span>
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 4px 10px; font-size: 12px; margin-right: 6px;" onclick="editFreeShippingRule('${rule.id}')">
            ✏️ Edit
          </button>
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 4px 8px; font-size: 12px; color: var(--admin-red);" onclick="deleteFreeShippingRule('${rule.id}')">
            🗑️ Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function onFreeShippingModeChange(mode) {
  const minGroup = document.getElementById('fsMinAmountGroup');
  const minStar = document.getElementById('fsMinAmountReqStar');
  const prodGroup = document.getElementById('fsProductsSelectorGroup');
  const scopeSelect = document.getElementById('fsStateScope');

  if (mode === 'SPECIFIC_PRODUCT') {
    if (minGroup) minGroup.style.display = 'none';
    if (prodGroup) prodGroup.style.display = 'block';
    if (scopeSelect && scopeSelect.value === 'ALL') scopeSelect.value = 'Tamil Nadu';
  } else if (mode === 'CART_AMOUNT') {
    if (minGroup) minGroup.style.display = 'block';
    if (minStar) minStar.style.display = 'inline';
    if (prodGroup) prodGroup.style.display = 'none';
  } else if (mode === 'ALL_INDIA') {
    if (minGroup) minGroup.style.display = 'block';
    if (minStar) minStar.style.display = 'inline';
    if (prodGroup) prodGroup.style.display = 'none';
    if (scopeSelect) scopeSelect.value = 'ALL';
  }
}

function startNewFreeShippingRuleMode() {
  document.getElementById('editingFreeShippingRuleId').value = '';
  document.getElementById('fsFormHeaderTitle').innerHTML = '🚚 ➕ Create Free Shipping Rule';
  document.getElementById('saveFreeShippingBtn').textContent = '💾 Save Free Shipping Rule';
  document.getElementById('cancelFsRuleEditBtn').style.display = 'none';

  document.getElementById('fsRuleName').value = '';
  document.getElementById('fsRuleMode').value = 'SPECIFIC_PRODUCT';
  document.getElementById('fsStateScope').value = 'Tamil Nadu';
  document.getElementById('fsMinOrderAmount').value = '400';
  const newFeeInput = document.getElementById('fsShippingFee');
  if (newFeeInput) newFeeInput.value = '0';
  document.getElementById('fsRuleEnabled').value = 'true';
  document.getElementById('fsAllowCoupons').value = 'false';
  document.getElementById('fsBannerText').value = '';

  selectAllFreeShippingProducts(false);
  onFreeShippingModeChange('SPECIFIC_PRODUCT');

  const panel = document.getElementById('freeShippingRulesPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth' });
}

function cancelFreeShippingRuleEdit() {
  startNewFreeShippingRuleMode();
}

function editFreeShippingRule(ruleId) {
  const rules = Array.isArray(AdminState.shippingRules) ? AdminState.shippingRules : [];
  const rule = rules.find(r => r.id === ruleId);
  if (!rule) return;

  document.getElementById('editingFreeShippingRuleId').value = rule.id;
  document.getElementById('fsFormHeaderTitle').innerHTML = `🚚 ✏️ Edit Rule: <span style="color: var(--admin-blue);">${rule.name || 'Free Shipping'}</span>`;
  document.getElementById('saveFreeShippingBtn').textContent = '💾 Update Rule Changes';
  document.getElementById('cancelFsRuleEditBtn').style.display = 'inline-flex';

  document.getElementById('fsRuleName').value = rule.name || '';
  document.getElementById('fsRuleMode').value = rule.mode || 'SPECIFIC_PRODUCT';
  document.getElementById('fsStateScope').value = rule.stateScope || (rule.applyToTamilNaduOnly ? 'Tamil Nadu' : 'ALL');
  document.getElementById('fsMinOrderAmount').value = rule.minOrderAmount !== undefined ? rule.minOrderAmount : 400;
  const editFeeInput = document.getElementById('fsShippingFee');
  if (editFeeInput) editFeeInput.value = (rule.shippingFee !== undefined && rule.shippingFee !== null) ? rule.shippingFee : 0;
  document.getElementById('fsRuleEnabled').value = rule.enabled !== false ? 'true' : 'false';
  document.getElementById('fsAllowCoupons').value = rule.allowCouponsWithFreeShipping ? 'true' : 'false';
  document.getElementById('fsBannerText').value = rule.bannerText || '';

  // Select checkboxes
  const selectedSet = new Set(rule.eligibleProductIds || []);
  document.querySelectorAll('input[name="fsEligibleProduct"]').forEach(cb => {
    cb.checked = selectedSet.has(cb.value);
  });

  onFreeShippingModeChange(rule.mode || 'SPECIFIC_PRODUCT');

  const panel = document.getElementById('freeShippingRulesPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth' });
}

function deleteFreeShippingRule(ruleId) {
  const rules = Array.isArray(AdminState.shippingRules) ? AdminState.shippingRules : [];
  const rule = rules.find(r => r.id === ruleId);
  const name = rule ? (rule.name || 'this rule') : 'this rule';

  showDeleteModal({
    title: '🗑️ Delete Free Shipping Rule',
    message: `Are you sure you want to permanently delete the rule <strong>"${name}"</strong>?`,
    onConfirm: async () => {
      await Api.deleteShippingRule(ruleId);
      AdminState.shippingRules = (AdminState.shippingRules || []).filter(r => r.id !== ruleId);
      renderFreeShippingRulesTable();
      renderShippingSettings();
      showAdminToast('🗑️ Free shipping rule deleted successfully.');
    }
  });
}

function renderFreeShippingProductsChecklist() {
  const container = document.getElementById('fsProductsChecklist');
  if (!container) return;

  const products = AdminState.products || [];
  const editingId = document.getElementById('editingFreeShippingRuleId')?.value;
  const currentRule = editingId ? (AdminState.shippingRules || []).find(r => r.id === editingId) : null;
  const selectedIds = new Set(currentRule ? (currentRule.eligibleProductIds || []) : []);

  if (products.length === 0) {
    container.innerHTML = '<div style="color: #64748b; font-size: 12px; grid-column: 1 / -1;">No products found in catalog. Create products first.</div>';
    return;
  }

  container.innerHTML = products.map(p => {
    const isChecked = selectedIds.has(p.id);
    const price = p.price !== undefined && p.price !== null ? p.price : (p.sizes && p.sizes[0] ? p.sizes[0].price : (p.weights && p.weights[0] ? p.weights[0].price : ''));
    const priceDisplay = price ? `(₹${price})` : '';
    return `
      <label style="display: flex; align-items: center; gap: 8px; font-size: 12.5px; background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 10px; cursor: pointer;">
        <input type="checkbox" name="fsEligibleProduct" value="${p.id}" ${isChecked ? 'checked' : ''} style="accent-color: var(--admin-blue); width: 16px; height: 16px;">
        <span style="font-weight: 600; color: #1e293b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${p.name}">
          ${p.name} <small style="color: var(--admin-blue); font-weight: 700;">${priceDisplay}</small>
        </span>
      </label>
    `;
  }).join('');
}

function selectAllFreeShippingProducts(selectAll) {
  const checkboxes = document.querySelectorAll('input[name="fsEligibleProduct"]');
  checkboxes.forEach(cb => { cb.checked = !!selectAll; });
}

async function handleFreeShippingRulesSubmit(event) {
  if (event) event.preventDefault();

  const editingId = document.getElementById('editingFreeShippingRuleId')?.value;
  const name = document.getElementById('fsRuleName')?.value?.trim() || '';
  const mode = document.getElementById('fsRuleMode')?.value || 'SPECIFIC_PRODUCT';
  const stateScope = document.getElementById('fsStateScope')?.value || 'ALL';
  const minOrderAmount = parseFloat(document.getElementById('fsMinOrderAmount')?.value || '0');
  const shippingFeeVal = parseFloat(document.getElementById('fsShippingFee')?.value || '0');
  const shippingFee = isNaN(shippingFeeVal) || shippingFeeVal < 0 ? 0 : shippingFeeVal;
  const enabled = document.getElementById('fsRuleEnabled')?.value === 'true';
  const allowCouponsWithFreeShipping = document.getElementById('fsAllowCoupons')?.value === 'true';
  const bannerText = document.getElementById('fsBannerText')?.value?.trim() || '';

  const checkedProductIds = [];
  document.querySelectorAll('input[name="fsEligibleProduct"]:checked').forEach(cb => {
    checkedProductIds.push(cb.value);
  });

  const ruleData = {
    id: editingId || ('rule-' + SystemTime()),
    name: name || (mode === 'SPECIFIC_PRODUCT' ? 'Product Delivery Offer' : (mode === 'ALL_INDIA' ? 'All-India Delivery Offer' : 'Cart Delivery Offer')),
    mode,
    stateScope,
    minOrderAmount: (mode === 'SPECIFIC_PRODUCT' ? 0 : minOrderAmount),
    shippingFee,
    enabled,
    allowCouponsWithFreeShipping,
    eligibleProductIds: checkedProductIds,
    applyToTamilNaduOnly: stateScope === 'Tamil Nadu' || stateScope === 'Puducherry',
    bannerText
  };

  const saveBtn = document.getElementById('saveFreeShippingBtn');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
  }

  try {
    const saved = await Api.saveShippingRule(ruleData);
    if (!Array.isArray(AdminState.shippingRules)) AdminState.shippingRules = [];
    const idx = AdminState.shippingRules.findIndex(r => r.id === saved.id);
    if (idx >= 0) {
      AdminState.shippingRules[idx] = saved;
    } else {
      AdminState.shippingRules.unshift(saved);
    }

    const ind = document.getElementById('fsSaveIndicator');
    if (ind) {
      ind.style.display = 'inline';
      setTimeout(() => { ind.style.display = 'none'; }, 3000);
    }
    showAdminToast('✅ Free Shipping rule saved successfully!');
    renderFreeShippingRulesTable();
    renderShippingSettings();
    startNewFreeShippingRuleMode();
  } catch (err) {
    console.error('[FreeShippingRules] Save error:', err);
    showAdminToast('❌ Failed to save Free Shipping rule: ' + err.message);
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = '💾 Save Free Shipping Rule';
    }
  }
}

function SystemTime() {
  return Date.now();
}

window.renderFreeShippingRules = renderFreeShippingRules;
window.startNewFreeShippingRuleMode = startNewFreeShippingRuleMode;
window.cancelFreeShippingRuleEdit = cancelFreeShippingRuleEdit;
window.editFreeShippingRule = editFreeShippingRule;
window.deleteFreeShippingRule = deleteFreeShippingRule;
window.onFreeShippingModeChange = onFreeShippingModeChange;
window.selectAllFreeShippingProducts = selectAllFreeShippingProducts;
window.handleFreeShippingRulesSubmit = handleFreeShippingRulesSubmit;


// ==================== WHATSAPP INVOICE & EMAIL RECEIPT HELPERS ====================
function generateOrderWhatsappInvoiceText(order) {
  if (!order) return '';
  const cust = order.customer || {};
  const isCod = (order.paymentMethod || '').toUpperCase() === 'COD';
  const subtotal = order.subtotal || order.items?.reduce((sum, item) => sum + (item.price * item.qty), 0) || order.totalAmount;
  const discount = order.discount || 0;
  const delivery = order.deliveryFee !== undefined ? order.deliveryFee : (isCod ? 100 : 40);
  const total = order.totalAmount || Math.max(0, (subtotal + delivery) - discount);
  const amountPaid = order.amountPaid !== undefined ? order.amountPaid : (isCod ? 100 : total);
  const balanceDue = order.balanceDue !== undefined ? order.balanceDue : (isCod ? Math.max(0, total - 100) : 0);
  const courierCollect = order.courierCollectionAmount !== undefined ? order.courierCollectionAmount : balanceDue;
  const shippingState = order.shippingState || cust.state || 'Tamil Nadu';
  const istTime = order.orderTimeIST || (order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : `${order.date || 'Today'} IST`);

  const itemsLines = (order.items || []).map((it, idx) => {
    let line = `${idx + 1}. *${it.name}* (${it.weight || 'Standard'}) × ${it.qty} = ₹${(it.price || 0) * (it.qty || 1)}`;
    const varieties = it.selectedVarieties || it.varieties || [];
    if (varieties.length > 0) {
      line += `\n   🌿 Varieties: ${varieties.join(', ')}`;
    }
    return line;
  }).join('\n');

  let text = `🌿 *KidsandCloud - ORDER INVOICE* 🌿\n`;
  text += `-----------------------------------------\n`;
  text += `*Order ID:* #${order.id}\n`;
  text += `*Date:* ${istTime}\n`;
  text += `*Payment Method:* ${isCod ? 'Cash on Delivery (Advance Paid)' : 'Online Payment (Prepaid)'}\n`;
  text += `*Payment Status:* ${order.paymentStatus || (isCod ? 'Partially Paid' : 'Paid')}\n\n`;

  text += `👤 *CUSTOMER DETAILS:*\n`;
  text += `*Name:* ${cust.name || 'Valued Customer'}\n`;
  text += `*Phone:* ${cust.phone || 'N/A'}\n`;
  if (cust.email && cust.email.trim()) {
    text += `*Email:* ${cust.email.trim()}\n`;
  }
  text += `📍 *Delivery Address:*\n${cust.address || ''}, ${cust.city || ''}, ${shippingState} - ${cust.pincode || ''}\n\n`;

  text += `📦 *ORDERED ITEMS:*\n`;
  text += `${itemsLines || 'No items listed'}\n\n`;

  text += `-----------------------------------------\n`;
  text += `*Subtotal:* ₹${subtotal}\n`;
  if (discount > 0) {
    text += `*Discount (${order.appliedCoupon || 'Offer'}):* -₹${discount}\n`;
  }
  text += `*Delivery Fee:* ${delivery === 0 ? 'FREE Delivery' : '₹' + delivery}\n`;
  text += `*Total Amount:* ₹${total}\n`;
  text += `-----------------------------------------\n`;
  text += `*Amount Paid Online:* ₹${amountPaid}\n`;
  if (isCod && (balanceDue > 0 || courierCollect > 0)) {
    text += `*Remaining Courier Balance Due:* ₹${balanceDue || courierCollect} (To be paid in cash upon delivery)\n`;
  }
  text += `-----------------------------------------\n`;

  if (order.tracking && order.tracking.trackingNumber) {
    text += `🚚 *Courier Partner:* ${order.tracking.carrier || 'Standard Courier'}\n`;
    text += `📦 *Tracking Number:* ${order.tracking.trackingNumber}\n`;
  }

  text += `🔗 *Live Order Tracking:* https://kidsandcloud.shop/track-order.html?orderId=${order.id}\n\n`;
  text += `Thank you for choosing KidsandCloud! Traditional stone-ground goodness delivered to your doorstep. 🙏\n`;
  text += `Support & Queries: +91 6381901047`;

  return text;
}

function sendOrderWhatsappInvoice(orderId) {
  const ord = (AdminState.orders || []).find(o => o.id === orderId);
  if (!ord) {
    showAdminToast('Order not found', 'error');
    return;
  }
  const cust = ord.customer || {};
  const cleanPhone = (cust.phone || '').replace(/[^0-9]/g, '');
  if (!cleanPhone) {
    showAdminToast('No customer phone number available for this order', 'error');
    return;
  }
  const waPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
  const invoiceText = generateOrderWhatsappInvoiceText(ord);
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(invoiceText)}`;
  window.open(waUrl, '_blank');
}

function generateOrderWhatsappShipmentText(order) {
  if (!order) return '';
  const cust = order.customer || {};
  const trk = order.tracking || {};
  const isCod = (order.paymentMethod || '').toUpperCase() === 'COD';
  const subtotal = order.subtotal || order.items?.reduce((sum, item) => sum + (item.price * item.qty), 0) || order.totalAmount;
  const discount = order.discount || 0;
  const delivery = order.deliveryFee !== undefined ? order.deliveryFee : (isCod ? 100 : 40);
  const total = order.totalAmount || Math.max(0, (subtotal + delivery) - discount);
  const balanceDue = order.balanceDue !== undefined ? order.balanceDue : (isCod ? Math.max(0, total - 100) : 0);
  const courierCollect = order.courierCollectionAmount !== undefined ? order.courierCollectionAmount : balanceDue;
  const shippingState = order.shippingState || cust.state || 'Tamil Nadu';

  const carrier = trk.carrier || trk.courierName || 'Franch Express Courier';
  const trackingNumber = trk.trackingNumber || 'N/A';
  const trackingUrl = trk.trackingUrl || '';
  const estDelivery = trk.estimatedDelivery || 'Within 2-4 business days';

  const itemsLines = (order.items || []).map((it, idx) => {
    let line = `${idx + 1}. *${it.name}* (${it.weight || 'Standard'}) × ${it.qty} = ₹${(it.price || 0) * (it.qty || 1)}`;
    const varieties = it.selectedVarieties || it.varieties || [];
    if (varieties.length > 0) {
      line += `\n   🌿 Varieties: ${varieties.join(', ')}`;
    }
    return line;
  }).join('\n');

  let text = `🚚 *KidsandCloud — ORDER DISPATCHED* 📦\n`;
  text += `-----------------------------------------\n`;
  text += `Hello *${cust.name || 'Valued Customer'}*,\n`;
  text += `Your order *#${order.id}* has been carefully packed and handed over for courier delivery!\n\n`;

  text += `📦 *SHIPMENT & COURIER TRACKING:*\n`;
  text += `• *Courier Partner:* ${carrier}\n`;
  text += `• *AWB / Tracking No:* *${trackingNumber}*\n`;
  if (trackingUrl && trackingUrl.trim()) {
    text += `• *Track Shipment Online:* ${trackingUrl.trim()}\n`;
  }
  text += `• *Estimated Delivery:* ${estDelivery}\n`;
  if (trk.notes && trk.notes.trim()) {
    text += `• *Dispatch Notes:* ${trk.notes.trim()}\n`;
  }
  text += `\n`;

  text += `🛒 *ORDERED PRODUCTS:*\n`;
  text += `${itemsLines || 'No items listed'}\n`;
  text += `*Total Amount:* ₹${total}\n`;
  text += `*Payment Method:* ${isCod ? 'Cash on Delivery (Advance Paid)' : 'Online Payment (Prepaid)'}\n`;
  if (isCod && (courierCollect > 0 || balanceDue > 0)) {
    text += `⚠️ *Amount to Pay Courier (Cash):* ₹${courierCollect > 0 ? courierCollect : balanceDue}\n`;
  }
  text += `\n`;

  text += `📍 *DELIVERY ADDRESS:*\n`;
  text += `*Recipient:* ${cust.name || 'Valued Customer'}\n`;
  text += `*Phone:* ${cust.phone || 'N/A'}\n`;
  text += `*Address:* ${cust.address || ''}, ${cust.city || ''}, ${shippingState} - ${cust.pincode || ''}\n`;
  text += `-----------------------------------------\n`;
  text += `🔗 *Live Tracking:* https://kidsandcloud.shop/track-order.html?orderId=${order.id}\n\n`;
  text += `🙏 *Thank you for ordering with KidsandCloud!* For any delivery support, feel free to reply directly to this message or call us at +91 6381901047.`;

  return text;
}

function sendOrderWhatsappShipment(orderId) {
  const ord = (AdminState.orders || []).find(o => o.id === orderId);
  if (!ord) {
    showAdminToast('Order not found', 'error');
    return;
  }
  const trk = ord.tracking || {};
  if (!trk.trackingNumber && !trk.carrier) {
    showAdminToast('Please add shipment tracking details first before sending via WhatsApp.', 'warning');
    return;
  }
  const cust = ord.customer || {};
  const cleanPhone = (cust.phone || '').replace(/[^0-9]/g, '');
  if (!cleanPhone) {
    showAdminToast('No customer phone number available for this order', 'error');
    return;
  }
  const waPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
  const shipmentText = generateOrderWhatsappShipmentText(ord);
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(shipmentText)}`;
  window.open(waUrl, '_blank');
}

window.generateOrderWhatsappShipmentText = generateOrderWhatsappShipmentText;
window.sendOrderWhatsappShipment = sendOrderWhatsappShipment;

async function resendOrderConfirmationEmail(orderId) {
  const ord = (AdminState.orders || []).find(o => o.id === orderId);
  if (!ord) return showAdminToast('Order not found', 'error');

  const custEmail = ord.customer?.email?.trim();
  if (!custEmail || !custEmail.includes('@')) {
    showAdminToast('No customer email provided for this order. Please send invoice via WhatsApp instead.', 'warning');
    return;
  }

  const btn = document.getElementById('btnResendEmailModal');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Sending Email...';
  }

  try {
    const res = await Api.resendConfirmationEmail(orderId);
    if (res && (res.status === 'success' || res.success)) {
      showAdminToast(`Confirmation email dispatched successfully to ${custEmail}! 🚀`, 'success');
      ord.confirmationEmailSent = true;
      if (typeof viewOrderReceipt === 'function' && currentModalOrderId === orderId) {
        viewOrderReceipt(orderId);
      }
    } else {
      showAdminToast(res?.message || 'Failed to dispatch confirmation email', 'error');
    }
  } catch (err) {
    showAdminToast('Error sending email: ' + (err.message || 'Server error'), 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '📨 Resend Confirmation Email';
    }
  }
}

window.generateOrderWhatsappInvoiceText = generateOrderWhatsappInvoiceText;
window.sendOrderWhatsappInvoice = sendOrderWhatsappInvoice;
window.resendOrderConfirmationEmail = resendOrderConfirmationEmail;


// ==================== CASH ON DELIVERY (COD) CONTROL ====================
async function saveAdminCodSetting() {
  const select = document.getElementById('adminCodStatusSelect');
  if (!select) return;
  const enabled = select.value === 'true';
  try {
    updateCodAdminBadgePreview(select.value);
    await Api.setCodEnabled(enabled);
    try {
      const sc = Api.getSiteControlConfig();
      if (sc) {
        sc.codEnabled = enabled;
        localStorage.setItem('ik_site_control', JSON.stringify(sc));
      }
    } catch (e) { }
    showAdminToast(enabled ? '✅ Cash on Delivery is now ENABLED on storefront checkout!' : '🔴 Cash on Delivery is now DISABLED on storefront checkout (Prepaid Only)!', 'success');
  } catch (e) {
    showAdminToast('Failed to save COD setting: ' + e.message, 'error');
  }
}

function updateCodAdminBadgePreview(val) {
  const badge = document.getElementById('codCurrentStatusBadge');
  if (!badge) return;
  const isEn = val === 'true';
  badge.style.background = isEn ? '#dcfce7' : '#fee2e2';
  badge.style.color = isEn ? '#166534' : '#b91c1c';
  badge.style.borderColor = isEn ? '#bbf7d0' : '#fecaca';
  badge.textContent = isEn ? '🟢 COD Active (Enabled)' : '🔴 COD Inactive (Disabled)';
}

window.saveAdminCodSetting = saveAdminCodSetting;
window.updateCodAdminBadgePreview = updateCodAdminBadgePreview;


// ==============================================================================
// MOBILE APK & STANDALONE PWA REAL-TIME ORDER NOTIFICATIONS
// User Requirement: "show order got order id and amount only notofication in apk"
// ==============================================================================

let _orderPollingTimer = null;
let _seenOrderIds = new Set();
let _isMonitoringInitialized = false;

// Audio Chime Alert (Synthesized with Web Audio API - no external file needed)
function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // First bright note (587.33 Hz - D5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    gain1.gain.setValueAtTime(0.25, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Second cheerful chime note (880 Hz - A5)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0.3, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.65);
  } catch (e) { }
}

// Dispatches Native Notification (Strictly Order ID & Amount only)
async function triggerOrderNotification(order) {
  if (!order) return;
  const orderId = order.id || 'N/A';
  const amount = order.totalAmount || 0;

  // Strict user requirement: Notification shows Order ID and Amount only
  const notifTitle = '🎉 Order Got!';
  const notifBody = `Order ID: #${orderId} | Amount: ₹${amount}`;

  // 1. Play audible chime
  playOrderChime();

  // 2. Mobile vibration pattern (2 short pulses on phone)
  if ('vibrate' in navigator) {
    try { navigator.vibrate([250, 100, 250]); } catch (e) { }
  }

  // 3. System / Mobile Notification via Service Worker (works in background & APK)
  const notifOptions = {
    body: notifBody,
    icon: '/assets/images/favicon-192x192.png',
    badge: '/assets/images/favicon-192x192.png',
    tag: `ik-order-${orderId}`,
    renotify: true,
    vibrate: [250, 100, 250],
    data: {
      orderId: orderId,
      url: `/admin.html?openOrderId=${orderId}`
    }
  };

  if ('Notification' in window && Notification.permission === 'granted') {
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(notifTitle, notifOptions);
        } else {
          new Notification(notifTitle, notifOptions);
        }
      } catch (swErr) {
        try { new Notification(notifTitle, notifOptions); } catch (e) { }
      }
    } else {
      try { new Notification(notifTitle, notifOptions); } catch (e) { }
    }
  }

  // 4. In-App Floating Toast
  showAdminToast(`🔔 ${notifTitle}\n${notifBody}`, 'success');
}

// Permission Request & UI Toggle
function checkNotificationPermissionUI() {
  if (!('Notification' in window)) return;
  const perm = Notification.permission;
  const btnMobile = document.getElementById('btnEnableOrderNotifMobile');
  const btnDesktop = document.getElementById('btnEnableOrderNotifDesktop');

  if (perm === 'default') {
    if (btnMobile) btnMobile.style.display = 'inline-flex';
    if (btnDesktop) btnDesktop.style.display = 'inline-flex';
  } else {
    if (btnMobile) btnMobile.style.display = 'none';
    if (btnDesktop) btnDesktop.style.display = 'none';
  }
}

async function requestOrderNotificationPermission() {
  if (!('Notification' in window)) {
    alert('This device does not support native notifications.');
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    checkNotificationPermissionUI();
    if (permission === 'granted') {
      showAdminToast('🔔 Order alerts activated! You will receive notifications for new orders.', 'success');
      // Trigger instant verification alert
      triggerOrderNotification({ id: 'IK-SAMPLE', totalAmount: 499 });
    } else if (permission === 'denied') {
      showAdminToast('Notifications are blocked in your app / browser settings.', 'warning');
    }
  } catch (err) {
    console.warn('Error requesting notification permission:', err);
  }
}

// Real-Time Live Order Monitoring Engine
function initOrderLiveMonitoring() {
  if (_isMonitoringInitialized) return;
  _isMonitoringInitialized = true;

  // 1. Initialize known order IDs from current state or storage
  try {
    const stored = JSON.parse(localStorage.getItem('ik_seen_order_ids') || '[]');
    if (Array.isArray(stored) && stored.length > 0) {
      _seenOrderIds = new Set(stored);
    } else {
      // First run: Seed with all existing orders in AdminState so historical orders don't notify
      const currentIds = (AdminState.orders || []).map(o => o.id);
      _seenOrderIds = new Set(currentIds);
      localStorage.setItem('ik_seen_order_ids', JSON.stringify(Array.from(_seenOrderIds)));
    }
  } catch (e) {
    _seenOrderIds = new Set((AdminState.orders || []).map(o => o.id));
  }

  // 2. Poll every 12 seconds for new orders
  if (_orderPollingTimer) clearInterval(_orderPollingTimer);
  _orderPollingTimer = setInterval(async () => {
    // Only poll when admin is actively logged in
    const isLoggedIn = sessionStorage.getItem('ik_admin_logged_in') === 'true' && Boolean(sessionStorage.getItem('ik_admin_token'));
    if (!isLoggedIn) return;

    try {
      const latestOrders = await Api.getOrders({ forceRefresh: true });
      if (!Array.isArray(latestOrders)) return;

      // Detect brand-new orders
      const newOrders = latestOrders.filter(o => o && o.id && !_seenOrderIds.has(o.id));

      if (newOrders.length > 0) {
        console.log(`[OrderMonitor] ${newOrders.length} new order(s) detected!`);
        for (const ord of newOrders) {
          _seenOrderIds.add(ord.id);
          triggerOrderNotification(ord);
        }

        // Save updated seen list (keep last 300 IDs)
        const trimmed = Array.from(_seenOrderIds).slice(-300);
        _seenOrderIds = new Set(trimmed);
        localStorage.setItem('ik_seen_order_ids', JSON.stringify(trimmed));

        // Update state and refresh UI tables without page reload
        AdminState.orders = latestOrders;
        try { localStorage.setItem('ik_orders', JSON.stringify(latestOrders)); } catch (e) { }
        if (typeof autoEnrichOrders === 'function') autoEnrichOrders();
        if (typeof renderOrdersTable === 'function') renderOrdersTable();
        if (typeof updateStatCards === 'function') updateStatCards();
        if (typeof renderWhatsappOrdersTable === 'function') renderWhatsappOrdersTable();
      }
    } catch (err) {
      // Background poll silently continues
    }
  }, 12000);
}

window.requestOrderNotificationPermission = requestOrderNotificationPermission;
window.checkNotificationPermissionUI = checkNotificationPermissionUI;
window.triggerOrderNotification = triggerOrderNotification;
window.initOrderLiveMonitoring = initOrderLiveMonitoring;
window.playOrderChime = playOrderChime;

// Quick Image Uploader directly from Products Table
async function quickUploadProductImage(event, productId) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const prod = AdminState.products.find(p => p.id === productId);
  if (!prod) return;

  const rawData = await new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result || '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });

  if (!rawData) return;
  let optimized = rawData;
  try {
    if (typeof compressBase64Image === 'function') {
      optimized = await compressBase64Image(rawData, 800, 800, 0.82);
    }
  } catch (e) { }
  prod.image = optimized || rawData;
  prod.imageUrl = prod.image;
  await Api.saveProduct(prod);
  renderProductsTable();
  if (typeof showAdminToast === 'function') {
    showAdminToast(`✅ Product photo updated for "${prod.name}"!`);
  }
}
window.quickUploadProductImage = quickUploadProductImage;