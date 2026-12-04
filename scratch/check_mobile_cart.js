const { spawn } = require('child_process');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9231',
    '--disable-gpu',
    '--window-size=375,812'
  ]);
  await new Promise(r => setTimeout(r, 2000));
  try {
    const res = await fetch('http://127.0.0.1:9231/json/list');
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
    await send('Emulation.setDeviceMetricsOverride', {
      width: 375,
      height: 812,
      deviceScaleFactor: 2,
      mobile: true
    });

    console.log('Testing mobile home page...');
    await send('Page.navigate', { url: 'https://ilampiraikitchens.shop/' });
    await new Promise(r => setTimeout(r, 4000));

    // Check all elements with cart links
    const cartLinks = await send('Runtime.evaluate', {
      expression: `(() => {
        const links = Array.from(document.querySelectorAll('a[href*="cart"], button[id*="cart"], .nav-cart-btn'));
        return links.map(el => ({
          tag: el.tagName,
          id: el.id,
          className: el.className,
          href: el.href || null,
          rect: el.getBoundingClientRect(),
          visible: (el.offsetWidth > 0 && el.offsetHeight > 0 && window.getComputedStyle(el).display !== 'none' && window.getComputedStyle(el).visibility !== 'hidden')
        }));
      })()`,
      returnByValue: true
    });
    console.log('Cart links on mobile:', cartLinks.result.result.value);

    // Click mobile header cart button
    console.log('Clicking #navCartBtn on mobile...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('navCartBtn');
        btn.click();
      })()`
    });
    await new Promise(r => setTimeout(r, 600));

    const checkDrawer = await send('Runtime.evaluate', {
      expression: `(() => {
        const d = document.getElementById('cartDrawer');
        const overlay = document.getElementById('cartDrawerOverlay');
        const rect = d.getBoundingClientRect();
        return {
          drawerClasses: d.className,
          overlayClasses: overlay.className,
          drawerRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
          drawerZIndex: window.getComputedStyle(d).zIndex,
          overlayZIndex: window.getComputedStyle(overlay).zIndex
        };
      })()`,
      returnByValue: true
    });
    console.log('Drawer after mobile header click:', checkDrawer.result.result.value);

    // Now test mobile hamburger menu cart click
    console.log('Testing hamburger menu cart item...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.closeCartDrawer();
        window.toggleMobileMenu(true);
      })()`
    });
    await new Promise(r => setTimeout(r, 400));

    const mobileMenuCart = await send('Runtime.evaluate', {
      expression: `(() => {
        const link = document.querySelector('#mobileMenuDrawer a[href*="cart"]');
        if (!link) return 'NO_MOBILE_CART_LINK';
        link.click();
        return 'CLICKED_MOBILE_MENU_CART';
      })()`,
      returnByValue: true
    });
    console.log('Mobile menu cart click:', mobileMenuCart.result.result.value);
    await new Promise(r => setTimeout(r, 600));

    const checkDrawerAfterMenu = await send('Runtime.evaluate', {
      expression: `(() => {
        const d = document.getElementById('cartDrawer');
        const menu = document.getElementById('mobileMenuDrawer');
        const rect = d.getBoundingClientRect();
        return {
          drawerClasses: d.className,
          menuClasses: menu?.className,
          menuZIndex: menu ? window.getComputedStyle(menu).zIndex : null,
          drawerZIndex: window.getComputedStyle(d).zIndex,
          drawerRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
        };
      })()`,
      returnByValue: true
    });
    console.log('Drawer after menu cart click:', checkDrawerAfterMenu.result.result.value);

  } finally {
    chrome.kill();
  }
}
run();
