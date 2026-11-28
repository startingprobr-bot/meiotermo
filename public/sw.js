// Service worker: abre rápido (cópia do app) e recebe avisos do celular do parceiro(a)
// Os arquivos do app vêm com ?v=<deploy>: sempre busca na internet primeiro e só usa a cópia se estiver sem sinal
const C = 'tindin-v6', SHELL = ['/', '/icons/icon.svg', '/manifest.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request).then(m => m || caches.match('/'))));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { d = { body: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Tindin', { body: d.body || '', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', vibrate: [80, 60, 80], data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', location.origin).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const w = l.find(c => new URL(c.url).origin === location.origin);
    return w ? w.focus().then(() => w.navigate(url)) : clients.openWindow(url);
  }));
});
