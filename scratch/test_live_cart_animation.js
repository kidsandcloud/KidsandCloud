const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9242',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const res = await fetch('http://127.0.0.1:9242/json/list');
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

    console.log('--- Navigating to live site https://ilampiraikitchens.shop/ ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
    await new Promise(r => setTimeout(r, 4000));

    // Click cart button
    console.log('Clicking cart button...');
    await send('Runtime.evaluate', {
      expression: 'document.getElementById("navCartBtn").click()'
    });

    // Wait 600ms for transition to complete
    await new Promise(r => setTimeout(r, 600));

    const check = await send('Runtime.evaluate', {
      expression: '(() => {\n' +
        '  const d = document.getElementById("cartDrawer");\n' +
        '  const ov = document.getElementById("cartDrawerOverlay");\n' +
        '  const rect = d ? d.getBoundingClientRect() : null;\n' +
        '  return {\n' +
        '    rect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,\n' +
        '    transform: d ? window.getComputedStyle(d).transform : null,\n' +
        '    dVisibility: d ? window.getComputedStyle(d).visibility : null,\n' +
        '    dDisplay: d ? window.getComputedStyle(d).display : null,\n' +
        '    ovVisibility: ov ? window.getComputedStyle(ov).visibility : null,\n' +
        '    ovOpacity: ov ? window.getComputedStyle(ov).opacity : null\n' +
        '  };\n' +
        '})()',
      returnByValue: true
    });
    console.log('Live site cart after 600ms:', check.result.result.value);

    // Capture screenshot to see what user sees
    const snap = await send('Page.captureScreenshot');
    const fs = require('fs');
    fs.writeFileSync('C:/Users/jawak/.gemini/antigravity/brain/218305e6-a0a5-4d0c-b650-789cbe361e7b/live_after_cart_click.png', Buffer.from(snap.result.data, 'base64'));
    console.log('Saved live_after_cart_click.png');

  } finally {
    chrome.kill();
  }
}
run();
