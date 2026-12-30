/* تطبيق الآيفون (الإصدار 1.0.1 وما بعده): دخول أبل وجوجل وإشعارات أبل.
   ما يشتغل إلا داخل غلاف الآيفون اللي بيه الإضافات؛ الويب وأندرويد ونسخة 1.0.0 ما يتغير عليهم شي. */
(function(){
  const C=window.Capacitor, P=C&&C.Plugins;
  const ios=!!(C&&C.getPlatform&&C.getPlatform()==="ios"&&P);
  const Q=window.QNative={hasAuth:ios&&!!P.SocialLogin, hasPush:ios&&!!P.PushNotifications, token:""};
  /* معرّف جوجل للآيفون يجي من نسخة التطبيق نفسها (ملف google-ios-client-id.txt بمستودع الآيفون)،
     حتى ما ينطلب دخول جوجل من نسخة ما بيها رابط الرجوع */
  const GOOGLE_IOS_ID=(navigator.userAgent.match(/QDGoogle\/([0-9a-z-]+\.apps\.googleusercontent\.com)/i)||[])[1]||"";
  if(Q.hasAuth&&!GOOGLE_IOS_ID) Q.noGoogle=true;

  const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
  let ready=null;
  const init=()=>ready||(ready=P.SocialLogin.initialize(Object.assign({apple:{}},GOOGLE_IOS_ID?{google:{iOSClientId:GOOGLE_IOS_ID,mode:"online"}}:{})));

  /* يرجّع: null نجح، "" المستخدم ألغى، نص = رسالة خطأ */
  Q.signIn=async function(prov,sb){
    try{
      await init();
      const raw=hex(crypto.getRandomValues(new Uint8Array(32)));
      const nonce=hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)));
      const r=await P.SocialLogin.login({provider:prov,options:{nonce,...(prov==="google"?{scopes:["email","profile"]}:{})}});
      const res=r&&r.result; if(!res||!res.idToken) return "تعذّر الدخول، حاول مرة ثانية";
      const {data,error}=await sb.auth.signInWithIdToken({provider:prov,token:res.idToken,nonce:raw});
      if(error){ console.warn(error); return "تعذّر الدخول، حاول مرة ثانية"; }
      if(prov==="apple"){
        const p=res.profile||{}, name=[p.givenName,p.familyName].filter(Boolean).join(" ");
        if(name&&!data.user?.user_metadata?.full_name) await sb.auth.updateUser({data:{full_name:name}}).catch(()=>{});
        /* نحفظ رمز أبل بالخادم حتى نلغيه إذا حذف المستخدم حسابه (شرط أبل) */
        const code=res.authorizationCode||res.accessToken?.token; if(code) await sb.functions.invoke("apple-token",{body:{action:"save",code}}).catch(()=>{});
      }
      return null;
    }catch(e){ console.warn(e); return e?.code==="USER_CANCELLED"||/cancel/i.test(String(e?.message||""))?"":"تعذّر الدخول، حاول مرة ثانية"; }
  };

  if(!Q.hasPush) return;
  /* داخل الآيفون ماكو Notification بالمتصفح، فنقدّمها من إشعارات أبل حتى تشتغل نفس أزرار التطبيق */
  const N=function(){ throw new Error("native"); };
  let perm="default";
  Object.defineProperty(N,"permission",{get:()=>perm});
  const map=s=>s==="granted"?"granted":s==="denied"?"denied":"default";
  N.requestPermission=async()=>{ let s=(await P.PushNotifications.checkPermissions()).receive; if(map(s)==="default") s=(await P.PushNotifications.requestPermissions()).receive; perm=map(s); return perm; };
  window.Notification=N;
  Q.ready=P.PushNotifications.checkPermissions().then(r=>{ perm=map(r.receive); }).catch(()=>{});

  let waiting=[];
  /* إذا فشل التفعيل نكتب السبب للمستخدم بعد رسالة التطبيق العامة، حتى نعرف وين وقف */
  const why=m=>{ Q.err=m; setTimeout(()=>{ try{ window.toast&&toast(m); }catch(e){} },3200); };
  P.PushNotifications.addListener("registration",t=>{ Q.token=t.value; waiting.splice(0).forEach(f=>f(t.value)); });
  P.PushNotifications.addListener("registrationError",e=>{ console.warn("apns",e); Q.regErr=true; waiting.splice(0).forEach(f=>f("")); });
  P.PushNotifications.addListener("pushNotificationActionPerformed",a=>{ const u=String(a?.notification?.data?.url||""); const i=u.indexOf("#"); if(i>=0) location.hash=u.slice(i); });

  Q.subscribe=async function(sb){
    Q.regErr=false;
    const tok=await new Promise(done=>{ waiting.push(done); setTimeout(()=>done(""),15000); P.PushNotifications.register().catch(()=>done("")); });
    if(!tok){ why(Q.regErr?"أبل رفضت تسجيل هذا الجهاز للإشعارات":"ما وصل رمز الإشعارات من أبل، حاول مرة ثانية"); return false; }
    const {error}=await sb.rpc("push_register_apns",{p_token:tok}); if(error){ console.warn(error); why("تعذّر حفظ رمز الإشعارات بالخادم، حاول مرة ثانية"); return false; }
    try{ localStorage.setItem("qd_apns",tok); }catch(e){}
    return true;
  };
  /* عند تسجيل الخروج: هذا الجهاز ما توصله إشعارات الحساب بعد */
  Q.forget=async function(sb){ let t=Q.token; try{ t=t||localStorage.getItem("qd_apns")||""; localStorage.removeItem("qd_apns"); }catch(e){} if(t) await sb.rpc("push_drop_apns",{p_token:t}).then(()=>{},()=>{}); };
})();
