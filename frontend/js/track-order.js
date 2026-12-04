/**
 * KidsandCloud — Customer Order Tracking Logic
 * Enables customers to search and view their order status, tracking number, courier, and step-by-step progress.
 * Read-only interface for customers.
 */

document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();

  // Check URL query parameters for ?orderId=IK-... and optional &phone=...
  const urlParams = new URLSearchParams(window.location.search);
  const orderIdParam = urlParams.get('orderId');
  const phoneParam = urlParams.get('phone') || urlParams.get('mobile');

  if (orderIdParam) {
    const input = document.getElementById('orderSearchInput');
    if (input) input.value = orderIdParam;
  }
  if (phoneParam) {
    const phoneInput = document.getElementById('orderPhoneInput');
    if (phoneInput) phoneInput.value = phoneParam;
  }

  // Only auto-track if both Order ID and Phone are provided in URL
  if (orderIdParam && phoneParam) {
    trackOrder(orderIdParam, phoneParam);
  }
});

function updateCartBadge() {
  const cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
  const totalCount = cart.reduce((sum, item) => sum + (Number(item.qty || item.quantity) || 1), 0);
  const badge = document.getElementById('navCartCount') || document.getElementById('headerCartBadge');
  const mobileBadge = document.getElementById('mobileDrawerCartBadge');
  if (badge) badge.textContent = totalCount;
  if (mobileBadge) mobileBadge.textContent = totalCount;
}

function toggleMobileMenu(show) {
  const drawer = document.getElementById('mobileMenuDrawer');
  const overlay = document.getElementById('mobileMenuOverlay');
  if (!drawer || !overlay) return;

  const isOpen = !!show;
  drawer.classList.toggle('active', isOpen);
  drawer.classList.toggle('open', isOpen);
  overlay.classList.toggle('active', isOpen);
  overlay.classList.toggle('open', isOpen);
  document.body.style.overflow = isOpen ? 'hidden' : '';
}
window.toggleMobileMenu = toggleMobileMenu;

/**
 * Normalizes any Order ID input (case-insensitive, trims spaces, removes leading #, auto-prefixes IK-)
 */
