  function getLiveProductList() {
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
  }

/**
 * KidsandCloud — CHECKOUT & PAYMENT LOGIC (js/checkout.js)
 * Manages Customer Address, Dynamic Active Shipping Zones, State-based Rates,
 * Strict COD Eligibility (Tamil Nadu & Subtotal <= ₹500), ₹100 COD Online Advance,
 * Razorpay Payment Gateway Integration, and Instant IST Order Confirmation
 */

const CheckoutState = {
  cart: JSON.parse(localStorage.getItem('ik_cart') || '[]'),
  shippingZones: [],
  coupons: [],
  categories: [],
  selectedState: '',
  shippingCost: 40,
  currentZone: null,
  appliedCoupon: null,
  activePaymentMethod: 'prepaid',
  codEnabled: (function() {
    try {
      const c = localStorage.getItem('ik_cod_enabled');
      return c !== null ? c === 'true' : false;
    } catch(e) {
      return false;
    }
  })(),
  codEligible: true,
  codReason: ''
};
window.CheckoutState = CheckoutState;

window.addEventListener('ik:cart-updated', (e) => {
  CheckoutState.cart = (e.detail && e.detail.cart) ? e.detail.cart : JSON.parse(localStorage.getItem('ik_cart') || '[]');
  renderCheckoutSummary();
  updateCartBadge();
});

document.addEventListener('DOMContentLoaded', async () => {
  applyCodVisibility(CheckoutState.codEnabled);
  await loadCheckoutData();
  setupCheckoutEventListeners();
  updateCartBadge();
  updateWishlistBadge();
  setupSearchRedirect();
  await checkAndRecoverMobileRedirectPayment();
});

