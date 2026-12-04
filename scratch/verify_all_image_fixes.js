const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 5052;
const ROOT = path.resolve(__dirname, '..');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  if (reqPath === '/') reqPath = '/index.html';
  const filePath = path.join(ROOT, reqPath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*'
    });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, async () => {
  console.log(`Local server running on port ${PORT}`);
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9261',
    '--disable-gpu',
    '--window-size=1280,900'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const listRes = await fetch('http://127.0.0.1:9261/json/list');
    const tabs = await listRes.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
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

    // 1. Visit catalog.html on local server
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/catalog.html` });
    await new Promise(r => setTimeout(r, 3000));

    // Test Adding Chopping Board & Pirandai Podi and Opening Cart Drawer
    const drawerTest = await send('Runtime.evaluate', {
      expression: `(() => {
        // Clear old cart to be 100% clean
        localStorage.setItem('ik_cart', '[]');
        
        const chop = INITIAL_PRODUCTS.find(p => p.name.includes('Chopping Board'));
        const piran = INITIAL_PRODUCTS.find(p => p.name.includes('Pirandai Podi'));
        
        if (chop) addToCart(chop, (chop.sizes || chop.weights)[0], 1);
        if (piran) addToCart(piran, (piran.sizes || piran.weights)[0], 1);
        
        openCartDrawer();
        
        const drawerItems = Array.from(document.querySelectorAll('#cartDrawerBody .cart-drawer-item')).map(el => {
          const title = el.querySelector('.cart-drawer-item-title')?.textContent?.trim();
          const img = el.querySelector('.cart-drawer-item-img')?.src;
          return { title, img };
        });
        
        return JSON.stringify(drawerItems);
      })()`
    });
    console.log('Cart Drawer Test Result:', drawerTest.result?.result?.value);

    // Take screenshot of open cart drawer
    const snap1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.resolve(__dirname, 'verified_drawer_photos.png'), Buffer.from(snap1.result.data, 'base64'));
    console.log('Saved verified_drawer_photos.png');

    // 2. Visit checkout.html
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/checkout.html` });
    await new Promise(r => setTimeout(r, 3000));

    const checkoutTest = await send('Runtime.evaluate', {
      expression: `(() => {
        const items = Array.from(document.querySelectorAll('#checkoutSummaryItems img')).map(img => {
          return {
            alt: img.alt,
            src: img.src
          };
        });
        return JSON.stringify(items);
      })()`
    });
    console.log('Checkout Order Summary Test Result:', checkoutTest.result?.result?.value);

    // Take screenshot of checkout order summary
    const snap2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.resolve(__dirname, 'verified_checkout_photos.png'), Buffer.from(snap2.result.data, 'base64'));
    console.log('Saved verified_checkout_photos.png');

    // 3. Visit cart.html
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/cart.html` });
    await new Promise(r => setTimeout(r, 2000));

    const cartPageTest = await send('Runtime.evaluate', {
      expression: `(() => {
        const rows = Array.from(document.querySelectorAll('#cartTableBody .cart-item-row')).map(row => {
          const name = row.querySelector('.cart-prod-title a')?.textContent?.trim();
          const img = row.querySelector('.cart-prod-img img')?.src;
          return { name, img };
        });
        return JSON.stringify(rows);
      })()`
    });
    console.log('Cart Page Test Result:', cartPageTest.result?.result?.value);

  } finally {
    chrome.kill();
    server.close();
  }
});
