#!/usr/bin/env python3
"""Build abhilekh.org (website v4) from site-src/pages/ into site-next/.

Run:  python3 site-src/build.py

Each page in pages/ starts with a few header lines, then a blank line, then HTML:

    path: clinics/
    nav: clinics
    title_ne: ...
    title_en: ...
    desc: ...            (English, for search engines and link previews)

Inside the HTML, [[नेपाली || English]] becomes two spans; the site shows one at a time
(Nepali by default). Either side may hold inline HTML. No other templating.
Standard library only, so it runs anywhere Python 3 does.
"""
import html, json, pathlib, re, sys

SRC = pathlib.Path(__file__).resolve().parent
OUT = SRC.parent / 'site-next'
SITE = 'https://abhilekh.org'
APP = 'https://app.abhilekh.org/'

PAIR = re.compile(r'\[\[(.*?)\|\|(.*?)\]\]', re.S)


def bi(m):
    ne, en = m.group(1).strip(), m.group(2).strip()
    return f'<span data-l="ne" lang="ne">{ne}</span><span data-l="en" lang="en">{en}</span>'


def expand(s):
    out = PAIR.sub(bi, s)
    if '[[' in out or ']]' in out:
        sys.exit('unclosed [[ ... ]] pair in:\n' + out[max(0, out.find('[[') - 200):out.find('[[') + 200])
    return out


NAV = [  # (key, path, ne, en)
    ('patients', 'patients/', 'बिरामी र परिवार', 'Patients and families'),
    ('clinics', 'clinics/', 'क्लिनिक र डाक्टर', 'Clinics and doctors'),
    ('labs', 'labs/', 'ल्याब', 'Labs'),
    ('privacy', 'privacy/', 'गोपनीयता', 'Privacy'),
]

OPEN_BTN = f'<a class="btn" href="{APP}">[[अभिलेख खोल्नुहोस् || Open Abhilekh]]</a>'

SAMPLE_PHONE = '''<figure class="phone">
    <div class="ph-head"><span>पार्वती उदाहरण · Parbati Udaharan</span><span class="stamp">SAMPLE · नमूना</span></div>
    <ul class="ph-cards">
      <li><span class="kind k-rx">[[पुर्जा || Prescription]]</span><b>Namuna Health Clinic</b><span class="when">02/12/2026</span></li>
      <li><span class="kind k-lab">[[ल्याब रिपोर्ट || Lab report]]</span><b>Namuna Clinical Laboratory</b><span class="what">Urine report</span><span class="when">24/11/2026</span></li>
    </ul>
    <figcaption>[[नमूना: नाम, क्लिनिक, ल्याब र कागज सबै काल्पनिक। || SAMPLE: the name, clinic, labs and papers are all invented.]]</figcaption>
  </figure>'''

FILM = '''<figure class="yt-film">
    <div class="yt-frame"><img src="{ROOT}media/film-v4-poster.jpg" alt="" width="1280" height="720" loading="lazy" decoding="async">
      <button type="button" class="yt-play"><span class="tri" aria-hidden="true"></span>[[आमाको कथा हेर्नुहोस् || Watch Aama's story]]</button></div>
    <figcaption>[[२ मिनेट ५० सेकेन्ड · एउटा कथा, काल्पनिक परिवार। थिचेपछि मात्र YouTube बाट चल्छ, मोबाइल डेटामा करिब १०–२० MB। फिल्मका सबै कागज नमूना हुन्। || 2 min 50 s · a story, fictional family. Plays from YouTube only after you tap, about 10–20 MB on mobile data. Every paper in the film is a sample.]]
      <a href="https://youtu.be/mw13BK-zZ8M" rel="noopener">[[YouTube मा हेर्नुहोस् || Watch on YouTube]]</a></figcaption>
  </figure>'''