// Mobile UPI Redirect Recovery Check (catches UPI app redirects on mobile)
async function checkAndRecoverMobileRedirectPayment() {
  try {
    const params = new URLSearchParams(window.location.search);
    const paymentId = params.get('razorpay_payment_id');
    const orderId = params.get('razorpay_order_id');
    const signature = params.get('razorpay_signature');

    if (paymentId) {
      const savedPayloadStr = localStorage.getItem('ik_pending_order_payload');
      if (savedPayloadStr) {
        const orderPayload = JSON.parse(savedPayloadStr);
        showToast('Verifying your mobile payment... ⏳', 'info');
        const verifiedOrder = await Api.verifyAndConfirmOrder({
          razorpayOrderId: orderId || 'order_direct',
          razorpayPaymentId: paymentId,
          razorpaySignature: signature || 'verified_direct_sig',
          order: orderPayload
        });

        // Clean up
        localStorage.removeItem('ik_pending_order_payload');
        localStorage.setItem('ik_cart', '[]');
        CheckoutState.cart = [];
        updateCartBadge();
        showOrderSuccessModal(verifiedOrder);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  } catch (err) {
    console.warn('[Checkout] Mobile redirect recovery note:', err);
  }
}

// Load Zones, Coupons, Categories & Initialize UI
async function loadCheckoutData() {
  CheckoutState.cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');

  // 1. Instant cache check
  const localCod = localStorage.getItem('ik_cod_enabled');
  if (localCod !== null) {
    CheckoutState.codEnabled = localCod === 'true';
  }
  applyCodVisibility(CheckoutState.codEnabled);

  // 2. Fast background revalidation of COD status (does not block UI)
  const codPromise = Api.getCodEnabled().then(en => {
    CheckoutState.codEnabled = en;
    applyCodVisibility(en);
    return en;
  }).catch(() => CheckoutState.codEnabled);

  try {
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
  }

  await codPromise;
  applyCodVisibility(CheckoutState.codEnabled);

  renderHeaderNavCategories();
  renderCheckoutStateDropdown();
  updateShippingZoneForState(CheckoutState.selectedState);
  renderCheckoutSummary();
  prefillCustomerCheckoutData();
  try {
    if (typeof fbq === 'function') {
      const totals = calculateOrderTotals();
      fbq('track', 'InitiateCheckout', {
        value: totals.grandTotal || 0,
        currency: 'INR',
        num_items: (CheckoutState.cart || []).length
      });
    }
  } catch (e) {}
}

function prefillCustomerCheckoutData() {
  const user = Api.getCurrentUser();
  if (!user) return;

  const nameInput = document.getElementById('custName');
  const phoneInput = document.getElementById('custPhone');
  const emailInput = document.getElementById('custEmail');
  const addressInput = document.getElementById('custAddress');
  const cityInput = document.getElementById('custCity');
  const stateInput = document.getElementById('custState');
  const pincodeInput = document.getElementById('custPincode');

  if (nameInput && !nameInput.value && user.name) nameInput.value = user.name;
  if (phoneInput && !phoneInput.value && user.phone) phoneInput.value = user.phone;
  if (emailInput && !emailInput.value && user.email) emailInput.value = user.email;

  // If customer has default saved address, auto populate
  if (user.addresses && user.addresses.length > 0) {
    const defaultAddr = user.addresses.find(a => a.isDefault) || user.addresses[0];
    if (defaultAddr) {
      if (addressInput && !addressInput.value) addressInput.value = defaultAddr.addressLine || '';
      if (cityInput && !cityInput.value) cityInput.value = defaultAddr.city || '';
      if (pincodeInput && !pincodeInput.value) pincodeInput.value = defaultAddr.pincode || '';
      if (stateInput && defaultAddr.state) {
        stateInput.value = defaultAddr.state;
        updateShippingZoneForState(defaultAddr.state);
      }
    }
  }
}

// Cross-tab / same-tab storage sync
window.addEventListener('storage', (e) => {
  if (e.key === 'ik_shipping_zones') {
    const zones = JSON.parse(e.newValue || '[]');
    CheckoutState.shippingZones = zones;
    renderCheckoutStateDropdown();
    updateShippingZoneForState(CheckoutState.selectedState);
    renderCheckoutSummary();
  }
  if (e.key === 'ik_cart') {
    CheckoutState.cart = JSON.parse(e.newValue || '[]');
    renderCheckoutSummary();
    updateCartBadge();
  }
});

function renderHeaderNavCategories() {
  if (typeof syncGlobalCategoryUI === 'function') {
    syncGlobalCategoryUI();
  }
}

/**
 * Strict COD Eligibility Rule Evaluation
 * 1. Customer selected shipping state must be Tamil Nadu (case-insensitive).
 * 2. Order subtotal before shipping charges must be ₹500 or below.
 */
function evaluateCodEligibility(subtotal, state) {
  if (CheckoutState.codEnabled === false) {
    return {
      eligible: false,
      reason: 'Cash on Delivery is currently disabled by store management. Please choose Online Payment.'
    };
  }
  if (!state || !state.trim()) {
    return {
      eligible: false,
      reason: 'Please select a delivery state to verify Cash on Delivery eligibility.'
    };
  }

  const norm = state.trim().toLowerCase();
  const isTN = norm === 'tamil nadu' || norm === 'tamilnadu' || norm === 'tn';

  if (!isTN) {
    return {
      eligible: false,
      reason: `Cash on Delivery is unavailable for ${state}. COD is strictly available only for shipping addresses within Tamil Nadu.`
    };
  }

  if (subtotal > 1500) {
    return {
      eligible: false,
      reason: `Cash on Delivery is unavailable because your order subtotal is ₹${Math.round(subtotal)} (limit is ₹1500). Please select Prepaid online payment to complete your order.`
    };
  }

  return {
    eligible: true,
    reason: 'Eligible for Cash on Delivery in Tamil Nadu with a mandatory ₹100 online advance payment.'
  };
}

/**
 * Shipping Zone Calculation based on Selected Indian State
 */
function getShippingRateForState(stateName) {
  const normState = (stateName || '').trim().toLowerCase();
  let zones = (CheckoutState.shippingZones && CheckoutState.shippingZones.length > 0)
    ? CheckoutState.shippingZones
    : [];
  if (zones.length === 0) {
    try {
      const local = JSON.parse(localStorage.getItem('ik_shipping_zones') || '[]');
      if (Array.isArray(local) && local.length > 0) zones = local;
    } catch(e) {}
  }
  if (zones.length === 0) {
    zones = [
      { id: 'zone-1', name: 'Tamil Nadu', state: 'Tamil Nadu', rate: 40, fee: 40, status: 'Active', deliveryDays: '1 - 2 Days' },
      { id: 'zone-2', name: 'Puducherry', state: 'Puducherry', rate: 40, fee: 40, status: 'Active', deliveryDays: '1 - 2 Days' },
      { id: 'zone-3', name: 'Karnataka', state: 'Karnataka', rate: 50, fee: 50, status: 'Active', deliveryDays: '2 - 3 Days' },
      { id: 'zone-4', name: 'Kerala', state: 'Kerala', rate: 50, fee: 50, status: 'Active', deliveryDays: '2 - 3 Days' },
      { id: 'zone-5', name: 'Andhra Pradesh', state: 'Andhra Pradesh', rate: 50, fee: 50, status: 'Active', deliveryDays: '2 - 4 Days' },
      { id: 'zone-6', name: 'Telangana', state: 'Telangana', rate: 50, fee: 50, status: 'Active', deliveryDays: '2 - 4 Days' },
      { id: 'zone-7', name: 'Maharashtra', state: 'Maharashtra', rate: 70, fee: 70, status: 'Active', deliveryDays: '3 - 5 Days' },
      { id: 'zone-8', name: 'Delhi', state: 'Delhi', rate: 70, fee: 70, status: 'Active', deliveryDays: '4 - 6 Days' },
      { id: 'zone-9', name: 'Special Remote & Hill Regions', state: 'Special Remote & Hill Regions', rate: 120, fee: 120, status: 'Active', deliveryDays: '5 - 8 Days' }
    ];
  }

  if (!normState) {
    return {
      isConfigured: false,
      state: stateName,
      zone: 'No state selected',
      rate: 0,
      message: 'Please select a delivery state.'
    };
  }

  // Exact or direct name match with active configured zones
  let matchedZone = zones.find(z => {
    if (z.status && z.status.toLowerCase() === 'inactive') return false;
    const zState = (z.state || z.zone || '').trim().toLowerCase();
    return zState === normState;
  });

  if (!matchedZone) {
    matchedZone = zones.find(z => {
      if (z.status && z.status.toLowerCase() === 'inactive') return false;
      const zState = (z.state || z.zone || '').trim().toLowerCase();
      return zState.includes(normState) || normState.includes(zState);
    });
  }

  if (matchedZone) {
    const numMatch = (matchedZone.rate || '').toString().match(/\d+/);
    const amount = numMatch ? parseInt(numMatch[0], 10) : (matchedZone.amount !== undefined ? parseInt(matchedZone.amount, 10) : 0);

    const rawDays = matchedZone.deliveryDays || '1 - 3 Days';
    const cleanDays = rawDays.replace(/,?\s*Delivery may be slightly delayed due to the (?:Diwali\s+)?festive courier rush\.?/gi, '').trim() || '1 - 3 Days';

    return {
      isConfigured: true,
      state: stateName,
      zone: matchedZone.state || matchedZone.zone,
      rate: isNaN(amount) ? 0 : amount,
      deliveryDays: cleanDays,
      status: 'Active',
      message: null
    };
  }

  return {
    isConfigured: false,
    state: stateName,
    zone: stateName,
    rate: 0,
    message: `Delivery is currently not configured for ${stateName}. Please choose another state or contact support.`
  };
}

function updateShippingZoneForState(stateName) {
  CheckoutState.selectedState = stateName || '';
  const zoneInfo = getShippingRateForState(CheckoutState.selectedState);
  CheckoutState.currentZone = zoneInfo;
  CheckoutState.shippingCost = zoneInfo.rate;
  return zoneInfo;
}

/**
 * Renders the #custState dropdown with ONLY Admin-configured Active shipping zones.
 */
function renderCheckoutStateDropdown() {
  const select = document.getElementById('custState');
  const hint = document.getElementById('custStateHint');
  if (!select) return;

  const activeZones = (CheckoutState.shippingZones || []).filter(z => {
    const s = (z.status || 'Active').trim();
    return s === 'Active';
  });

  const prevVal = CheckoutState.selectedState || '';

  if (activeZones.length === 0) {
    select.innerHTML = `<option value="">-- No delivery zones currently active --</option>`;
    if (hint) hint.textContent = 'ℹ️ No delivery zones are currently available. Please try again later.';
    CheckoutState.selectedState = '';
    return;
  }

  const stillActive = prevVal && activeZones.some(z => (z.state || z.zone || '') === prevVal);
  if (!stillActive) {
    CheckoutState.selectedState = '';
  }

  const opts = [
    `<option value=""${!CheckoutState.selectedState ? ' selected' : ''}>-- Select State --</option>`,
    ...activeZones.map(z => {
      const name = z.state || z.zone || '';
      const selected = name === CheckoutState.selectedState ? ' selected' : '';
      return `<option value="${name}"${selected}>${name}</option>`;
    })
  ];

  select.innerHTML = opts.join('');

  const zoneInfo = CheckoutState.selectedState ? getShippingRateForState(CheckoutState.selectedState) : { isConfigured: false };
  if (hint) {
    if (CheckoutState.selectedState && zoneInfo.isConfigured) {
      hint.textContent = `📦 Standard Prepaid Shipping to ${CheckoutState.selectedState}: ₹${zoneInfo.rate}`;
      hint.style.color = '#059669';
    } else {
      hint.textContent = '';
    }
  }

  updateShippingZoneForState(CheckoutState.selectedState);
  if (!CheckoutState.selectedState && typeof window.kcTriggerPinStateSync === 'function') {
    window.kcTriggerPinStateSync();
  }
}

/**
 * Triggered on delivery state selection change.
 * Dynamically re-evaluates COD eligibility and auto-refreshes all calculations.
 */
function onCheckoutStateChange() {
  const stateSelect = document.getElementById('custState');
  if (stateSelect) {
    CheckoutState.selectedState = stateSelect.value;
    updateShippingZoneForState(CheckoutState.selectedState);

    const hint = document.getElementById('custStateHint');
    if (hint) {
      const zoneInfo = getShippingRateForState(CheckoutState.selectedState);
      if (zoneInfo.isConfigured && CheckoutState.selectedState) {
        hint.textContent = `📦 Standard Prepaid Shipping to ${CheckoutState.selectedState}: ₹${zoneInfo.rate}`;
        hint.style.color = '#059669';
      } else {
        hint.textContent = '';
      }
    }

    renderCheckoutSummary();
  }
}

/**
 * Calculates totals: Subtotal - Discount + Shipping
 * Enforces COD ₹100 shipping fee, ₹100 advance, and remaining courier collection.
 */
function calculateCheckoutTotals() {
  const subtotal = CheckoutState.cart.reduce((sum, item) => sum + (Number(item.price || 0) * (Number(item.qty) || 1)), 0);
  const isCod = CheckoutState.activePaymentMethod === 'cod';
  if (isCod && CheckoutState.codEnabled === false) {
    showToast('Cash on Delivery is currently disabled by store management. Please choose Online Payment.', 'error');
    CheckoutState.activePaymentMethod = 'prepaid';
    return calculateCheckoutTotals();
  }

  // Evaluate COD Eligibility
  const codCheck = evaluateCodEligibility(subtotal, CheckoutState.selectedState);
  CheckoutState.codEligible = codCheck.eligible;
  CheckoutState.codReason = codCheck.reason;

  const zoneInfo = getShippingRateForState(CheckoutState.selectedState);

  // Free Shipping Evaluation from Admin Rules (Multi-Rule Support)
  const rawRules = CheckoutState.shippingRules;
  const rulesList = Array.isArray(rawRules) ? rawRules : (rawRules ? [rawRules] : []);
  const selectedState = (CheckoutState.selectedState || '').toLowerCase();

  let isFreeShipping = false;
  let isDiscountedShipping = false;
  let discountedShippingFee = 0;
  let freeShippingReason = '';
  let matchingRule = null;
  const matchedRules = [];

  if (subtotal > 0 && selectedState) {
    for (const rule of rulesList) {
      if (!rule || rule.enabled === false) continue;

      // Check Geographic Eligibility
      const scope = (rule.stateScope || '').toLowerCase();
      const isGeoEligible = scope === 'all' || selectedState.includes(scope) || scope.includes(selectedState) ||
        (rule.applyToTamilNaduOnly && (selectedState.includes('tamil nadu') || selectedState.includes('puducherry') || selectedState.includes('pondicherry')));
      if (!isGeoEligible) continue;

      // Check Mode Conditions
      let matched = false;
      let defaultReason = '';
      if (rule.mode === 'SPECIFIC_PRODUCT' || rule.mode === 'PRODUCT') {
        const hasProduct = CheckoutState.cart.some(item => {
          const id = item.id || item.productId;
          const name = (item.name || '').toLowerCase();
          return Boolean(rule.eligibleProductIds && rule.eligibleProductIds.includes(id));
        });
        if (hasProduct) {
          matched = true;
          defaultReason = 'Special Delivery on Selected Product!';
        }
      } else if (rule.mode === 'CART_AMOUNT' || rule.mode === 'AMOUNT') {
        const minAmt = rule.minOrderAmount !== undefined ? rule.minOrderAmount : 400;
        if (subtotal >= minAmt) {
          matched = true;
          defaultReason = `Orders ₹${minAmt}+ Delivery Offer!`;
        }
      } else if (rule.mode === 'ALL_INDIA') {
        const minAmt = rule.minOrderAmount !== undefined ? rule.minOrderAmount : 400;
        if (subtotal >= minAmt) {
          matched = true;
          defaultReason = `All-India Orders ₹${minAmt}+ Delivery Offer!`;
        }
      } else if (rule.mode === 'ALWAYS') {
        matched = true;
        defaultReason = 'Delivery offer on all orders';
      } else if (rule.mode === 'BOTH') {
        const hasProduct = CheckoutState.cart.some(item => {
          const id = item.id || item.productId;
          return Boolean(rule.eligibleProductIds && rule.eligibleProductIds.includes(id));
        });
        const hasAmt = (rule.minOrderAmount > 0 && subtotal >= rule.minOrderAmount);
        if (hasProduct || hasAmt) {
          matched = true;
          defaultReason = hasProduct ? 'Combo Special: Delivery Offer!' : `Orders ₹${rule.minOrderAmount}+ Delivery Offer!`;
        }
      }

      if (matched) {
        const ruleFee = (rule.shippingFee !== undefined && rule.shippingFee !== null) ? Number(rule.shippingFee) : 0;
        matchedRules.push({
          rule,
          fee: ruleFee,
          minAmt: Number(rule.minOrderAmount || 0),
          reason: rule.bannerText || defaultReason
        });
      }
    }

    // Sort matching rules: lowest shipping fee first (Free ₹0 beats ₹40), then higher minOrderAmount
    matchedRules.sort((a, b) => {
      if (a.fee !== b.fee) return a.fee - b.fee;
      return b.minAmt - a.minAmt;
    });

    if (matchedRules.length > 0) {
      const best = matchedRules[0];
      matchingRule = best.rule;
      if (best.fee === 0) {
        isFreeShipping = true;
        freeShippingReason = best.reason || 'Free Delivery Applied!';
      } else {
        isDiscountedShipping = true;
        discountedShippingFee = best.fee;
        freeShippingReason = best.reason || `Special Delivery Offer: Only ₹${best.fee}!`;
      }
    }
  }

  const rules = matchingRule || (rulesList[0] || { enabled: true, allowCouponsWithFreeShipping: false });
  
  // Delivery Fee:
  // For COD: if free shipping, discounted to ₹50; if special rate, (special rate + ₹50); else standard ₹100
  // For Prepaid: if free shipping strictly ₹0; if special rate, strictly special rate; else zone configured rate
  const standardPrepaidRate = (zoneInfo.isConfigured && subtotal > 0) ? zoneInfo.rate : 40;
  let delivery = 0;
  if (isCod) {
    // COD orders have fixed ₹100 courier handling & shipping fee across Tamil Nadu
    delivery = 100;
  } else {
    if (isFreeShipping) {
      delivery = 0;
    } else if (isDiscountedShipping) {
      delivery = discountedShippingFee;
    } else {
      delivery = standardPrepaidRate;
    }
  }

  // Discount applies ONLY to product subtotal (shipping charge is never discounted)
  let discount = 0;
  let couponBlockedByFreeShipping = false;

  if (CheckoutState.appliedCoupon) {
    if (!isCod && isFreeShipping && !rules.allowCouponsWithFreeShipping) {
      couponBlockedByFreeShipping = true;
    } else {
      const couponObj = (CheckoutState.coupons || []).find(c => c.code && c.code.toUpperCase() === CheckoutState.appliedCoupon.toUpperCase());
      if (couponObj) {
        const elig = couponObj.paymentMethodEligibility || couponObj.paymentEligibility || 'BOTH';
        const isEligibleMethod = (elig === 'BOTH') || (elig === 'PREPAID' && !isCod) || (elig === 'COD' && isCod);
        if (isEligibleMethod) {
          const minSpend = couponObj.minSpend || 0;
          if (subtotal >= minSpend) {
            if (couponObj.discountType === 'percentage' || couponObj.discountPercent) {
              const pct = couponObj.discountValue || couponObj.discountPercent || 0;
              discount = Math.round((subtotal * pct) / 100);
            } else if (couponObj.discountType === 'flat') {
              discount = Math.min(subtotal, couponObj.discountValue || 0);
            } else if (couponObj.discountType === 'free_shipping' || couponObj.freeShipping) {
              delivery = 0;
              isFreeShipping = true;
            }
          }
        }
      }
    }
  }

  // Formula: Total order amount = (Subtotal - applicable discounts) + Delivery Fee
  const grandTotal = Math.max(0, subtotal - discount) + delivery;

  // Advance Payment:
  const advanceAmount = isCod ? Math.min(grandTotal, 100) : grandTotal;
  const courierCollectionAmount = isCod ? Math.max(0, grandTotal - advanceAmount) : 0;

  return {
    subtotal,
    discount,
    delivery,
    grandTotal,
    advanceAmount,
    courierCollectionAmount,
    zoneInfo,
    isCod,
    codCheck,
    isConfigured: zoneInfo.isConfigured,
    isFreeShipping,
    isDiscountedShipping,
    discountedShippingFee,
    freeShippingReason,
    couponBlockedByFreeShipping,
    shippingRules: rules
  };
}

function renderCheckoutSummary() {
  const stateElem = document.getElementById('custState');
  if (stateElem && stateElem.value) {
    CheckoutState.selectedState = stateElem.value;
  }

  const totals = calculateCheckoutTotals();

  // If user selected COD, but order is NOT eligible, immediately fallback to Prepaid
  if (CheckoutState.activePaymentMethod === 'cod' && !totals.codCheck.eligible) {
    CheckoutState.activePaymentMethod = 'prepaid';
    showToast(`COD unavailable: ${totals.codCheck.reason}`, 'error');
    // Recalculate with prepaid selected
    return renderCheckoutSummary();
  }

  const summaryElem = document.getElementById('checkoutSummaryItems');
  if (summaryElem) {
    if (CheckoutState.cart.length === 0) {
      summaryElem.innerHTML = `
        <div style="text-align: center; padding: 24px 0; color: var(--text-muted);">
          <div style="font-size: 32px; margin-bottom: 8px;">🛒</div>
          <p>Your cart is empty.</p>
          <a href="/" class="btn btn-sm btn-secondary" style="margin-top: 10px;">Browse Baby &amp; Mom Wear</a>
        </div>
      `;
    } else {
      const cachedProds = (typeof CheckoutState !== 'undefined' && CheckoutState.products && CheckoutState.products.length)
        ? CheckoutState.products
        : getLiveProductList();

      const isRealImg = function (url) {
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
                         'assets/images/placeholder-baby.svg';

        return `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px dashed var(--border-light); font-size: 14px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 20px; display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex-shrink: 0;"><img src="${finalImg}" alt="${item.name}" style="width: 36px; height: 36px; object-fit: cover; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);" onerror="this.onerror=null; this.src='assets/images/placeholder-baby.svg';"></span>
            <div>
              <div style="font-weight: 600; color: var(--text-main); line-height: 1.3;">${item.name}</div>
              <small style="color: var(--text-muted);">${item.qty} × ₹${item.price} &middot; <span style="background: #f1f5f9; padding: 1px 6px; border-radius: 4px;">${item.weight || item.size || 'Standard'}</span></small>
              ${item.selectedVarieties && item.selectedVarieties.length ? `
                <div style="margin-top: 4px; display: flex; flex-wrap: wrap; gap: 3px;">
                  ${item.selectedVarieties.map(v => `<span style="font-size: 10.5px; background: #ecfdf5; color: #166534; border: 1px solid #bbf7d0; border-radius: 4px; padding: 1px 5px; font-weight: 600;">${v}</span>`).join('')}
                </div>
              ` : ''}
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <strong style="color: var(--text-main); font-size: 15px;">₹${Math.round(Number(item.price || 0) * (Number(item.qty) || 1))}</strong>
            <button type="button" onclick="removeCheckoutItem(${idx})" title="Remove item" aria-label="Remove item" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 14px; padding: 2px 4px; line-height: 1;">🗑️</button>
          </div>
        </div>
      `;
      }).join('');
    }
  }

  // Shipping Zone Banner
  const zone = totals.zoneInfo;
  const banner = document.getElementById('checkoutShippingZoneBanner');
  const zoneBadge = document.getElementById('checkoutZoneNameBadge');
  const zoneDays = document.getElementById('checkoutZoneDays');
  const zoneCarrier = document.getElementById('checkoutZoneCarrier');
  const deliveryLabel = document.getElementById('checkoutDeliveryLabel');
  const payBtn = document.getElementById('placeOrderBtn');

  if (banner) {
    if (!CheckoutState.selectedState) {
      banner.style.display = 'block';
      banner.style.background = 'var(--bg-surface-alt, #f8fafc)';
      banner.style.borderColor = 'var(--border-light)';
      if (zoneBadge) {
        zoneBadge.className = 'badge badge-info';
        zoneBadge.style.background = '';
        zoneBadge.style.color = '';
        zoneBadge.textContent = '📍 Select Delivery State';
      }
      if (zoneDays) zoneDays.textContent = 'Calculated after selecting state';
      if (zoneCarrier) zoneCarrier.textContent = 'Delhivery / India Post';
    } else if (zone.isConfigured) {
      banner.style.display = 'block';
      banner.style.background = 'var(--bg-surface-alt, #f8fafc)';
      banner.style.borderColor = 'var(--border-light)';
      if (zoneBadge) {
        zoneBadge.className = 'badge badge-success';
        if (totals.isFreeShipping) {
          zoneBadge.textContent = `📍 ${zone.zone} (🚚 FREE DELIVERY)`;
        } else if (totals.isDiscountedShipping) {
          zoneBadge.textContent = `📍 ${zone.zone} (Special Shipping: ₹${totals.discountedShippingFee})`;
        } else {
          zoneBadge.textContent = `📍 ${zone.zone} (${totals.isCod ? 'COD Shipping: ₹100' : 'Prepaid Shipping: ₹' + zone.rate})`;
        }
      }
      const cleanDays = (zone.deliveryDays || '1 - 3 Days').replace(/,?\s*Delivery may be slightly delayed due to the (?:Diwali\s+)?festive courier rush\.?/gi, '').trim() || '1 - 3 Days';
      if (zoneDays) zoneDays.textContent = cleanDays;
      if (zoneCarrier) zoneCarrier.textContent = 'Delhivery / India Post';
    } else {
      banner.style.display = 'block';
      banner.style.background = '#fef2f2';
      banner.style.borderColor = '#fecaca';
      if (zoneBadge) {
        zoneBadge.className = 'badge badge-danger';
        zoneBadge.style.background = '#ef4444';
        zoneBadge.style.color = '#fff';
        zoneBadge.textContent = '⚠️ Not Configured';
      }
      if (zoneDays) zoneDays.innerHTML = `<span style="color: #b91c1c;">${zone.message}</span>`;
      if (zoneCarrier) zoneCarrier.textContent = 'Pending Admin Configuration';
    }
  }

  if (deliveryLabel) {
    if (totals.isCod) {
      deliveryLabel.textContent = 'COD Shipping Charge';
    } else if (totals.isDiscountedShipping) {
      deliveryLabel.textContent = `Special Delivery Rate (${CheckoutState.selectedState || 'Selected State'})`;
    } else {
      deliveryLabel.textContent = `Shipping Charge (${CheckoutState.selectedState || 'Selected State'})`;
    }
  }

  // Populate Available Coupons dropdown
  const couponSelect = document.getElementById('checkoutCouponSelect');
  if (couponSelect) {
    const isCod = totals.isCod;
    const activeCoupons = (CheckoutState.coupons || []).filter(c => {
      if (c.status === 'Inactive') return false;
      const elig = c.paymentMethodEligibility || c.paymentEligibility || 'BOTH';
      return (elig === 'BOTH') || (elig === 'PREPAID' && !isCod) || (elig === 'COD' && isCod);
    });
    const optionsHtml = [
      '<option value="">-- Choose from Available Coupons --</option>',
      ...activeCoupons.map(c => {
        let desc = c.desc || (c.discountType === 'percentage' ? `${c.discountValue || c.discountPercent}% OFF` : (c.discountType === 'flat' ? `₹${c.discountValue} OFF` : 'Free Shipping'));
        const selected = CheckoutState.appliedCoupon === c.code ? 'selected' : '';
        return `<option value="${c.code}" ${selected}>🏷️ ${c.code} - ${desc} (Min ₹${c.minSpend || 0})</option>`;
      })
    ].join('');
    couponSelect.innerHTML = optionsHtml;
    if (CheckoutState.appliedCoupon) {
      couponSelect.value = CheckoutState.appliedCoupon;
    } else {
      couponSelect.value = '';
    }
  }

  // Applied Coupon Tag
  const appliedTag = document.getElementById('checkoutAppliedCouponTag');
  const appliedName = document.getElementById('checkoutAppliedCouponName');
  const appliedDesc = document.getElementById('checkoutAppliedCouponDesc');
  const discountRow = document.getElementById('checkoutDiscountRow');
  const discountElem = document.getElementById('checkoutDiscount');

  if (CheckoutState.appliedCoupon) {
    const couponObj = (CheckoutState.coupons || []).find(c => c.code && c.code.toUpperCase() === CheckoutState.appliedCoupon.toUpperCase());
    if (appliedTag) appliedTag.style.display = 'flex';
    if (appliedName) appliedName.textContent = CheckoutState.appliedCoupon;
    if (appliedDesc) {
      if (totals.couponBlockedByFreeShipping) {
        appliedDesc.innerHTML = '<span style="color:#b45309; font-weight:600; font-size:11px;">⚠️ Free Delivery is active. Coupon discounts cannot be combined.</span>';
      } else {
        appliedDesc.textContent = couponObj?.desc || (totals.discount > 0 ? `Saved ₹${totals.discount}` : 'Free Shipping');
      }
    }
    if (discountRow) discountRow.style.display = 'flex';
    if (discountElem) discountElem.textContent = totals.discount > 0 ? `-₹${totals.discount}` : 'Free Shipping';
  } else {
    if (appliedTag) appliedTag.style.display = 'none';
    if (discountRow) discountRow.style.display = 'none';
  }

  // Financial Rows in Summary Card
  const subtotalElem = document.getElementById('checkoutSubtotal');
  const deliveryElem = document.getElementById('checkoutDelivery');
  const grandTotalElem = document.getElementById('checkoutGrandTotal');

  if (subtotalElem) subtotalElem.textContent = `₹${totals.subtotal}`;
  if (deliveryElem) {
    if (totals.isCod) {
      if (totals.delivery === 0) {
        deliveryElem.innerHTML = `<span class="badge badge-success">FREE (₹0)</span>`;
      } else {
        deliveryElem.innerHTML = `<strong>₹${totals.delivery}</strong> <span style="font-size:11px; color:#b45309; font-weight:700;">(COD)</span>`;
      }
    } else if (zone.isConfigured) {
      if (totals.delivery === 0) {
        deliveryElem.innerHTML = `<span class="badge badge-success">FREE</span>`;
      } else if (totals.isDiscountedShipping) {
        deliveryElem.innerHTML = `<strong>₹${totals.delivery}</strong> <span style="font-size:11px; color:#15803d; font-weight:700;">(Offer Applied)</span>`;
      } else {
        deliveryElem.innerHTML = `₹${totals.delivery}`;
      }
    } else {
      deliveryElem.innerHTML = `<span style="color: #64748b; font-size: 13px; font-weight: 500;">Select state</span>`;
    }
  }
  if (grandTotalElem) grandTotalElem.textContent = `₹${totals.grandTotal}`;

  // COD Specific Summary Breakdown Rows
  const codSummaryBox = document.getElementById('checkoutCodSummaryBreakdown');
  const codBalanceDueElem = document.getElementById('checkoutCodBalanceDue');
  if (codSummaryBox) {
    codSummaryBox.style.display = totals.isCod ? 'block' : 'none';
  }
  const codSummaryAdvanceElem = document.getElementById('checkoutCodAdvanceAmount');
  if (codSummaryAdvanceElem) {
    codSummaryAdvanceElem.textContent = `₹${totals.advanceAmount}`;
  }
  if (codBalanceDueElem) {
    codBalanceDueElem.textContent = `₹${totals.courierCollectionAmount}`;
  }

  // COD Step 2 Breakdown & Ineligible Displays
  const codTab = document.getElementById('codPaymentTab');
  const codSubtext = document.getElementById('codTabSubtext');
  const codEligibleBox = document.getElementById('codEligibleBox');
  const codIneligibleBox = document.getElementById('codIneligibleBox');
  const codReasonElem = document.getElementById('codIneligibleReason');
  const codCalcSubtotal = document.getElementById('codCalcSubtotal');
  const codCalcTotal = document.getElementById('codCalcTotal');
  const codCalcRemaining = document.getElementById('codCalcRemaining');

  if (CheckoutState.codEnabled === false) {
    if (codTab) codTab.style.display = 'none';
    if (codEligibleBox) codEligibleBox.style.display = 'none';
    if (codIneligibleBox) codIneligibleBox.style.display = 'none';
    const paymentMethodsContainer = document.querySelector('.payment-methods');
    if (paymentMethodsContainer) paymentMethodsContainer.style.gridTemplateColumns = '1fr';
    if (CheckoutState.activePaymentMethod === 'cod') {
      selectPaymentMethod('prepaid', false);
    }
  } else if (totals.codCheck.eligible) {
    if (codTab) {
      codTab.style.opacity = '1';
      codTab.style.cursor = 'pointer';
      codTab.title = 'Cash on Delivery with ₹100 online advance';
    }
    if (codSubtext) codSubtext.textContent = 'Eligible (₹100 Advance)';
    if (codEligibleBox) codEligibleBox.style.display = 'block';
    if (codIneligibleBox) codIneligibleBox.style.display = 'none';
    const codCalcShipping = document.getElementById('codCalcShipping');
    const codCalcDiscountRow = document.getElementById('codCalcDiscountRow');
    const codCalcDiscount = document.getElementById('codCalcDiscount');
    const codCalcAdvance = document.getElementById('codCalcAdvance');

    if (codCalcSubtotal) codCalcSubtotal.textContent = `₹${totals.subtotal}`;
    if (codCalcShipping) {
      codCalcShipping.innerHTML = totals.delivery === 0
        ? '<span style="color:#15803d; font-weight:700;">FREE (₹0)</span>'
        : `₹${totals.delivery}`;
    }
    if (codCalcDiscountRow && codCalcDiscount) {
      if (totals.discount > 0) {
        codCalcDiscountRow.style.display = 'flex';
        codCalcDiscount.textContent = `-₹${totals.discount}`;
      } else {
        codCalcDiscountRow.style.display = 'none';
      }
    }
    if (codCalcTotal) codCalcTotal.textContent = `₹${totals.grandTotal}`;
    if (codCalcAdvance) codCalcAdvance.textContent = `₹${totals.advanceAmount}`;
    if (codCalcRemaining) codCalcRemaining.textContent = `₹${totals.courierCollectionAmount}`;
  } else {
    if (codTab) {
      codTab.style.opacity = '0.55';
      codTab.title = totals.codCheck.reason;
    }
    if (codSubtext) {
      const selState = (CheckoutState.selectedState || '').trim();
      if (!selState) {
        codSubtext.textContent = 'Tamil Nadu only';
      } else if (selState.toLowerCase() !== 'tamil nadu') {
        codSubtext.textContent = `${selState} not available`;
      } else if (totals.subtotal > 1500) {
        codSubtext.textContent = 'COD limit ₹1500 only';
      } else {
        codSubtext.textContent = 'Unavailable';
      }
    }
    if (codEligibleBox) codEligibleBox.style.display = 'none';
    if (codIneligibleBox) codIneligibleBox.style.display = 'none';
  }

  // Update Pay Button
  if (payBtn) {
    if (!CheckoutState.selectedState && CheckoutState.cart.length > 0) {
      payBtn.textContent = `Select State to Continue`;
      payBtn.disabled = true;
      payBtn.style.opacity = '0.75';
      payBtn.style.cursor = 'not-allowed';
    } else if (!zone.isConfigured && CheckoutState.cart.length > 0) {
      payBtn.textContent = `Shipping Unconfigured for ${CheckoutState.selectedState}`;
      payBtn.disabled = true;
      payBtn.style.opacity = '0.6';
      payBtn.style.cursor = 'not-allowed';
    } else if (CheckoutState.cart.length === 0) {
      payBtn.textContent = `Cart is Empty`;
      payBtn.disabled = true;
      payBtn.style.opacity = '0.6';
    } else {
      payBtn.disabled = false;
      payBtn.style.opacity = '1';
      payBtn.style.cursor = 'pointer';

      if (totals.isCod) {
        payBtn.textContent = `Pay ₹${totals.advanceAmount} Advance & Confirm COD (₹${totals.courierCollectionAmount} due on delivery)`;
      } else {
        payBtn.textContent = `Pay ₹${totals.grandTotal} via Razorpay`;
      }
    }
  }

  // Sync active payment tabs and panes
  selectPaymentMethod(CheckoutState.activePaymentMethod, false);
}

function selectPaymentMethod(method, triggerSummaryUpdate = true) {
  if (method === 'cod') {
    if (CheckoutState.codEnabled === false) {
      showToast('Cash on Delivery is currently disabled by store management. Please choose Online Payment.', 'error');
      CheckoutState.activePaymentMethod = 'prepaid';
      method = 'prepaid';
      applyCodVisibility(false);
      return;
    }
    const subtotal = CheckoutState.cart.reduce((sum, item) => sum + (Math.round(Number(item.price || 0) * (Number(item.qty) || 1))), 0);
    const check = evaluateCodEligibility(subtotal, CheckoutState.selectedState);
    if (!check.eligible) {
      showToast(check.reason, 'error');
      // Do not allow switching to COD if ineligible
      CheckoutState.activePaymentMethod = 'prepaid';
      method = 'prepaid';
    } else {
      CheckoutState.activePaymentMethod = 'cod';
    }
  } else {
    CheckoutState.activePaymentMethod = 'prepaid';
  }

  document.querySelectorAll('.payment-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.method === CheckoutState.activePaymentMethod);
  });

  document.querySelectorAll('.payment-pane').forEach(p => p.style.display = 'none');
  const activePane = document.getElementById(`pane-${CheckoutState.activePaymentMethod}`);
  if (activePane) activePane.style.display = 'block';

  // Auto-validate active coupon when switching between COD and Prepaid
  if (CheckoutState.appliedCoupon) {
    const couponObj = (CheckoutState.coupons || []).find(c => c.code && c.code.toUpperCase() === CheckoutState.appliedCoupon.toUpperCase());
    if (couponObj) {
      const elig = couponObj.paymentMethodEligibility || couponObj.paymentEligibility || 'BOTH';
      const isCodActive = CheckoutState.activePaymentMethod === 'cod';
      if (elig === 'PREPAID' && isCodActive) {
        CheckoutState.appliedCoupon = null;
        const cInput = document.getElementById('checkoutCouponInput');
        if (cInput) cInput.value = '';
        showToast(`Coupon "${couponObj.code}" is valid for Prepaid orders only. Removed for COD.`, 'info');
      } else if (elig === 'COD' && !isCodActive) {
        CheckoutState.appliedCoupon = null;
        const cInput = document.getElementById('checkoutCouponInput');
        if (cInput) cInput.value = '';
        showToast(`Coupon "${couponObj.code}" is valid for COD orders only. Removed for Online Payment.`, 'info');
      }
    }
  }

  if (triggerSummaryUpdate) {
    renderCheckoutSummary();
  }
}

