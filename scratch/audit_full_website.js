const { spawn } = require('child_process');
const fs = require('fs');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const BASE_URL = 'https://ilampiraikitchens.shop';

async function audit() {
  console.log('==================================================');
  console.log('   ILAMPIRAI KITCHENS — FULL SITE AUDIT INITIATED ');
  console.log('==================================================\n');

  // 1. API Health & Performance Check
  console.log('>>> [1/5] Checking Backend APIs...');
  const apis = [
    '/api/products',
    '/api/categories',
    '/api/subcategories',
    '/api/shipping-zones',
    '/api/coupons'
  ];
  const apiResults = [];
  for (const endpoint of apis) {
    const start = Date.now();
    try {
      const res = await fetch(`${BASE_URL}${endpoint}`);
      const duration = Date.now() - start;
      const text = await res.text();
      let parsed = null;
      try { parsed = JSON.parse(text); } catch(e) {}
      apiResults.push({
        endpoint,
        status: res.status,
        durationMs: duration,
        sizeBytes: text.length,
        isJsonArray: Array.isArray(parsed),
        itemCount: Array.isArray(parsed) ? parsed.length : (parsed ? Object.keys(parsed).length : 0)
      });
    } catch (e) {
      apiResults.push({ endpoint, error: e.message });
    }
  }
  console.log('API Audit Results:', JSON.stringify(apiResults, null, 2));

  // 2. Headless Chrome Browser User Journey & Console Errors
  console.log('\n>>> [2/5] Launching Headless Chrome for Page Audits...');
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9255',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  const pageReports = [];

  try {
    const listRes = await fetch('http://127.0.0.1:9255/json/list');
    const tabs = await listRes.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    let currentConsoleErrors = [];
    let currentFailedRequests = [];

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        currentConsoleErrors.push(msg.params.args.map(a => a.value || a.description).join(' '));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        currentConsoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
      }
      if (msg.method === 'Network.loadingFailed') {
        currentFailedRequests.push({ url: msg.params.requestId, error: msg.params.errorText });
      }
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    };
    await new Promise(r => ws.onopen = r);
    function send(m, p = {}) {
      return new Promise(r => {
        const mid = id++;
        pending.set(mid, r);
        ws.send(JSON.stringify({ id: mid, method: m, params: p }));
      });
    }
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });

    const pagesToTest = [
      { name: 'Home Page', path: '/' },
      { name: 'Catalog Page', path: '/catalog.html' },
      { name: 'Product Detail Page', path: '/product.html?id=prod-1793297118365' },
      { name: 'Cart Page', path: '/cart.html' },
      { name: 'Checkout Page', path: '/checkout.html' },
      { name: 'Track Order Page', path: '/track-order.html' },
      { name: 'Login Page', path: '/login.html' },
      { name: 'Return Policy', path: '/returnpolicy.html' },
      { name: 'Shipping Policy', path: '/shippingpolicy.html' }
    ];

    for (const p of pagesToTest) {
      console.log(`Auditing: ${p.name} (${p.path})...`);
      currentConsoleErrors = [];
      currentFailedRequests = [];

      const navStart = Date.now();
      await send('Page.navigate', { url: `${BASE_URL}${p.path}` });
      await new Promise(r => setTimeout(r, 3500));
      const loadTime = Date.now() - navStart;

      // Extract DOM status
      const domCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const navCartBtn = document.getElementById('navCartBtn');
          const brokenImages = Array.from(document.querySelectorAll('img')).filter(img => img.naturalWidth === 0 && img.src && !img.src.startsWith('data:'));
          return {
            title: document.title,
            hasNavCartBtn: !!navCartBtn,
            navCartOnclick: navCartBtn ? navCartBtn.getAttribute('onclick') : null,
            hasOpenCartDrawer: typeof window.openCartDrawer,
            brokenImgCount: brokenImages.length,
            brokenImgSample: brokenImages.slice(0, 3).map(i => i.src)
          };
        })()`,
        returnByValue: true
      });

      // Test cart click on this page
      const cartClickTest = await send('Runtime.evaluate', {
        expression: `(() => {
          const btn = document.getElementById('navCartBtn');
          if (!btn) return { status: 'NO_BUTTON' };
          btn.click();
          const d = document.getElementById('cartDrawer');
          const ov = document.getElementById('cartDrawerOverlay');
          return {
            status: 'CLICKED',
            drawerOpen: d ? d.classList.contains('open') : false,
            overlayOpen: ov ? ov.classList.contains('open') : false,
            transform: d ? window.getComputedStyle(d).transform : null
          };
        })()`,
        returnByValue: true
      });

      // Close drawer if open before next page
      await send('Runtime.evaluate', { expression: `if(window.closeCartDrawer) window.closeCartDrawer();` });

      pageReports.push({
        name: p.name,
        path: p.path,
        loadTimeMs: loadTime,
        dom: domCheck.result.result.value,
        cartClick: cartClickTest.result.result.value,
        consoleErrors: [...currentConsoleErrors],
        failedRequestsCount: currentFailedRequests.length
      });
    }

  } finally {
    chrome.kill();
  }

  // 3. User Journey: Add to Cart & Proceed to Checkout Test
  console.log('\n>>> [3/5] Testing End-to-End Add-to-Cart & Checkout Journey...');
  const journeyChrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9256',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  let journeyReport = {};
  try {
    const listRes = await fetch('http://127.0.0.1:9256/json/list');
    const tabs = await listRes.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    };
    await new Promise(r => ws.onopen = r);
    function send(m, p = {}) {
      return new Promise(r => {
        const mid = id++;
        pending.set(mid, r);
        ws.send(JSON.stringify({ id: mid, method: m, params: p }));
      });
    }
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });

    // Step A: Load catalog page
    await send('Page.navigate', { url: `${BASE_URL}/catalog.html` });
    await new Promise(r => setTimeout(r, 3000));

    // Step B: Click first "+ Add" button
    const addResult = await send('Runtime.evaluate', {
      expression: `(() => {
        const addBtn = document.querySelector('.btn-quick-add, .product-add-btn, button[onclick*="quickAddToCart"], .btn-primary');
        if (!addBtn) return { success: false, reason: 'NO_ADD_BUTTON' };
        addBtn.click();
        return { success: true, text: addBtn.textContent.trim() };
      })()`,
      returnByValue: true
    });
    await new Promise(r => setTimeout(r, 1000));

    // Step C: Check Cart Storage
    const cartState = await send('Runtime.evaluate', {
      expression: `(() => {
        const cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
        return {
          cartCount: cart.length,
          items: cart.map(i => ({ name: i.name, price: i.price, qty: i.qty }))
        };
      })()`,
      returnByValue: true
    });

    // Step D: Navigate to Checkout
    await send('Page.navigate', { url: `${BASE_URL}/checkout.html` });
    await new Promise(r => setTimeout(r, 3000));

    const checkoutState = await send('Runtime.evaluate', {
      expression: `(() => {
        const total = document.getElementById('checkoutGrandTotal')?.textContent;
        const subtotal = document.getElementById('checkoutSubtotal')?.textContent;
        const stateSelect = document.getElementById('custState');
        const placeOrderBtn = document.getElementById('placeOrderBtn');
        const shippingBanner = document.getElementById('checkoutShippingZoneBanner')?.textContent;
        return {
          subtotal,
          total,
          hasStateSelect: !!stateSelect,
          stateOptionsCount: stateSelect ? stateSelect.options.length : 0,
          hasPlaceOrderBtn: !!placeOrderBtn,
          shippingBannerClean: !/diwali/i.test(shippingBanner || '')
        };
      })()`,
      returnByValue: true
    });

    journeyReport = {
      stepAddProduct: addResult.result.result.value,
      cartStorage: cartState.result.result.value,
      checkoutPage: checkoutState.result.result.value
    };

  } finally {
    journeyChrome.kill();
  }

  // 4. Summarize and Print Audit Findings
  console.log('\n==================================================');
  console.log('              AUDIT REPORT SUMMARY                ');
  console.log('==================================================\n');

  console.log('--- PAGE AUDITS ---');
  pageReports.forEach(p => {
    console.log(`\n📄 [${p.name}] ${p.path}`);
    console.log(`   - Load Time: ${p.loadTimeMs}ms`);
    console.log(`   - Page Title: "${p.dom.title}"`);
    console.log(`   - Nav Cart Button Exists: ${p.dom.hasNavCartBtn}`);
    console.log(`   - OpenCartDrawer Available: ${p.dom.hasOpenCartDrawer}`);
    console.log(`   - Cart Click Test:`, p.cartClick);
    console.log(`   - Broken Images: ${p.dom.brokenImgCount}`, p.dom.brokenImgSample);
    console.log(`   - Console Errors (${p.consoleErrors.length}):`, p.consoleErrors);
  });

  console.log('\n--- END-TO-END CHECKOUT JOURNEY ---');
  console.log(JSON.stringify(journeyReport, null, 2));

  fs.writeFileSync('scratch/full_audit_results.json', JSON.stringify({
    timestamp: new Date().toISOString(),
    apiResults,
    pageReports,
    journeyReport
  }, null, 2));
  console.log('\nSaved full audit data to scratch/full_audit_results.json');
}

audit();
