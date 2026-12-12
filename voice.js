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
  const css = `.qv-mic{min-width:48px;padding:0 12px;font-size:20px}.qv-rec{display:flex;align-items:center;gap:10px;flex:1;background:#fdecee;border-radius:12px;padding:8px 12px;color:#8a2a35;font-weight:700}
.qv-dot{width:10px;height:10px;border-radius:50%;background:#c0392b;animation:qvb 1s infinite}@keyframes qvb{50%{opacity:.2}}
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

  function attach(o){
    style();
    const form=o.form, ta=form.querySelector("textarea"), sendBtn=form.querySelector("button");
    const mime=pickMime();
    if (mime===null || !navigator.mediaDevices?.getUserMedia) return; // المتصفح ما يدعم التسجيل
    const mic=document.createElement("button"); mic.type="button"; mic.className="btn ghost qv-mic"; mic.title="رسالة صوتية"; mic.setAttribute("aria-label","تسجيل رسالة صوتية"); mic.textContent="🎤";
    form.insertBefore(mic, sendBtn);
    let rec=null, chunks=[], t0=0, timer=null, stream=null, box=null, cancelled=false;
    const reset=()=>{ clearInterval(timer); timer=null; if(stream) stream.getTracks().forEach(t=>t.stop()); stream=null; rec=null; if(box) box.remove(); box=null; ta.style.display=""; sendBtn.style.display=""; mic.textContent="🎤"; mic.disabled=false; };
    mic.onclick=async()=>{
      if (rec) { rec.stop(); return; }
      try { stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); }
      catch(e){ o.onErr("لازم تسمح للمايك حتى تسجّل رسالة صوتية"); return; }
      chunks=[]; cancelled=false;
      try { rec = mime ? new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:32000}) : new MediaRecorder(stream); }
      catch(e){ reset(); o.onErr("التسجيل ما يشتغل على هذا المتصفح"); return; }
      rec.ondataavailable=e=>{ if(e.data && e.data.size) chunks.push(e.data); };
      rec.onstop=async()=>{
        const secs=Math.round((Date.now()-t0)/1000), type=(rec&&rec.mimeType)||mime||"audio/webm";
        const blob=new Blob(chunks,{type:type.split(";")[0]}); const was=cancelled; reset();
        if (was || secs<1 || !blob.size) return;
        mic.disabled=true; mic.textContent="⏳";
        try {
          const path=o.convId+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+extOf(type);
          const up=await o.sb.storage.from("voice").upload(path, blob, {contentType:type.split(";")[0], upsert:false});
          if (up.error) throw up.error;
          const {data:m,error}=await o.sb.from("messages").insert({conv_id:o.convId, body:"🎤 رسالة صوتية ("+secs+" ث)", from_client:o.fromClient, sender:o.senderId(), audio_path:path, audio_secs:Math.min(secs,MAX)}).select().single();
          if (error) throw error;
          o.onSent(m);
        } catch(e){ o.onErr("ما انرسلت الرسالة الصوتية: "+(e.message||e)); }
        mic.disabled=false; mic.textContent="🎤";
      };
      rec.start(); t0=Date.now(); mic.textContent="⏹️";
      ta.style.display="none"; sendBtn.style.display="none";
      box=document.createElement("div"); box.className="qv-rec"; box.innerHTML=`<span class="qv-dot"></span><span class="qv-t">0:00</span><span style="flex:1;font-weight:500">اضغط ⏹️ حتى ترسل</span><button type="button" class="btn line" style="min-height:34px;padding:4px 10px">إلغاء</button>`;
      form.insertBefore(box, mic);
      box.querySelector("button").onclick=()=>{ cancelled=true; rec && rec.stop(); };
      timer=setInterval(()=>{ const s=Math.floor((Date.now()-t0)/1000); box.querySelector(".qv-t").textContent=Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); if(s>=MAX && rec) rec.stop(); },250);
    };
  }
  window.QVoice={attach, hydrate, html};
})();
