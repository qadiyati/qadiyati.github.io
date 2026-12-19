#!/usr/bin/env python3
"""فحوصات مسار مكتبة القوانين ومخرجاتها الثابتة وبيانات البحث دون إنترنت."""

import hashlib
import gzip
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from datetime import date
from html import unescape
from pathlib import Path
from urllib.parse import unquote, urlsplit


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


ROOT = Path(__file__).resolve().parent.parent
LAW_DIR = ROOT / "law"
SITE = "https://qadiyati.app/"
errors = []


def fail(message):
    errors.append(message)


def read_gzip_json(path):
    try:
        with gzip.open(path, "rb") as stream:
            return json.loads(stream.read().decode("utf-8"))
    except (OSError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        fail(f"{path.relative_to(ROOT)}: ملف مضغوط غير صالح ({exc})")
        return None


def read_gzip(path):
    try:
        with gzip.open(path, "rb") as stream:
            return stream.read()
    except OSError as exc:
        fail(f"{path.relative_to(ROOT)}: ملف gzip غير صالح ({exc})")
        return None


def parse_sitemap(path):
    try:
        root = ET.parse(path).getroot()
    except (OSError, ET.ParseError) as exc:
        fail(f"{path.relative_to(ROOT)}: خرائط الموقع غير صالحة ({exc})")
        return []
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    return [node.text.strip() for node in root.findall(".//s:loc", ns) if node.text]


def local_path_exists(path):
    return os.path.normcase(str(path.resolve())).casefold() in local_files


if not LAW_DIR.is_dir():
    fail("لا يوجد مجلد مخرجات مكتبة القوانين: law/")

index_page = LAW_DIR / "index.html"
css_page = LAW_DIR / "s.css"
for path in (index_page, css_page):
    if not path.is_file():
        fail(f"مخرج مكتبة القوانين مفقود: {path.relative_to(ROOT)}")

sitemap_files = [
    ROOT / "sitemap.xml",
    ROOT / "sitemap-main.xml",
    ROOT / "sitemap-laws.xml",
    ROOT / "sitemap-articles.xml",
]
for path in sitemap_files:
    if not path.is_file():
        fail(f"ملف خرائط الموقع مفقود: {path.relative_to(ROOT)}")

# Cache repository paths once instead of performing a disk lookup for every link.
local_files = {
    os.path.normcase(str(path.resolve())).casefold()
    for path in ROOT.rglob("*")
    if path.is_file()
}

law_urls = parse_sitemap(ROOT / "sitemap-laws.xml")
article_urls = parse_sitemap(ROOT / "sitemap-articles.xml")
if len(law_urls) == 0:
    fail("sitemap-laws.xml لا يحتوي أي صفحات تشريعات")
if len(article_urls) == 0:
    fail("sitemap-articles.xml لا يحتوي أي صفحات مواد")

canonical_pattern = re.compile(r'<link\s+[^>]*rel=["\']canonical["\'][^>]*href=["\']([^"\']+)')
title_pattern = re.compile(r"<title>([^<]+)</title>", re.I)
attribute_pattern = re.compile(r"""(?:href|src)=["']([^"'#]+)["']""", re.I)

checked_pages = 0
for html_file in sorted(LAW_DIR.glob("*.html")):
    checked_pages += 1
    try:
        text = html_file.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as exc:
        fail(f"{html_file.relative_to(ROOT)}: تعذر قراءته ({exc})")
        continue

    if not title_pattern.search(text):
        fail(f"{html_file.relative_to(ROOT)}: لا يوجد عنصر title")
    if 'name="description"' not in text:
        fail(f"{html_file.relative_to(ROOT)}: لا يوجد وصف ميتا")

    canonical_match = canonical_pattern.search(text)
    if not canonical_match:
        fail(f"{html_file.relative_to(ROOT)}: لا يوجد رابط canonical")
    else:
        canonical = unescape(canonical_match.group(1))
        if not canonical.startswith(SITE):
            fail(f"{html_file.relative_to(ROOT)}: canonical خارج النطاق المسموح")
        elif html_file.name == "index.html" and canonical.rstrip("/") != SITE + "law":
            fail(f"{html_file.relative_to(ROOT)}: canonical غير مطابق لصفحة الفهرس")

    for raw in attribute_pattern.findall(text):
        raw = unescape(raw).strip()
        if not raw or raw.startswith(("http://", "https://", "mailto:", "tel:", "javascript:", "data:")):
            continue
        target = urlsplit(raw)
        if target.scheme or target.netloc:
            continue
        path = unquote(target.path)
        if path.startswith("/"):
            resolved = ROOT / path.lstrip("/")
        else:
            resolved = (html_file.parent / path).resolve()
        if not local_path_exists(resolved):
            fail(f"{html_file.relative_to(ROOT)}: رابط داخلي مفقود ({raw})")

missing_law_pages = 0
for url in law_urls:
    split = urlsplit(url)
    if split.netloc not in ("", "qadiyati.app"):
        fail(f"sitemap-laws.xml: رابط خارج النطاق {url}")
        continue
    if not split.path.startswith("/law/"):
        fail(f"sitemap-laws.xml: مسار تشريع غير متوقع {url}")
        continue
    page = ROOT / unquote(split.path).lstrip("/")
    if not local_path_exists(page):
        fail(f"sitemap-laws.xml يشير إلى صفحة مفقودة: {url}")
        missing_law_pages += 1
        if missing_law_pages >= 20:
            break

missing_article_pages = 0
for url in article_urls:
    split = urlsplit(url)
    if split.netloc not in ("", "qadiyati.app"):
        fail(f"sitemap-articles.xml: رابط خارج النطاق {url}")
        continue
    if not split.path.startswith("/law/"):
        fail(f"sitemap-articles.xml: مسار مادة غير متوقع {url}")
        continue
    page = ROOT / unquote(split.path).lstrip("/")
    if not local_path_exists(page):
        fail(f"sitemap-articles.xml يشير إلى صفحة مفقودة: {url}")
        missing_article_pages += 1
        if missing_article_pages >= 20:
            break

seo_path = ROOT / "data" / "seo-lastmod.json"
if not seo_path.is_file():
    fail("data/seo-lastmod.json مفقود")
else:
    try:
        seo = json.loads(seo_path.read_text(encoding="utf-8-sig"))
        if not isinstance(seo, dict):
            fail("data/seo-lastmod.json يجب أن يكون كائن JSON")
            seo = {}
    except (OSError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        fail(f"data/seo-lastmod.json غير صالح ({exc})")
        seo = {}

    missing_seo = 0
    for url in law_urls + article_urls:
        record = seo.get(url)
        if not isinstance(record, list) or len(record) != 2:
            fail(f"بيانات SEO مفقودة أو غير صالحة لصفحة تشريع: {url}")
            missing_seo += 1
        elif not re.match(r"^\d{4}-\d{2}-\d{2}$", str(record[1])):
            fail(f"تاريخ SEO غير صالح لصفحة تشريع: {url}")
            missing_seo += 1
        else:
            try:
                date.fromisoformat(str(record[1]))
            except ValueError:
                fail(f"تاريخ SEO غير صالح لصفحة تشريع: {url}")
                missing_seo += 1
        if missing_seo >= 20:
            break

offline_dir = ROOT / "data" / "off"
offline_manifest = offline_dir / "manifest.json"
laws_offline = offline_dir / "laws.json.gz"
if not offline_manifest.is_file():
    fail("data/off/manifest.json مفقود")
else:
    try:
        manifest = json.loads(offline_manifest.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        fail(f"data/off/manifest.json غير صالح ({exc})")
        manifest = None

    if manifest is not None:
        if not isinstance(manifest, dict) or not isinstance(manifest.get("files"), dict):
            fail("data/off/manifest.json لا يحتوي قائمة files صالحة")
        else:
            for name, metadata in manifest["files"].items():
                if Path(name).name != name:
                    fail(f"اسم ملف غير صالح في data/off/manifest.json: {name}")
                    continue
                file_path = offline_dir / name
                if not file_path.is_file():
                    fail(f"ملف بيانات البحث دون إنترنت مفقود: data/off/{name}")
                    continue
                if not isinstance(metadata, dict):
                    fail(f"بيانات ملف غير صالحة في manifest: data/off/{name}")
                    continue
                if metadata.get("s") != file_path.stat().st_size:
                    fail(f"حجم ملف لا يطابق manifest: data/off/{name}")
                content = read_gzip(file_path)
                if content is not None and metadata.get("h") != hashlib.sha1(content).hexdigest()[:12]:
                    fail(f"بصمة ملف لا تطابق manifest: data/off/{name}")
                if name == "laws.json.gz" and content is not None:
                    try:
                        laws = json.loads(content.decode("utf-8"))
                        if not isinstance(laws, list) or not laws:
                            fail("data/off/laws.json.gz لا يحتوي قائمة تشريعات")
                    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
                        fail(f"data/off/laws.json.gz لا يحتوي JSON صالحًا ({exc})")

if not laws_offline.is_file():
    fail("data/off/laws.json.gz مفقود")
elif not offline_manifest.is_file():
    laws = read_gzip_json(laws_offline)
    if not isinstance(laws, list) or not laws:
        fail("data/off/laws.json.gz لا يحتوي قائمة تشريعات")

robots = ROOT / "robots.txt"
if robots.is_file():
    if "Sitemap: https://qadiyati.app/sitemap.xml" not in robots.read_text(encoding="utf-8"):
        fail("robots.txt لا يشير إلى sitemap.xml المطلوب")
else:
    fail("robots.txt مفقود")

if checked_pages == 0:
    fail("لم يتم العثور على أي صفحة HTML داخل مجلد law/")

if errors:
    print("[فحص مكتبة القوانين] فشل:")
    for error in errors[:100]:
        print(f"  - {error}")
    if len(errors) > 100:
        print(f"  - و{len(errors) - 100} أخطاء إضافية")
    sys.exit(1)

print(
    "[فحص مكتبة القوانين] نجح:"
    f" {checked_pages} صفحة ثابتة،"
    f" {len(law_urls)} رابط تشريع في sitemap،"
    f" وبيانات البحث دون إنترنت موجودة."
)
