// Hors connexion : l'app et les tuiles de carte déjà vues restent disponibles
const V = 'cv-2', T = 'cv-tuiles', S = 'cv-voix';
const FILES = ['index.html', 'ride.html', 'style.css', 'icon.svg', 'icon-180.png', 'manifest.webmanifest', 'vendor/jsqr.js', 'js/core.js', 'js/phrases.js', 'js/net.js', 'js/profile.js', 'js/planner.js', 'js/ride.js', 'js/speaker.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/qrcode.js', 'vendor/fonts.css', 'vendor/Barlow-400.woff2', 'vendor/Barlow-600.woff2', 'vendor/BarlowCondensed-500.woff2', 'vendor/BarlowCondensed-700.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('cv-') && x !== V && x !== T && x !== S).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.host === 'data.geopf.fr' && u.pathname === '/wmts') e.respondWith(caches.open(T).then(async c => (await c.match(e.request)) || fetch(e.request, { mode: 'cors', credentials: 'omit' }).then(async r => { if (r.ok) { c.put(e.request, r.clone()); const k = await c.keys(); if (k.length > 1500) c.delete(k[0]); } return r; })));
  // Chaque phrase studio n'est payée qu'une fois, ensuite elle vient du téléphone
  else if (u.origin === location.origin && u.pathname === '/api/voix') { if (u.searchParams.has('t')) e.respondWith(caches.open(S).then(async c => (await c.match(u.href)) || fetch(e.request).then(async r => { if (r.ok) c.put(u.href, r.clone()); return r; }))); }
  else if (u.origin === location.origin) e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
