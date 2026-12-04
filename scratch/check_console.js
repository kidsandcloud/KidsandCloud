const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9254', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9254/json/list');
    const tabs = await res.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        console.log('[BROWSER LOG]', msg.params.type, msg.params.args.map(a => a.value || a.description).join(' '));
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
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/catalog.html' });
    await new Promise(r => setTimeout(r, 8000));

    const check = await send('Runtime.evaluate', {
      expression: `(() => {
        return JSON.stringify({
          apiMemoryCacheKeys: Api?._memoryCache ? Object.keys(Api._memoryCache) : null,
          apiMemoryActiveLen: Api?._memoryCache?.['products_active']?.data?.length || 0,
          catalogStateProdsLen: typeof CatalogState !== 'undefined' ? CatalogState.products?.length : 0,
          catalogChoppingBoard: CatalogState?.products?.find(p => p.name === 'Chopping Board')?.image?.substring(0, 40)
        });
      })()`
    });
    console.log('Result after 8s:', check.result.result.value);
  } finally {
    chrome.kill();
  }
}
run();
