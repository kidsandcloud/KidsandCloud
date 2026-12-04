const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9246', '--disable-gpu', '--window-size=375,812']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9246/json/list');
    const tabs = await res.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    const networkFailed = [];
    const scriptErrors = [];

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Network.loadingFailed') {
        networkFailed.push(msg.params);
      }
      if (msg.method === 'Runtime.consoleAPICalled') {
        scriptErrors.push({ type: msg.params.type, args: msg.params.args.map(a => a.value || a.description) });
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        scriptErrors.push({ exception: msg.params.exceptionDetails });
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
    await send('Network.enable');
    await send('Page.enable');
    await send('Runtime.enable');

    console.log('--- Navigating to live https://ilampiraikitchens.shop/cart.html ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/cart.html' });
    await new Promise(r => setTimeout(r, 4000));

    console.log('Network failed:', networkFailed);
    console.log('Script errors:', JSON.stringify(scriptErrors, null, 2));

    const scripts = await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('script')).map(s => s.src || 'inline')`,
      returnByValue: true
    });
    console.log('Scripts loaded:', scripts.result.result.value);

    const docBody = await send('Runtime.evaluate', {
      expression: `document.body.innerHTML.substring(0, 500)`,
      returnByValue: true
    });
    console.log('Body start:', docBody.result.result.value);

  } finally {
    chrome.kill();
  }
}
run();
