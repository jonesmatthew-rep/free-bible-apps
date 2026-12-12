#!/usr/bin/env python3
"""Builds the site's pages from src/*.html plus the shared header and footer below.
Run from the repo root:  python3 tools/build.py
Each src file starts with a few "key: value" lines, then a line of ---, then the page body.
In page bodies, {root} becomes the path back to the site's top folder and {give} the PayPal link."""
import datetime, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "Word &amp; Lamp"
GIVE = "https://paypal.me/JonesMatthewS"
NAV = [("davar/", "Davar", "davar"), ("lesson-manager/", "Bible Lesson Manager", "blm"),
       ("app-idea/", "Have an app idea?", "idea"), ("contact/", "Contact", "contact")]
HEART = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-10.4a4.3 4.3 0 0 1 7.5-2.9 4.3 4.3 0 0 1 7.5 2.9c0 5.8-7.5 10.4-7.5 10.4z"/></svg>'

LAYOUT = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{site}">
<meta property="og:url" content="https://wordandlamp.app/{canon}">
<meta property="og:image" content="https://wordandlamp.app/assets/img/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Word &amp; Lamp: free apps for studying and teaching the Bible">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="https://wordandlamp.app/{canon}">{robots}{schema}
<meta name="theme-color" content="#EDF1F6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0D1524" media="(prefers-color-scheme: dark)">
<link rel="icon" href="{root}assets/img/favicon.svg" type="image/svg+xml">
<script>try{{var t=localStorage.getItem("fba-theme");if(t)document.documentElement.setAttribute("data-theme",t)}}catch(e){{}}</script>
<link rel="preload" href="{root}assets/fonts/young-serif-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{root}assets/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap">
  <a class="brand" href="{root}{home}">{site}<small>Free Bible apps by Matt Jones</small></a>
  <nav class="nav" id="nav" aria-label="Main">{nav}</nav>
  <div class="head-actions">
    <button class="icon-btn" id="themeBtn" type="button" aria-label="Switch between light and dark">
      <svg class="sun" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></svg>
      <svg class="moon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>
    </button>
    <a class="btn give" href="{give}" target="_blank" rel="noopener">{heart}Support</a>
    <button class="icon-btn menu-btn" id="menuBtn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="nav">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
    </button>
  </div>
</div></header>
<main id="main">
{body}
</main>
<footer class="site-foot"><div class="wrap">
  <div>
    <p><b>{site}</b>: free Bible apps made by Matt Jones, a Sunday school teacher in Ohio.</p>
    <p>Gifts go to Matt personally, not to a registered charity, so they aren't tax-deductible.</p>
    <p>&copy; 2026 Matt Jones. This site counts visits anonymously and uses no cookies.</p>
  </div>
  <nav aria-label="Footer"><a href="{root}{home}">Home</a>{footnav}<a href="{give}" target="_blank" rel="noopener">Support</a></nav>
