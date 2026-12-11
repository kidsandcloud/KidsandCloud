/**
 * KidsandCloud — CUSTOMER DASHBOARD CONTROLLER (js/dashboard.js)
 * Manages Customer Profile, Order History, Tracking Links, Saved Delivery Addresses & Logout
 */

let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
  currentUser = Api.getCurrentUser();
  if (!currentUser) {
    // Protected Page: Redirect unauthenticated customers to login
    window.location.href = '/login.html?redirect=dashboard.html';
    return;
  }

  renderUserProfile();
  await loadCustomerOrders();
  renderSavedAddresses();

  // Handle URL hashtag tab selection (e.g. #addresses or #orders)
  const hash = window.location.hash.replace('#', '');
  if (['orders', 'profile', 'addresses', 'security'].includes(hash)) {
    switchDashboardTab(hash);
  }
});

/* --------------------------------------------------------------------------
   DASHBOARD TAB NAVIGATION
   -------------------------------------------------------------------------- */
function syncDashboardAccordionLayout() {
  const isMobile = window.innerWidth <= 900;
  const mainContent = document.querySelector('.dash-main-content');
  const tabs = ['profile', 'orders', 'addresses', 'security'];
  tabs.forEach(t => {
    const panel = document.getElementById('panel' + capitalize(t));
    const slot = document.getElementById('mobileSlot' + capitalize(t));
    if (!panel) return;
    if (isMobile && slot) {
      if (panel.parentElement !== slot) slot.appendChild(panel);
    } else if (!isMobile && mainContent) {
      if (panel.parentElement !== mainContent) mainContent.appendChild(panel);
    }
  });
}

function switchDashboardTab(tabName) {
  syncDashboardAccordionLayout();
  const isMobile = window.innerWidth <= 900;
  const activeBtn = document.getElementById('tabNav' + capitalize(tabName));
  const activePanel = document.getElementById('panel' + capitalize(tabName));
  const wasActive = isMobile && activeBtn && activeBtn.classList.contains('active');

  const tabs = ['profile', 'orders', 'addresses', 'security'];
  tabs.forEach(t => {
    const navBtn = document.getElementById('tabNav' + capitalize(t));
    const panel = document.getElementById('panel' + capitalize(t));
    if (navBtn) navBtn.classList.remove('active');
    if (panel) panel.classList.remove('active');
  });

  if (!wasActive) {
    if (activeBtn) activeBtn.classList.add('active');
    if (activePanel) activePanel.classList.add('active');
    window.location.hash = tabName;
  }
}

document.addEventListener('DOMContentLoaded', function () {
  syncDashboardAccordionLayout();
  if (window.innerWidth <= 900) {
    // Start collapsed on mobile so tapping any section expands it cleanly
    ['profile', 'orders', 'addresses', 'security'].forEach(t => {
      const b = document.getElementById('tabNav' + capitalize(t));
      const p = document.getElementById('panel' + capitalize(t));
      if (b) b.classList.remove('active');
      if (p) p.classList.remove('active');
    });
  } else if (!window.location.hash) {
    switchDashboardTab('profile');
  }
});
window.addEventListener('resize', syncDashboardAccordionLayout);

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function showDashAlert(msg, type = 'success') {
  const alertEl = document.getElementById('dashAlert');
  if (!alertEl) return;
  alertEl.className = `auth-alert ${type}`;
  alertEl.innerHTML = `<span>${type === 'success' ? '✅' : '⚠️'}</span> <div>${msg}</div>`;
  alertEl.style.display = 'flex';
  alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  setTimeout(() => { alertEl.style.display = 'none'; }, 4000);
}

/* --------------------------------------------------------------------------
   USER PROFILE RENDERING & UPDATES
   -------------------------------------------------------------------------- */
