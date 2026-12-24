// Guarda la app en el celular para que abra sin señal
const V = 'mp-app-v10';
const FILES = ['./', 'index.html', 'app.js?v=10', 'config.js?v=10', 'manifest.webmanifest', 'logo.png', 'strip.png', 'fondo.jpg', 'icono-192.png', 'icono-512.png', 'apple-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Primero la red (para recibir mejoras), y si no hay señal, lo guardado
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => { const c = r.clone(); caches.open(V).then(k => k.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('index.html'))));
});
