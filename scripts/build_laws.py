#!/usr/bin/env python3
"""يولّد صفحات ثابتة لكل قانون وقرار (للظهور بمحركات البحث) + فهارس + sitemap."""
import json, os, re, html, time, urllib.request, urllib.error, datetime
URL="https://dxvwfwhoevcasbkeidlk.supabase.co/rest/v1/"
KEY="sb_publishable_O0MC7wv_-BGsrc-NaoAOqA_c4tCma8Y"
SITE="https://qadiyati.github.io/"
OUT="law"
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
laws=get("laws?select=id,title,law_number,law_year,law_date,category,status,gazette,source_url,articles_count,kind,featured,region")
arts={}
for a in get("law_articles?select=id,law_id,seq,article_label,article_no,heading,body"):
    arts.setdefault(a["law_id"],[]).append(a)
for A in arts.values(): A.sort(key=lambda a:a["seq"])
os.makedirs(OUT,exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith(".html"): os.remove(os.path.join(OUT,f))
CSS="""body{margin:0;background:#f6f4ef;color:#1b2a41;font:17px/1.9 system-ui,"Segoe UI",Tahoma,sans-serif}a{color:#8a2a35}.w{max-width:860px;margin:0 auto;padding:0 16px}header{background:#1b2a41;color:#f6f4ef;padding:14px 0}header a{color:#f6f4ef;text-decoration:none;font-weight:700}h1{font-size:26px;line-height:1.5;margin:22px 0 6px}.m{color:#66707e;font-size:14px}.cta{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}.cta a{background:#8a2a35;color:#fff;border-radius:10px;padding:8px 14px;text-decoration:none;font-weight:600}.cta a.s{background:#1b2a41}article{background:#fff;border:1px solid #e4e0d6;border-radius:14px;padding:14px 16px;margin:12px 0}article h2{font-size:19px;margin:0}article .h{font-size:13px;color:#66707e}article p{white-space:pre-wrap;margin:8px 0 0;overflow-wrap:anywhere}nav.toc{font-size:14px;line-height:2.2}nav.toc a{margin-inline-end:10px}ul{padding-inline-start:20px}footer{color:#66707e;font-size:13px;padding:20px 0 40px}"""
def page(path,title,desc,body,canon,ld=None):
    with open(path,"w",encoding="utf-8") as f:
        f.write(f"""<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{canon}"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="{SITE}og-lawyers.png"><meta property="og:url" content="{canon}"><meta property="og:locale" content="ar_IQ"><link rel="icon" href="../icon-192.png"><meta name="theme-color" content="#1b2a41"><style>{CSS}</style>{'<script type="application/ld+json">'+json.dumps(ld,ensure_ascii=False)+'</script>' if ld else ''}</head><body><header><div class="w"><a href="{SITE}law/">قضيتي · القوانين العراقية</a></div></header><main class="w">{body}</main><footer class="w">النصوص منقولة من قاعدة التشريعات العراقية الرسمية للاطّلاع فقط، ولا تُعدّ استشارة قانونية. تأكد من آخر تعديل في المصدر، وراجع محامياً قبل أن تتخذ أي إجراء. · <a href="{SITE}lawyers.html">دليل المحامين</a> · <a href="{SITE}join.html">تطبيق قضيتي للمحامين</a></footer></body></html>""")
urls=[]
CTA=f'<div class="cta"><a href="{SITE}lawyers.html">تحتاج محامياً في هذا الموضوع؟</a><a class="s" href="{SITE}lawyers.html#laws">ابحث في القوانين والقرارات</a></div>'
for l in laws:
    A=arts.get(l["id"],[])
    if not A: continue
    main=[a for a in A if a["heading"]!="الهوامش والتعديلات"]
    first=next((a["body"] for a in main if a.get("article_no") not in (None,)),A[0]["body"]) or ""
    desc=re.sub(r"\s+"," ",first)[:155]
    meta=" · ".join(x for x in [(l["region"]+": يسري في الإقليم فقط") if l.get("region") else "", l.get("category") or "", str(l["law_year"] or ""), l.get("status") or "", l.get("gazette") or ""] if x)
    toc=" ".join(f'<a href="#a{a["article_no"]}">{e(a["article_label"])}</a>' for a in A if a.get("article_no")) if len(A)>12 else ""
    body=f'<h1>{e(l["title"])}</h1><div class="m">{e(meta)}{f" · <a href=\"{e(l["source_url"])}\" rel=\"nofollow\">المصدر الرسمي</a>" if l.get("source_url") else ""}</div>{CTA}'
    if toc: body+=f'<nav class="toc">{toc}</nav>'
    for a in A:
        aid=f' id="a{a["article_no"]}"' if a.get("article_no") else ""
        body+=f'<article{aid}><h2>{e(a["article_label"] or "")}</h2>{f"<div class=h>{e(a["heading"])}</div>" if a.get("heading") else ""}<p>{e(a["body"] or "")}</p></article>'
    body+=CTA
    canon=f"{SITE}law/{l['id']}.html"
    ld={"@context":"https://schema.org","@type":"Legislation","name":l["title"],"legislationJurisdiction":"IQ","inLanguage":"ar","url":canon}
    if l.get("law_date"): ld["legislationDate"]=l["law_date"]
    page(f"{OUT}/{l['id']}.html",f"{l['title']} | نص كامل · قضيتي",desc,body,canon,ld)
    urls.append(canon)
# فهارس
def listing(items,fname,title,intro):
    links="".join(f'<li><a href="{i["id"]}.html">{e(i["title"])}</a> <span class="m">{i["law_year"] or ""}{(" · "+e(i["region"])) if i.get("region") else ""}</span></li>' for i in items)
    page(f"{OUT}/{fname}",title,intro,f"<h1>{e(title)}</h1><p>{e(intro)}</p>{CTA}<ul>{links}</ul>",f"{SITE}law/{fname}"); urls.append(f"{SITE}law/{fname}")
L=[l for l in laws if l["kind"]=="law" and arts.get(l["id"])]; D=[l for l in laws if l["kind"]=="decision" and arts.get(l["id"])]; RG=[l for l in laws if l["kind"]=="regulation" and arts.get(l["id"])]
L.sort(key=lambda x:(bool(x.get("region")),not x.get("featured"),-(x.get("law_year") or 0))); D.sort(key=lambda x:-(x.get("law_year") or 0)); RG.sort(key=lambda x:(bool(x.get("region")),-(x.get("law_year") or 0)))
pages=[]
for name,items,label in (("laws",L,"القوانين العراقية النافذة"),("decisions",D,"القرارات النافذة"),("regulations",RG,"الأنظمة والتعليمات النافذة")):
    for i in range(0,len(items),500):
        n=i//500+1; fn=f"{name}-{n}.html"; listing(items[i:i+500],fn,f"{label} ({n})",f"{label} بنصها الكامل مع آخر التعديلات.")
        pages.append((fn,f"{label} ({n})"))
feat="".join(f'<li><a href="{l["id"]}.html">{e(l["title"])}</a></li>' for l in L if l.get("featured"))
idx=f'<h1>القوانين العراقية والأنظمة والتعليمات وقرارات مجلس قيادة الثورة والمحكمة الاتحادية</h1><p>{len(L):,} قانون نافذ و{len(D):,} قرار و{len(RG):,} نظام وتعليمات، بنصها الكامل مع آخر التعديلات، من قاعدة التشريعات العراقية الرسمية.</p>{CTA}<h2>أهم القوانين</h2><ul>{feat}</ul><h2>كل التشريعات</h2><ul>'+"".join(f'<li><a href="{fn}">{e(t)}</a></li>' for fn,t in pages)+"</ul>"
page(f"{OUT}/index.html","القوانين العراقية بنصها الكامل | قضيتي","كل القوانين العراقية النافذة وقرارات مجلس قيادة الثورة والمحكمة الاتحادية العليا بنصها الكامل مع آخر التعديلات، مع بحث سريع.",idx,f"{SITE}law/")
urls.insert(0,f"{SITE}law/")
today=datetime.date.today().isoformat()
base=[SITE,SITE+"lawyers.html",SITE+"join.html",SITE+"privacy.html"]
with open("sitemap.xml","w",encoding="utf-8") as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+"".join(f"<url><loc>{u}</loc><lastmod>{today}</lastmod></url>\n" for u in base+urls)+"</urlset>\n")
with open("robots.txt","w") as f: f.write(f"User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /shot-laws.html\nSitemap: {SITE}sitemap.xml\n")
print(len(urls),"pages")
# بيانات البحث بدون إنترنت للتطبيقين (data/off)
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import build_offline
man=build_offline.build(laws,[a for A in arts.values() for a in A])
print("offline",len(man["files"]),"files",round(sum(f["s"] for f in man["files"].values())/1048576,1),"MB")