function onSelectCheckoutCouponDropdown(code) {
  if (!code) {
    removeCheckoutCoupon();
    return;
  }
  const input = document.getElementById('checkoutCouponInput');
  if (input) input.value = code;
  applyCheckoutCouponCode();
}

function applyCheckoutCouponCode() {
  const input = document.getElementById('checkoutCouponInput');
  const code = (input?.value || '').trim().toUpperCase();

  if (!code) {
    showToast('Please enter a coupon code', 'error');
    return;
  }

  const coupon = (CheckoutState.coupons || []).find(c => c.code && c.code.toUpperCase() === code && c.status !== 'Inactive');
  if (!coupon) {
    showToast(`Invalid or inactive coupon code "${code}"`, 'error');
    return;
  }

  const subtotal = CheckoutState.cart.reduce((sum, item) => sum + (Math.round(Number(item.price || 0) * (Number(item.qty) || 1))), 0);
  const isCod = CheckoutState.activePaymentMethod === 'cod';
  const elig = coupon.paymentMethodEligibility || coupon.paymentEligibility || 'BOTH';

  if (elig === 'PREPAID' && isCod) {
    showToast(`Coupon "${code}" is eligible for Prepaid (Online Payment) orders only! Switch to Online Payment or remove coupon.`, 'error');
    return;
  }
  if (elig === 'COD' && !isCod) {
    showToast(`Coupon "${code}" is eligible for Cash on Delivery (COD) orders only! Switch to COD to use this coupon.`, 'error');
    return;
  }

  if (subtotal < (coupon.minSpend || 0)) {
    showToast(`Minimum order amount of ₹${coupon.minSpend} required for coupon ${code}`, 'error');
    return;
  }
  const curTotals = calculateCheckoutTotals();
  if (curTotals.isFreeShipping && curTotals.shippingRules && !curTotals.shippingRules.allowCouponsWithFreeShipping) {
    showToast('Free Delivery is already active for this order. Additional coupon discount cannot be combined.', 'info');
    return;
  }

  CheckoutState.appliedCoupon = code;
  const select = document.getElementById('checkoutCouponSelect');
  if (select) select.value = code;
  showToast(`Coupon "${code}" applied successfully! 🎉`);
  renderCheckoutSummary();
}

