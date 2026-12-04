const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9249', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9249/json/list');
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

    // Put item in cart and open drawer
    await send('Runtime.evaluate', {
      expression: `
        localStorage.setItem("ik_cart", JSON.stringify([
          {"id":"prod-1794332055213","name":"Chopping Board","price":599,"qty":1},
          {"id":"prod-1793424483708","name":"Pirandai Podi","price":100,"qty":1}
        ]));
        window.openCartDrawer();
      `
    });

    await new Promise(r => setTimeout(r, 1000));

    const checkDom = await send('Runtime.evaluate', {
      expression: `(() => {
        const items = Array.from(document.querySelectorAll('.cart-drawer-item'));
        return {
          cartDrawerExists: Boolean(document.getElementById('cartDrawer')),
          itemsCount: items.length,
          items: items.map(el => {
            const img = el.querySelector('.cart-drawer-item-img');
            const title = el.querySelector('.cart-drawer-item-title')?.textContent;
            return {
              title,
              imgSrc: img ? img.src.slice(0, 60) : null
            };
          })
        };
      })()`,
      returnByValue: true
    });
    console.log('Result:\n', JSON.stringify(checkDom.result.result.value, null, 2));

    // Also check on Checkout page:
    console.log('\n--- Navigating to Checkout ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/checkout.html' });
    await new Promise(r => setTimeout(r, 4500));

    const checkCheckout = await send('Runtime.evaluate', {
      expression: `(() => {
        const items = Array.from(document.querySelectorAll('#checkoutSummaryItems img'));
        return {
          checkoutItemsCount: items.length,
          items: items.map(img => ({
            alt: img.alt,
            src: img.src.slice(0, 60)
          }))
        };
      })()`,
      returnByValue: true
    });
    console.log('Checkout Result:\n', JSON.stringify(checkCheckout.result.result.value, null, 2));

  } finally {
    chrome.kill();
  }
}
run();
