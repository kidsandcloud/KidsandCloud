const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9241',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check'
  ]);
  await new Promise(r => setTimeout(r, 2000));

  try {
    const res = await fetch('http://127.0.0.1:9241/json/list');
    const tabs = await res.json();
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    let id = 1;
    const pending = new Map();
    const errors = [];
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(msg.params.args.map(a => a.value || a.description).join(' '));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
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

    console.log('--- Navigating to live site https://ilampiraikitchens.shop/ ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
    await new Promise(r => setTimeout(r, 4000));

    // Check DOM elements and onclick
    const info = await send('Runtime.evaluate', {
      expression: '(() => {\n' +
        '  const btn = document.getElementById("navCartBtn");\n' +
        '  return {\n' +
        '    btnExists: !!btn,\n' +
        '    btnOuterHTML: btn ? btn.outerHTML.substring(0, 200) : null,\n' +
        '    hasOpenCartDrawer: typeof window.openCartDrawer,\n' +
        '    hasCartDrawerInDOM: !!document.getElementById("cartDrawer")\n' +
        '  };\n' +
        '})()',
      returnByValue: true
    });
    console.log('Live site inspection:', info.result.result.value);
    console.log('Console errors captured:', errors);

    // Let's actually CLICK the button
    const clickEv = await send('Runtime.evaluate', {
      expression: '(() => {\n' +
        '  const btn = document.getElementById("navCartBtn");\n' +
        '  if (!btn) return "NO_BTN";\n' +
        '  btn.click();\n' +
        '  const d = document.getElementById("cartDrawer");\n' +
        '  const ov = document.getElementById("cartDrawerOverlay");\n' +
        '  return {\n' +
        '    dClass: d?.className,\n' +
        '    ovClass: ov?.className,\n' +
        '    dStyle: d?.getAttribute("style"),\n' +
        '    dComputedTransform: d ? window.getComputedStyle(d).transform : null\n' +
        '  };\n' +
        '})()',
      returnByValue: true
    });
    console.log('After click:', clickEv.result.result.value);

  } finally {
    chrome.kill();
  }
}
run();
