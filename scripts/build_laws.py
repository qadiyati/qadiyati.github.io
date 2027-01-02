#!/usr/bin/env python3
"""يولّد صفحات ثابتة لكل قانون وقرار (للظهور بمحركات البحث) + صفحة لكل مادة بالقوانين الأساسية + فهارس + sitemap."""
import json, os, re, html, time, hashlib, urllib.request, urllib.error, datetime
URL="https://dxvwfwhoevcasbkeidlk.supabase.co/rest/v1/"
KEY="sb_publishable_O0MC7wv_-BGsrc-NaoAOqA_c4tCma8Y"
SITE="https://qadiyati.app/"
OUT=os.environ.get("LAWS_OUT","law")
ROOT=os.environ.get("LAWS_ROOT",".")      # مكان sitemap و robots و data/seo-lastmod.json
APP=SITE+"lawyers.html"                     # تطبيق قضيتي للناس
def fetch(url):
    # إعادة المحاولة عند أخطاء الخادم المؤقتة
    for t in range(5):
        try:
            req=urllib.request.Request(url,headers={"apikey":KEY,"Authorization":"Bearer "+KEY})
            with urllib.request.urlopen(req,timeout=120) as r: return json.load(r)
        except (urllib.error.HTTPError,urllib.error.URLError,TimeoutError) as x:
            if t==4 or (isinstance(x,urllib.error.HTTPError) and x.code<500): raise
            time.sleep(5*(t+1))
def get(path):
    # ترقيم بالمفتاح (id) بدل offset: كل صفحة سريعة مهما بعدت، فما تتجاوز مهلة 3 ثواني
    out=[]; last=0
    while True:
        d=fetch(URL+path+f"&id=gt.{last}&order=id&limit=1000")
        out+=d
        if len(d)<1000: return out
        last=d[-1]["id"]
e=html.escape
LAT=str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹","01234567890123456789")
def lat(t): return str(t or "").translate(LAT)
def iso(d):
    # "٠٨-٠٩-١٩٥١" → "1951-09-08"
    m=re.match(r"^(\d{1,2})-(\d{1,2})-(\d{4})$",lat(d).strip())
    if not m: return None
    try: return datetime.date(int(m[3]),int(m[2]),int(m[1])).isoformat()
    except ValueError: return None
def core(t):
    # الاسم بدون "رقم (..) لسنة .."
    return re.sub(r"\s+(?:المرقم|رقم)\s*\(?\s*[\d٠-٩/]+\s*\)?.*$","",t or "").strip() or (t or "")
def plain(t): return str(t or "").replace("ـ","")   # بدون تطويل حتى يطابق بحث الناس
def full_name(l):
    # الاسم مع الرقم والسنة بالأرقام اللاتينية (الناس تكتب "رقم 188 لسنة 1959" بجوجل)
    n=lat(l.get("law_number")).strip(); y=l.get("law_year")
    t=plain(lat(l["title"]))
    if re.search(r"\([^)]*رقم",t): return t   # مثل «(ملحق القانون رقم 1 لسنة 2025)»
    m=re.match(r"قانون\s+رقم\s*\(?\s*(\d+)\s*\)?\s*لسنة\s*\(?\s*(\d{4})",t)
    if m and m[1]==n: y=int(m[2])   # سنة القانون من اسمه، مو سنة النشر بالجريدة
    if n and y and l.get("kind")=="law": return f"{core(plain(lat(l['title'])))} رقم {n} لسنة {y}"
    return plain(lat(l["title"]))
def seo_name(l):
    # اسم العنوان بمحرك البحث: الناس تكتب "قانون العقوبات العراقي"
    name=full_name(l)
    if not l.get("featured") or l["kind"]!="law" or l.get("region") or "عراق" in name: return name
    base=name.split(" رقم ")[0]
    if not base.startswith("قانون ") or len(base.split())<2: return name
    return base+" العراقي"+name[len(base):]

