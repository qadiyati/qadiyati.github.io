/* قضيتي: مستندات القضايا والمعاملات (الأوليات)
   كل شي ينحفظ داخل جهاز المحامي (IndexedDB بالمتصفح أو التطبيق). ما ينرفع أي ملف لخوادمنا.
   النسخة الاحتياطية: كل مستند يتنسخ تلقائياً لغوغل درايف المحامي نفسه (إذا ربطه)، أو ملف zip يحفظه بجهازه. */
(function () {
  "use strict";
  const DBN = "qadiyati-docs", ST = "docs", MAX = 40 * 1024 * 1024;
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!("indexedDB" in window)) return rej(new Error("المتصفح لا يدعم حفظ الملفات"));
      const r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = () => { const s = r.result.createObjectStore(ST, { keyPath: "id" }); s.createIndex("uc", ["uid", "case_id"]); s.createIndex("u", "uid"); };
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); dbp = null; }; res(d); };
      r.onerror = () => rej(r.error || new Error("تعذّر فتح مخزن الملفات"));
      r.onblocked = () => rej(new Error("أغلق نوافذ قضيتي الأخرى وحاول مجدداً"));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function tx(mode, fn) {
    const d = await db(); const t = d.transaction(ST, mode); const s = t.objectStore(ST);
    const out = await fn(s);
    await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error("أُلغيت العملية")); });
    return out;
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  /* الصور: تصغير تلقائي للصور الكبيرة حتى ما تملي ذاكرة الموبايل، وتبقى واضحة للقراءة */
  async function bitmap(file) {
    if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { try { return await createImageBitmap(file); } catch (e2) {} } }
    return await new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error("img")); }; i.src = u; });
  }
  function draw(bm, maxSide) {
    const w = bm.width, h = bm.height, k = Math.min(1, maxSide / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0, c.width, c.height); return c;
  }
  const toBlob = (c, q) => new Promise(r => c.toBlob(b => r(b), "image/jpeg", q));
  async function prepImage(file) {
    if (!/^image\/(jpeg|png|webp|heic|heif|bmp)$/i.test(file.type || "")) return { blob: file, type: file.type || "application/octet-stream", name: file.name, thumb: "" };
    let bm; try { bm = await bitmap(file); } catch (e) { return { blob: file, type: file.type, name: file.name, thumb: "" }; }
    let blob = file, type = file.type, name = file.name;
    const big = Math.max(bm.width, bm.height) > 2400 || file.size > 1.5 * 1024 * 1024 || /heic|heif/i.test(file.type);
    if (big) { const b = await toBlob(draw(bm, 2400), 0.85); if (b && (b.size < file.size || /heic|heif/i.test(file.type))) { blob = b; type = "image/jpeg"; name = String(file.name || "صورة").replace(/\.[a-z0-9]+$/i, "") + ".jpg"; } }
    let thumb = ""; try { thumb = draw(bm, 240).toDataURL("image/jpeg", 0.7); } catch (e) {}
    try { bm.close && bm.close(); } catch (e) {}
    return { blob, type, name, thumb };
  }

  async function persist() { try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) {} }

  const API = {
    supported: () => "indexedDB" in window,
    MAX,
    async list(u, caseId) {
      const all = await tx("readonly", s => req(s.index("uc").getAll(IDBKeyRange.only([u, caseId]))));
      return all.sort((a, b) => b.added - a.added);
    },
    async counts(u) {
      const m = {}; let n = 0, bytes = 0, newest = 0;
      await tx("readonly", s => new Promise((res, rej) => { const r = s.index("u").openCursor(IDBKeyRange.only(u)); r.onerror = () => rej(r.error);
        r.onsuccess = () => { const c = r.result; if (!c) return res(); const v = c.value; m[v.case_id] = (m[v.case_id] || 0) + 1; n++; bytes += v.size || 0; newest = Math.max(newest, v.added || 0); c.continue(); }; }));
      return { byCase: m, n, bytes, newest };
    },
    async since(u, t) { const all = await tx("readonly", s => req(s.index("u").getAll(IDBKeyRange.only(u)))); return all.filter(d => (d.added || 0) > t).length; },
    async add(u, caseId, files) {
      const out = { added: [], failed: [] };
      for (const f of files) {
        if (f.size > MAX) { out.failed.push(f.name + " (أكبر من 40 ميغابايت)"); continue; }
        try {
          const p = await prepImage(f);
          const rec = { id: uid(), uid: u, case_id: caseId, name: p.name || "مستند", type: p.type, size: p.blob.size, added: Date.now(), blob: p.blob, thumb: p.thumb };
          await tx("readwrite", s => req(s.put(rec)));
          out.added.push(rec);
        } catch (e) { out.failed.push(f.name + (e && e.name === "QuotaExceededError" ? " (ذاكرة الجهاز ممتلئة)" : "")); }
      }
      if (out.added.length) persist();
      return out;
    },
    get: id => tx("readonly", s => req(s.get(id))),
    async rename(id, name) { return tx("readwrite", async s => { const r = await req(s.get(id)); if (!r) return; r.name = name; await req(s.put(r)); return r; }); },
    del: id => tx("readwrite", s => req(s.delete(id))),
    async delCase(u, caseId) { return tx("readwrite", async s => { const keys = await req(s.index("uc").getAllKeys(IDBKeyRange.only([u, caseId]))); for (const k of keys) await req(s.delete(k)); return keys.length; }); },
    async delUser(u) { return tx("readwrite", async s => { const keys = await req(s.index("u").getAllKeys(IDBKeyRange.only(u))); for (const k of keys) await req(s.delete(k)); return keys.length; }); },
    /* مزامنة غوغل درايف: كل مستند يحمل معرّف ملفه بدرايف المحامي (gd) والاسم اللي انرفع بيه (gdn) */
    all: u => tx("readonly", s => req(s.index("u").getAll(IDBKeyRange.only(u)))),
    async patch(id, obj) { return tx("readwrite", async s => { const r = await req(s.get(id)); if (!r) return null; Object.assign(r, obj); await req(s.put(r)); return r; }); },
    async putFromDrive(u, m, blob) {
      if (await API.get(m.id)) return false;
      let thumb = ""; if (/^image\//.test(m.type || blob.type || "")) { try { const bm = await bitmap(blob); thumb = draw(bm, 240).toDataURL("image/jpeg", 0.7); bm.close && bm.close(); } catch (e) {} }
      const rec = { id: m.id, uid: u, case_id: m.case_id, name: m.name || "مستند", type: m.type || blob.type || "application/octet-stream", size: blob.size, added: m.added || Date.now(), blob, thumb, gd: m.gd, gdn: m.gdn };
      await tx("readwrite", s => req(s.put(rec))); persist(); return true;
    },
    async persisted() { try { return !!(navigator.storage && navigator.storage.persisted && await navigator.storage.persisted()); } catch (e) { return false; } },

    /* نسخة احتياطية: zip بدون ضغط، فيه مجلد لكل قضية/معاملة + manifest.json حتى نرجّعها بأي جهاز */
    async backup(u, titleOf) {
      const all = await tx("readonly", s => req(s.index("u").getAll(IDBKeyRange.only(u))));
      if (!all.length) return null;
      const used = new Set(), files = [], man = { app: "qadiyati-docs", v: 1, exported: new Date().toISOString(), docs: [] };
      const clean = s => String(s || "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "بدون عنوان";
      for (const d of all) {
        const folder = clean(titleOf(d.case_id)) + " - " + String(d.case_id).slice(0, 6);
        let base = clean(d.name), p = folder + "/" + base, i = 2;
        while (used.has(p)) { const dot = base.lastIndexOf("."); p = folder + "/" + (dot > 0 ? base.slice(0, dot) + " (" + i + ")" + base.slice(dot) : base + " (" + i + ")"); i++; }
        used.add(p); files.push({ path: p, blob: d.blob, date: d.added });
        man.docs.push({ id: d.id, case_id: d.case_id, name: d.name, type: d.type, size: d.size, added: d.added, path: p, thumb: d.thumb || "" });
      }
      files.unshift({ path: "manifest.json", blob: new Blob([JSON.stringify(man)], { type: "application/json" }), date: Date.now() });
      return { blob: await zip(files), n: all.length };
    },
    async restore(u, file, hasCase) {
      const buf = await file.arrayBuffer(); const ents = unzip(buf);
      const mf = ents.find(e => e.name === "manifest.json"); if (!mf) throw new Error("هذا الملف ليس نسخة مستندات من قضيتي");
      let man; try { man = JSON.parse(new TextDecoder().decode(mf.data)); } catch (e) { throw new Error("ملف النسخة تالف"); }
      if (!man || man.app !== "qadiyati-docs" || !Array.isArray(man.docs)) throw new Error("هذا الملف ليس نسخة مستندات من قضيتي");
      const byPath = new Map(ents.map(e => [e.name, e]));
      let added = 0, same = 0, orphan = 0;
      for (const d of man.docs) {
        const e = byPath.get(d.path); if (!e) continue;
        if (!hasCase(d.case_id)) { orphan++; continue; }
        const ex = await API.get(d.id); if (ex) { same++; continue; }
        const rec = { id: d.id, uid: u, case_id: d.case_id, name: d.name, type: d.type || "application/octet-stream", size: e.data.byteLength, added: d.added || Date.now(), blob: new Blob([e.data], { type: d.type || "application/octet-stream" }), thumb: d.thumb || "" };
        await tx("readwrite", s => req(s.put(rec))); added++;
      }
      if (added) persist();
      return { added, same, orphan };
    }
  };

  /* zip (تخزين بدون ضغط) */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function dosTime(t) { const d = new Date(t); return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; }
  async function zip(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of files) {
      const data = new Uint8Array(await f.blob.arrayBuffer()), name = enc.encode(f.path), crc = crc32(data), dt = dosTime(f.date || Date.now());
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dt.time, true); h.setUint16(12, dt.date, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dt.time, true); c.setUint16(14, dt.date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      cen.push(c.buffer, name);
      off += 30 + name.length + data.length;
    }
    const csize = cen.reduce((t, b) => t + (b.byteLength || b.length), 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, e.buffer], { type: "application/zip" });
  }
  function unzip(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
    let p = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { p = i; break; }
    if (p < 0) throw new Error("هذا الملف ليس نسخة مستندات من قضيتي");
    const n = v.getUint16(p + 10, true); let c = v.getUint32(p + 16, true); const out = [];
    for (let k = 0; k < n; k++) {
      if (v.getUint32(c, true) !== 0x02014b50) throw new Error("ملف النسخة تالف");
      const method = v.getUint16(c + 10, true), size = v.getUint32(c + 20, true), nl = v.getUint16(c + 28, true), xl = v.getUint16(c + 30, true), cl = v.getUint16(c + 32, true), lo = v.getUint32(c + 42, true);
      const name = dec.decode(u8.subarray(c + 46, c + 46 + nl));
      if (method !== 0) throw new Error("ملف النسخة مضغوط ببرنامج آخر، استخدم الملف الأصلي الذي حفظته من قضيتي");
      const ds = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
      out.push({ name, data: u8.slice(ds, ds + size) });
      c += 46 + nl + xl + cl;
    }
    return out;
  }
  API._zip = zip; API._unzip = unzip;
  window.QDocs = API;
})();
