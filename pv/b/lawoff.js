/* قضيتي: البحث بالقوانين والأنظمة والقرارات بدون إنترنت (مشترك بين تطبيق المحامين وتطبيق الناس)
   البيانات تنزل مضغوطة من data/off وتبقى مضغوطة بالجهاز، وكل تحديث ينزّل الملفات اللي تغيّرت بس. */
(function(){
"use strict";
const BASE = new URL("data/off/", document.baseURI).href;
const KINDS = ["law","regulation","decision"];
const STOP = new Set(["في","من","عن","علي","الي","او","ان","ما","لا","التي","الذي","هذا","هذه","مع","كل","قد","و","تم","اي","هو","هي","بين","حتي","اذا"]);
const PRE = /^(وال|بال|فال|كال|لل|ال)(?=[ء-ي]{2})/;
const DIG = {"٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9","۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9"};
const norm = t => String(t||"").replace(/[ً-ْـٰ]/g,"").replace(/[٠-٩۰-۹]/g,d=>DIG[d]).replace(/[إأآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
const tokens = t => (norm(t).match(/[ء-ي0-9]+/g)||[]).map(w=>w.replace(PRE,"")).filter(w=>w.length>=2||/^\d+$/.test(w));
const KEY = "qd_off2_state";
const st = () => { try{ return JSON.parse(localStorage.getItem(KEY)||"{}"); }catch(e){ return {}; } };
const setSt = o => { try{ localStorage.setItem(KEY, JSON.stringify({...st(), ...o})); }catch(e){} };

/* ---------- التخزين ---------- */
let dbp=null;
function db(){ if(dbp) return dbp; dbp=new Promise((res,rej)=>{ if(!window.indexedDB) return rej(new Error("no idb")); const r=indexedDB.open("qd_off2",1);
  r.onupgradeneeded=()=>{ r.result.createObjectStore("files",{keyPath:"name"}); };
  r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); dbp.catch(()=>{ dbp=null; }); return dbp; }
async function idb(mode,fn){ const d=await db(); return new Promise((res,rej)=>{ const t=d.transaction("files",mode), o=t.objectStore("files"); let out; const r=fn(o); if(r) r.onsuccess=()=>{ out=r.result; }; t.oncomplete=()=>res(out); t.onerror=()=>rej(t.error); t.onabort=()=>rej(t.error); }); }
const getFile = n => idb("readonly",o=>o.get(n));
const putFile = rec => idb("readwrite",o=>o.put(rec));
const delFile = n => idb("readwrite",o=>o.delete(n));
const listFiles = () => idb("readonly",o=>o.getAllKeys());

async function gunzip(buf){ const s=new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip")); return new Response(s).arrayBuffer(); }
const utf8 = new TextDecoder();
async function readJSON(name){ const r=await getFile(name); if(!r) return null; return JSON.parse(utf8.decode(await gunzip(r.buf))); }

/* ---------- التنزيل والتحديث ---------- */
const supported = () => !!(window.indexedDB && window.DecompressionStream && window.fetch);
let syncing=null; const listeners=new Set();
function emit(){ const s=status(); listeners.forEach(f=>{ try{ f(s); }catch(e){} }); }
function status(){ const s=st(); return { supported:supported(), ready:!!s.ready, t:s.t||0, bytes:s.bytes||0, busy:!!syncing, done:s.done||0, total:s.total||0, need:s.need||0 }; }
function onWifi(){ const c=navigator.connection; if(!c) return true; if(c.saveData) return false; if(c.type) return c.type==="wifi"||c.type==="ethernet"; return !/2g/.test(c.effectiveType||""); }
/* auto: بالخلفية. أول تنزيل كامل على الواي فاي بس (إلا إذا المستخدم ضغط تنزيل)، والتحديثات الصغيرة على أي اتصال */
function sync(opts={}){ if(syncing) return syncing; if(!supported()||!navigator.onLine) return Promise.resolve(status());
  syncing=(async()=>{
    try{
      const s=st(); if(!opts.force && s.checked && Date.now()-s.checked<6*3600e3) return status();
      const man=await (await fetch(BASE+"manifest.json?t="+Date.now(),{cache:"no-store"})).json();
      const have=new Set(await listFiles()); const hs=st().hs||{};
      const need=[]; let bytes=0;
      for(const [n,f] of Object.entries(man.files)){ bytes+=f.s; if(!have.has(n)||hs[n]!==f.h) need.push([n,f]); }
      const needBytes=need.reduce((a,[,f])=>a+f.s,0);
      if(!opts.force && !s.ready && needBytes>3e6 && !onWifi()){ setSt({need:needBytes,checked:0}); return status(); }
      setSt({total:need.length,done:0,need:needBytes}); emit();
      // الفهارس وقائمة التشريعات أولاً حتى البحث يشتغل بسرعة
      need.sort((a,b)=>(a[0][0]==="t")-(b[0][0]==="t"));
      let i=0;
      const worker=async()=>{ while(i<need.length){ const [n,f]=need[i++]; const r=await fetch(BASE+n+"?h="+f.h); if(!r.ok) throw new Error("dl "+n); const buf=await r.arrayBuffer(); await putFile({name:n,h:f.h,buf}); const s2=st(); setSt({done:(s2.done||0)+1,hs:{...(s2.hs||{}),[n]:f.h}}); emit(); await new Promise(r=>setTimeout(r,30)); } };
      await Promise.all([worker(),worker(),worker()]);
      const hs2=st().hs||{}; for(const n of have) if(!man.files[n]){ await delFile(n); delete hs2[n]; } setSt({hs:hs2});
      if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
      setSt({ready:true,t:man.t,bytes,man:{t:man.t,B:man.B,files:Object.fromEntries(Object.entries(man.files).map(([n,f])=>[n,{h:f.h,chunks:f.chunks}]))},checked:Date.now(),need:0,total:0,done:0});
      cache.clear(); idx.clear(); metaP=null;
      try{ indexedDB.deleteDatabase("qd_laws"); localStorage.removeItem("qd_laws_off_v1"); }catch(e){}
    }catch(e){ console.warn("lawoff sync",e); }
    finally{ syncing=null; emit(); }
    return status();
  })(); emit(); return syncing; }

/* ---------- قراءة البيانات ---------- */
let metaP=null;
function laws(){ if(!metaP) metaP=readJSON("laws.json.gz").then(a=>(a||[]).map(m=>({id:m[0],title:m[1],kind:m[2],law_year:m[3],featured:!!m[4],region:m[5],articles_count:m[6],category:m[7],law_number:m[8],source_url:m[9]}))); metaP.catch(()=>{ metaP=null; }); return metaP; }
let lawMapP=null; const lawMap=()=> (lawMapP=lawMapP||laws().then(a=>new Map(a.map(l=>[l.id,l]))));
const cache=new Map();
async function chunk(name){ if(cache.has(name)){ const v=cache.get(name); cache.delete(name); cache.set(name,v); return v; }
  const v=readJSON(name).then(x=>x||{}); cache.set(name,v); if(cache.size>24) cache.delete(cache.keys().next().value); return v; }
const B=()=> (st().man||{}).B||100;
async function rawOf(id){ id=Number(id); const L=(await lawMap()).get(id); if(!L) return []; const c=await chunk(`t-${L.kind}-${Math.floor(id/B())}.json.gz`); return c[id]||[]; }
const artObj=(id,a,i)=>({law_id:Number(id),seq:i,article_label:a[0],heading:a[1],body:a[2],article_no:a[3]??null});
async function artsOf(id){ return (await rawOf(id)).map((a,i)=>artObj(id,a,i)); }

/* ---------- الفهرس ---------- */
const idx=new Map();
function parseIndex(buf){ const dv=new DataView(buf); let p=0; const hl=dv.getUint32(p,true); p+=4; const head=JSON.parse(utf8.decode(new Uint8Array(buf,p,hl))); p+=hl; p+=(4-p%4)%4;
  const tl=dv.getUint32(p,true); p+=4; const toks=tl?utf8.decode(new Uint8Array(buf,p,tl)).split("\n"):[]; p+=tl; p+=(4-p%4)%4;
  const n=dv.getUint32(p,true); p+=4; const offs=new Uint32Array(buf.slice(p,p+4*(n+1))); p+=4*(n+1); const post=new Uint8Array(buf,p);
  let tot=0; head.docs.forEach(d=>tot+=d[1]); const dLaw=new Int32Array(tot), dPos=new Int32Array(tot); let o=0; for(const [lid,c] of head.docs) for(let i=0;i<c;i++){ dLaw[o]=lid; dPos[o]=i; o++; }
  return {toks,offs,post,dLaw,dPos,n:tot}; }
async function loadIndex(kind){ if(idx.has(kind)) return idx.get(kind);
  const p=(async()=>{ const out=[]; const man=st().man||{files:{}};
    for(const n of [`i-${kind}.bin.gz`,`d-${kind}.bin.gz`]){ const r=await getFile(n); if(!r) continue; const ix=parseIndex(await gunzip(r.buf)); ix.delta=n[0]==="d"; out.push(ix); }
    // التشريعات اللي بالفرق تُقرأ من الفرق بس، لأن نسختها بالأساس قديمة
    const d=out.find(x=>x.delta); if(d){ d.laws=new Set(d.dLaw); out.forEach(x=>{ if(!x.delta) x.skip=d.laws; }); }
    return out; })();
  idx.set(kind,p); p.catch(()=>idx.delete(kind)); return p; }
function lower(a,t){ let lo=0,hi=a.length; while(lo<hi){ const m=(lo+hi)>>1; if(a[m]<t) lo=m+1; else hi=m; } return lo; }
function postings(ix,ti,cb){ let p=ix.offs[ti], e=ix.offs[ti+1], d=-1; const b=ix.post; while(p<e){ let v=0,s=0,c; do{ c=b[p++]; v|=(c&127)<<s; s+=7; }while(c&128); d+=v+1; cb(d); } }
/* يرجّع علامات المواد اللي بيها الكلمة: 2 = الكلمة نفسها، 1 = مشتقة منها */
function termMarks(ix,t,exact){ const m=new Uint8Array(ix.n); const ex=lower(ix.toks,t); if(ix.toks[ex]===t) postings(ix,ex,d=>{ m[d]=2; });
  if(!exact && !/^\d+$/.test(t)){ const pres=[]; if(t.length>=3) pres.push(t); if(t.length>=5&&/[اهين]$/.test(t)) pres.push(t.slice(0,-1));
    for(const pr of pres){ let i=lower(ix.toks,pr), k=0; for(;i<ix.toks.length&&ix.toks[i].startsWith(pr)&&k<4000;i++,k++){ if(ix.toks[i]!==t) postings(ix,i,d=>{ if(!m[d]) m[d]=1; }); } } }
  return m; }

/* ---------- البحث: العبارة نفسها، ثم الكلمات قريبة، ثم كل الكلمات، ثم بعضها ---------- */
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const qcache=new Map();
async function search(q,o={}){ const kind=o.kind||"law", lawId=o.law?Number(o.law):null, off=o.offset||0, lim=o.limit||30;
  const meta=await lawMap(); let k=kind; if(lawId){ const L=meta.get(lawId); if(!L) return []; k=L.kind; }
  const key=k+"|"+(lawId||"")+"|"+q; let all=qcache.get(key);
  if(!all){ all=await rank(q,k,lawId,meta); qcache.set(key,all); if(qcache.size>8) qcache.delete(qcache.keys().next().value); }
  const page=all.slice(off,off+lim), out=[];
  for(const r of page){ const L=meta.get(r.lid); const raw=(await rawOf(r.lid))[r.pos]; if(!raw) continue; const a=artObj(r.lid,raw,r.pos); out.push({...a,law_title:L?L.title:"",tier:r.tier,law_kind:L&&L.kind}); }
  return out; }
async function rank(q,kind,lawId,meta){
  const exact=/["«»“”]/.test(q); let all=[...new Set(tokens(q))]; const terms=all.filter(w=>!STOP.has(w)); const T=terms.length?terms:all; if(!T.length) return [];
  const ixs=await loadIndex(kind); const res=[]; const seen=new Set();
  // عنوان القرار أو النظام فيه العبارة: أول مادة منه بالراس
  if(kind!=="law"&&!lawId&&T.length){ const ph=" "+T.join(" "); let c=0;
    for(const L of meta.values()){ if(L.kind!==kind) continue; if((" "+tokens(L.title).join(" ")).includes(ph)){ res.push({lid:L.id,pos:0,tier:1,s:9+(L.featured?1:0)}); seen.add(L.id+":0"); if(++c>=60) break; } } }
  const rx=T.map(t=>exact||/^\d+$/.test(t)?esc(t)+"(?= |$)":esc(t)+"[^ ]*");
  const rPh=new RegExp("(^| )"+rx.join(" ")), rNear=T.length>1?new RegExp("(^| )"+rx.join(" (?:[^ ]+ ){0,3}?")):null, rRev=T.length===2?new RegExp("(^| )"+rx[1]+" (?:[^ ]+ )?"+rx[0]):null;
  for(const ix of ixs){
    const marks=T.map(t=>termMarks(ix,t,exact)); const cnt=new Uint8Array(ix.n), ex1=new Uint8Array(ix.n);
    marks.forEach(m=>{ for(let d=0;d<ix.n;d++) if(m[d]){ cnt[d]++; if(m[d]===2) ex1[d]++; } });
    const full=[], some=[];
    for(let d=0;d<ix.n;d++){ if(!cnt[d]) continue; const lid=ix.dLaw[d]; if(ix.skip&&ix.skip.has(lid)) continue; if(lawId&&lid!==lawId) continue; if(!meta.has(lid)) continue;
      (cnt[d]===T.length?full:some).push(d); }
    const fw=d=>{ const L=meta.get(ix.dLaw[d]); return (L.featured?1.5:1)*(L.region?0.7:1)*(/تعديل/.test(L.title)?0.75:1); };
    if(full.length<=2500){
      for(const d of full){ const raw=(await rawOf(ix.dLaw[d]))[ix.dPos[d]]; if(!raw) continue; const a={heading:raw[1],body:raw[2],article_label:raw[0],article_no:raw[3]??null}; const h=" "+tokens(a.heading).join(" ")+" ", b=" "+tokens(a.body).join(" ")+" ";
        const s=h+b; let tier=rPh.test(s)?1:(rNear&&(rNear.test(s)||(rRev&&rRev.test(s))))?2:3; if(exact&&tier!==1) continue;
        if(T.length===1&&tier===1&&!ex1[d]) tier=3;
        let occ=0; for(const r of rx){ const m=s.match(new RegExp("(^| )"+r,"g")); occ+=m?m.length:0; }
        let sc=occ/Math.sqrt(4+s.length/40)*fw(d); if(rPh.test(h)) sc*=2; if(/مبدأ القرار/.test(a.article_label||"")) sc*=1.3; if(a.article_no==null) sc*=0.85;
        res.push({lid:ix.dLaw[d],pos:ix.dPos[d],tier,s:sc}); }
    } else {
      for(const d of full) res.push({lid:ix.dLaw[d],pos:ix.dPos[d],tier:ex1[d]===T.length?(T.length===1?1:3):3,s:fw(d)*(ex1[d]+1)});
    }
    if(!exact&&T.length>1) for(const d of some) res.push({lid:ix.dLaw[d],pos:ix.dPos[d],tier:4,s:cnt[d]*2+ex1[d]+fw(d)});
  }
  const out=[]; res.sort((a,b)=>a.tier-b.tier||(!!meta.get(a.lid).region)-(!!meta.get(b.lid).region)||b.s-a.s||a.lid-b.lid||a.pos-b.pos);
  const used=new Set(); for(const r of res){ const k2=r.lid+":"+r.pos; if(used.has(k2)) continue; used.add(k2); out.push(r); if(out.length>=300) break; }
  return out; }

window.LawOff = { sync, status, onChange:f=>{ listeners.add(f); return ()=>listeners.delete(f); }, laws, artsOf, search, norm, tokens, supported, onWifi };
})();