laws=get("laws?select=id,title,law_number,law_year,law_date,category,status,gazette,source_url,articles_count,kind,featured,region")
arts={}
for a in get("law_articles?select=id,law_id,seq,article_label,article_no,heading,body"):
    arts.setdefault(a["law_id"],[]).append(a)
for A in arts.values(): A.sort(key=lambda a:a["seq"])
os.makedirs(OUT,exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith(".html"): os.remove(os.path.join(OUT,f))
# ملف تنسيق واحد لكل الصفحات بدل تكراره بكل صفحة
CSS="""@font-face{font-family:"IBM Plex Sans Arabic";src:url("/fonts/IBMPlexSansArabic-Regular.woff2") format("woff2");font-weight:400;font-display:swap}@font-face{font-family:"IBM Plex Sans Arabic";src:url("/fonts/IBMPlexSansArabic-Bold.woff2") format("woff2");font-weight:700;font-display:swap}
body{margin:0;background:#f5f5f2;color:#17223a;font:17px/1.9 "IBM Plex Sans Arabic",system-ui,"Segoe UI",Tahoma,sans-serif;padding-bottom:84px;-webkit-tap-highlight-color:transparent}a{color:#1f3358}.w{max-width:860px;margin:0 auto;padding:0 16px}header{background:linear-gradient(160deg,#111c33,#28406b);color:#fff;padding:14px 0 18px;padding-top:calc(14px + env(safe-area-inset-top));border-radius:0 0 30px 30px}header a{color:#fff;text-decoration:none;font-weight:700}h1{font-size:26px;line-height:1.5;margin:22px 0 6px;text-wrap:balance}.m{color:#5f6876;font-size:14px}.bc{font-size:14px;margin-top:14px;color:#5f6876}.bc a{text-decoration:none}.cta{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}.cta a{background:#1f3358;color:#fff;border-radius:999px;padding:10px 16px;min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;text-decoration:none;font-weight:700}.cta a.s{background:#1b2a41}
article{background:#fff;border:1px solid #e3e5ea;border-radius:20px 0 20px 20px;padding:14px 16px;margin:14px 0;content-visibility:auto;contain-intrinsic-size:auto 180px;scroll-margin-top:12px}article:target{border-color:#d9b25e;box-shadow:0 0 0 3px #d9b25e55}article h2{font-size:19px;margin:0}article h2 a{color:inherit;text-decoration:none}article .h{font-size:14px;color:#5f6876}article p{white-space:pre-wrap;margin:8px 0 0;overflow-wrap:anywhere}
.nav2{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin:16px 0;background:#fff;border:1px solid #e3e5ea;border-radius:24px;padding:12px}.jump{display:flex;gap:8px}.jump input{flex:1;min-width:0;border:1px solid #e2e6ec;border-radius:999px;padding:10px 16px;min-height:46px;font:inherit;font-size:16px;color:#17223a;background:#f5f5f2}.jump button{border:0;border-radius:999px;background:#1f3358;color:#fff;font:inherit;font-weight:700;padding:0 18px;min-height:46px;cursor:pointer}
details.toc>summary{cursor:pointer;font-weight:700;font-size:15px;list-style:none;display:flex;justify-content:space-between;align-items:center;min-height:40px}details.toc>summary::-webkit-details-marker{display:none}details.toc>summary::after{content:"+";font-size:22px;color:#1f3358}details.toc[open]>summary::after{content:"−"}details.toc nav{font-size:14px;line-height:2.3;max-height:50vh;overflow-y:auto;padding-top:6px}details.toc nav a{margin-inline-end:10px;white-space:nowrap}
.intro{background:#fff;border:1px solid #e3e5ea;border-top:4px solid #d9b25e;border-radius:24px;padding:14px 16px;margin:14px 0}.intro p{margin:0 0 8px}.intro h2{font-size:16px;margin:12px 0 8px}.intro nav{display:flex;flex-wrap:wrap;gap:8px}.intro nav a{border:1px solid #e3e5ea;border-radius:999px;padding:6px 14px;min-height:40px;box-sizing:border-box;display:inline-flex;align-items:center;font-size:14px;font-weight:700;text-decoration:none;color:#1f3358;background:#f5f5f2}
nav.toc{font-size:14px;line-height:2.2}nav.toc a{margin-inline-end:10px}nav.pn{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:12px 0;font-weight:600}.box{background:linear-gradient(160deg,#111c33,#28406b);color:#fff;border-radius:24px;padding:16px;margin:16px 0}.box b{display:block;font-size:18px;margin-bottom:4px}.box p{margin:0 0 10px;font-size:15px}.box a{display:inline-block;background:#d9b25e;color:#17223a;border-radius:999px;padding:9px 16px;text-decoration:none;font-weight:700;margin:4px 0 0 6px}.box a.s{background:transparent;color:#fff;border:1px solid #d9b25e}ul{padding-inline-start:20px}footer{color:#5f6876;font-size:14px;padding:20px 0 40px}.app{position:fixed;inset-inline:0;bottom:0;background:#1b2a41;color:#fff;padding:10px 16px calc(10px + env(safe-area-inset-bottom));display:flex;align-items:center;justify-content:center;gap:12px;font-size:14px;box-shadow:0 -4px 16px rgba(27,42,65,.18);z-index:9}.app a{background:#d9b25e;color:#1b2a41;border-radius:999px;padding:8px 16px;text-decoration:none;font-weight:700;white-space:nowrap}
@media(prefers-color-scheme:dark){body{background:#0f141b;color:#e7ebf1}article,.nav2,.intro{background:#18202f;border-color:#2a3446}.intro{border-top-color:#d9b25e}.intro nav a{background:#0f141b;color:#e6c476;border-color:#2a3446}.jump input{background:#0f141b;color:#e7ebf1;border-color:#263142}a{color:#e6c476}.m,.bc,article .h,footer{color:#9aa4b2}details.toc>summary::after{color:#e6c476}}"""
with open(f"{OUT}/s.css","w",encoding="utf-8") as f: f.write(CSS)
APPBAR=f'<div class="app"><span>ابحث بكل القوانين العراقية من هاتفك</span><a href="{APP}#laws">افتح تطبيق قضيتي</a></div>'
pages={}   # الرابط → المحتوى (حتى نعرف تاريخ آخر تغيير حقيقي)
def page(path,title,desc,body,canon,ld=None):
    stat=f'<script src="{SITE}stat.js?v=1" data-site="law" defer></script>'  # عدّاد مشاهدات مجمّع
    lds="".join('<script type="application/ld+json">'+json.dumps(x,ensure_ascii=False)+'</script>' for x in (ld if isinstance(ld,list) else [ld] if ld else []))
    h=f"""<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">{stat}<title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{canon}"><meta property="og:type" content="article"><meta property="og:site_name" content="قضيتي"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="{SITE}og-lawyers.png"><meta property="og:url" content="{canon}"><meta property="og:locale" content="ar_IQ"><link rel="icon" href="{SITE}icon-192.png"><meta name="theme-color" content="#1b2a41"><link rel="stylesheet" href="{SITE}law/s.css?v=4">{lds}</head><body><header><div class="w"><a href="{SITE}law/">قضيتي · القوانين العراقية</a></div></header><main class="w">{body}</main><footer class="w">النصوص منقولة من قاعدة التشريعات العراقية الرسمية للاطّلاع فقط، ولا تُعدّ استشارة قانونية. تأكد من آخر تعديل في المصدر، وراجع محامياً قبل أن تتخذ أي إجراء. · <a href="{APP}">قضيتي - قانونك ببساطة ودليل المحامين</a> · <a href="{SITE}join.html">قضيتي للقانونيين</a></footer>{APPBAR}</body></html>"""
    with open(path,"w",encoding="utf-8") as f: f.write(h)
    pages[canon]=h.replace(stat,"")  # العدّاد ما يغيّر تاريخ الصفحة بخريطة الموقع
def crumbs(items):
    # مسار الصفحة لجوجل
    return {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i+1,"name":n,"item":u} for i,(n,u) in enumerate(items)]}