RULES = '''<ul class="rules">
    <li><b>[[फोटो नै अभिलेख हो। || The photo is the record.]]</b> [[मूल कागज कहिल्यै बदलिँदैन; पढिएको हरेक कुरा कागजको त्यही ठाउँमा फर्किन्छ। || The original is never changed; everything read links back to its place on the paper.]]</li>
    <li><b>[[तपाईं पुष्टि गर्नुहुन्छ। || You confirm.]]</b> [[तपाईंले कागजसँग नमिलाएसम्म केही पनि डाक्टरसम्म पुग्दैन। || Nothing reaches a doctor until you have checked it against the paper.]]</li>
    <li><b>[[हरेक सेयर सकिन्छ। || Every share ends.]]</b> [[१५ मिनेटपछि आफैँ बन्द, जुनसुकै बेला एक थिचाइमा रोकिन्छ, र हरेक पटक खोलिँदा तपाईं देख्नुहुन्छ। || It closes after 15 minutes, stops with one tap at any time, and you see each time it is opened.]]</li>
    <li><b>[[अनुमान होइन, प्रमाण। || Evidence over guessing.]]</b> [[दुई छुट्टाछुट्टै पढ्नेले एउटै कुरा नपढेसम्म केही भरिँदैन; नमिलेको कुरा मूल कागजसहित तपाईंलाई छोडिन्छ। || Nothing is filled in unless two separate readers agree; anything else is left for you, with the original.]]</li>
    <li><b>[[सल्लाह छैन। || No advice.]]</b> [[कागजमा जे छापिएको छ त्यही; अर्थ, चेतावनी वा उपचार होइन। || What the paper says, as printed; no meanings, warnings or treatment.]]</li>
    <li><b>[[केही बेचिँदैन, केही ट्र्याक हुँदैन। || Nothing sold, nothing tracked.]]</b> [[विज्ञापन छैन, तपाईंको जानकारी बेचिँदैन। || No advertising, and your information is never sold.]]</li>
  </ul>'''

MARK = ('<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="3" width="18" height="24" rx="3" class="m-paper"/>'
        '<path d="M9 10h10M9 14h10M9 18h6" class="m-lines"/><circle cx="23" cy="23" r="6.5" class="m-dot"/>'
        '<path d="M20.3 23.2l1.9 1.9 3.6-3.8" class="m-tick"/></svg>')


def header(root, key):
    cur = ' aria-current="page"'
    links = ''.join(
        f'<a href="{root}{p}"{cur if k == key else ""}>[[{ne} || {en}]]</a>'
        for k, p, ne, en in NAV)
    return f'''<header class="top">
  <a class="brand" href="{root}" aria-label="अभिलेख Abhilekh">{MARK}<span class="b-ne" lang="ne">अभिलेख</span><span class="b-en">Abhilekh</span></a>
  <div class="lang" role="group" aria-label="भाषा · Language"><button type="button" data-set-lang="ne" aria-pressed="true" lang="ne">नेपाली</button><button type="button" data-set-lang="en" aria-pressed="false" lang="en">EN</button></div>
  <nav class="wide" aria-label="Main">{links}{OPEN_BTN}</nav>
  <details class="menu"><summary aria-label="मेनु · Menu"><i></i><i></i><i></i></summary>
    <nav aria-label="Menu">{links}{OPEN_BTN}</nav>
  </details>
</header>'''


