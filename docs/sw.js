const CACHE_NAME = 'mgo-tracker-4.5.10 (Web)-e97460bd';
const CACHE_PREFIX = 'mgo-tracker-';
const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './favicon.ico',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
];
const CDN_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const INDEX_URL = new URL('./index.html', self.registration.scope).href;
const NETWORK_TIMEOUT = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => Promise.allSettled(CORE_ASSETS.map((a) => cache.add(a))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

const store = (key, response) => caches.open(CACHE_NAME).then((cache) => cache.put(key, response));

const networkFirst = (event) => {
  const req = event.request;
  const key = req.mode === 'navigate' ? INDEX_URL : req;
  const net = fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') event.waitUntil(store(key, res.clone()));
    return res;
  });
  const timeout = new Promise((_, reject) => setTimeout(reject, NETWORK_TIMEOUT));
  net.catch(() => {});
  timeout.catch(() => {});
  return Promise.race([net, timeout]).catch(async () => (await caches.match(key, { ignoreSearch: true })) || net);
};

const staleWhileRevalidate = (event) => {
  const req = event.request;
  const net = fetch(req)
    .then((res) => {
      if (res.ok || res.type === 'opaque') event.waitUntil(store(req, res.clone()));
      return res;
    })
    .catch(() => null);
  return caches.match(req).then((hit) => {
    if (hit) {
      event.waitUntil(net);
      return hit;
    }
    return net.then((res) => res || Response.error());
  });
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) event.respondWith(networkFirst(event));
  else if (CDN_HOSTS.includes(url.hostname)) event.respondWith(staleWhileRevalidate(event));
});
