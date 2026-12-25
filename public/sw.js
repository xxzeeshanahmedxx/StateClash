self.addEventListener("install", (e) => {
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", (e) => {
  // Network-first, fall back to cache; minimal offline support.
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});
