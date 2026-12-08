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

ICONS = {  # 24px line icons, drawn for Abhilekh (stroke = currentColor)
    'patient': '<path d="M19.6 12.7 12 20.2l-7.6-7.5A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 7.6 6.3Z"/><path d="M3 12.5h4.2l1.6-3 2.8 6 1.7-3H21"/>',
    'clinic': '<path d="M5 3.5H4v5a4.5 4.5 0 0 0 9 0v-5h-1"/><path d="M8.5 13v2.5a5 5 0 0 0 10 0V13"/><circle cx="18.5" cy="10.5" r="2.5"/>',
    'lab': '<path d="M9 3h6M10 3v6.2L4.6 18.4A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.6L14 9.2V3"/><path d="M7.2 15h9.6"/>',
    'camera': '<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
    'confirm': '<rect x="4.5" y="3" width="15" height="18" rx="2.5"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
    'qr': '<rect x="4" y="4" width="6" height="6" rx="1.2"/><rect x="14" y="4" width="6" height="6" rx="1.2"/><rect x="4" y="14" width="6" height="6" rx="1.2"/><path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 19.5h1.5M19.5 14v1.5"/>',
    'photo': '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    'you': '<circle cx="10" cy="8" r="4"/><path d="M3 20.5a7 7 0 0 1 11.5-5.4"/><path d="m15.5 18.5 2 2 4-4"/>',
    'timer': '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5"/>',
    'evidence': '<rect x="3" y="6" width="10.5" height="14" rx="2"/><path d="M8 3.5h9a2.5 2.5 0 0 1 2.5 2.5v11"/><path d="m5.8 13.2 1.8 1.8 3.2-3.5"/>',
    'noadvice': '<path d="M5 5.5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4.5 3.5v-3.5H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z"/><path d="m9.5 9 5 5M14.5 9l-5 5"/>',
    'shield': '<path d="M12 3 4.5 6v6c0 4.4 3.1 7.7 7.5 9 4.4-1.3 7.5-4.6 7.5-9V6Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    'phone': '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    'search': '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
    'pc': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>',
    'form': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    'code': '<path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5"/>',
    'family': '<circle cx="8" cy="7.5" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M2.5 20a5.5 5.5 0 0 1 11 0M13.8 15.2A4.5 4.5 0 0 1 21.5 18.5"/>',
}


def icon(name):
    return (f'<span class="ic ic-{name}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg></span>')


SAMPLE_PHONE ='''<figure class="phone">
    <div class="ph-head"><span>पार्वती उदाहरण · Parbati Udaharan</span><span class="stamp">SAMPLE · नमूना</span></div>
    <ul class="ph-cards">
      <li><span class="kind k-rx">[[पुर्जा || Prescription]]</span><b>Namuna Health Clinic</b><span class="when">02/12/2026</span></li>
      <li><span class="kind k-lab">[[ल्याब रिपोर्ट || Lab report]]</span><b>Namuna Clinical Laboratory</b><span class="what">Urine report</span><span class="when">24/11/2026</span></li>
    </ul>
    <figcaption>[[नमूना: नाम, क्लिनिक, ल्याब र कागज सबै काल्पनिक। || SAMPLE: the name, clinic, labs and papers are all invented.]]</figcaption>
  </figure>'''

