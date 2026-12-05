// Keeps a copy of the field visualizer so it opens without Wi-Fi.
// Online: always fetches the newest files. Offline or slow: uses the saved copy.
const CACHE = 'ftc-field-v1';
const NEEDED = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const OPTIONAL = ['setup.json'];
const full = name => new URL(name, self.registration.scope).href;
const KNOWN = NEEDED.concat(OPTIONAL).map(full);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(NEEDED.map(n => new Request(full(n), { cache: 'reload' })));
    await Promise.all(OPTIONAL.map(n => cache.add(new Request(full(n), { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ftc-field-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  let key = event.request.url.split(/[?#]/)[0];
  if (key === full('index.html')) key = full('./');
  if (!KNOWN.includes(key)) return;

  const saved = caches.match(key);
  const fresh = fetch(key, { cache: 'no-cache' }).then(async response => {
    if (!response.ok) return (await saved) || response;
    const cache = await caches.open(CACHE);
    await cache.put(key, response.clone());
    return response;
  });
  // Wait up to 4 seconds for the network before falling back to the saved copy.
  const slow = new Promise(done => setTimeout(done, 4000)).then(async () => (await saved) || fresh);
  event.respondWith(Promise.race([fresh, slow]).catch(async () => (await saved) || Response.error()));
  event.waitUntil(fresh.catch(() => {}));
});
