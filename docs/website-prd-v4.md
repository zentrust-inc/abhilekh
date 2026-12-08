# abhilekh.org website — PRD v4 (draft for review)

Dec 8, 2026 · @Zenslim

## Summary

abhilekh.org becomes the site of the whole product, for patients,
clinics and labs, and much shorter. It replaces Website PRD v3.0, which
spoke to patients and families only and built a long story page.

- The home page drops from about 16,500 px to a target of about 6,000 px
  on a phone.

- Three audience blocks lead to one button that opens the app's entry
  screen (see "Abhilekh entry and workspaces — PRD v0.1").

- /balaju is removed. Balaju speaks for itself on
  zenhealthcare.com.np/balaju.

- Nothing is built from this draft until it is reviewed.

## Decisions (8 Dec 2026)

| \#  | Decision                                                                                                    |
|-----|-------------------------------------------------------------------------------------------------------------|
| W1  | The site speaks to three audiences: patients and families, clinics and doctors, labs.                       |
| W2  | Redesign, borrowing Svastheya's ideas where they fit (svastheya.in, studied 8 Dec 2026).                    |
| W3  | Aama's film stays on the home page, lower down, and on /patients.                                           |
| W4  | No "who is behind it" block. Eat the food, not the menu: the page shows what Abhilekh does.                 |
| W5  | /balaju is removed. Zen Healthcare has one branch, Balaju, and its own page at zenhealthcare.com.np/balaju. |
| W6  | The site's buttons open app.abhilekh.org/, the app's entry screen.                                          |

## Principles

1.  **Eat the food, not the menu.** Show the product (a sample record on
    a phone, a real flow) instead of describing it. Every section earns
    its place or goes.

2.  **Nepali first.** नेपाली by default, English one tap away; every page
    in both.

3.  **Light.** One column, plain type, no animation that waits for
    scrolling, no pinned sections. Fast on a cheap Android phone on
    mobile data; the film loads only when tapped.

4.  **Only true claims.** Every feature not working today carries a
    small "योजना · Planned" tag. No "secure", "encrypted" or "real-time"
    without saying exactly what is done.

5.  **No advice, anywhere.** The site describes papers shown as printed;
    it never says what a result means.

6.  **Sample papers stay SAMPLE.** Every paper, name and lab shown is
    invented and stamped "SAMPLE · नमूना", unless a real clinic or lab
    agrees to be named.

## Site map

Eight pages instead of nine; /labs and /delete are new. The top menu
holds four links: बिरामी र परिवार · क्लिनिक र डाक्टर · ल्याब · गोपनीयता,
plus the "Abhilekh खोल्नुहोस्" button.

| Page today               | Becomes   | Change                                                            |
|--------------------------|-----------|-------------------------------------------------------------------|
| / (home)                 | /         | Rewritten, about a third as long                                  |
| /families, /how-it-works | /patients | Merged                                                            |
| /doctors                 | /clinics  | Rewritten for clinics, doctors and staff (Aangan)                 |
| —                        | /labs     | New                                                               |
| /trust, /privacy         | /privacy  | Merged; numbered sections                                         |
| —                        | /delete   | New; delete an account without signing in (moved out of /privacy) |
| /about                   | /about    | Kept, short; no founders block                                    |
| /updates                 | /updates  | Kept                                                              |
| /balaju                  | —         | Removed; the address redirects to /                               |

Old addresses redirect to their new page so no printed or shared link
breaks.

## Home page

Seven sections, top to bottom, about 6,000 px on a phone. The one button
everywhere is "Abhilekh खोल्नुहोस्", which opens app.abhilekh.org/.

