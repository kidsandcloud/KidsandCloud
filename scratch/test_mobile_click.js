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
      console.log(`[Browser Console ${msg.params.type}]:`, text);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('[Browser Uncaught Exception]:', JSON.stringify(msg.params.exceptionDetails));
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

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      // Prevent security.js from killing console
      const realConsole = { ...console };
      Object.freeze(realConsole);
      window.__realConsole = realConsole;
      window.addEventListener('error', e => realConsole.error('PAGE ERROR:', e.message, e.filename, e.lineno));
      window.addEventListener('unhandledrejection', e => realConsole.error('PAGE REJECTION:', e.reason));
    `
  });

  // Mobile emulation
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
    hasTouch: true
  });

  console.log('Navigating to https://ilampiraikitchens.shop/ ...');
  await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
  console.log('Waiting 8000ms for network load...');
  await new Promise(r => setTimeout(r, 8000));

  // Open drawer
  console.log('Opening mobile drawer...');
  await send('Runtime.evaluate', { expression: 'toggleMobileMenu(true);' });
  await new Promise(r => setTimeout(r, 500));

  // Now simulate click on "All Products"
  console.log('Clicking All Products link in mobile drawer...');
  await send('Runtime.evaluate', {
    expression: `
      const link = document.querySelector('#mobileMenuDrawer a[href*="catalog"]');
      if (link) {
        link.click();
      } else {
        console.error('Link not found!');
      }
    `
  });
  console.log('Waiting 8000ms for network load...');
  await new Promise(r => setTimeout(r, 8000));

  const currentUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('URL after click:', currentUrl.result.result.value);

  // Check if products grid rendered
  const gridState = await send('Runtime.evaluate', {
    expression: `
      ({
        cards: document.querySelectorAll('#catalogProductsGrid .product-card').length,
        text: document.getElementById('catalogCount')?.innerText,
        categoryChips: document.querySelectorAll('#mobileCatChips .mobile-cat-chip').length
      })
    `,
    returnByValue: true
  });
  console.log('Grid state:', JSON.stringify(gridState.result.result.value, null, 2));

  ws.close();
  chrome.kill();
}

run().catch(console.error);
