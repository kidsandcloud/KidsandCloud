const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = 5055;

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
  if (!path.extname(reqPath)) reqPath += '.html';

  const fullPath = path.join(ROOT_DIR, reqPath);
  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(fs.readFileSync(fullPath));
  } else {
    res.writeHead(404);
    res.end('Not Found: ' + reqPath);
  }
});

server.listen(PORT, async () => {
  console.log(`Local test server running at http://127.0.0.1:${PORT}`);
  await runTests();
  server.close();
  process.exit(0);
});

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function runTests() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9235',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const res = await fetch('http://127.0.0.1:9235/json/list');
    const tabs = await res.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    const consoleErrors = [];

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        consoleErrors.push(msg.params.args.map(a => a.value || a.description).join(' '));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
      }
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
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

    console.log('\n--- 1. Testing Homepage on Mobile ---');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
    await new Promise(r => setTimeout(r, 2500));

    // Verify 8 trending products rendered
    const homeCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const grid = document.getElementById('featuredCombosGrid');
        const cards = grid ? grid.querySelectorAll('.product-card') : [];
        const titles = Array.from(cards).map(c => c.querySelector('.product-title')?.textContent.trim());
        return {
          cardCount: cards.length,
          titles: titles.slice(0, 8),
          emptyMessage: grid ? grid.textContent.includes('No bestseller products found') : false
        };
      })()`,
      returnByValue: true
    });
    console.log('Homepage Trending Products:', homeCheck.result.result.value);

    // Verify clicking cart button opens drawer
    console.log('\n--- 2. Testing Cart Button Click on Mobile Homepage ---');
    const cartClick = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('navCartBtn');
        btn.click();
        const drawer = document.getElementById('cartDrawer');
        const overlay = document.getElementById('cartDrawerOverlay');
        return {
          clicked: true,
          drawerOpen: drawer?.classList.contains('open'),
          overlayOpen: overlay?.classList.contains('open')
        };
      })()`,
      returnByValue: true
    });
    console.log('Cart drawer open result:', cartClick.result.result.value);

    // Test mobile menu cart click
    console.log('\n--- 3. Testing Mobile Drawer Menu Cart Click ---');
    const menuCartClick = await send('Runtime.evaluate', {
      expression: `(() => {
        window.closeCartDrawer();
        const mobileItem = document.querySelector('.mobile-nav-item[href*="cart"]');
        if (!mobileItem) return 'NO_ITEM';
        mobileItem.click();
        const drawer = document.getElementById('cartDrawer');
        return {
          clicked: true,
          drawerOpen: drawer?.classList.contains('open')
        };
      })()`,
      returnByValue: true
    });
    console.log('Mobile menu cart click result:', menuCartClick.result.result.value);

    // Test Catalog Page Cart Click
    console.log('\n--- 4. Testing Catalog Page Cart Click ---');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/catalog.html` });
    await new Promise(r => setTimeout(r, 2500));

    const catalogCartClick = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('navCartBtn');
        btn.click();
        const drawer = document.getElementById('cartDrawer');
        const count = document.querySelectorAll('#catalogProductsGrid .product-card').length;
        return {
          productsInCatalog: count,
          drawerOpen: drawer?.classList.contains('open')
        };
      })()`,
      returnByValue: true
    });
    console.log('Catalog Page Cart Click & Products:', catalogCartClick.result.result.value);

    // Test Checkout Page Shipping Banner
    console.log('\n--- 5. Testing Checkout Page Shipping Zone (No Diwali text) ---');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/checkout.html` });
    await new Promise(r => setTimeout(r, 2500));

    const checkoutCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const banner = document.getElementById('checkoutShippingZoneBanner');
        const days = document.getElementById('checkoutZoneDays');
        const text = (banner?.textContent || '') + ' ' + (days?.textContent || '');
        return {
          hasDiwali: /diwali/i.test(text),
          hasFestiveRush: /festive.*rush/i.test(text),
          daysText: days?.textContent.trim()
        };
      })()`,
      returnByValue: true
    });
    console.log('Checkout Page Shipping Zone check:', checkoutCheck.result.result.value);

    console.log('\n--- 6. Console Errors Logged ---');
    console.log('Console Errors:', consoleErrors);

  } catch(e) {
    console.error('Error during test:', e);
  } finally {
    chrome.kill();
  }
}
