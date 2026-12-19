// قضيتي: يخلي التطبيق يفتح بسرعة ويشتغل حتى لو النت ضعيف
const CACHE = "qadiyati-v122";
const SHELL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./lawyers.html", "./lawyers-manifest.json", "./dir-icon-192.png", "./voice.js?v=6","./docs.js?v=2", "./assist.js?v=11", "./lawoff.js?v=2", "/vendor/supabase-js-2.45.4/supabase.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(x => new Request(x, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  // مكتبات خارجية ثابتة (Supabase والخطوط): من الكاش أولاً حتى التطبيق يفتح بدون إنترنت
  if (e.request.method === "GET" && /^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/law/") || u.pathname.startsWith("/data/") || u.pathname.endsWith(".apk")) return; // بيانات Supabase تمر مباشرة
  // صفحات التطبيق: تُسأل من الشبكة دائماً بدون نسخة المتصفح القديمة، حتى يوصل كل تحديث فوراً
  const page = e.request.mode === "navigate" || u.pathname === "/" || u.pathname.endsWith(".html");
  e.respondWith((page ? fetch(u.href, { cache: "no-cache", credentials: "same-origin" }) : fetch(e.request)).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match(u.pathname.endsWith("/lawyers.html") ? "./lawyers.html" : "./index.html"))));
});
// إشعارات الجلسات من الخادم
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || ((d.url || "").includes("lawyers.html") ? "قضيتي - قانونك ببساطة" : "قضيتي للقانونيين"), { body: d.body || "", icon: (d.url || "").includes("lawyers.html") ? "dir-icon-192.png" : "icon-192.png", badge: "icon-192.png", dir: "rtl", lang: "ar", tag: d.url || "qadiyati", data: { url: d.url || "./index.html#today" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./index.html#today";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    const dir = url.includes("lawyers.html"); // إشعار للموكل يفتح تطبيق الناس، والباقي تطبيق المحامي
    const c = cs.find(x => x.url.includes(location.origin) && x.url.includes("/lawyers.html") === dir);
    if (c) { c.focus(); return c.navigate ? c.navigate(url) : null; }
    return self.clients.openWindow(url);
  }));
});
