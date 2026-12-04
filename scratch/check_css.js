const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9230', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9230/json/list');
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
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
    await new Promise(r => setTimeout(r, 4000));

    // Click cart
    await send('Runtime.evaluate', { expression: `document.getElementById('navCartBtn').click()` });
    await new Promise(r => setTimeout(r, 600));

    const check = await send('Runtime.evaluate', {
      expression: `(() => {
        const d = document.getElementById('cartDrawer');
        const rect = d.getBoundingClientRect();
        return {
          transform: window.getComputedStyle(d).transform,
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
          classes: d.className
        };
      })()`,
      returnByValue: true
    });
    console.log('After 600ms transition:', check.result.result.value);

  } finally {
    chrome.kill();
  }
}
run();