def bc_html(items): return '<nav class="bc">'+" ‹ ".join(f'<a href="{u}">{e(n)}</a>' for n,u in items)+'</nav>'
CTA=f'<div class="cta"><a href="{APP}">تحتاج محامياً في هذا الموضوع؟</a><a class="s" href="{APP}#laws">ابحث في القوانين والقرارات</a></div>'
def appbox(link,what):
    return f'<div class="box"><b>{e(what)}</b><p>بتطبيق «قضيتي» تبحث بكل القوانين والقرارات العراقية، وتشارك المادة، وتلقى محامياً حسب محافظتك واختصاصه.</p><a href="{link}">افتح بتطبيق قضيتي</a><a class="s" href="{APP}">دليل المحامين</a></div>'
# مقدمة قصيرة وقوانين قريبة فوق نص أكثر القوانين بحثاً (المفتاح = رقم القانون بقاعدة البيانات)
INTRO={
 5:(["قانون العقوبات رقم 111 لسنة 1969 هو القانون الرئيسي للجرائم وعقوباتها في العراق. ينقسم إلى أربعة كتب: المبادئ العامة، ثم الجرائم المضرة بالمصلحة العامة، ثم الجرائم الواقعة على الأشخاص، ثم المخالفات. تبدأ مواد القتل العمد من المادة 405، والسرقة من المادة 439، والاحتيال من المادة 456.",
     "كثير من مبالغ الغرامات المكتوبة في المواد قديمة. القانون رقم 6 لسنة 2008 وضع للغرامة حداً أدنى وحداً أعلى بحسب نوع الجريمة: مخالفة أو جنحة أو جناية."],
    [(6,"أصول المحاكمات الجزائية"),(7364,"قانون تعديل الغرامات رقم 6 لسنة 2008"),(14,"رعاية الأحداث"),(15,"المخدرات والمؤثرات العقلية"),(27,"مكافحة الإرهاب")]),
 3:(["قانون الأحوال الشخصية رقم 188 لسنة 1959 ينظم الزواج والطلاق والتفريق والعدة والنسب والحضانة والنفقة والوصية والميراث.",
     "القانون رقم 1 لسنة 2025 أجاز للعراقي المسلم والعراقية المسلمة اختيار تطبيق أحكام المذهب الشيعي الجعفري على أحوالهما الشخصية، بشروط وإجراءات أمام محكمة الأحوال الشخصية. إذا اختارها الزوجان عند عقد الزواج وتسجيله، تسري عليهما وعلى أولادهما القاصرين ولا يمكنهما تغيير الاختيار لاحقاً. أما العقود المسجلة قبل نفاذ القانون فلها شروط خاصة مذكورة في نصه. وهذه الأحكام مجموعة في مدونة منفصلة.",
     "في إقليم كوردستان عُدّل تطبيق قانون الأحوال الشخصية رقم 188 لسنة 1959 بالقانون رقم 15 لسنة 2008 الصادر في الإقليم."],
    [(20,"القانون رقم 1 لسنة 2025"),(19,"مدونة الأحكام الجعفرية"),(10,"رعاية القاصرين"),(4,"المرافعات المدنية"),(178,"الأحوال الشخصية للأجانب")]),
 17:(["القانون المدني رقم 40 لسنة 1951 ينظم المعاملات بين الناس: العقود مثل البيع والإيجار والمقاولة والوكالة والكفالة، والتعويض عن الضرر، والملكية والرهن وحقوق الامتياز. أرقام مواده تصل إلى 1383، ونُفذ بعد سنتين من نشره في أيلول 1951.",
      "مواد الإثبات التي كانت فيه، من 444 إلى 505، ألغاها قانون الإثبات رقم 107 لسنة 1979، ومعها المادة 13."],
     [(7,"قانون الإثبات"),(4,"المرافعات المدنية"),(8,"قانون التنفيذ"),(11,"قانون التجارة"),(13,"إيجار العقار"),(21,"التسجيل العقاري")]),
}
def intro_html(i,have):
    if i not in INTRO: return ""
    paras,rel=INTRO[i]
    links="".join(f'<a href="{r}.html">{e(n)}</a>' for r,n in rel if r in have)
    return '<section class="intro">'+"".join(f"<p>{e(p)}</p>" for p in paras)+(f'<h2>قوانين قريبة</h2><nav>{links}</nav>' if links else "")+'</section>'
