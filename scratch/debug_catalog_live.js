const { spawn } = require('child_process');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check'
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const res = await fetch('http://127.0.0.1:9222/json/list');
  const tabs = await res.json();
  const wsUrl = tabs[0].webSocketDebuggerUrl;

  const ws = new WebSocket(wsUrl);
  let id = 1;
  const pending = new Map();

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map(a => a.value !== undefined ? JSON.stringify(a.value) : (a.description || '')).join(' ');
      console.log(`[Console ${msg.params.type}]:`, text);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('[Exception]:', msg.params.exceptionDetails.text, msg.params.exceptionDetails.exception);
    }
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
  await send('Network.enable');

  // Disable security.js console silencing by overriding before load
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      window.__realConsole = { ...console };
      window.addEventListener('error', (e) => {
        window.__realConsole.error('WINDOW ERROR:', e.message, e.filename, e.lineno, e.colno, e.error);
      });
      window.addEventListener('unhandledrejection', (e) => {
        window.__realConsole.error('UNHANDLED REJECTION:', e.reason);
      });
    `
  });

  console.log('Navigating to https://ilampiraikitchens.shop/catalog.html...');
  await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/catalog.html' });
  await new Promise(r => setTimeout(r, 4000));

  const evalResult = await send('Runtime.evaluate', {
    expression: `
      (() => {
        return {
          catalogStateExists: typeof CatalogState !== 'undefined',
          catalogState: typeof CatalogState !== 'undefined' ? {
            productsLen: CatalogState.products?.length,
            categoriesLen: CatalogState.categories?.length,
            subcategoriesLen: CatalogState.subcategories?.length,
            activeCategory: CatalogState.activeCategory
          } : null,
          apiExists: typeof Api !== 'undefined',
          localStorageKeys: Object.keys(localStorage)
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Evaluation result:', JSON.stringify(evalResult));

  // Check what happens if we manually call loadCatalogData()
  const manualLoad = await send('Runtime.evaluate', {
    expression: `
      (async () => {
        try {
          if (typeof loadCatalogData === 'function') {
            await loadCatalogData();
            return {
              success: true,
              products: CatalogState.products?.length,
              categories: CatalogState.categories?.length
            };
          }
          return { success: false, reason: 'loadCatalogData not a function' };
        } catch (e) {
          return { success: false, error: e.message, stack: e.stack };
        }
      })()
    `,
    awaitPromise: true,
    returnByValue: true
  });
  console.log('Manual loadCatalogData result:', JSON.stringify(manualLoad));

  ws.close();
  chrome.kill();
}

run().catch(console.error);
