// قضيتي: «اشرحها لي» تحت كل مادة قانونية. ينزل عند أول ضغطة أو بالخلفية بعد فتح التطبيق.
// الشرح يُكتب مرة واحدة على الخادم (law-explain) ويُعرض بعدها للجميع. يُرسل رقم المادة فقط، ولا يُرسل أي شيء من بيانات المستخدم.
(() => {
  "use strict";
  const KEY = "qd_expl", KEEP = 40; // آخر الشروح المفتوحة تبقى على الجهاز وتُعرض دون إنترنت
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } };
  const save = (k, t) => { try { localStorage.setItem(KEY, JSON.stringify([{ k, t }, ...load().filter(x => x.k !== k)].slice(0, KEEP))); } catch (e) {} };
  const drop = k => { try { localStorage.setItem(KEY, JSON.stringify(load().filter(x => x.k !== k))); } catch (e) {} };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // الشرح نص بعناوين «##» ونقاط «- »
  function html(t) {
    let out = "", ul = false; const end = () => { if (ul) { out += "</ul>"; ul = false; } };
    const b = s => esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*\*/g, "");
    String(t || "").split("\n").forEach(l => {
      l = l.trimEnd(); let m; if (!l.trim()) return;
      if ((m = l.match(/^##\s*(.+)$/))) { end(); out += `<h4${/انتبه/.test(m[1]) ? ' class="nb"' : ""}>${b(m[1])}</h4>`; }
      else if ((m = l.match(/^(\s*)[-•]\s+(.+)$/))) { if (!ul) { out += "<ul>"; ul = true; } out += `<li${m[1].length > 1 ? ' class="in"' : ""}>${b(m[2])}</li>`; }
      else { end(); out += `<p>${b(l)}</p>`; }
    }); end(); return out;
  }
  const MSG = { limit: "فتحت اليوم شروحاً جديدة كثيرة. الشروح المكتوبة من قبل تبقى مفتوحة لك، وتستطيع طلب شروح جديدة غداً.", paused: "توقفت كتابة الشروح الجديدة مؤقتاً. الشروح المكتوبة من قبل تبقى مفتوحة. حاول لاحقاً.", sub: "شرح المواد متاح للمحامين والمكاتب المشتركين.", login: "سجّل الدخول لتفتح شرح المواد.", none: "لا يوجد شرح لهذا النص.", suspect: "قد يكون في نص هذه المادة هنا خطأ في النقل، لذلك لا نعرض لها شرحاً. اعتمد على نصها المنشور في الوقائع العراقية.", notes: "على هذه المادة تعديل أو ملاحظة لم نتمكن من ربطها بنصها هنا، لذلك لا نعرض لها شرحاً.", off: "شرح المواد متوقف الآن.", offline: "شرح هذه المادة يحتاج إلى اتصال بالإنترنت. آخر الشروح التي فتحتها تظهر دون إنترنت.", error: "تعذّر إعداد الشرح الآن. حاول مرة أخرى بعد قليل." };
  async function ask(E, q) {
    const until = Date.now() + 110e3;
    for (;;) {
      const { data: { session } } = await E.sb.auth.getSession(); if (!session) return { error: "login" };
      let r, j = {}; try { r = await fetch(E.url + "/functions/v1/law-explain", { method: "POST", headers: { "Content-Type": "application/json", apikey: E.key, Authorization: "Bearer " + session.access_token }, body: JSON.stringify(q) }); j = await r.json(); }
      catch (e) { return { error: navigator.onLine ? "error" : "offline" }; }
      if (!j.wait) return j.text ? j : { error: MSG[j.error] ? j.error : "error" };
      if (Date.now() > until) return { error: "error" }; await sleep(3500); // غيرك يطلب المادة نفسها الآن، ننتظر الشرح نفسه
    }
  }
  function report(E, box, text) {
    const f = box.querySelector(".exp-ft"); if (!f || f.querySelector(".qchips")) return;
    const p = document.createElement("div"); p.className = "qchips"; p.style.alignItems = "center";
    p.innerHTML = `<span>ما المشكلة؟</span>` + ["معلومة خاطئة", "شرح غير واضح", "غير ذلك"].map(r => `<button type="button">${r}</button>`).join("");
    p.onclick = async e => { const c = e.target.closest("button"); if (!c) return; p.querySelectorAll("button").forEach(x => x.disabled = true);
      const { error } = await E.sb.rpc("assist_report", { p_kind: "شرح " + box.dataset.ref, p_reason: c.textContent, p_excerpt: text });
      p.innerHTML = `<span>${error ? (/rate_limited/.test(error.message) ? "وصلت إلى حد البلاغات اليوم" : "تعذّر الإرسال، حاول مرة أخرى") : "وصل بلاغك، شكراً لك"}</span>`; };
    f.appendChild(p);
  }
  // الضغطة الأولى تفتح الشرح تحت المادة، والثانية تطويه
  async function toggle(btn, E) {
    const art = btn.closest(".art"); if (!art) return; const d = btn.dataset, old = art.querySelector(".exp");
    const lab = on => { btn.setAttribute("aria-expanded", on); btn.querySelector("span.t").textContent = on ? "إخفاء الشرح" : "اشرحها لي"; };
    if (old && !old.dataset.err) { old.hidden = !old.hidden; lab(!old.hidden); return; } if (old) old.remove();
    const body = art.querySelector(".bd").textContent, label = art.querySelector("h3").textContent, k = d.law + "|" + label + "|" + body.length + "|" + body.slice(0, 24);
    const box = document.createElement("section"); box.className = "exp"; box.setAttribute("aria-live", "polite"); box.dataset.ref = (label + " من " + (d.t || "")).slice(0, 70);
    box.innerHTML = `<div class="exp-w"><i></i><i></i><i></i><p class="sm mute" hidden>نُعدّ شرح هذه المادة، وقد يستغرق ذلك نحو دقيقة.</p></div>`;
    art.appendChild(box); lab(true); btn.disabled = true; const tm = setTimeout(() => { const p = box.querySelector(".exp-w p"); if (p) p.hidden = false; }, 2500);
    const kept = load().find(x => x.k === k); let r;
    if (!navigator.onLine) r = kept ? { text: kept.t } : { error: "offline" };
    else { r = await ask(E, { id: +d.explain || null, law: +d.law, label, start: body.slice(0, 80) }); if (r.error === "sub") { try { localStorage.removeItem(KEY); } catch (e) {} } else if (/none|suspect|notes/.test(r.error || "")) drop(k); else if (r.error && kept) r = { text: kept.t }; }
    clearTimeout(tm); btn.disabled = false; if (!box.isConnected) return;
    if (r.error) { box.dataset.err = "1"; box.innerHTML = `<p class="exp-e">${MSG[r.error]}</p>`; btn.setAttribute("aria-expanded", "false"); btn.querySelector("span.t").textContent = /error|offline/.test(r.error) ? "حاول مرة أخرى" : "اشرحها لي"; return; }
    save(k, r.text);
    box.innerHTML = `<div class="exp-b">${html(r.text)}</div><div class="exp-ft"><span>شرح كتبه الذكاء الاصطناعي وقد يخطئ. العبرة بنص القانون في مصدره الرسمي، وهذا ليس استشارة قانونية.</span> <button type="button" class="lnk">الإبلاغ عن الشرح</button></div>`;
    box.querySelector(".exp-ft .lnk").onclick = () => report(E, box, r.text);
  }
  window.QExplain = { toggle, html };
})();
