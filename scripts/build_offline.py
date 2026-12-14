#!/usr/bin/env python3
"""يبني بيانات البحث بدون إنترنت: نصوص مضغوطة مقسّمة + فهرس كلمات لكل صنف.
التحديث يغيّر الملفات اللي تغيّر محتواها بس، فالجهاز ينزّل الجديد فقط.
الفهرس: أساس (يُعاد بناؤه كل 30 يوم أو لما يكبر الفرق) + فرق صغير يومي للتشريعات الجديدة أو المعدلة."""
import json, os, re, gzip, hashlib, io, struct, time
B=100            # كل ملف نصوص يغطي 100 رقم تشريع من نفس الصنف
KINDS=("law","regulation","decision")
TASH=re.compile("[ً-ْـٰ]")
PRE=re.compile("^(وال|بال|فال|كال|لل|ال)(?=[ء-ي]{2})")
TOK=re.compile("[ء-ي0-9]+")
DIG=str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹","01234567890123456789")
SKIP_LBL=re.compile(r"^\s*(ال)?(استناد|اسباب|أسباب|هوامش|الهوامش)")
def norm(t):
    t=TASH.sub("",t or "").translate(DIG)
    for a,b in (("إ","ا"),("أ","ا"),("آ","ا"),("ٱ","ا"),("ى","ي"),("ة","ه")): t=t.replace(a,b)
    return t
def tokens(t):
    out=[]
    for w in TOK.findall(norm(t)):
        w=PRE.sub("",w)
        if len(w)>=2 or w.isdigit(): out.append(w)
    return out
def gz(b): 
    bio=io.BytesIO()
    with gzip.GzipFile(fileobj=bio,mode="wb",compresslevel=9,mtime=0) as f: f.write(b)
    return bio.getvalue()
def varint(n,out):
    while n>=128: out.append((n&127)|128); n>>=7
    out.append(n)
def searchable(a):
    if (a.get("heading") or "")=="الهوامش والتعديلات": return False
    return a.get("article_no") is not None or not SKIP_LBL.match(a.get("article_label") or "")
def build_index(docs):
    """docs: قائمة (law_id, [مواد]) مرتبة. يرجع بايتات الفهرس."""
    post={}; dl=[]; o=0
    for lid,A in docs:
        dl.append([lid,len(A)])
        for a in A:
            if searchable(a):
                for w in set(tokens((a.get("heading") or "")+" "+(a.get("body") or ""))): post.setdefault(w,[]).append(o)
            o+=1
    toks=sorted(post); offs=[]; blob=bytearray()
    for w in toks:
        offs.append(len(blob)); prev=-1
        for d in post[w]: varint(d-prev-1,blob); prev=d
    offs.append(len(blob))
    head=json.dumps({"docs":dl},separators=(",",":")).encode()
    tb="\n".join(toks).encode()
    pad=lambda n:b"\0"*((4-n%4)%4)
    out=struct.pack("<I",len(head))+head; out+=pad(len(out))
    out+=struct.pack("<I",len(tb))+tb; out+=pad(len(out))
    out+=struct.pack("<I",len(toks))+struct.pack("<%dI"%len(offs),*offs)+bytes(blob)
    return out
def write(outdir,name,data,files):
    b=gz(data); h=hashlib.sha1(data).hexdigest()[:12]; p=os.path.join(outdir,name)
    old=open(p,"rb").read() if os.path.exists(p) else None
    if old!=b: open(p,"wb").write(b)
    files[name]={"h":h,"s":len(b)}
def build(laws,arts,outdir="data/off",now=None):
    now=now or int(time.time()); os.makedirs(outdir,exist_ok=True)
    mpath=os.path.join(outdir,"manifest.json")
    old=json.load(open(mpath)) if os.path.exists(mpath) else {}
    by={}
    for a in arts: by.setdefault(a["law_id"],[]).append(a)
    for A in by.values(): A.sort(key=lambda a:a["seq"])
    files={}; meta=[]; cur={}
    for l in sorted(laws,key=lambda l:l["id"]):
        if l.get("kind") not in KINDS or not by.get(l["id"]): continue
        meta.append([l["id"],l["title"],l["kind"],l.get("law_year"),1 if l.get("featured") else 0,l.get("region"),len(by[l["id"]]),l.get("category"),l.get("law_number"),l.get("source_url")])
    write(outdir,"laws.json.gz",json.dumps(meta,ensure_ascii=False,separators=(",",":")).encode(),files)
    # النصوص: ملف لكل (صنف، مجموعة 100 رقم)
    chunks={}
    for m in meta:
        lid,k=m[0],m[2]
        chunks.setdefault(f"t-{k}-{lid//B}.json.gz",{})[lid]=[[a.get("article_label") or "",a.get("heading") or "",a.get("body") or "",a.get("article_no")] for a in by[lid]]
    for name,c in chunks.items():
        write(outdir,name,json.dumps(c,ensure_ascii=False,separators=(",",":")).encode(),files)
        cur[name]=files[name]["h"]
    # الفهرس: أساس + فرق
    base=old.get("base") or {}
    obase=old.get("files",{})
    rebuild=not base or now-base.get("t",0)>30*86400
    changed=set() if rebuild else {n for n,h in cur.items() if base.get("chunks",{}).get(n)!=h}
    if not rebuild and sum(len(chunks[n]) for n in changed if n in chunks)>1500: rebuild=True
    if rebuild:
        base={"t":now,"chunks":cur}; changed=set()
    else:
        for k in KINDS:   # ملفات الأساس تبقى نفسها
            n=f"i-{k}.bin.gz"
            if n in obase: files[n]=obase[n]
    for k in KINDS:
        if rebuild:
            # الأساس يغطي كل المجموعات بوقت البناء
            docs=[(m[0],by[m[0]]) for m in meta if m[2]==k]
            write(outdir,f"i-{k}.bin.gz",build_index(docs),files)
        dlaws={lid for n in changed if n.startswith(f"t-{k}-") for lid in chunks[n]}
        if dlaws:
            write(outdir,f"d-{k}.bin.gz",build_index([(m[0],by[m[0]]) for m in meta if m[0] in dlaws]),files)
            files[f"d-{k}.bin.gz"]["chunks"]=sorted(n for n in changed if n.startswith(f"t-{k}-"))
    for f in os.listdir(outdir):
        if f!="manifest.json" and f not in files: os.remove(os.path.join(outdir,f))
    man={"v":1,"t":now,"B":B,"base":base,"files":files}
    json.dump(man,open(mpath,"w"),separators=(",",":"),sort_keys=True)
    return man