function normalizeOrderId(rawId) {
  if (!rawId) return '';
  let clean = String(rawId).trim().replace(/^#+/, '').trim().toUpperCase();
  if (/^\d{4}-\d+$/.test(clean)) {
    clean = 'IK-' + clean;
  }
  return clean;
}

/**
 * Extracts the core 10 digits from any phone number (+91, 91, 0, spaces, hyphens, etc.)
 */
function cleanPhoneTo10Digits(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

function quickTrack(orderId, phone) {
  const input = document.getElementById('orderSearchInput');
  const phoneInput = document.getElementById('orderPhoneInput');
  if (input) input.value = orderId || '';
  if (phoneInput && phone) phoneInput.value = phone;
  if (orderId && phone) trackOrder(orderId, phone);
}

async function handleTrackOrderSubmit(event) {
  if (event) event.preventDefault();
  const idInput = document.getElementById('orderSearchInput');
  const phoneInput = document.getElementById('orderPhoneInput');

  const orderId = (idInput?.value || '').trim();
  const phone = (phoneInput?.value || '').trim();

  if (!orderId) {
    if (idInput) idInput.focus();
    return;
  }
  if (!phone) {
    if (phoneInput) phoneInput.focus();
    return;
  }

  trackOrder(orderId, phone);
}

async function trackOrder(orderId, enteredPhone) {
  const container = document.getElementById('trackingDetailsContainer');
  const notFound = document.getElementById('trackingNotFoundState');
  const notFoundIcon = document.getElementById('trackingNotFoundIcon');
  const notFoundTitle = document.getElementById('trackingNotFoundTitle');
  const notFoundMsg = document.getElementById('trackingNotFoundMsg');
  const btn = document.getElementById('trackSearchBtn');

  const cleanId = normalizeOrderId(orderId);
  const cleanEnteredPhone = cleanPhoneTo10Digits(enteredPhone);

  if (btn) btn.innerHTML = '<span>⏳ Verifying Order &amp; Phone...</span>';

  try {
    const order = await Api.getOrderById(cleanId);

    if (!order) {
      if (container) container.style.display = 'none';
      if (notFound) {
        if (notFoundIcon) notFoundIcon.textContent = '🔎';
        if (notFoundTitle) notFoundTitle.textContent = 'Order Not Found';
        if (notFoundMsg) notFoundMsg.textContent = `We could not locate an order matching ID "${orderId}". Please check the ID mentioned in your confirmation email or invoice.`;
        notFound.style.display = 'block';
        notFound.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      return;
    }

    // Two-factor verification: Customer phone MUST match order registered phone
    const orderPhone = order.customer?.phone || '';
    const cleanOrderPhone = cleanPhoneTo10Digits(orderPhone);

    if (!cleanEnteredPhone || cleanEnteredPhone !== cleanOrderPhone) {
      // SECURITY BLOCK: Mismatch! Do NOT reveal order details, address, or items!
      if (container) container.style.display = 'none';
      if (notFound) {
        if (notFoundIcon) notFoundIcon.textContent = '🔒';
        if (notFoundTitle) notFoundTitle.textContent = 'Mobile Number Verification Failed';
        if (notFoundMsg) notFoundMsg.textContent = `Order #${order.id} was found, but the mobile number entered does not match the registered customer phone number for this order. For privacy and security, tracking details are only shown when the mobile number matches.`;
        notFound.style.display = 'block';
        notFound.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      return;
    }

    // SUCCESS: Dual verification passed! Display live tracking journey
    if (notFound) notFound.style.display = 'none';
    if (container) {
      container.innerHTML = renderTrackingView(order);
      container.style.display = 'block';
      container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  } catch (err) {
    console.error('Error tracking order:', err);
    if (notFound) {
      if (notFoundTitle) notFoundTitle.textContent = 'Search Error';
      if (notFoundMsg) notFoundMsg.textContent = 'An error occurred while looking up tracking information. Please check your network connection and try again.';
      notFound.style.display = 'block';
    }
  } finally {
    if (btn) btn.innerHTML = '<span>🔎 Track Order Status</span>';
  }
}

function formatStatusTime(val) {
  if (!val) return '';
  const str = String(val).trim();
  if (str.includes('IST')) {
    return str.replace(/\s*IST\s*$/, '').trim();
  }
  if (str.includes('T') || str.includes('Z')) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      return d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const parts = str.split('-');
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return `${parts[2]} ${months[parseInt(parts[1], 10) - 1]} ${parts[0]}`;
  }
  return str;
}

function renderTrackingView(order) {
  const status = order.status || 'Pending';
  const trk = order.tracking || null;
  const hasTracking = trk && (trk.trackingNumber || trk.carrier);

  let currentStepIdx = 0;
  if (status === 'Processing') currentStepIdx = 1;
  else if (status === 'Shipped') currentStepIdx = 2;
  else if (status === 'Delivered') currentStepIdx = 3;
  else if (status === 'Cancelled') currentStepIdx = -1;

  const statusTimestamps = order.statusTimestamps || {};

  // Step 1: Order Placed Timestamp
  const placedTimeRaw = statusTimestamps['Pending'] || order.orderTimeIST || order.date || order.createdAt;
  const placedTimeFmt = formatStatusTime(placedTimeRaw);

  // Step 2: Packing & Ground Timestamp
  // Recorded exact timestamp when order was moved to Processing
  const processingTimeRaw = order.processingDate || statusTimestamps['Processing'];
  const processingTimeFmt = formatStatusTime(processingTimeRaw);

  // Step 3: Shipped Timestamp
  // Recorded exact timestamp when order was moved to Shipped / Dispatched
  const shippedTimeRaw = order.shippedDate || trk?.shippedDate || statusTimestamps['Shipped'];
  const shippedTimeFmt = formatStatusTime(shippedTimeRaw);

  // Step 4: Delivered Timestamp
  // Recorded exact timestamp when order was marked Delivered
  const deliveredTimeRaw = order.deliveredDate || statusTimestamps['Delivered'];
  const deliveredTimeFmt = formatStatusTime(deliveredTimeRaw);

  // Formatted step subtitles with live timestamp updates
  const step1Sub = placedTimeFmt
    ? `<div class="step-time-val">${placedTimeFmt}</div><div class="step-sub-note">Received</div>`
    : `<div class="step-sub-note">Received</div>`;

  const step2Sub = (currentStepIdx >= 1 && processingTimeFmt)
    ? `<div class="step-time-val">${processingTimeFmt}</div><div class="step-sub-note">Packed with care</div>`
    : `<div class="step-sub-note">Packed with care</div>`;

  const carrierName = trk?.carrier ? trk.carrier : 'Handed to Courier';
  const step3Sub = (currentStepIdx >= 2 && shippedTimeFmt)
    ? `<div class="step-time-val">${shippedTimeFmt}</div><div class="step-sub-note">${carrierName}</div>`
    : (currentStepIdx >= 2
      ? `<div class="step-sub-note">${carrierName}</div>`
      : `<div class="step-sub-note">Handed to Courier</div>`);

  const step4Sub = (currentStepIdx >= 3 && deliveredTimeFmt)
    ? `<div class="step-time-val" style="color: #15803d;">${deliveredTimeFmt}</div><div class="step-sub-note" style="color: #16a34a; font-weight: 600;">Delivered</div>`
    : (currentStepIdx >= 3
      ? `<div class="step-time-val" style="color: #15803d;">Completed</div><div class="step-sub-note" style="color: #16a34a;">Delivered</div>`
      : `<div class="step-sub-note">${trk?.estimatedDelivery || 'Expected soon'}</div>`);

  // Stepper calculations (4 Steps: Placed -> Processing -> Shipped -> Delivered)
  const steps = [
    { key: 'Pending', label: 'Order Placed', icon: '📝', sub: step1Sub },
    { key: 'Processing', label: 'Packing & Quality Check', icon: '📦', sub: step2Sub },
    { key: 'Shipped', label: 'Shipped', icon: '🚚', sub: step3Sub },
    { key: 'Delivered', label: 'Delivered', icon: '✅', sub: step4Sub }
  ];

  const progressPercent = currentStepIdx === -1 ? 0 : (currentStepIdx / (steps.length - 1)) * 100;

  return `
    <div class="tracking-result-box">
      <!-- Header -->
      <div class="tracking-result-header">
        <div>
          <span style="font-size: 11px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Order Details</span>
          <h2 style="font-size: 22px; font-weight: 800; color: #0f172a; margin: 4px 0 0; word-break: break-word;">
            ${order.id}
          </h2>
          <div style="font-size: 13px; color: #64748b; margin-top: 4px; line-height: 1.4;">
            Placed on <strong>${order.date || 'Recently'}</strong> &middot; Payment: <strong>${order.paymentMethod || 'Prepaid'}</strong> (${order.paymentStatus || 'PAID'})
          </div>
        </div>

        <div class="tracking-header-status-box">
          <span style="font-size: 11px; color: #64748b; font-weight: 700; text-transform: uppercase;">Current Fulfillment Status</span>
          <div style="margin-top: 2px;">
            ${getStatusBadgeHtml(status)}
          </div>
        </div>
      </div>

      <!-- Step by Step Shipment Stepper -->
      ${status === 'Cancelled' ? `
        <div style="padding: 28px; text-align: center; background: #fef2f2; border-bottom: 1px solid #fee2e2;">
          <div style="font-size: 32px;">❌</div>
          <h4 style="color: #991b1b; font-size: 18px; margin: 6px 0;">This order has been cancelled</h4>
          <p style="color: #b91c1c; font-size: 13px; margin: 0;">If you have any questions or require assistance, please contact our customer support team.</p>
        </div>
      ` : `
        <div class="tracking-stepper-wrapper">
          <div class="tracking-stepper" style="--mobile-progress-height: ${progressPercent}%;">
            <div class="stepper-progress-bar" style="width: calc(${progressPercent}% - 30px);"></div>
            ${steps.map((st, idx) => {
              const isCompleted = idx < currentStepIdx;
              const isActive = idx === currentStepIdx;
              let itemClass = '';
              if (isActive) itemClass = 'active';
              else if (isCompleted) itemClass = 'completed';

              return `
                <div class="step-item ${itemClass}">
                  <div class="step-icon-circle">
                    ${isCompleted ? '✓' : st.icon}
                  </div>
                  <div class="step-content-mobile">
                    <div class="step-label">${st.label}</div>
                    <div class="step-subtext">${st.sub}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `}

      <!-- Shipment Tracking Information Card -->
      ${hasTracking ? `
        <div class="tracking-shipment-pill">
          <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
            <div style="width: 44px; height: 44px; border-radius: 10px; background: #dbeafe; display: flex; align-items: center; justify-content: center; font-size: 22px; flex-shrink: 0;">
              🚚
            </div>
            <div style="flex: 1; min-width: 200px;">
              <div style="font-size: 12px; text-transform: uppercase; font-weight: 700; color: #1e40af; letter-spacing: 0.5px;">
                Logistics Partner: ${trk.carrier || 'Domestic Courier'}
              </div>
              <div style="font-size: 15px; font-weight: 800; font-family: monospace; color: #0f172a; margin-top: 2px; word-break: break-all;">
                Tracking Number: ${trk.trackingNumber || 'N/A'}
              </div>
              ${trk.notes ? `<div style="font-size: 13px; color: #475569; margin-top: 4px;">ℹ️ <em>${trk.notes}</em></div>` : ''}
              ${trk.estimatedDelivery ? `<div style="font-size: 12px; color: #059669; font-weight: 600; margin-top: 4px;">🗓️ Estimated Delivery: ${trk.estimatedDelivery}</div>` : ''}
            </div>
          </div>

          <div style="margin-top: 6px;">
            ${trk.trackingUrl ? `
              <a href="${trk.trackingUrl}" target="_blank" rel="noopener" class="btn btn-primary" style="padding: 10px 18px; font-size: 13px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
                <span>Track on Carrier Website</span>
                <span>↗</span>
              </a>
            ` : `
              <span style="font-size: 12px; color: #64748b; background: #fff; padding: 6px 12px; border-radius: 6px; border: 1px solid #cbd5e1; display: inline-block;">
                Dispatched via ${trk.carrier || 'Speed Post'}
              </span>
            `}
          </div>
        </div>
      ` : (status === 'Shipped' ? `
        <div class="tracking-notice-pill" style="background: #fffbeb; border-color: #fde68a; color: #92400e;">
          <span style="font-size: 20px; flex-shrink: 0; line-height: 1;">📦</span>
          <div>
            <strong style="color: #78350f; font-size: 14px;">Order Dispatched:</strong><br>
            Your order has been handed over to the courier. Live tracking updates will appear here as soon as scanned at the courier hub.
          </div>
        </div>
      ` : (status !== 'Cancelled' && status !== 'Delivered' ? `
        <div class="tracking-notice-pill">
          <span style="font-size: 20px; flex-shrink: 0; line-height: 1;">ℹ️</span>
          <div>
            <strong style="color: #14532d; font-size: 14px;">Tracking Update Notice:</strong><br>
            Your order is being freshly prepared and packed. Live courier tracking details are normally updated by <strong>8:00 PM</strong>.
          </div>
        </div>
      ` : ''))}

      <!-- Order Summary Details Grid -->
      <div class="tracking-order-summary-grid">
        <!-- Shipping Destination -->
        <div class="tracking-summary-card">
          <h4 style="font-size: 13px; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; margin-bottom: 10px; font-weight: 700;">
            📍 Delivery Address
          </h4>
          <div style="font-size: 14px; color: #1e293b; line-height: 1.6; word-break: break-word;">
            <strong>${order.customer?.name || 'Customer'}</strong><br>
            ${order.customer?.address || ''}<br>
            ${order.customer?.city || ''}, ${order.customer?.state || 'Tamil Nadu'} - ${order.customer?.pincode || ''}<br>
            <span style="color: #64748b;">Phone:</span> ${order.customer?.phone || 'N/A'}
          </div>
        </div>

        <!-- Ordered Items -->
        <div class="tracking-summary-card">
          <h4 style="font-size: 13px; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; margin-bottom: 10px; font-weight: 700;">
            🛍️ Package Contents (${order.items?.length || 0} items)
          </h4>
          <ul style="list-style: none; padding: 0; margin: 0; font-size: 13px; color: #334155;">
            ${(order.items || []).map(i => `
              <li style="display: flex; justify-content: space-between; align-items: flex-start; padding: 8px 0; border-bottom: 1px dashed #f1f5f9; gap: 12px;">
                <span style="word-break: break-word; line-height: 1.4; flex: 1;"><strong>${i.qty}×</strong> ${i.name} <em style="color: #64748b; display: block; font-size: 11.5px;">(${i.weight || 'Standard'})</em></span>
                <span style="font-weight: 700; white-space: nowrap; color: #0f172a;">₹${i.price * i.qty}</span>
              </li>
            `).join('')}
          </ul>
          ${((order.paymentMethod || '').toUpperCase() === 'COD') ? `
            <div style="margin-top: 12px; padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 13px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px; font-weight: 700; color: #0f172a;">
                <span>Total Order Amount:</span>
                <span style="white-space: nowrap;">₹${order.totalAmount}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #15803d; font-weight: 600;">
                <span>✅ Advance Paid Online:</span>
                <span style="white-space: nowrap;">-₹${order.amountPaid || 100}</span>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 6px 8px; background: #fffbeb; border: 1.5px dashed #f59e0b; border-radius: 6px; font-weight: 800; color: #b45309;">
                <span>💵 Cash for Courier Boy:</span>
                <span style="white-space: nowrap;">₹${order.balanceDue || (order.totalAmount - (order.amountPaid || 100))}</span>
              </div>
            </div>
          ` : `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding-top: 12px; border-top: 1.5px solid #e2e8f0; font-size: 15px; font-weight: 800; color: var(--primary, #0f5132);">
              <span>Total Paid Online:</span>
              <span style="white-space: nowrap;">₹${order.totalAmount}</span>
            </div>
          `}
        </div>
      </div>
    </div>
  `;
}

function getStatusBadgeHtml(status) {
  if (status === 'Delivered') {
    return `<span style="background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 6px 14px; border-radius: 20px; font-weight: 700; font-size: 13px;">✅ Delivered</span>`;
  }
  if (status === 'Shipped') {
    return `<span style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 6px 14px; border-radius: 20px; font-weight: 700; font-size: 13px;">🚚 In Transit / Shipped</span>`;
  }
  if (status === 'Processing') {
    return `<span style="background: #fffbeb; color: #b45309; border: 1px solid #fde68a; padding: 6px 14px; border-radius: 20px; font-weight: 700; font-size: 13px;">📦 Packing & Processing</span>`;
  }
  if (status === 'Cancelled') {
    return `<span style="background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 6px 14px; border-radius: 20px; font-weight: 700; font-size: 13px;">❌ Cancelled</span>`;
  }
  return `<span style="background: #f8fafc; color: #475569; border: 1px solid #e2e8f0; padding: 6px 14px; border-radius: 20px; font-weight: 700; font-size: 13px;">⏳ Order Placed (Pending)</span>`;
}




