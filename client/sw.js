// Guarda la interfaz y las fotos ya vistas. Los datos (/api) siempre vienen de la red: no se promete uso sin conexión completo.
const APP = 'turitmo-app-v1', FOTOS = 'turitmo-fotos-v1';
const BASE = ['/', '/css/app.css', '/manifest.json', '/img/mascota-cabeza.webp', '/img/mascota-sentada.webp',
  ...['app', 'nucleo', 'ui', 'en', 'calendario', 'cercania'].map((f) => `/js/${f}.js`),
  ...['entrada', 'explorar', 'ficha', 'reserva', 'mapa', 'perfil', 'registro', 'negocio', 'vitrina', 'formalizacion', 'proteccion', 'admin'].map((f) => `/js/paginas/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![APP, FOTOS].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api') || u.pathname.startsWith('/u/')) return;
  const foto = u.pathname.startsWith('/img/');
  e.respondWith((async () => {
    const c = await caches.open(foto ? FOTOS : APP);
    const guardada = await c.match(e.request);
    if (foto && guardada) return guardada;
    // La interfaz va primero a la red para que una versión nueva se vea de inmediato.
    try { const r = await fetch(e.request); if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; } catch (err) { if (guardada) return guardada; if (e.request.mode === 'navigate') return c.match('/'); throw err; }
  })());
});