law_urls=[]; art_urls=[]
LAWS_IDX=f"{SITE}law/"
have={l["id"] for l in laws if arts.get(l["id"])}
for l in laws:
    A=arts.get(l["id"],[])
    if not A: continue
    canon=f"{SITE}law/{l['id']}.html"
    name=full_name(l); sname=seo_name(l)
    main=[a for a in A if a["heading"]!="الهوامش والتعديلات"]
    first=next((a["body"] for a in main if a.get("article_no") is not None),A[0]["body"]) or ""
    desc=re.sub(r"\s+"," ",first)[:155]
    meta=" · ".join(x for x in [(l["region"]+": يسري في الإقليم فقط") if l.get("region") else "", l.get("category") or "", str(l["law_year"] or ""), l.get("status") or "", l.get("gazette") or ""] if x)
    # صفحة لكل مادة: للقوانين الأساسية فقط (المواد اللي بنفس الرقم تنعرض سوية)
    per=set()
    if l.get("featured") and l["kind"]=="law":
        groups={}
        for a in main:
            if a.get("article_no"): groups.setdefault(a["article_no"],[]).append(a)
        nos=list(groups)
        for i,no in enumerate(nos):
            G=groups[no]; per.add(no)
            au=f"{SITE}law/{l['id']}-{no}.html"
            t=f"المادة {no} من {name}"
            prv=f'<a href="{l["id"]}-{nos[i-1]}.html">→ المادة {nos[i-1]}</a>' if i>0 else "<span></span>"
            nxt=f'<a href="{l["id"]}-{nos[i+1]}.html">المادة {nos[i+1]} ←</a>' if i+1<len(nos) else "<span></span>"
            items=[("القوانين العراقية",LAWS_IDX),(name,canon),(f"المادة {no}",au)]
            src=f' · <a href="{e(l["source_url"])}" rel="nofollow">المصدر الرسمي</a>' if l.get("source_url") else ""
            body=bc_html(items)+f'<h1>{e(t)}</h1><div class="m">{e(lat(l["title"]))}{src}</div>'
            for a in G:
                hd=f'<div class=h>{e(a["heading"])}</div>' if a.get("heading") else ""
                body+=f'<article><h2>{e(a["article_label"] or "")}</h2>{hd}<p>{e(a["body"] or "")}</p></article>'
            body+=f'<p class="m">هذا نص المادة من قاعدة التشريعات العراقية الرسمية. هوامش القانون وتعديلاته في <a href="{l["id"]}.html">القانون كاملاً</a>.</p>'
            body+=f'<nav class="pn">{prv}<a href="{l["id"]}.html#a{no}">{e(core(lat(l["title"])))} كاملاً</a>{nxt}</nav>'
            body+=appbox(f"{APP}#law={l['id']}.{no}",f"اقرأ المادة {no} وشاركها من تطبيق قضيتي")
            adesc=re.sub(r"\s+"," ",lat(" ".join(a["body"] or "" for a in G)))[:150]
            ld=[{"@context":"https://schema.org","@type":"Legislation","name":t,"legislationJurisdiction":"IQ","inLanguage":"ar","url":au,"isPartOf":{"@type":"Legislation","name":name,"url":canon}},crumbs(items)]
            page(f"{OUT}/{l['id']}-{no}.html",f"المادة {no} من {sname} | قضيتي",f"المادة {no} من {name}: {adesc}",body,au,ld)
            art_urls.append(au)
    toc=" ".join(f'<a href="#a{a["article_no"]}">{e(a["article_label"])}</a>' for a in A if a.get("article_no")) if len(A)>12 else ""
    items=[("القوانين العراقية",LAWS_IDX),(name,canon)]
    src=f' · <a href="{e(l["source_url"])}" rel="nofollow">المصدر الرسمي</a>' if l.get("source_url") else ""
    sub=e(name) if name!=l["title"] else ""
    body=bc_html(items)+f'<h1>{e(plain(l["title"]))}</h1><div class="m">{" · ".join(x for x in [sub,e(meta)] if x)}{src}</div>{CTA}'+intro_html(l['id'],have)
    if toc:
        nA=sum(1 for a in A if a.get("article_no"))
        body+=('<div class="nav2"><form class="jump" onsubmit="event.preventDefault();var n=(this.n.value||\'\').replace(/[٠-٩]/g,function(d){return \'٠١٢٣٤٥٦٧٨٩\'.indexOf(d)}).replace(/\\D/g,\'\');if(n)location.hash=\'a\'+n"><input name="n" inputmode="numeric" autocomplete="off" aria-label="رقم المادة" placeholder="اكتب رقم المادة، مثال: 25"><button>اذهب</button></form>'
               f'<details class="toc"><summary>فهرس المواد ({nA})</summary><nav>{toc}</nav></details></div>')
    seen=set()
    for a in A:
        no=a.get("article_no")
        aid=f' id="a{no}"' if no and no not in seen else ""
        lbl=e(a["article_label"] or "")
        if aid and no in per and a["heading"]!="الهوامش والتعديلات": lbl=f'<a href="{l["id"]}-{no}.html">{lbl}</a>'
        if no: seen.add(no)
        hd=f'<div class=h>{e(a["heading"])}</div>' if a.get("heading") else ""
        body+=f'<article{aid}><h2>{lbl}</h2>{hd}<p>{e(a["body"] or "")}</p></article>'
    body+=appbox(f"{APP}#laws",f"ابحث في {core(lat(l['title']))} وكل القوانين من تطبيق قضيتي")
    ld={"@context":"https://schema.org","@type":"Legislation","name":name,"legislationJurisdiction":"IQ","inLanguage":"ar","url":canon}
    if iso(l.get("law_date")): ld["legislationDate"]=iso(l["law_date"])
    if l.get("law_number"): ld["legislationIdentifier"]=lat(l["law_number"])
    nums=len({a["article_no"] for a in main if a.get("article_no")})
    ldesc=f"{sname}: النص الكامل"+(f"، عدد المواد {nums}" if nums>1 else "")+". "+lat(desc)[:90]
    page(f"{OUT}/{l['id']}.html",f"{sname} | النص الكامل · قضيتي",ldesc,body,canon,[ld,crumbs(items)])
    law_urls.append(canon)
