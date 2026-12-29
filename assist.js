/* قضيتي: المساعد القانوني (المحامي) + مساعد الطالب
   - بيانات هوية الموكل (الاسم، رقم الهوية، العنوان، الهاتف، اسم الخصم) لا تخرج من الجهاز: تُبدّل برموز قبل الإرسال وتُرجع بعد الرد.
   - ملف الوورد يُبنى على الجهاز. «قضيتي» لا يحفظ نص الطلب ولا الناتج على الخادم؛ الخادم يعدّ الطلبات وكلفتها فقط.
   - «مسوداتي»: آخر 20 مسودة ناجحة تُحفظ على جهاز المحامي فقط (localStorage، مفتاح لكل مستخدم) لتُفتح دون طلب جديد للذكاء الاصطناعي.
   - «إجاباتي»: آخر 20 إجابة ناجحة للطالب (شرح، اختبار مع إجاباته، حل مسألة) تُحفظ نصاً فقط على جهازه (مفتاح qd_stu_ لكل مستخدم)، دون أي صورة أو مرفق، وتُفتح دون طلب جديد.
   - الحدود (30 للمحامي، 5 للطالب) وسقف الصرف تُطبّق بالخادم (الدالة assist)، والواجهة تعرضها فقط. */
(function () {
  "use strict";
  const KGROUPS = [["عرائض الدعاوى", [["nafaqa", "عريضة دعوى نفقة"], ["tafreeq", "عريضة دعوى تفريق"], ["hadana", "عريضة دعوى حضانة أو ضم محضون"], ["mushahada", "عريضة دعوى مشاهدة واصطحاب"], ["mahr", "عريضة دعوى مهر"], ["tasdeeq", "تصديق عقد زواج خارج المحكمة"], ["taa", "عريضة دعوى مطاوعة"], ["civil", "عريضة دعوى مدنية (مطالبة بمبلغ أو حق)"], ["takhliya", "عريضة دعوى تخلية مأجور"], ["izala", "عريضة دعوى إزالة شيوع"], ["manea", "عريضة دعوى منع معارضة"]]],
    ["الطلبات", [["hajz", "طلب حجز احتياطي"], ["waqf", "طلب وقف تنفيذ"], ["idkhal", "طلب إدخال شخص ثالث"], ["tajeel", "طلب تأجيل أو إمهال"], ["tasheeh", "طلب تصحيح خطأ مادي في حكم"]]],
    ["اللوائح والطعون", [["jawabiya", "لائحة جوابية"], ["khitamiya", "لائحة ختامية"], ["ghiyabi", "اعتراض على حكم غيابي"], ["ghair", "اعتراض الغير"], ["istinaf", "لائحة استئنافية"], ["tamyeez", "لائحة تمييزية"], ["iada", "طلب إعادة المحاكمة"], ["tasheehT", "طلب تصحيح القرار التمييزي"]]],
    ["", [["other", "غير ذلك"]]]];
  const KINDS = KGROUPS.flatMap(g => g[1]);
  // تنظيم العقود: [المفتاح، اسم العقد، الطرف الأول، الطرف الثاني، مثال للشروط]
  const CONTRACTS = [
    ["c_atab", "عقد أتعاب المحاماة", "الموكل", "المحامي", "دعوى تخلية مأجور أمام محكمة بداءة الكرخ، الأتعاب مليونان، نصفها عند التوقيع والباقي عند صدور الحكم، وتشمل الطعن تمييزاً، والرسوم والمصاريف على الموكل…"],
    ["c_aqar", "تعهد ببيع عقار", "البائع", "المشتري", "دار في حي الجامعة مساحتها 200 م²، البدل 250 مليون دينار، عربون 25 مليوناً، والباقي عند التسجيل في دائرة التسجيل العقاري خلال 60 يوماً…"],
    ["c_car", "اتفاق على بيع سيارة", "البائع", "المشتري", "سيارة تويوتا كورولا موديل 2022 لون أبيض، البدل 18 مليون دينار مدفوع كاملاً، ونقل الملكية في دائرة المرور خلال 30 يوماً…"],
    ["c_goods", "عقد بيع بضاعة أو أثاث", "البائع", "المشتري", "بيع أثاث مكتب كامل بمبلغ 3 ملايين دينار، يُسلَّم خلال أسبوع، والدفع على دفعتين…"],
    ["c_rent_h", "عقد إيجار دار أو شقة", "المؤجر", "المستأجر", "شقة في المنصور، الإيجار 500 ألف دينار شهرياً، المدة سنة، تأمينات 500 ألف، للسكن العائلي فقط…"],
    ["c_rent_s", "عقد إيجار محل أو مكتب", "المؤجر", "المستأجر", "محل في شارع الربيعي لبيع الملابس، الإيجار 900 ألف دينار شهرياً تدفع كل ثلاثة أشهر، المدة سنتان…"],
    ["c_muqawala", "عقد مقاولة بناء أو ترميم", "صاحب العمل", "المقاول", "ترميم دار مساحتها 150 م²، الكلفة 30 مليون دينار على ثلاث دفعات، المدة 90 يوماً، والمواد على المقاول…"],
    ["c_work", "عقد عمل", "صاحب العمل", "العامل", "محاسب في شركة تجارية، الأجر 750 ألف دينار شهرياً، 8 ساعات يومياً، إجازة سنوية حسب القانون…"],
    ["c_sharika", "عقد شراكة", "الشريك الأول", "الشريك الثاني", "مطعم في زيونة، رأس المال 40 مليون دينار مناصفة، الأرباح والخسائر 50/50، الإدارة للشريك الأول…"],
    ["c_qard", "عقد قرض أو إقرار بدين", "المقرض", "المقترض", "مبلغ 10 ملايين دينار يسدد على عشرة أقساط شهرية متساوية بلا فائدة، بضمان كفيل…"],
    ["c_sulh", "عقد صلح وتسوية", "الطرف الأول", "الطرف الثاني", "تسوية خلاف على مبلغ مقاولة، يدفع الطرف الثاني 5 ملايين دينار ويتنازل الطرفان عن أي مطالبة أخرى…"],
    ["c_other", "غير ذلك", "الطرف الأول", "الطرف الثاني", "اذكر موضوع العقد والمبلغ والمدة والشروط التي تريدها…"]];
  const isC = k => /^c_/.test(k), cOf = k => CONTRACTS.find(c => c[0] === k) || CONTRACTS[CONTRACTS.length - 1];
  const COURT_PH = { istinaf: "مثال: محكمة استئناف بغداد/الكرخ الاتحادية بصفتها الاستئنافية", tamyeez: "مثال: محكمة التمييز الاتحادية / الهيئة الشخصية", tasheehT: "مثال: محكمة التمييز الاتحادية" };
  const PARTY = { istinaf: ["المستأنف", "المستأنف عليه"], tamyeez: ["المميز", "المميز عليه"], ghiyabi: ["المعترض", "المعترض عليه"], ghair: ["المعترض", "المعترض عليه"], hajz: ["طالب الحجز", "المطلوب الحجز عليه"], jawabiya: ["المدعى عليه", "المدعي"], iada: ["طالب إعادة المحاكمة", "المطلوب إعادة المحاكمة ضده"], tasheehT: ["طالب التصحيح", "المطلوب التصحيح ضده"], taa: ["المدعي", "المدعى عليها"] };
  const PH = [["cn", "[اسم الموكل]", "اسم الموكل الكامل"], ["cjob", "[مهنة الموكل]", "مهنة الموكل"], ["cad", "[عنوان الموكل]", "عنوان سكن الموكل"], ["cid", "[رقم هوية الموكل]", "رقم هوية الموكل"], ["cph", "[هاتف الموكل]", "هاتف الموكل"], ["on", "[اسم الخصم]", "اسم الخصم الكامل"], ["oad", "[عنوان الخصم]", "عنوان سكن الخصم"], ["oid", "[رقم هوية الطرف الثاني]", "رقم هوية الطرف الثاني"], ["oph", "[هاتف الطرف الثاني]", "هاتف الطرف الثاني"], ["lw", "[اسم المحامي]", "اسم المحامي الوكيل"]];
  // Any other bracket the model writes for a party is mapped back to the right field, so nothing prints as a placeholder.
  const SYN = [[/محام|وكيل/, "lw"], [/هوي|جنسي/, "cid"], [/هاتف|موبايل|جوال/, "cph"], [/مهن|وظيف|عمل/, "cjob"], [/عنوان|سكن|محل\s*الإقامة/, "AD"], [/اسم|مدعي|موكل|مستأنف|مميز|معترض|طالب|خصم|عليه/, "NM"]];
  const OPP = /خصم|عليه|مدعى/;
  // رموز العقود: الطرف الأول (cn…) والطرف الثاني (on…)، وفي عقد الأتعاب الطرف الثاني هو المحامي
  const CPH = [["cn", "[اسم الطرف الأول]"], ["cjob", "[مهنة الطرف الأول]"], ["cad", "[عنوان الطرف الأول]"], ["cid", "[رقم هوية الطرف الأول]"], ["cph", "[هاتف الطرف الأول]"], ["on", "[اسم الطرف الثاني]"], ["oad", "[عنوان الطرف الثاني]"], ["oid", "[رقم هوية الطرف الثاني]"], ["oph", "[هاتف الطرف الثاني]"], ["lw", "[اسم المحامي]"]];
  const phFor = kind => isC(kind) ? CPH : PH;
  function canonC(t, kind) {
    return String(t || "").replace(/\[([^\[\]]{2,40})\]/g, (m, x) => {
      if (/يُ?كمل/.test(x)) return m;
      if (/محام/.test(x)) return "[اسم المحامي]";
      const role2 = cOf(kind)[3].replace(/^ال/, ""), two = /ثاني/.test(x) || x.includes(role2), f = /هوي|جنسي/.test(x) ? ["cid", "oid"] : /هاتف|موبايل|جوال/.test(x) ? ["cph", "oph"] : /مهن|وظيف/.test(x) ? ["cjob", "cjob"] : /عنوان|سكن|الإقامة/.test(x) ? ["cad", "oad"] : /اسم|طرف|موكل/.test(x) || x.includes(role2) || x.includes(cOf(kind)[2].replace(/^ال/, "")) ? ["cn", "on"] : null;
      if (!f) return m;
      const k = f[two ? 1 : 0];
      return k === "on" && kind === "c_atab" ? "[اسم المحامي]" : CPH.find(p => p[0] === k)[1];
    });
  }
  function canon(t) {
    return String(t || "").replace(/\[([^\[\]]{2,40})\]/g, (m, x) => {
      if (/يُ?كمل/.test(x) || PH.some(p => p[1] === m)) return m;
      for (const [r, k] of SYN) if (r.test(x)) { const key = k === "AD" ? (OPP.test(x) ? "oad" : "cad") : k === "NM" ? (OPP.test(x) ? "on" : "cn") : k; return PH.find(p => p[0] === key)[1]; }
      return m;
    });
  }
  const ERR = {
    limit: "استخدمت كل طلباتك المتاحة حالياً.",
    paused: "الخدمة متوقفة مؤقتاً، جرّب لاحقاً.",
    not_open: "الميزة قيد التجربة الأخيرة، وتُفتح لكل المستخدمين قريباً.",
    not_allowed: "تتفعل الميزة عند توثيق حسابك.",
    busy: "طلبك السابق قيد الإعداد، انتظر لحظة ثم حاول.",
    refusal: "لم يستطع المساعد إكمال هذا الطلب. أعد صياغته وحاول.",
    too_long: "الطلب طويل جداً. اختصره وحاول مرة ثانية.",
    no_articles: "لم أجد مواد مطابقة في مكتبة «قضيتي». اكتب اسم القانون ورقم المادة، مثل: المرافعات 187.",
    auth: "سجّل الدخول مرة ثانية ثم حاول.",
    case_full: "اكتملت أسئلة هذه الحالة. ابدأ حالة جديدة.",
    too_short: "اكتب تفاصيل أكثر.",
  };
  const A = { q: null, out: null, arts: [], doc: null, kind: "nafaqa", rewrites: 0 };
  const $ = s => document.querySelector(s);
  let E = {}; // app context passed from index.html: sb, url, key, S, toast
  const tst = m => { try { E.toast(m); } catch (e) {} };
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/><path d="M19 1.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/></svg>';

  /* ---------- الخصوصية: رموز بدل الهوية ---------- */
  // آخر «ي» في الكلمة حرفية: «علي» لا تطابق «على». و«ى» المكتوبة بالاسم تطابق الاثنين.
  const rx = v => v.trim().split(/\s+/).map(w => w.split("").map((ch, i, a) => /[اأإآ]/.test(ch) ? "[اأإآ]" : /[هة]/.test(ch) ? "[هة]" : ch === "ى" || (ch === "ي" && i < a.length - 1) ? "[يى]" : ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("")).join("\\s+");
  // الكلمة كاملة فقط (مع و/ف/ب/ل/ك الملتصقة وتنوين النصب): الاسم لا يُستبدل داخل كلمة أخرى مثل «عليه» أو «العليا»
  const AR = "\\u0621-\\u063F\\u0641-\\u065F\\u0671-\\u06D3", DG = "0-9\\u0660-\\u0669\\u06F0-\\u06F9";
  // first: الاسم الأول وحده يُستبدل بالاسم الكامل، فنقبل معه و/ل فقط (حتى لا يتبدل «تعويض فعلي»)
  function whole(v, first) {
    const t = v.trim(), cls = c => new RegExp("[" + DG + "]").test(c) ? DG : AR;
    const pre = first ? "(و?ل?)" : "((?:[وفبلك]{1,3})?)", end = first ? "" : "(?:\\u064Bا|ا\\u064B|[\\u064B-\\u0652])*";
    return new RegExp("(^|[^" + cls(t[0]) + "])" + pre + rx(t) + "(?=" + end + "(?![" + cls(t[t.length - 1]) + "]))", "g");
  }
  function vals() { const o = {}; for (const [k] of PH) { const e = $("#as_" + k); o[k] = e ? e.value.trim() : ""; } const c = $("#as_court"); o.court = c ? c.value.trim() : ""; const sd = $("#as_side"); o.side = isC(A.kind) && A.kind !== "c_atab" && sd ? sd.value : ""; return o; }
  function redact(text, v, kind) {
    let t = String(text || "");
    for (const [k, ph] of phFor(kind)) if (v[k] && v[k].trim().length >= 2) t = t.replace(whole(v[k]), "$1$2" + ph);
    for (const [k, ph] of phFor(kind).filter(p => p[0] === "cn" || p[0] === "on")) { const f = (v[k] || "").split(/\s+/)[0]; if (f && f.length >= 3) t = t.replace(whole(f, true), "$1$2" + ph); }
    return t;
  }
  function restore(s, v, kind) { let t = isC(kind) ? canonC(s, kind) : canon(s); for (const [k, ph] of phFor(kind)) t = t.split(ph).join(v[k] || "[يُكمل]"); return t; }
  const restoreAll = (o, v, kind) => typeof o === "string" ? restore(o, v, kind) : Array.isArray(o) ? o.map(x => restoreAll(x, v, kind)) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, x]) => [k, restoreAll(x, v, kind)])) : o;
  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  /* ---------- الاتصال بالخادم ---------- */
  async function quota() {
    if (!E.sb) return null;
    const { data, error } = await E.sb.rpc("assist_quota");
    return error ? null : data;
  }
  // محاولة ثانية تلقائية مرة وحدة إذا انقطع الاتصال أو تعثّر الخادم (الطلب الفاشل لا يُحسب من الرصيد)
  // موافقة صريحة لمرة واحدة قبل أول إرسال إلى مزوّد الذكاء الاصطناعي (شرط آبل 5.1.2(i))
  const AI_OK = "qd_ai_ok_v1";
  function aiConsent() {
    try { if (localStorage.getItem(AI_OK) === "1") return Promise.resolve(true); } catch (e) {}
    return new Promise(res => {
      const d = document.createElement("div");
      d.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(27,42,65,.92);display:flex;align-items:center;justify-content:center;padding:16px";
      d.innerHTML = `<div class="card" style="max-width:480px;width:100%;display:grid;gap:14px;background:var(--card,#fff)"><h2 style="margin:0">موافقة لمرة واحدة</h2>
        <p class="sm" style="margin:0;line-height:1.9">لإعداد الإجابة يُرسل طلبك (النص، وأي صورة أو ملف ترفقه) إلى Anthropic، مزوّد الذكاء الاصطناعي. ما تكتبه في خانات الأطراف من أسماء وبيانات يبقى على جهازك ولا يُرسل، ولا يحفظ «قضيتي» نص طلبك. <a href="privacy.html" target="_blank" rel="noopener" style="color:var(--warn)">التفاصيل</a></p>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn acc" data-ai="1">موافق</button><button class="btn ghost" data-ai="0">ليس الآن</button></div></div>`;
      document.body.appendChild(d);
      d.onclick = e => { const b = e.target.closest("[data-ai]"); if (!b) return; const ok = b.dataset.ai === "1"; if (ok) { try { localStorage.setItem(AI_OK, "1"); } catch (_) {} } d.remove(); res(ok); };
    });
  }
  // الإبلاغ عن إجابة غير لائقة (شرط جوجل للمحتوى المولَّد بالذكاء الاصطناعي). يُرسل نوع الطلب ومقتطفاً من الإجابة بالرموز، بلا بيانات الموكل
  function addReport(box) {
    if (!box || box.querySelector(".asst-rep")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "lnk asst-rep sm"; b.style.cssText = "justify-self:start;color:var(--mute);background:none;border:0;padding:4px 0;cursor:pointer;text-decoration:underline";
    b.textContent = "الإبلاغ عن الإجابة";
    b.onclick = () => {
      if (box.querySelector(".asst-rp")) return;
      const p = document.createElement("div"); p.className = "asst-rp qchips"; p.style.cssText = "align-items:center";
      p.innerHTML = `<span class="sm mute">ما المشكلة؟</span>` + ["محتوى غير لائق", "معلومة خاطئة", "غير ذلك"].map(r => `<button type="button">${r}</button>`).join("");
      p.onclick = async e => {
        const c = e.target.closest("button"); if (!c) return;
        const law = !!document.querySelector("#as_kt"); // صفحة المحامي: الإجابة المعروضة فيها أسماء حقيقية، فنرسل نسخة الرموز فقط
        const inStudy = !!box.closest("#as_study"); const ex = String(law && !inStudy ? (box.closest("#as_out") ? A.out || "" : "") : box.innerText || "").slice(0, 800);
        p.querySelectorAll("button").forEach(x => x.disabled = true);
        const { error } = await E.sb.rpc("assist_report", { p_kind: String(inStudy ? "study" : A.kind || "student"), p_reason: c.textContent, p_excerpt: ex });
        p.innerHTML = `<span class="sm mute">${error ? (/rate_limited/.test(error.message) ? "وصلت حد البلاغات اليوم" : "تعذّر الإرسال، حاول مرة أخرى") : "وصل بلاغك، شكراً لك"}</span>`;
      };
      b.after(p);
    };
    box.appendChild(b);
  }
  if (typeof MutationObserver === "function") new MutationObserver(() => document.querySelectorAll(".asst-out").forEach(addReport)).observe(document.documentElement, { childList: true, subtree: true });
  async function call(body) {
    if (!(await aiConsent())) throw new Error("لاستخدام المساعد تحتاج الموافقة على إرسال طلبك إلى مزوّد الذكاء الاصطناعي.");
    try { return await call1(body); }
    catch (e) { if (!e.retry) throw e; await new Promise(r => setTimeout(r, e.retry)); return await call1(body); }
  }
  async function call1(body) {
    const { data: { session } } = await E.sb.auth.getSession();
    if (!session) throw new Error(ERR.auth);
    let r;
    try { r = await fetch(E.url + "/functions/v1/" + (body.mode === "study" ? "assist-study" : isC(body.kind) ? "assist-contract" : "assist"), { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token, apikey: E.key }, body: JSON.stringify(CR() && CR().pay() ? { ...body, pay: true } : body) }); }
    catch (e) { const x = new Error("تعذّر الاتصال بالمساعد. تحقق من الإنترنت وحاول."); if (navigator.onLine !== false) x.retry = 2500; throw x; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok && ["api", "error", "busy"].includes(j.error) || r.status >= 520 || (r.status === 503 && !j.error)) { const x = new Error(ERR[j.error] || "تعذّر الاتصال بالمساعد. حاول مرة أخرى بعد قليل."); x.retry = j.error === "busy" ? 6000 : 2500; throw x; }
    if (j.error === "not_open") { const q = await quota(); if (q) A.q = q; }
    // انتهت الطلبات المجانية: في الموقع يُعرض الخصم من «رصيد قضيتي» (100 د.ع للطلب، والسعر يُقرأ من الإعدادات) أو إضافة رصيد. في نسخ المتاجر تبقى رسالة الحد فقط.
    if (r.status === 402 && ["limit", "credit_low", "credit_consent"].includes(j.error) && CR()) { await CR().refresh(); if (CR().blocked()) throw new Error(CR().line() || ERR.limit); }
    if (!r.ok || !j.ok) throw new Error((j.error === "not_open" && A.q ? closedTxt(A.q) : ERR[j.error]) || "تعذّر الاتصال بالمساعد. تحقق من الإنترنت وحاول.");
    if (j.quota) A.q = { ...(A.q || {}), ...j.quota };
    if (j.credit && CR()) CR().refresh();
    return j;
  }
  const CR = () => window.QCredit && QCredit.assist;   // «رصيد قضيتي»: الخصم لكل طلب بعد انتهاء المجاني (الموقع فقط)
  const crLine = q => q && q.open && q.limit < 100000 && !leftOf(q) && CR() ? CR().line() : "";
  const closedTxt = q => q.reason === "daily" ? "وصلت حد الاستخدام اليومي لحسابك، ويرجع يشتغل باجر." : q.role === "unverified" ? "تتفعل الميزة أول ما ترفع صورة هوية النقابة من «حسابي»." : q.role === "student" ? "مساعد الطالب يتفعل قريباً." : ERR.not_open;
  // الطالب: كم طلباً تجريبياً بقي، بسطر واحد. كل أدوات الطالب بالكلفة نفسها (طلب واحد) والخادم هو من يعدّ.
  const leftOf = q => Math.max(0, (+q.limit || 0) - (+q.used || 0));
  const stuLine = (q, pre) => !q ? "" : !q.open ? closedTxt(q) : q.limit >= 100000 ? "طلباتك بلا حد لحسابك." : leftOf(q) ? pre ? `بقي لك ${leftOf(q)} من ${q.limit} طلبات تجريبية` : `بقي ${leftOf(q)} من ${q.limit}. كل أداة تستهلك طلباً واحداً، وفتح «إجاباتي» لا يُحسب.` : `استخدمت طلباتك التجريبية كلها (${q.limit}). يمكنك مراجعة «إجاباتي» متى شئت.`;
  // لغير المشترك: يظهر أن المشترك له 30 (ليس في نسخ المتاجر)
  const subHint = q => q && q.sub === false && !(typeof STORE !== "undefined" && STORE) ? ` للمشترك ${q.sub_limit || 30} طلباً لمرة واحدة.` : "";
  const balTxt = q => !q ? "" : crLine(q) ? crLine(q) : q.role === "student" ? stuLine(q) : q.open ? (q.limit >= 100000 ? `استخدمت ${q.used} طلباً، بلا حد لحسابك.` : `استخدمت ${q.used} من ${q.limit} ${q.limit <= 10 ? "طلبات" : "طلباً"}.${subHint(q)}`) : closedTxt(q);
  function paintBal() {
    const e = $("#asBal"); if (e) e.textContent = balTxt(A.q);
    const off = A.q && (!A.q.open || (A.q.role === "student" && A.q.limit < 100000 && !leftOf(A.q) && !(CR() && CR().pay())));
    if (off) document.querySelectorAll(".asst-v .wb.live button.acc").forEach(b => { b.disabled = true; b.title = A.q.open ? ERR.limit : closedTxt(A.q); });
  }
  function busy(btn, on, label) { if (!btn) return; btn.disabled = on; btn.setAttribute("aria-busy", on ? "true" : "false"); if (label) btn.textContent = on ? "جارِ الإعداد…" : label; }
  // سطر تقدّم يتبدّل كل بضع ثوانٍ أثناء الانتظار، حتى يعرف المحامي أن العمل جارٍ
  function progress(el, steps) {
    if (!el) return () => {};
    let i = 0; const draw = () => { el.innerHTML = `<div class="as-prog" role="status" aria-live="polite"><span class="as-dot"></span>${esc(steps[Math.min(i, steps.length - 1)])}</div>`; };
    draw(); const t = setInterval(() => { i++; if (i < steps.length) draw(); }, 4500);
    if (!document.getElementById("asProgCss")) { const st = document.createElement("style"); st.id = "asProgCss"; st.textContent = ".as-prog{display:flex;align-items:center;gap:10px;padding:14px;border-radius:14px;background:var(--soft);font-size:15px;color:var(--ink)}.as-dot{width:12px;height:12px;border-radius:50%;background:var(--gold);flex:none;animation:asP 1s ease-in-out infinite alternate}@keyframes asP{from{opacity:.3;transform:scale(.7)}to{opacity:1;transform:scale(1)}}@media (prefers-reduced-motion:reduce){.as-dot{animation:none}}"; document.head.appendChild(st); }
    return () => clearInterval(t);
  }
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#+\s*(.+)$/gm, "<b>$1</b>").replace(/\n/g, "<br>"); }

  /* ---------- ملف الوورد (يُبنى على الجهاز) ---------- */
  const X = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // OOXML element order matters (Word ignores misplaced rtl/bidi): pPr = bidi, spacing, ind, jc; rPr = rFonts, b, bCs, sz, szCs, rtl, lang.
  const RPR = o => `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/>${o.b ? "<w:b/><w:bCs/>" : ""}<w:sz w:val="${o.sz || 28}"/><w:szCs w:val="${o.sz || 28}"/><w:rtl/><w:lang w:val="ar-IQ" w:bidi="ar-IQ"/></w:rPr>`;
  const para = (t, o = {}) => `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="${o.after ?? 120}" w:line="360" w:lineRule="auto"/>${o.ind ? '<w:ind w:firstLine="567"/>' : ""}<w:jc w:val="${o.c ? "center" : "both"}"/>${RPR(o)}</w:pPr><w:r>${RPR(o)}<w:t xml:space="preserve">${X(t)}</w:t></w:r></w:p>`;
  const live = (name, lab) => /^(شركة|مصرف|بنك|دائرة|وزارة|مديرية|هيئة|مؤسسة|جامعة|مكتب)\s/.test(String(name || "").trim()) ? " - عنوانها " : /ة$/.test(lab) ? " - تسكن " : " - يسكن ";
  const ORD = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر", "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر", "السادس عشر", "السابع عشر", "الثامن عشر", "التاسع عشر", "العشرون", "الحادي والعشرون", "الثاني والعشرون", "الثالث والعشرون", "الرابع والعشرون", "الخامس والعشرون"];
  const clauseText = x => String(x || "").replace(/^\s*(?:البند\s+[^:：\-–]{2,20}[:：\-–]|\d+\s*[\-–.)])\s*/, "");
  const clauses = d => (d.clauses || []).filter(x => String(x).trim()).map((x, i) => `البند ${ORD[i] || i + 1}: ${clauseText(x)}`);
  // العقد: العنوان، التاريخ والمكان، الطرفان، التمهيد، البنود، التواقيع
  function contractLines(d, v, kind) {
    const [, label, p1, p2] = cOf(kind), atab = kind === "c_atab";
    const n2 = atab ? v.lw : v.on;
    const who = (name, lab, job, ad, id, ph) => `${lab}: ${name || "[يُكمل]"}${job ? " - " + job : ""}${ad ? " - العنوان: " + ad : ""}${id ? " - رقم الهوية " + id : ""}${ph ? " - هاتف " + ph : ""}`;
    const b = [], now = new Date(v.date || Date.now()), title = d.title || (kind === "c_other" ? "عقد" : label);
    b.push([title, { b: 1, c: 1, sz: 32, after: 240 }]);
    b.push([`إنه في يوم ${now.toLocaleDateString("ar-IQ", { weekday: "long" })} الموافق ${now.toLocaleDateString("ar-IQ-u-nu-latn")}${v.court ? "، وفي " + v.court : ""}، تم الاتفاق بين كل من:`, {}]);
    b.push([who(v.cn, `الطرف الأول (${p1})`, v.cjob, v.cad, v.cid, v.cph), { b: 1 }]);
    b.push([who(n2, `الطرف الثاني (${p2})`, "", atab ? "" : v.oad, atab ? "" : v.oid, atab ? "" : v.oph), { b: 1, after: 200 }]);
    if (d.preamble) b.push([d.preamble, { j: 1, ind: 1 }]);
    clauses(d).forEach(x => b.push([x, { j: 1, ind: 1 }]));
    for (const [n, lab] of [[v.cn, `الطرف الأول (${p1})`], [n2, `الطرف الثاني (${p2})`]]) { b.push([`${lab}: ${n || "[يُكمل]"}`, { b: 1, after: 60 }]); b.push(["التوقيع:", { after: 240 }]); }
    if (!atab) { b.push(["الشاهد الأول (الاسم والتوقيع):", { after: 240 }]); b.push(["الشاهد الثاني (الاسم والتوقيع):", { after: 240 }]); if (kind === "c_qard") b.push(["الكفيل (إن وُجد) الاسم والتوقيع:", { after: 240 }]); if (v.lw && !/^self/.test(v.side || "")) b.push([`نظَّم العقد المحامي: ${v.lw}${v.side === "p1" ? "، وكيل الطرف الأول" : v.side === "p2" ? "، وكيل الطرف الثاني" : ""}`, {}]); }
    return b;
  }
  function docLines(d, v, kind) {
    if (isC(kind)) return contractLines(d, v, kind);
    const lab = x => String(x || "").replace(/[^\u0600-\u06FF ]/g, "").trim().slice(0, 30);
    const [p1, p2] = [lab(d.plaintiff_label) || (PARTY[kind] || ["المدعي"])[0], lab(d.defendant_label) || (PARTY[kind] || [, "المدعى عليه"])[1]];
    const court = (v.court || d.court || "").replace(/^(السيد\s+)?(قاضي\s+)?/, "");
    const b = [], para = (t, o = {}) => [t, o];
    b.push(para(`إلى/ ${court}`, { b: 1, sz: 32 }));
    if (d.via && String(d.via).trim()) b.push(para(`بواسطة/ ${String(d.via).replace(/^بواسطة\s*\/?\s*/, "")}`, { b: 1 }));
    if (d.title) b.push(para(d.title, { b: 1, c: 1, sz: 32, after: 240 }));
    b.push(para(`${p1}/ ${v.cn}${v.cjob ? " - " + v.cjob : ""}${v.cad ? live(v.cn, p1) + v.cad : ""}${v.cid ? " - رقم الهوية " + v.cid : ""}${v.cph ? " - هاتف " + v.cph : ""}`));
    if (v.lw) b.push(para(`${/ة$/.test(p1) ? "وكيلها" : "وكيله"} المحامي/ ${v.lw}`));
    b.push(para(`${p2}/ ${v.on}${v.oad ? live(v.on, p2) + v.oad : ""}`));
    if (d.subject) b.push(para(`الموضوع/ ${d.subject}`, { b: 1, after: 200 }));
    const sec = (h, a) => { if (!a || !a.length) return; if (h) b.push(para(h, { b: 1, after: 60 })); a.forEach(x => b.push(para(x, { j: 1, ind: 1 }))); };
    sec("", d.facts); sec("", d.grounds); sec("", d.basis); sec("", d.requests);
    b.push(para("مع التقدير", { b: 1, c: 1, after: 240 }));
    b.push(para(v.lw ? `المحامي الوكيل/ ${v.lw}` : `${p1}`)); b.push(para("التوقيع:")); b.push(para(`التاريخ: ${new Date().toLocaleDateString("ar-IQ-u-nu-latn")}`));
    return b;
  }
  const plainText = (d, v, kind) => docLines(d, v, kind).map(l => l[0]).join("\n\n");
  function docxXml(d, v, kind) {
    const b = docLines(d, v, kind).map(([t, o]) => para(t, o));
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${b.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>`;
  }
  async function docxBlob(d, v, kind) {
    const t = s => new Blob([s], { type: "text/xml" });
    return window.QDocs._zip([
      { path: "[Content_Types].xml", blob: t('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>') },
      { path: "_rels/.rels", blob: t('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>') },
      { path: "word/document.xml", blob: t(docxXml(d, v, kind)) },
      { path: "word/_rels/document.xml.rels", blob: t('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>') },
      { path: "word/styles.xml", blob: t('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="28"/><w:szCs w:val="28"/><w:rtl/><w:lang w:val="ar-IQ" w:bidi="ar-IQ"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:bidi/><w:spacing w:after="120" w:line="360" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:bidi/><w:jc w:val="both"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:rtl/></w:rPr></w:style></w:styles>') },
      { path: "word/settings.xml", blob: t('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="720"/><w:themeFontLang w:val="en-US" w:bidi="ar-IQ"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>') },
    ]).then(z => new Blob([z], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  }
  function save(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

  /* ---------- مسوداتي: على الجهاز فقط ---------- */
  // مخزن على الجهاز لكل مستخدم: «مسوداتي» للمحامي (qd_drafts_) و«إجاباتي» للطالب (qd_stu_)، آخر 20 فقط
  const store = pre => ({
    key() { const u = E.S && E.S.user && E.S.user.id; return u ? pre + u : ""; },
    all() { const k = this.key(); if (!k) return []; try { const a = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
    write(a) { const k = this.key(); if (!k) return; for (const n of [20, 10, 3]) { try { localStorage.setItem(k, JSON.stringify(a.slice(0, n))); return; } catch (e) {} } },
    put(x) { this.write([x, ...this.all().filter(y => y.id !== x.id)]); },
    upd(id, f) { const a = this.all(), i = a.findIndex(y => y.id === id); if (i < 0) return; a[i] = f(a[i]); this.write(a); },
    del(id) { this.write(this.all().filter(y => y.id !== id)); },
  });
  const DR = store("qd_drafts_"), SR = store("qd_stu_");
  const kindLabel = (k, kt) => k === "other" || k === "c_other" ? (String(kt || "").trim() || (k === "c_other" ? "عقد" : "وثيقة")) : isC(k) ? cOf(k)[1] : (KINDS.find(x => x[0] === k) || [, "وثيقة"])[1];
  const fDay = t => new Date(t).toLocaleDateString("ar-IQ-u-nu-latn", { day: "numeric", month: "long", year: "numeric" });
  function keepDraft(unsent) {
    const v = { ...vals(), side: A.dside, date: A.ddate }, kind = A.dkind, kt = A.dkt || "", kl = kindLabel(kind, kt);
    DR.put({ id: A.doc, t: Date.now(), kind, kt, title: kl + (v.cn ? " - " + v.cn : ""), c: A.caseId || null, d: restoreAll(A.out, v, kind), v, u: unsent || [] });
    paintDrafts();
  }
  function preview(d) {
    const sec = (h, a) => a && a.length ? `${h ? `<div class="lk">${h}</div>` : ""}${a.map(x => `<p style="margin:0 0 6px;line-height:1.9">${esc(x)}</p>`).join("")}` : "";
    return `<details><summary class="sm" style="cursor:pointer">معاينة النص</summary><div style="display:grid;gap:8px;margin-top:8px">
        ${d.court ? `<div><b>المحكمة:</b> ${esc(d.court)}</div>` : ""}${d.via ? `<div><b>بواسطة:</b> ${esc(d.via)}</div>` : ""}${d.subject ? `<div><b>الموضوع:</b> ${esc(d.subject)}</div>` : ""}
        ${sec("", d.facts)}${sec("", d.grounds)}${sec("", d.basis)}${sec("", d.requests)}${d.clauses ? sec("", [d.preamble, ...clauses(d)].filter(Boolean)) : ""}</div></details>`;
  }
  const dateNote = k => isC(k) ? `<p class="sm mute" style="margin:0">التاريخ المكتوب هو تاريخ إعداد المسودة. عدّله إلى يوم التوقيع قبل الطباعة.</p>` : "";
  const gapsOf = d => (JSON.stringify(d).match(/\[يُ?كمل\]/g) || []).length;
  async function copyTxt(t) { try { await navigator.clipboard.writeText(t); tst("تم النسخ ✓"); } catch (e) { let ok = false; try { const a = document.createElement("textarea"); a.value = t; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); ok = document.execCommand("copy"); a.remove(); } catch (e2) {} tst(ok ? "تم النسخ ✓" : "تعذّر النسخ"); } }
  // يعرض مسودة محفوظة دون أي اتصال بالخادم ودون أن تُحسب من الطلبات
  function showSaved(id, box, onDel) {
    const x = DR.all().find(y => y.id === id); if (!box) return;
    if (!x) { box.innerHTML = `<p class="sm mute">المسودة غير موجودة على هذا الجهاز.</p>`; return; }
    const g = gapsOf(x.d), name = x.title + ".docx";
    box.innerHTML = `<div class="asst-out" style="display:grid;gap:10px">
      <div class="asst-file">${IC}<span>${esc(name)}</span><button type="button" class="btn ghost" data-dr="dl">تنزيل</button></div>
      <p class="sm mute" style="margin:0">مسودة محفوظة على هذا الجهاز · ${esc(fDay(x.t))}</p>
      ${g ? `<p class="sm" style="color:var(--warn)">في الوثيقة ${g} مكان مكتوب فيه [يُكمل] لمعلومة لم تُذكر. أكملها في ملف الوورد قبل الطباعة.</p>` : ""}
      ${x.u && x.u.length ? `<p class="sm" style="color:var(--warn)">انتبه: المسودة تذكر رقم مادة لم يُرسل نصها للمساعد (${x.u.map(esc).join("، ")}). تحقق منها قبل التقديم.</p>` : ""}
      ${dateNote(x.kind)}
      ${preview(x.d)}
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" data-dr="cp">نسخ النص</button><button type="button" class="btn line" data-dr="del">حذف المسودة</button></div></div>`;
    box.querySelector('[data-dr="dl"]').onclick = async () => { try { save(await docxBlob(x.d, x.v, x.kind), name); } catch (e) { tst("تعذّر إنشاء الملف"); } };
    box.querySelector('[data-dr="cp"]').onclick = () => copyTxt(plainText(x.d, x.v, x.kind));
    const del = box.querySelector('[data-dr="del"]');
    del.onclick = () => { if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.textContent = "متأكد؟ اضغط مرة أخرى"; return; } DR.del(x.id); tst("حُذفت المسودة"); box.innerHTML = ""; paintDrafts(); if (onDel) onDel(); };
  }
  function paintDrafts() {
    const el = $("#as_drafts"); if (!el) return;
    const l = DR.all(); if (!l.length) { el.innerHTML = ""; return; }
    const open = el.querySelector("details") && el.querySelector("details").open;
    el.innerHTML = `<details class="asst-drafts"${open ? " open" : ""}><summary><b>مسوداتي</b> <span class="sm mute">(${l.length})</span></summary>
      <p class="sm mute" style="margin:6px 0 8px">آخر 20 مسودة تُحفظ على هذا الجهاز فقط، ولا تُرفع إلى خوادم «قضيتي». فتحها لا يُحسب من طلباتك.</p>
      <div class="dr-list">${l.map(x => `<button type="button" class="dr-row" data-id="${esc(x.id)}"><span>${esc(x.title)}</span><small>${esc(fDay(x.t))}</small></button>`).join("")}</div></details>`;
    el.querySelectorAll(".dr-row").forEach(b => b.onclick = () => { showSaved(b.dataset.id, $("#as_out")); const o = $("#as_out"); if (o && o.scrollIntoView) o.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }
  const drafts = {
    list(env, caseId) { if (env) E = env; return DR.all().filter(x => !caseId || x.c === caseId).map(x => ({ id: x.id, t: x.t, title: x.title, c: x.c })); },
    show(env, id, box, onDel) { if (env) E = env; showSaved(id, box, onDel); },
    delCase(env, caseId) { if (env) E = env; if (caseId) DR.write(DR.all().filter(x => x.c !== caseId)); },
    wipe(env) { if (env) E = env; for (const k of [DR.key(), CS.key()]) if (k) try { localStorage.removeItem(k); } catch (e) {} },
  };
  if (!document.getElementById("asDrCss")) { const st = document.createElement("style"); st.id = "asDrCss"; st.textContent = ".asst-drafts{margin:0 0 14px;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:var(--card)}.asst-drafts summary{cursor:pointer;min-height:32px;display:flex;align-items:center;gap:6px}.dr-list{display:grid;gap:6px}.dr-row{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:44px;padding:8px 12px;border:0;border-radius:12px;background:var(--soft);color:var(--ink);font:inherit;font-size:14px;text-align:start;cursor:pointer}.dr-row span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.dr-row small{flex:none;color:var(--mute);font-size:12.5px}"; document.head.appendChild(st); }

  /* ---------- دراسة حالة (المحامي والمكتب): المحادثة على الجهاز فقط ---------- */
  const CS = store("qd_cs_");
  const C = { cur: null };
  const DIG = "[0-9\\u0660-\\u0669\\u06F0-\\u06F9]";
  const RXN = [[/\b[A-Z]\d{7,8}\b/g, ""], [new RegExp("(^|(?!" + DIG + ")[^])(?:(?:\\+|00)?(?:964|٩٦٤)[ -]?)?[0٠]?[7٧]" + DIG + "{2}[ -]?" + DIG + "{3}[ -]?" + DIG + "{4}(?!" + DIG + ")", "g"), "$1"],
    [new RegExp("((?:هوي[ةه]|البطاقة الوطنية|بطاقته الوطنية|بطاقتها الوطنية|جواز(?: السفر)?)[^0-9\\u0660-\\u0669\\n]{0,20}?)" + DIG + "{5,}", "g"), "$1"], [new RegExp("(^|(?!" + DIG + ")[^])" + DIG + "{11,}(?!" + DIG + ")", "g"), "$1"]];
  const noNums = s => RXN.reduce((t, [r, keep]) => t.replace(r, (keep || "") + "[رقم محجوب]"), String(s || ""));
  const studyText = o => [o.answer, ...(o.points || []), ...(o.steps || [])].filter(Boolean).join("\n").slice(0, 2500);
  function studyCss() {
    if (document.getElementById("asCsCss")) return;
    const st = document.createElement("style"); st.id = "asCsCss";
    st.textContent = "#as_side_l[hidden],#as_doc_clear[hidden]{display:none}.as-form{display:contents}.as-form[hidden]{display:none}#as_study{display:grid;gap:10px}#as_study[hidden]{display:none}#as_grp button{white-space:nowrap;padding-inline:6px;font-size:14px}.cs-q{justify-self:start;max-width:90%;padding:10px 14px;border-radius:16px;background:var(--soft);line-height:1.8;font-size:14.5px;white-space:pre-wrap;overflow-wrap:anywhere}.cs-sec{display:grid;gap:6px;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:var(--card)}.cs-sec>b{color:var(--warn)}.cs-sec ul{margin:0;padding-inline-start:18px;line-height:1.85;font-size:14.5px}.cs-sec p{margin:0;line-height:1.85;font-size:14.5px;white-space:pre-wrap}.cs-file{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:12px;background:var(--soft);line-height:1.7;font-size:14px}.cs-file .btn{flex:none}.cs-art summary{cursor:pointer;min-height:36px;line-height:36px;font-size:14px;font-weight:600}.cs-art div{white-space:pre-wrap;line-height:1.9;font-size:13.5px}";
    document.head.appendChild(st);
  }
  function csAnswer(t) {
    const o = t.out || {}, ul = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
    const sec = (h, b) => `<div class="cs-sec">${h ? `<b>${h}</b>` : ""}${b}</div>`;
    const file = f => `<div class="cs-file"><span><b>${esc(f.title)}</b>${f.note ? `<br><span class="sm mute">${esc(f.note)}</span>` : ""}</span>${f.kind && f.kind !== "other" && KINDS.some(k => k[0] === f.kind) ? `<button type="button" class="btn ghost" data-make="${esc(f.kind)}">حضّرها</button>` : ""}</div>`;
    return `<div class="asst-out">${o.answer ? sec("", `<p>${esc(o.answer)}</p>`) : ""}
      ${o.points && o.points.length ? sec("حيثيات الحالة", ul(o.points)) : ""}
      ${o.steps && o.steps.length ? sec("آلية الحل", ul(o.steps)) : ""}
      ${o.filings && o.filings.length ? sec("ما يمكنك تقديمه", o.filings.map(file).join("")) : ""}
      ${o.ask && o.ask.length ? sec("أسئلة تغيّر الجواب", ul(o.ask)) : ""}
      ${t.unsent && t.unsent.length ? `<p class="sm" style="color:var(--warn)">انتبه: ذُكر رقم مادة لم يُقابَل بنصها من المكتبة (${t.unsent.map(esc).join("، ")}). تحقق منها.</p>` : ""}
      ${t.articles && t.articles.length ? sec(o.general ? "مواد من المكتبة قد تنطبق" : "المواد المعتمدة", t.articles.map(a => `<details class="cs-art"><summary>${esc(a.label)} · ${esc(String(a.law).split(" رقم")[0])}</summary><div>${esc(a.body)}</div></details>`).join("")) : ""}</div>`;
  }
  function csSave() { if (C.cur && C.cur.turns.length) CS.put(C.cur); }
  function csPaint() {
    const box = $("#as_study"); if (!box) return;
    const c = C.cur;
    if (!c || !c.turns.length) {
      box.innerHTML = `<label class="lk" for="cs_t">اشرح الحالة</label>
        <textarea id="cs_t" rows="7" maxlength="4000" placeholder="مثال: موكلتي تركها زوجها منذ ثمانية أشهر بلا نفقة، ولها منه طفلان… (تستطيع استخدام مايك الكيبورد للكتابة بصوتك)"></textarea>
        <p class="sm mute" style="margin:0">لا تكتب أسماء ولا عناوين ولا ما يدل على شخص بعينه. تُحجب أرقام الهواتف والهويات قبل الإرسال، أما الأسماء فلا تُحجب.</p>
        <div id="cs_att"></div>
        <button class="btn acc" type="button" id="cs_go">ادرس الحالة</button><div id="cs_out" aria-live="polite"></div>`;
      $("#cs_go").onclick = () => csAsk($("#cs_t"), $("#cs_go"), "ادرس الحالة");
    } else {
      box.innerHTML = c.turns.map(t => `<div class="cs-q">${esc(t.q)}</div>${csDoc(t)}${csAnswer(t)}`).join("") +
        `<textarea id="cs_f" rows="2" maxlength="1500" placeholder="اسأل سؤالاً لاحقاً عن الحالة نفسها…" aria-label="سؤال لاحق"></textarea>
        <div id="cs_att"></div>
        <button class="btn acc" type="button" id="cs_send">إرسال</button><div id="cs_out" aria-live="polite"></div>
        <p class="sm mute" style="margin:0;text-align:center">كل جواب من المواضيع الجاهزة يُحسب طلباً واحداً من طلباتك</p>
        <button type="button" class="btn ghost" id="cs_new">حالة جديدة</button>`;
      $("#cs_send").onclick = () => csAsk($("#cs_f"), $("#cs_send"), "إرسال");
      $("#cs_new").onclick = () => { C.cur = null; csPaint(); };
      box.querySelectorAll("[data-make]").forEach(b => b.onclick = () => csMake(b.dataset.make));
    }
    C.att = null;
    const slot = $("#cs_att");
    if (slot) attachReady().then(ok => { if (ok && slot.isConnected) C.att = QAttach.mount(slot, tst); });
    csList(); paintBal();
  }
  // ملف المرفقات يُحمَّل عند فتح «دراسة حالة» فقط
  let attP = null;
  function attachReady() {
    if (window.QAttach) return Promise.resolve(true);
    return attP || (attP = new Promise(res => { const s = document.createElement("script"); s.src = "attach.js?v=1"; s.onload = () => res(!!window.QAttach); s.onerror = () => { attP = null; s.remove(); res(false); }; document.head.appendChild(s); }));
  }
  // ما قرأه المساعد من المستند: خارج صندوق الجواب حتى لا يدخل في مقتطف البلاغ
  const csDoc = t => t.doc && t.doc.length ? `<div class="cs-sec"><b>ما قرأته من المستند</b><ul>${t.doc.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="sm mute">طابقه مع الأصل، وخصوصاً التواريخ والمبالغ.</p></div>` : "";
  async function csAsk(input, btn, label) {
    const q = noNums(input.value.trim()), out = $("#cs_out");
    const att = C.att;
    if (att && att.busy()) return tst("انتظر حتى يجهز المرفق");
    if (q.length < (C.cur ? 3 : 15)) { tst(C.cur ? "اكتب سؤالك أولاً" : att && att.has() ? "اكتب سطراً: من موكلك وماذا تريد" : "اشرح الحالة أولاً"); return input.focus(); }
    const c = C.cur || { id: rid(), t: Date.now(), turns: [] };
    const last = c.turns[c.turns.length - 1];
    busy(btn, true, label);
    const file = att && att.has() ? att.value() : null;
    const prev = c.turns.flatMap(t => t.doc || []).join("\n").slice(0, 3000);
    const prog = progress(out, [...(file ? ["يقرأ المستند…"] : []), "يقرأ الحالة…", "يجمع المواد القانونية المناسبة…", "يدرس الحالة…", "يراجع الصياغة…"]);
    try {
      const j = await call({ mode: "study", text: q, doc_ref: c.id, history: c.turns.slice(-4).map(t => ({ q: t.q, a: studyText(t.out) })), prev_articles: last ? (last.articles || []).map(a => ({ law: a.law, label: a.label })) : [], ...(file ? { images: file.images, doc_text: noNums(file.text) } : {}), ...(prev ? { doc_prev: prev } : {}) });
      if (j.unreadable) {
        prog(); busy(btn, false, label); paintBal();
        if (out) out.innerHTML = `<div class="cs-sec"><b>تعذّرت قراءة المستند بوضوح</b><p>صوّره من جديد بإضاءة أفضل وأرفقه. لم يُحسب من طلباتك.</p></div>`;
        return;
      }
      if (j.uncovered) {
        prog(); busy(btn, false, label); paintBal();
        if (out) out.innerHTML = `<div class="cs-sec"><b>${j.followup ? "لا يوجد جواب مراجَع على هذا السؤال بعد" : "هذا الموضوع غير مغطّى بعد"}</b><p>لم يُحسب من طلباتك.</p><p class="sm mute">المغطّى حالياً: ${(j.covered || []).map(esc).join("، ")}.</p></div>`;
        return;
      }
      prog(); c.turns.push({ q, out: j.out, articles: j.articles || [], unsent: j.unsent || [], ...(j.doc && j.doc.length ? { doc: j.doc } : {}) }); c.t = Date.now(); c.title = c.turns[0].q.replace(/\s+/g, " ").slice(0, 60);
      C.cur = c; csSave(); paintBal();
      if ($("#as_study")) { csPaint(); const all = document.querySelectorAll("#as_study .cs-q"); const el = all[all.length - 1]; if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" }); }
    } catch (e) { prog(); if (out) out.innerHTML = `<p class="sm" style="color:var(--warn)">${esc(e.message)}</p>`; busy(btn, false, label); paintBal(); }
  }
  // «حضّرها»: يفتح الصياغة بنوعها والوقائع معبّأة من الحالة، دون طلب جديد حتى يضغط المحامي الإنشاء
  function csMake(kind) {
    const facts = C.cur.turns.map(t => [t.q, ...(t.doc || [])].join("\n")).join("\n").slice(0, 4000);
    const b = document.querySelector('#as_grp button[data-g="suit"]'); if (b) b.click();
    A.kind = kind; A.last.suit = kind; const s = $("#as_kind"); if (s) s.value = kind; paintKind();
    const t = $("#as_txt"); if (t) t.value = (A.pre || "") + facts;
    tst("عُبّئت الوقائع من دراسة الحالة. راجعها وأكمل البيانات.");
    if (s && s.scrollIntoView) s.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function csList() {
    const el = $("#as_cases"); if (!el) return;
    const l = CS.all(); if (!l.length) { el.innerHTML = ""; return; }
    const open = el.querySelector("details") && el.querySelector("details").open;
    el.innerHTML = `<details class="asst-drafts"${open ? " open" : ""}><summary><b>حالاتي</b> <span class="sm mute">(${l.length}) محفوظة على هذا الجهاز فقط</span></summary>
      <div class="dr-list" style="margin-top:8px">${l.map(x => `<div style="display:flex;gap:6px"><button type="button" class="dr-row" data-id="${esc(x.id)}"><span>${esc(x.title)}</span><small>${esc(fDay(x.t))}</small></button><button type="button" class="btn line" data-del="${esc(x.id)}">حذف</button></div>`).join("")}</div></details>`;
    el.querySelectorAll("[data-id]").forEach(b => b.onclick = () => { C.cur = CS.all().find(x => x.id === b.dataset.id) || null; csPaint(); $("#as_study").scrollIntoView({ behavior: "smooth", block: "start" }); });
    el.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "متأكد؟"; return; } CS.del(b.dataset.del); if (C.cur && C.cur.id === b.dataset.del) C.cur = null; csPaint(); });
  }
  function csShow(on) {
    $("#as_form").hidden = on; $("#as_study").hidden = !on;
    const pv = document.querySelector(".asst-priv summary"), pb = document.querySelector(".asst-priv p");
    if (pv && pb) { if (!pv.dataset.o) { pv.dataset.o = pv.textContent; pb.dataset.o = pb.textContent; }
      pv.textContent = on ? "يُرسل ما تكتبه وترفقه إلى Anthropic، ولا تُحجب الأسماء من نفسها. التفاصيل" : pv.dataset.o;
      pb.textContent = on ? "في «دراسة حالة» لا توجد خانات أسماء، فيُرسل ما تكتبه إلى مزوّد الذكاء الاصطناعي (Anthropic) بعد حجب أرقام الهواتف والهويات وجوازات السفر فقط. لا تكتب أسماء ولا عناوين ولا ما يدل على شخص بعينه. وللمستند المرفق تفصيل تحت زر الإرفاق. لا يحفظ «قضيتي» نص الحالة على خوادمه، و«حالاتي» تُحفظ على جهازك." : pb.dataset.o; }
    const d = $("#as_drafts"), l = $("#as_cases"); if (d) d.hidden = on; if (l) l.hidden = !on;
    const p = $("#as_intro"); if (p) p.textContent = on ? "اشرح الحالة، فيبيّن لك المساعد حيثياتها وآلية حلها وما يمكنك تقديمه." : "اشرح ما تحتاجه، ويجهز لك مسودة العريضة أو الطلب أو العقد بملف وورد. راجعها وعدّلها قبل التوقيع.";
    if (on) { if (C.cur && !CS.all().some(x => x.id === C.cur.id)) C.cur = null; csPaint(); }
  }

  /* ---------- المحامي ---------- */
  function lawyerView(ctx) {
    E = ctx.env || {};
    studyCss(); C.cur = null;
    const isOrg = ctx.org, pre = ctx.prefill || null;
    A.caseId = pre && pre.caseId || null; A.pre = "";
    if (isC(A.kind)) A.kind = "nafaqa";
    A.last = { suit: A.kind, contract: A.lastContract || "c_atab" };
    if (pre && /^(مدعى عليه|مستأنف عليه)$/.test(pre.role || "")) A.kind = "jawabiya";
    else if (pre) { const t = (pre.title || "") + " " + (pre.ct || ""); const M = [[/تخلي/, "takhliya"], [/نفق/, "nafaqa"], [/تفريق|طلاق/, "tafreeq"], [/حضان|ضم/, "hadana"], [/مشاهد|اصطحاب/, "mushahada"], [/مهر/, "mahr"], [/مطاوع/, "taa"], [/شيوع/, "izala"], [/منع معارض/, "manea"]].find(([r]) => r.test(t)); A.kind = M ? M[1] : /مدني|تجاري|عقار|عمل/.test(pre.ct || "") ? "civil" : "other"; }
    const REQ = ["cn", "on", "lw"], phIn = ([k, , l]) => `<input id="as_${k}" placeholder="${l}" aria-label="${l}" autocomplete="off" ${/^(cid|cph|oid|oph)$/.test(k) ? 'inputmode="numeric" dir="ltr"' : ""}>`;
    $("#view").innerHTML = `<div class="asst-v"><button class="back" data-act="asstBack">→ رجوع</button>
    <div class="head"><h1>المساعد القانوني <span class="aitag" role="img" aria-label="ذكاء اصطناعي">✦</span></h1></div>
    <p class="sm mute" id="as_intro" style="line-height:1.9;margin-top:-6px">اشرح ما تحتاجه، ويجهز لك مسودة العريضة أو الطلب أو العقد بملف وورد. راجعها وعدّلها قبل التوقيع.</p>
    <div class="asst-win"><div class="wb live">
      <div class="asst-balrow"><b>${isOrg ? "طلبات المكتب" : "طلباتك"}</b><span id="asBal">جارِ التحقق…</span></div>
      ${pre && pre.title ? `<p class="sm mute" id="as_from" style="margin:0">عُبّئت المحكمة والأطراف من ملف «${esc(pre.title)}». راجعها قبل الإنشاء.</p>` : ""}
      <div class="tabs" id="as_grp" role="group" aria-label="ماذا تريد أن تعد؟" style="margin:0"><button type="button" data-g="suit" class="on" aria-pressed="true">عرائض وطلبات</button><button type="button" data-g="contract" aria-pressed="false">تنظيم عقود</button><button type="button" data-g="study" aria-pressed="false">دراسة حالة</button></div>
      <div id="as_study" hidden></div>
      <div class="as-form" id="as_form">
      <label class="lk" for="as_kind" id="as_kind_l">نوع الوثيقة</label>
      <div class="fg"><select id="as_kind">${suitOptions()}</select><input id="as_kt" placeholder="غير ذلك: اكتب نوع الوثيقة" maxlength="80" ${A.kind === "other" ? "" : "hidden"}></div>
      <label class="lk" for="as_side" id="as_side_l" hidden>صفتك في العقد</label>
      <select id="as_side" aria-label="صفتك في العقد" hidden></select>
      <p class="sm mute" id="as_side_both" style="margin:0" hidden>اختر هذا إذا لم تكن وكيلاً لأحد الطرفين. إن كنت وكيل أحدهما، أو بينهما دعوى أنت وكيل فيها، فاختر صفتك: لا يجوز للمحامي أن يمثل مصالح متعارضة (المادة 44 من قانون المحاماة).</p>
      <p class="sm mute" id="as_side_note" style="margin:0" hidden>أنت الطرف الثاني في عقد الأتعاب، والمساعد يصيغه من جانبك ضمن ما يجيزه القانون.</p>
      <label class="lk" for="as_court" id="as_court_l">المحكمة</label>
      <input id="as_court" maxlength="120" placeholder="${COURT_PH[A.kind] || "مثال: محكمة بداءة الكرخ، أو محكمة الأحوال الشخصية في الأعظمية"}">
      <div class="lk" id="as_ph_l">بيانات الأطراف والمحامي · تبقى في جهازك وتُطبع في الوثيقة</div>
      <div class="fg">${PH.filter(([k]) => REQ.includes(k)).map(phIn).join("")}</div>
      <details class="as-more"><summary>بيانات إضافية للأطراف (اختياري)</summary><div class="fg">${PH.filter(([k]) => !REQ.includes(k)).map(phIn).join("")}</div></details>
      <label class="lk" for="as_txt" id="as_txt_l">ما الوثيقة التي تحتاجها؟ اشرح الوقائع والطلب</label>
      <p class="sm mute" id="as_txt_note" style="margin:0" hidden>لا تكتب هنا رقم العقار أو المركبة ولا اسم الكفيل. أضفها في ملف الوورد بعد تنزيله.</p>
      <textarea id="as_txt" rows="6" maxlength="4000" placeholder="مثال: عريضة دعوى نفقة أمام محكمة الأحوال الشخصية في الكرخ، الزوج لا ينفق منذ ستة أشهر، والزوجة مع طفلين عمرهما 3 و5 سنوات… (تستطيع استخدام مايك الكيبورد للكتابة بصوتك)"></textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn ghost" style="cursor:pointer"><input type="file" id="as_doc" accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" hidden> أرفق مستند نصي</label><button type="button" class="btn ghost" id="as_doc_clear" hidden>إزالة المستند</button></div>
      <p class="sm mute" id="as_docn" style="margin:0">يدعم ملفات نصية حتى 100 ك.ب، ولا يُرسل اسمها ولا تُحفظ على الخادم.</p>
      <button class="btn acc" id="as_go" type="button">إنشاء ملف وورد</button>
      <div id="as_out" aria-live="polite"></div>
      </div>
    </div></div>
    <div id="as_drafts"></div><div id="as_cases"></div>
    <details class="asst-priv"><summary>يُرسل نص طلبك إلى Anthropic، وتُستبدل بيانات الأطراف برموز. التفاصيل</summary><p>الاسم ورقم الهوية والعنوان والهاتف واسم الخصم أو الطرف الثاني في العقد لا تُرسل إلى الذكاء الاصطناعي. يُرسل طلبك برموز بدلها، مثل [اسم الموكل]، ثم يضع التطبيق البيانات الحقيقية في ملف الوورد على جهازك. وإذا كررت في خانة الطلب ما كتبته في خانات الأطراف، يستبدله التطبيق برمز قبل الإرسال. أما ما لم تكتبه في تلك الخانات فلا يتعرف عليه، فلا تذكره في الطلب. اشرح الوقائع دون ذكر ما يكشف هوية الموكل. نص الطلب بعد استبدال هذه البيانات يُرسل إلى مزوّد الذكاء الاصطناعي (Anthropic) لإعداد المسودة، ولا يحفظ «قضيتي» نص طلبك ولا الوثيقة على خوادمه.</p></details>
    <p class="sm mute" style="line-height:1.9">المساعد أداة مساعدة للمحامي، يعتمد على مواد القوانين الموجودة في «قضيتي» ويذكرها برقمها، وقد يخطئ. المسودة تحتاج مراجعتك وتوقيعك، والعقد يحتاج مراجعتك وتوقيع طرفيه. ودراسة الحالة تحليل أولي يساعدك في عملك، وليست استشارة قانونية للموكل، والرأي والقرار لك. ولا يضمن المساعد نتيجة أي دعوى.</p>
    </div>`;
    $("#as_kind").onchange = e => { A.kind = e.target.value; A.last[isC(A.kind) ? "contract" : "suit"] = A.kind; if (isC(A.kind)) A.lastContract = A.kind; paintKind(); };
    $("#as_side").onchange = fillSelf;
    $("#as_grp").onclick = e => {
      const b = e.target.closest("button[data-g]"); if (!b) return;
      $("#as_grp").querySelectorAll("button").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
      if (b.dataset.g === "study") return csShow(true);
      csShow(false);
      const c = b.dataset.g === "contract"; if (c === isC(A.kind)) return;
      A.kind = A.last[b.dataset.g];
      $("#as_kind").innerHTML = c ? CONTRACTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("") : suitOptions();
      $("#as_kind").value = A.kind; $("#as_out").innerHTML = ""; paintKind();
    };
    paintKind();
    const lw = $("#as_lw"); if (lw && !lw.value) lw.value = (E.S && E.S.profile && E.S.profile.full_name) || "";
    if (pre) {
      for (const [id, x] of [["as_court", pre.court], ["as_cn", pre.cn], ["as_on", pre.on]]) { const e = $("#" + id); if (e && x) e.value = String(x).slice(0, 120); }
      if (pre.no) { A.pre = "رقم الدعوى: " + String(pre.no).slice(0, 60) + "\n"; $("#as_txt").value = A.pre; }
    }
    paintDrafts();
    A.docText = "";
    $("#as_doc").onchange = async e => { const f=e.target.files[0]; if(!f) return; if(f.size>100*1024){ e.target.value=""; tst("حجم المستند أكبر من 100 ك.ب"); return; } try{ A.docText=(await f.text()).slice(0,12000); $("#as_docn").textContent="أُرفق المستند: "+f.name; $("#as_doc_clear").hidden=false; }catch(x){ A.docText=""; tst("تعذّر قراءة المستند"); } };
    $("#as_doc_clear").onclick=()=>{ A.docText=""; $("#as_doc").value=""; $("#as_docn").textContent="يدعم ملفات نصية حتى 100 ك.ب، ولا يُرسل اسمها ولا تُحفظ على الخادم."; $("#as_doc_clear").hidden=true; };
    $("#as_go").onclick = () => draft();
    quota().then(q => { A.q = q; paintBal(); });
  }
  const suitOptions = () => KGROUPS.map(([g, ks]) => { const o = ks.map(([k, l]) => `<option value="${k}" ${A.kind === k ? "selected" : ""}>${l}</option>`).join(""); return g ? `<optgroup label="${g}">${o}</optgroup>` : o; }).join("");
  // صفة المحامي في العقد: وكيل أحد الطرفين، أو هو أحدهما، أو منظِّم محايد
  const SIDES = (p1, p2) => [["", "أنظّمه للطرفين ولا أمثّل أحدهما"], ["p1", `وكيل الطرف الأول (${p1})`], ["p2", `وكيل الطرف الثاني (${p2})`], ["self1", `أنا الطرف الأول (${p1})`], ["self2", `أنا الطرف الثاني (${p2})`]];
  const myName = () => (E.S && E.S.profile && E.S.profile.full_name) || "";
  // إذا كان المحامي طرفاً يُملأ اسمه تلقائياً في خانة ذلك الطرف، ويُمسح إذا غيّر صفته
  function fillSelf() {
    const both = $("#as_side_both"); if (both) both.hidden = !(isC(A.kind) && A.kind !== "c_atab" && !$("#as_side").value);
    const side = A.kind === "c_atab" ? "" : isC(A.kind) ? $("#as_side").value : "", k = side === "self1" ? "cn" : side === "self2" ? "on" : "";
    for (const f of ["cn", "on"]) { const e = $("#as_" + f); if (e && f !== k && e.dataset.self && e.value === e.dataset.self) e.value = ""; if (e && f !== k) delete e.dataset.self; }
    const e = k && $("#as_" + k); if (e && !e.value && myName()) { e.value = myName(); e.dataset.self = e.value; }
  }
  // يبدّل عناوين الخانات حسب النوع المختار، دون مسح ما كتبه المحامي
  function paintKind() {
    const c = isC(A.kind), [, , p1, p2, ex] = c ? cOf(A.kind) : [];
    const set = (id, attr, v) => { const e = $("#" + id); if (!e) return; if (attr === "text") e.textContent = v; else e.setAttribute(attr, v); };
    const field = (k, v) => { set("as_" + k, "placeholder", v); set("as_" + k, "aria-label", v); };
    set("as_kind_l", "text", c ? "نوع العقد" : "نوع الوثيقة");
    $("#as_kt").hidden = !(A.kind === "other" || A.kind === "c_other");
    const atab = A.kind === "c_atab"; // عقد الأتعاب: طرفاه الموكل والمحامي، بلا خصم
    const sd = $("#as_side"), was = sd.value;
    sd.hidden = $("#as_side_l").hidden = !c || atab; $("#as_side_note").hidden = !atab;
    if (c && !atab) { sd.innerHTML = SIDES(p1, p2).map(([k, l]) => `<option value="${k}">${l}</option>`).join(""); sd.value = was; }
    fillSelf();
    set("as_kt", "placeholder", c ? "غير ذلك: اكتب نوع العقد" : "غير ذلك: اكتب نوع الوثيقة");
    set("as_court_l", "text", c ? "مكان تنظيم العقد (اختياري)" : "المحكمة");
    set("as_court", "placeholder", c ? "مثال: بغداد / الكرخ" : COURT_PH[A.kind] || "مثال: محكمة بداءة الكرخ، أو محكمة الأحوال الشخصية في الأعظمية");
    set("as_ph_l", "text", c ? (atab ? "الموكل والمحامي · تبقى البيانات في جهازك وتُطبع في العقد" : "بيانات الطرفين · تبقى في جهازك وتُطبع في العقد") : "بيانات الأطراف والمحامي · تبقى في جهازك وتُطبع في الوثيقة");
    for (const [k, , l] of PH) field(k, c ? ({ cn: `اسم ${p1} الكامل`, on: `اسم ${p2} الكامل`, lw: atab ? "اسم المحامي الكامل" : "اسم المحامي منظِّم العقد (اختياري)", cjob: `مهنة ${p1}`, cad: `عنوان ${p1}`, cid: `رقم هوية ${p1}`, cph: `هاتف ${p1}`, oad: `عنوان ${p2}`, oid: `رقم هوية ${p2}`, oph: `هاتف ${p2}` })[k] : l);
    for (const k of ["on", "oad", "oid", "oph"]) { const e = $("#as_" + k); if (e) e.hidden = atab || (!c && (k === "oid" || k === "oph")); }
    set("as_txt_l", "text", c ? (atab ? "اكتب العمل الموكّل به والأتعاب وطريقة دفعها" : "اكتب شروط العقد كما اتفق عليها الطرفان") : "ما الوثيقة التي تحتاجها؟ اشرح الوقائع والطلب");
    set("as_txt", "placeholder", c ? "مثال: " + ex : "مثال: عريضة دعوى نفقة أمام محكمة الأحوال الشخصية في الكرخ، الزوج لا ينفق منذ ستة أشهر، والزوجة مع طفلين عمرهما 3 و5 سنوات… (تستطيع استخدام مايك الكيبورد للكتابة بصوتك)");
    $("#as_txt_note").hidden = !c;
    set("as_go", "text", c ? "تنظيم العقد (ملف وورد)" : "إنشاء ملف وورد");
  }
  async function draft() {
    const v = vals(), txt = $("#as_txt").value.trim(), btn = $("#as_go");
    if ((A.pre && txt.startsWith(A.pre.trim()) ? txt.slice(A.pre.trim().length).trim() : txt).length < 15) { tst("اكتب تفاصيل القضية والطلب أولاً"); return $("#as_txt").focus(); }
    const kind = A.kind, c = isC(kind), atab = kind === "c_atab";
    if ((kind === "other" || kind === "c_other") && !$("#as_kt").value.trim()) { tst(c ? "اكتب نوع العقد" : "اكتب نوع الوثيقة"); return $("#as_kt").focus(); }
    const [, , p1, p2] = c ? cOf(kind) : [];
    const need = c ? [["as_cn", `اكتب اسم ${p1}`], atab ? ["as_lw", "اكتب اسم المحامي"] : ["as_on", `اكتب اسم ${p2}`]] : [["as_court", "اكتب اسم المحكمة"], ["as_cn", "اكتب اسم الموكل"], ["as_on", "اكتب اسم الخصم"], ["as_lw", "اكتب اسم المحامي الوكيل"]];
    for (const [id, m] of need) if (!$("#" + id).value.trim()) { tst(m); return $("#" + id).focus(); }
    const goTxt = c ? "تنظيم العقد (ملف وورد)" : "إنشاء ملف وورد";
    busy(btn, true, goTxt);
    const prog = progress($("#as_out"), c ? ["يقرأ شروط العقد…", "يجمع المواد القانونية المناسبة…", "يكتب بنود العقد…", "يراجع الصياغة…"] : ["يقرأ تفاصيل قضيتك…", "يجمع المواد القانونية المناسبة…", "يكتب الوقائع والطلبات…", "يراجع الصياغة…"]);
    try {
      A.doc = rid(); A.rewrites = 0;
      const fullText = A.docText ? txt+"\n\nمحتوى المستند المرفق:\n"+A.docText : txt;
      const kt = kind === "other" || kind === "c_other" ? $("#as_kt").value.trim() : "";
      const j = await call({ mode: "draft", kind, kind_text: redact(kt, v, kind), side: c ? (atab ? "self2" : v.side) : undefined, court: c ? "" : redact(v.court, v), text: redact(fullText, v, kind), doc_ref: A.doc });
      prog(); A.dkind = kind; A.dkt = kt; A.dside = atab ? "self2" : v.side; A.ddate = Date.now(); A.out = j.out; A.arts = j.articles || []; A.notes = j.notes || []; paintBal(); showDraft(j.unsent); keepDraft(j.unsent);
    } catch (e) { prog(); $("#as_out").innerHTML = `<p class="sm" style="color:var(--warn)">${esc(e.message)}</p>`; }
    busy(btn, false, goTxt);
    paintBal();
  }
  function showDraft(unsent) {
    const v = { ...vals(), side: A.dside, date: A.ddate }, kind = A.dkind, d = restoreAll(A.out, v, kind);
    const name = kindLabel(kind, A.dkt) + (v.cn ? " - " + v.cn : "") + ".docx";
    const gaps = gapsOf(d);
    $("#as_out").innerHTML = `<div class="asst-out" style="display:grid;gap:10px">
      <div class="asst-file">${IC}<span>${esc(name)}</span><button type="button" class="btn ghost" id="as_dl">تنزيل</button></div>
      ${gaps ? `<p class="sm" style="color:var(--warn)">في الوثيقة ${gaps} مكان مكتوب فيه [يُكمل] لمعلومة لم تذكرها. أضفها في شرح الطلب وأعد الصياغة، أو أكملها في ملف الوورد قبل الطباعة.</p>` : ""}
      ${unsent && unsent.length ? `<p class="sm" style="color:var(--warn)">انتبه: في المسودة رقم مادة لم يُقابَل بنصها من المكتبة (${unsent.map(esc).join("، ")}). تأكد منه قبل التقديم.</p>` : ""}
      ${(A.notes || []).map(n => `<p class="sm" style="color:var(--warn)">${esc(n)}</p>`).join("")}
      ${dateNote(kind)}
      ${preview(d)}
      <label class="lk" for="as_note">لم تعجبك المسودة؟ اكتب ملاحظتك</label>
      <textarea id="as_note" rows="2" maxlength="1000" placeholder="${isC(kind) ? "مثال: أضف شرطاً بغرامة تأخير عن كل يوم…" : "مثال: اختصر الوقائع، وأضف طلب النفقة الماضية من تاريخ الترك…"}"></textarea>
      <button type="button" class="btn ghost" id="as_rw">إعادة صياغة</button>
      <p class="sm mute" style="margin:0">يعيد المساعد كتابة المسودة نفسها حسب ملاحظتك، وتبقى بيانات هوية الموكل برموز. أول إعادة صياغة للوثيقة نفسها لا تُحسب من طلباتك، وما بعدها يُحسب طلباً جديداً.</p></div>`;
    $("#as_dl").onclick = async () => { try { save(await docxBlob(d, v, kind), name); } catch (e) { tst("تعذّر إنشاء الملف"); } };
    $("#as_rw").onclick = () => rewrite();
  }
  async function rewrite() {
    const v = vals(), note = $("#as_note").value.trim(), btn = $("#as_rw");
    if (note.length < 3) { tst("اكتب ملاحظتك أولاً"); return $("#as_note").focus(); }
    busy(btn, true, "إعادة صياغة");
    try {
      const j = await call({ mode: "rewrite", side: isC(A.dkind) ? A.dside : undefined, kind: A.dkind, prev_draft: A.out, note: redact(note, v, A.dkind), prev_articles: A.arts, doc_ref: A.doc });
      A.out = j.out; A.rewrites++; A.notes = j.notes || []; paintBal(); showDraft(j.unsent); keepDraft(j.unsent);
    } catch (e) { tst(e.message); busy(btn, false, "إعادة صياغة"); }
  }

  /* ---------- الطالب ---------- */
  /* ---------- إجاباتي (الطالب): على الجهاز فقط، بلا صور ---------- */
  const plainMd = t => String(t || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#+\s*/gm, "");
  const MODEN = { explain: "شرح", quiz: "اختبار", solve: "حل مسألة" };
  const short = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
  const textHtml = (text, unsent) => `<div style="line-height:1.9;background:var(--soft);border-radius:12px;padding:12px">${md(text)}</div>${unsent && unsent.length ? `<p class="sm" style="color:var(--warn)">انتبه: ذُكر رقم مادة لم يُرسل نصها (${unsent.map(esc).join("، ")}). تحقق منها.</p>` : ""}`;
  const scoreOf = x => { const Q = x.q || [], p = x.p || []; let r = 0, d = 0; Q.forEach((q, i) => { if (p[i] != null) { d++; if (+p[i] === +q.a) r++; } }); return { r, d, n: Q.length }; };
  // أسئلة الاختبار: تُصحَّح على الجهاز، وتُحفظ إجابة الطالب مع كل لمسة
  function quizInto(out, x, onPick) {
    const Q = x.q || [], p = x.p || (x.p = Q.map(() => null));
    const paint = (g, i) => { const a = +Q[i].a, k = p[i]; if (k == null) return; g.dataset.done = 1; g.querySelectorAll("button").forEach(b => { b.disabled = true; const n = +b.dataset.k; if (n === a) b.style.cssText = "background:var(--gold);color:#1b2a41;border-color:var(--gold);font-weight:700"; else if (n === +k) b.style.cssText = "background:#8a2a35;color:#fff;border-color:#8a2a35"; }); };
    const sc = () => { const s = scoreOf(x), e = out.querySelector(".sq-score"); if (e) e.textContent = s.d === s.n ? `نتيجتك: ${s.r} من ${s.n}` : s.d ? `أجبت ${s.d} من ${s.n}` : ""; };
    out.innerHTML = Q.map((q, i) => `<div style="margin:10px 0"><div class="lk" style="color:inherit">${i + 1}. ${esc(q.q)}</div><div class="asst-opts" data-i="${i}">${(q.o || []).map((o, k) => `<button type="button" data-k="${k}">${esc(o)}</button>`).join("")}</div></div>`).join("") + `<p class="sm mute sq-score"></p>`;
    out.querySelectorAll(".asst-opts").forEach(g => { const i = +g.dataset.i; paint(g, i); g.onclick = e => { const b = e.target.closest("button"); if (!b || g.dataset.done) return; p[i] = +b.dataset.k; paint(g, i); sc(); if (onPick) onPick(p); }; });
    sc();
  }
  function stuPlain(x) {
    if (x.mode !== "quiz") return x.title + "\n\n" + plainMd(x.text);
    return x.title + "\n\n" + (x.q || []).map((q, i) => `${i + 1}. ${q.q}\n` + (q.o || []).map((o, k) => `- ${o}${k === +q.a ? " (الإجابة الصحيحة)" : ""}${x.p && x.p[i] === k && k !== +q.a ? " (إجابتي)" : ""}`).join("\n")).join("\n\n");
  }
  function keepStu(x) { SR.put(x); paintMine(); return x; }
  const keptRow = id => `<div class="sm mute" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px">حُفظت في «إجاباتي» على هذا الجهاز <button type="button" class="btn ghost sm" data-sr="cp" data-id="${esc(id)}">نسخ</button></div>`;
  // يفتح إجابة محفوظة دون أي اتصال بالخادم ودون أن تُحسب من الطلبات
  function showMine(id, box) {
    const x = SR.all().find(y => y.id === id); if (!box) return;
    if (!x) { box.innerHTML = `<p class="sm mute">الإجابة غير موجودة على هذا الجهاز.</p>`; return; }
    box.innerHTML = `<div class="asst-out" style="display:grid;gap:10px"><b>${esc(x.title)}</b><p class="sm mute" style="margin:0">محفوظة على هذا الجهاز · ${esc(fDay(x.t))}</p><div class="mine-body"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" data-sr="cp" data-id="${esc(x.id)}">نسخ النص</button><button type="button" class="btn line" data-sr="del">حذف</button><button type="button" class="btn line" data-sr="close">إغلاق</button></div></div>`;
    const body = box.querySelector(".mine-body");
    if (x.mode === "quiz") quizInto(body, x, p => { SR.upd(x.id, y => ({ ...y, p })); paintMine(); }); else body.innerHTML = textHtml(x.text, x.u);
    const del = box.querySelector('[data-sr="del"]');
    del.onclick = () => { if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.textContent = "متأكد؟ اضغط مرة أخرى"; return; } SR.del(x.id); tst("حُذفت الإجابة"); box.innerHTML = ""; paintMine(); };
    box.querySelector('[data-sr="close"]').onclick = () => { box.innerHTML = ""; };
  }
  function paintMine(open) {
    const el = $("#as_mine"); if (!el) return;
    const l = SR.all(); if (!l.length) { el.innerHTML = ""; return; }
    const was = el.querySelector("details") && el.querySelector("details").open;
    el.innerHTML = `<details class="asst-drafts"${open || was ? " open" : ""}><summary><b>إجاباتي</b> <span class="sm mute">(${l.length})</span></summary>
      <p class="sm mute" style="margin:6px 0 8px">آخر 20 إجابة تُحفظ على هذا الجهاز فقط، دون أي صورة أو مرفق. فتحها لا يُحسب من طلباتك.</p>
      <div class="dr-list">${l.map(x => { const s = x.mode === "quiz" ? scoreOf(x) : null; return `<button type="button" class="dr-row" data-id="${esc(x.id)}"><span>${esc(x.title)}</span><small>${s && s.d === s.n ? `${s.r} من ${s.n} · ` : ""}${esc(fDay(x.t))}</small></button>`; }).join("")}</div></details>`;
    el.querySelectorAll(".dr-row").forEach(b => b.onclick = () => { const o = $("#as_mine_out"); showMine(b.dataset.id, o); if (o && o.scrollIntoView) o.scrollIntoView({ behavior: "smooth", block: "nearest" }); });
  }
  // نسخ أي إجابة محفوظة (من نتيجة جديدة أو من «إجاباتي»)
  document.addEventListener("click", e => { const b = e.target.closest('[data-sr="cp"]'); if (!b) return; const x = SR.all().find(y => y.id === b.dataset.id); if (x) copyTxt(stuPlain(x)); });

  /* ---------- الطالب ---------- */
  function studentView(ctx) {
    E = (ctx && ctx.env) || {};
    const pre = (ctx && ctx.prefill) || null; // من «مادة اليوم»: {mode, label, text}
    const box = (id, t, d, body) => `<div class="asst-win"><div class="wh"><span>${t}</span></div><div class="wb live"><p class="sm mute" style="margin:0;line-height:1.8">${d}</p>${body}<div id="${id}_out" aria-live="polite"></div></div></div>`;
    $("#view").innerHTML = `<div class="asst-v"><button class="back" data-act="asstBack">→ رجوع</button>
    <div class="head"><h1>مساعد الطالب <span class="aitag" role="img" aria-label="ذكاء اصطناعي">✦</span></h1></div>
    <p class="sm mute" style="line-height:1.9;margin-top:-6px">يجيب من القوانين العراقية الموجودة في «قضيتي»، ويذكر رقم كل مادة يستند إليها.</p>
    <div class="asst-balrow"><b>طلباتك التجريبية</b><span id="asBal">جارِ التحقق…</span></div>
    <div id="as_mine"></div><div id="as_mine_out"></div>
    ${box("sx", "اشرحها لي", "اكتب اسم القانون ورقم المادة أو الموضوع، فيعرض لك ما يجده من نص المادة في مكتبة «قضيتي» ويشرحه بمثال توضيحي مع المواد المرتبطة.", `<input id="sx_in" maxlength="200" placeholder="مثال: المرافعات 187، أو مدة الطعن بالاستئناف"><button class="btn acc" type="button" id="sx_go">اشرحها لي</button>`)}
    ${box("sq", "اختبرني", "اكتب قانوناً أو موضوعاً، فيعطيك 5 أسئلة اختيار من متعدد تجيب عنها بلمسة، ويظهر لك فوراً إن كانت إجابتك صحيحة.", `<input id="sq_in" maxlength="200" placeholder="مثال: الطعن بالاستئناف في قانون المرافعات"><button class="btn acc" type="button" id="sq_go">اختبرني</button>`)}
    ${box("ss", "ساعدني في حل مسألة أو قضية", "اكتب المسألة القانونية أو وقائع القضية، أو أرفق صورتها أو ملفاً نصياً، فيساعدك خطوة بخطوة: الوقائع المهمة، والتكييف القانوني، والمواد التي تنطبق، وطريقة الوصول إلى الحل.", `<textarea id="ss_in" rows="4" maxlength="3000" placeholder="اكتب المسألة أو القضية هنا…"></textarea><div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn ghost" style="cursor:pointer"><input type="file" id="ss_img" accept="image/*,.txt,.md,.csv" hidden> أرفق صورة أو مستند نصي</label><button type="button" class="btn ghost" id="ss_doc_clear" hidden>إزالة المرفق</button><button type="button" class="btn acc" id="ss_go">ساعدني في الحل</button></div><p class="sm mute" id="ss_imgn" style="margin:0">تُصغَّر الصورة على جهازك، ويُقرأ النص دون حفظه، ولا يُحفظ أي مرفق بعد الإجابة.</p>`)}
    <details class="asst-priv"><summary>يُرسل ما تكتبه وصورتك إلى Anthropic، فلا تذكر أسماء حقيقية. حدود المساعد والتفاصيل</summary><p><b>ملتزم بتعليمات وزارة التعليم العالي والبحث العلمي.</b> المساعد يشرح النصوص القانونية ويطبّقها على المسائل للتعلّم والمراجعة، ولا يكتب عنك بحثاً أو تقريراً أو مشروع تخرج أو واجباً أو إجابة امتحان. تحقق بنفسك من نص كل مادة قبل الاعتماد عليها، وإذا استخدمت الذكاء الاصطناعي في بحث أو مشروع فأفصح عن ذلك وفق نموذج جامعتك. لا تستخدمه أثناء الامتحان، ولا تكتب أسماء أشخاص حقيقيين أو بيانات سرية. ما تكتبه وصورتك يُرسلان إلى مزوّد الذكاء الاصطناعي (Anthropic) للإجابة، ولا يحفظهما «قضيتي». تُحفظ نصوص الإجابات فقط في «إجاباتي» على جهازك.</p></details>
    <p class="sm mute" style="line-height:1.9">الإجابات للتعلّم والمراجعة، وقد تخطئ، فارجع دائماً إلى نص المادة ومحاضرات أساتذتك. المساعد لا يقدّم استشارة قانونية.</p>
    </div>`;
    paintMine(ctx && ctx.openMine);
    let img = null, docText = "";
    const IMGN = "تُصغَّر الصورة على جهازك، ويُقرأ النص دون حفظه، ولا يُحفظ أي مرفق بعد الإجابة.";
    $("#ss_img").onchange = async e => { const f = e.target.files[0]; if (!f) return; if(!f.type.startsWith("image/") && f.size>100*1024){ e.target.value=""; tst("حجم الملف النصي أكبر من 100 ك.ب"); return; } if(f.type.startsWith("image/") && f.size>20*1024*1024){ e.target.value=""; tst("حجم الصورة كبير جداً"); return; } img=null; docText=""; if(f.type.startsWith("image/")){ try { img = await shrink(f); $("#ss_imgn").textContent = "أُرفقت الصورة: " + f.name; $("#ss_doc_clear").hidden=false; } catch (x) { tst("تعذّرت قراءة الصورة"); } }else{ try{ docText=(await f.text()).slice(0,12000); $("#ss_imgn").textContent="أُرفق المستند: "+f.name; $("#ss_doc_clear").hidden=false; }catch(x){ tst("تعذّر قراءة المستند"); } } };
    $("#ss_doc_clear").onclick=()=>{ img=null; docText=""; $("#ss_img").value=""; $("#ss_doc_clear").hidden=true; $("#ss_imgn").textContent=IMGN; };
    const run = async (id, body, render) => {
      const btn = $("#" + id + "_go"), lbl = btn.textContent, out = $("#" + id + "_out");
      busy(btn, true, lbl);
      try { const j = await call(body); render(j, out); } catch (e) { out.innerHTML = `<p class="sm" style="color:var(--warn)">${esc(e.message)}</p>`; }
      busy(btn, false, lbl); paintBal();
    };
    // نص «مادة اليوم» يُرسل كاملاً حتى يجد المساعد المادة نفسها، ويظهر للطالب اسمها فقط
    const sendOf = (inp, t) => pre && pre.label && t === pre.label && inp === pre.mode ? pre.text : t;
    const textDone = (mode, title) => (j, out) => { const x = keepStu({ id: rid(), t: Date.now(), mode, title, text: String(j.out.text || ""), u: j.unsent || [] }); out.innerHTML = textHtml(x.text, x.u) + keptRow(x.id); };
    $("#sx_go").onclick = () => { const t = $("#sx_in").value.trim(); if (t.length < 3) return $("#sx_in").focus(); run("sx", { mode: "explain", text: sendOf("explain", t) }, textDone("explain", MODEN.explain + ": " + short(t, 70))); };
    $("#sq_go").onclick = () => { const t = $("#sq_in").value.trim(); if (t.length < 3) return $("#sq_in").focus(); run("sq", { mode: "quiz", text: sendOf("quiz", t) }, (j, out) => {
      const Q = (j.out.questions || []).slice(0, 5).filter(q => q && q.q && Array.isArray(q.o) && q.o.length);
      if (!Q.length) { out.innerHTML = `<p class="sm" style="color:var(--warn)">لم تصل الأسئلة كاملة. جرّب موضوعاً أوضح.</p>`; return; }
      const x = keepStu({ id: rid(), t: Date.now(), mode: "quiz", title: MODEN.quiz + ": " + short(t, 70), q: Q, p: Q.map(() => null) });
      const qb = document.createElement("div"); out.innerHTML = ""; out.appendChild(qb); out.insertAdjacentHTML("beforeend", keptRow(x.id));
      quizInto(qb, x, p => { SR.upd(x.id, y => ({ ...y, p })); paintMine(); });
    }); };
    $("#ss_go").onclick = () => { const t = $("#ss_in").value.trim(), fullText=docText?(t+"\n\nمحتوى المستند المرفق:\n"+docText):t; if (fullText.length < 10 && !img) return $("#ss_in").focus();
      const title = MODEN.solve + ": " + (t.length >= 3 ? short(t, 70) : img ? "مسألة من صورة" : "مسألة من مستند مرفق");
      run("ss", { mode: "solve", text: fullText, image: img || undefined }, (j, out) => { textDone("solve", title)(j, out); img = null; docText=""; $("#ss_img").value=""; $("#ss_doc_clear").hidden=true; $("#ss_imgn").textContent = IMGN; }); };
    quota().then(q => { A.q = q; paintBal(); });
    if (pre && (pre.mode === "explain" || pre.mode === "quiz") && pre.label) {
      const id = pre.mode === "explain" ? "sx" : "sq", inp = $("#" + id + "_in"), w = inp.closest(".asst-win");
      inp.value = pre.label; if (w && w.scrollIntoView) setTimeout(() => w.scrollIntoView({ behavior: "smooth", block: "start" }), 120); // بعد رجوع الصفحة لأعلاها
      if (pre.go) $("#" + id + "_go").click();
    }
  }
  // للشاشة الرئيسية للطالب: سطر الطلبات المتبقية وعدد «إجاباتي»، دون فتح المساعد
  const student = {
    quota(env) { if (env) E = env; return quota().then(q => { if (q) A.q = q; return q; }); },
    line: q => stuLine(q, true),
    count(env) { if (env) E = env; return SR.all().length; },
    wipe(env) { if (env) E = env; const k = SR.key(); if (k) try { localStorage.removeItem(k); } catch (e) {} },
  };
  function shrink(file) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { const s = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL("image/jpeg", 0.8).split(",")[1]); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("img")); }; im.src = u; });
  }

  window.QAssist = { lawyerView, studentView, drafts, student, _redact: redact, _restore: restore, _docx: docxBlob, _plain: plainText };
})();