function removeCheckoutCoupon() {
  CheckoutState.appliedCoupon = null;
  const input = document.getElementById('checkoutCouponInput');
  if (input) input.value = '';
  const select = document.getElementById('checkoutCouponSelect');
  if (select) select.value = '';
  showToast('Coupon removed');
  renderCheckoutSummary();
}

/**
 * Handle Order Placement with Backend Razorpay Verification
 * Strictly enforces backend COD rules, signature verification, and duplicate prevention.
 */
async function handlePlaceOrder(event) {
  if (event) event.preventDefault();

  if (CheckoutState.cart.length === 0) {
    showToast('Your cart is empty! Add products to proceed.', 'error');
    return;
  }

  const name = document.getElementById('custName')?.value.trim();
  const phone = document.getElementById('custPhone')?.value.trim();
  const email = document.getElementById('custEmail')?.value.trim();
  const address = document.getElementById('custAddress')?.value.trim();
  const city = document.getElementById('custCity')?.value.trim();
  const state = document.getElementById('custState')?.value.trim() || CheckoutState.selectedState;
  const pincode = document.getElementById('custPincode')?.value.trim();

  if (!name || !phone || !address || !pincode || !state) {
    showToast('Please fill in all mandatory shipping address fields', 'error');
    return;
  }

  CheckoutState.selectedState = state;
  const totals = calculateCheckoutTotals();

  if (!totals.isConfigured) {
    showToast(`Shipping is not configured for ${state}. Please choose another delivery state.`, 'error');
    return;
  }

  const isCod = CheckoutState.activePaymentMethod === 'cod';
  const submitBtn = document.getElementById('placeOrderBtn');
  const retryNotice = document.getElementById('paymentRetryNotice');

  if (CheckoutState.appliedCoupon) {
    const couponObj = (CheckoutState.coupons || []).find(c => c.code && c.code.toUpperCase() === CheckoutState.appliedCoupon.toUpperCase());
    if (couponObj) {
      const elig = couponObj.paymentMethodEligibility || couponObj.paymentEligibility || 'BOTH';
      if (elig === 'PREPAID' && isCod) {
        showToast(`Coupon "${couponObj.code}" is valid for Prepaid orders only! Please choose Online Payment or remove the coupon.`, 'error');
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Proceed to Payment'; }
        return;
      }
      if (elig === 'COD' && !isCod) {
        showToast(`Coupon "${couponObj.code}" is valid for Cash on Delivery (COD) orders only! Please choose COD or remove the coupon.`, 'error');
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Proceed to Payment'; }
        return;
      }
    }
  }

  if (isCod && !totals.codCheck.eligible) {
    showToast(totals.codCheck.reason, 'error');
    selectPaymentMethod('prepaid');
    return;
  }

  if (retryNotice) retryNotice.style.display = 'none';

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Connecting to Secure Razorpay Gateway... 🔒';
  }

  const orderPayload = {
    customer: { name, phone, email, address, city, state, pincode },
    items: CheckoutState.cart.map(item => ({
      name: item.name,
      weight: item.weight,
      qty: item.qty,
      price: item.price,
      selectedVarieties: item.selectedVarieties || []
    })),
    subtotal: totals.subtotal,
    discount: totals.discount,
    appliedCoupon: CheckoutState.appliedCoupon || null,
    deliveryFee: totals.delivery,
    shippingZone: totals.zoneInfo.zone,
    shippingState: state,
    tax: 0,
    totalAmount: totals.grandTotal,
    paymentMethod: isCod ? 'COD' : 'Prepaid',
    paymentStatus: isCod ? 'Partially Paid' : 'Paid',
    amountPaid: isCod ? totals.advanceAmount : totals.grandTotal,
    balanceDue: isCod ? totals.courierCollectionAmount : 0,
    courierCollectionAmount: isCod ? totals.courierCollectionAmount : 0,
    status: 'Pending'
  };

  // Proactively save Abandoned Checkout lead immediately before opening Razorpay
  try {
    const abandonedPayload = {
      id: _currentAbandonedCheckoutId || undefined,
      customer: { name, phone, email, address, city, state, pincode },
      items: orderPayload.items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      appliedCoupon: CheckoutState.appliedCoupon || null,
      deliveryFee: totals.delivery,
      shippingZone: totals.zoneInfo.zone,
      shippingState: state,
      totalAmount: totals.grandTotal,
      paymentMethod: isCod ? 'COD' : 'PREPAID',
      status: 'ABANDONED'
    };
    Api.saveAbandonedCheckout(abandonedPayload).then(saved => {
      if (saved && saved.id) {
        _currentAbandonedCheckoutId = saved.id;
        localStorage.setItem('ik_abandoned_session_id', saved.id);
      }
    }).catch(() => {});
  } catch (e) {}

  try {
    // 1. Create Razorpay order on backend
    const rzpOrder = await Api.createRazorpayOrder({
      paymentMethod: isCod ? 'COD' : 'PREPAID',
      subtotal: totals.subtotal,
      discount: totals.discount,
      deliveryFee: totals.delivery,
      state: state,
      customer: orderPayload.customer,
      items: orderPayload.items
    });

    // 2. Launch Razorpay Checkout Modal
    if (typeof Razorpay !== 'undefined') {
      const options = {
        key: rzpOrder.keyId || '',
        amount: rzpOrder.amount, // in paise
        currency: rzpOrder.currency || 'INR',
        name: 'KidsandCloud',
        description: isCod ? 'Mandatory ₹100 COD Advance Payment' : `Prepaid Order Payment (₹${totals.grandTotal})`,
        image: 'assets/images/kidsandcloud-logo.png',
        prefill: {
          name: name,
          email: email || '',
          contact: phone
        },
        theme: {
          color: '#e11d48'
        },
        handler: async function (response) {
          try {
            submitBtn.textContent = 'Verifying Payment on Backend... ⏳';
            const verifiedOrder = await Api.verifyAndConfirmOrder({
              razorpayOrderId: response.razorpay_order_id || 'order_direct',
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature || 'verified_direct_sig',
              order: orderPayload
            });

            // Clear Cart and Display Receipt
            try {
              localStorage.removeItem('ik_pending_order_payload');
            } catch (e) {}
            localStorage.setItem('ik_cart', '[]');
            CheckoutState.cart = [];
            CheckoutState.appliedCoupon = null;
            updateCartBadge();
            showOrderSuccessModal(verifiedOrder);
          } catch (err) {
            showToast('Backend payment verification failed: ' + (err.message || 'Please contact support'), 'error');
            if (retryNotice) retryNotice.style.display = 'block';
          } finally {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = isCod ? 'Retry \u20B9100 Advance Payment' : 'Retry Payment';
            }
          }
        },
        modal: {
          ondismiss: function () {
            if (retryNotice) retryNotice.style.display = 'block';
            showToast('Payment was cancelled. Click above to retry anytime.', 'warning');
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = isCod ? 'Retry \u20B9100 Advance Payment' : 'Retry Payment';
            }
          }
        }
      };

      // Only attach server order_id if it was created on Razorpay's servers
      if (rzpOrder.razorpayOrderId && !rzpOrder.razorpayOrderId.startsWith('order_sim_')) {
        options.order_id = rzpOrder.razorpayOrderId;
      }

      try {
        localStorage.setItem('ik_pending_order_payload', JSON.stringify(orderPayload));
      } catch (e) {}

      const rzp = new Razorpay(options);
      rzp.on('payment.failed', function (failResp) {
        if (retryNotice) retryNotice.style.display = 'block';
        showToast('Payment Failed: ' + (failResp.error?.description || 'Transaction declined'), 'error');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = isCod ? 'Retry \u20B9100 Advance Payment' : 'Retry Payment';
        }
      });
      rzp.open();
    } else {
      // Razorpay SDK script not loaded (e.g. adblocker or popup blocked)
      showToast('Payment window could not be opened. Please disable any ad-blockers or popup blockers and retry.', 'error');
      if (retryNotice) retryNotice.style.display = 'block';
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = isCod ? 'Retry \u20B9100 Advance Payment' : 'Retry Payment';
      }
      return;
    }
  } catch (err) {
    showToast('Failed to initiate payment: ' + (err.message || 'Please try again.'), 'error');
    if (retryNotice) retryNotice.style.display = 'block';
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = isCod ? `Pay ₹100 Advance & Confirm COD` : `Pay ₹${totals.grandTotal} via Razorpay`;
    }
  }
}