# فهارس
idx_urls=[]
def listing(items,fname,title,intro):
    links="".join(f'<li><a href="{i["id"]}.html">{e(i["title"])}</a> <span class="m">{i["law_year"] or ""}{(" · "+e(i["region"])) if i.get("region") else ""}</span></li>' for i in items)
    page(f"{OUT}/{fname}",title,intro,f"<h1>{e(title)}</h1><p>{e(intro)}</p>{CTA}<ul>{links}</ul>",f"{SITE}law/{fname}"); idx_urls.append(f"{SITE}law/{fname}")
L=[l for l in laws if l["kind"]=="law" and arts.get(l["id"])]; D=[l for l in laws if l["kind"]=="decision" and arts.get(l["id"])]; RG=[l for l in laws if l["kind"]=="regulation" and arts.get(l["id"])]
L.sort(key=lambda x:(bool(x.get("region")),not x.get("featured"),-(x.get("law_year") or 0))); D.sort(key=lambda x:-(x.get("law_year") or 0)); RG.sort(key=lambda x:(bool(x.get("region")),-(x.get("law_year") or 0)))
lists=[]
for name,items,label in (("laws",L,"القوانين العراقية النافذة"),("decisions",D,"القرارات النافذة"),("regulations",RG,"الأنظمة والتعليمات النافذة")):
    for i in range(0,len(items),500):
        n=i//500+1; fn=f"{name}-{n}.html"; listing(items[i:i+500],fn,f"{label} ({n})",f"{label} بنصها الكامل مع آخر التعديلات.")
        lists.append((fn,f"{label} ({n})"))
