// قضيتي: تنبيه أعطال التطبيق إلى Sentry (خادم الاتحاد الأوروبي)، بلا مكتبة خارجية.
// يرسل نوع الخطأ ومكانه في الكود ونوع المتصفح فقط. لا اسم ولا بريد ولا بيانات قضايا ولا تسجيل شاشة.
(function () {
  if (location.protocol === "http:" || location.protocol === "file:") return;
  // عنوان الإرسال (DSN) قيمة عامة ينشرها Sentry بملف المشروع؛ نقرأه كنص فقط عند أول عطل ولا ننفّذ أي كود خارجي
  var CONFIG = "https://js-de.sentry-cdn.com/a2931312dc9e0c8ca5d4812f8ea7f619.min.js", cached = null;
  function endpoint() {
    return cached || (cached = fetch(CONFIG).then(function (r) { return r.text(); }).then(function (t) {
      var d = /https:\/\/([a-f0-9]{32})@(o\d+\.ingest\.de\.sentry\.io)\/(\d+)/.exec(t.replace(/\\\//g, "/"));
      if (!d) throw new Error("no dsn");
      return "https://" + d[2] + "/api/" + d[3] + "/envelope/?sentry_version=7&sentry_key=" + d[1];
    }).catch(function (e) { cached = null; throw e; }));
  }
  var seen = {}, sent = 0;

  // نمسح كل ما قد يكون بيانات: البريد، النص العربي، ما بين علامتي التنصيص أو الأقواس بعد =، الأرقام، المفاتيح، ومعاملات الروابط
  function clean(s) {
    return String(s == null ? "" : s).slice(0, 1000)
      .replace(/((?:https?|capacitor|blob):\/\/[^\s?#'")]+)[?#][^\s'")]*/g, "$1")
      .replace(/"[^"]*"/g, "\"…\"")
      .replace(/'[^']*\s[^']*'/g, "'…'")
      .replace(/=\s*\([^)]*\)/g, "=(…)")
      .replace(/[^\s@'"()]+@[^\s@'"()]+/g, "…")
      .replace(/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+(?:[\s\u200c-\u200f]+[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+)*/g, "…")
      .replace(/[A-Za-z0-9_\-.]{32,}/g, "…")
      .replace(/\d{3,}/g, "…")
      .slice(0, 300);
  }
  function frames(stack) {
    var out = [];
    String(stack || "").split("\n").forEach(function (l) {
      var m = /^\s*(?:at (?:(.*?) \()?|(.*?)@)((?:https?|capacitor):\/\/.*?):(\d+):(\d+)\)?\s*$/.exec(l);
      if (!m || m[3].indexOf(location.protocol + "//" + location.host) !== 0) return; // ملفاتنا فقط
      out.push({ function: clean(m[1] || m[2] || "?"), filename: m[3].split(/[?#]/)[0], lineno: +m[4], colno: +m[5], in_app: true });
    });
    return out.slice(0, 30).reverse();
  }
  function allow() { // حد أعلى: 5 تقارير لكل جهاز باليوم
    try {
      var day = new Date().toISOString().slice(0, 10), v = (localStorage.getItem("q_err") || "").split("|");
      var n = v[0] === day ? +v[1] || 0 : 0;
      if (n >= 5) return false;
      localStorage.setItem("q_err", day + "|" + (n + 1));
    } catch (e) {}
    return true;
  }
  function report(type, message, stack) {
    try {
      var value = clean(message), f = frames(stack);
      // أعطال الشبكة الضعيفة وإضافات المتصفح ليست أعطال تطبيق
      if (/Failed to fetch|Load failed|NetworkError|network connection|AbortError|Script error\.?$|ResizeObserver loop/i.test(type + " " + value)) return;
      if (stack && /extension:\/\//.test(stack) && !f.length) return;
      if (navigator.onLine === false) return;
      var key = type + value + (f.length ? f[f.length - 1].lineno : "");
      if (seen[key] || sent >= 3 || !allow()) return;
      seen[key] = 1; sent++;
      var id = "";
      while (id.length < 32) id += Math.floor(Math.random() * 16).toString(16);
      var ev = {
        event_id: id, timestamp: Date.now() / 1000, platform: "javascript", level: "error", environment: "production",
        exception: { values: [{ type: /^[A-Za-z]{1,40}( [A-Z0-9_]{1,8})?$/.test(type) ? type : "Error", value: value, stacktrace: f.length ? { frames: f } : undefined }] },
        request: { url: location.origin + location.pathname, headers: { "User-Agent": navigator.userAgent } },
        sdk: { name: "qadiyati.errors", version: "1", settings: { infer_ip: "never" } }
      };
      var body = JSON.stringify({ event_id: id }) + "\n" + JSON.stringify({ type: "event" }) + "\n" + JSON.stringify(ev) + "\n";
      endpoint().then(function (url) { return fetch(url, { method: "POST", keepalive: true, body: body }); }).catch(function () {});
    } catch (e) {}
  }
  addEventListener("error", function (e) {
    if (e.filename && e.filename.indexOf(location.protocol + "//" + location.host) !== 0) return;
    var err = e.error || {};
    report(err.name || "Error", err.message || e.message, err.stack || (e.filename ? "at " + e.filename + ":" + e.lineno + ":" + e.colno : ""));
  });
  addEventListener("unhandledrejection", function (e) {
    var r = e.reason || {};
    if (typeof r !== "object") r = { message: r };
    report(r.name || (r.code ? "Rejection " + r.code : "UnhandledRejection"), r.message || "", r.stack);
  });
})();
