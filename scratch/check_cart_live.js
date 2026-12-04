const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9225',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const res = await fetch('http://127.0.0.1:9225/json/list');
    const tabs = await res.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    const consoleErrors = [];

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        if (msg.params.type === 'error') {
          consoleErrors.push(msg.params.args.map(a => a.value || a.description).join(' '));
        }
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
      }
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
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

    console.log('--- Navigating to https://ilampiraikitchens.shop/ ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
    await new Promise(r => setTimeout(r, 4000));

    console.log('Console errors on load:', consoleErrors);

    const checkState = await send('Runtime.evaluate', {
      expression: `(() => ({
        hasOpenCartDrawer: typeof window.openCartDrawer,
        hasNavCartBtn: !!document.getElementById('navCartBtn'),
        drawerExists: !!document.getElementById('cartDrawer'),
        drawerClass: document.getElementById('cartDrawer')?.className,
        cartCount: document.getElementById('navCartCount')?.textContent
      }))()`,
      returnByValue: true
    });
    console.log('Initial state:', checkState.result.result.value);

    // Click nav cart button
    const clickResult = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('navCartBtn');
        if (!btn) return 'NO_BTN';
        btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        const drawer = document.getElementById('cartDrawer');
        const overlay = document.getElementById('cartDrawerOverlay');
        return {
          clicked: true,
          drawerClass: drawer?.className,
          overlayClass: overlay?.className,
          drawerDisplay: drawer ? window.getComputedStyle(drawer).display : null,
          drawerVisibility: drawer ? window.getComputedStyle(drawer).visibility : null,
          drawerTransform: drawer ? window.getComputedStyle(drawer).transform : null
        };
      })()`,
      returnByValue: true
    });
    console.log('After click navCartBtn:', clickResult.result.result.value);

    // Also test catalog page
    console.log('--- Navigating to https://ilampiraikitchens.shop/catalog.html ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/catalog.html' });
    await new Promise(r => setTimeout(r, 4000));

    const checkCatalogState = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('navCartBtn');
        if (!btn) return 'NO_BTN';
        btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        const drawer = document.getElementById('cartDrawer');
        return {
          hasOpenCartDrawer: typeof window.openCartDrawer,
          drawerClass: drawer?.className,
          drawerTransform: drawer ? window.getComputedStyle(drawer).transform : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Catalog click navCartBtn:', checkCatalogState.result.result.value);

    // Also test product page
    console.log('--- Navigating to https://ilampiraikitchens.shop/product.html?id=ik-combo-01 ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/product.html?id=ik-combo-01' });
    await new Promise(r => setTimeout(r, 4000));

    const checkProductState = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('navCartBtn');
        if (!btn) return 'NO_BTN';
        btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        const drawer = document.getElementById('cartDrawer');
        return {
          hasOpenCartDrawer: typeof window.openCartDrawer,
          drawerClass: drawer?.className,
          drawerTransform: drawer ? window.getComputedStyle(drawer).transform : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Product click navCartBtn:', checkProductState.result.result.value);

  } catch(e) {
    console.error('Error in test:', e);
  } finally {
    chrome.kill();
  }
}
run();
