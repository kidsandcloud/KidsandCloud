const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9259', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9259/json/list');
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
    await new Promise(r => setTimeout(r, 4000));

    const directCall = await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `(async () => {
        try {
          const prods = await Api.getProducts({ forceRefresh: true });
          const chop = prods.find(p => p.name.includes('Chopping Board'));
          const piran = prods.find(p => p.name.includes('Pirandai Podi'));
          return JSON.stringify({
            total: prods.length,
            chopImgLen: chop?.image?.length || 0,
            chopImgStart: chop?.image?.substring(0, 30) || null,
            piranImgLen: piran?.image?.length || 0,
            piranImgStart: piran?.image?.substring(0, 30) || null
          });
        } catch (e) {
          return 'Error: ' + e.message;
        }
      })()`
    });
    console.log('Direct call result:', directCall.result.result.value);
  } finally {
    chrome.kill();
  }
}
run();
