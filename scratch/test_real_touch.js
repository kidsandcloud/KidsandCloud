const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9243',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const res = await fetch('http://127.0.0.1:9243/json/list');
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
    await send('Input.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });

    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
    await new Promise(r => setTimeout(r, 4000));

    // Get bounding box of the cart button and click via REAL Input.dispatchMouseEvent / dispatchTouchEvent
    const box = await send('Runtime.evaluate', {
      expression: '(() => {\n' +
        '  const btn = document.getElementById("navCartBtn");\n' +
        '  const rect = btn.getBoundingClientRect();\n' +
        '  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };\n' +
        '})()',
      returnByValue: true
    });
    console.log('Cart button center coords:', box.result.result.value);
    const { x, y } = box.result.result.value;

    // Simulate real touch tap at (x, y)
    console.log('Dispatching touchstart & touchend at', x, y);
    await send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }]
    });
    await new Promise(r => setTimeout(r, 50));
    await send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: []
    });

    // Also dispatch mouse click at (x, y) like a mobile browser does after tap
    await send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      clickCount: 1
    });
    await send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1
    });

    await new Promise(r => setTimeout(r, 600));

    const result = await send('Runtime.evaluate', {
      expression: '(() => {\n' +
        '  const d = document.getElementById("cartDrawer");\n' +
        '  return {\n' +
        '    drawerOpen: d ? d.classList.contains("open") : false,\n' +
        '    classes: d?.className\n' +
        '  };\n' +
        '})()',
      returnByValue: true
    });
    console.log('Result of real touch tap at coords:', result.result.result.value);

  } finally {
    chrome.kill();
  }
}
run();
