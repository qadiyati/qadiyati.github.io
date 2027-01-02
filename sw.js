// قضيتي: يفتح فوراً من النسخة المحفوظة على الجهاز، ويحدّثها بالخلفية، ويشتغل حتى لو النت ضعيف
const CACHE = "qadiyati-v186";
const SHELL = [
  "./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./badge-96.png",
  "./lawyers.html", "./lawyers-manifest.json", "./dir-icon-192.png",
  "./vendor/supabase-js-2.45.4/supabase.js", "./team.js?v=2", "./stat.js?v=1", "./errors.js?v=1",
  // ملفات الميزات تنزل بعد فتح التطبيق (index.html: LAZY)؛ نحفظها مسبقاً حتى تشتغل بدون إنترنت. نفس أرقام النسخ
  "./voice.js?v=6", "./docs.js?v=2", "./assist.js?v=31", "./attach.js?v=1", "./lawoff.js?v=2", "./credit.js?v=3", "./explain.js?v=1",
  "./fonts/IBMPlexSansArabic-Regular.woff2",
  "./fonts/IBMPlexSansArabic-Medium.woff2",
  "./fonts/IBMPlexSansArabic-SemiBold.woff2",
  "./fonts/IBMPlexSansArabic-Bold.woff2",
  "./fonts/LICENSE.txt"
];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// صفحتا التطبيقين وملفاتهما الثابتة: نعرض المحفوظ فوراً ونجيب الجديد بالخلفية (يظهر بالفتحة الجاية، أو فوراً إذا التطبيق بعده يفتح).
// باقي الصفحات: من الشبكة أولاً، والمحفوظ إذا ماكو نت. صفحات القوانين وملفات البحث دون إنترنت ما نخزنها هنا.
const APP_PAGE = p => p === "/" || /^\/(index|lawyers)\.html$/.test(p);
self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.startsWith("/law/") || u.pathname.startsWith("/data/") || u.pathname.startsWith("/pv/") || u.pathname.endsWith(".apk")) return;
  const nav = req.mode === "navigate";
  const fresh = /\.(html|js|json)$/.test(u.pathname) || u.pathname.endsWith("/");
  const net = () => fetch(!fresh ? req : nav ? new Request(req.url, { cache: "no-cache", credentials: "same-origin" }) : new Request(req, { cache: "no-cache" }))
    .then(r => { if (r && r.ok && r.type === "basic") { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return r; });
  const fallback = () => caches.match(req, { ignoreSearch: nav }).then(r => r || (nav ? caches.match(u.pathname.endsWith("lawyers.html") ? "./lawyers.html" : "./index.html") : undefined)).then(r => r || Response.error());
  const swr = APP_PAGE(u.pathname) || (/\.(js|json|woff2|png)$/.test(u.pathname) && u.pathname !== "/sw.js");
  if (swr) {
    e.respondWith(caches.match(req, { ignoreSearch: nav }).then(hit => {
      const p = net().catch(() => null);
      if (hit) { e.waitUntil(p); return hit; }
      return p.then(r => r || fallback());
    }));
    return;
  }
  e.respondWith(net().catch(fallback));
});
// إشعارات الجلسات وردود المحامين من الخادم
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || ((d.url || "").includes("lawyers.html") ? "قضيتي - قانونك ببساطة" : "قضيتي للقانونيين"), { body: d.body || "", icon: (d.url || "").includes("lawyers.html") ? "dir-icon-192.png" : "icon-192.png", badge: "badge-96.png", dir: "rtl", lang: "ar", tag: d.url || "qadiyati", data: { url: d.url || "./index.html#today" } }));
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
