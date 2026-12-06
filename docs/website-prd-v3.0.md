# abhilekh.org rebuild — Website PRD v3.0 (draft for discussion)

Nov 24, 2026 · @Zenslim

## 1. Summary

**What:** Rebuild abhilekh.org so it matches the current product (PRD v2.1, approved 24 Nov 2026) and the final film (script v4), and embed the new film: [कागजको झोला होइन — आमाको स्वास्थ्य इतिहास, आमासँगै](https://www.youtube.com/watch?v=mw13BK-zZ8M) (2:50, @abhilekhhealth, uploaded 24 Nov 2026).

**Status of this doc:** draft for discussion. Section 2 lists the decisions to settle before build; everything after it assumes the recommended option and will change if you choose otherwise.

**Approvals:** Srijana (project lead) and Dr. Mritunjaya Shrestha (reviews and merges). Publishing the site needs an explicit OK.

**Sources this PRD follows** (when they conflict, the higher one wins):

1. Abhilekh PRD v2.1 — current product baseline (24 Nov 2026)
2. Abhilekh film script v4 (final) — Aama's voice
3. Website decisions of 23 Nov 2026: Aama leads the homepage, Buwa leads For Families; custom illustrations; ivory/navy with terracotta and cobalt; no sign-up form
4. The redesign-2026 branch (site-next/, 8 built pages) — the starting point for code and visuals

### What is wrong on the live site today

The live abhilekh.org is the first version and now contradicts the product in several places:

| Live site says | Product now (PRD v2.1) |
| --- | --- |
| Shares last 1 hour, 24 hours or 7 days | Shares last **15 minutes** by default, watermarked, no download; PIN or fingerprint to create; stopping needs no PIN |
| Unclear values are "left blank" | Shown as **"Unresolved. Original document available."** — never blank |
| Hero film of 1.2–1.8 MB autoplays | Too heavy for most Nepali phones; replaced by the v4 film, loaded only when tapped |
| No mention of who it is for first | First users: **elders who find reading hard** (Aama's group) |
| Nothing about listening | **Nepali read-aloud** of confirmed printed values (planned) |
| Nothing for the doctor visit | **Show-the-doctor screen** and a **one-page printed summary with QR** (planned) |
| No export or hosting statement | Export = original photos with SHA-256 + readable PDF; hosted on **Microsoft Azure** (never "data stays in Nepal") |
| English and Nepali side by side, no switch | Nepali first, with an English switch (see decision D4) |

The redesign-2026 branch fixed the look but still carries the older story (Bikash in Kathmandu, Pokhara, "left empty", 1 hour shares) and older films (v2, v3, the AI cut). This rebuild brings both up to date.

## 2. Decisions to discuss before build

Ten decisions shape the build. Each has a recommendation; the rest of this PRD assumes it.

**Decided by Dr. Shrestha, 24 Nov 2026:** D1 reuse the redesign-2026 branch · D2 load the film from YouTube only on tap, behind our own poster · D4 Nepali first with an English switch · D6 link to app.abhilekh.org · poster = the Canva thumbnail (आमासँगै). D3, D5, D7–D10 go ahead as recommended unless changed here.

| # | Decision | Options | Recommendation and why |
| --- | --- | --- | --- |
| D1 | Start from where? | (a) Evolve the redesign-2026 / site-next build; (b) start fresh | **(a).** The look, 8 pages, EN/NE structure and CSP are already approved. Only the build source (build.py, partials) was lost, so we rebuild a small generator around the recovered pages. |
| D2 | How to show the film | (a) YouTube embed behind a tap-to-play poster; (b) self-host the MP4 on abhilekh.org; (c) both | **(a), plus a "Watch on YouTube" link.** YouTube adapts quality down to 144p on weak networks; nothing loads until the person taps. Self-hosting a 2:50 film costs \~15–40 MB per view on our side and the viewer's. This replaces the earlier plan to self-host films. |
| D3 | Hero | (a) Film poster + play button in the hero; (b) illustration in hero, film in its own section below | **(a).** The film is now the best explanation we have. The old autoplay hero clip (1.2–1.8 MB) is removed. |
| D4 | Language | (a) Nepali first with English switch; (b) side by side as now; (c) English first | **(a).** First users are Nepali elders and their families. Side-by-side doubles reading on a small phone. The switch is remembered on the device only. |
| D5 | Story cast | Film v4 has Aama + Sita only. site-next has Aama, Sita, Bikash (Kathmandu) and a Pokhara doctor | **Follow film v4 on the homepage** (Aama and Sita). Keep Bikash only on For Families as "a son far from home" (Planned). Buwa still leads For Families. |
| D6 | Link to the app | (a) No app link; (b) "See the sample app" link to app.abhilekh.org, labelled SAMPLE; (c) sign-up | **Decided: (b), a link to app.abhilekh.org.** Labelled as a planning-stage sample app. No sign-up form on the site. |
| D7 | Older films (v2, v3, AI cut) | Keep on YouTube / unlist / delete; remove from site | **Remove all from the site; unlist v2 and v3 on YouTube**, keep the AI cut public only if you like it. They show 1-hour shares and "left empty", which are now wrong. |
| D8 | Planned features | How loudly to say "planned" | Every feature not working today gets a small **Planned · योजना** tag, matching the film's labels. Status page lists what exists. |
| D9 | Elder-friendly extras | (a) Large-text default only; (b) also a "Listen to this page" Nepali audio per page | **(a) now, (b) later.** The film already gives the spoken version. Page audio can come with the read-aloud voice work. |
| D10 | Privacy wording | The site promises "no cookies, no tracking" | Keep the promise **for the site**, and add: "The film plays from YouTube only after you tap play; YouTube's own privacy terms then apply." Use youtube-nocookie.com. |

**Also to confirm:** Does the v4 upload have Nepali and English captions on YouTube? Is the Canva thumbnail (आमासँगै) the poster we use on the site?

## 3. Goals, audiences and fixed rules

**The site has one job:** make an ordinary Nepali family understand, in under three minutes, that Abhilekh keeps their papers safe and lets them show the history to any doctor — and that it never tells them what a result means.

### Goals

1. A family member who watches the film or reads the homepage can say back the promise: "the paper stays, the history moves."
2. Every claim on the site matches PRD v2.1. Nothing describes a planned feature as working.
3. The homepage opens fast on a cheap Android phone on 3G: under 300 KB before the film is tapped.
4. An elder can follow it: large text, Nepali first, pictures first, few words.
5. A doctor understands in one page what they will see and that they decide.

### Audiences, in order

| Audience | What they need from the site | Lead page |
| --- | --- | --- |
| Family members who look after an elder (Sita) | What it does, that it is safe, how the share works | Home, For Families |
| Elders who find reading hard (Aama) | The film, pictures, big Nepali text | Home (film) |
| Doctors and clinic staff | What they see, that it is the original paper, no account needed | For Doctors |
| Funders, partners, press | What exists, what is planned, who runs it | About, Updates |

### Non-goals

- No sign-up, waitlist, email capture, contact form or newsletter.
- No blog or CMS. Updates are hand-written dated entries.
- No analytics, cookies, chat widget or third-party scripts.
- No health information, symptom content or advice of any kind.

### Fixed rules (from earlier decisions; not up for change in this rebuild)

- Show what the paper says; never interpret a result or give advice.
- Never invent users, partners, testimonials, certifications, numbers or availability. Label every status honestly.
- Never claim "data stays in Nepal". Hosting is Microsoft Azure.
- Every paper shown is a fictional sample, stamped **SAMPLE · नमूना**. Every story is labelled **A story · fictional family**.
- Terracotta for buttons and emotional moments; cobalt only to link a value to its place on the original paper.
- Publishing, pushing and PRs need an explicit OK; Dr. Shrestha merges.

## 4. Sitemap and page requirements

Eight pages, same paths as site-next. Every page has the header (logo, Planning stage tag, नेपाली / English switch, menu) and the footer (no-tracking note, fictional-family note, YouTube channel link, hello@zentrust.world).

| Page | Path | Leads with | Main change from site-next |
| --- | --- | --- | --- |
| Home | / | The film | v4 film in hero; story follows film v4; 15-minute share; Unresolved wording |
| How it works | /how-it-works/ | Four steps | Add read-aloud, show-the-doctor, printed summary, offline capture |
| For Families | /families/ | Buwa's papers | Sharing defaults, shared-phone protection, helping a parent (Planned) |
| For Doctors | /doctors/ | What you see | 15-minute view, watermark, no download, printed summary QR |
| Trust | /trust/ | Six rules | Unresolved rule, export with SHA-256, Azure hosting line |
| About | /about/ | Why a plastic bag | Who it is for first: elders who find reading hard |
| Updates | /updates/ | Where things stand | New dated entries: PRD v2.1, film v4, channel |
| Privacy | /privacy/ | What we store | Add the YouTube film paragraph; plain where/who/AI lines; delete without signing in (4.8) |

### 4.1 Home

Sections in order:

1. **Hero.** Headline "Your medical history follows you, not a plastic bag." / तपाईंको स्वास्थ्यको इतिहास प्लास्टिकको झोलामा होइन, तपाईंसँगै हिँड्छ। Below it the film poster with a large terracotta play button, "Watch Aama's story · 2 min 50 s" and the label "A story · fictional family". Film spec in section 5.
2. **The bag.** One illustration of the bag under the cot; one sentence each: papers get lost, tests are repeated and paid for again.
3. **Aama's story in four pictures** (swipeable on phones): the missing report · one photo at the gate · checking at home in the evening · Aama shows the QR herself. Captions taken from film v4 lines 1, 6, 9 and 15.
4. **Every number knows where it came from.** The sample report with TSH 6.8 µIU/mL, range 0.4–4.0, flag H as printed; tap a value and the cobalt line shows its place on the photo. One smudged value shows "Unresolved. Original document available."
5. **Hear your own paper** (Planned). Speaker icon; one line: it reads what the paper says, in Nepali, and adds no meaning.
6. **Show the doctor, for 15 minutes.** QR, countdown 15:00, watermark, no download, "This link shows nothing" after it ends, and the log of who looked.
7. **Six rules** (short cards, link to Trust).
8. **Where things stand.** Three honest lines: planning stage; prototype tested only on sample papers; small first pilot in Kathmandu planned, people and dates not decided.

### 4.2 How it works

The four steps in depth — Photograph, Read, Confirm, Share — each with what the person does, what the app does, and the rule behind it. Add:

- **Reading rules:** two readers read separately; a value is shown only if both agree; decimal values always get their own tap to confirm; dates are always typed by the person; disagreements show "Unresolved. Original document available."
- **Works without internet** for taking photos; reading waits until the phone is online.
- **Read-aloud** (Planned), **show-the-doctor screen** (Planned), **one-page printed summary with QR** (Planned).
- **Export:** the original photos with a SHA-256 fingerprint each, plus a readable PDF summary.

### 4.3 For Families

Leads with Buwa's papers. Keeps the three moments (a son far from home, a daughter at the hospital, a grandparent with many papers), each tagged Planned where it depends on family helping. Adds: sharing defaults (15 minutes, watermark on, download off); creating a share needs the PIN or fingerprint, stopping it needs nothing; protection on a phone the whole family shares. FAQ: "Will it tell us if Buwa is ill?" — No. It shows what the paper says; the doctor decides.

### 4.4 For Doctors

One screen of what the doctor sees: who, what, as printed, the original photo one tap away, "confirmed by the patient" marks, and "Unresolved" where readers disagreed. How access works: the patient shows a QR; no account; the view lasts 15 minutes, carries a watermark and cannot be downloaded; the patient sees that it was opened. Mention the printed one-page summary with QR (Planned). Says plainly: Abhilekh adds no interpretation, no reference ranges of its own and no flags the lab did not print.

### 4.5 Trust

The six rules (the image is the record; evidence over guessing; you confirm; you control access; no advice; nothing sold). Update "left empty" to the Unresolved wording. What the prototype stores, with the hosting line: "The app runs on Microsoft Azure." PIN, wrong-PIN and recovery rules as built (6-digit PIN after one signup SMS; SMS for recovery).

### 4.6 About

Why a plastic bag; what Abhilekh is and will never do; who it is for **first** (elders who find reading hard, and the family member who helps them); run as a social enterprise under ZenTrust, free for patients (as proposed). No team photos, logos of partners or numbers we cannot show.

### 4.7 Updates

Dated log, newest first. New entries: 24 Nov 2026 — film v4 published on YouTube; PRD v2.1 approved (15-minute shares, Unresolved wording, read-aloud, offline capture); 23 Nov 2026 — Srijana leads the project; YouTube channel @abhilekhhealth created. "Not done yet" list kept honest.

### 4.8 Privacy

Keep the existing page. Add one paragraph on the film (see D10) and list YouTube under "Services that help us run" for the website only.

**Added 6 Dec 2026 (decided by Dr. Shrestha after reviewing svastheya.in):** the page states each of these plainly, in Nepali first, with no general phrases like "bank-level security":

- **Where the record is kept:** the app runs on Microsoft Azure; daily backups and the photos of papers are kept in Google storage. Never "in Nepal".
- **Encryption:** in transit and at rest, named for each place above.
- **Who can see it:** only her, and the people she shares with, for 15 minutes at a time. Whether any Abhilekh team member can open a record, and when, is stated as a rule.
- **AI and research:** her papers are never used to train AI or sold. Papers read by the readers are sent only to read them.
- **If something goes wrong:** how and how fast we tell her about a breach.
- **Deleting her record:** a section with its own link (/privacy/#delete) that works without signing in: phone number, a yes box, submit. It says what is deleted (record, photos, backups), how many days it takes, and that she gets an SMS when it is done.

Open: the number of days for deletion (including backups), and the staff-access rule.

## 5. Film embed spec

The film loads from YouTube only when someone taps play; until then the page shows our own poster and makes no outside request.

| Item | Requirement |
| --- | --- |
| Video | YouTube ID **mw13BK-zZ8M**, 2:50, channel @abhilekhhealth |
| Before tap | Self-hosted poster: the Canva thumbnail (आमासँगै, canva.link/wwya1v3dyb8bpht), WebP, 960×540 and 480×270, under 60 KB; a 16:9 box so nothing jumps when it loads |
| Play button | Terracotta, at least 64 px, label "हेर्नुहोस् · Watch", keyboard and screen-reader usable |
| On tap | Replace the poster with an iframe to `https://www.youtube-nocookie.com/embed/mw13BK-zZ8M?autoplay=1&rel=0&playsinline=1&cc_load_policy=1&cc_lang_pref=ne&hl=ne` (English captions when the page is in English) |
| Data note | Under the poster: "About 10–20 MB on mobile data" in small text, so families on paid data can choose |
| Fallback | A plain "Watch on YouTube" link (youtu.be/mw13BK-zZ8M) under the film, and in the noscript version |
| Labels | "A story · fictional family" on the poster; "Planning stage" in the caption |
| Transcript | A "Read the story" fold-out with the 18 Nepali lines of script v4 and their English, for people who cannot play video |
| CSP change | `frame-src https://www.youtube-nocookie.com` only. Everything else stays `'self'`. No YouTube script on the page before the tap. |
| Where used | Home hero. For Families and About link back to it; they do not embed it again. |
| Retired | hero-480-v4.mp4, hero-720-v3.mp4, story-480/720-v2.mp4 and their captions are removed from the site build. |

## 6. Design, build and acceptance

### 6.1 Design (approved; unchanged)

- Ivory background, navy text; terracotta #c2512f for buttons and emotional moments; cobalt #2d5bff only for the value-to-original link.
- Fonts: Fraunces, Inter, Noto Serif Devanagari, self-hosted and subset to the characters used.
- Custom drawn illustrations of the fictional family; no stock photos, no real faces.
- Mobile first; the story scenes swipe on phones.

### 6.2 Accessibility for elders

- Body text at least 18 px (Nepali 19 px); line height 1.6; contrast WCAG AA or better.
- Tap targets at least 48 px; no hover-only content; no text in images except the sample papers.
- One idea per screen-height on phones; pictures before words.
- Values on sample papers keep the digits exactly as printed.
- Works with TalkBack and keyboard; reduced-motion respected.
- Native Nepali speaker reviews every Nepali line before publish.

### 6.3 Performance budget

| Measure | Target |
| --- | --- |
| Home page weight before the film is tapped | under 300 KB |
| Any other page | under 200 KB |
| Largest Contentful Paint on a mid Android phone, 3G | under 2.5 s |
| Layout shift | under 0.05 |
| JavaScript | one small file, under 15 KB; site works without it except the film tap |

### 6.4 Privacy and security

- No cookies, no analytics, no forms, no outside requests before the film tap.
- Strict CSP kept from site-next (no inline scripts or styles), with only the frame-src addition in section 5.
- The language choice is remembered on the device only.

### 6.5 Tech and hosting

- Static HTML built from source by a small generator (rebuilt, since the original build.py was lost); EN and NE pages from one content file per page.
- Cloudflare Pages, Direct Upload, abhilekh.org. A preview URL first; production only after your OK.
- Code in zentrust-inc/abhilekh, branch website-v3, opened as a pull request; Dr. Shrestha reviews and merges. site-next becomes site after merge.

### 6.6 Acceptance checklist

- [ ] No page says 1 hour, 24 hours, 7 days, "left blank" or "left empty"
- [ ] Every planned feature carries the Planned tag
- [ ] Every paper shows SAMPLE · नमूना; every story shows "A story · fictional family"
- [ ] No phrase claims data stays in Nepal; Azure is named on Trust
- [ ] Film plays on Android Chrome, iPhone Safari and desktop; nothing loads from YouTube before the tap
- [ ] Captions on in Nepali by default
- [ ] Performance budget met on a throttled 3G test
- [ ] Nepali reviewed by a native speaker
- [ ] Links, language switch and menu work on every page
- [ ] Srijana and Dr. Shrestha sign off on the preview

### 6.7 Milestones

1. **Decisions** — settle D1–D10 in this doc.
2. **Copy deck** — every page's EN and NE text in one doc for review.
3. **Build** — generator, pages, film embed, poster; private preview link.
4. **Review** — Nepali check, phone test, acceptance checklist.
5. **PR and publish** — pull request, merge, then publish on your OK.

### Sources

- [Abhilekh PRD v2.1](https://claude.ai/artifact/UPQDeVBd7zK6q4pThNF95j)
- [Film script v4](https://claude.ai/artifact/HhDjf8Ks3F7iigGiBKG1gX)
- [Film on YouTube](https://www.youtube.com/watch?v=mw13BK-zZ8M)
- [Live site](https://abhilekh.org)
- [Repo, branch redesign-2026](https://github.com/zentrust-inc/abhilekh/tree/redesign-2026)
