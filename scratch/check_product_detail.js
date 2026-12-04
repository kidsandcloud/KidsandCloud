const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 5056;
const ROOT = path.resolve(__dirname, '..', 'frontend');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  if (reqPath === '/') reqPath = '/index.html';
  const filePath = path.join(ROOT, reqPath.replace(/^\//, ''));
  if (fs.existsSync(filePath)) {
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(PORT, async () => {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9263']);
  await new Promise(r => setTimeout(r, 1500));
  const listRes = await fetch('http://127.0.0.1:9263/json/list');
  const tabs = await listRes.json();
  const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
  let id = 1;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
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
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/product.html?id=prod-1793297118365` });
  await new Promise(r => setTimeout(r, 2000));

  const res = await send('Runtime.evaluate', {
    expression: 'document.body.innerHTML'
  });
  const html = res.result?.result?.value || '';
  console.log('Body length:', html.length);
  const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/);
  console.log('Product title found:', titleMatch ? titleMatch[1] : 'none');
  const imgMatches = html.match(/<img[^>]+class="[^"]*detail-product-img[^"]*"[^>]*>/g);
  console.log('detail-product-img tags:', imgMatches);

  // Check console messages
  const logs = await send('Runtime.evaluate', {
    expression: 'window.errors || []'
  });
  console.log('Window errors:', logs.result?.result?.value);

  ws.close();
  chrome.kill();
  server.close();
  process.exit(0);
});
