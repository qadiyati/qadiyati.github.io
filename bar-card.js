/* قضيتي: قراءة هوية نقابة المحامين من صورة الكاميرا (على جهاز المحامي نفسه)
   القراءة تصير بالكامل داخل الجهاز (Tesseract، عربي). ما تنرسل الصورة لأي خدمة خارجية.
   يرجّع: الرقم والاسم المقروءين، والنص، ونسخة مقصوصة ومصغّرة من الصورة لمراجعة فريق التوثيق. */
(function () {
  "use strict";
  const DIR = new URL("vendor/tesseract-5.1.1/", document.baseURI).href;
  let wp = null;
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("تعذّر تنزيل قارئ الهوية، تأكد من الإنترنت")); document.head.appendChild(s); });
  }
  function worker() {
    if (wp) return wp;
    wp = (async () => {
      if (!window.Tesseract) await loadScript(DIR + "tesseract.min.js");
      return Tesseract.createWorker("ara", 1, { workerPath: DIR + "worker.min.js", corePath: DIR, langPath: DIR, gzip: true, workerBlobURL: false }); // CSP التطبيق (worker-src 'self') يمنع عامل blob:
    })();
    wp.catch(() => { wp = null; });
    return wp;
  }

  const AR_DIG = "٠١٢٣٤٥٦٧٨٩", FA_DIG = "۰۱۲۳۴۵۶۷۸۹";
  const clean = s => String(s || "").replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, "");
  const toLatin = s => s.replace(/[٠-٩]/g, d => AR_DIG.indexOf(d)).replace(/[۰-۹]/g, d => FA_DIG.indexOf(d));
  // نفس توحيد الخادم (ar_card_norm)
  const norm = s => toLatin(clean(s).replace(/[\u064B-\u0652\u0670\u0640]/g, ""))
    .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/[ىئ]/g, "ي").replace(/ؤ/g, "و")
    .replace(/[^\u0621-\u064A0-9]+/g, " ").replace(/\s+/g, " ").trim();
  const KEYS = /نقاب|محام|هويه|عضويه|الانتماء/;

  // الصورة: تدوير حسب الكاميرا، تصغير، رمادي مع رفع التباين
  async function toCanvas(file, max) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("الصورة غير مقروءة")); i.src = URL.createObjectURL(file); }); }
    const w = bmp.width, h = bmp.height, k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }
  function gray(src) {
    const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
    const x = c.getContext("2d"); x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data; let lo = 255, hi = 0;
    for (let i = 0; i < p.length; i += 4) { const v = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000; p[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
    const r = hi - lo > 40 ? 255 / (hi - lo) : 1;
    for (let i = 0; i < p.length; i += 4) { const v = Math.max(0, Math.min(255, (p[i] - lo) * r)); p[i] = p[i + 1] = p[i + 2] = v; }
    x.putImageData(d, 0, 0); return c;
  }
  function rotate(src, deg) {
    if (!deg) return src;
    const c = document.createElement("canvas"), s = deg % 180 !== 0;
    c.width = s ? src.height : src.width; c.height = s ? src.width : src.height;
    const x = c.getContext("2d"); x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(src, -src.width / 2, -src.height / 2);
    return c;
  }
  // نشيل الأسطر اللي هي ضوضاء (خلفية، ظلال، نقوش): سطر يبقى إذا بيه كلمة واضحة من 3 حروف على الأقل
  const goodWord = w => w.confidence >= 55 && norm(w.text).replace(/ /g, "").length >= 3;
  const lines = r => (r.data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines))
    .filter(l => (l.words || []).some(goodWord) || /[0-9٠-٩]{3,7}/.test(l.text || ""));
  const score = ls => ls.reduce((n, l) => n + (l.words || []).filter(goodWord).length, 0);

  // الرقم: من سطر «رقم الهوية/العضوية»، والأرقام الهندية تُعدّ غير مؤكدة إلا إذا طابقت رقم الحساب
  function findNumber(ls, bar) {
    const txt = ls.map(l => clean(l.text));
    const all = txt.join(" ");
    const barN = norm(bar || "");
    if (/^[0-9]{3,7}$/.test(barN) && (norm(all).split(" ").includes(barN))) return { number: barN };
    let sure = [], unsure = false;
    for (let i = 0; i < txt.length; i++) {
      const t = txt[i];
      if (!/رقم|عضوي|هوي/.test(t) || /تاريخ|هاتف|موبايل|جوال|اصدار|إصدار|انتهاء/.test(t)) continue;
      let toks = t.match(/[0-9٠-٩۰-۹]+/g);
      if (!toks && txt[i + 1]) toks = txt[i + 1].match(/[0-9٠-٩۰-۹]+/g);
      for (const k of toks || []) {
        const latin = /[0-9]/.test(k), arabic = /[٠-٩۰-۹]/.test(k), n = toLatin(k);
        if (n.length < 3 || n.length > 7) continue;
        if (latin && !arabic) sure.push(n); else unsure = true;
      }
    }
    sure = [...new Set(sure)];
    if (sure.length === 1) return { number: sure[0] };
    if (!sure.length && !unsure) {
      // ما لگينا سطر «رقم»: إذا بالهوية رقم لاتيني واحد بس (مو سنة ولا تاريخ ولا هاتف) نعتمده، والفريق يأكده
      const cand = new Set();
      for (const t of txt) { if (/تاريخ|هاتف|موبايل|جوال|اصدار|إصدار|انتهاء/.test(t)) continue;
        for (const [, k] of t.matchAll(/(?:^|[^0-9\/.-])([0-9]{4,7})(?![0-9\/.-])/g)) if (!/^(19|20)[0-9]{2}$/.test(k)) cand.add(k); }
      if (cand.size === 1) return { number: [...cand][0], reason: "الرقم مأخوذ من الهوية بدون كلمة «رقم» بجانبه" };
    }
    if (sure.length > 1) return { number: null, reason: "ظهر أكثر من رقم في الهوية" };
    return { number: null, reason: unsure ? "رقم الهوية مكتوب بأرقام يصعب قراءتها آلياً" : "لم يُقرأ رقم الهوية بوضوح" };
  }
  function findName(ls) {
    for (const l of ls) { const t = clean(l.text).trim(); if (/الاسم|اسم/.test(t)) return t.replace(/^.*?(الاسم|اسم)\s*[:：]?\s*/, "").trim(); }
    return "";
  }
  // قصّ الصورة على مكان الكتابة مع هامش واسع (حتى تبقى صورة المحامي بالهوية)
  function cropBox(ls, W, H) {
    const ws = ls.flatMap(l => l.words || []).filter(w => w.confidence > 55 && w.text.trim().length > 1);
    if (ws.length < 4) return null;
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (const w of ws) { x0 = Math.min(x0, w.bbox.x0); y0 = Math.min(y0, w.bbox.y0); x1 = Math.max(x1, w.bbox.x1); y1 = Math.max(y1, w.bbox.y1); }
    const bw = x1 - x0, bh = y1 - y0;
    x0 = Math.max(0, x0 - bw * 0.45); x1 = Math.min(W, x1 + bw * 0.45); y0 = Math.max(0, y0 - bh * 0.25); y1 = Math.min(H, y1 + bh * 0.25);
    if ((x1 - x0) * (y1 - y0) > W * H * 0.85) return null;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function jpeg(src, box, max) {
    const b = box || { x: 0, y: 0, w: src.width, h: src.height }, k = Math.min(1, max / Math.max(b.w, b.h));
    const c = document.createElement("canvas"); c.width = Math.round(b.w * k); c.height = Math.round(b.h * k);
    c.getContext("2d").drawImage(src, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
    return new Promise(res => c.toBlob(res, "image/jpeg", 0.8));
  }

  async function read(file, opts, step) {
    opts = opts || {}; step = step || (() => {});
    step("تجهيز قارئ الهوية…");
    const w = await worker();
    const color = await toCanvas(file, 1800), g = gray(color);
    // نختار الاتجاه اللي يطلع بيه أكثر كلمات واضحة، ونوقف أول ما يبين نص الهوية بوضوح
    let best = null;
    for (const deg of [0, 90, 270, 180]) {
      step(deg ? "تعديل اتجاه الصورة…" : "قراءة الهوية…");
      const img = rotate(g, deg), r = await w.recognize(img, {}, { text: true, blocks: true });
      const ls = lines(r), txt = ls.map(l => clean(l.text)).join("\n"), sc = score(ls), hit = KEYS.test(norm(txt));
      if (!best || sc + (hit ? 5 : 0) > best.sc + (best.hit ? 5 : 0)) best = { deg, ls, txt, img, sc, hit };
      if ((hit && sc >= 6) || sc >= 12) break;
    }
    const num = findNumber(best.ls, opts.bar);
    const colorRot = rotate(color, best.deg);
    const blob = await jpeg(colorRot, null, 1600); // الصورة كاملة بدون قص، حتى يشوفها فريق التوثيق كما هي
    return {
      cardFound: KEYS.test(norm(best.txt)),
      number: num.number, reason: num.reason || null,
      nameLine: findName(best.ls), ocr: best.txt.slice(0, 3000), blob
    };
  }
  // نسخة كاملة مصغّرة من الصورة قبل القراءة، حتى تنرفع وتروح للمراجعة حتى لو فشلت القراءة
  async function photo(file) { return jpeg(await toCanvas(file, 1600), null, 1600); }
  window.QDCard = { read, photo, norm, _t: { findNumber, findName } };
})();
