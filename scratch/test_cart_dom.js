const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9248', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9248/json/list');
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

    const checkDom = await send('Runtime.evaluate', {
      expression: `(() => {
        return {
          cartDrawerOverlay: Boolean(document.getElementById('cartDrawerOverlay')),
          cartDrawer: Boolean(document.getElementById('cartDrawer')),
          cartDrawerBody: Boolean(document.getElementById('cartDrawerBody')),
          cartDrawerHtml: document.getElementById('cartDrawer') ? document.getElementById('cartDrawer').outerHTML.slice(0, 300) : 'none',
          bodyChildren: Array.from(document.body.children).map(c => c.id || c.className || c.tagName)
        };
      })()`,
      returnByValue: true
    });
    console.log('checkDom raw:', checkDom);
  } finally {
    chrome.kill();
  }
}
run();
