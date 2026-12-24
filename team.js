/* فقاعة «راسل فريق قضيتي»: تنسحب بأي مكان، تلزك بأقرب جهة، وتتذكر مكانها. أول ظهور إلها أسفل الشاشة فوق الشريط.
   يستعملها التطبيقين: index.html و lawyers.html. */
(function(){
"use strict";
const KEY="qd_bubble", HINT="qd_bubble_hint", SIZE=56, EDGE=12;
let el=null, badge=null, hint=null, cfg=null, drag=null, moved=false, raf=0, count=0;

const load=()=>{ try{ const p=JSON.parse(localStorage.getItem(KEY)); if(p&&(p.s==="l"||p.s==="r")&&p.up>=0) return p; }catch(e){} return {s:"l",up:EDGE}; };
const save=p=>{ try{ localStorage.setItem(KEY,JSON.stringify(p)); }catch(e){} };
const shown=n=>!!n && n.getClientRects().length>0;
const vw=()=>document.documentElement.clientWidth;
const vh=()=>window.visualViewport?Math.round(window.visualViewport.height):window.innerHeight;

/* «الأرضية»: أعلى الشريط السفلي، أو أي شريط ثابت بأسفل الشاشة، حتى ما تغطيه */
function floor(){
  let f=vh();
  document.querySelectorAll(".side,.inst").forEach(n=>{ if(!shown(n)||getComputedStyle(n).position!=="fixed") return; const r=n.getBoundingClientRect(); if(r.top>f/2) f=Math.min(f,r.top); });
  return f;
}
/* حقل الكتابة بالمحادثة المفتوحة داخل الصفحة: الفقاعة تصعد فوقه حتى ما تغطي زر الإرسال */
function composer(){ const n=document.querySelector("#view .send"); return shown(n)?n.getBoundingClientRect():null; }
/* الشريط الجانبي على الشاشة العريضة */
function insets(){
  const n=document.querySelector(".side"); let l=0, r=0;
  if(shown(n)&&getComputedStyle(n).position!=="fixed"){ const b=n.getBoundingClientRect(); if(b.left+b.width/2>vw()/2) r=vw()-b.left; else l=b.right; }
  return {l,r};
}
const typing=()=>{ const a=document.activeElement; return !!a && matchMedia("(pointer:coarse)").matches && a.matches("textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file])"); };

function place(){
  raf=0; if(!el||drag) return;
  const on=cfg.visible() && !typing();
  el.style.display=on?"grid":"none";
  if(!on){ if(hint) hint.style.display="none"; return; }
  const p=load(), f=floor(), ins=insets();
  const x=p.s==="l"?ins.l+EDGE:vw()-ins.r-SIZE-EDGE;
  let y=Math.max(EDGE, f-SIZE-p.up);
  const c=composer();
  if(c && y+SIZE>c.top-4 && y<c.bottom && x+SIZE>c.left && x<c.right) y=Math.max(EDGE, c.top-SIZE-10);
  el.style.left=x+"px"; el.style.top=y+"px";
  if(hint){ hint.style.display="block"; hint.style.top=(y+(SIZE-hint.offsetHeight)/2)+"px"; hint.style.left=(p.s==="l"?x+SIZE+8:x-hint.offsetWidth-8)+"px"; }
}
const queue=()=>{ if(!raf) raf=requestAnimationFrame(place); };
function dropHint(){ if(hint){ hint.remove(); hint=null; } }

function draw(){
  if(!badge) return;
  badge.textContent=count>99?"99+":count; badge.hidden=!count;
  el.setAttribute("aria-label",count?"راسل فريق قضيتي، رسائل غير مقروءة: "+count:"راسل فريق قضيتي");
}
function build(){
  const css=document.createElement("style");
  css.textContent=`.tmb{position:fixed;z-index:35;width:${SIZE}px;height:${SIZE}px;padding:0;border:2px solid #fff;border-radius:50%;background:#1b2a41;cursor:pointer;place-items:center;box-shadow:0 8px 22px #0005,0 0 0 1px #c9a22766;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.tmb.snap{transition:left .18s ease,top .18s ease}.tmb:active{cursor:grabbing}.tmb:focus-visible{outline:3px solid #c9a227;outline-offset:2px}
.tmb .tmb-av{width:100%;height:100%;border-radius:50%;overflow:hidden;display:block;pointer-events:none}.tmb .tmb-av img{width:100%;height:100%;display:block;transform:scale(1.14) translateY(2%)}
.tmb .tmb-msg{position:absolute;bottom:-3px;inset-inline-end:-3px;width:22px;height:22px;border-radius:50%;background:#8a2a35;border:2px solid #fff;display:grid;place-items:center;pointer-events:none}
.tmb .tmb-msg svg{width:11px;height:11px;fill:#fff;stroke:none}
.tmb b{position:absolute;top:-6px;inset-inline-start:-6px;min-width:22px;height:22px;padding:0 5px;border-radius:11px;background:#8a2a35;color:#fff;border:2px solid #fff;font-size:12px;line-height:18px;font-weight:700;text-align:center;pointer-events:none}
.tmb b[hidden]{display:none}
.tmb-hint{position:fixed;z-index:35;background:#1b2a41;color:#fff;border-radius:12px;padding:8px 12px;font-size:14px;line-height:1.4;font-weight:600;white-space:nowrap;box-shadow:0 8px 22px #0004;pointer-events:none}
@media print{.tmb,.tmb-hint{display:none!important}}`;
  document.head.appendChild(css);
  el=document.createElement("button"); el.type="button"; el.className="tmb"; el.style.display="none";
  el.innerHTML=`<span class="tmb-av"><img src="icon-192.png" alt="" draggable="false"></span><span class="tmb-msg" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span><b hidden></b>`;
  badge=el.querySelector("b");
  document.body.appendChild(el);

  el.addEventListener("pointerdown",e=>{ if(e.button>0) return; moved=false; const r=el.getBoundingClientRect(); drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top}; el.classList.remove("snap"); try{ el.setPointerCapture(e.pointerId); }catch(_){} });
  el.addEventListener("pointermove",e=>{ if(!drag||e.pointerId!==drag.id) return;
    if(!moved && Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<7) return; moved=true; dropHint();
    el.style.left=Math.min(vw()-SIZE-2,Math.max(2,e.clientX-drag.dx))+"px";
    el.style.top=Math.min(floor()-SIZE-4,Math.max(EDGE,e.clientY-drag.dy))+"px"; });
  const end=e=>{ if(!drag||e.pointerId!==drag.id) return; drag=null; if(!moved) return queue();
    const r=el.getBoundingClientRect(); save({s:r.left+SIZE/2<vw()/2?"l":"r",up:Math.max(8,Math.round(floor()-r.bottom))}); el.classList.add("snap"); place(); setTimeout(()=>el.classList.remove("snap"),220); };
  el.addEventListener("pointerup",end); el.addEventListener("pointercancel",end);
  el.addEventListener("click",e=>{ e.stopPropagation(); if(moved){ moved=false; return; } dropHint(); cfg.open(); });

  addEventListener("resize",queue); addEventListener("scroll",queue,{passive:true});
  window.visualViewport?.addEventListener("resize",queue);
  document.addEventListener("focusin",queue); document.addEventListener("focusout",()=>setTimeout(queue,60));
  new MutationObserver(list=>{ if(list.some(m=>m.target!==hint && !el.contains(m.target) && ![...m.addedNodes].includes(hint))) queue(); }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class","hidden"]});
}

window.QTeam={
  mount(options){
    cfg=options; if(el){ queue(); return; }
    build(); draw(); place();
    let seen=false; try{ seen=localStorage.getItem(HINT)==="1"; localStorage.setItem(HINT,"1"); }catch(e){}
    if(!seen){ setTimeout(()=>{ if(!cfg.visible()) return; hint=document.createElement("div"); hint.className="tmb-hint"; hint.textContent="راسل فريق قضيتي"; document.body.appendChild(hint); place(); setTimeout(dropHint,5000); },800); }
  },
  set(n){ count=+n||0; draw(); }
};
})();
