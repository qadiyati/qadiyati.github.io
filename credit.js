/* قضيتي: «رصيد قضيتي»
   - رصيد خدمات مدفوع مسبقاً يُصرف على خدمات «قضيتي» فقط. لا يُسحب ولا يُحوَّل. كل الأرقام والحدود من الخادم (credit_me)، والواجهة تعرض فقط.
   - الإضافة والشراء والإهداء في الموقع فقط. نسخة Google Play تعرض الرصيد وسجله للقراءة، ونسخة الآيفون لا تعرض شيئاً من الرصيد.
   - الكلمات: رصيد، أضف رصيداً، خصم، إرجاع إلى الرصيد. لا نكتب: محفظة، حساب، إيداع، سحب، تحويل. */
(function () {
  "use strict";
  let E = null, C = null, busyLoad = null;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = v => E.esc(v), num = n => E.num(n);
  const iqd = n => num(n) + " د.ع";
  const total = () => C ? (+C.paid || 0) + (+C.gift || 0) : 0;
  const web = () => !E.STORE;                       // الإضافة والشراء والإهداء في الموقع فقط
  const shown = () => !!(C && C.on) && !E.IOS;      // نسخة الآيفون: لا شيء من الرصيد
  const fDay = d => new Date(d).toLocaleDateString("ar-IQ-u-nu-latn", { day: "numeric", month: "long", year: "numeric" });
  const fAt = d => new Date(d).toLocaleString("ar-IQ-u-nu-latn", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const WA_SHOW = () => "+" + String(E.WA).replace(/^(\d{3})(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3 $4");
  const rq = q => q + (q >= 100 ? " طلب" : " طلباً");
  const FIXED = "رصيد خدمات يُستعمل لخدمات «قضيتي» فقط. لا يُسحب ولا يُحوَّل.";
  const ERRS = {
    not_open: "رصيد قضيتي غير متاح لحسابك الآن.", need_consent: "ضع علامة على الموافقة على شروط رصيد قضيتي أولاً.",
    bad_amount: "المبلغ خارج الحدود المسموحة لحسابك.", too_many_pending: "لديك ثلاثة طلبات إضافة تنتظر. ألغِ أحدها أو أكمل دفعه أولاً.",
    rate_limited: "محاولات كثيرة اليوم. حاول غداً.", not_accepting: "لا نستقبل طلبات إضافة جديدة الآن. حاول لاحقاً.",
    bad_alloc: "راجع المبالغ المخصصة للمحامين: مجموعها لا يتجاوز مبلغ الإضافة، ولكل محامٍ حد أعلى.",
    insufficient_credit: "الرصيد لا يكفي لهذا الشراء.", price_changed: "تغيّر السعر. أعد فتح النافذة لترى السعر الجديد.",
    not_available: "هذه الخدمة غير متاحة لهذا الحساب.", not_payable: "هذه الخدمة لا تُشترى الآن.", no_reservation: "احجز مقعدك في المحاضرة أولاً.",
    not_manager: "متاح لمدير المكتب فقط.", not_member: "هذا المحامي ليس في مكتبك.", no_user: "لم نجد هذا الحساب.",
    gift_cap: "تجاوزت حد الإهداء لهذا الشهر.", gift_rate: "لا يمكن إرسال هذه الهدية الآن. حاول لاحقاً.", gift_cap_to: "وصل هذا الحساب إلى حد ما يستقبله من هدايا هذا الشهر.",
    not_pending: "هذه الهدية لم تعد متاحة.", bad_key: "تعذّر إتمام الطلب. أغلق النافذة وافتحها من جديد.", full: "اكتملت مقاعد هذه المحاضرة.", too_late: "بقي على الموعد أقل من 48 ساعة، فلا يُلغى الحجز الآن.", bad_qty: "اختر عدداً من الطلبات."
  };
  const err = e => { const m = (e && e.message) || ""; for (const k in ERRS) if (m.includes(k)) return ERRS[k]; return "تعذّر إتمام الطلب. تحقق من الإنترنت وحاول مرة أخرى."; };
  const rpc = async (fn, args) => { const { data, error } = await E.sb.rpc(fn, args || {}); if (error) throw error; return data; };
  // مفتاح لكل طلب خصم أو إضافة: الضغط مرتين أو إعادة المحاولة بعد انقطاع الشبكة لا ينفّذ الطلب مرة ثانية (الخادم يرجع جواب المرة الأولى)
  const rk = () => self.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  const X = '<button class="x" data-close aria-label="إغلاق">×</button>';

  function load(force) {
    if (!E || !E.sb || !E.S.user) return Promise.resolve(null);
    if (busyLoad && !force) return busyLoad;
    busyLoad = rpc("credit_me").then(d => { C = d || { on: false }; busyLoad = null; paint(); return C; }, () => { busyLoad = null; return C; });
    return busyLoad;
  }

  /* ---------- بطاقة «رصيد قضيتي» في «حسابي» ---------- */
  function cardHtml() {
    if (!shown()) return "";
    const g = C.gift_next, o = C.office, mgr = C.role === "office";
    const btns = web()
      ? `<button class="btn acc" data-cr="topup">أضف رصيداً</button><button class="btn ghost" data-cr="history">سجل الرصيد</button><button class="btn ghost" data-cr="requests">طلبات المساعد</button><button class="btn ghost" data-cr="gift">أهدِ خدمة</button>${mgr ? '<button class="btn ghost" data-cr="office">المتاح لمحامي المكتب</button>' : ""}`
      : `<button class="btn ghost" data-cr="history">سجل الرصيد</button>`;
    return `<div class="card" style="display:grid;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h3 style="margin:0">${mgr ? "رصيد المكتب" : "رصيد قضيتي"}</h3><b style="font-size:26px;line-height:1.2" dir="rtl">${iqd(total())}</b></div>
      <p class="sm mute" style="margin:0">${FIXED}</p>
      ${+C.gift ? `<div class="sm">منه ${iqd(C.gift)} رصيداً إضافياً${g ? "، ينتهي أقربه في " + fDay(g.at) : ""}.</div>` : ""}
      ${o ? `<div class="sm" style="background:var(--soft);padding:10px 12px;border-radius:12px">متاح لك من رصيد مكتبك «${esc(o.name)}»: <b>${iqd(o.available)}</b> لطلبات المساعد ومقاعد المحاضرات.<div class="sm mute">هذا المبلغ يبقى لمكتبك، ولمدير المكتب تقليله أو إلغاؤه.</div></div>` : ""}
      ${(C.gifts_in || []).map(x => `<div style="border:1px solid var(--gold);border-radius:12px;padding:10px 12px;display:grid;gap:8px"><div><b>هدية من ${esc(x.from_name)}</b><div class="sm">${esc(x.label)}</div><div class="sm mute">تُلغى إن لم تقبلها خلال 7 أيام. الهدية خدمة لا تُستبدل برصيد ولا تُهدى مرة ثانية.</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn acc" data-cr="gift-yes" data-id="${x.id}">اقبل الهدية</button><button class="btn line" data-cr="gift-no" data-id="${x.id}">لا أريدها</button></div></div>`).join("")}
      ${web() ? (C.topups || []).map(t => `<div style="border:1px dashed var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:8px"><div><b>طلب إضافة رقم <span dir="ltr">${esc(t.code)}</span></b><div class="sm mute">${iqd(t.amount)} · بانتظار وصول المبلغ</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${waTopup(t)}" target="_blank" rel="noopener">واتساب قضيتي</a><button class="btn line" data-cr="topup-cancel" data-id="${t.id}">ألغِ الطلب</button></div></div>`).join("") : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap">${btns}</div></div>`;
  }
  function paint() {
    document.querySelectorAll("[data-crcard]").forEach(el => { el.innerHTML = cardHtml(); });
    document.querySelectorAll("[data-crpay]").forEach(el => { const d = el.dataset; el.innerHTML = paySlot(d.what, d.ref, d.bill, +d.amount, d.label, d.kind); });
    document.querySelectorAll("[data-crwrap]").forEach(el => { el.style.display = el.querySelector("button") ? "grid" : "none"; });
  }
  function card(el) { if (!el) return; el.setAttribute("data-crcard", "1"); el.innerHTML = C ? cardHtml() : ""; load(); }
  const waTopup = t => E.supWa("مرحباً فريق قضيتي، أريد إضافة رصيد بمبلغ " + iqd(t.amount) + ". رقم الطلب " + t.code + ".");

  /* ---------- أضف رصيداً ---------- */
  async function topup() {
    if (!shown() || !web()) return;
    if (!C.accepting) return E.modal(`<h2>أضف رصيداً${X}</h2><p style="margin:0">لا نستقبل طلبات إضافة جديدة الآن. حاول لاحقاً.</p><button class="btn ghost" data-close>حسناً</button>`);
    let office = null;
    if (C.role === "office") { try { office = await rpc("credit_office"); } catch (e) { office = null; } }
    const cap = +C.cap || 0, min = +C.min || 5000, opts = (cap > 100000 ? [25000, 50000, 100000, 250000, 500000] : [5000, 10000, 25000, 50000, 100000]).filter(a => a >= min && a <= cap);
    E.modal(`<h2>أضف رصيداً${X}</h2>
      <div><label>المبلغ بالدينار</label><div class="qchips" id="crAmts">${opts.map((a, i) => `<button type="button" data-a="${a}" class="${i === 1 ? "on" : ""}">${num(a)}</button>`).join("")}</div>
        <input id="crAmt" inputmode="numeric" dir="ltr" placeholder="مبلغ آخر" style="margin-top:8px" aria-label="مبلغ آخر"><span class="sm mute">من ${num(min)} إلى ${num(cap)} د.ع، بمضاعفات الألف.</span></div>
      ${office && office.members.length ? `<details><summary style="cursor:pointer"><b>خصّص من هذه الإضافة لمحامي المكتب</b> <span class="sm mute">(اختياري)</span></summary>
        <p class="sm mute" style="margin:8px 0">المبلغ المخصَّص يصرفه المحامي من رصيد المكتب على طلبات المساعد ومقاعد المحاضرات. الرصيد يبقى للمكتب، وتستطيع تقليل غير المصروف أو إلغاءه متى شئت.</p>
        <div style="display:grid;gap:8px">${office.members.map(m => `<label style="display:flex;gap:10px;align-items:center;margin:0"><span style="flex:1">${esc(m.name)}</span><input data-alloc="${esc(m.user_id)}" inputmode="numeric" dir="ltr" placeholder="0" style="max-width:130px" aria-label="المبلغ المخصص لـ ${esc(m.name)}"></label>`).join("")}</div></details>` : ""}
      <div class="sm" style="background:var(--soft);padding:12px;border-radius:12px;display:grid;gap:4px">
        <span>بعد تأكيد الطلب تراسلنا على واتساب قضيتي الرسمي برقم الطلب، ونرسل لك طريقة الدفع.</span><span>نضيف إلى رصيدك المبلغ الذي يصلنا فعلاً.</span><span>${C.role === "office" ? "لك إلغاء الإضافة واسترداد مبلغها خلال 7 أيام إن لم يُصرف منها شيء، لا منك ولا من محامي المكتب." : "لك إلغاء الإضافة واسترداد مبلغها خلال 7 أيام إن لم تصرف منها شيئاً."}</span><span>بعد 7 أيام نعيد مبلغ الرصيد المدفوع غير المصروف في الحالات المذكورة في الشروط، مثل إيقاف الخدمة أو حذف حسابك. وما صُرف على خدمة لا يُسترد إلا حسب الشروط.</span><span>الرصيد المدفوع لا ينتهي ما دام حسابك قائماً. ${FIXED}</span></div>
      ${!C.agreed && C.role === "student" ? `<label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;line-height:1.8;margin:0"><input type="checkbox" id="crAge" style="width:22px;height:22px;min-height:0;flex:none;margin-top:3px;accent-color:var(--acc)"> <span>عمري 18 سنة أو أكثر.</span></label>` : ""}
      ${C.agreed ? "" : `<label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;line-height:1.8;margin:0"><input type="checkbox" id="crOk" style="width:22px;height:22px;min-height:0;flex:none;margin-top:3px;accent-color:var(--acc)"> <span>قرأت <a href="terms.html#credit" target="_blank" rel="noopener" style="color:var(--warn)">شروط رصيد قضيتي</a> وأوافق عليها.</span></label>`}
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn acc" id="crGo">أؤكد الطلب</button><button class="btn ghost" data-close>إلغاء</button></div>`);
    const amts = $("#crAmts"), inp = $("#crAmt");
    amts.onclick = e => { const b = e.target.closest("button"); if (!b) return; amts.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); inp.value = ""; };
    inp.oninput = () => amts.querySelectorAll("button").forEach(x => x.classList.remove("on"));
    let tKey = rk(), tSig = "";
    $("#crGo").onclick = async ev => {
      const on = amts.querySelector("button.on"), a = parseInt(String(inp.value).replace(/[^\d]/g, ""), 10) || (on ? +on.dataset.a : 0);
      if (!a || a < min || a > cap || a % 1000) return E.toast("اكتب مبلغاً من " + num(min) + " إلى " + num(cap) + " بمضاعفات الألف");
      const ok = C.agreed || ($("#crOk") && $("#crOk").checked); if (!ok) return E.toast(ERRS.need_consent);
      if ($("#crAge") && !$("#crAge").checked) return E.toast("رصيد قضيتي لمن عمره 18 سنة أو أكثر");
      const alloc = [...document.querySelectorAll("[data-alloc]")].map(i => ({ user: i.dataset.alloc, amount: parseInt(String(i.value).replace(/[^\d]/g, ""), 10) || 0 })).filter(x => x.amount > 0);
      const sig = JSON.stringify([a, alloc]); if (sig !== tSig) { tKey = rk(); tSig = sig; }
      ev.target.disabled = true;
      try { const r = await rpc("credit_topup_request", { p_amount: a, p_agree: !!ok, p_alloc: alloc.length ? alloc : null, p_key: tKey }); await load(true); topupDone(r); }
      catch (e) { ev.target.disabled = false; E.toast(err(e)); }
    };
  }
  function topupDone(t) {
    E.modal(`<h2>طلبك رقم <span dir="ltr">${esc(t.code)}</span>${X}</h2>
      <p style="margin:0">المبلغ: <b>${iqd(t.amount)}</b></p>
      <ol style="margin:0;padding-inline-start:20px;display:grid;gap:6px"><li>راسلنا على واتساب قضيتي برقم الطلب، ونرسل لك طريقة الدفع.</li><li>بعد وصول المبلغ يُضاف إلى رصيدك ويصلك إشعار، وتجد الإيصال في «سجل الرصيد».</li></ol>
      <p class="sm mute" style="margin:0">الطلب غير المدفوع يُلغى تلقائياً بعد 7 أيام، ولك إلغاؤه قبل الدفع من بطاقة الرصيد.</p>
      <div class="sm" style="background:var(--gold2);border-inline-start:4px solid var(--gold);padding:10px 12px;border-radius:12px;color:var(--ink)">طريقة الدفع تصلك من واتساب قضيتي الرسمي فقط: <b dir="ltr">${esc(WA_SHOW())}</b>. لا تدفع بناءً على رسالة من أي رقم آخر.</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn acc" href="${waTopup(t)}" target="_blank" rel="noopener">افتح واتساب</a><button class="btn ghost" data-close>تم</button></div>`);
  }

  /* ---------- سجل الرصيد (كل سطر إيصال) ---------- */
  const PURP = { requests: "طلبات للمساعد", assist: "طلب من المساعد", sub_lawyer: "اشتراك المحامي", sub_office: "اشتراك المكتب", course: "محاضرة", gift: "هدية" };
  function hLabel(h) {
    if (h.kind === "topup") return "إضافة رصيد";
    if (h.kind === "gift") return "رصيد إضافي من فريق قضيتي";
    if (h.kind === "spend") return PURP[h.purpose] || "خصم";
    if (h.kind === "refund") return "إرجاع إلى الرصيد";
    if (h.kind === "expire") return "انتهاء رصيد إضافي";
    if (h.kind === "adjust") return "تصحيح من فريق قضيتي";
    if (h.kind === "cashout") return "استرداد إلى الدافع";
    return "حركة";
  }
  function hTitle(h) { const l = hLabel(h), n = String(h.note || "");
    if (!n || n === l) return `<b>${esc(l)}</b>`;
    if (n.startsWith(l)) return `<b>${esc(n)}</b>`;
    return `<b>${esc(l)}</b><div class="sm">${esc(n.replace(/^محاضرة: /, ""))}</div>`; }
  function history() {
    if (!shown()) return;
    const rows = (C.history || []).map(h => `<div style="display:flex;gap:10px;justify-content:space-between;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line)">
      <div style="min-width:0">${hTitle(h)}${h.for_name ? `<div class="sm">لمصلحة: ${esc(h.for_name)}</div>` : ""}${h.kind === "gift" && h.expires_at ? `<div class="sm mute">ينتهي في ${fDay(h.expires_at)}</div>` : ""}
        <div class="sm mute">${fAt(h.created_at)} · إيصال رقم <span dir="ltr">${h.id}</span></div></div>
      <div style="text-align:end;white-space:nowrap"><b style="color:${h.delta < 0 ? "var(--acc)" : "var(--ink)"}" dir="ltr">${h.delta > 0 ? "+" : "−"}${num(Math.abs(h.delta))}</b><div class="sm mute">الرصيد ${num(h.balance_after)}</div></div></div>`).join("");
    const off = C.office && (C.office.history || []).length ? `<h3 style="margin:14px 0 0">ما صرفته من رصيد مكتبك</h3>` + C.office.history.map(h => `<div style="display:flex;gap:10px;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><div><b>${esc(PURP[h.purpose] || "خصم")}</b><div class="sm mute">${fAt(h.created_at)}${h.reversed ? " · أُرجع" : ""}</div></div><b dir="ltr">−${num(Math.abs(h.delta))}</b></div>`).join("") : "";
    E.modal(`<h2>سجل الرصيد${X}</h2><p class="sm mute" style="margin:0">الرصيد الآن ${iqd(total())}${+C.gift ? " (منه " + iqd(C.gift) + " رصيداً إضافياً)" : ""}. كل حركة تُسجَّل ولا تُعدَّل.</p>
      <div>${rows || '<p class="mute" style="margin:12px 0">لا حركات بعد.</p>'}${off}</div><button class="btn ghost" data-close>إغلاق</button>`);
  }

  /* ---------- الشراء من الرصيد (اشتراك، محاضرة، طلبات) بشاشة تأكيد ---------- */
  function confirmBuy(o) {   // o: {what, ref, billing, amount, label, after}
    if (!shown() || !web()) return;
    const canOffice = C.office && (o.what === "requests" || o.what === "course") && +C.office.available >= o.amount;
    const mine = total() >= o.amount;
    if (!mine && !canOffice) return E.modal(`<h2>الرصيد لا يكفي${X}</h2><p style="margin:0">${esc(o.label)}: <b>${iqd(o.amount)}</b>. رصيدك ${iqd(total())}، وينقصك ${iqd(o.amount - total())}.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn acc" data-cr="topup">أضف رصيداً</button><button class="btn ghost" data-close>لاحقاً</button></div>`);
    E.modal(`<h2>تأكيد الشراء${X}</h2>
      <div style="display:grid;gap:6px"><div style="display:flex;justify-content:space-between;gap:10px"><span>${esc(o.label)}</span><b>${iqd(o.amount)}</b></div>
      ${canOffice ? `<div class="tabs" id="crFrom" style="margin-top:6px">${mine ? '<button type="button" data-f="me">من رصيدي</button>' : ""}<button type="button" data-f="office" class="on">من رصيد مكتبي</button></div>` : ""}
      <div class="sm mute" id="crAfter"></div></div>
      <p class="sm mute" style="margin:0" id="crNote"></p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn acc" id="crBuy">أؤكد الشراء</button><button class="btn ghost" data-close>إلغاء</button></div>`);
    let from = canOffice ? "office" : "me";
    const after = () => { $("#crNote").textContent = (from === "office" ? "يُخصم المبلغ من رصيد مكتبك عند التأكيد، ويُحفظ إيصاله في سجل رصيد المكتب. يرى مدير المكتب المبلغ والخدمة والتاريخ فقط، ولا يرى محتوى طلباتك." : "يُخصم المبلغ عند التأكيد، وتجد الإيصال في «سجل الرصيد».") + " بعد التأكيد لا يُسترد المبلغ إلا حسب سياسة الخدمة في الشروط."; $("#crAfter").textContent = from === "office" ? "المتاح لك من رصيد المكتب " + iqd(C.office.available) + "، وبعد الشراء " + iqd(C.office.available - o.amount) + "." : "رصيدك " + iqd(total()) + "، وبعد الشراء " + iqd(total() - o.amount) + "."; };
    after();
    const tabs = $("#crFrom"); if (tabs) tabs.onclick = e => { const b = e.target.closest("button"); if (!b) return; from = b.dataset.f; tabs.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); after(); };
    let bKey = rk(), bFrom = from;
    $("#crBuy").onclick = async ev => {
      if (from !== bFrom) { bKey = rk(); bFrom = from; }
      ev.target.disabled = true;
      try { const r = await rpc("credit_buy", { p_what: o.what, p_ref: o.ref || null, p_billing: o.billing || "annual", p_expect: o.amount, p_from: from, p_key: bKey });
        await load(true); E.closeM(); E.toast("تم: " + r.label + " ✓"); if (o.after) o.after(r); }
      catch (e) { ev.target.disabled = false; E.toast(err(e)); }
    };
  }
  /* زر «ادفع من رصيدك» داخل نافذة الاشتراك وبطاقة المحاضرة (الموقع فقط) */
  const paySlot = (what, ref, bill, amount, label, kind) => !shown() || !web() || !(+amount > 0) ? "" :
    `<button class="btn ${kind || "line"}" data-cr="buy" data-what="${esc(what)}" data-ref="${esc(ref || "")}" data-bill="${esc(bill || "")}" data-amount="${+amount}" data-label="${esc(label)}">ادفع من رصيدك · ${iqd(+amount)}</button>`;

  /* ---------- طلبات المساعد: السعر، الخصم التلقائي، والشراء المقدم ---------- */
  function requests() {
    if (!shown() || !web()) return;
    const p = +C.price_assist || 100;
    E.modal(`<h2>طلبات المساعد${X}</h2>
      <p style="margin:0">بعد انتهاء طلباتك المجانية، سعر الطلب الواحد <b>${iqd(p)}</b> من رصيدك. أول إعادة صياغة للمستند نفسه تبقى مجانية، والطلب الذي لا يكتمل لسبب تقني يرجع مبلغه إلى رصيدك فوراً.</p>
      <label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;line-height:1.8;margin:0;background:var(--soft);padding:12px;border-radius:12px"><input type="checkbox" id="crAuto" ${C.auto ? "checked" : ""} style="width:22px;height:22px;min-height:0;flex:none;margin-top:3px;accent-color:var(--acc)"> <span><b>أوافق أن تُخصم طلبات المساعد من رصيدي${C.office ? " أو من المتاح لي من رصيد مكتبي" : ""}</b><br><span class="sm mute">${iqd(p)} لكل طلب بعد انتهاء المجاني. يظهر لك المبلغ ورصيدك قبل كل طلب، وتستطيع إيقاف الخصم من هنا متى شئت.</span></span></label>
      <div><b>أو اشترِ طلبات مقدماً</b><p class="sm mute" style="margin:4px 0 8px">الطلبات المشتراة تُضاف إلى طلباتك المتاحة في الموقع وفي تطبيق أندرويد، ولا تنتهي ما دام حسابك قائماً. في تطبيق الآيفون تعمل الطلبات المجانية فقط.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${[20, 50, 100].map(q => `<button class="btn line" data-cr="buy" data-what="requests" data-ref="${q}" data-amount="${q * p}" data-label="${rq(q)} للمساعد">${rq(q)} · ${iqd(q * p)}</button>`).join("")}</div></div>
      <button class="btn ghost" data-close>إغلاق</button>`);
    $("#crAuto").onchange = async e => { const on = e.target.checked; e.target.disabled = true; try { await rpc("credit_auto_assist", { p_on: on }); C.auto = on; E.toast(on ? "سيُخصم كل طلب من رصيدك بعد انتهاء المجاني" : "أُوقف الخصم من الرصيد"); } catch (x) { e.target.checked = !on; E.toast(err(x)); } e.target.disabled = false; };
  }
  /* يستدعيها assist.js: هل يُرسل الطلب مع «ادفع من الرصيد»، وما السطر الذي يظهر قبل الإرسال */
  const availAssist = () => !shown() ? 0 : Math.max(total(), C.office ? +C.office.available || 0 : 0);
  const assist = {
    pay: () => shown() && web() && !!C.auto && availAssist() >= (+C.price_assist || 100),
    line: () => { if (!shown() || !web()) return ""; const p = +C.price_assist || 100, o = C.office && +C.office.available >= p;
      return C.auto ? (availAssist() >= p ? "انتهت طلباتك المجانية. هذا الطلب يُخصم من " + (o ? "رصيد مكتبك: " : "رصيدك: ") + iqd(p) + " · " + (o ? "المتاح " + iqd(C.office.available) : "رصيدك " + iqd(total())) + "." : "انتهت طلباتك المجانية ورصيدك لا يكفي لطلب جديد (" + iqd(p) + ").")
        : "انتهت طلباتك المجانية. تستطيع المتابعة من رصيدك: " + iqd(p) + " للطلب."; },
    blocked: () => { if (!shown() || !web()) return false; if (!C.auto) requests(); else E.modal(`<h2>الرصيد لا يكفي${X}</h2><p style="margin:0">سعر الطلب ${iqd(+C.price_assist || 100)}، ورصيدك ${iqd(total())}.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn acc" data-cr="topup">أضف رصيداً</button><button class="btn ghost" data-close>لاحقاً</button></div>`); return true; },
    refresh: () => load(true)
  };

  /* ---------- رصيد المكتب لمحاميه (للمدير) ---------- */
  async function office() {
    if (!shown() || !web() || C.role !== "office") return;
    let o; try { o = await rpc("credit_office"); } catch (e) { return E.toast(err(e)); }
    E.modal(`<h2>المتاح لمحامي المكتب${X}</h2>
      <p style="margin:0">رصيد المكتب: <b>${iqd(o.balance)}</b></p>
      <p class="sm mute" style="margin:0">حدّد لكل محامٍ مبلغاً يصرفه من رصيد المكتب على طلبات المساعد ومقاعد المحاضرات. الرصيد يبقى للمكتب، وتستطيع تقليل غير المصروف أو إلغاءه متى شئت. ترى المبلغ والخدمة والتاريخ فقط، ولا ترى محتوى طلبات المحامي.</p>
      <div style="display:grid;gap:10px">${o.members.length ? o.members.map(m => `<div style="border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:8px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(m.name)}</b><span class="sm mute">صرف هذا الشهر ${iqd(m.spent_month)}</span></div>
        <div style="display:flex;gap:8px;align-items:center"><label class="sm" style="margin:0;white-space:nowrap" for="al_${esc(m.user_id)}">المتاح له</label><input id="al_${esc(m.user_id)}" inputmode="numeric" dir="ltr" value="${m.allowance}" style="max-width:140px"><button class="btn ghost" data-cr="allow" data-id="${esc(m.user_id)}" style="min-height:40px">حفظ</button></div></div>`).join("") : '<p class="mute" style="margin:0">لا محامين في المكتب بعد.</p>'}</div>
      <span class="sm mute">الحد الأعلى للمحامي الواحد ${iqd(o.cap_allowance)}. اكتب 0 لإلغاء المتاح له.</span>
      <button class="btn ghost" data-close>إغلاق</button>`);
  }

  /* ---------- أهدِ خدمة: يصل الطرف الآخر خدمة، ولا يصله رصيد ---------- */
  function gift() {
    if (!shown() || !web()) return;
    E.modal(`<h2>أهدِ خدمة${X}</h2>
      <p class="sm mute" style="margin:0">تشتري من رصيدك المدفوع خدمة من «قضيتي» لحساب آخر. تصله الخدمة نفسها، ولا يصله رصيد. المتبقي من حد الإهداء هذا الشهر: ${iqd(C.gift_left)}.</p>
      <div><label for="crTo">رقم هاتف صاحب الحساب أو بريده المسجل في «قضيتي»</label><div style="display:flex;gap:8px"><input id="crTo" dir="ltr" autocomplete="off"><button class="btn ghost" id="crFind">ابحث</button></div></div>
      <div id="crGift"></div><button class="btn ghost" data-close>إغلاق</button>`);
    $("#crFind").onclick = async ev => {
      const v = $("#crTo").value.trim(); if (v.length < 6) return E.toast("اكتب رقم الهاتف أو البريد كاملاً");
      ev.target.disabled = true; let r, courses = [];
      try { r = await rpc("credit_gift_find", { p_contact: v }); } catch (e) { ev.target.disabled = false; return E.toast(err(e)); }
      ev.target.disabled = false;
      if (!r || !r.found) { $("#crGift").innerHTML = '<p class="sm" style="margin:0">لم نجد حساباً بهذا الرقم أو البريد.</p>'; return; }
      try { courses = ((await rpc("courses_list")) || []).filter(c => +c.price > 0 && !c.closed && (c.audience === "all" || (c.audience === "students") === (r.role === "student"))); } catch (e) {}
      const p = +C.price_assist || 100, ROLE = { student: "طالب قانون", office: "مكتب محاماة", lawyer: "محامٍ" };
      const opt = (what, ref, bill, amount, label) => `<button class="btn line" style="justify-content:space-between;width:100%" data-g='${esc(JSON.stringify({ what, ref, bill, amount, label }))}'><span>${esc(label)}</span><b>${iqd(amount)}</b></button>`;
      $("#crGift").innerHTML = `<div style="display:grid;gap:8px"><div style="background:var(--soft);padding:10px 12px;border-radius:12px">الهدية إلى: <b>${esc(r.name)}</b> <span class="sm mute">(${ROLE[r.role] || ""})</span></div>
        ${[20, 50, 100].map(q => opt("requests", String(q), "", q * p, rq(q) + " للمساعد")).join("")}
        ${r.role === "lawyer" ? opt("sub_lawyer", "", "monthly", 5000, "اشتراك المحامي لشهر") + opt("sub_lawyer", "", "annual", 30000, "اشتراك المحامي لسنة") : ""}
        ${courses.map(c => opt("course", c.id, "", +c.price, "مقعد في «" + c.title + "»")).join("")}</div>`;
      $("#crGift").onclick = e => { const b = e.target.closest("[data-g]"); if (!b) return; giftConfirm(r, JSON.parse(b.dataset.g)); };
    };
  }
  function giftConfirm(to, g) {
    if (+C.paid < g.amount) return E.modal(`<h2>الرصيد المدفوع لا يكفي${X}</h2><p style="margin:0">الهدية تُدفع من رصيدك المدفوع فقط. رصيدك المدفوع ${iqd(C.paid)}، والهدية ${iqd(g.amount)}.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn acc" data-cr="topup">أضف رصيداً</button><button class="btn ghost" data-close>لاحقاً</button></div>`);
    E.modal(`<h2>تأكيد الهدية${X}</h2>
      <div style="display:grid;gap:6px"><div style="display:flex;justify-content:space-between;gap:10px"><span>${esc(g.label)}</span><b>${iqd(g.amount)}</b></div><div>إلى: <b>${esc(to.name)}</b></div>
      <div class="sm mute">رصيدك المدفوع ${iqd(C.paid)}، وبعد الهدية ${iqd(C.paid - g.amount)}.</div></div>
      <div class="sm" style="background:var(--soft);padding:12px;border-radius:12px;display:grid;gap:4px"><span>تصله الخدمة بعد أن يقبلها. إن رفضها أو لم يقبلها خلال 7 أيام يرجع ثمنها إلى رصيدك.</span><span>بعد القبول لا يُسترد الثمن، والخدمة لا تُستبدل برصيد ولا تُهدى مرة ثانية.</span><span>الإهداء بلا مقابل، ولا يُستعمل ثمناً لأتعاب أو لخدمة أو لدَين، ولا مقابل موكل أو قضية.</span></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn acc" id="crGiftGo">أؤكد الهدية</button><button class="btn ghost" data-close>إلغاء</button></div>`);
    const gKey = rk();
    $("#crGiftGo").onclick = async ev => { ev.target.disabled = true;
      try { await rpc("credit_gift_send", { p_to: to.id, p_what: g.what, p_ref: g.ref || null, p_billing: g.bill || "annual", p_expect: g.amount, p_key: gKey }); await load(true); E.closeM(); E.toast("أُرسلت الهدية إلى " + to.name + " ✓"); }
      catch (e) { ev.target.disabled = false; E.toast(err(e)); } };
  }

  /* ---------- أزرار البطاقة والنوافذ ---------- */
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-cr]"); if (!b || !E) return;
    const a = b.dataset.cr;
    if (a === "open") return open();
    if (a === "topup") return topup();
    if (a === "history") return history();
    if (a === "requests") return requests();
    if (a === "office") return office();
    if (a === "gift") return gift();
    if (a === "buy") return confirmBuy({ what: b.dataset.what, ref: b.dataset.ref, billing: b.dataset.bill, amount: +b.dataset.amount, label: b.dataset.label, after: E.afterBuy });
    b.disabled = true;
    try {
      if (a === "topup-cancel") { await rpc("credit_topup_cancel", { p_id: +b.dataset.id }); E.toast("أُلغي الطلب"); }
      else if (a === "gift-yes") { const r = await rpc("credit_gift_answer", { p_id: +b.dataset.id, p_accept: true }); E.toast("وصلتك: " + r.label + " ✓"); if (E.afterBuy) E.afterBuy(r); }
      else if (a === "gift-no") { await rpc("credit_gift_answer", { p_id: +b.dataset.id, p_accept: false }); E.toast("رُفضت الهدية ورجع ثمنها إلى صاحبها"); }
      else if (a === "allow") { const i = document.getElementById("al_" + b.dataset.id), v = parseInt(String(i.value).replace(/[^\d]/g, ""), 10) || 0; await rpc("credit_allow_set", { p_member: b.dataset.id, p_amount: v }); E.toast(v ? "المتاح له الآن " + iqd(v) : "أُلغي المتاح له"); }
      await load(true);
    } catch (x) { E.toast(err(x)); }
    b.disabled = false;
  });
  /* رابط #credit من الإشعارات: يفتح «حسابي» ثم سجل الرصيد */
  function open() { if (E.go) E.go("settings"); load(true).then(() => { if (shown()) history(); }); }

  window.QCredit = {
    init(env) { E = env; return load(true); },
    get data() { return C; }, load, card, cardHtml, open, topup, history, requests, office, gift, confirmBuy, paySlot, assist, shown: () => shown(), web: () => !!E && web(), total
  };
})();