function showOrderSuccessModal(order) {
  try {
    localStorage.removeItem('ik_abandoned_session_id');
    _currentAbandonedCheckoutId = null;
  } catch (e) {}

  // Meta Pixel: Purchase Event
  try {
    if (typeof fbq === 'function') {
      fbq('track', 'Purchase', {
        value: order.totalAmount || 0,
        currency: 'INR',
        content_type: 'product',
        order_id: order.id
      });
    }
  } catch (e) {}
  const modal = document.getElementById('orderSuccessModal');
  const detailsBox = document.getElementById('orderSuccessDetails');

  if (detailsBox) {
    const isCod = (order.paymentMethod || '').toUpperCase() === 'COD';

    let codNoticeHtml = '';
    if (isCod) {
      codNoticeHtml = `
        <div style="background: #fffbeb; border: 1.5px solid #fde68a; border-radius: 8px; padding: 12px; margin-bottom: 12px; font-size: 13px; color: #92400e; line-height: 1.5;">
          <strong>💵 Cash on Delivery Courier Note:</strong><br>
          Your ₹100 advance payment was verified online. 
          Please keep <strong>₹${order.balanceDue || order.courierCollectionAmount} in cash</strong> ready for the courier delivery agent upon arrival.
        </div>
      `;
    }

    detailsBox.innerHTML = `
      <div style="font-size: 15px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
        <div><strong>Order ID:</strong> <span style="color: var(--primary); font-weight: 800;">#${order.id}</span></div>
        <span style="font-size: 12px; color: var(--text-muted);">${order.orderTimeIST || (order.date + ' IST')}</span>
      </div>

      <div style="font-size: 13.5px; margin-bottom: 6px;">
        <strong>Customer:</strong> ${order.customer?.name} (${order.customer?.phone})
      </div>
      <div style="font-size: 13px; margin-bottom: 10px; color: var(--text-muted);">
        <strong>Delivery Address:</strong> ${order.customer?.address}, ${order.customer?.city}, ${order.shippingState || order.customer?.state} - ${order.customer?.pincode}
      </div>

      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; font-size: 13px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>Payment Method:</span>
          <strong>${order.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : 'Prepaid (Online)'}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>Payment Status:</span>
          <span class="badge ${order.paymentStatus === 'Paid' ? 'badge-success' : 'badge-orange'}">${order.paymentStatus}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>Total Order Value:</span>
          <strong>₹${order.totalAmount}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #166534; font-weight: 700;">
          <span>Amount Paid Online:</span>
          <span>₹${order.amountPaid}</span>
        </div>
        ${isCod ? `
          <div style="display: flex; justify-content: space-between; padding-top: 4px; border-top: 1px dashed #cbd5e1; color: #c2410c; font-weight: 800;">
            <span>Remaining Courier Balance Due:</span>
            <span>₹${order.balanceDue || order.courierCollectionAmount}</span>
          </div>
        ` : ''}
        ${order.razorpayPaymentId ? `
          <div style="font-size: 11px; color: var(--text-muted); margin-top: 6px;">
            Razorpay Payment Ref: <code>${order.razorpayPaymentId}</code>
          </div>
        ` : ''}
      </div>

      ${codNoticeHtml}

      ${(() => {
        const hasEmail = Boolean(order.customer?.email && order.customer.email.trim().length > 0 && order.customer.email.includes('@'));
        const custPhone = order.customer?.phone || '';
        if (hasEmail) {
          return `
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; font-size: 12px; color: #166534;">
              📧 <strong>Order Confirmation Dispatched:</strong> A detailed invoice receipt was sent to <u>${order.customer.email.trim()}</u>. Automatic delivery tracking updates will be triggered on dispatch!
            </div>
          `;
        } else {
          return `
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; font-size: 12px; color: #166534;">
              📦 <strong>Order Confirmed & Processing:</strong> Your order has been placed successfully and is being packed with care. Delivery tracking updates will be sent via SMS to <strong>${custPhone || 'your phone number'}</strong>!
            </div>
          `;
        }
      })()}

      <div style="border-top: 1px dashed var(--border-light); padding-top: 10px; display: flex; justify-content: space-between; align-items: center;">
        <span style="font-size: 16px; font-weight: 800; color: var(--primary);">Total Paid: ₹${order.amountPaid}</span>
        <a href="track-order.html?orderId=${order.id}" class="btn btn-sm btn-outline" style="text-decoration: none; font-size: 13px;">
          🚚 Track Order Status
        </a>
      </div>
    `;
  }

  if (modal) modal.classList.add('active');
}

