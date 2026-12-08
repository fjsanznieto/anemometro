// Guarda la web para que abra rápido y sin conexión. Los datos (servidor y Open-Meteo) siempre van a la red.
const CACHE = 'viento-v61';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'i18n.js', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Las peticiones al servidor de datos (/api/) no se tocan: van tal cual, con sus cabeceras (p. ej. la clave de estadísticas).
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  // Red primero (preguntando siempre al servidor si hay versión nueva); si no hay conexión, la copia guardada.
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' }).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
