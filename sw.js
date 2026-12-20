// قضيتي: يخلي التطبيق يفتح بسرعة ويشتغل حتى لو النت ضعيف
const CACHE = "qadiyati-v125";
const SHELL = [
  "./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png",
  "./fonts/IBMPlexSansArabic-Regular.woff2",
  "./fonts/IBMPlexSansArabic-Medium.woff2",
  "./fonts/IBMPlexSansArabic-SemiBold.woff2",
  "./fonts/IBMPlexSansArabic-Bold.woff2",
  "./fonts/LICENSE.txt"
];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html"))));
});
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(self.clients.matchAll({type: "window"}).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow("./index.html#today"))); });