def footer(root):
    return f'''<footer class="foot">
  <div class="wrap">
    <p class="f-brand"><span lang="ne">अभिलेख</span> Abhilekh</p>
    <p>[[तपाईंको स्वास्थ्यको इतिहास तपाईंसँगै हिँड्छ, प्लास्टिकको झोलामा होइन। || Your medical history follows you, not a plastic bag.]]</p>
    <nav class="f-links" aria-label="Footer">
      <a href="{root}patients/">[[बिरामी र परिवार || Patients and families]]</a>
      <a href="{root}clinics/">[[क्लिनिक र डाक्टर || Clinics and doctors]]</a>
      <a href="{root}labs/">[[ल्याब || Labs]]</a>
      <a href="{root}about/">[[बारेमा || About]]</a>
      <a href="{root}updates/">[[अद्यावधिक || Updates]]</a>
      <a href="{root}privacy/">[[गोपनीयता || Privacy]]</a>
      <a href="{root}delete/">[[मेरो खाता मेटाउनुहोस् || Delete my account]]</a>
    </nav>
    <p class="f-links"><a href="mailto:hello@zentrust.world">hello@zentrust.world</a>
      <a href="https://whatsapp.com/channel/0029Vb9Pu5HA89MclrSpvs2w" rel="noopener">[[WhatsApp च्यानल || WhatsApp Channel]]</a>
      <a href="https://www.youtube.com/@abhilekhhealth" rel="noopener">YouTube</a></p>
    <p class="small">[[अभिलेखले कुनै चिकित्सा सल्लाह दिँदैन। यो साइटमा देखाइएका सबै कागज र नाम काल्पनिक नमूना हुन्। यो साइटले कुकी, विज्ञापन वा ट्र्याकिङ प्रयोग गर्दैन। || Abhilekh gives no medical advice. Every paper and name shown on this site is an invented sample. This site uses no cookies, advertising or tracking.]]</p>
  </div>
</footer>'''


LD_ORG = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    'name': 'Abhilekh',
    'alternateName': ['अभिलेख', 'Avilekh', 'Abhilek', 'Abhilekh app', 'Abhilekh health record'],
    'url': SITE + '/',
    'inLanguage': ['ne', 'en'],
    'publisher': {'@type': 'Organization', 'name': 'ZenTrust', 'email': 'hello@zentrust.world',
                  'url': SITE + '/about/'},
}


def page(meta, body):
    path = meta['path']
    depth = path.count('/')
    root = '../' * depth if depth else './'
    title = f"{meta['title_ne']} · {meta['title_en']}"
    lds = [LD_ORG] + [json.loads(x) for x in meta.get('ld', [])]
    ld = ''.join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in lds)
    doc = f'''<!DOCTYPE html>
<html lang="ne" data-lang="ne">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(meta['desc'])}">
<meta name="theme-color" content="#f6f1e7">
<link rel="canonical" href="{SITE}/{path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="अभिलेख Abhilekh">
<meta property="og:title" content="{html.escape(meta['title_en'])}">
<meta property="og:description" content="{html.escape(meta['desc'])}">
<meta property="og:url" content="{SITE}/{path}">
<meta property="og:image" content="{SITE}/media/film-v4-poster.jpg">
<meta property="og:locale" content="ne_NP">
<meta property="og:locale:alternate" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="{root}fonts/f-4088d1e5.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{root}site.css">
{ld}</head>
<body>
<a class="skip" href="#main">[[सामग्रीमा जानुहोस् || Skip to content]]</a>
{header(root, meta.get('nav'))}
<main id="main">
{body}
</main>
{footer(root)}
<script src="{root}main.js" defer></script>
</body>
</html>
'''
    for k, v in (('{SAMPLE_PHONE}', SAMPLE_PHONE), ('{FILM}', FILM), ('{RULES}', RULES)):
        doc = doc.replace(k, v)
    doc = expand(doc.replace('{ROOT}', root).replace('{APP}', APP).replace('{OPEN}', OPEN_BTN))
    target = OUT / path / 'index.html'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(doc, encoding='utf-8')
    return target


def parse(f):
    head, body = f.read_text(encoding='utf-8').split('\n\n', 1)
    meta = {'ld': []}
    for line in head.splitlines():
        k, v = line.split(':', 1)
        if k == 'ld':
            meta['ld'].append(v.strip())
        else:
            meta[k.strip()] = v.strip()
    return meta, body


if __name__ == '__main__':
    for f in sorted((SRC / 'pages').glob('*.html')):
        meta, body = parse(f)
        t = page(meta, body)
        print(f'{f.name:16} -> {t.relative_to(OUT.parent)}  {t.stat().st_size:,} bytes')