SPECIMEN = '''<div class="specimen">
    <div class="report" aria-label="SAMPLE report">
      <div class="rp-head"><b>NAMUNA CLINICAL LABORATORY</b><span class="stamp">SAMPLE · नमूना</span></div>
      <p class="rp-pat">Patient: <b>Parbati Udaharan</b> · 64 / F · 2083/08/12</p>
      <table class="rp">
        <thead><tr><th>Test</th><th>Result</th><th>Unit</th><th>Ref. range</th></tr></thead>
        <tbody>
          <tr><td>T.S.H.</td><td><button type="button" class="val" data-k="tsh" aria-pressed="true">6.8</button></td><td>µIU/mL</td><td>0.4 – 4.0 <span class="flag">H</span></td></tr>
          <tr><td>Free T4</td><td><button type="button" class="val" data-k="ft4" aria-pressed="false">1.1</button></td><td>ng/dL</td><td>0.8 – 1.8</td></tr>
          <tr><td>Free T3</td><td><button type="button" class="val" data-k="ft3" aria-pressed="false">3.1</button></td><td>pg/mL</td><td>2.0 – 4.4</td></tr>
          <tr><td>Anti-TPO</td><td><button type="button" class="val smudge" data-k="tpo" aria-pressed="false"><span class="ink">17</span><span class="sr"> (smudged)</span></button></td><td>IU/mL</td><td>&lt; 35</td></tr>
        </tbody>
      </table>
      <p class="rp-tip">[[कुनै अङ्क थिच्नुहोस् || Tap a value]] ↑</p>
    </div>
    <div class="verdicts" aria-live="polite">
      <div class="vd" data-k="tsh">
        <div class="readers"><div><span>[[पढ्ने A || Reader A]]</span><b>6.8</b></div><div><span>[[पढ्ने B || Reader B]]</span><b>6.8</b></div></div>
        <p class="vd-ok">[[दुवैले 6.8 पढे || Both readers read 6.8]]</p>
        <p>[[दशमलव भएको अङ्क कहिल्यै समूहमा पुष्टि हुँदैन: तपाईंले फोटोको त्यही टुक्रासँग छुट्टै जाँच्नुहुन्छ। “H” ल्याबले छापेकोले मात्र देखिन्छ। || A value with a decimal point is never confirmed in a group: you check it on its own, beside that crop of your photo. The “H” shows only because the lab printed it.]]</p>
      </div>
      <div class="vd" data-k="ft4" hidden>
        <div class="readers"><div><span>[[पढ्ने A || Reader A]]</span><b>1.1</b></div><div><span>[[पढ्ने B || Reader B]]</span><b>1.1</b></div></div>
        <p class="vd-ok">[[दुवैले 1.1 पढे || Both readers read 1.1]]</p>
        <p>[[धमिलो पानामा 1.1 र 11 उस्तै देखिन्छन्, त्यसैले यसलाई पनि छुट्टै थिच्नु पर्छ। अङ्क, एकाइ र दायरा ल्याबले छापेजस्तै। || On a faded page 1.1 and 11 look alike, so this too needs its own tap. Value, unit and range exactly as the lab printed them.]]</p>
      </div>
      <div class="vd" data-k="ft3" hidden>
        <div class="readers"><div><span>[[पढ्ने A || Reader A]]</span><b>3.1</b></div><div><span>[[पढ्ने B || Reader B]]</span><b>3.1</b></div></div>
        <p class="vd-ok">[[दुवैले 3.1 पढे || Both readers read 3.1]]</p>
        <p>[[दायरा कहिल्यै थपिँदैन। ल्याबले फ्ल्याग नछापेकोले यहाँ कुनै फ्ल्याग छैन। || No range is ever invented. The lab printed no flag here, so none is shown.]]</p>
      </div>
      <div class="vd" data-k="tpo" hidden>
        <div class="readers no"><div><span>[[पढ्ने A || Reader A]]</span><b>12</b></div><div><span>[[पढ्ने B || Reader B]]</span><b>17</b></div></div>
        <p class="vd-no">Unresolved. Original document available.</p>
        <p>[[मसी धमिलो छ, त्यसैले केही अनुमान गरिँदैन। तपाईं कागज हेरेर आफैँ लेख्न सक्नुहुन्छ, वा यसै छोडेर डाक्टरलाई मूल कागज देखाउन सक्नुहुन्छ। || The ink is smudged, so nothing is guessed. You can type the value from the paper, or leave it and let the doctor see the original.]]</p>
      </div>
    </div>
  </div>
  <p class="small center">[[चित्र मात्र: रिपोर्ट, नाम र अङ्क सबै काल्पनिक। || Illustration only: the report, name and values are invented.]]</p>'''

