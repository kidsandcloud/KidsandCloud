const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9228', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9228/json/list');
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
    await send('DOM.enable');
    await send('CSS.enable');

    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
    await new Promise(r => setTimeout(r, 4000));

    // Click cart button
    await send('Runtime.evaluate', { expression: `document.getElementById('navCartBtn')?.click()` });

    // Inspect matching rules via CSS.getMatchedStylesForNode
    const doc = await send('DOM.getDocument');
    const node = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#cartDrawer' });
    const matched = await send('CSS.getMatchedStylesForNode', { nodeId: node.result.nodeId });

    console.log('--- Matched CSS rules setting transform ---');
    for (const match of matched.result.matchedCSSRules) {
      const transformProp = match.rule.style.cssProperties.find(p => p.name === 'transform');
      if (transformProp) {
        console.log('Selector:', match.rule.selectorList.text, 'transform:', transformProp.value, 'important:', transformProp.important);
      }
    }
    if (matched.result.inlineStyle) {
      console.log('Inline style:', matched.result.inlineStyle.cssText);
    }

  } finally {
    chrome.kill();
  }
}
run();
