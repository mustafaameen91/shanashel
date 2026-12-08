/* Shnasheel service worker: app-shell cache + web push.
 *
 * Rules:
 *  - NEVER touches /api, /files (private documents) or any page HTML / RSC payload:
 *    pages carry per-user data, so they always come from the network.
 *  - Hashed build assets (/_next/static/*): cache first (names change per build).
 *  - Icons, brand images, manifest: stale-while-revalidate.
 *  - Offline navigation: a small Arabic "no connection" page.
 *  - Registered as /sw.js?dev=1 in development: push only, no caching, so HMR is untouched.
 */
const VERSION = "shnasheel-v1";
const DEV = new URL(self.location.href).searchParams.has("dev");
const SHELL = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/brand/logo-horizontal-color.png"];
const OFFLINE =
  '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>شناشيل</title>' +
  '<body style="font-family:system-ui,sans-serif;background:#F4F6F5;color:#11201E;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center">' +
  '<div><img src="/icons/icon-192.png" width="96" height="96" alt=""><h1 style="font-size:20px">لا يوجد اتصال بالإنترنت</h1>' +
  '<p style="color:#5D6E6B">تحقق من الاتصال ثم أعد المحاولة.</p><button onclick="location.reload()" style="background:#0E6A63;color:#fff;border:0;border-radius:8px;padding:10px 18px;font-size:15px">إعادة المحاولة</button></div></body></html>';

self.addEventListener("install", (event) => {
  if (DEV) { self.skipWaiting(); return; }
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (DEV) return;
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api") || url.pathname.startsWith("/files")) return;

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => new Response(OFFLINE, { headers: { "content-type": "text/html; charset=utf-8" } })));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
    return;
  }

  if (/^\/(icons|brand)\//.test(url.pathname) || url.pathname === "/manifest.webmanifest") {
    event.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      }),
    );
  }
  // Everything else (pages' RSC payloads, media, fonts via _next) goes to the network untouched.
});

// ---------------------------------------------------------------- web push
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: event.data && event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(data.title || "شناشيل", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      dir: "rtl",
      lang: "ar",
      data: { link: data.link || "/app" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const raw = (event.notification.data && event.notification.data.link) || "/app";
  const target = new URL(raw.startsWith("/") && !raw.startsWith("//") ? raw : "/app", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && "focus" in w) {
          w.focus();
          return "navigate" in w ? w.navigate(target) : undefined;
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
