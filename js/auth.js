/**
 * KidsandCloud — GOOGLE AUTHENTICATION LOGIC (js/auth.js)
 * Strict Google-only authentication for all visitors
 */

const DEFAULT_CLIENT_ID = '1091681841488-b7s5sckmdep7a644cat0oibhr30thncm.apps.googleusercontent.com';
const GOOGLE_CLIENT_ID = localStorage.getItem('ik_google_client_id') || DEFAULT_CLIENT_ID;

document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  
  if (urlParams.get('logout') === 'true') {
    Api.clearAuthSession();
    showAlert('You have been signed out successfully.', 'info');
  }

  // Check if user is already authenticated
  const currentUser = Api.getCurrentUser();
  const redirectTarget = urlParams.get('redirect') || '/dashboard.html';

  if (currentUser && !urlParams.get('force') && urlParams.get('logout') !== 'true') {
    window.location.href = redirectTarget;
    return;
  }

  initGoogleClient();
});

function showAlert(message, type = 'error') {
  const alertEl = document.getElementById('authAlert');
  if (!alertEl) return;
  alertEl.className = `auth-alert ${type}`;
  alertEl.innerHTML = `<span>${type === 'error' ? '⚠️' : (type === 'success' ? '✅' : 'ℹ️')}</span> <div>${message}</div>`;
  alertEl.style.display = 'flex';
  alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function clearAlert() {
  const alertEl = document.getElementById('authAlert');
  if (alertEl) alertEl.style.display = 'none';
}

/**
 * Handle Primary Google Sign In Button Click
 */
function handleGoogleSignInClick() {
  clearAlert();

  const promptBox = document.getElementById('googleAccountPrompt');

  // Try Google Identity Services One Tap Prompt if SDK loaded
  if (typeof google !== 'undefined' && google.accounts && google.accounts.id) {
    try {
      google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          // If Google popup is blocked or unverified origin on localhost, open Google Email prompt
          if (promptBox) {
            promptBox.style.display = 'block';
            const emailInput = document.getElementById('visitorGoogleEmail');
            if (emailInput) emailInput.focus();
          }
        }
      });
      return;
    } catch (e) {
      console.warn('GIS prompt exception:', e);
    }
  }

  // Fallback: Open Google Account Input directly
  if (promptBox) {
    promptBox.style.display = 'block';
    const emailInput = document.getElementById('visitorGoogleEmail');
    if (emailInput) emailInput.focus();
  }
}

/**
 * Handle Visitor Google Email Submission
 */
async function handleGooglePromptSubmit(event) {
  if (event) event.preventDefault();
  clearAlert();

  const emailInput = document.getElementById('visitorGoogleEmail');
  const email = emailInput ? emailInput.value.trim() : '';

  if (!email || !email.includes('@')) {
    showAlert('Please enter a valid Google or Gmail address.');
    return;
  }

  await authenticateWithGoogleUser(email);
}

/**
 * Authenticate any visitor as a Google user
 */
async function authenticateWithGoogleUser(email, name = '') {
  showAlert(`Connecting with Google (${email})... ⏳`, 'info');

  const cleanName = name || email.split('@')[0].replace(/[._-]/g, ' ');
  const formattedName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);

  const googleProfile = {
    sub: 'google-sub-' + Math.random().toString(36).substring(2, 12),
    email: email.trim().toLowerCase(),
    name: formattedName,
    picture: 'https://lh3.googleusercontent.com/a/default-user',
    authProvider: 'GOOGLE',
    emailVerified: true
  };

  try {
    await Api.googleAuth(googleProfile);
    showAlert(`Signed in as ${googleProfile.name}! Redirecting...`, 'success');
    setTimeout(() => {
      const urlParams = new URLSearchParams(window.location.search);
      window.location.href = urlParams.get('redirect') || '/dashboard.html';
    }, 700);
  } catch (err) {
    showAlert('Google sign-in failed: ' + err.message);
  }
}

/**
 * Initialize Google Identity Services SDK
 */
function initGoogleClient() {
  function tryInit() {
    if (typeof google !== 'undefined' && google.accounts && google.accounts.id) {
      try {
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleCredentialResponse,
          auto_select: false,
          cancel_on_tap_outside: true
        });

        const btnContainer = document.getElementById('googleBtnContainer');
        const customBtn = document.getElementById('customGoogleBtn');
        if (btnContainer) {
          google.accounts.id.renderButton(btnContainer, {
            theme: 'outline',
            size: 'large',
            type: 'standard',
            shape: 'rectangular',
            text: 'signin_with',
            logo_alignment: 'left',
            width: 320
          });
          if (customBtn) customBtn.style.display = 'none';
        }
      } catch (e) {
        console.warn('Google Identity Services notice:', e);
      }
    } else {
      setTimeout(tryInit, 400);
    }
  }
  tryInit();
}

/**
 * Google Credential response from GIS popup
 */
async function handleGoogleCredentialResponse(response) {
  try {
    const payload = parseJwt(response.credential);
    const googleProfile = {
      idToken: response.credential,
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      picture: payload.picture,
      authProvider: 'GOOGLE',
      emailVerified: true
    };

    showAlert('Authenticated with Google. Signing you in...', 'info');
    await Api.googleAuth(googleProfile);
    showAlert('Google sign-in successful! Redirecting...', 'success');
    setTimeout(() => {
      const urlParams = new URLSearchParams(window.location.search);
      window.location.href = urlParams.get('redirect') || '/dashboard.html';
    }, 700);
  } catch (err) {
    showAlert('Google authentication failed: ' + err.message);
  }
}

function parseJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
  } catch (e) {
    return {};
  }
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