┌─────────────────────────────────┐  
│ अभिलेख \[नेपाली\|EN\] ☰ │  
├─────────────────────────────────┤  
│ 1 HERO │  
│ One line: history follows │  
│ you, not a plastic bag │  
│ \[ Abhilekh खोल्नुहोस् \] │  
│ पहिले नमूना हेर्नुहोस् → │  
├─────────────────────────────────┤  
│ 2 THREE BLOCKS │  
│ 01 Patients and families │  
│ 02 Clinics and doctors │  
│ 03 Labs │  
│ (3 lines + a link each) │  
├─────────────────────────────────┤  
│ 3 SAMPLE PHONE │  
│ Parbati's papers as cards: │  
│ LAB · sample lab · date │  
│ PRESCRIPTION · sample clinic │  
├─────────────────────────────────┤  
│ 4 THREE STEPS │  
│ Photograph · Confirm · Share │  
├─────────────────────────────────┤  
│ 5 AAMA'S FILM (poster, tap) │  
├─────────────────────────────────┤  
│ 6 RULES WE KEEP (6 short lines) │  
├─────────────────────────────────┤  
│ 7 FAQ (5 questions, open/close) │  
│ \[ Abhilekh खोल्नुहोस् \] │  
├─────────────────────────────────┤  
│ FOOTER Abhilekh \| About │  
│ Privacy · Delete my account │  
└─────────────────────────────────┘

| \#  | Section       | Content                                                                                                                                                                                                                                                                                                                                                                                     |
|-----|---------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 1   | Hero          | "तपाईंको स्वास्थ्यको इतिहास प्लास्टिकको झोलामा होइन, तपाईंसँगै हिँड्छ।" One button; the sample link under it. No film here.                                                                                                                                                                                                                                                                            |
| 2   | Three blocks  | **01 Patients and families:** keep every paper as photographed, for yourself and family; show a doctor for 15 minutes. **02 Clinics and doctors:** Aangan, the clinic's register on its own PC, open from phone too; patients connect by QR. **03 Labs:** send reports to the patient who paid, or to the clinic that sent the card. Each ends in a link to its page. Planned parts tagged. |
| 3   | Sample phone  | A phone frame showing Parbati's SAMPLE record: three cards, each with kind of paper, source and date. Not a screenshot to download; plain HTML so it stays light.                                                                                                                                                                                                                           |
| 4   | Three steps   | Photograph · Confirm what was read · Share by QR for 15 minutes. One line each.                                                                                                                                                                                                                                                                                                             |
| 5   | Aama's film   | Poster with a play button; loads from YouTube only when tapped, with the data note (about 10–20 MB).                                                                                                                                                                                                                                                                                        |
| 6   | Rules we keep | The six rules, one line each: the photo is the record; you confirm; every share ends; evidence over guessing; no advice; nothing sold, nothing tracked.                                                                                                                                                                                                                                     |
| 7   | FAQ           | Is it free? Who can see my papers? Does it tell me what my results mean? What if I lose my phone? How do clinics and labs join? Each answer two sentences at most.                                                                                                                                                                                                                          |

## Other pages

Each page follows the home page's shape: one line on top, what it does,
the sample or a short flow, the button.

| Page      | What it holds                                                                                                                                                                                                                                                                                                                                                                                                   |
|-----------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| /patients | Aama's film (full); how it works in three steps with the sample screens; keeping papers for parents and children; sharing with a doctor by QR; what happens if the phone is lost (papers kept on the server too). Merges /families and /how-it-works.                                                                                                                                                           |
| /clinics  | For clinics, doctors and staff. Aangan: the register stays on the clinic PC, opened from phone or notebook after enrolment; patients connect by the clinic's QR; lab reports for card patients arrive for the clinic. Register a clinic: name + place + phone, NMC number optional. Planned parts tagged.                                                                                                       |
| /labs     | Who paid decides where the report goes (two-row table); what the lab does (choose PDF, pick patient or clinic, send); why labs join (the seven reasons from the entry PRD); partner labs listed by name and place once any join.                                                                                                                                                                                |
| /privacy  | Numbered: 1 what we collect · 2 what we never collect · 3 how it is used · 4 sharing only by your QR or connection · 5 who handles your data (Microsoft Azure; Google storage for photos; Anthropic Claude and Google Cloud Vision read papers; Akash SMS) · 6 how it is protected · 7 how long it is kept · 8 your rights · 9 family records · 10 data outside Nepal · 11 changes · 12 contact. Merges /trust. |
| /delete   | Delete an account and its papers without signing in; link from every footer. Keeps today's process; open: days to delete including backups.                                                                                                                                                                                                                                                                     |
| /about    | What Abhilekh is, run by ZenTrust (a nonprofit), contact hello@zentrust.world. Short; no founders block.                                                                                                                                                                                                                                                                                                        |
| /updates  | Dated log of what changed, newest first, as today.                                                                                                                                                                                                                                                                                                                                                              |

