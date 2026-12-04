/**
 * KidsandCloud — CORE ROUTING & SECURITY SHIELD
 * 1. Automatically resolves clean URLs (/admin, /cart, /catalog, etc.) to their respective .html files.
 * 2. Silences console debug logging on production only.
 */

(function () {
  'use strict';

  // 1. CLIENT-SIDE CLEAN URL RESOLVER
  try {
    if (typeof window !== 'undefined' && window.location) {
      var pathname = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
      var cleanRouteMap = {
        '/admin': '/admin.html',
        '/cart': '/cart.html',
        '/catalog': '/catalog.html',
        '/checkout': '/checkout.html',
        '/login': '/login.html',
        '/track-order': '/track-order.html',
        '/dashboard': '/dashboard.html',
        '/shippingpolicy': '/shippingpolicy.html',
        '/returnpolicy': '/returnpolicy.html',
        '/retrunpolicy': '/returnpolicy.html',
        '/product': '/product.html'
      };

      if (cleanRouteMap[pathname]) {
        var targetUrl = cleanRouteMap[pathname] + (window.location.search || '') + (window.location.hash || '');
        window.location.replace(targetUrl);
      }
    }
  } catch (err) {}

  // 2. SILENCE CONSOLE ONLY ON PRODUCTION
  var isLocal = typeof window !== 'undefined' && window.location && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.startsWith('192.168.') ||
    window.location.hostname.startsWith('10.') ||
    window.location.protocol === 'file:'
  );

  if (!isLocal) {
    var noop = function () {};
    var methods = ['log', 'debug', 'info', 'warn', 'table', 'dir', 'trace'];
    methods.forEach(function (method) {
      try {
        if (window.console && window.console[method]) {
          window.console[method] = noop;
        }
      } catch (e) {}
    });
  }
})();