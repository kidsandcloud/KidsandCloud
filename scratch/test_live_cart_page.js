const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9245', '--disable-gpu', '--window-size=375,812']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9245/json/list');
    const tabs = await res.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    const errors = [];
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(msg.params.args.map(a => a.value || a.description).join(' '));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
      }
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

    console.log('--- Navigating to live https://ilampiraikitchens.shop/cart.html ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/cart.html' });
    await new Promise(r => setTimeout(r, 3000));

    console.log('Errors on cart.html:', errors);

    const check = await send('Runtime.evaluate', {
      expression: `(() => ({
        emptyCartDisplay: document.getElementById('emptyCart')?.style.display,
        cartContainerDisplay: document.getElementById('cartContainer')?.style.display,
        emptyCartVisible: !!document.getElementById('emptyCart'),
        hasOpenCartDrawer: typeof window.openCartDrawer
      }))()`,
      returnByValue: true
    });
    console.log('Cart page state:', check.result.result.value);

  } finally {
    chrome.kill();
  }
}
run();
