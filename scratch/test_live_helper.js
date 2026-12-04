const Api = {
  _memoryCache: {},
  _setMemory(key, data) {
    this._memoryCache[key] = { data: data, time: Date.now() };
  },
  _getMemory(key) {
    return this._memoryCache[key] ? this._memoryCache[key].data : null;
  }
};

Api._setMemory('products_active', [
  { id: 'prod-1794332055213', name: 'Chopping Board', image: 'data:image/jpeg;base64,CHOPPING_BOARD_PHOTO_TEST' }
]);

function getLiveProductList() {
  if (typeof Api !== 'undefined') {
    if (typeof Api._getMemory === 'function') {
      const mem = Api._getMemory('products_active') || Api._getMemory('products') || Api._getMemory('products_all');
      if (Array.isArray(mem) && mem.length) return mem;
    }
    const rawCache = Api._memoryCache?.['products_active'] || Api._memoryCache?.['products'] || Api._memoryCache?.['products_all'];
    if (rawCache && Array.isArray(rawCache.data) && rawCache.data.length) return rawCache.data;
    if (Array.isArray(rawCache) && rawCache.length) return rawCache;
  }
  return [];
}

const list = getLiveProductList();
console.log('List length:', list.length);
console.log('First product image:', list[0].name, list[0].image);
