// Offline support: after the first visit the whole game (code, art, sound, the pose model if it is bundled)
// works with no internet. Cache-first for assets, network-first for the page and scripts so updates arrive.
const V = 'bd2-v1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(['./', 'index.html', 'css/app.css', 'js/main.js', 'manifest.webmanifest']).catch(() => {}))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !u.href.includes('mediapipe-models'))) return;
  const fresh = /\.(html|js|mjs|css|json|webmanifest)$/.test(u.pathname) || u.pathname.endsWith('/');
  e.respondWith((async () => {
    const cache = await caches.open(V), hit = await cache.match(e.request, { ignoreSearch: fresh });
    const net = fetch(e.request).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(e.request, r.clone()); return r; });
    if (fresh) { try { return await net; } catch (err) { if (hit) return hit; throw err; } }
    return hit || net;
  })());
});
