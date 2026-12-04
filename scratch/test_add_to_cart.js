const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, ['--headless=new', '--remote-debugging-port=9255', '--disable-gpu']);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9255/json/list');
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
    // Wait for Api.getProducts to finish
    await new Promise(r => setTimeout(r, 7000));

    const testAdd = await send('Runtime.evaluate', {
      expression: `(() => {
        // Find Chopping Board and Pirandai Podi
        const chop = CatalogState.products.find(p => p.name.includes('Chopping Board'));
        const piran = CatalogState.products.find(p => p.name.includes('Pirandai Podi'));
        
        // Add them to cart
        if (chop) addToCart(chop, (chop.sizes || chop.weights)[0], 1);
        if (piran) addToCart(piran, (piran.sizes || piran.weights)[0], 1);

        const cartInStorage = JSON.parse(localStorage.getItem('ik_cart') || '[]');
        
        // Open cart drawer
        if (typeof openCartDrawer === 'function') openCartDrawer();
        
        const drawerItems = Array.from(document.querySelectorAll('#cartDrawerBody .cart-drawer-item')).map(el => {
          const title = el.querySelector('.cart-drawer-item-title')?.textContent;
          const img = el.querySelector('.cart-drawer-item-img')?.src;
          return { title, img: img ? (img.startsWith('data:') ? img.substring(0, 35) + '... (len: ' + img.length + ')' : img) : null };
        });

        return JSON.stringify({
          cartInStorageLen: cartInStorage.length,
          item1: { name: cartInStorage[0]?.name, imgType: cartInStorage[0]?.image ? (cartInStorage[0].image.startsWith('data:') ? 'base64 (len ' + cartInStorage[0].image.length + ')' : cartInStorage[0].image) : 'null/undefined' },
          item2: { name: cartInStorage[1]?.name, imgType: cartInStorage[1]?.image ? (cartInStorage[1].image.startsWith('data:') ? 'base64 (len ' + cartInStorage[1].image.length + ')' : cartInStorage[1].image) : 'null/undefined' },
          drawerRendered: drawerItems
        });
      })()`
    });
    console.log('Cart Test Result:', testAdd.result.result.value);

    // Now navigate to checkout.html
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/checkout.html' });
    await new Promise(r => setTimeout(r, 4000));

    const checkoutCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const orderSummaryImgs = Array.from(document.querySelectorAll('#orderSummaryItems img')).map(img => {
          return {
            alt: img.alt,
            src: img.src.startsWith('data:') ? img.src.substring(0, 35) + '... (len: ' + img.src.length + ')' : img.src
          };
        });
        return JSON.stringify(orderSummaryImgs);
      })()`
    });
    console.log('Checkout Summary Result:', checkoutCheck.result.result.value);
  } finally {
    chrome.kill();
  }
}
run();
