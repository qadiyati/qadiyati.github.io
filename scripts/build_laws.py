#!/usr/bin/env python3
"""يولّد صفحات ثابتة لكل قانون وقرار (للظهور بمحركات البحث) + صفحة لكل مادة بالقوانين الأساسية + فهارس + sitemap."""
import json, os, re, html, time, hashlib, urllib.request, urllib.error, datetime
URL="https://dxvwfwhoevcasbkeidlk.supabase.co/rest/v1/"
KEY="sb_publishable_O0MC7wv_-BGsrc-NaoAOqA_c4tCma8Y"
SITE="https://qadiyati.github.io/"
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
    return re.sub(r"\s*رقم\s*\(?\s*[\d٠-٩/]+\s*\)?.*$","",t or "").strip() or (t or "")
def full_name(l):
    # الاسم مع الرقم والسنة بالأرقام اللاتينية (الناس تكتب "رقم 188 لسنة 1959" بجوجل)
    n=lat(l.get("law_number")).strip(); y=l.get("law_year")
    if n and y and l.get("kind")=="law": return f"{core(lat(l['title']))} رقم {n} لسنة {y}"
    return lat(l["title"])

laws=get("laws?select=id,title,law_number,law_year,law_date,category,status,gazette,source_url,articles_count,kind,featured,region")
arts={}
for a in get("law_articles?select=id,law_id,seq,article_label,article_no,heading,body"):
    arts.setdefault(a["law_id"],[]).append(a)
for A in arts.values(): A.sort(key=lambda a:a["seq"])
os.makedirs(OUT,exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith(".html"): os.remove(os.path.join(OUT,f))
# ملف تنسيق واحد لكل الصفحات بدل تكراره بكل صفحة
CSS="""body{margin:0;background:#f6f4ef;color:#1b2a41;font:17px/1.9 system-ui,"Segoe UI",Tahoma,sans-serif;padding-bottom:84px}a{color:#8a2a35}.w{max-width:860px;margin:0 auto;padding:0 16px}header{background:#1b2a41;color:#f6f4ef;padding:14px 0}header a{color:#f6f4ef;text-decoration:none;font-weight:700}h1{font-size:26px;line-height:1.5;margin:22px 0 6px}.m{color:#66707e;font-size:14px}.bc{font-size:14px;margin-top:14px;color:#66707e}.bc a{text-decoration:none}.cta{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}.cta a{background:#8a2a35;color:#fff;border-radius:10px;padding:8px 14px;text-decoration:none;font-weight:600}.cta a.s{background:#1b2a41}article{background:#fff;border:1px solid #e4e0d6;border-radius:14px;padding:14px 16px;margin:12px 0}article h2{font-size:19px;margin:0}article h2 a{color:inherit;text-decoration:none}article .h{font-size:13px;color:#66707e}article p{white-space:pre-wrap;margin:8px 0 0;overflow-wrap:anywhere}nav.toc{font-size:14px;line-height:2.2}nav.toc a{margin-inline-end:10px}nav.pn{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:12px 0;font-weight:600}.box{background:#1b2a41;color:#f6f4ef;border-radius:14px;padding:16px;margin:16px 0}.box b{display:block;font-size:18px;margin-bottom:4px}.box p{margin:0 0 10px;font-size:15px}.box a{display:inline-block;background:#c9a26a;color:#1b2a41;border-radius:10px;padding:9px 16px;text-decoration:none;font-weight:700;margin:4px 0 0 6px}.box a.s{background:transparent;color:#f6f4ef;border:1px solid #c9a26a}ul{padding-inline-start:20px}footer{color:#66707e;font-size:13px;padding:20px 0 40px}.app{position:fixed;inset-inline:0;bottom:0;background:#1b2a41;color:#f6f4ef;padding:10px 16px calc(10px + env(safe-area-inset-bottom));display:flex;align-items:center;justify-content:center;gap:12px;font-size:14px;box-shadow:0 -4px 16px rgba(27,42,65,.18);z-index:9}.app a{background:#c9a26a;color:#1b2a41;border-radius:999px;padding:8px 16px;text-decoration:none;font-weight:700;white-space:nowrap}"""
with open(f"{OUT}/s.css","w",encoding="utf-8") as f: f.write(CSS)
APPBAR=f'<div class="app"><span>ابحث بكل القوانين العراقية من هاتفك</span><a href="{APP}#laws">افتح تطبيق قضيتي</a></div>'
pages={}   # الرابط → المحتوى (حتى نعرف تاريخ آخر تغيير حقيقي)
def page(path,title,desc,body,canon,ld=None):
    lds="".join('<script type="application/ld+json">'+json.dumps(x,ensure_ascii=False)+'</script>' for x in (ld if isinstance(ld,list) else [ld] if ld else []))
    h=f"""<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{canon}"><meta property="og:type" content="article"><meta property="og:site_name" content="قضيتي"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="{SITE}og-lawyers.png"><meta property="og:url" content="{canon}"><meta property="og:locale" content="ar_IQ"><link rel="icon" href="{SITE}icon-192.png"><meta name="theme-color" content="#1b2a41"><link rel="stylesheet" href="{SITE}law/s.css?v=2">{lds}</head><body><header><div class="w"><a href="{SITE}law/">قضيتي · القوانين العراقية</a></div></header><main class="w">{body}</main><footer class="w">النصوص منقولة من قاعدة التشريعات العراقية الرسمية للاطّلاع فقط، ولا تُعدّ استشارة قانونية. تأكد من آخر تعديل في المصدر، وراجع محامياً قبل أن تتخذ أي إجراء. · <a href="{APP}">قضيتي - قانونك ببساطة ودليل المحامين</a> · <a href="{SITE}join.html">قضيتي للقانوني</a></footer>{APPBAR}</body></html>"""
    with open(path,"w",encoding="utf-8") as f: f.write(h)
    pages[canon]=h
def crumbs(items):
    # مسار الصفحة لجوجل
    return {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i+1,"name":n,"item":u} for i,(n,u) in enumerate(items)]}
