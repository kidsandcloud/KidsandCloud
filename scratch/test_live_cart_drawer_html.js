const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9247', '--disable-gpu']);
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
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/catalog.html' });
    await new Promise(r => setTimeout(r, 4500));

    // Simulate item in cart
    const r1 = await send('Runtime.evaluate', {
      expression: 'localStorage.setItem("ik_cart", JSON.stringify([{"id":"prod-1794332055213","name":"Chopping Board","price":599,"qty":1},{"id":"prod-1793424483708","name":"Pirandai Podi","price":100,"qty":1}])); window.openCartDrawer();'
    });
    console.log('r1:', r1);

    await new Promise(r => setTimeout(r, 1000));

    const r2 = await send('Runtime.evaluate', {
      expression: 'document.getElementById("cartDrawerBody").innerHTML'
    });
    console.log('Cart drawer innerHTML:\n', r2.result ? r2.result.value : r2);

  } finally {
    chrome.kill();
  }
}
run();
