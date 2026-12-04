const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = 5056;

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
    res.end('Not Found');
  }
});

server.listen(PORT, async () => {
  await captureScreenshots();
  server.close();
  process.exit(0);
});

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function captureScreenshots() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9238',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const res = await fetch('http://127.0.0.1:9238/json/list');
    const tabs = await res.json();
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
    await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });

    // 1. Mobile Home Cart Open
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
    await new Promise(r => setTimeout(r, 2000));

    // Add an item to cart first so bag has items
    await send('Runtime.evaluate', {
      expression: `localStorage.setItem('ik_cart', JSON.stringify([
        { id: 'prod-1793297118365', name: 'Moringa Podi', price: 95, qty: 1, weight: '100g' }
      ]))`
    });

    await send('Runtime.evaluate', { expression: `document.getElementById('navCartBtn')?.click()` });
    await new Promise(r => setTimeout(r, 600));

    const snap1 = await send('Page.captureScreenshot');
    fs.writeFileSync('C:\\Users\\jawak\\.gemini\\antigravity\\brain\\218305e6-a0a5-4d0c-b650-789cbe361e7b\\verified_mobile_cart_drawer.png', Buffer.from(snap1.result.data, 'base64'));
    console.log('Saved verified_mobile_cart_drawer.png');

    // 2. Mobile Home Trending Products Section
    await send('Runtime.evaluate', { expression: `window.closeCartDrawer()` });
    await send('Runtime.evaluate', { expression: `document.getElementById('featuredCombosGrid')?.scrollIntoView({ behavior: 'instant', block: 'start' })` });
    await new Promise(r => setTimeout(r, 400));

    const snap2 = await send('Page.captureScreenshot');
    fs.writeFileSync('C:/Users/jawak/.gemini/antigravity/brain/218305e6-a0a5-4d0c-b650-789cbe361e7b/verified_trending_products_grid.png', Buffer.from(snap2.result.data, 'base64'));
    console.log('Saved verified_trending_products_grid.png');

  } finally {
    chrome.kill();
  }
}
