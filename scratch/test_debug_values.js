const { spawn } = require('child_process');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function testDebug() {
  const server = spawn('node', [path.join(__dirname, 'local_server.js')]);
  await new Promise(r => setTimeout(r, 1500));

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

  await send('Page.navigate', { url: 'http://127.0.0.1:5051/catalog.html' });
  await new Promise(r => setTimeout(r, 1000));

  const check = await send('Runtime.evaluate', {
    expression: `
      ({
        hasWindowInitProds: !!window.INITIAL_PRODUCTS,
        initProdsLength: window.INITIAL_PRODUCTS?.length,
        hasApi: typeof Api !== 'undefined',
        catalogStateProds: CatalogState.products?.length,
        readyState: document.readyState
      })
    `,
    returnByValue: true
  });
  console.log('Values on catalog.html:', check.result.result.value);

  ws.close();
  chrome.kill();
  server.kill();
}

testDebug().catch(console.error);
