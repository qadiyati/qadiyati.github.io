/* فقاعة «راسل فريق قضيتي» بأسلوب رؤوس المحادثات: تظهر بحركة، تنسحب بحرية وتلزك بالحافة، تنسحب إلى × بالأسفل فتختفي لنفس الجلسة (وترجع بفتح التطبيق أو برسالة جديدة)،
   ومعاينة للرسالة الواصلة جنبها، والمحادثة تنفتح نافذة فوق الصفحة الحالية. يستعملها التطبيقين: index.html و lawyers.html. */
(function(){
"use strict";
const KEY="qd_bubble", HINT="qd_bubble_hint", SIZE=60, EDGE=6, ZONE=84;
let el=null, badge=null, pv=null, tip=null, bin=null, cfg=null, drag=null, moved=false, raf=0, count=0, latest=0, previewed=0, pvTimer=0, wasOn=false, wasOpen=false;

const get=k=>{ try{ return localStorage.getItem(k); }catch(e){ return null; } };
const put=(k,v)=>{ try{ v===null?localStorage.removeItem(k):localStorage.setItem(k,v); }catch(e){} };
const load=()=>{ try{ const p=JSON.parse(get(KEY)); if(p&&(p.s==="l"||p.s==="r")&&p.up>=0) return p; }catch(e){} return {s:"l",up:14}; };
let off=null; // رقم آخر رسالة وقت الإخفاء، أو null إذا ظاهرة. بالذاكرة فقط: ما ينحفظ بين الجلسات
const hide=()=>{ off=latest||0; };
const unhide=()=>{ off=null; };
const shown=n=>!!n && n.getClientRects().length>0;
const vw=()=>document.documentElement.clientWidth;
const vv=()=>window.visualViewport;
const vh=()=>vv()?Math.round(vv().height):window.innerHeight;

/* «الأرضية»: أعلى الشريط السفلي، أو أي شريط ثابت بأسفل الشاشة، حتى ما تغطيه */
function floor(){
  let f=vh();
  document.querySelectorAll(".side,.inst").forEach(n=>{ if(!shown(n)||getComputedStyle(n).position!=="fixed") return; const r=n.getBoundingClientRect(); if(r.top>f/2) f=Math.min(f,r.top); });
  return f;
}
/* حقل الكتابة بمحادثة مفتوحة داخل الصفحة: الفقاعة تصعد فوقه حتى ما تغطي زر الإرسال */
function composer(){ const n=document.querySelector("#view .send"); return shown(n)?n.getBoundingClientRect():null; }
function insets(){
  const n=document.querySelector(".side"); let l=0, r=0;
  if(shown(n)&&getComputedStyle(n).position!=="fixed"){ const b=n.getBoundingClientRect(); if(b.left+b.width/2>vw()/2) r=vw()-b.left; else l=b.right; }
  return {l,r};
}
const sideX=s=>{ const i=insets(); return s==="l"?i.l+EDGE:vw()-i.r-SIZE-EDGE; };
const typing=()=>{ const a=document.activeElement; return !!a && matchMedia("(pointer:coarse)").matches && a.matches("textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file])"); };
/* محادثة الفريق مفتوحة؟ (من الفقاعة أو من أي زر بالتطبيق) */
const chatModal=()=>{ const m=document.getElementById("modal"); return m && !m.classList.contains("hidden") && m.querySelector("#supF,#tmF") ? m : null; };

const at=(x,y)=>{ el.style.left=x+"px"; el.style.top=y+"px"; };
function anim(node,cls){ node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
function closePreview(){ clearTimeout(pvTimer); if(pv){ pv.remove(); pv=null; } }
function placePreview(){
  if(!pv) return; const x=parseFloat(el.style.left)||0, y=parseFloat(el.style.top)||0, left=x+SIZE/2<vw()/2;
  pv.dataset.side=left?"l":"r";
  pv.style.maxWidth=Math.min(250,vw()-SIZE-EDGE*2-28)+"px";
  pv.style.top=Math.max(8,y+(SIZE-pv.offsetHeight)/2)+"px";
  pv.style.left=(left?x+SIZE+10:x-pv.offsetWidth-10)+"px";
}
function preview(title,text){
  closePreview(); if(!el || el.style.display==="none" || chatModal()) return false;
  pv=document.createElement("button"); pv.type="button"; pv.className="tmb-pv";
  const b=document.createElement("b"); b.textContent=title; pv.appendChild(b);
  if(text){ const s=document.createElement("span"); s.textContent=text.replace(/\s+/g," ").slice(0,140); pv.appendChild(s); }
  pv.addEventListener("click",e=>{ e.stopPropagation(); closePreview(); cfg.open(); });
  document.body.appendChild(pv); placePreview(); pvTimer=setTimeout(closePreview,6000); return true;
}

/* نافذة المحادثة فوق الصفحة، والفقاعة مثبتة أعلاها */
function windowMode(m){
  const v=vv(), top=v?v.offsetTop:0; closePreview(); unhide();
  if(!m.classList.contains("tm-win")) m.classList.add("tm-win"); // الإضافة المتكررة تعيد تشغيل المراقب بلا نهاية
  m.style.top=top+"px"; m.style.height=vh()+"px";
  const s=load().s; m.dataset.tmside=s;
  const box=m.querySelector(".box"), w=box.offsetWidth, bl=(vw()-w)/2; // موضع النافذة الثابت (بدون حركة الفتح)
  const x=s==="l"?Math.max(EDGE,bl+6):Math.min(vw()-SIZE-EDGE,bl+w-SIZE-6), y=top+8;
  el.style.display="grid"; el.classList.add("docked"); at(x,y);
  tip.style.display="block"; tip.style.left=(x+SIZE/2-9)+"px"; tip.style.top=(y+SIZE+2)+"px";
}
function leaveWindow(){
  const m=document.getElementById("modal"); if(m&&m.classList.contains("tm-win")){ m.classList.remove("tm-win"); m.style.top=""; m.style.height=""; }
  el.classList.remove("docked"); tip.style.display="none";
}

function place(){
  raf=0; if(!el||drag) return;
  const m=chatModal();
  if(m){ wasOpen=true; wasOn=true; windowMode(m); return; }
  if(wasOpen){ wasOpen=false; leaveWindow(); el.classList.add("snap"); setTimeout(()=>el.classList.remove("snap"),340); }
  const on=cfg.visible() && off===null && !typing();
  el.style.display=on?"grid":"none";
  if(!on){ wasOn=false; closePreview(); return; }
  const p=load(), f=floor(), x=sideX(p.s);
  let y=Math.max(8, f-SIZE-p.up);
  const c=composer();
  if(c && y+SIZE>c.top-4 && y<c.bottom && x+SIZE>c.left && x<c.right) y=Math.max(8, c.top-SIZE-10);
  at(x,y);
  if(!wasOn){ wasOn=true; anim(el,"pop"); }
  placePreview();
}
const queue=()=>{ if(!raf) raf=requestAnimationFrame(place); };

function draw(){
  if(!badge) return;
  badge.textContent=count>99?"99+":count; badge.hidden=!count;
  el.setAttribute("aria-label",count?"راسل فريق قضيتي، رسائل غير مقروءة: "+count:"راسل فريق قضيتي");
}

/* رسالة جديدة من الفريق: ترجّع الفقاعة إذا كانت مخفية، وتنط، وتعرض معاينة */
async function arrived(){
  if(!cfg.latest) return;
  let msg=null; try{ msg=await cfg.latest(); }catch(e){}
  if(!msg||!count) return;
  latest=+msg.id||0;
  if(off!==null && latest>off) unhide();
  if(latest>previewed){ place(); if(el.style.display!=="none" && !chatModal()){ anim(el,"pop"); if(preview("فريق قضيتي",String(msg.body||""))) previewed=latest; } }
}

/* هدف الإخفاء أسفل الشاشة */
const binCenter=()=>({x:vw()/2, y:floor()-56});
function showBin(){ const c=binCenter(); bin.style.left=(c.x-32)+"px"; bin.style.top=(c.y-32)+"px"; bin.classList.add("on"); }
function hideBin(){ bin.classList.remove("on","hot"); }

function onDown(e){
  if(e.button>0 || el.classList.contains("docked")) return;
  moved=false; const r=el.getBoundingClientRect();
  drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,px:e.clientX,py:e.clientY,t:e.timeStamp,vx:0,vy:0,hot:false};
  el.classList.remove("snap","pop"); el.classList.add("press");
  try{ el.setPointerCapture(e.pointerId); }catch(_){}
}
function onMove(e){
  if(!drag||e.pointerId!==drag.id) return;
  if(!moved){ if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<7) return; moved=true; closePreview(); showBin(); }
  const dt=Math.max(1,e.timeStamp-drag.t); drag.vx=(e.clientX-drag.px)/dt; drag.vy=(e.clientY-drag.py)/dt; drag.px=e.clientX; drag.py=e.clientY; drag.t=e.timeStamp;
  const x=Math.min(vw()-SIZE,Math.max(0,e.clientX-drag.dx)), y=Math.min(vh()-SIZE,Math.max(4,e.clientY-drag.dy)), c=binCenter();
  const hot=Math.hypot(e.clientX-c.x,e.clientY-c.y)<ZONE;
  if(hot!==drag.hot){ drag.hot=hot; bin.classList.toggle("hot",hot); el.classList.toggle("stick",hot); if(hot) try{ navigator.vibrate?.(12); }catch(_){} }
  if(hot) at(c.x-SIZE/2,c.y-SIZE/2); else at(x,y);
}
function onUp(e){
  if(!drag||e.pointerId!==drag.id) return;
  const d=drag; drag=null; el.classList.remove("press","stick");
  if(!moved) return queue();
  if(d.hot && e.type==="pointerup"){ el.classList.add("gone"); hideBin(); setTimeout(()=>{ el.classList.remove("gone"); hide(); wasOn=false; place(); },220); return; }
  hideBin();
  const x=parseFloat(el.style.left)||0, y=parseFloat(el.style.top)||0, fling=e.timeStamp-d.t<120;
  const s=x+SIZE/2+(fling?d.vx*180:0)<vw()/2?"l":"r", f=floor();
  const ny=Math.min(f-SIZE-8,Math.max(8,y+(fling?d.vy*140:0)));
  put(KEY,JSON.stringify({s,up:Math.max(8,Math.round(f-SIZE-ny))}));
  el.classList.add("snap"); place(); setTimeout(()=>{ el.classList.remove("snap"); placePreview(); },340);
}

function build(){
  const css=document.createElement("style");
  css.textContent=`.tmb{position:fixed;z-index:35;width:${SIZE}px;height:${SIZE}px;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;place-items:center;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.tmb:focus-visible{outline:3px solid #c9a227;outline-offset:2px}
.tmb.snap{transition:left .32s cubic-bezier(.2,1.35,.4,1),top .32s cubic-bezier(.2,1.35,.4,1)}
.tmb.docked{z-index:55}
.tmb.stick{z-index:57;transition:left .12s ease,top .12s ease}
.tmb .tmb-av{width:100%;height:100%;border-radius:50%;overflow:hidden;display:block;pointer-events:none;background:#1b2a41;border:2px solid #fff;box-shadow:0 6px 18px #0006,0 0 0 1px #c9a22755;transition:transform .12s ease}
.tmb .tmb-av img{width:100%;height:100%;display:block}
.tmb.press .tmb-av{transform:scale(.92)}
.tmb b{position:absolute;top:-4px;right:-4px;min-width:23px;height:23px;padding:0 5px;border-radius:12px;background:#c0303f;color:#fff;border:2px solid #fff;font-size:12px;line-height:19px;font-weight:700;text-align:center;pointer-events:none}
.tmb b[hidden],.tmb.docked b{display:none}
@keyframes tmbPop{0%{transform:scale(0)}60%{transform:scale(1.16)}80%{transform:scale(.95)}100%{transform:scale(1)}}
.tmb.pop{animation:tmbPop .45s ease-out}
.tmb.gone{transform:scale(0);opacity:0;transition:transform .2s ease-in,opacity .2s ease-in}
.tmb-pv{position:fixed;z-index:35;display:grid;gap:1px;text-align:start;border:1px solid #1b2a4122;background:#fff;color:#1b2a41;border-radius:16px;padding:8px 12px;font:14px/1.5 "IBM Plex Sans Arabic",system-ui,sans-serif;box-shadow:0 8px 24px #0004;cursor:pointer;animation:tmbPv .25s ease-out}
.tmb-pv b{font-size:13px;color:#8a2a35}
.tmb-pv span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.tmb-pv[data-side=l]{transform-origin:left center}.tmb-pv[data-side=r]{transform-origin:right center}
@keyframes tmbPv{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}
.tmb-x{position:fixed;z-index:56;width:64px;height:64px;border-radius:50%;background:#141c2bd9;border:2px solid #fffc;color:#fff;display:grid;place-items:center;font:300 34px/1 system-ui,sans-serif;pointer-events:none;opacity:0;visibility:hidden;transform:translateY(60px) scale(.7);transition:opacity .18s,transform .18s,visibility .18s,background .15s;box-shadow:0 8px 24px #0006}
.tmb-x.on{opacity:1;visibility:visible;transform:none}
.tmb-x.on.hot{transform:scale(1.3);background:#8a2a35}
.tmb-tip{position:fixed;z-index:55;display:none;width:0;height:0;border:9px solid transparent;border-top:0;border-bottom:9px solid var(--card,#fff);pointer-events:none}
#modal.tm-win{bottom:auto;align-items:flex-start;justify-content:center;padding:${SIZE+19}px 6px 6px}
#modal.tm-win .box{width:100%;max-width:440px;height:100%;max-height:none;border-radius:18px;padding:14px 12px 12px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;transform-origin:top left;animation:tmbWin .26s cubic-bezier(.2,.9,.3,1.15)}
#modal.tm-win[data-tmside=r] .box{transform-origin:top right}
@keyframes tmbWin{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:scale(1)}}
#modal.tm-win .box>*{flex:none}
#modal.tm-win .box>.msgs{flex:1 1 0;min-height:120px;height:auto!important}
#modal.tm-win .box>.chat{flex:1 1 0;min-height:0;height:auto;max-height:none;display:flex;flex-direction:column;gap:10px}
#modal.tm-win .chat>*{flex:none}
#modal.tm-win .chat>.msgs{flex:1 1 0;min-height:100px;max-height:none}
@media (prefers-reduced-motion:reduce){.tmb,.tmb-pv,.tmb-x,#modal.tm-win .box{animation:none!important;transition:none!important}}
@media print{.tmb,.tmb-pv,.tmb-x,.tmb-tip{display:none!important}}`;
  document.head.appendChild(css);
  const make=(tag,cls,html)=>{ const n=document.createElement(tag); n.className=cls; n.innerHTML=html||""; document.body.appendChild(n); return n; };
  el=make("button","tmb",`<span class="tmb-av"><img src="icon-192.png" alt="" draggable="false"></span><b hidden></b>`); el.type="button"; el.style.display="none"; badge=el.querySelector("b");
  bin=make("div","tmb-x","×"); bin.setAttribute("aria-hidden","true");
  tip=make("div","tmb-tip"); tip.setAttribute("aria-hidden","true");

  el.addEventListener("pointerdown",onDown); el.addEventListener("pointermove",onMove);
  el.addEventListener("pointerup",onUp); el.addEventListener("pointercancel",onUp);
  el.addEventListener("click",e=>{ e.stopPropagation(); if(moved){ moved=false; return; }
    const m=chatModal(); if(m){ m.querySelector("[data-close]")?.click(); return; } // ضغطة ثانية تصغّر المحادثة
    closePreview(); cfg.open(); });

  // الرجوع للتطبيق يعتبر جلسة جديدة: الفقاعة المخفية ترجع
  const back=()=>{ if(document.visibilityState==="visible"){ unhide(); queue(); } };
  document.addEventListener("visibilitychange",back); addEventListener("pageshow",back);
  addEventListener("resize",queue); addEventListener("scroll",queue,{passive:true});
  vv()?.addEventListener("resize",queue); vv()?.addEventListener("scroll",queue);
  document.addEventListener("focusin",queue); document.addEventListener("focusout",()=>setTimeout(queue,60));
  const ours=n=>n===tip||n===bin||el.contains(n)||(!!pv&&pv.contains(n))||(n.classList&&/(^| )tmb/.test(n.className));
  new MutationObserver(list=>{ if(list.some(m=>!ours(m.target) && !(m.type==="childList" && [...m.addedNodes,...m.removedNodes].every(ours)))) queue(); }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class","hidden"]});
}

window.QTeam={
  mount(options){
    cfg=options; if(el){ queue(); return; }
    build(); draw(); place();
    if(!get(HINT)){ put(HINT,"1"); setTimeout(()=>{ if(!pv) preview("راسل فريق قضيتي",""); },900); }
  },
  set(n){ count=+n||0; draw(); if(!el) return; if(count) arrived(); else closePreview(); }
};
})();
