const Api = {
  _memoryCache: {},
  _setMemory(key, data) {
    this._memoryCache[key] = { data: data, time: Date.now() };
  },
  _getMemory(key) {
    return this._memoryCache[key] ? this._memoryCache[key].data : null;
  }
};

Api._setMemory('products_active', [{ id: 'prod-123', name: 'Chopping Board', image: 'data:image/jpeg;base64,CHOPPING_BOARD_PHOTO' }]);

console.log('Direct Array.isArray(Api._memoryCache["products_active"]):', Array.isArray(Api._memoryCache['products_active']));
console.log('With .data:', Array.isArray(Api._memoryCache['products_active']?.data));
console.log('With _getMemory:', Array.isArray(Api._getMemory('products_active')));
