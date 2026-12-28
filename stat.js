// قضيتي: عدّاد زيارات مجمّع (أعداد يومية فقط، بلا أي معرّف للزائر). يرسل «من وين إجه» كتصنيف عام لا غير.
(function(){
  var API="https://dxvwfwhoevcasbkeidlk.supabase.co/rest/v1/rpc/log_stat", KEY="sb_publishable_O0MC7wv_-BGsrc-NaoAOqA_c4tCma8Y";
  var ME=document.currentScript;
  var get=function(s,k){ try{ return window[s].getItem(k); }catch(e){ return null; } };
  var set=function(s,k,v){ try{ window[s].setItem(k,v); }catch(e){} };
  var skip=function(){ return get("localStorage","qd_nostat")==="1" || navigator.webdriver===true || /googlebot|inspectiontool|adsbot|bingbot|yandexbot|baiduspider|duckduckbot|applebot|facebookexternalhit|headless|lighthouse|crawler|spider/i.test(navigator.userAgent); };
  var TAG={ig:"instagram",instagram:"instagram",fb:"facebook",facebook:"facebook",tt:"tiktok",tiktok:"tiktok",snap:"snapchat",snapchat:"snapchat",wa:"whatsapp",whatsapp:"whatsapp",tg:"telegram",telegram:"telegram",google:"google"};
  function source(){
    var ua=navigator.userAgent||"", ref=document.referrer||"", q=new URLSearchParams(location.search), h="";
    var tag=TAG[(q.get("utm_source")||"").toLowerCase()]; if(tag) return tag;
    if(/Instagram/.test(ua)) return "instagram";
    if(/FBAN|FBAV|FB_IAB/.test(ua)) return "facebook";
    if(/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
    if(/Snapchat/.test(ua)) return "snapchat";
    var installed=false; try{ installed=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true||ref.indexOf("android-app://")===0||/^(play|ios)$/.test(q.get("src")||""); }catch(e){}
    try{ h=ref?new URL(ref).hostname.toLowerCase():""; }catch(e){}
    if(/^android-app:\/\/(com\.google\.android\.(googlequicksearchbox|gm$))/.test(ref)||/^(www\.)?google\.[a-z.]+$/.test(h)) return "google";
    if(/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/.test(h)||/^android-app:\/\/com\.facebook\./.test(ref)) return "facebook";
    if(/(^|\.)instagram\.com$/.test(h)) return "instagram";
    if(/(^|\.)tiktok\.com$/.test(h)) return "tiktok";
    if(/(^|\.)snapchat\.com$/.test(h)) return "snapchat";
    if(/(^|\.)(whatsapp\.com|wa\.me)$/.test(h)||/^android-app:\/\/com\.whatsapp/.test(ref)) return "whatsapp";
    if(/(^|\.)(t\.me|telegram\.org)$/.test(h)||/^android-app:\/\/org\.telegram/.test(ref)) return "telegram";
    if(/(^|\.)(bing\.com|yahoo\.com|duckduckgo\.com|yandex\.[a-z.]+|ecosia\.org)$/.test(h)) return "search";
    if(q.get("fbclid")) return "facebook";
    if(installed) return "installed";
    if(h===location.hostname) return "internal";
    if(!ref) return "direct";
    return "other";
  }
  function post(kind,dim){ try{ fetch(API,{method:"POST",keepalive:true,headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify({p_kind:kind,p_dim:dim||""})}).catch(function(){}); }catch(e){} }
  // مصدر أول صفحة بالجلسة فقط (مرة واحدة لكل تبويب)
  function land(site,send){
    if(skip()) return;
    if(!get("sessionStorage","qd_src")){ set("sessionStorage","qd_src","1"); (send||post)("src",site+"|"+source()); }
    try{ var u=new URL(location.href); if(u.searchParams.has("utm_source")){ u.searchParams.delete("utm_source"); history.replaceState(history.state,"",u.pathname+u.search+u.hash); } }catch(e){}
  }
  // زيارة تطبيق المحامين: مرة لكل جلسة
  function visit(){
    if(skip()||get("sessionStorage","qd_pv")) return; set("sessionStorage","qd_pv","1");
    var app=false; try{ app=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true||(document.referrer||"").indexOf("android-app://")===0; }catch(e){}
    post("pro_visit",app?"app":"web"); land("pro");
  }
  window.qdStats={land:land,visit:visit,skip:skip,source:source};
  // صفحات القوانين وصفحة التعريف: يكفي سطر <script data-site="…">
  var site=ME&&ME.getAttribute("data-site");
  if(site&&!skip()){
    if(site==="law") post("law_view","");
    if(site==="join"&&!get("sessionStorage","qd_jv")){ set("sessionStorage","qd_jv","1"); post("join_view",""); }
    land(site==="law"?"law":"pro");
  }
})();
