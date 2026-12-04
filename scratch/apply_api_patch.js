const fs = require('fs');
const path = require('path');

function updateFile(relPath) {
  const filePath = path.resolve(__dirname, relPath);
  if (!fs.existsSync(filePath)) {
    console.error('File not found:', filePath);
    return;
  }
  let code = fs.readFileSync(filePath, 'utf8');

  // 1. Add IkDb before const Api = {
  const ikDbDef = `// Browser-native IndexedDB asynchronous persistent cache for high-res product payloads (50MB - 1GB+ quota)
const IkDb = {
  _dbPromise: null,
  _init() {
    if (this._dbPromise) return this._dbPromise;
    if (typeof window === 'undefined' || !window.indexedDB) {
      this._dbPromise = Promise.resolve(null);
      return this._dbPromise;
    }
    this._dbPromise = new Promise((resolve) => {
      try {
        const req = window.indexedDB.open('ik_store_v1', 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('cache')) {
            db.createObjectStore('cache');
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return this._dbPromise;
  },
  async get(key) {
    try {
      const db = await this._init();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('cache', 'readonly');
          const store = tx.objectStore('cache');
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
    } catch (e) {
      return null;
    }
  },
  async set(key, val) {
    try {
      const db = await this._init();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('cache', 'readwrite');
          const store = tx.objectStore('cache');
          const req = store.put(val, key);
          req.onsuccess = () => resolve(true);
          req.onerror = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    } catch (e) {
      return false;
    }
  },
  async remove(key) {
    try {
      const db = await this._init();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('cache', 'readwrite');
          const store = tx.objectStore('cache');
          const req = store.delete(key);
          req.onsuccess = () => resolve(true);
          req.onerror = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    } catch (e) {
      return false;
    }
  }
};
if (typeof window !== 'undefined') {
  window.IkDb = IkDb;
}

// High-Performance API Service`;

  if (!code.includes('const IkDb = {')) {
    code = code.replace('// High-Performance API Service', ikDbDef);
  }

  // 2. Remove broken 404 gallery paths in migrateProductIds
  const oldGalleryFallback = `      // Only set fallback category image if BOTH image and imageUrl are missing
      if (!p.image && !p.imageUrl) {
        const n = (p.name || '').toLowerCase();
        const c = (p.category || p.categoryName || '').toLowerCase();
        if (n.includes('chettinad') || n.includes('chicken') || n.includes('mutton')) p.image = 'assets/images/gallery/chettinad_pepper_chicken.jpg';
        else if (n.includes('rasam')) p.image = 'assets/images/gallery/authentic_rasam_pot.jpg';
        else if (n.includes('idli') || n.includes('gunpowder')) p.image = 'assets/images/gallery/idli_milagai_podi.jpg';
        else if (n.includes('paruppu') || c.includes('podi')) p.image = 'assets/images/gallery/paruppu_podi_ghee_rice.jpg';
        else p.image = 'assets/images/placeholder-spice.svg';
        p.imageUrl = p.image;
        changed = true;
      }`;

  const newGalleryFallback = `      // Only set fallback category image if BOTH image and imageUrl are missing
      if (!p.image && !p.imageUrl) {
        p.image = 'assets/images/placeholder-spice.svg';
        p.imageUrl = p.image;
        changed = true;
      }`;

  if (code.includes(oldGalleryFallback)) {
    code = code.replace(oldGalleryFallback, newGalleryFallback);
  }

  // 3. Update _backgroundRevalidate
  const oldBgReval = `  _backgroundRevalidate(key) {
    if (this._inFlight[key]) return;
    if (key === 'products') {
      this._inFlight['products'] = (async () => {
        try {
          const res = await this._fastFetch(\`\${API_BASE_URL}/products\`, {}, 25000);
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
              data.forEach(p => {
                p.image = p.image || p.imageUrl;
                p.imageUrl = p.image;
              });
              this._syncProductReviews(data);
              this._setSession('products', data);
              this._safeSetLocal('ik_products', data);
              window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: data }));
            }
          }
        } catch (e) {
        } finally {
          setTimeout(() => { delete this._inFlight['products']; }, 100);
        }
      })();
    }
  },`;

  const newBgReval = `  _backgroundRevalidate(key = 'products_active', includeInactive = false) {
    if (this._inFlight[key]) return;
    this._inFlight[key] = (async () => {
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
            this._setMemory(key, data);
            await IkDb.set(key, data);
            if (!includeInactive) {
              data = data.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
            }
            this._safeSetLocal(includeInactive ? 'ik_products_all' : 'ik_products', data);
            window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: data }));
          }
        }
      } catch (e) {
      } finally {
        setTimeout(() => { delete this._inFlight[key]; }, 500);
      }
    })();
  },`;

  if (code.includes(oldBgReval)) {
    code = code.replace(oldBgReval, newBgReval);
  }

  // 4. Update _safeSetLocal
  const oldSafeSetLocal = `  _safeSetLocal(key, value) {
    try {
      let toSerialize = value;
      if (Array.isArray(value) && (key === 'ik_products' || key === 'ik_products_all')) {
        toSerialize = value.map(item => {
          if (item && item.imageUrl && item.image === item.imageUrl) {
            const copy = { ...item };
            delete copy.imageUrl;
            return copy;
          }
          return item;
        });
      }
      const str = typeof toSerialize === 'string' ? toSerialize : JSON.stringify(toSerialize);
      localStorage.setItem(key, str);
    } catch (e) {
      console.warn(\`[LocalStorage] Quota error saving \${key}:\`, e.message);
      try {
        if (Array.isArray(value)) {
          // Store a lightweight version with oversized raw URIs trimmed to ensure local cache stays well within quota
          const light = value.map(item => {
            const copy = { ...item };
            delete copy.imageUrl;
            if (copy.image && copy.image.startsWith('data:') && copy.image.length > 150000) {
              delete copy.image;
            }
            return copy;
          });
          localStorage.setItem(key, JSON.stringify(light));
        }
      } catch (inner) {}
    }
  },`;

  const newSafeSetLocal = `  _safeSetLocal(key, value) {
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
  },`;

  if (code.includes(oldSafeSetLocal)) {
    code = code.replace(oldSafeSetLocal, newSafeSetLocal);
  }

  // 5. Update getProducts
  const oldGetProducts = `  // Live Synced Products - Always Server-Authoritative across all browsers
  async getProducts(options = {}) {
    const forceRefresh = options && options.forceRefresh;
    const includeInactive = options && options.includeInactive !== undefined
      ? options.includeInactive
      : (typeof window !== 'undefined' && (window.location.pathname.includes('admin') || window.location.href.includes('admin.html')));

    const cacheKey = includeInactive ? 'products_all' : 'products_active';
    if (!forceRefresh) {
      const mem = this._getMemory(cacheKey, 60000);
      if (mem && Array.isArray(mem)) {
        return mem;
      }
    }

    // Direct deduplicated fetch to backend
    const inFlightKey = cacheKey;
    let inFlight = this._inFlight[inFlightKey];
    if (!inFlight || forceRefresh) {
      inFlight = (async () => {
        try {
          const fetchUrl = includeInactive ? \`\${API_BASE_URL}/products?includeInactive=true\` : \`\${API_BASE_URL}/products\`;
          const res = await this._fastFetch(fetchUrl, {}, 15000);
          if (res.ok) {
            let data = await res.json();
            if (Array.isArray(data)) {
              data.forEach(p => {
                p.image = this._sanitizeImage(p.image || p.imageUrl, (p.category || '') + ' ' + (p.name || ''));
                p.imageUrl = p.image;
              });
              this._syncProductReviews(data);
              this._setMemory(cacheKey, data);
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
          console.warn('[Api.getProducts] Network fetch error:', e);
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
  },`;

  const newGetProducts = `  // Live Synced Products - Always Server-Authoritative across all browsers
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
  },`;

  if (code.includes(oldGetProducts)) {
    code = code.replace(oldGetProducts, newGetProducts);
  }

  // 6. Update getProductById
  const oldGetProductById = `  async getProductById(id) {
    if (!id) return null;
    try {
      const res = await this._fastFetch(\`\${API_BASE_URL}/products/\${encodeURIComponent(id)}\`, {}, 4000);
      if (res.ok) {
        const prod = await res.json();
        if (prod && prod.id) {
          prod.image = this._sanitizeImage(prod.image || prod.imageUrl, (prod.category || '') + ' ' + (prod.name || ''));
          prod.imageUrl = prod.image;
          return prod;
        }
      }
    } catch (e) {}

    const products = await this.getProducts({ includeInactive: true });
    return products.find(p => p.id === id);
  },`;

  const newGetProductById = `  async getProductById(id) {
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
  },`;

  if (code.includes(oldGetProductById)) {
    code = code.replace(oldGetProductById, newGetProductById);
  }

  // 7. Update saveProduct and deleteProduct to sync with IkDb
  if (code.includes("await this._fastFetch(`${API_BASE_URL}/products`, {")) {
    code = code.replace(
      "this._safeSetLocal('ik_products', products);",
      "this._safeSetLocal('ik_products', products);\n    if (typeof IkDb !== 'undefined') { IkDb.set('prod_' + toSave.id, toSave); IkDb.set('products_active', products.filter(p => !p.status || p.status.toLowerCase() !== 'inactive')); }"
    );
  }

  // 8. Replace raw localStorage.setItem('ik_products', JSON.stringify(products))
  code = code.replace(/localStorage\.setItem\('ik_products', JSON\.stringify\(products\)\);/g, "this._safeSetLocal('ik_products', products);");

  fs.writeFileSync(filePath, code, 'utf8');
  console.log('Successfully updated:', relPath);
}

updateFile('../js/api.js');
updateFile('../frontend/js/api.js');
