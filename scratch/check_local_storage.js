const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9256', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9256/json/list');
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

    const checkLocal = await send('Runtime.evaluate', {
      expression: `(() => {
        const localProds = JSON.parse(localStorage.getItem('ik_products') || '[]');
        return JSON.stringify({
          localProdsCount: localProds.length,
          chopInLocal: localProds.find(p => p.name === 'Chopping Board') ? {
            name: 'Chopping Board',
            hasImage: !!localProds.find(p => p.name === 'Chopping Board').image,
            hasImageUrl: !!localProds.find(p => p.name === 'Chopping Board').imageUrl,
            imgPreview: localProds.find(p => p.name === 'Chopping Board').image?.substring(0, 30) || null
          } : null,
          piranInLocal: localProds.find(p => p.name === 'Pirandai Podi') ? {
            name: 'Pirandai Podi',
            hasImage: !!localProds.find(p => p.name === 'Pirandai Podi').image,
            hasImageUrl: !!localProds.find(p => p.name === 'Pirandai Podi').imageUrl,
            imgPreview: localProds.find(p => p.name === 'Pirandai Podi').image?.substring(0, 30) || null
          } : null
        });
      })()`
    });
    console.log('LocalStorage Check:', checkLocal.result.result.value);
  } finally {
    chrome.kill();
  }
}
run();
