/**
 * KidsandCloud Admin — Mobile App Service Worker
 * Powers standalone mobile application with offline resilience
 * NEVER caches dynamic /api/ calls (guarantees real-time live data for orders & stats)
 */

const CACHE_NAME = 'kidsandcloud-admin-app-v8';

const STATIC_ASSETS = [
  '/admin.html',
  '/css/style.css?v=30',
  '/css/admin.css?v=23',
  '/assets/images/favicon-192x192.png',
  '/assets/images/favicon-512x512.png',
  '/assets/images/kidsandcloud-logo.png',
  '/js/security.js',
  '/js/api.js',
  '/js/admin.js'
];

// Install: Cache core app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[Admin SW] Cache pre-fetch notice:', err);
      });
    })
  );
  self.skipWaiting();
});

// Activate: Clean up old caches & take immediate control
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Network-first for admin.html, pass-through for /api/
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. ALWAYS bypass cache for live APIs & dynamic backend calls
  if (url.pathname.startsWith('/api/') || event.request.method !== 'GET') {
    return; // Normal network request
  }

  // 2. Network-first strategy for admin pages and static assets
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // Fallback to cache if offline
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (event.request.mode === 'navigate') {
            return caches.match('/admin.html');
          }
        });
      })
  );
});

// ==============================================================================
// ORDER NOTIFICATION HANDLERS (Mobile APK / Standalone PWA)
// Shows Order ID & Amount only upon order receipt
// ==============================================================================
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const orderId = event.notification.data ? event.notification.data.orderId : null;
  const targetUrl = orderId ? `/admin.html?openOrderId=${orderId}` : '/admin.html';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes('/admin.html') && 'focus' in client) {
          if (orderId) {
            client.postMessage({ type: 'OPEN_ORDER_MODAL', orderId: orderId });
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { text: event.data.text() };
    }
  }

  const orderId = data.orderId || data.id || 'N/A';
  const amount = data.totalAmount || data.amount || 0;
  const title = data.title || '🎉 New Order Received!';
  const body = data.body || `Order ID: #${orderId} | Amount: ₹${amount}`;

  const options = {
    body: body,
    icon: '/assets/images/favicon-192x192.png',
    badge: '/assets/images/favicon-192x192.png',
    tag: `ik-order-${orderId}`,
    renotify: true,
    vibrate: [250, 100, 250],
    data: {
      orderId: orderId,
      url: `/admin.html?openOrderId=${orderId}`
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});
