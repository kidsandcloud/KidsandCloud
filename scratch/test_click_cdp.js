const { spawn } = require('child_process');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function testClick() {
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

  await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
  await new Promise(r => setTimeout(r, 3000));

  // Test clicking link by dispatching a real click event
  const result = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const link = document.querySelector('#mobileMenuDrawer a[href*="catalog"]');
        if (!link) return 'NO_LINK';
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        return 'CLICKED: ' + link.href;
      })()
    `,
    returnByValue: true
  });
  console.log('Dispatch result:', result.result.result.value);

  await new Promise(r => setTimeout(r, 3000));
  const url = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('URL after dispatch:', url.result.result.value);

  ws.close();
  chrome.kill();
}

testClick().catch(console.error);
