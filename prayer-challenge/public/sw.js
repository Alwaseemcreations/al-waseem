// Keeps fonts, styles and icons on the device, and shows a helpful page when
// offline. Pages themselves are never stored, because they hold private records.
const CACHE = 'static-v1';
const SHELL = ['/offline.html', '/logo-small.webp'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* show a plain alarm below */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Prayer alarm', {
    body: m.body || 'This is the time you set.', icon: '/icons/icon-192.png', badge: '/icons/badge-96.png',
    tag: m.tag || 'alarm', renotify: true, requireInteraction: true, vibrate: [400, 200, 400, 200, 800], data: { url: m.url || '/dashboard' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((open) => {
    const page = open.find((c) => new URL(c.url).origin === location.origin);
    return page ? page.focus().then((c) => c.navigate(e.notification.data?.url ?? '/dashboard')) : clients.openWindow(e.notification.data?.url ?? '/dashboard');
  }));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
  } else if (url.pathname.startsWith('/_next/static/') || SHELL.includes(url.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    })));
  }
});
