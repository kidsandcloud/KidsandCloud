const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9253', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9253/json/list');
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

    const check = await send('Runtime.evaluate', {
      expression: `(() => {
        return JSON.stringify({
          apiExists: typeof Api !== 'undefined',
          apiGetMemory: typeof Api !== 'undefined' && typeof Api._getMemory,
          apiGetMemoryActive: typeof Api !== 'undefined' && typeof Api._getMemory === 'function' ? (Api._getMemory('products_active')?.length || 0) : null,
          apiMemoryCacheKeys: typeof Api !== 'undefined' && Api._memoryCache ? Object.keys(Api._memoryCache) : null,
          apiMemoryCacheActiveLen: Api?._memoryCache?.products_active?.data?.length || 0,
          catalogStateProdsLen: typeof CatalogState !== 'undefined' && CatalogState.products ? CatalogState.products.length : null,
          mainStateProdsLen: typeof MainState !== 'undefined' && MainState.products ? MainState.products.length : null,
          session_products: !!sessionStorage.getItem('ik_cache_products'),
          session_products_active: !!sessionStorage.getItem('ik_cache_products_active'),
          local_products_len: localStorage.getItem('ik_products') ? (JSON.parse(localStorage.getItem('ik_products'))?.length || 0) : null,
          initial_prods_len: typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS.length : null
        });
      })()`
    });
    console.log('Diagnosis:', check.result.result.value);
  } finally {
    chrome.kill();
  }
}
run();