feat="".join(f'<li><a href="{l["id"]}.html">{e(full_name(l))}</a></li>' for l in L if l.get("featured"))
idx=f'<h1>القوانين العراقية والأنظمة والتعليمات وقرارات مجلس قيادة الثورة والمحكمة الاتحادية</h1><p>{len(L):,} قانون نافذ و{len(D):,} قرار و{len(RG):,} نظام وتعليمات، بنصها الكامل مع آخر التعديلات، من قاعدة التشريعات العراقية الرسمية.</p>{appbox(APP+"#laws","ابحث بكل القوانين من تطبيق قضيتي")}<h2>أهم القوانين</h2><ul>{feat}</ul><h2>كل التشريعات</h2><ul>'+"".join(f'<li><a href="{fn}">{e(t)}</a></li>' for fn,t in lists)+"</ul>"
page(f"{OUT}/index.html","القوانين العراقية بنصها الكامل | قضيتي","القوانين العراقية النافذة وقرارات مجلس قيادة الثورة والمحكمة الاتحادية العليا بنصها الكامل مع آخر التعديلات، مع بحث سريع.",idx,LAWS_IDX)
idx_urls.insert(0,LAWS_IDX)
# تاريخ آخر تغيير حقيقي لكل صفحة (جوجل يتجاهل lastmod إذا كله "اليوم")
today=datetime.date.today().isoformat()
LMF=os.path.join(ROOT,"data","seo-lastmod.json")
try:
    with open(LMF,encoding="utf-8") as f: old=json.load(f)