</div></footer>
<script src="{root}assets/site.js" defer></script>
<!-- Cloudflare Web Analytics: anonymous visit counts, no cookies -->
<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{{"token": "3735527dc86f45e682a7128e05ab51f5"}}'></script>
</body>
</html>
"""

BASE = "https://wordandlamp.app/"
ORG = {"@type": "Organization", "@id": BASE + "#org", "name": "Word & Lamp", "url": BASE,
       "logo": BASE + "assets/img/favicon.svg",
       "description": "Free apps for studying and teaching the Bible, made by a Sunday school teacher in Ohio.",
       "sameAs": ["https://www.instagram.com/wordandlamp/", "https://www.youtube.com/@WordandLamp",
                  "https://www.tiktok.com/@wordandlamp"]}
FREE = {"@type": "Offer", "price": "0", "priceCurrency": "USD"}
# Structured data (schema.org) for search engines and AI assistants, keyed by each page's "nav" value.
SCHEMA = {
    "home": [ORG, {"@type": "WebSite", "@id": BASE + "#site", "name": "Word & Lamp", "url": BASE, "publisher": {"@id": BASE + "#org"}}],
    "davar": [{"@type": "WebApplication", "name": "Davar", "alternateName": "Davar Hebrew", "url": "https://davarhebrew.app/",
               "description": "A free app for learning to read the Hebrew Bible from zero: picture-and-audio lessons, spaced review, a speaking coach, "
                              "letter tracing and writing practice, tap-to-gloss Scripture, an AI tutor, and a hands-free Drive mode.",
               "applicationCategory": "EducationalApplication", "operatingSystem": "Any (web browser)", "isAccessibleForFree": True,
               "offers": FREE, "inLanguage": "en", "about": ["Biblical Hebrew", "Hebrew alphabet", "Genesis 1"],
               "image": "https://davarhebrew.app/img/og-image.jpg", "publisher": {"@id": BASE + "#org"}, "mainEntityOfPage": BASE + "davar/"}],
    "blm": [{"@type": "WebApplication", "name": "Bible Lesson Manager", "url": "https://biblelesson.app/",
             "description": "A free app for planning Bible studies and weekly Sunday school lessons, with a Teach Mode the class follows "
                            "on their phones and slides for a TV.",
             "applicationCategory": "EducationalApplication", "operatingSystem": "Any (web browser)", "isAccessibleForFree": True,
             "offers": FREE, "inLanguage": "en", "publisher": {"@id": BASE + "#org"}, "mainEntityOfPage": BASE + "lesson-manager/"}],
}

def faq_schema(body):
    """Questions written as <details class="faq"><summary>Q</summary>A</details> also become FAQPage data."""
    qa = []
    for q, a in re.findall(r'<details class="faq"><summary>(.*?)</summary>(.*?)</details>', body, re.S):
        text = lambda h: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h)).replace("&amp;", "&").strip()
        qa.append({"@type": "Question", "name": text(q), "acceptedAnswer": {"@type": "Answer", "text": text(a)}})
    return [{"@type": "FAQPage", "mainEntity": qa}] if qa else []

def build():
    today = datetime.date.today().isoformat()
    urls = []
    for src in sorted((ROOT / "src").glob("*.html")):
        head, body = src.read_text(encoding="utf-8").split("\n---\n", 1)
        meta = dict(re.match(r"(\w+):\s*(.*)", line).groups() for line in head.strip().splitlines())
        out = ROOT / meta["path"]
        depth = len(pathlib.PurePosixPath(meta["path"]).parts) - 1
        root = "/" if meta["path"] == "404.html" else "../" * depth
        # Links to folders end in "/" so they work on GitHub Pages; from the top page the home link is "./".
        nav = "".join('<a href="{}{}"{}>{}</a>'.format(root, href, ' aria-current="page"' if meta.get("nav") == key else "", label)
                      for href, label, key in NAV)
        footnav = "".join('<a href="{}{}">{}</a>'.format(root, href, label) for href, label, _ in NAV)
        body = body.replace("{root}", root).replace("{give}", GIVE).replace("{heart}", HEART)
        canon = meta["path"].replace("index.html", "")
        graph = SCHEMA.get(meta.get("nav"), []) + faq_schema(body)
        schema = ('\n<script type="application/ld+json">\n' + json.dumps({"@context": "https://schema.org", "@graph": graph}, indent=1, ensure_ascii=False)
                  + "\n</script>") if graph else ""
        robots = '\n<meta name="robots" content="noindex">' if meta["path"] == "404.html" else ""
        if meta["path"] != "404.html":
            urls.append(BASE + canon)
        html = LAYOUT.format(canon=canon, schema=schema, robots=robots, title=meta["title"], desc=meta["desc"], root=root, home="" if root else "./", site=SITE,
                             nav=nav, footnav=footnav, give=GIVE, heart=HEART, body=body.strip())
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(html, encoding="utf-8")
        print("built", meta["path"])
    # The sitemap lists every page; lastmod is the day of the build.
    (ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join("<url><loc>{}</loc><lastmod>{}</lastmod></url>\n".format(u, today) for u in sorted(urls, key=len))
        + "</urlset>\n", encoding="utf-8")
    print("built sitemap.xml")

if __name__ == "__main__":
    build()
