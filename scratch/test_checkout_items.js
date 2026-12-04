const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 5055;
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
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  if (reqPath === '/') reqPath = '/index.html';
  const filePath = path.join(ROOT, reqPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(PORT, async () => {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9264', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const listRes = await fetch('http://127.0.0.1:9264/json/list');
    const tabs = await listRes.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        console.log('[BROWSER LOG]', msg.params.type, msg.params.args.map(a => a.value || a.description).join(' '));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        console.error('[BROWSER EXCEPTION]', msg.params.exceptionDetails);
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

    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/cart.html` });
    await new Promise(r => setTimeout(r, 1500));
    await send('Runtime.evaluate', {
      expression: `localStorage.setItem('ik_cart', JSON.stringify([
        { id: 'prod-1794332055213', name: 'Chopping Board', price: 599, qty: 1, weight: '32 x 31 cm' },
        { id: 'prod-1793424483708', name: 'Pirandai Podi', price: 100, qty: 1, weight: '100g' }
      ]));`
    });

    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/checkout.html` });
    await new Promise(r => setTimeout(r, 3000));

    const check = await send('Runtime.evaluate', {
      expression: `(() => {
        return {
          cartInState: CheckoutState.cart.length,
          imgs: Array.from(document.querySelectorAll('#checkoutSummaryItems img')).map(img => ({ alt: img.alt, src: img.src }))
        };
      })()`,
      returnByValue: true
    });
    console.log('Checkout check result:', check.result.result.value);

  } finally {
    chrome.kill();
    server.close();
  }
});
