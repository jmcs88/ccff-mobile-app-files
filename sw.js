const CACHE_VERSION = "ccff-site-v4";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const IMAGE_CACHE = `${CACHE_VERSION}-images`;
const FEED_CACHE = `${CACHE_VERSION}-feeds`;
const IMAGE_CACHE_LIMIT = 80;
const APP_FILES = [
  "./",
  "./index.html",
  "./bulletin.html",
  "./giving.html",
  "./pages.css",
  "./site.js",
  "./bulletin.js",
  "./pdf.pdf",
  "./logo.png",
  "./assets/giving-church.svg",
  "./assets/giving-phone.svg",
  "./assets/giving-radio.svg",
  "./assets/giving-trail.svg"
];
const FEED_HOSTS = new Set([
  "videoparser.joshua-t-molter.workers.dev",
  "rough-truth-4859.joshua-t-molter.workers.dev"
]);
const HLS_SCRIPT_PATH = "/npm/hls.js@1.5.17/dist/hls.min.js";
const PDFJS_PATHS = new Set([
  "/npm/pdfjs-dist@4.10.38/build/pdf.mjs",
  "/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs"
]);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(APP_FILES.map((file) => new URL(file, self.registration.scope).href));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith("ccff-site-") && ![SHELL_CACHE, IMAGE_CACHE, FEED_CACHE].includes(name))
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

function updateCachedResponse(request, cacheName, cacheOpaque = false) {
  return caches.open(cacheName).then((cache) => fetch(request).then((response) => {
    if (response.ok || (cacheOpaque && response.type === "opaque")) {
      return cache.put(request, response.clone()).then(() => response).catch((error) => {
        console.warn("Could not cache response:", error);
        return response;
      });
    }
    return response;
  }));
}

async function trimImageCache(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - IMAGE_CACHE_LIMIT)).map((key) => cache.delete(key)));
}

function staleWhileRevalidate(event, cacheName, cacheOpaque = false, trimImages = false) {
  const update = updateCachedResponse(event.request, cacheName, cacheOpaque).then(async (response) => {
    if (trimImages) {
      const cache = await caches.open(cacheName);
      await trimImageCache(cache);
    }
    return response;
  });
  event.waitUntil(update.then(() => undefined).catch(() => undefined));

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(event.request);
    return cached || update;
  })());
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const scopeUrl = new URL(self.registration.scope);
  if (request.mode === "navigate" && url.origin === scopeUrl.origin && url.pathname.startsWith(scopeUrl.pathname)) {
    staleWhileRevalidate(event, SHELL_CACHE);
    return;
  }

  if (request.destination === "image") {
    staleWhileRevalidate(event, IMAGE_CACHE, true, true);
    return;
  }

  if (url.hostname === "cdn.jsdelivr.net" && url.pathname === HLS_SCRIPT_PATH) {
    staleWhileRevalidate(event, SHELL_CACHE, true);
    return;
  }

  if (url.hostname === "cdn.jsdelivr.net" && PDFJS_PATHS.has(url.pathname)) {
    staleWhileRevalidate(event, SHELL_CACHE);
    return;
  }

  if (FEED_HOSTS.has(url.hostname)) {
    staleWhileRevalidate(event, FEED_CACHE);
    return;
  }

  if (url.origin === scopeUrl.origin) {
    const shellUrl = APP_FILES.map((file) => new URL(file, scopeUrl).href);
    if (shellUrl.includes(url.href)) staleWhileRevalidate(event, SHELL_CACHE);
  }
});