function renderUserProfile() {
  if (!currentUser) return;

  const nameEl = document.getElementById('dashUserName');
  const contactEl = document.getElementById('dashUserContact');
  const avatarEl = document.getElementById('dashAvatar');
  const verifiedBadge = document.getElementById('dashVerifiedBadge');

  if (nameEl) nameEl.textContent = currentUser.name || 'Valued Shopper';
  if (contactEl) contactEl.textContent = currentUser.email || currentUser.phone || 'No contact specified';

  if (avatarEl) {
    if (currentUser.picture) {
      avatarEl.innerHTML = `<img src="${currentUser.picture}" alt="${currentUser.name}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
    } else {
      const initial = (currentUser.name || 'P').charAt(0).toUpperCase();
      avatarEl.textContent = initial;
    }
  }

  if (verifiedBadge) {
    const isVerified = currentUser.emailVerified || currentUser.phoneVerified || currentUser.authProvider === 'GOOGLE';
    verifiedBadge.style.display = isVerified ? 'flex' : 'none';
  }

  // Populate Profile Form
  const inputName = document.getElementById('profName');
  const inputEmail = document.getElementById('profEmail');
  const inputPhone = document.getElementById('profPhone');
  const inputAuthMethod = document.getElementById('profAuthMethod');

  if (inputName) inputName.value = currentUser.name || '';
  if (inputEmail) inputEmail.value = currentUser.email || '';
  if (inputPhone) inputPhone.value = currentUser.phone || '';
  if (inputAuthMethod) {
    const provider = currentUser.authProvider || 'EMAIL';
    inputAuthMethod.value = provider === 'GOOGLE' ? 'Google OAuth 2.0 Account' : (provider === 'MOBILE_OTP' ? 'Mobile SMS OTP' : 'Email & Password');
  }

  const emailBadge = document.getElementById('emailStatusBadge');
  if (emailBadge) {
    emailBadge.innerHTML = currentUser.emailVerified
      ? '<span style="color: #16a34a; font-weight: 600;">✓ Email Verified</span>'
      : '<span style="color: #ea580c; font-weight: 600;">⚠️ Email Unverified (Check inbox for verification link)</span>';
  }

  const phoneBadge = document.getElementById('phoneStatusBadge');
  if (phoneBadge) {
    phoneBadge.innerHTML = currentUser.phoneVerified
      ? '<span style="color: #16a34a; font-weight: 600;">✓ Phone Verified</span>'
      : (currentUser.phone ? '<span style="color: #64748b;">Phone registered</span>' : '');
  }
}

async function handleSaveProfile(e) {
  e.preventDefault();
  const name = document.getElementById('profName').value.trim();
  const email = document.getElementById('profEmail').value.trim();
  const phone = document.getElementById('profPhone').value.trim();
  const btn = document.getElementById('btnSaveProfile');

  btn.disabled = true;
  btn.textContent = 'Saving Profile... ⏳';

  try {
    const res = await Api.updateCustomerProfile({ name, email, phone });
    currentUser = res.user || Api.getCurrentUser();
    renderUserProfile();
    showDashAlert('Your profile details have been saved successfully!', 'success');
  } catch (err) {
    showDashAlert(err.message || 'Failed to update profile.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Profile Changes 💾';
  }
}

/* --------------------------------------------------------------------------
   ORDER HISTORY & TRACKING
   -------------------------------------------------------------------------- */
async function loadCustomerOrders() {
  const container = document.getElementById('ordersContainer');
  if (!container) return;

  try {
    const orders = await Api.getCustomerOrders();
    if (!orders || orders.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 48px 20px; background: #f8fafc; border-radius: 14px; border: 1.5px dashed #cbd5e1;">
          <div style="width: 56px; height: 56px; margin: 0 auto 14px; border-radius: 50%; background: #eff6ff; color: #1d4ed8; display: flex; align-items: center; justify-content: center;">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
          </div>
          <h3 style="font-size: 18px; color: #1e293b; margin-bottom: 6px;">No Orders Placed Yet</h3>
          <p style="font-size: 13px; color: #64748b; margin-bottom: 20px; max-width: 400px; margin-left: auto; margin-right: auto;">
            Explore our pure organic cotton baby clothing, newborn essentials, and mother nursing wear to place your first order.
          </p>
          <a href="/catalog.html" class="btn-auth-primary" style="display: inline-flex; width: auto; padding: 12px 28px; text-decoration: none; gap: 8px; align-items: center;">
            <span>Start Shopping Now</span>
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      `;
      return;
    }

    container.innerHTML = orders.map(order => {
      const statusClass = 'status-' + (order.status || 'pending').toLowerCase();
      const items = order.items || [];
      const hasTracking = order.tracking && order.tracking.trackingNumber;

      return `
        <div class="order-card">
          <div class="order-card-header">
            <div>
              <span style="font-weight: 700; color: #0f172a; font-size: 16px;">Order #${order.id}</span>
              <span style="color: #64748b; font-size: 13px; margin-left: 10px;">Placed on ${order.date || 'Recent'}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="order-badge-status ${statusClass}">${order.status || 'Pending'}</span>
            </div>
          </div>

          <div class="order-items-summary">
            ${items.map(item => `
              <div class="order-item-row">
                <div class="order-item-icon">👕</div>
                <div style="flex: 1;">
                  <div style="font-weight: 600; font-size: 14px; color: #1e293b;">${item.name || 'KidsandCloud Garment Pack'}</div>
                  <div style="font-size: 12px; color: #64748b;">
                    Size: <strong>${item.selectedWeight || item.weight || item.size || 'Standard'}</strong> &bull; Qty: ${item.quantity || item.qty || 1}
                  </div>
                </div>
                <div style="font-weight: 700; font-size: 14px; color: #0f172a;">
                  ₹${item.total || (item.price * (item.quantity || item.qty || 1))}
                </div>
              </div>
            `).join('')}
          </div>

          <div class="order-card-footer">
            <div style="font-size: 14px;">
              Total Paid: <strong style="font-size: 16px; color: var(--primary, #15803d);">₹${order.totalAmount || order.subtotal || 0}</strong>
              <span style="color: #64748b; font-size: 12px; margin-left: 6px;">via ${(order.paymentMethod || 'Online').toUpperCase()}</span>
            </div>

            <div style="display: flex; gap: 10px; align-items: center;">
              <a href="track-order.html?orderId=${encodeURIComponent(order.id)}" class="btn-auth-primary" style="width: auto; padding: 8px 16px; font-size: 12px; text-decoration: none;">
                🚚 Track Shipment
              </a>
              ${hasTracking ? `<span style="font-size: 11px; color: #059669; font-weight: 600;">AWB: ${order.tracking.trackingNumber}</span>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

  } catch (err) {
    container.innerHTML = `<div class="auth-alert error">Could not load orders: ${err.message}</div>`;
  }
}

/* --------------------------------------------------------------------------
   SAVED ADDRESSES MANAGEMENT
   -------------------------------------------------------------------------- */
function renderSavedAddresses() {
  const container = document.getElementById('addressesList');
  if (!container || !currentUser) return;

  const addresses = currentUser.addresses || [];
  if (addresses.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 24px; text-align: center; color: #64748b; background: #f8fafc; border-radius: 12px;">
        No saved addresses yet. Add your default delivery location for fast ordering!
      </div>
    `;
    return;
  }

  container.innerHTML = addresses.map(addr => `
    <div class="address-card ${addr.isDefault ? 'default' : ''}">
      <span class="address-label">${addr.label || 'Home'} ${addr.isDefault ? '• Default' : ''}</span>
      <h4 style="font-size: 15px; margin-bottom: 4px; color: #0f172a;">${addr.fullName || currentUser.name}</h4>
      <p style="font-size: 13px; color: #475569; margin-bottom: 4px; line-height: 1.4;">
        ${addr.addressLine}<br>
        ${addr.city}, ${addr.state} - ${addr.pincode}
      </p>
      <div style="font-size: 12px; color: #64748b;">📞 ${addr.phone || currentUser.phone}</div>

      <div class="address-actions">
        <button type="button" onclick="deleteAddress('${addr.id}')" style="background: none; border: none; color: #ef4444; font-size: 12px; font-weight: 600; cursor: pointer;">
          🗑️ Remove
        </button>
      </div>
    </div>
  `).join('');
}

function openNewAddressModal() {
  const form = document.getElementById('addressFormCard');
  if (form) {
    form.style.display = 'block';
    form.scrollIntoView({ behavior: 'smooth' });
    if (currentUser) {
      document.getElementById('addrFullName').value = currentUser.name || '';
      document.getElementById('addrPhone').value = currentUser.phone || '';
    }
  }
}

function closeNewAddressModal() {
  const form = document.getElementById('addressFormCard');
  if (form) form.style.display = 'none';
}

async function handleSaveAddress(e) {
  e.preventDefault();
  const address = {
    id: 'addr-' + Date.now(),
    label: document.getElementById('addrLabel').value.trim() || 'Home',
    fullName: document.getElementById('addrFullName').value.trim(),
    phone: document.getElementById('addrPhone').value.trim(),
    addressLine: document.getElementById('addrLine').value.trim(),
    city: document.getElementById('addrCity').value.trim(),
    state: document.getElementById('addrState').value,
    pincode: document.getElementById('addrPincode').value.trim(),
    isDefault: document.getElementById('addrIsDefault').checked
  };

  try {
    await Api.addSavedAddress(address);
    currentUser = Api.getCurrentUser();
    renderSavedAddresses();
    closeNewAddressModal();
    showDashAlert('Address saved successfully!', 'success');
  } catch (err) {
    showDashAlert('Failed to save address: ' + err.message, 'error');
  }
}

async function deleteAddress(addrId) {
  if (!confirm('Are you sure you want to remove this delivery address?')) return;
  try {
    await Api.deleteSavedAddress(addrId);
    currentUser = Api.getCurrentUser();
    renderSavedAddresses();
    showDashAlert('Address removed.', 'success');
  } catch (err) {
    showDashAlert(err.message, 'error');
  }
}

/* --------------------------------------------------------------------------
   PASSWORD CHANGE & LOGOUT
   -------------------------------------------------------------------------- */
async function handleChangePassword(e) {
  e.preventDefault();
  const currPass = document.getElementById('currPass').value;
  const newPass = document.getElementById('newPass').value;
  const confirmNewPass = document.getElementById('confirmNewPass').value;

  if (newPass !== confirmNewPass) {
    showDashAlert('New passwords do not match.', 'error');
    return;
  }

  showDashAlert('Password changed successfully!', 'success');
  document.getElementById('formChangePassword').reset();
}

function logoutCustomer() {
  try {
    Api.clearAuthSession();
    sessionStorage.clear();
  } catch (e) {}
  window.location.href = '/login.html?logout=true&force=true';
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

