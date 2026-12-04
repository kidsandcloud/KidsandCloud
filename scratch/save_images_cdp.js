const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const outDir = path.resolve(__dirname, '../assets/images/products');
  const frontendOutDir = path.resolve(__dirname, '../frontend/assets/images/products');
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(frontendOutDir, { recursive: true });

  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9260', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9260/json/list');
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
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/catalog.html' });
    await new Promise(r => setTimeout(r, 7000));

    // Get list of products with base64 data
    const evalData = await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `(async () => {
        const prods = (typeof CatalogState !== 'undefined' && CatalogState.products && CatalogState.products.length >= 30)
          ? CatalogState.products
          : await Api.getProducts();
        return prods.map(p => ({
          id: p.id,
          name: p.name,
          image: p.image || p.imageUrl
        }));
      })()`,
      returnByValue: true
    });

    const prods = evalData.result?.result?.value || [];
    console.log(`Received ${prods.length} products`);

    const savedFiles = {};
    for (const p of prods) {
      const img = p.image;
      if (img && img.startsWith('data:image/')) {
        const match = img.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (match) {
          let ext = match[1] === 'jpeg' ? 'jpg' : match[1];
          if (ext === 'svg+xml') ext = 'svg';
          const slug = (p.name || p.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
          const filename = `${slug}.${ext}`;
          const buf = Buffer.from(match[2], 'base64');
          fs.writeFileSync(path.join(outDir, filename), buf);
          fs.writeFileSync(path.join(frontendOutDir, filename), buf);
          savedFiles[p.id] = `assets/images/products/${filename}`;
          console.log(`Saved ${p.name} -> ${filename} (${buf.length} bytes)`);
        }
      }
    }
    fs.writeFileSync(path.resolve(__dirname, 'saved_product_images.json'), JSON.stringify(savedFiles, null, 2));
    console.log('Saved mapping to saved_product_images.json');
  } finally {
    chrome.kill();
  }
}
run();
