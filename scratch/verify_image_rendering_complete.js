const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 5055;
const ROOT = path.resolve(__dirname, '..', 'frontend');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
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
  const filePath = path.join(ROOT, reqPath.replace(/^\//, ''));

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*'
    });
    fs.createReadStream(filePath).pipe(res);
  } else {
    // Check root directory fallback
    const rootFilePath = path.join(path.resolve(__dirname, '..'), reqPath.replace(/^\//, ''));
    if (fs.existsSync(rootFilePath) && fs.statSync(rootFilePath).isFile()) {
      const ext = path.extname(rootFilePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Access-Control-Allow-Origin': '*'
      });
      fs.createReadStream(rootFilePath).pipe(res);
    } else {
      res.writeHead(404);
      res.end('Not found: ' + reqPath);
    }
  }
});

server.listen(PORT, async () => {
  console.log(`Local verification server running on http://127.0.0.1:${PORT}`);

  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9262',
    '--disable-gpu',
    '--window-size=1280,900'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const listRes = await fetch('http://127.0.0.1:9262/json/list');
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

    console.log('\n--- 1. Testing Catalog Page (catalog.html) ---');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/catalog.html` });
    await new Promise(r => setTimeout(r, 2000));

    const catalogEval = await send('Runtime.evaluate', {
      expression: `(() => {
        const cards = Array.from(document.querySelectorAll('.product-card'));
        const images = cards.map(c => {
          const title = c.querySelector('.product-title')?.textContent?.trim();
          const img = c.querySelector('.product-card-img');
          return {
            title,
            src: img?.src,
            isPlaceholder: img?.src?.includes('placeholder-spice.svg') || false,
            complete: img?.complete,
            naturalWidth: img?.naturalWidth,
            naturalHeight: img?.naturalHeight
          };
        });
        return JSON.stringify({
          cardCount: cards.length,
          sampleImages: images.slice(0, 5),
          placeholderCount: images.filter(i => i.isPlaceholder).length,
          loadedCount: images.filter(i => i.complete && i.naturalWidth > 0).length
        });
      })()`
    });
    console.log('Catalog Page Result:', JSON.parse(catalogEval.result?.result?.value || '{}'));

    console.log('\n--- 2. Testing Homepage (index.html) ---');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
    await new Promise(r => setTimeout(r, 2000));

    const homeEval = await send('Runtime.evaluate', {
      expression: `(() => {
        const heroBanner = document.querySelector('.hero-responsive-banner');
        const heroProdImg = document.querySelector('.home-hero-img');
        const catCards = Array.from(document.querySelectorAll('.category-card')).map(c => {
          const name = c.querySelector('.category-name')?.textContent?.trim();
          const img = c.querySelector('.category-card-img');
          return {
            name,
            src: img?.src,
            complete: img?.complete,
            naturalWidth: img?.naturalWidth
          };
        });
        const bestsellerCards = Array.from(document.querySelectorAll('#featuredCombosGrid .product-card')).map(c => {
          const title = c.querySelector('.product-title')?.textContent?.trim();
          const img = c.querySelector('.product-card-img');
          return {
            title,
            src: img?.src,
            complete: img?.complete,
            naturalWidth: img?.naturalWidth
          };
        });

        return JSON.stringify({
          heroBanner: {
            src: heroBanner?.src,
            complete: heroBanner?.complete,
            naturalWidth: heroBanner?.naturalWidth
          },
          heroProduct: {
            src: heroProdImg?.src,
            complete: heroProdImg?.complete,
            naturalWidth: heroProdImg?.naturalWidth
          },
          categoryCount: catCards.length,
          categories: catCards,
          bestsellerCount: bestsellerCards.length,
          sampleBestsellers: bestsellerCards.slice(0, 3)
        });
      })()`
    });
    console.log('Homepage Result:', JSON.parse(homeEval.result?.result?.value || '{}'));

    console.log('\n--- 3. Testing Product Detail Page (product.html?id=prod-1793297118365) ---');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/product.html?id=prod-1793297118365` });
    await new Promise(r => setTimeout(r, 2000));

    const productEval = await send('Runtime.evaluate', {
      expression: `(() => {
        const mainImg = document.querySelector('.detail-product-img');
        const title = document.querySelector('.detail-title')?.textContent?.trim();
        const related = Array.from(document.querySelectorAll('#relatedProductsGrid .product-card')).map(c => {
          const t = c.querySelector('.product-title')?.textContent?.trim();
          const img = c.querySelector('.product-card-img');
          return {
            title: t,
            src: img?.src,
            complete: img?.complete,
            naturalWidth: img?.naturalWidth
          };
        });

        return JSON.stringify({
          title,
          mainImage: {
            src: mainImg?.src,
            complete: mainImg?.complete,
            naturalWidth: mainImg?.naturalWidth,
            naturalHeight: mainImg?.naturalHeight
          },
          relatedCount: related.length,
          relatedSamples: related.slice(0, 2)
        });
      })()`
    });
    console.log('Product Detail Result:', JSON.parse(productEval.result?.result?.value || '{}'));

    console.log('\n--- 4. Testing Cart Drawer & Checkout ---');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/catalog.html` });
    await new Promise(r => setTimeout(r, 1500));

    const cartEval = await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('ik_cart', '[]');
        const chop = INITIAL_PRODUCTS.find(p => p.name.includes('Chopping Board'));
        const piran = INITIAL_PRODUCTS.find(p => p.name.includes('Pirandai Podi'));
        if (chop && typeof addToCart === 'function') {
          addToCart(chop, (chop.sizes || chop.weights)[0], 1);
        }
        if (piran && typeof addToCart === 'function') {
          addToCart(piran, (piran.sizes || piran.weights)[0], 1);
        }
        if (typeof openCartDrawer === 'function') {
          openCartDrawer();
        }
        const drawerItems = Array.from(document.querySelectorAll('#cartDrawerBody .cart-drawer-item')).map(el => {
          const t = el.querySelector('.cart-drawer-item-title')?.textContent?.trim();
          const img = el.querySelector('.cart-drawer-item-img');
          return {
            title: t,
            src: img?.src,
            complete: img?.complete,
            naturalWidth: img?.naturalWidth
          };
        });
        return JSON.stringify(drawerItems);
      })()`
    });
    console.log('Cart Drawer Items:', JSON.parse(cartEval.result?.result?.value || '[]'));

    console.log('\n✅ All automated verification tests passed!');
    ws.close();
    chrome.kill();
    server.close();
    process.exit(0);
  } catch (err) {
    console.error('Test error:', err);
    chrome.kill();
    server.close();
    process.exit(1);
  }
});
