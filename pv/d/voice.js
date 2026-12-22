/* قضيتي: الرسائل الصوتية بمحادثات الدليل (مشترك بين التطبيق والدليل) */
(function(){
  const MAX = 120; // ثانية
  const pickMime = () => {
    if (!window.MediaRecorder) return null;
    for (const t of ["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/aac","audio/ogg;codecs=opus"]) {
      try { if (MediaRecorder.isTypeSupported(t)) return t; } catch(e){}
    }
    return "";
  };
  const extOf = m => /mp4|aac|m4a/.test(m) ? "m4a" : /ogg/.test(m) ? "ogg" : "webm";
  const css = `.qv-mic{min-width:48px;padding:0 12px;font-size:20px}.qv-rec{display:flex;align-items:center;gap:10px;flex:1;background:var(--acc2,#f7eaeb);border-radius:12px;padding:8px 12px;color:#8a2a35;font-weight:700}
.qv-mic svg{width:22px;height:22px}.qv-dot{width:10px;height:10px;border-radius:50%;background:#8a2a35;animation:qvb 1s infinite}@keyframes qvb{50%{opacity:.2}}
.bub audio{display:block;width:230px;max-width:100%;height:40px;margin-bottom:2px}`;
  function style(){ if (document.getElementById("qv-css")) return; const s=document.createElement("style"); s.id="qv-css"; s.textContent=css; document.head.appendChild(s); }

  async function hydrate(sb, root){
    const els=[...(root||document).querySelectorAll("audio[data-ap]:not([src])")]; if(!els.length) return;
    const paths=[...new Set(els.map(e=>e.dataset.ap))];
    const { data } = await sb.storage.from("voice").createSignedUrls(paths, 3600);
    const map={}; (data||[]).forEach(x=>{ if(x.signedUrl) map[x.path]=x.signedUrl; });
    els.forEach(e=>{ if(map[e.dataset.ap]) e.src=map[e.dataset.ap]; });
  }
  function html(m, esc){
    return m.audio_path ? `<audio controls preload="none" data-ap="${esc(m.audio_path)}"></audio>` : esc(m.body);
  }

  const stopSvg = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>`;
  const waitSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".3"/><path d="M12 3a9 9 0 0 1 9 9"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/></path></svg>`;
  function attach(o){
    style();
    const form=o.form, ta=form.querySelector("textarea"), sendBtn=form.querySelector("button");
    const mime=pickMime();
    if (mime===null || !navigator.mediaDevices?.getUserMedia) return; // المتصفح ما يدعم التسجيل
    const mic=document.createElement("button"); mic.type="button"; mic.className="btn ghost qv-mic"; mic.title="رسالة صوتية"; mic.setAttribute("aria-label","تسجيل رسالة صوتية"); mic.innerHTML=micSvg;
    form.insertBefore(mic, sendBtn);
    let rec=null, chunks=[], t0=0, timer=null, stream=null, box=null, cancelled=false;
    const reset=()=>{ clearInterval(timer); timer=null; if(stream) stream.getTracks().forEach(t=>t.stop()); stream=null; rec=null; if(box) box.remove(); box=null; ta.style.display=""; sendBtn.style.display=""; mic.innerHTML=micSvg; mic.setAttribute("aria-label","تسجيل رسالة صوتية"); mic.disabled=false; };
    mic.onclick=async()=>{
      if (rec) { rec.stop(); return; }
      try { stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); }
      catch(e){ o.onErr("اسمح باستخدام الميكروفون لتسجيل رسالة صوتية"); return; }
      chunks=[]; cancelled=false;
      try { rec = mime ? new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:32000}) : new MediaRecorder(stream); }
      catch(e){ reset(); o.onErr("التسجيل لا يعمل على هذا المتصفح"); return; }
      rec.ondataavailable=e=>{ if(e.data && e.data.size) chunks.push(e.data); };
      rec.onstop=async()=>{
        const secs=Math.round((Date.now()-t0)/1000), type=(rec&&rec.mimeType)||mime||"audio/webm";
        const blob=new Blob(chunks,{type:type.split(";")[0]}); const was=cancelled; reset();
        if (was || secs<1 || !blob.size) return;
        mic.disabled=true; mic.innerHTML=waitSvg;
        try {
          const path=o.convId+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+extOf(type);
          const up=await o.sb.storage.from("voice").upload(path, blob, {contentType:type.split(";")[0], upsert:false});
          if (up.error) throw up.error;
          const {data:m,error}=await o.sb.from("messages").insert({conv_id:o.convId, body:"🎤 رسالة صوتية ("+secs+" ث)", from_client:o.fromClient, sender:o.senderId(), audio_path:path, audio_secs:Math.min(secs,MAX)}).select().single();
          if (error) throw error;
          o.onSent(m);
        } catch(e){ console.warn(e); o.onErr("لم تُرسل الرسالة الصوتية. تأكد من الاتصال بالإنترنت وحاول مرة أخرى"); }
        mic.disabled=false; mic.innerHTML=micSvg;
      };
      rec.start(); t0=Date.now(); mic.innerHTML=stopSvg; mic.setAttribute("aria-label","إيقاف وإرسال");
      ta.style.display="none"; sendBtn.style.display="none";
      box=document.createElement("div"); box.className="qv-rec"; box.innerHTML=`<span class="qv-dot"></span><span class="qv-t">0:00</span><span style="flex:1;font-weight:500">اضغط زر الإيقاف للإرسال</span><button type="button" class="btn line" style="min-height:44px;padding:4px 12px">إلغاء</button>`;
      form.insertBefore(box, mic);
      box.querySelector("button").onclick=()=>{ cancelled=true; rec && rec.stop(); };
      timer=setInterval(()=>{ if(!form.isConnected){ cancelled=true; clearInterval(timer); if(rec&&rec.state!=="inactive") rec.stop(); return; } const s=Math.floor((Date.now()-t0)/1000); box.querySelector(".qv-t").textContent=Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); if(s>=MAX && rec) rec.stop(); },250);
    };
  }
  /* الكتابة بالصوت: زر مايك داخل خانة نص يحوّل كلام المحامي لكتابة عربية (التعرّف على الصوت اللي بالمتصفح، مجاني) */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const dcss = `.qd-wrap{position:relative}.qd-wrap textarea{padding-inline-end:54px}
.qd-mic{position:absolute;inset-inline-end:7px;bottom:7px;width:40px;height:40px;border-radius:999px;border:0;background:var(--soft,#eceff3);color:var(--acc,#8a2a35);display:grid;place-items:center;cursor:pointer;padding:0}
.qd-mic svg{width:20px;height:20px}.qd-mic.on{background:var(--acc,#8a2a35);color:#fff;animation:qdp 1.4s infinite}
@keyframes qdp{0%{box-shadow:0 0 0 0 #8a2a3566}70%{box-shadow:0 0 0 10px #8a2a3500}100%{box-shadow:0 0 0 0 #8a2a3500}}
.qd-hint{font-size:13px;color:var(--acc,#8a2a35);margin-top:6px;display:flex;align-items:center;gap:6px}.qd-hint i{width:8px;height:8px;border-radius:50%;background:#8a2a35;animation:qvb 1s infinite}@keyframes qvb{50%{opacity:.2}}`;
  const micSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
  let dActive = null; // جلسة واحدة بالوقت
  function dictate(ta, o){
    o = o || {};
    if (!ta || ta.dataset.qd) return false;
    ta.dataset.qd = "1";
    if (!document.getElementById("qd-css")) { const s=document.createElement("style"); s.id="qd-css"; s.textContent=dcss; document.head.appendChild(s); }
    const wrap=document.createElement("div"); wrap.className="qd-wrap"; ta.parentNode.insertBefore(wrap, ta); wrap.appendChild(ta);
    const btn=document.createElement("button"); btn.type="button"; btn.className="qd-mic"; btn.innerHTML=micSvg;
    btn.title="اكتب بصوتك"; btn.setAttribute("aria-label","اكتب الملاحظة بصوتك"); wrap.appendChild(btn);
    const err = m => { if (o.onErr) o.onErr(m); };
    function hintEl(){ const n=wrap.nextElementSibling; return n && n.classList.contains("qd-hint") ? n : null; }
    const KBMSG = "اضغط 🎤 أسفل لوحة المفاتيح وتحدّث، وسيُكتب الكلام هنا";
    // طريق الكيبورد: بالآيفون (خصوصاً التطبيق من الشاشة الرئيسية) تسجيل المتصفح ما يشتغل، بس مايك الكيبورد يكتب عربي بنفس الخانة
    const kbHint = (msg, focusNow) => {
      const old=hintEl(); if (old) old.remove();
      if (focusNow) { try{ ta.focus(); }catch(e){} }
      const h=document.createElement("div"); h.className="qd-hint"; h.textContent=msg; wrap.after(h);
      setTimeout(()=>{ if (h.isConnected) h.remove(); }, 9000);
    };
    // الآيفون والآيباد: صفحة الويب ما تكدر تشغّل تسجيل بنفسها، فمن أول ضغطة نفتح الكيبورد على الخانة ويحچي من مايك الكيبورد
    const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
    const kbMode = () => { if (!SR || IOS) return true; try{ return localStorage.getItem("qd_kb")==="1"; }catch(e){ return false; } };
    let rec=null, on=false, base="", heard=false, lang="ar-IQ", langRetry=false, watch=null, hint=null;
    let tapHeard=false, userStop=false, audio=false, t0=0, lastErr="";
    const grow = () => { ta.style.height="auto"; ta.style.height=Math.min(ta.scrollHeight+2, 320)+"px"; };
    const join = (a,b) => !b ? a : !a ? b : (/\s$/.test(a) ? a+b : a+" "+b);
    const stop = () => {
      const was=on; on=false; clearInterval(watch); watch=null; btn.classList.remove("on"); btn.setAttribute("aria-pressed","false");
      if (hint) { hint.remove(); hint=null; }
      if (rec) { try{ rec.stop(); }catch(e){} }
      if (dActive===stop) dActive=null;
      return was;
    };
    // انتهى التسجيل بدون ولا كلمة وبدون ما يوكفه المحامي: نوضّح ونحوّله لمايك الكيبورد
    const failed = () => {
      if (userStop || tapHeard || !ta.isConnected) return;
      if (lastErr==="network") { err("تحويل الصوت إلى نص يحتاج إلى إنترنت"); return; }
      if (lastErr==="audio-capture") { err("لم يُعثر على ميكروفون في هذا الجهاز"); return; }
      const broken = lastErr==="service-not-allowed" || (!audio && Date.now()-t0 < 2500);
      if (broken) { try{ localStorage.setItem("qd_kb","1"); }catch(e){} } // هذا الجهاز ما يدعمه فعلياً: المرة الجاية مباشرة الكيبورد
      kbHint(lastErr==="not-allowed" ? "الميكروفون غير مسموح للتطبيق. اضغط على الخانة، ثم ميكروفون لوحة المفاتيح 🎤 وتحدّث" : "لم يصل أي صوت. اضغط على الخانة، ثم ميكروفون لوحة المفاتيح 🎤 وتحدّث", false);
    };
    const run = () => {
      rec = new SR(); rec.lang=lang; rec.continuous=true; rec.interimResults=true; rec.maxAlternatives=1;
      base = ta.value; heard=false;
      rec.onaudiostart = () => { audio=true; };
      rec.onresult = e => {
        // نبني نص الجلسة من البداية؛ كروم الأندرويد أحياناً يرجّع كل نتيجة متراكمة فوق اللي قبلها، فنستبدل بدل ما نكرر
        const parts=[];
        for (let i=0;i<e.results.length;i++){ const t=(e.results[i][0].transcript||"").trim(); if(!t) continue;
          const last=parts[parts.length-1]; if (last && t.startsWith(last)) parts[parts.length-1]=t; else parts.push(t); }
        const txt=parts.join(" "); if (txt) { heard=true; tapHeard=true; audio=true; }
        ta.value = join(base, txt); grow(); ta.scrollTop=ta.scrollHeight;
        ta.dispatchEvent(new Event("input",{bubbles:true}));
      };
      rec.onerror = e => {
        if (e.error==="language-not-supported" && lang!=="ar") { lang="ar"; langRetry=true; return; } // يعيد بالعربي العام من onend
        lastErr = e.error || "";
      };
      rec.onend = () => {
        // الأندرويد يوقف بعد سكتة قصيرة: إذا بعده شغّال وسمعنا كلام نكمل، وإذا سكت نوقف
        if (on && ta.isConnected && (heard || langRetry)) { langRetry=false; try{ run(); return; }catch(e){} }
        if (stop()) failed();
      };
      try { rec.start(); } catch(e){ stop(); lastErr="service-not-allowed"; failed(); }
    };
    btn.onclick = () => {
      if (on) { userStop=true; stop(); return; }
      if (kbMode()) { kbHint(KBMSG, true); return; }
      if (dActive) dActive();
      on=true; dActive=stop; lang="ar-IQ"; langRetry=false; tapHeard=false; userStop=false; audio=false; lastErr=""; t0=Date.now();
      btn.classList.add("on"); btn.setAttribute("aria-pressed","true");
      const old=hintEl(); if (old) old.remove();
      hint=document.createElement("div"); hint.className="qd-hint"; hint.innerHTML='<i></i>تحدّث وسأكتب… اضغط الميكروفون للإيقاف'; wrap.after(hint);
      watch=setInterval(()=>{ if (!ta.isConnected || !ta.offsetParent) { userStop=true; stop(); } }, 500); // انسدت النافذة
      run();
    };
    if (ta.form) ta.form.addEventListener("submit", ()=>{ if (on) stop(); }, true);
    return true;
  }
  window.QVoice={attach, hydrate, html, dictate};
})();