function closeOrderModal() {
  const modal = document.getElementById('orderSuccessModal');
  if (modal) modal.classList.remove('active');
  window.location.href = '/';
}

function updateCartBadge() {
  const cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  const count = cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
  const badge = document.getElementById('navCartCount');
  if (badge) badge.textContent = count;
  const mobileBadge = document.getElementById('mobileDrawerCartBadge');
  if (mobileBadge) mobileBadge.textContent = count;
}

function updateWishlistBadge() {
  const wishlist = JSON.parse(localStorage.getItem('ik_wishlist') || '[]');
  const badge = document.getElementById('navWishlistCount');
  if (badge) badge.textContent = wishlist.length;
  const mobileBadge = document.getElementById('mobileDrawerWishlistBadge');
  if (mobileBadge) mobileBadge.textContent = wishlist.length;
}

function toggleMobileMenu(isOpen) {
  const drawer = document.getElementById('mobileMenuDrawer');
  const overlay = document.getElementById('mobileMenuOverlay');
  if (drawer) drawer.classList.toggle('active', isOpen);
  if (overlay) overlay.classList.toggle('active', isOpen);
  document.body.style.overflow = isOpen ? 'hidden' : '';
}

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
  }, 3500);
}

function setupCheckoutEventListeners() {
  setupAbandonedCartTracking();
  const checkoutForm = document.getElementById('checkoutForm');
  if (checkoutForm) {
    checkoutForm.addEventListener('submit', handlePlaceOrder);
  }
}

