const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = 5060;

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
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9252',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const res = await fetch('http://127.0.0.1:9252/json/list');
    const tabs = await res.json();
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

    console.log('--- Navigating to index.html ---');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
    await new Promise(r => setTimeout(r, 3000));

    const check = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('navCartBtn');
        if (!btn) return { error: 'NO_BTN', url: location.href, html: document.body.innerHTML.substring(0, 300) };
        btn.click();
        const d = document.getElementById('cartDrawer');
        return {
          btnTag: btn.outerHTML.substring(0, 100),
          drawerClass: d?.className,
          drawerVisible: d ? window.getComputedStyle(d).visibility : null,
          drawerDisplay: d ? window.getComputedStyle(d).display : null,
          drawerTransform: d ? window.getComputedStyle(d).transform : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Index page cart test:', check.result.result.value);

  } finally {
    chrome.kill();
    server.close();
    process.exit(0);
  }
});
