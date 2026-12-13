/* Miles4Hire app (PWA) service worker.
 * - Pages: from the internet first (so admin changes show at once); the last saved copy if the
 *   connection is slow or gone; the "You're offline" page if nothing is saved.
 * - Styles, scripts, pictures and fonts: shown from the phone's cache straight away, refreshed in the background.
 * - Car, offer and settings data (/api/cars, /api/offers, /api/settings): always from the internet when online.
 * - Never touched: the admin (/admin, /api/admin), anything that isn't a GET, and other websites (WhatsApp, Zoho).
 */
const VERSION = "m4h-2026-12-13b";
const CORE = "core-" + VERSION;
const PAGES = "pages-" + VERSION;
const FILES = "files-" + VERSION;
const OFFLINE = "/offline";
const PRECACHE = [OFFLINE, "/assets/img/logo.png", "/assets/img/app/icon-192.png", "/manifest.json"];
const PUBLIC_API = /^\/api\/(cars|offers|settings)(\/|$)/;
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CORE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = [CORE, PAGES, FILES];
    for (const key of await caches.keys()) if (!keep.includes(key)) await caches.delete(key);
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (FONT_HOSTS.includes(url.hostname)) event.respondWith(staleWhileRevalidate(req, event));
    return; // WhatsApp, Zoho and everything else: straight to the internet
  }
  const p = url.pathname;
  if (p === "/admin" || p.startsWith("/admin/") || p.startsWith("/api/admin") || p === "/sw.js") return;

  if (req.mode === "navigate") {
    // The List your car page always comes fresh from the internet; it is never saved on the phone.
    if (p === "/list-your-car") {
      event.respondWith(Promise.resolve(event.preloadResponse).then((r) => r || fetch(req)).catch(() => offlinePage()));
      return;
    }
    event.respondWith(page(event));
    return;
  }
  if (PUBLIC_API.test(p)) { event.respondWith(networkFirst(new Request(req, { cache: "no-cache" }), FILES)); return; }
  if (p.startsWith("/api/")) return;
  if (p.startsWith("/assets/") || p.startsWith("/img/") || p === "/manifest.json") {
    event.respondWith(staleWhileRevalidate(req, event));
  }
});

async function page(event) {
  const req = event.request;
  const cache = await caches.open(PAGES);
  const fresh = (async () => {
    const res = (await event.preloadResponse) || (await fetch(req));
    if (res.ok && res.type === "basic" && !res.redirected) await cache.put(req, res.clone());
    return res;
  })();
  event.waitUntil(fresh.catch(() => {}));
  // Wait up to 3 seconds for the internet; after that use the saved copy if there is one.
  const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
  try {
    const res = await Promise.race([fresh, timeout.then(() => cache.match(req, { ignoreSearch: true }))]);
    if (res) return res;
    return await fresh;
  } catch (e) {
    return (await cache.match(req, { ignoreSearch: true })) || offlinePage();
  }
}

async function offlinePage() {
  return (await caches.match(OFFLINE)) || new Response("<h1>You're offline</h1>", { headers: { "content-type": "text/html; charset=utf-8" } });
}

async function networkFirst(req, name) {
  const cache = await caches.open(name);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch (e) {
    const saved = await cache.match(req);
    if (saved) return saved;
    throw e;
  }
}

async function staleWhileRevalidate(req, event) {
  const cache = await caches.open(FILES);
  const saved = await cache.match(req);
  const fresh = fetch(req).then(async (res) => {
    if (res.ok || res.type === "opaque") { await cache.put(req, res.clone()); trim(cache, 150); }
    return res;
  });
  if (saved) { event.waitUntil(fresh.catch(() => {})); return saved; }
  return fresh;
}

async function trim(cache, max) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}