except (OSError,ValueError): old={}
lm={}
for u,h in pages.items():
    hs=hashlib.sha1(h.encode()).hexdigest()[:12]
    o=old.get(u); lm[u]=[hs,o[1] if o and o[0]==hs else today]
os.makedirs(os.path.dirname(LMF),exist_ok=True)
with open(LMF,"w",encoding="utf-8") as f: json.dump(lm,f,ensure_ascii=False,separators=(",",":"),sort_keys=True)
def smap(fname,urls):
    with open(os.path.join(ROOT,fname),"w",encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+"".join(f"<url><loc>{u}</loc>"+(f"<lastmod>{lm[u][1]}</lastmod>" if u in lm else "")+"</url>\n" for u in urls)+"</urlset>\n")
    return max((lm[u][1] for u in urls if u in lm),default=today)
base=[SITE,SITE+"lawyers.html",SITE+"join.html",SITE+"privacy.html"]
maps=[("sitemap-main.xml",smap("sitemap-main.xml",base+idx_urls)),("sitemap-laws.xml",smap("sitemap-laws.xml",law_urls)),("sitemap-articles.xml",smap("sitemap-articles.xml",art_urls))]
with open(os.path.join(ROOT,"sitemap.xml"),"w",encoding="utf-8") as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+"".join(f"<sitemap><loc>{SITE}{n}</loc><lastmod>{d}</lastmod></sitemap>\n" for n,d in maps)+"</sitemapindex>\n")
with open(os.path.join(ROOT,"robots.txt"),"w") as f: f.write(f"User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /shot-laws.html\nSitemap: {SITE}sitemap.xml\n")
print(len(law_urls),"law pages,",len(art_urls),"article pages,",len(idx_urls),"index pages")
# بيانات البحث بدون إنترنت للتطبيقين (data/off)
if os.environ.get("SKIP_OFFLINE")!="1":
    import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
    import build_offline
    man=build_offline.build(laws,[a for A in arts.values() for a in A])
    print("offline",len(man["files"]),"files",round(sum(f["s"] for f in man["files"].values())/1048576,1),"MB")
