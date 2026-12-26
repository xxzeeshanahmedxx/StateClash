// Service worker: keeps the app shell cached so Solo battle (which runs fully
// in the browser) can still be opened and played without a network connection.
const VERSION = "v7";
const CACHE = `stateclash-${VERSION}`;

// Everything the app needs to boot and finish a Solo game offline.
const PRECACHE = [
  "/",
  "/index.html",
  "/manifest.json",
  "/favicon.svg",
  "/css/base.css",
  "/css/menu.css",
  "/css/game.css",
  "/js/main.js",
  "/js/api.js",
  "/js/icons.js",
  "/js/prefs.js",
  "/js/sfx.js",
  "/js/solo.js",
  "/js/render/map.js",
  "/js/render/scene3d.js",
  "/js/ui/history.js",
  "/js/ui/lobby.js",
  "/js/ui/menu.js",
  "/js/ui/settings.js",
  "/js/ui/solo-setup.js",
  "/shared/bots.js",
  "/shared/maps.js",
  "/shared/reactions.js",
  "/shared/rules.js",
  "/shared/themes.js",
  "/shared/maps/heartland.js",
  "/shared/maps/wilds.js",
  "/shared/maps/isles.js",
  "/vendor/three.module.min.js",
  "/audio/sfx/click.mp3",
  "/audio/sfx/hover.mp3",
  "/audio/sfx/select.mp3",
  "/audio/sfx/cancel.mp3",
  "/audio/sfx/confirm.mp3",
  "/audio/sfx/deny.mp3",
  "/audio/sfx/move.mp3",
  "/audio/sfx/attack.mp3",
  "/audio/sfx/clash.mp3",
  "/audio/sfx/capture.mp3",
  "/audio/sfx/coin.mp3",
  "/audio/sfx/victory.mp3",
  "/audio/sfx/defeat.mp3",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async (url) => {
      const res = await fetch(new Request(url, { cache: "reload" }));
      if (!res.ok) throw new Error(`Precache failed: ${url} (${res.status})`);
      await cache.put(url, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => {
      if (key.startsWith("stateclash-") && key !== CACHE) return caches.delete(key);
    }));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Room state, auth and history always come from the network; offline they
  // fail normally and the game code already treats that as non-fatal.
  if (url.origin === self.location.origin && url.pathname.startsWith("/api/")) return;

  // Page loads: network first, then fall back to the cached app shell so a
  // reload (or launching the installed app) works offline.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const res = await fetch(request);
        if (res && res.ok) {
          const cache = await caches.open(CACHE);
          cache.put(request, res.clone()).catch(() => {});
        }
        return res;
      } catch {
        const cache = await caches.open(CACHE);
        return (await cache.match(request, { ignoreSearch: true, ignoreVary: true }))
          || (await cache.match("/"))
          || (await cache.match("/index.html"))
          || Response.error();
      }
    })());
    return;
  }

  // Third-party GETs (web fonts): cache first so the offline board keeps its
  // typography, refreshing quietly when the network is available.
  if (url.origin !== self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      const network = fetch(request).then((res) => {
        if (res && (res.ok || res.type === "opaque")) cache.put(request, res.clone()).catch(() => {});
        return res;
      });
      if (cached) {
        network.catch(() => {});
        return cached;
      }
      try { return await network; } catch { return Response.error(); }
    })());
    return;
  }

  // App assets: network first (so deploys are picked up immediately), with a
  // cache fallback plus refresh of the cache whenever the network succeeds.
  event.respondWith((async () => {
    try {
      const res = await fetch(request);
      if (res && res.ok) {
        const cache = await caches.open(CACHE);
        cache.put(request, res.clone()).catch(() => {});
      }
      return res;
    } catch {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      return cached || Response.error();
    }
  })());
});
