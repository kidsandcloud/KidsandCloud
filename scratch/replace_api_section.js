const fs = require('fs');
const path = require('path');

function replaceSection(relPath) {
  const filePath = path.resolve(__dirname, relPath);
  let code = fs.readFileSync(filePath, 'utf8');
  const hasCRLF = code.includes('\r\n');
  code = code.replace(/\r\n/g, '\n');

  const startMarker = "  _safeSetLocal(key, value) {";
  const endMarker = "  async saveProduct(product) {";

  const startIdx = code.indexOf(startMarker);
  const endIdx = code.indexOf(endMarker);

  if (startIdx === -1 || endIdx === -1) {
    console.error('Could not find markers in', relPath, startIdx, endIdx);
    return;
  }

  const replacement = `  _safeSetLocal(key, value) {
    try {
      let toSerialize = value;
      if (Array.isArray(value) && (key === 'ik_products' || key === 'ik_products_all')) {
        // Strip heavy Base64 data from localStorage copy to prevent QuotaExceededError (5MB limit)
        // Full high-res Base64 images are safely preserved in IndexedDB and in-memory cache
        toSerialize = value.map(item => {
          if (!item) return item;
          const copy = { ...item };
          delete copy.imageUrl;
          if (copy.image && copy.image.startsWith('data:')) {
            delete copy.image;
          }
          return copy;
        });
      }
      const str = typeof toSerialize === 'string' ? toSerialize : JSON.stringify(toSerialize);
      localStorage.setItem(key, str);
    } catch (e) {
      console.warn(\`[LocalStorage] Handled quota note for \${key}\`);
    }
  },

  _syncProductReviews(list) {
    if (!list || !list.length) return;
    try {
      const allReviews = JSON.parse(localStorage.getItem('ik_reviews') || '[]');
      list.forEach(p => {
        const pReviews = allReviews.filter(r => (r.productId || '').toLowerCase() === (p.id || '').toLowerCase() && !r.hidden);
        if (pReviews.length > 0) {
          const sum = pReviews.reduce((acc, r) => acc + Number(r.rating || 5), 0);
          p.rating = Number((sum / pReviews.length).toFixed(1));
          p.reviewsCount = pReviews.length;
        } else {
          p.rating = Number(p.rating || 5.0);
          p.reviewsCount = Number(p.reviewsCount || 0);
        }
      });
    } catch (e) { }
  },

  _sanitizeImage(imgUrl, nameOrCat = '') {
    if (!imgUrl || typeof imgUrl !== 'string') {
      return this._getDefaultCategoryOrProductImage(nameOrCat);
    }
    // If referencing deleted categories folder, return lightweight placeholder
    if (imgUrl.includes('assets/images/categories/')) {
      return 'assets/images/placeholder-spice.svg';
    }
    // Detect empty blank white canvas generated from missing drawImage bug (< 5KB base64 JPEG)
    if (imgUrl.startsWith('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX') && imgUrl.length < 5000) {
      return this._getDefaultCategoryOrProductImage(nameOrCat);
    }
    return imgUrl;
  },

  _getDefaultCategoryOrProductImage(nameOrCat = '') {
    return 'assets/images/placeholder-spice.svg';
  },

  // Live Synced Products - Always Server-Authoritative across all browsers
  async getProducts(options = {}) {
    const forceRefresh = options && options.forceRefresh;
    const includeInactive = options && options.includeInactive !== undefined
      ? options.includeInactive
      : (typeof window !== 'undefined' && (window.location.pathname.includes('admin') || window.location.href.includes('admin.html')));

    const cacheKey = includeInactive ? 'products_all' : 'products_active';
    
    // 1. Fast in-memory check (0ms)
    if (!forceRefresh) {
      const mem = this._getMemory(cacheKey, 300000);
      if (mem && Array.isArray(mem) && mem.length > 0) {
        return mem;
      }
    }

    // 2. High-speed IndexedDB cache check (2-10ms) - Returns full-fidelity products WITH high-res Base64 images instantly!
    if (!forceRefresh) {
      try {
        const idbData = await IkDb.get(cacheKey);
        if (idbData && Array.isArray(idbData) && idbData.length > 0) {
          this._setMemory(cacheKey, idbData);
          this._backgroundRevalidate(cacheKey, includeInactive);
          return idbData;
        }
      } catch (e) {}
    }

    // 3. Direct deduplicated fetch to backend
    const inFlightKey = cacheKey;
    let inFlight = this._inFlight[inFlightKey];
    if (!inFlight || forceRefresh) {
      inFlight = (async () => {
        try {
          const fetchUrl = includeInactive ? \`\${API_BASE_URL}/products?includeInactive=true\` : \`\${API_BASE_URL}/products\`;
          const res = await this._fastFetch(fetchUrl, {}, 25000);
          if (res.ok) {
            let data = await res.json();
            if (Array.isArray(data)) {
              data.forEach(p => {
                p.image = this._sanitizeImage(p.image || p.imageUrl, (p.category || '') + ' ' + (p.name || ''));
                p.imageUrl = p.image;
              });
              this._syncProductReviews(data);
              this._setMemory(cacheKey, data);
              await IkDb.set(cacheKey, data);
              if (includeInactive) {
                this._safeSetLocal('ik_products_all', data);
              } else {
                data = data.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
                this._safeSetLocal('ik_products', data);
                window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: data }));
              }
              return data;
            }
          }
        } catch (e) {
          console.warn('[Api.getProducts] Network fetch error:', e.message || e);
        } finally {
          setTimeout(() => { delete this._inFlight[inFlightKey]; }, 100);
        }
        return null;
      })();
      this._inFlight[inFlightKey] = inFlight;
    }

    try {
      let remote = await inFlight;
      if (remote && Array.isArray(remote)) {
        if (!includeInactive) {
          remote = remote.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
        }
        return remote;
      }
    } catch (e) { }

    // Fallback to IndexedDB (even if stale) before checking localStorage
    try {
      const staleIdb = await IkDb.get(cacheKey);
      if (staleIdb && Array.isArray(staleIdb) && staleIdb.length > 0) {
        this._setMemory(cacheKey, staleIdb);
        return includeInactive ? staleIdb : staleIdb.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      }
    } catch (e) {}

    // Fallback to local storage baseline only if server network was completely unreachable
    const storageKey = includeInactive ? 'ik_products_all' : 'ik_products';
    let local = localStorage.getItem(storageKey);
    if (!local && includeInactive) local = localStorage.getItem('ik_products');
    if (local) {
      try {
        let parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          this._syncProductReviews(parsed);
          if (!includeInactive) {
            parsed = parsed.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
          }
          return parsed;
        }
      } catch (e) {}
    }

    return [];
  },

  async getCachedProducts(includeInactive = false) {
    const cacheKey = includeInactive ? 'products_all' : 'products_active';
    const mem = this._getMemory(cacheKey, 600000);
    if (mem && Array.isArray(mem) && mem.length > 0) return mem;
    try {
      const idb = await IkDb.get(cacheKey);
      if (idb && Array.isArray(idb) && idb.length > 0) {
        this._setMemory(cacheKey, idb);
        return idb;
      }
    } catch (e) {}
    const storageKey = includeInactive ? 'ik_products_all' : 'ik_products';
    const local = localStorage.getItem(storageKey);
    if (local) {
      try {
        return JSON.parse(local);
      } catch (e) {}
    }
    return [];
  },

  async getCachedProductById(id) {
    if (!id) return null;
    const active = await this.getCachedProducts(false);
    let found = (active || []).find(p => p && p.id === id);
    if (found && (found.image || found.imageUrl) && !String(found.image).includes('placeholder-spice.svg')) {
      return found;
    }
    try {
      const single = await IkDb.get('prod_' + id);
      if (single) return single;
    } catch (e) {}
    return found || null;
  },

  async getProductById(id) {
    if (!id) return null;
    // 1. Check cached first for instant 0ms return
    const cached = await this.getCachedProductById(id);
    if (cached && (cached.image || cached.imageUrl) && !String(cached.image).includes('placeholder-spice.svg')) {
      this._fastFetch(\`\${API_BASE_URL}/products/\${encodeURIComponent(id)}\`, {}, 6000)
        .then(r => r.ok ? r.json() : null)
        .then(prod => {
          if (prod && prod.id) {
            prod.image = this._sanitizeImage(prod.image || prod.imageUrl, (prod.category || '') + ' ' + (prod.name || ''));
            prod.imageUrl = prod.image;
            IkDb.set('prod_' + id, prod);
          }
        }).catch(() => {});
      return cached;
    }

    try {
      const res = await this._fastFetch(\`\${API_BASE_URL}/products/\${encodeURIComponent(id)}\`, {}, 6000);
      if (res.ok) {
        const prod = await res.json();
        if (prod && prod.id) {
          prod.image = this._sanitizeImage(prod.image || prod.imageUrl, (prod.category || '') + ' ' + (prod.name || ''));
          prod.imageUrl = prod.image;
          IkDb.set('prod_' + id, prod);
          return prod;
        }
      }
    } catch (e) {}

    const products = await this.getProducts({ includeInactive: true });
    return (products || []).find(p => p.id === id) || null;
  },

`;

  code = code.slice(0, startIdx) + replacement + code.slice(endIdx);
  if (hasCRLF) code = code.replace(/\n/g, '\r\n');
  fs.writeFileSync(filePath, code, 'utf8');
  console.log('Successfully updated section in', relPath);
}

replaceSection('../js/api.js');
replaceSection('../frontend/js/api.js');