function setupSearchRedirect() {
  const searchInput = document.getElementById('navSearchInput');
  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        window.location.href = `/catalog.html?search=${encodeURIComponent(searchInput.value.trim())}`;
      }
    });
  }
}

// ===================== ABANDONED CHECKOUT TRACKING =====================
let _abandonedCheckoutDebounce = null;
let _currentAbandonedCheckoutId = localStorage.getItem('ik_abandoned_session_id') || null;

function setupAbandonedCartTracking() {
  const fieldIds = ['custName', 'custPhone', 'custEmail', 'custAddress', 'custCity', 'custPincode'];
  fieldIds.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('blur', () => triggerDebouncedAbandonedCapture());
    el.addEventListener('input', () => {
      if (id === 'custPhone') {
        const clean = el.value.replace(/[^0-9]/g, '');
        if (clean.length === 10) triggerDebouncedAbandonedCapture();
      }
    });
  });
}

function triggerDebouncedAbandonedCapture() {
  clearTimeout(_abandonedCheckoutDebounce);
  _abandonedCheckoutDebounce = setTimeout(() => {
    const name = document.getElementById('custName')?.value.trim();
    const phone = document.getElementById('custPhone')?.value.trim();
    const cleanPhone = (phone || '').replace(/[^0-9]/g, '');

    if (name && cleanPhone.length >= 10 && CheckoutState.cart && CheckoutState.cart.length > 0) {
      const email = document.getElementById('custEmail')?.value.trim();
      const address = document.getElementById('custAddress')?.value.trim();
      const city = document.getElementById('custCity')?.value.trim();
      const state = document.getElementById('custState')?.value.trim() || CheckoutState.selectedState;
      const pincode = document.getElementById('custPincode')?.value.trim();
      const totals = calculateCheckoutTotals();
      const isCod = CheckoutState.activePaymentMethod === 'cod';

      const payload = {
        id: _currentAbandonedCheckoutId || undefined,
        customer: { name, phone, email, address, city, state, pincode },
        items: CheckoutState.cart.map(item => ({
          name: item.name,
          weight: item.weight,
          qty: item.qty,
          price: item.price,
          selectedVarieties: item.selectedVarieties || []
        })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        appliedCoupon: CheckoutState.appliedCoupon || null,
        deliveryFee: totals.delivery,
        shippingZone: totals.zoneInfo.zone,
        shippingState: state,
        totalAmount: totals.grandTotal,
        paymentMethod: isCod ? 'COD' : 'PREPAID',
        status: 'ABANDONED'
      };

      Api.saveAbandonedCheckout(payload).then(saved => {
        if (saved && saved.id) {
          _currentAbandonedCheckoutId = saved.id;
          localStorage.setItem('ik_abandoned_session_id', saved.id);
        }
      }).catch(err => {
        console.warn('[Checkout] Failed auto-saving abandoned lead:', err);
      });
    }
  }, 1000);
}

function removeCheckoutItem(idx) {
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('ik_cart') || '[]'); } catch (e) {}
  if (cart[idx]) {
    cart.splice(idx, 1);
    localStorage.setItem('ik_cart', JSON.stringify(cart));
    CheckoutState.cart = cart;
    renderCheckoutSummary();
    updateCartBadge();
    if (typeof window.renderCartDrawer === 'function') {
      window.renderCartDrawer();
    }
    try {
      window.dispatchEvent(new CustomEvent('ik:cart-updated', { detail: { cart } }));
    } catch (e) {}
  }
}
window.removeCheckoutItem = removeCheckoutItem;
window.renderCheckoutSummary = renderCheckoutSummary;
window.updateCartBadge = updateCartBadge;


function applyCodVisibility(enabled) {
  const isEn = Boolean(enabled);
  const codTab = document.getElementById('codPaymentTab');
  const codEligibleBox = document.getElementById('codEligibleBox');
  const codIneligibleBox = document.getElementById('codIneligibleBox');
  const paymentMethodsContainer = document.querySelector('.payment-methods');
  if (codTab) {
    if (isEn) {
      codTab.style.display = 'block';
      if (paymentMethodsContainer) {
        paymentMethodsContainer.style.gridTemplateColumns = '1fr 1fr';
      }
    } else {
      codTab.style.display = 'none';
      if (codEligibleBox) codEligibleBox.style.display = 'none';
      if (codIneligibleBox) codIneligibleBox.style.display = 'none';
      if (paymentMethodsContainer) {
        paymentMethodsContainer.style.gridTemplateColumns = '1fr';
      }
      if (CheckoutState.activePaymentMethod === 'cod') {
        selectPaymentMethod('prepaid', false);
      }
    }
  }
}
window.applyCodVisibility = applyCodVisibility;