def bc_html(items): return '<nav class="bc">'+" ‹ ".join(f'<a href="{u}">{e(n)}</a>' for n,u in items)+'</nav>'
CTA=f'<div class="cta"><a href="{APP}">تحتاج محامياً في هذا الموضوع؟</a><a class="s" href="{APP}#laws">ابحث في القوانين والقرارات</a></div>'
def appbox(link,what):
    return f'<div class="box"><b>{e(what)}</b><p>بتطبيق «قضيتي» تبحث بكل القوانين والقرارات العراقية، وتشارك المادة، وتلقى محامياً حسب محافظتك واختصاصه.</p><a href="{link}">افتح بتطبيق قضيتي</a><a class="s" href="{APP}">دليل المحامين</a></div>'
law_urls=[]; art_urls=[]
LAWS_IDX=f"{SITE}law/"
for l in laws:
    A=arts.get(l["id"],[])
    if not A: continue
    canon=f"{SITE}law/{l['id']}.html"
    name=full_name(l)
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
            page(f"{OUT}/{l['id']}-{no}.html",f"{t} | قضيتي",f"المادة {no} من {name}: {adesc}",body,au,ld)
            art_urls.append(au)
    toc=" ".join(f'<a href="#a{a["article_no"]}">{e(a["article_label"])}</a>' for a in A if a.get("article_no")) if len(A)>12 else ""
    items=[("القوانين العراقية",LAWS_IDX),(name,canon)]
    src=f' · <a href="{e(l["source_url"])}" rel="nofollow">المصدر الرسمي</a>' if l.get("source_url") else ""
    sub=e(name) if name!=l["title"] else ""
    body=bc_html(items)+f'<h1>{e(l["title"])}</h1><div class="m">{" · ".join(x for x in [sub,e(meta)] if x)}{src}</div>{CTA}'
    if toc: body+=f'<nav class="toc">{toc}</nav>'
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
    page(f"{OUT}/{l['id']}.html",f"{name} | نص كامل · قضيتي",desc,body,canon,[ld,crumbs(items)])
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
page(f"{OUT}/index.html","القوانين العراقية بنصها الكامل | قضيتي","كل القوانين العراقية النافذة وقرارات مجلس قيادة الثورة والمحكمة الاتحادية العليا بنصها الكامل مع آخر التعديلات، مع بحث سريع.",idx,LAWS_IDX)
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
