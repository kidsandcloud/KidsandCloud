const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = 5057;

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
  console.log(`Server listening at http://127.0.0.1:${PORT}`);
  await testAllPages();
  server.close();
  process.exit(0);
});

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function testAllPages() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9248',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const res = await fetch('http://127.0.0.1:9248/json/list');
    const tabs = await res.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    const errors = [];
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(msg.params.args.map(a => a.value || a.description).join(' '));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
      }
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

    const pages = [
      '/index.html',
      '/catalog.html',
      '/product.html?id=prod-1793297118365',
      '/checkout.html',
      '/track-order.html'
    ];

    for (const page of pages) {
      console.log(`\nTesting cart on page: ${page}`);
      await send('Page.navigate', { url: `http://127.0.0.1:${PORT}${page}` });
      await new Promise(r => setTimeout(r, 2000));

      const clickRes = await send('Runtime.evaluate', {
        expression: `(() => {
          const btn = document.getElementById('navCartBtn');
          if (!btn) return { error: 'NO_NAV_CART_BTN' };
          btn.click();
          const d = document.getElementById('cartDrawer');
          const ov = document.getElementById('cartDrawerOverlay');
          const rect = d ? d.getBoundingClientRect() : null;
          return {
            hasOpenCartDrawer: typeof window.openCartDrawer,
            drawerOpen: d ? d.classList.contains('open') : false,
            overlayOpen: ov ? ov.classList.contains('open') : false,
            drawerDisplay: d ? window.getComputedStyle(d).display : null,
            drawerTransform: d ? window.getComputedStyle(d).transform : null,
            rect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null
          };
        })()`,
        returnByValue: true
      });
      console.log(`Result for ${page}:`, clickRes.result.result.value);
    }

    console.log('\nTotal errors across all pages:', errors);

  } finally {
    chrome.kill();
  }
}
