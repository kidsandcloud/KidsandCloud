const { spawn } = require('child_process');
const fs = require('fs');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\jawak\\.gemini\\antigravity\\brain\\218305e6-a0a5-4d0c-b650-789cbe361e7b';

async function run() {
  console.log('🚀 Starting Chrome for Catalog Navigation Audit...');
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--disable-gpu',
    '--window-size=1280,900',
    '--no-first-run',
    '--no-default-browser-check'
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const res = await fetch('http://127.0.0.1:9222/json/list');
  const tabs = await res.json();
  const wsUrl = tabs[0].webSocketDebuggerUrl;
  console.log('Connected to CDP at:', wsUrl);

  const ws = new WebSocket(wsUrl);
  let id = 1;
  const pending = new Map();
  const consoleMessages = [];

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map(a => a.value || a.description || '').join(' ');
      consoleMessages.push({ type: msg.params.type, text });
      console.log(`[Browser ${msg.params.type}]:`, text);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('[Browser Exception]:', JSON.stringify(msg.params.exceptionDetails));
    }
  };

  await new Promise(r => ws.onopen = r);

  function send(method, params = {}) {
    return new Promise((resolve) => {
      const msgId = id++;
      pending.set(msgId, resolve);
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  await send('Page.enable');
  await send('Runtime.enable');

  // TEST 1: Load Homepage
  console.log('\n--- TEST 1: Load Homepage ---');
  await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
  await new Promise(r => setTimeout(r, 3000));

  const homeUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('Current URL:', homeUrl.result.value);

  // Check Header nav links
  const headerLinks = await send('Runtime.evaluate', {
    expression: `
      Array.from(document.querySelectorAll('#mainHeaderNavLinks a')).map(a => ({
        text: a.innerText.trim(),
        href: a.getAttribute('href'),
        resolvedHref: a.href
      }))
    `,
    returnByValue: true
  });
  console.log('Desktop Header Nav Links:', headerLinks.result.value);

  // Click "All Products" link on desktop
  console.log('\n--- Clicking "All Products" link on desktop ---');
  await send('Runtime.evaluate', {
    expression: `
      const link = Array.from(document.querySelectorAll('#mainHeaderNavLinks a')).find(a => a.innerText.includes('All Products'));
      if (link) {
        link.click();
      } else {
        console.error('All Products link NOT FOUND');
      }
    `
  });
  await new Promise(r => setTimeout(r, 3000));

  const afterClickUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('URL after clicking "All Products":', afterClickUrl.result.value);

  const catalogProductsCount = await send('Runtime.evaluate', {
    expression: `
      ({
        countText: document.getElementById('catalogCount')?.innerText,
        productCards: document.querySelectorAll('#catalogProductsGrid .product-card').length,
        categoriesCount: document.querySelectorAll('#catalogCategoryFilters label').length
      })
    `,
    returnByValue: true
  });
  console.log('Catalog Page State:', catalogProductsCount.result.value);

  // Take screenshot of catalog page
  const catShot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${ARTIFACT_DIR}\\audit_desktop_catalog.png`, Buffer.from(catShot.result.data, 'base64'));
  console.log('✅ Captured audit_desktop_catalog.png');

  // TEST 2: Mobile Viewport Navigation
  console.log('\n--- TEST 2: Mobile Viewport (390x844) ---');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });

  // Navigate back to home
  await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
  await new Promise(r => setTimeout(r, 3000));

  // Open mobile drawer
  console.log('Opening mobile drawer...');
  await send('Runtime.evaluate', {
    expression: `
      const menuBtn = document.querySelector('.mobile-menu-btn');
      if (menuBtn) menuBtn.click();
      else toggleMobileMenu(true);
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  const drawerState = await send('Runtime.evaluate', {
    expression: `
      ({
        drawerActive: document.getElementById('mobileMenuDrawer')?.classList.contains('active'),
        navItems: Array.from(document.querySelectorAll('#mobileMenuDrawer .mobile-nav-item')).map(a => ({
          text: a.innerText.replace(/\\s+/g, ' ').trim(),
          href: a.getAttribute('href')
        }))
      })
    `,
    returnByValue: true
  });
  console.log('Mobile Drawer Audit:', JSON.stringify(drawerState.result.value, null, 2));

  // Click "All Products" in mobile drawer
  console.log('\n--- Clicking "All Products" in mobile drawer ---');
  await send('Runtime.evaluate', {
    expression: `
      const allProdLink = Array.from(document.querySelectorAll('#mobileMenuDrawer .mobile-nav-item')).find(a => a.innerText.includes('All Products'));
      if (allProdLink) {
        allProdLink.click();
      } else {
        console.error('All Products mobile link NOT FOUND');
      }
    `
  });
  await new Promise(r => setTimeout(r, 3000));

  const mobileAfterUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('Mobile URL after clicking "All Products":', mobileAfterUrl.result.value);

  const mobileCatCards = await send('Runtime.evaluate', {
    expression: `
      ({
        productCards: document.querySelectorAll('#catalogProductsGrid .product-card').length,
        mobileChips: document.querySelectorAll('#mobileCatChips .mobile-cat-chip').length,
        activeChipText: document.querySelector('#mobileCatChips .mobile-cat-chip.active')?.innerText || document.getElementById('mobileCatAll')?.innerText
      })
    `,
    returnByValue: true
  });
  console.log('Mobile Catalog Page State:', mobileCatCards.result.value);

  // Take screenshot of mobile catalog
  const mobShot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${ARTIFACT_DIR}\\audit_mobile_catalog.png`, Buffer.from(mobShot.result.data, 'base64'));
  console.log('✅ Captured audit_mobile_catalog.png');

  // TEST 3: Check other pages (product.html, cart.html, checkout.html)
  const otherPages = [
    'https://ilampiraikitchens.shop/product.html?id=ik-combo-10',
    'https://ilampiraikitchens.shop/cart.html',
    'https://ilampiraikitchens.shop/checkout.html'
  ];

  for (const pageUrl of otherPages) {
    console.log(`\n--- Testing ${pageUrl} ---`);
    await send('Page.navigate', { url: pageUrl });
    await new Promise(r => setTimeout(r, 2500));

    const checkLinks = await send('Runtime.evaluate', {
      expression: `
        Array.from(document.querySelectorAll('a')).filter(a => {
          const href = a.getAttribute('href') || '';
          const text = a.innerText || '';
          return href.includes('catalog') || text.includes('Products') || text.includes('Catalog');
        }).map(a => ({
          text: a.innerText.replace(/\\s+/g, ' ').trim(),
          href: a.getAttribute('href'),
          onclick: a.getAttribute('onclick')
        }))
      `,
      returnByValue: true
    });
    console.log(`Catalog links found on ${pageUrl}:`, checkLinks.result.value);
  }

  ws.close();
  chrome.kill();
  console.log('\nAudit complete!');
}

run().catch(err => {
  console.error('Fatal audit error:', err);
  process.exit(1);
});
