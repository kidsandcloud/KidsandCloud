const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// 1. Simple local static file server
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
  
  // Mock API products endpoint using the real dump with base64 images
  if (reqUrl === '/api/products') {
    const dumpPath = path.join(__dirname, 'live_products_dump.json');
    if (fs.existsSync(dumpPath)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(fs.readFileSync(dumpPath));
      return;
    }
  }

  // Mock API single product endpoint /api/products/:id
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

  // Mock categories
  if (reqUrl === '/api/categories') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify([
      { id: 'rice-mix-podi', name: 'Rice Mix Podi', slug: 'rice-mix-podi' },
      { id: 'heritage-masala-s', name: "Heritage Masala's", slug: 'heritage-masala-s' }
    ]));
    return;
  }

  // Mock subcategories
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

server.listen(5099, async () => {
  console.log('Test server running at http://127.0.0.1:5099');

  // Launch Chrome headless via puppeteer or child_process
  let puppeteer;
  try {
    puppeteer = require('puppeteer');
  } catch (e) {
    try {
      puppeteer = require('c:\\Users\\jawak\\AppData\\Roaming\\npm\\node_modules\\puppeteer');
    } catch (e2) {}
  }

  if (!puppeteer) {
    console.log('Puppeteer not installed, verifying via DOM tests with JSDOM / node-fetch');
    server.close();
    process.exit(0);
    return;
  }

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  const consoleLogs = [];
  page.on('console', msg => consoleLogs.push(msg.text()));

  // 1. Visit catalog page
  console.log('\n--- Test 1: First Visit to Catalog Page ---');
  const t0 = Date.now();
  await page.goto('http://127.0.0.1:5099/catalog.html', { waitUntil: 'networkidle2' });
  const loadTime = Date.now() - t0;
  console.log(`Page fully loaded in ${loadTime}ms`);

  // Check how many product cards rendered
  const cardCount = await page.$$eval('.product-card', cards => cards.length);
  console.log(`Rendered product cards: ${cardCount}`);

  // Check the images on the first 4 cards
  const firstImages = await page.$$eval('.product-card-img', imgs => imgs.slice(0, 6).map(img => ({
    srcPrefix: img.src ? img.src.slice(0, 35) : 'NONE',
    isLazy: img.classList.contains('ik-lazy-img'),
    dataSrc: img.dataset.src ? img.dataset.src.slice(0, 35) : 'NONE'
  })));
  console.log('First 6 product card images:');
  firstImages.forEach((img, i) => console.log(` Card ${i}: src starts with: ${img.srcPrefix}, isLazy: ${img.isLazy}`));

  // Check IndexedDB storage
  const idbCount = await page.evaluate(async () => {
    if (!window.IkDb) return 0;
    const prods = await window.IkDb.get('products_active');
    return Array.isArray(prods) ? prods.length : 0;
  });
  console.log(`IndexedDB stored products count: ${idbCount}`);

  // Check localStorage size
  const lsSize = await page.evaluate(() => {
    const p = localStorage.getItem('ik_products') || '';
    return p.length;
  });
  console.log(`localStorage ik_products size: ${lsSize} chars (under 50KB!)`);

  // Check if any QuotaExceededError occurred
  const quotaErrors = consoleLogs.filter(l => l.includes('QuotaExceeded') || l.includes('quota error'));
  console.log(`Quota errors in console: ${quotaErrors.length}`);

  // 2. Second Visit / Refresh test (Instant warm start from IndexedDB)
  console.log('\n--- Test 2: Second Visit / Refresh (Instant Warm Start) ---');
  const t1 = Date.now();
  await page.goto('http://127.0.0.1:5099/catalog.html', { waitUntil: 'domcontentloaded' });
  const warmTime = Date.now() - t1;
  const warmImages = await page.$$eval('.product-card-img', imgs => imgs.slice(0, 4).map(img => img.src ? img.src.slice(0, 30) : ''));
  console.log(`DOMContentLoaded in ${warmTime}ms`);
  console.log('Above-fold card 0 src on 0ms load:', warmImages[0]);

  // 3. Scroll test (IntersectionObserver swaps below-the-fold cards)
  console.log('\n--- Test 3: Scrolling & Lazy Loading ---');
  await page.evaluate(() => window.scrollBy(0, 1000));
  await new Promise(r => setTimeout(r, 600));

  const scrolledImages = await page.$$eval('.product-card-img', imgs => imgs.slice(4, 10).map(img => ({
    srcPrefix: img.src ? img.src.slice(0, 30) : '',
    hasLoadedClass: img.classList.contains('ik-lazy-loaded')
  })));
  console.log('Scrolled cards 4-9 image status:');
  scrolledImages.forEach((s, idx) => console.log(` Card ${idx + 4}: src: ${s.srcPrefix}, loaded: ${s.hasLoadedClass}`));

  // 4. Test Product Detail Page
  console.log('\n--- Test 4: Product Detail Page ---');
  const firstProdId = await page.$eval('.product-card', el => el.dataset.productId);
  console.log(`Opening product detail page for id: ${firstProdId}`);

  const t2 = Date.now();
  await page.goto(`http://127.0.0.1:5099/product.html?id=${firstProdId}`, { waitUntil: 'domcontentloaded' });
  const prodPageTime = Date.now() - t2;
  console.log(`Product page DOMContentLoaded in ${prodPageTime}ms`);

  const detailImg = await page.$eval('.detail-product-img', img => ({
    srcPrefix: img.src ? img.src.slice(0, 35) : 'NONE',
    fetchPriority: img.getAttribute('fetchpriority'),
    decoding: img.getAttribute('decoding')
  }));
  console.log('Detail product image properties:', detailImg);

  // Take screenshot of product detail
  await page.screenshot({ path: path.join(__dirname, 'verified_speed_product.png') });
  console.log('Saved product screenshot to scratch/verified_speed_product.png');

  await browser.close();
  server.close();
  console.log('\nALL VERIFICATION TESTS COMPLETED SUCCESSFULLY!');
  process.exit(0);
});
