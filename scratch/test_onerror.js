const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9252', '--disable-gpu']);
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
    await new Promise(r => setTimeout(r, 4500));

    // Evaluate how cart-drawer calculates imgSrc
    const testCalc = await send('Runtime.evaluate', {
      expression: `(() => {
        // Let's get prods exactly like cart-drawer does:
        function getLiveProductList() {
          if (typeof Api !== 'undefined') {
            if (typeof Api._getMemory === 'function') {
              const mem = Api._getMemory('products_active') || Api._getMemory('products') || Api._getMemory('products_all');
              if (Array.isArray(mem) && mem.length) return mem;
            }
            const rawCache = Api._memoryCache?.['products_active'] || Api._memoryCache?.['products'] || Api._memoryCache?.['products_all'];
            if (rawCache && Array.isArray(rawCache.data) && rawCache.data.length) return rawCache.data;
            if (Array.isArray(rawCache) && rawCache.length) return rawCache;
          }
          if (typeof MainState !== 'undefined' && Array.isArray(MainState.products) && MainState.products.length) return MainState.products;
          if (typeof CatalogState !== 'undefined' && Array.isArray(CatalogState.products) && CatalogState.products.length) return CatalogState.products;
          if (typeof ProductState !== 'undefined' && Array.isArray(ProductState.products) && ProductState.products.length) return ProductState.products;
          if (typeof CheckoutState !== 'undefined' && Array.isArray(CheckoutState.products) && CheckoutState.products.length) return CheckoutState.products;
          try {
            const rawSession = sessionStorage.getItem('ik_cache_products');
            if (rawSession) {
              const parsed = JSON.parse(rawSession);
              if (parsed && Array.isArray(parsed.data) && parsed.data.length) return parsed.data;
              if (Array.isArray(parsed) && parsed.length) return parsed;
            }
          } catch (e) {}
          try {
            const raw = localStorage.getItem('ik_products');
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed) && parsed.length) return parsed;
            }
          } catch (e) {}
          return (typeof INITIAL_PRODUCTS !== 'undefined' && Array.isArray(INITIAL_PRODUCTS)) ? INITIAL_PRODUCTS : [];
        }

        const cachedProds = getLiveProductList();
        const item = {"id":"prod-1794332055213","name":"Chopping Board","price":599,"qty":1};

        const isRealImage = function (url) {
          return typeof url === 'string' &&
            url.trim().length > 0 &&
            !url.includes('placeholder-spice.svg') &&
            !url.includes('data:image/svg+xml');
        };

        const prodMatch = cachedProds.find(p => p && (
          (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
          (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
        ));

        let imgSrc = null;
        if (prodMatch && isRealImage(prodMatch.image || prodMatch.imageUrl)) {
          imgSrc = prodMatch.image || prodMatch.imageUrl;
        } else if (isRealImage(item.image || item.imageUrl)) {
          imgSrc = item.image || item.imageUrl;
        } else {
          imgSrc = '/assets/images/ilampiraikitchens.png';
        }

        // Test creating an Image in DOM to see if it loads or errors
        const testImg = new Image();
        let loaded = false;
        let errored = false;
        testImg.onload = () => { loaded = true; };
        testImg.onerror = () => { errored = true; };
        testImg.src = imgSrc;

        return {
          cachedProdsLength: cachedProds.length,
          prodMatchFound: Boolean(prodMatch),
          prodMatchName: prodMatch ? prodMatch.name : null,
          prodMatchImgLen: prodMatch ? (prodMatch.image || '').length : 0,
          prodMatchImgStart: prodMatch ? (prodMatch.image || '').slice(0, 50) : null,
          isReal: prodMatch ? isRealImage(prodMatch.image) : false,
          imgSrcStart: imgSrc.slice(0, 50),
          imgSrcLen: imgSrc.length
        };
      })()`,
      returnByValue: true
    });

    console.log('Calculation evaluation:\n', JSON.stringify(testCalc.result.result.value, null, 2));

  } finally {
    chrome.kill();
  }
}
run();
