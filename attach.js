// مرفقات «دراسة حالة»: صور أو PDF (حتى 3 صفحات) أو Word أو نص.
// كل شيء يُجهَّز على الجهاز: الصور تُصغَّر وتُزال بياناتها الوصفية، وصفحات PDF تُحوَّل إلى صور (لا يُرسل الملف نفسه)،
// والمحامي يغطي الأسماء بإصبعه قبل الإرسال. من Word والنص يُستخرج النص فقط. لا يخرج شيء إلا عند ضغط زر الدراسة.
(function () {
  "use strict";
  const MAX_PAGES = 3, SIDE = 1568, MAX_TEXT = 12000;
  const NOTE = "الصورة وملف PDF يُرسلان بما فيهما من أسماء وأرقام إلى Anthropic خارج العراق، وملف Word يُرسل نصه. غطِّ الأسماء وكل ما يدل على موكلك أو غيره قبل الإرسال. لا يحفظ «قضيتي» المستند على خوادمه، وقد يبقى عند Anthropic حتى 30 يوماً، أو أكثر في حالات تذكرها سياسة الخصوصية.";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function css() {
    if (document.getElementById("qaCss")) return;
    const st = document.createElement("style"); st.id = "qaCss";
    st.textContent = ".qa{display:grid;gap:8px}.qa-thumbs{display:flex;gap:8px;flex-wrap:wrap}.qa-th{position:relative;width:88px;height:112px;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--soft);padding:0;cursor:pointer}.qa-th canvas{width:100%;height:100%;object-fit:cover;display:block}.qa-th span{position:absolute;inset-inline:0;bottom:0;background:rgba(27,42,65,.82);color:#fff;font-size:11.5px;line-height:1.9;text-align:center}.qa-wrap{position:relative}.qa-x{position:absolute;top:-6px;inset-inline-end:-6px;width:28px;height:28px;min-height:0;border-radius:50%;border:0;background:var(--acc);color:#fff;font-size:16px;line-height:28px;padding:0;cursor:pointer}.qa-file{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:12px;background:var(--soft);font-size:14px;line-height:1.7;overflow-wrap:anywhere}.qa-file button{flex:none}.qa-ed{position:fixed;inset:0;z-index:10000;background:#111;display:grid;grid-template-rows:auto 1fr auto;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}.qa-ed p{margin:0;padding:12px 16px;color:#fff;text-align:center;font-size:14.5px;line-height:1.8}.qa-ed .qa-stage{min-height:0;display:flex;align-items:center;justify-content:center;padding:0 8px}.qa-ed canvas{max-width:100%;max-height:100%;touch-action:none;background:#fff}.qa-ed .qa-bar{display:flex;gap:10px;justify-content:center;padding:12px}.qa-ed .btn{min-width:120px}.qa-ed .qa-undo{background:transparent;color:#fff;border:1px solid #888}";
    document.head.appendChild(st);
  }

  const fit = (w, h) => { const s = Math.min(1, SIDE / Math.max(w, h)); return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))]; };
  function fromImage(file) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => { const c = document.createElement("canvas"); [c.width, c.height] = fit(im.naturalWidth, im.naturalHeight); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c); };
      im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("img")); };
      im.src = u;
    });
  }
  let pdfLib = null;
  async function fromPdf(file, room) {
    if (!pdfLib) {
      pdfLib = await import(new URL("vendor/pdfjs-4.10.38/pdf.min.mjs", document.baseURI).href);
      pdfLib.GlobalWorkerOptions.workerSrc = new URL("vendor/pdfjs-4.10.38/pdf.worker.min.mjs", document.baseURI).href;
    }
    const task = pdfLib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
    const doc = await task.promise, out = [], total = doc.numPages;
    for (let i = 1; i <= Math.min(total, room); i++) {
      const page = await doc.getPage(i), v1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: SIDE / Math.max(v1.width, v1.height) });
      const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      out.push(c);
    }
    await task.destroy();
    return { pages: out, total };
  }

  // docx ملف مضغوط: نقرأ word/document.xml منه على الجهاز
  async function fromDocx(file) {
    const b = new Uint8Array(await file.arrayBuffer()), d = new DataView(b.buffer);
    let e = b.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("docx");
    let p = d.getUint32(e + 16, true);
    for (let i = 0, n = d.getUint16(e + 10, true); i < n; i++) {
      const method = d.getUint16(p + 10, true), size = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), off = d.getUint32(p + 42, true);
      const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
      if (name === "word/document.xml") {
        const start = off + 30 + d.getUint16(off + 26, true) + d.getUint16(off + 28, true);
        let data = b.subarray(start, start + size);
        if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
        return docxText(new TextDecoder().decode(data));
      }
      p += 46 + nl + xl + cl;
    }
    throw new Error("docx");
  }
  function docxText(xml) {
    const ent = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
    let t = "";
    xml.replace(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<\/w:p>|<w:tab\/>|<w:br\/>|<\/w:tc>/g, (m, s) => { t += s != null ? s : m === "<w:tab/>" || m === "</w:tc>" ? " " : "\n"; return m; });
    return ent(t).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  // شاشة التغطية: يسحب إصبعه فوق الاسم فيُرسم مستطيل أسود، ويُدمج في الصورة قبل الإرسال
  function cover(item, done) {
    const d = document.createElement("div"); d.className = "qa-ed"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "تغطية الأسماء");
    d.innerHTML = `<p>اسحب إصبعك فوق كل اسم أو رقم أو عنوان حتى يتغطى</p><div class="qa-stage"><canvas></canvas></div><div class="qa-bar"><button type="button" class="btn acc" data-ok>تم</button><button type="button" class="btn qa-undo" data-undo>تراجع</button></div>`;
    document.body.appendChild(d);
    const c = d.querySelector("canvas"), g = c.getContext("2d"), src = item.canvas;
    c.width = src.width; c.height = src.height;
    const rects = item.rects.slice(); let start = null, cur = null;
    const draw = () => { g.drawImage(src, 0, 0); paintRects(g, cur ? rects.concat([cur]) : rects); };
    const at = e => { const r = c.getBoundingClientRect(); return [Math.max(0, Math.min(c.width, (e.clientX - r.left) * c.width / r.width)), Math.max(0, Math.min(c.height, (e.clientY - r.top) * c.height / r.height))]; };
    const box = ([x, y]) => ({ x: Math.min(x, start[0]), y: Math.min(y, start[1]), w: Math.abs(x - start[0]), h: Math.abs(y - start[1]) });
    c.onpointerdown = e => { e.preventDefault(); start = at(e); cur = null; try { c.setPointerCapture(e.pointerId); } catch (x) {} };
    c.onpointermove = e => { if (!start) return; cur = box(at(e)); draw(); };
    c.onpointerup = e => {
      if (!start) return;
      const r = box(at(e)), min = c.width / 60;
      // سحبة أفقية رفيعة فوق سطر تكفي: نعطيها ارتفاع سطر
      if (r.w > min) { if (r.h < min * 1.8) { r.y = Math.max(0, r.y + r.h / 2 - min * 0.9); r.h = min * 1.8; } rects.push(r); }
      start = cur = null; draw();
    };
    c.onpointercancel = () => { start = cur = null; draw(); };
    d.querySelector("[data-undo]").onclick = () => { rects.pop(); draw(); };
    d.querySelector("[data-ok]").onclick = () => { item.rects = rects; d.remove(); done(); };
    draw();
  }
  const paintRects = (g, rects) => { g.fillStyle = "#000"; for (const r of rects) g.fillRect(r.x, r.y, r.w, r.h); };
  function merged(item) {
    const c = document.createElement("canvas"); c.width = item.canvas.width; c.height = item.canvas.height;
    const g = c.getContext("2d"); g.drawImage(item.canvas, 0, 0); paintRects(g, item.rects); return c;
  }
  function jpeg(c) {
    let q = 0.82, s = c.toDataURL("image/jpeg", q);
    while (s.length > 1300000 && q > 0.5) { q -= 0.12; s = c.toDataURL("image/jpeg", q); }
    return s.slice(s.indexOf(",") + 1);
  }

  function mount(el, toast) {
    css();
    const pages = []; let files = [], busy = 0;
    el.innerHTML = `<div class="qa"><label class="btn ghost" style="cursor:pointer;justify-self:start"><input type="file" multiple hidden accept="image/*,.pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document">أرفق ملف أو صورة</label><div class="qa-thumbs" hidden></div><div class="qa-list" style="display:grid;gap:6px"></div><p class="sm mute qa-note" style="margin:0;line-height:1.8"></p></div>`;
    const input = el.querySelector("input"), thumbs = el.querySelector(".qa-thumbs"), list = el.querySelector(".qa-list"), note = el.querySelector(".qa-note");
    const paint = () => {
      thumbs.hidden = !pages.length; thumbs.innerHTML = "";
      pages.forEach((it, i) => {
        const w = document.createElement("div"); w.className = "qa-wrap";
        const b = document.createElement("button"); b.type = "button"; b.className = "qa-th"; b.setAttribute("aria-label", `الصورة ${i + 1}، اضغط لتغطية الأسماء`);
        b.appendChild(merged(it)); b.insertAdjacentHTML("beforeend", `<span>${it.rects.length ? "مغطّاة ✓" : "غطِّ الأسماء"}</span>`);
        b.onclick = () => cover(it, paint);
        const x = document.createElement("button"); x.type = "button"; x.className = "qa-x"; x.textContent = "×"; x.setAttribute("aria-label", "إزالة");
        x.onclick = () => { pages.splice(i, 1); paint(); };
        w.append(b, x); thumbs.appendChild(w);
      });
      list.innerHTML = files.map((f, i) => `<div class="qa-file"><span>${esc(f.label)}</span><button type="button" class="btn line" data-i="${i}">إزالة</button></div>`).join("") + (busy ? `<p class="sm mute" style="margin:0">يجهّز المرفق…</p>` : "");
      list.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { files.splice(+b.dataset.i, 1); paint(); });
      note.textContent = pages.length || files.length ? NOTE : "صورة أو PDF أو Word، حتى 3 صفحات. تغطي الأسماء بإصبعك قبل الإرسال.";
    };
    input.onchange = async () => {
      const chosen = [...input.files]; input.value = "";
      busy++; paint();
      for (const f of chosen) {
        const name = String(f.name || "").toLowerCase(), pdf = f.type === "application/pdf" || name.endsWith(".pdf");
        try {
          if (f.size > 20 * 1024 * 1024) { toast("الملف أكبر من 20 ميغابايت"); continue; }
          if (f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/.test(name)) {
            if (pages.length >= MAX_PAGES) { toast("الحد 3 صفحات"); continue; }
            pages.push({ canvas: await fromImage(f), rects: [] });
          } else if (pdf) {
            const room = MAX_PAGES - pages.length;
            if (room <= 0) { toast("الحد 3 صفحات"); continue; }
            const r = await fromPdf(f, room);
            r.pages.forEach(canvas => pages.push({ canvas, rects: [] }));
            if (r.total > r.pages.length) toast(`أُخذت أول ${r.pages.length} من ${r.total} صفحات`);
          } else if (name.endsWith(".docx") || name.endsWith(".txt") || f.type === "text/plain") {
            const t = name.endsWith(".docx") ? await fromDocx(f) : (await f.text()).trim();
            if (t.length < 20) { toast("لا يوجد نص في الملف"); continue; }
            files = [{ label: (name.endsWith(".docx") ? "ملف Word" : "ملف نصي") + (t.length > MAX_TEXT ? "، يُقرأ أوله فقط" : "، يُرسل نصه"), text: t.slice(0, MAX_TEXT) }];
          } else if (name.endsWith(".doc")) toast("صيغة doc القديمة غير مدعومة. احفظ الملف بصيغة docx أو PDF.");
          else toast("هذا النوع غير مدعوم. أرفق صورة أو PDF أو Word.");
        } catch (e) { toast(pdf ? "تعذّرت قراءة ملف PDF. صوّر الصفحات وأرفقها." : "تعذّرت قراءة الملف"); }
      }
      busy--; paint();
    };
    paint();
    return {
      has: () => pages.length > 0 || files.length > 0,
      busy: () => busy > 0,
      value: () => ({ images: pages.map(it => jpeg(merged(it))), text: files.map(f => f.text).join("\n\n") }),
      clear: () => { pages.length = 0; files = []; paint(); },
    };
  }

  window.QAttach = { mount, _docxText: docxText, _fromDocx: fromDocx };
})();
