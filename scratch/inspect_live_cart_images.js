const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9243',
    '--disable-gpu',
    '--window-size=1280,800'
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

    console.log('--- Navigating to live site https://ilampiraikitchens.shop/catalog.html ---');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/catalog.html' });
    await new Promise(r => setTimeout(r, 4500));

    // Evaluate live state
    const debugInfo = await send('Runtime.evaluate', {
      expression: `(() => {
        const cart = JSON.parse(localStorage.getItem('ik_cart') || '[]');
        const prods = (typeof getLiveProductList === 'function') ? getLiveProductList() : [];
        const chopping = prods.find(p => p.name.includes('Chopping'));
        const pirandai = prods.find(p => p.name.includes('Pirandai'));

        // Check Api._memoryCache
        const memActive = typeof Api !== 'undefined' ? Api._getMemory('products_active') : null;
        const rawMemActive = typeof Api !== 'undefined' ? Api._memoryCache?.['products_active'] : null;

        return {
          cartCount: cart.length,
          cartItems: cart.map(i => ({ name: i.name, imageLen: (i.image||'').length, imagePrefix: (i.image||'').slice(0, 40) })),
          prodsCount: prods.length,
          choppingFound: Boolean(chopping),
          choppingImgLen: chopping ? (chopping.image||'').length : 0,
          choppingImgPrefix: chopping ? (chopping.image||'').slice(0, 40) : '',
          pirandaiFound: Boolean(pirandai),
          pirandaiImgLen: pirandai ? (pirandai.image||'').length : 0,
          pirandaiImgPrefix: pirandai ? (pirandai.image||'').slice(0, 40) : '',
          memActiveIsArray: Array.isArray(memActive),
          memActiveLen: Array.isArray(memActive) ? memActive.length : 0,
          rawMemActiveType: typeof rawMemActive,
          rawMemActiveHasData: rawMemActive ? Array.isArray(rawMemActive.data) : false
        };
      })()`,
      returnByValue: true
    });

    console.log('Debug Info from live page:');
    console.log(JSON.stringify(debugInfo.result.value, null, 2));

    // Now simulate adding Chopping Board & Pirandai Podi and opening drawer
    console.log('\n--- Adding items and opening drawer ---');
    const drawerState = await send('Runtime.evaluate', {
      expression: `(() => {
        // Find buttons for Chopping Board and Pirandai Podi
        const cards = Array.from(document.querySelectorAll('.product-card'));
        const cbCard = cards.find(c => c.textContent.includes('Chopping Board'));
        const ppCard = cards.find(c => c.textContent.includes('Pirandai Podi'));

        if (cbCard) {
          const btn = cbCard.querySelector('button');
          if (btn) btn.click();
        }
        if (ppCard) {
          const btn = ppCard.querySelector('button');
          if (btn) btn.click();
        }

        window.openCartDrawer();

        const drawer = document.getElementById('cartDrawer');
        const items = Array.from(document.querySelectorAll('.cart-drawer-item'));
        return {
          drawerIsOpen: drawer ? drawer.classList.contains('open') : false,
          itemsCount: items.length,
          items: items.map(el => {
            const title = el.querySelector('.cart-drawer-item-title')?.textContent;
            const img = el.querySelector('.cart-drawer-item-img');
            return {
              title,
              imgSrc: img ? img.src.slice(0, 50) : null,
              imgNaturalWidth: img ? img.naturalWidth : 0
            };
          })
        };
      })()`,
      returnByValue: true
    });

    console.log('Drawer State:');
    console.log(JSON.stringify(drawerState.result.value, null, 2));

  } catch(e) {
    console.error('Error during test:', e);
  } finally {
    chrome.kill();
  }
}

run();