FILM = '''<figure class="yt-film">
    <div class="yt-frame"><img src="{ROOT}media/film-v4-poster.jpg" alt="" width="1280" height="720" loading="lazy" decoding="async">
      <button type="button" class="yt-play"><span class="tri" aria-hidden="true"></span>[[आमाको कथा हेर्नुहोस् || Watch Aama's story]]</button></div>
    <figcaption>[[२ मिनेट ५० सेकेन्ड · एउटा कथा, काल्पनिक परिवार। थिचेपछि मात्र YouTube बाट चल्छ, मोबाइल डेटामा करिब १०–२० MB। फिल्मका सबै कागज नमूना हुन्। || 2 min 50 s · a story, fictional family. Plays from YouTube only after you tap, about 10–20 MB on mobile data. Every paper in the film is a sample.]]
      <a href="https://youtu.be/mw13BK-zZ8M" rel="noopener">[[YouTube मा हेर्नुहोस् || Watch on YouTube]]</a></figcaption>
  </figure>'''

RULES = '''<ul class="rules">
    <li>{I:photo}<div><b>[[फोटो नै अभिलेख हो। || The photo is the record.]]</b> [[मूल फोटो कहिल्यै सिधा पारिँदैन, काटिँदैन वा बदलिँदैन। पढिएको हरेक अङ्क फोटोको त्यही ठाउँमा फर्कन्छ। || The original photo is never straightened, cropped or overwritten. Every value read points back to its exact spot on the photo.]]</div></li>
    <li>{I:you}<div><b>[[तपाईं पुष्टि गर्नुहुन्छ। || You confirm.]]</b> [[तपाईंले कागजसँग नमिलाएसम्म केही पनि डाक्टरसम्म पुग्दैन। दशमलव र मिति सधैँ छुट्टै थिचेर मात्र। || Nothing reaches a doctor until you have checked it against the paper. Decimals and dates always need their own tap.]]</div></li>
    <li>{I:evidence}<div><b>[[अनुमान होइन, प्रमाण। || Evidence over guessing.]]</b> [[दुई छुट्टाछुट्टै पढ्ने सहमत हुनै पर्छ। नभए “Unresolved. Original document available.”, र मूल फोटो एक थिचाइमा। || Two separate readers must agree. Otherwise it says “Unresolved. Original document available.”, with the original one tap away.]]</div></li>
    <li>{I:timer}<div><b>[[हरेक सेयर सकिन्छ। || Every share ends.]]</b> [[१५ मिनेट, वाटरमार्कसहित, डाउनलोड नमिल्ने। PIN बिना एक थिचाइमा रोकिन्छ। हरेक खोलाइ र अस्वीकार गरिएको हरेक प्रयास तपाईंको लगमा। || 15 minutes, watermarked, no download. Stops with one tap and no PIN. Every open, and every refused attempt, is in your log.]]</div></li>
    <li>{I:noadvice}<div><b>[[सल्लाह छैन। || No advice.]]</b> [[अङ्क, एकाइ, छापिएको दायरा र छापिएको फ्ल्याग मात्र। व्याख्या, चेतावनी वा उपचार होइन; त्यो डाक्टरको काम हो। || Value, unit, printed range and printed flag only. No interpretation, warnings or treatment; that is the doctor's work.]]</div></li>
    <li>{I:shield}<div><b>[[केही बेचिँदैन, केही ट्र्याक हुँदैन। || Nothing sold, nothing tracked.]]</b> [[विज्ञापन छैन, जानकारी बेचिँदैन। यो साइटमा कुकी वा ट्र्याकिङ छैन; फिल्म थिचेपछि मात्र चल्छ। || No advertising, no selling of data. This site has no cookies or tracking; the film plays only after you tap.]]</div></li>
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
    for k, v in (('{SAMPLE_PHONE}', SAMPLE_PHONE), ('{SPECIMEN}', SPECIMEN), ('{FILM}', FILM), ('{RULES}', RULES)):
        doc = doc.replace(k, v)
    doc = re.sub(r'\{I:(\w+)\}', lambda m: icon(m.group(1)), doc)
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
