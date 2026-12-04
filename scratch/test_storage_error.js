const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9258', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9258/json/list');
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
    await new Promise(r => setTimeout(r, 8000));

    const evalResult = await send('Runtime.evaluate', {
      expression: `(() => {
        const prods = Api._memoryCache?.['products_active']?.data;
        if (!prods) return 'no memory cache';
        let directSetErr = null;
        try {
          localStorage.setItem('ik_products', JSON.stringify(prods));
        } catch (e) {
          directSetErr = e.name + ': ' + e.message;
        }
        return JSON.stringify({
          prodsCount: prods.length,
          prodsJsonSize: JSON.stringify(prods).length,
          directSetErr: directSetErr,
          currentIkProductsLen: localStorage.getItem('ik_products')?.length
        });
      })()`
    });
    console.log('Eval Result:', evalResult.result.result.value);
  } finally {
    chrome.kill();
  }
}
run();
