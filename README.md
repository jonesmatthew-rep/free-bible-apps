# Free Bible Apps

The home site for Matt Jones's free Bible apps: [Davar](https://davarhebrew.app) (Biblical Hebrew) and
[Bible Lesson Manager](https://biblelesson.app). Plain HTML and CSS on GitHub Pages; every push to `main` republishes it.

## Files

- `src/*.html` — the content of each page (edit these)
- `tools/build.py` — wraps each page in the shared header and footer and writes the published pages
- `index.html`, `davar/`, `lesson-manager/`, `contact/`, `app-idea/`, `404.html` — the published pages (generated; don't edit by hand)
- `assets/site.css`, `assets/site.js` — styles; the light/dark switch, phone menu, and forms
- `assets/img/` — Davar screenshots and icons; `assets/fonts/` — the typefaces (Young Serif, Source Sans 3, Noto Serif Hebrew, all open-licensed)
- `worker/` — the forms backend (Cloudflare Worker); setup steps in `worker/README.md`
- `MARKETING.md` — the plan for getting both apps in front of churches and groups

## Changing a page

1. Edit the file in `src/`.
2. Run `python3 tools/build.py`.
3. Commit and push. The site updates in a minute or two.

The site name, PayPal link, and menu live at the top of `tools/build.py`.

## Adding an app

Add a `src/<app>.html` page, a card in `src/home.html`, and a line in `NAV` in `tools/build.py`.

## Trying it on your computer

Run `python3 -m http.server 8080` in this folder and open http://localhost:8080.

## Moving to its own domain

1. Add a `CNAME` file here containing the domain, and set the same domain under the repo's Settings → Pages.
2. In Cloudflare DNS, point the domain at GitHub Pages (same records Davar uses).
3. Add the domain to `ALLOWED_ORIGINS` in `worker/src/index.js`.
