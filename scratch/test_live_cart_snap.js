const { spawn } = require('child_process');
const fs = require('fs');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9247', '--disable-gpu', '--window-size=375,812']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9247/json/list');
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
    await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });

    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/cart.html' });
    await new Promise(r => setTimeout(r, 4000));

    const snap = await send('Page.captureScreenshot');
    fs.writeFileSync('C:/Users/jawak/.gemini/antigravity/brain/218305e6-a0a5-4d0c-b650-789cbe361e7b/live_cart_page_screenshot.png', Buffer.from(snap.result.data, 'base64'));
    console.log('Saved live_cart_page_screenshot.png');

    const state = await send('Runtime.evaluate', {
      expression: '(() => ({\n' +
        '  emptyDisplay: document.getElementById("emptyCartState")?.style.display,\n' +
        '  cartContainerDisplay: document.getElementById("cartContainer")?.style.display,\n' +
        '  html: document.querySelector("main")?.innerHTML.substring(0, 400)\n' +
        '}))()',
      returnByValue: true
    });
    console.log('State:', state.result.result.value);

  } finally {
    chrome.kill();
  }
}
run();
