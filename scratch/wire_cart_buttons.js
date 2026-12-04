const fs = require('fs');
const path = require('path');

const dirs = [
  path.resolve(__dirname, '..'),
  path.resolve(__dirname, '../frontend')
];

dirs.forEach(dir => {
  fs.readdirSync(dir).filter(f => f.endsWith('.html')).forEach(file => {
    const filePath = path.join(dir, file);
    let html = fs.readFileSync(filePath, 'utf8');
    let changed = false;

    // 1. Header navCartBtn
    // Replace: <a href="/cart.html" id="navCartBtn" class="action-btn nav-cart-btn" ...>
    // Ensure onclick="if(window.openCartDrawer){window.openCartDrawer(event);return false;}" is present
    const navCartRegex = /(<a\s+[^>]*id=["']navCartBtn["'][^>]*)(>)/gi;
    if (navCartRegex.test(html) && !html.includes('id="navCartBtn" onclick=') && !html.includes("id='navCartBtn' onclick=")) {
      html = html.replace(navCartRegex, (match, prefix, suffix) => {
        if (prefix.includes('onclick=')) return match;
        return `${prefix} onclick="if(window.openCartDrawer){window.openCartDrawer(event);return false;}"${suffix}`;
      });
      changed = true;
    }

    // 2. Mobile nav item for cart
    // <a href="/cart.html" class="mobile-nav-item">
    const mobileCartRegex = /(<a\s+[^>]*href=["'](?:\/)?cart\.html["'][^>]*class=["'][^"']*mobile-nav-item[^"']*["'][^>]*)(>)/gi;
    if (mobileCartRegex.test(html)) {
      html = html.replace(mobileCartRegex, (match, prefix, suffix) => {
        if (prefix.includes('onclick=')) return match;
        return `${prefix} onclick="if(window.openCartDrawer){window.openCartDrawer(event);return false;}"${suffix}`;
      });
      changed = true;
    }

    // Also check <a href="cart.html" class="mobile-nav-item"> with reversed order of attributes
    const mobileCartRegex2 = /(<a\s+[^>]*class=["'][^"']*mobile-nav-item[^"']*["'][^>]*href=["'](?:\/)?cart\.html["'][^>]*)(>)/gi;
    if (mobileCartRegex2.test(html)) {
      html = html.replace(mobileCartRegex2, (match, prefix, suffix) => {
        if (prefix.includes('onclick=')) return match;
        return `${prefix} onclick="if(window.openCartDrawer){window.openCartDrawer(event);return false;}"${suffix}`;
      });
      changed = true;
    }

    if (changed) {
      fs.writeFileSync(filePath, html, 'utf8');
      console.log('Updated cart onclick in:', filePath);
    }
  });
});