## Borrowed from Svastheya, and not

| From svastheya.in                                                                              | Abhilekh                                                                  |
|------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|
| Three numbered audience blocks (vault, family, doctors)                                        | **Borrowed:** 01 Patients and families · 02 Clinics and doctors · 03 Labs |
| Short hero, one button into the app                                                            | **Borrowed**                                                              |
| Phone mockup with record cards naming their source                                             | **Borrowed,** with Parbati's SAMPLE papers                                |
| Five FAQs on the home page                                                                     | **Borrowed**                                                              |
| Footer with "Delete Account & Data" on its own page, no sign-in                                | **Borrowed;** ours stays simpler, with no form checked by hand            |
| Privacy policy in 12 numbered sections, incl. "what we do not collect" and "service providers" | **Borrowed,** with our real providers named                               |
| Structured data for search, incl. misspellings of the name                                     | **Borrowed:** Abhilekh, Avilekh, अभिलेख                                    |
| Founders with photos                                                                           | **Not borrowed** (W4)                                                     |
| Dark theme, letter-by-letter hero, pinned scrolling                                            | **Not borrowed:** heavy on cheap phones, harder to read in Nepali         |
| "256-bit encrypted", "real-time sync", "future of healthcare"                                  | **Not borrowed:** only claims we can show                                 |
| Doctors add prescriptions in the app                                                           | **Not borrowed:** the patient confirms; no advice                         |
| Child vaccination tracking; launch badge                                                       | **Not borrowed**                                                          |

## Outside abhilekh.org

- **zenhealthcare.com.np/balaju:** add one line with the clinic's QR,
  e.g. "आफ्ना कागज सुरक्षित राख्नुहोस्: अभिलेख". The QR connects the patient to
  Zen Healthcare · Balaju inside Abhilekh (planned in the entry PRD).
  Any other clinic can do the same on its own site.

- **Checkout card and poster:** the QR points to
  abhilekh.org/?from=balaju (counts scans in total, never per person),
  or to the clinic QR once connections are built.

- **WhatsApp:** the clinic page's "WhatsApp community" link is removed
  later; the new Abhilekh Channel is linked from the site footer.

- **Docs to update once this is approved:** Website PRD v3.0 (replaced
  by this), "Abhilekh at Balaju: first 30 days" (the QR destination),
  and the status log.

## Checks before launch

- [ ] Every page at phone size in Chrome, Nepali and English; no script
  errors

- [ ] On two real Android phones (one cheap) on mobile data; home page
  loads before the film is tapped

- [ ] Native Nepali review of every page

- [ ] Every old address redirects (/families, /how-it-works, /doctors,
  /trust, /balaju)

- [ ] Every planned feature carries the "योजना · Planned" tag

- [ ] PR \#59 deployed first, so "पहिले नमूना हेर्नुहोस्" works

## Open questions

- [ ] Is Abhilekh free for patients, clinics and labs? The FAQ and /labs
  need the answer.

- [ ] Days to delete an account, including backups (open since v3.0).

- [ ] Launch timing: before or after the first week of checkout at
  Balaju (15 Dec)?
