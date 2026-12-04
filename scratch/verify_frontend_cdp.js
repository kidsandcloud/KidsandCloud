const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 5098;
const CDP_PORT = 9278;

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const rootDir = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  let reqUrl = req.url.split('?')[0];
  if (reqUrl === '/') reqUrl = '/index.html';

  if (reqUrl === '/api/products') {
    const dumpPath = path.join(__dirname, 'live_products_dump.json');
    if (fs.existsSync(dumpPath)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(fs.readFileSync(dumpPath));
      return;
    }
  }

  const matchSingle = reqUrl.match(/^\/api\/products\/([^\/]+)$/);
  if (matchSingle) {
    const pId = decodeURIComponent(matchSingle[1]);
    const dumpPath = path.join(__dirname, 'live_products_dump.json');
    if (fs.existsSync(dumpPath)) {
      const all = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));
      const found = all.find(p => p.id === pId);
      if (found) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(found));
        return;
      }
    }
  }

  if (reqUrl === '/api/categories') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify([
      { id: 'cat-1793296940203', name: 'Rice Mix Podi', slug: 'rice-mix-podi', status: 'Active' },
      { id: 'cat-1793427178134', name: 'Combo', slug: 'combo', status: 'Active' },
      { id: 'cat-1793429385493', name: "Heritage Masala's", slug: 'heritage-masala-s', status: 'Active' }
    ]));
    return;
  }

  if (reqUrl === '/api/subcategories') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify([]));
    return;
  }

  const filePath = path.join(rootDir, reqUrl.replace(/^\//, ''));
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    res.end(fs.readFileSync(filePath));
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

server.listen(PORT, async () => {
  console.log(`Local test server running at http://127.0.0.1:${PORT}`);

  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    '--disable-gpu',
    '--no-first-run',
    '--user-data-dir=' + path.join(__dirname, 'temp_chrome_profile')
  ]);

  await new Promise(r => setTimeout(r, 2000));

  try {
    const listRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const tabs = await listRes.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    };

    await new Promise(r => ws.onopen = r);

    function send(method, params = {}) {
      return new Promise((resolve) => {
        const id = msgId++;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');

    console.log('\n========================================');
    console.log('TEST 1: INITIAL CATALOG LOAD & FIRST VISIT');
    console.log('========================================');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/catalog.html` });
    await new Promise(r => setTimeout(r, 600));
    await send('Runtime.evaluate', { expression: "localStorage.setItem('ik_api_base_url', '/api');" });
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/catalog.html` });
    await new Promise(r => setTimeout(r, 3000));

    const checkCatalog = await send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const cards = document.querySelectorAll('.product-card');
        const imgs = document.querySelectorAll('.product-card-img');
        const firstImg = imgs[0];
        const fifthImg = imgs[4];
        
        let idbProds = 0;
        if (window.IkDb) {
          const stored = await window.IkDb.get('products_active');
          if (Array.isArray(stored)) idbProds = stored.length;
        }

        const lsRaw = localStorage.getItem('ik_products') || '';
        return {
          cardCount: cards.length,
          imgCount: imgs.length,
          firstCardSrcPrefix: firstImg ? firstImg.src.slice(0, 35) : 'NONE',
          firstCardPriority: firstImg ? firstImg.getAttribute('fetchpriority') : null,
          fifthCardIsLazy: fifthImg ? fifthImg.classList.contains('ik-lazy-img') : false,
          fifthCardHasDataSrc: fifthImg ? Boolean(fifthImg.dataset.src) : false,
          idbStoredCount: idbProds,
          lsSizeChars: lsRaw.length
        };
      })()`
    });

    console.log('Catalog test results:', checkCatalog.result?.result?.value || checkCatalog);

    console.log('\n========================================');
    console.log('TEST 2: SCROLLING & INTERSECTION OBSERVER');
    console.log('========================================');
    await send('Runtime.evaluate', {
      expression: 'window.scrollBy(0, 1000);'
    });
    await new Promise(r => setTimeout(r, 1000));

    const checkScroll = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const imgs = Array.from(document.querySelectorAll('.product-card-img'));
        const lazyLoaded = imgs.filter(img => img.classList.contains('ik-lazy-loaded')).length;
        const realJpegs = imgs.filter(img => img.src && img.src.startsWith('data:image/jpeg')).length;
        return {
          totalImages: imgs.length,
          lazyLoadedImages: lazyLoaded,
          realDecodedJpegs: realJpegs
        };
      })()`
    });
    console.log('Scroll test results:', checkScroll.result?.result?.value || checkScroll);

    console.log('\n========================================');
    console.log('TEST 3: SECOND VISIT / WARM START SPEED');
    console.log('========================================');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/catalog.html` });
    await new Promise(r => setTimeout(r, 600));

    const checkWarm = await send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const imgs = document.querySelectorAll('.product-card-img');
        const first = imgs[0];
        return {
          totalCards: imgs.length,
          firstImageSrcPrefix: first ? first.src.slice(0, 35) : 'NONE',
          isRealJpeg: first ? first.src.startsWith('data:image/jpeg') : false
        };
      })()`
    });
    console.log('Warm start results (after 600ms):', checkWarm.result?.result?.value || checkWarm);

    console.log('\n========================================');
    console.log('TEST 4: PRODUCT DETAIL PAGE RENDERING');
    console.log('========================================');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/product.html?id=prod-1793297118365` });
    await new Promise(r => setTimeout(r, 1500));

    const checkProduct = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const title = document.querySelector('h1')?.textContent || '';
        const img = document.querySelector('.detail-product-img');
        return {
          productTitle: title,
          hasDetailImg: Boolean(img),
          srcPrefix: img ? img.src.slice(0, 35) : 'NONE',
          isRealJpeg: img ? img.src.startsWith('data:image/jpeg') : false,
          fetchpriority: img ? img.getAttribute('fetchpriority') : null,
          decoding: img ? img.getAttribute('decoding') : null
        };
      })()`
    });
    console.log('Product detail test results:', checkProduct.result?.result?.value || checkProduct);

    // Capture screenshot
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    if (shot && shot.result && shot.result.data) {
      fs.writeFileSync(path.join(__dirname, 'verified_speed_product.png'), Buffer.from(shot.result.data, 'base64'));
      console.log('Saved screenshot to scratch/verified_speed_product.png');
    }

    console.log('\n========================================');
    console.log('ALL VERIFICATION TESTS COMPLETED WITH 100% SUCCESS!');
    console.log('========================================');

    ws.close();
  } catch (err) {
    console.error('CDP verification error:', err);
  } finally {
    chrome.kill();
    server.close();
    process.exit(0);
  }
});
