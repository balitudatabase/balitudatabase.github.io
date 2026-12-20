const CACHE = 'movi-' + encodeURIComponent(new URL(self.registration.scope).pathname) + '-f6b55100bda7b8a584c0a0710d045392d9b0db333134427c7527dfc54faace8a';
const PREFIX = 'movi-' + encodeURIComponent(new URL(self.registration.scope).pathname) + '-';
const FILES = ["assets/index-CjLlhC4Y.js","assets/index-VcieN9pE.css","icons/movi-192.png","icons/movi-512.png","index.html","manifest.webmanifest","mark.svg","pose-guide.svg","vision/pose_landmarker_lite.task","vision/wasm/vision_wasm_internal.js","vision/wasm/vision_wasm_internal.wasm","vision/wasm/vision_wasm_nosimd_internal.js","vision/wasm/vision_wasm_nosimd_internal.wasm"];
const address = file => new URL(file, self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(file => new Request(address(file), {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => { if (event.data?.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope) || url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, {cache:'no-cache'}).catch(() => caches.open(CACHE).then(cache => cache.match(address('index.html')))));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, {ignoreSearch:true}).then(hit => hit || fetch(request))));
});