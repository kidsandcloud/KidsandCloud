const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9251', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9251/json/list');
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

    // Put item in cart
    await send('Runtime.evaluate', {
      expression: `
        localStorage.setItem("ik_cart", JSON.stringify([
          {"id":"prod-1794332055213","name":"Chopping Board","price":599,"qty":1},
          {"id":"prod-1793424483708","name":"Pirandai Podi","price":100,"qty":1}
        ]));
      `
    });

    const stepTrace = await send('Runtime.evaluate', {
      expression: `(() => {
        // Run getLiveProductList
        // Let's see how cart-drawer defines getLiveProductList:
        // Inside cart-drawer.js IIFE, it was declared as a local function!
        // But window.getLiveProductList was NOT attached to window!
        
        // Let's see what Api returns:
        const apiMem = typeof Api !== 'undefined' ? Api._getMemory('products_active') : null;
        const apiCache = typeof Api !== 'undefined' ? Api._memoryCache : null;
        const mainProds = typeof MainState !== 'undefined' ? MainState.products : null;
        const catProds = typeof CatalogState !== 'undefined' ? CatalogState.products : null;
        const sessionProds = sessionStorage.getItem('ik_cache_products');
        const localProds = localStorage.getItem('ik_products');

        return {
          apiExists: typeof Api !== 'undefined',
          apiMemIsArray: Array.isArray(apiMem),
          apiMemLength: Array.isArray(apiMem) ? apiMem.length : 0,
          apiCacheKeys: apiCache ? Object.keys(apiCache) : [],
          apiCacheActive: apiCache ? apiCache['products_active'] : null,
          catProdsLength: Array.isArray(catProds) ? catProds.length : 0,
          catProdsFirstChopping: Array.isArray(catProds) ? catProds.find(p => p.name.includes('Chopping')) : null,
          localProdsLength: (localProds || '').length,
          sessionProdsLength: (sessionProds || '').length
        };
      })()`,
      returnByValue: true
    });
    console.log('Trace:\n', JSON.stringify(stepTrace.result.result.value, null, 2));

  } finally {
    chrome.kill();
  }
}
run();
