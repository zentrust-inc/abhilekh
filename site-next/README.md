# site-next · abhilekh.org, website v4 (8 Dec 2026)

Built from `site-src/` by `python3 site-src/build.py` (standard library only). Edit `site-src/pages/*.html`,
never the generated `index.html` files here. Spec: `docs/website-prd-v4.md` (Claude doc
https://claude.ai/artifact/BR8pufrYP9WyhwUGZ2rLHm).

- Three audiences: patients and families, clinics and doctors, labs. Every button opens https://app.abhilekh.org/.
- Pages: `/`, `/patients`, `/clinics`, `/labs`, `/privacy` (12 numbered sections), `/delete`, `/about`, `/updates`.
- `_redirects`: /families, /how-it-works → /patients; /doctors → /clinics; /trust → /privacy; /balaju → /.
- Nepali first; `[[नेपाली || English]]` in the source becomes two spans, one shown. Choice remembered on the device.
- Light: one column, no scroll animation, about 25 KB of HTML per page plus one 6 KB stylesheet and a 2 KB script.
  Fraunces dropped; Inter and Noto Serif Devanagari kept. The film loads from youtube-nocookie.com only after play.
- Anything not working today carries "योजना · Planned". Every paper and name shown is invented and marked SAMPLE.
- "See a sample first" links to `app.abhilekh.org/?try=1`, which opens Parbati's SAMPLE record (needs the app deploy).

Not checked yet: real Android phones on mobile data; native Nepali review of every page.
