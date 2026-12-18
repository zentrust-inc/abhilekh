# Abhilekh PRD v1.1

18 Dec 2026 · Dr. Mritunjaya Shrestha

**What changed from v1.0 (same day):** R3 is built and live, so its rows now say what shipped. Reminders are gone: Abhilekh gives no reminders or follow-ups. R4 is built and merged, not live yet. Open decisions 2, 3, 4, 5 and 9 (the three lawyer decisions, the read-aloud voice and the reminder channel) are removed, and the rest renumbered. An Aangan Mac version is listed as later work. R0 to R2 statuses are as in v1.0; two R2 lines that pointed to removed decisions (R2.2 and R2.5) now say what R3 did.

## The one-page summary

Abhilekh keeps a person's medical papers on their phone, exactly as printed, and lets them show those papers to a doctor for 15 minutes. Today it is a live, consented test at app.abhilekh.org with SAMPLE papers. This PRD turns it into something a government clinic can try with real patients, and then into a record that works anywhere.

**The promise:** "Your medical history follows you, not a plastic bag."

**Three words decide every screen**

- **Simple:** one screen, one job, one big button. Nepali first, with an icon, a word and a voice for every main action.
- **Logical:** the paper is the truth. The record is ordered by the date printed on the paper, and nothing enters it until the patient confirms it.
- **Stunning:** calm, large and fast on a 1–2 GB Android phone on weak signal. Beauty here means a grandmother finds her last sugar test in two taps.

**Five releases**

| Release | Name | What a patient gets | Gate to the next |
|---|---|---|---|
| R0 | Trust and trial-ready | Today's app with every Never-break gap closed, tested on real cheap phones and read by a native Nepali reviewer | Ministry-chosen clinic can start a trial |
| R1 | Find and follow | Every paper in date order, search by test or medicine, "What changed", a home card for each family member | 3–5 elders find a value unaided |
| R2 | Show and speak | Full-screen Show the doctor, Nepali read-aloud, one-page printout with QR, emergency card, Who looked | Doctors in the trial use the shared view |
| R3 | Anywhere | Offline capture, installable app, volunteer setup with a printed QR sheet, family abroad (look only), lock-screen emergency picture | Works in a clinic with no signal |
| R4 | Connected | Clinic-to-patient return path from Aangan, QR check-in, SMART Health Links with FHIR and IPS, one front door, country packs | Ministry decides on wider use |

**Status labels used throughout:** Built (live or merged), Built, off (merged but switched off), Partly built, Planned, Removed.

**Planning stage:** the Nepal program is at planning stage. Every target and number in this PRD is a plan, not a result. The Ministry chooses the clinics and starts the pilot; we help them use it.

## The problem and the people

**The problem.** A patient's history lives on paper: lab slips, prescriptions, discharge notes and scan reports, often carried in a plastic bag. Papers fade and go missing, the newest is hard to find, and most are printed in English that many patients cannot read. A doctor with a few minutes per patient sees a pile instead of a history, and tests get repeated. The patient owns the papers but cannot use them.

Other health apps solve a different problem. Most need a clinic to type the data in, or they explain results and give advice. Abhilekh does neither: it keeps the original, reads it twice, lets the patient confirm every value, and shows it exactly as printed.

**Who it is for**

| Person | Who they are | What they need from Abhilekh |
|---|---|---|
| Aama | An elder patient. Reads Nepali slowly, shares a phone, has years of papers | Hear her report in Nepali, show the doctor in one tap, never lose a paper again |
| Sita | The family helper, often a daughter or son, managing papers for up to 6 people | Add papers quickly at home, check each value against the photo, switch person safely |
| The doctor | Works at a government clinic chosen by the Ministry. Has no Abhilekh account and very little time | See the confirmed values with the original one tap away, in under a minute, then the share ends |
| Clinic staff | Use Aangan, the clinic's offline register | Take a patient's papers into Aangan by QR, check patients in by QR, and send papers back to the patient |
| Health volunteer | A Female Community Health Volunteer (FCHV) who visits homes | Help a resident sign up on the resident's own phone with a printed QR sheet, with no access to any record (Built, R3.2) |
| Ministry pilot lead | The official who chooses clinics and judges whether the solution is right | Clear evidence from the trial, standards the national system can read, and a plain answer on where data is kept |
| Family abroad | A son or daughter working overseas | Look at the papers a parent picks, for 30, 90 or 365 days, and nothing more (Built, R3.5) |

**Jobs to be done**

1. When I come home from a clinic, I want to add the new paper in one minute, so nothing is lost.
2. When the doctor asks "what was your last sugar test?", I want to show it in two taps, so I am taken seriously.
3. When I look after my mother, I want her papers separate from mine and safe on a shared phone.
4. When a doctor looks at my record, I want to know who looked and for how long, and to stop it at once.

## Principles and the Never-break rules

**Nine design principles**

1. **The paper is the truth.** The photo is kept exactly as taken, with its SHA-256 fingerprint. Every value links back to its place on the photo.
2. **One screen, one job, one big button.** No screen asks for two decisions at once.
3. **Icon, word and voice together.** Every main action has a picture, a short word and a spoken label, so reading is never required.
4. **The cheapest phone and the weakest signal.** Design for a 1–2 GB Android phone on 3G. If it works there, it works everywhere.
5. **The family and the helper are users too.** One account can hold up to 6 people; a helper can add but only the patient can confirm.
6. **The patient sees every look.** Every share and every open is logged where the patient can read it.
7. **Record and show, never advise.** Abhilekh shows what the paper says. It never explains, rates, recommends or reminds.
8. **One look across the apps.** Abhilekh, Aangan and the website share colours, type and words.
9. **Trust the paper's date, not the phone's clock.** The record is ordered by the date printed on the paper, typed by the person checking it.

**The Never-break rules** (from the repository's CLAUDE.md; every release must keep them)

- **No advice.** No interpretation, alert, tip or arrow that says good or bad. Printed ranges and printed flags are shown as printed.
- **The image is the record.** The original photo is never changed or overwritten. Handwriting nobody can read is marked "Unresolved. Original document available."
- **Two readers must agree** before a value is pre-ticked. Dates and decimal values always need their own tap. A medicine name not found in the DDA register (13,534 names) is flagged.
- **The patient confirms.** Nothing enters the record, and nothing reaches a doctor, until the patient or their helper has checked it against the photo.
- **The patient controls access.** Shares last 15 minutes, carry a watermark, offer no download, are logged where the patient sees them, and stop without a PIN.
- **No secrets in the repository.** Test papers never appear in a public repository, chat or document; only counts.

**What Abhilekh will not do**

- Diagnose, explain results or suggest treatment.
- Send reminders or follow-ups. It is up to each person whether to use the app.
- Claim that data stays in Nepal (hosting is on Azure and Google today).
- Let a clinic or lab write into a patient's record without the patient accepting it.
- Ask for passwords, ID numbers or payment details.

## What exists today (18 Dec 2026)

Abhilekh is live at app.abhilekh.org as a consented test with SAMPLE papers. It is one Node 22 server with no outside packages, on Azure App Service. Photos are stored in a Google shared drive, named by their SHA-256.

**Update for v1.1:** R1, R2 and R3 are merged and live (deployed 18 Dec, 10:05 UTC). R4 is merged (Abhilekh #92 to #96, Aangan #111 and #112) and not live yet: it goes live when Dr. Shrestha says yes to a deploy. 200 server tests pass. The table below is the v1.0 picture from before R1.

| Screen or feature | What it does | Status |
|---|---|---|
| Start and Demo | Language first, then "Try it first" with invented SAMPLE papers | Built |
| Sign in | Mobile number by SMS, email code or Google, then a 6-digit PIN; fingerprint or face as an option | Built |
| Family | One account holds up to 6 people; every paper, share and log belongs to one person | Built |
| Add a paper | Camera or gallery, up to 15 MB, photo kept unchanged with its SHA-256 | Built |
| Reading | Two readers (Claude and Google Vision) read each paper in the background, with a cost cap per page | Built |
| Check against the paper | Each value next to its crop; decimals and dates need their own tap (PR #74); medicine strength must match; date, clinic, doctor and medicine lines link to their place on the photo | Built |
| My papers | Papers by date added; paper-type chips; no timeline by paper date, no search | Partly built |
| Allergies and medicines card | Medicines written on the papers, each as printed, with a tap to the original | Built (6 Dec) |
| Share | 15-minute QR share, watermark, log, Stop without a PIN | Built |
| Share into Aangan | A clinic scans the patient's QR and takes the confirmed papers into its register | Built (live 16 Dec) |
| Doctor's view | Value, unit, printed range, printed flag, "See the original" crop, DDA flag (PR #75) | Built |
| Download my record and Delete | Export of originals and summary; Delete removes every copy within 30 days | Built |
| Help | Short guides (PR #77); support person and number are placeholders | Partly built |
| "Ready to check" SMS notice | A text that says only that a paper is ready, no health details (PR #76) | Built, off |
| US$50 monthly reading limit | Decided 15 Dec; the live limit is still US$20 and the per-page cap US$0.10 | Built, off |

**Known gaps** (from the 16 and 18 Dec check-ups)

- Never tried on a real low-cost phone.
- No native Nepali review of the app's words yet (a checklist of about 1,250 lines is ready).
- No restore test of the backups.
- The Google sign-in secret still needs rotating, and old key files in Drive need removing.
- "No download" is enforced only in the browser; a screenshot is still possible.
- A clinic or doctor name counts as agreed if both readers find it anywhere on the page, not in the same place.

**Aangan**, the clinic's offline register (v1.2.4, AGPL), runs on a Windows PC with SQLite, has a locked copy for phones, and a public demo at clinic.abhilekh.org/demo. With R4 the bridge goes both ways: the patient's QR into Aangan, a paper sent back to the patient, and QR check-in at the desk.

## Features and releases

Each release ends with pull requests that Dr. Shrestha reviews and merges, all tests passing, and a check on a real low-cost Android phone. A release starts only after the one before has passed its gate. Spending, live settings and anything that reaches patients wait for his yes.

### R0 · Trust and trial-ready

Goal: a clinic the Ministry chooses can start a trial without any Never-break gap open.

| # | Feature | Status | Acceptance criteria |
|---|---|---|---|
| R0.1 | Same-place rule for clinic and doctor names | Planned | A name counts as agreed only when both readers find it in the same region of the photo. A test paper with the name in two places shows it unticked. |
| R0.2 | US$50 monthly reading limit | Built, off | Live limit reads US$50, per-page cap stays US$0.10. At the limit, new papers show "Waiting to be read" and nothing is lost. Needs his yes (spending). |
| R0.3 | "Ready to check" SMS notice | Built, off | One text per batch, saying only "A paper is ready to check". No names of tests or values. The patient can turn it off. Needs his yes (sends texts, costs per message). |
| R0.4 | Restore test | Planned | Last night's backup restored into a separate test app; every paper opens and every SHA-256 matches. Repeated monthly and written in the status log. |
| R0.5 | Real low-cost phone test | Planned | On a 1–2 GB Android phone at 360 px width on 3G: first screen usable within about 3 seconds (target), add-check-share works end to end, no text cut off in Nepali. |
| R0.6 | Native Nepali review | Partly built (checklist ready) | A native reviewer signs off all of about 1,250 lines; changes merged; no English left on patient screens. |
| R0.7 | Security clean-up | Planned | Google sign-in secret rotated and the old one revoked; a Drive search finds no old key files. |
| R0.8 | Honest "no download" wording | Planned | The share screen says plainly that the doctor's view is watermarked and cannot be downloaded, but a screenshot is still possible. |
| R0.9 | Support contact | Partly built | Help shows a real person and number, chosen by Dr. Shrestha. |
| R0.10 | First-user test (M6) | Planned | 3–5 elders on their own phones, SAMPLE papers, no help: add a paper, find it, show a doctor, stop the share. Findings written before R1 starts. |

### R1 · Find and follow

Goal: the record reads like a history, not a pile.

| # | Feature | Status | Acceptance criteria |
|---|---|---|---|
| R1.1 | Timeline by the paper's date (M3) | Planned | Papers ordered by the date typed from the paper, newest first. A paper whose date is not yet checked sits under "Date not checked". An old paper added today falls into its year. |
| R1.2 | Paper-type chips | Built (6 Dec) | सबै · Lab results · Medicines · X-ray and scans · Other filter the timeline in one tap. |
| R1.3 | Search by test or medicine | Planned | Typing or saying "HbA1c" or "चिनी" finds every confirmed item with that printed name or a listed spelling of it. Exact match only, no guessing. Results show the date and a tap to the original. |
| R1.4 | Values as items | Partly built | Every confirmed value is its own row: name, value, unit, printed range, printed flag, date, crop and whole page. |
| R1.5 | What changed | Planned | For a test seen more than once, the confirmed values sit side by side with their dates and printed ranges. No arrows, colours or words that say better or worse beyond the printed flag. Both originals one tap away. |
| R1.6 | Family home | Partly built (family built) | Home shows one big card per person with their name and last paper's date. One tap opens that person. Switching person on a shared phone asks for the PIN. |

### R2 · Show and speak

Goal: the patient can show and hear the record without reading English.

| # | Feature | Status | Acceptance criteria |
|---|---|---|---|
| R2.1 | Show the doctor, full screen | Partly built (share built) | One button opens a full-screen QR with a 15-minute countdown and a large Stop. The doctor's view has an English/नेपाली switch and the Allergies and medicines card on top. |
| R2.2 | Nepali read-aloud | Planned | A speaker button on a confirmed paper reads test name, value, unit and printed range as printed. No meaning added. Uses the phone's own voice only; nothing is sent anywhere to be read. |
| R2.3 | Icon, word and voice on every main button | Planned | Every main action has an icon, a word of at most two, and a spoken label on long press. |
| R2.4 | One-page printout with QR | Planned | An A4 page lists confirmed values by date as printed. Its QR works only during a 15-minute share the patient starts, then shows "This share has ended". |
| R2.5 | Emergency card | Planned | The patient picks what it shows from confirmed items only: name, blood group, allergies and medicines as printed, and an emergency contact. It opens no record. A lock-screen picture of it came in R3.6. |
| R2.6 | Who looked | Partly built (log built) | Every open shows when, for how long and from which share, in plain Nepali. A share stopped early shows who stopped it. |

### R3 · Anywhere

Goal: it works where the signal is weak and for people without a smartphone.

R3 was merged in PR #90 and deployed on 18 Dec 2026 (10:05 UTC).

| # | Feature | Status | What shipped |
|---|---|---|---|
| R3.1 | Offline capture and installable app (M5) | Built (live 18 Dec) | The app installs to the home screen and keeps only its own files offline, never a share page or patient data. A photo taken with no signal waits on the phone exactly as taken, shows "Will send when there is signal", and sends when signal returns or on Send now. The server refuses it if its SHA-256 does not match the one made on the phone. |
| R3.2 | Volunteer setup (in place of helper mode) | Built (live 18 Dec) | The team adds a volunteer on a team-only page and prints her one-page Nepali sheet with a QR and her number (for example V-001). The resident scans it and signs up on their own phone. The account keeps only "set up with V-001"; the volunteer gets no access to any record. The team page shows counts per volunteer and month (phone confirmed, own PIN set, first paper added), with no names, numbers or papers. |
| R3.3 | Reminders copied from the prescription | Removed | Abhilekh gives no reminders or follow-ups. It is up to each person whether to use the app. |
| R3.4 | Same names on earlier papers (M5) | Built (live 18 Dec) | On a paper ready to check, lines on checked papers with exactly the same printed name, newest first, each with its date and its original. No listed spellings, no guessing. |
| R3.5 | Family abroad, look only | Built (live 18 Dec) | With the PIN, the patient picks a name, the papers and 30, 90 or 365 days, and gets a one-time code that lasts 24 hours. The family member types it in their own account and can only look: the chosen papers as printed and the original photo, with their name and the time over every page, no download. Every open shows under Who looked. Remove needs no PIN; it also ends on the last day. Up to 5 per person. |
| R3.6 | Lock-screen picture of the emergency card | Built (live 18 Dec) | The emergency card can be saved as a picture, with only the lines the patient picked and no link or QR, to set as the lock-screen wallpaper. |
| R3.7 | Getting started on Home | Built (live 18 Dec) | For an account's first 30 days, Home shows the first steps (sign up, own PIN, first paper, the doctor screen, read aloud, family), each ticked from what was done, with Hide this. It is only shown on Home; nothing is sent. |
| R3.8 | Read aloud with the phone's voice | Built (live 18 Dec) | Speaker buttons read what the paper says with the phone's own voice, a Nepali voice if the phone has one. Nothing is sent anywhere to be read. Demo gets it with R4 (PR #92). |

### R4 · Connected

Goal: papers move between patient, clinic and lab without anyone retyping them, and the national system can read them.

R4 was merged on 18 Dec 2026 and is not live yet.

| # | Feature | Status | Acceptance criteria and what was built |
|---|---|---|---|
| R4.1 | Share into Aangan | Built (live 16 Dec) | Clinic scans the patient's QR; confirmed papers arrive in Aangan with their originals. |
| R4.2 | Return path from Aangan to Abhilekh | Built (merged 18 Dec, not live) | Aangan sends a paper it keeps (Aangan #111) and shows a QR; the patient scans it (Abhilekh #93). The paper travels locked, and its key is only in the QR, so the server cannot open it. It waits 24 hours at most. It shows under "Waiting for you" with the clinic, the kind of paper and its date, and joins the record only when the patient taps Add to my papers. Not mine throws it away. A PDF is kept exactly as sent and is not read by the readers. |
| R4.3 | QR check-in at the clinic | Built (merged 18 Dec, not live) | The desk shows a QR (Aangan #112). The patient scans it, sees which clinic is asking, ticks the papers to show (none ticked to start), types their name as the clinic will see it, and confirms with PIN, fingerprint or face (Abhilekh #94). That makes an ordinary 15-minute share named to the clinic; the desk then sees the name and opens it. Not now tells the desk no. Stop needs no PIN. |
| R4.4 | SMART Health Links with FHIR R4 and the International Patient Summary | Built (merged 18 Dec, not live) | The patient picks checked papers, how long the link lasts (15 minutes, 1, 7 or 30 days) and a passcode, and gets a QR and a link (Abhilekh #95). Readers that understand SMART Health Links get an IPS and a FHIR R4 bundle of only what she picked, as printed; a person with a phone sees it under a watermark with nothing to save. Every open and every wrong passcode is logged; Stop needs no PIN; the link stops after 10 wrong passcodes. No published NP Core FHIR R4 profiles were found, so the bundles use the HL7 IPS profiles on base FHIR R4. Not yet run through the official HL7 validator. |
| R4.5 | Labs send reports | Planned | As in the Entry and workspaces PRD v0.1: connect first by QR; who paid decides where a report goes; the lab sees only its own sent list. |
| R4.6 | One front door | Built (merged 18 Dec, not live) | The start screen offers My records and Clinic or doctor (Abhilekh #96). Clinic or doctor points to Aangan and opens no one's record. The Lab choice waits for R4.5. Share, check-in, return and SMART Health Link addresses skip it. Signed-in people see no extra step. |
| R4.7 | Country packs | Built (merged 18 Dec, not live) | A pack (format abhilekh.pack.v1) changes display only, never storage: languages, calendars and an optional national record link. Each pack names its publisher and version. The core ships the Nepal pack and a SAMPLE pack only. A pack with unknown fields is refused, and the app falls back to Nepal (Abhilekh #96). |

## How it feels: the key flows and screens

### Flow 1 · First open

1. Big language chips, each in its own script; नेपाली picked by default.
2. "Try it first" opens a SAMPLE record read-only, with a SAMPLE banner. Nothing is saved.
3. Adding, saving or sharing asks for a mobile number (one SMS), an email code or Google, then a 6-digit PIN. Fingerprint or face is offered after.
4. The first real screen is Family home with one card: "Me". A second button: "Add someone I look after".

### Flow 2 · Add a paper, check it, keep it

1. Family home → tap a person → the one big button: **Add a paper** (camera icon, word, voice).
2. Take the photo or pick from the gallery. The app shows "Original kept" with a small tick. Nothing is cropped or straightened.
3. The paper shows **Reading…** while the two readers work. The patient can leave; an SMS (when switched on) says "A paper is ready to check".
4. **Check against the paper:** one item at a time, the crop above, the value below. (Illustration only: the test and values are invented.)

```
┌──────────────────────────────┐
│  ←  Check  ·  3 of 9         │
│  [ crop of the photo: HbA1c ]│
│                              │
│  HbA1c        6.8 %          │
│  Printed range  4.0 – 5.6    │
│  Printed flag   H            │
│                              │
│  Decimal: tap to confirm 6.8 │
│  [  ✓  Same as the paper  ]  │
│  [  ✎  Fix ] [ ? Can't read ]│
└──────────────────────────────┘
```

5. Values the two readers agree on arrive pre-ticked, except dates and decimals, which always wait for their own tap. Disagreement shows "Unresolved. Original document available."
6. **Add to my record** appears only when every item is ticked, fixed or marked unresolved. There is no "confirm all".

### Flow 3 · Show the doctor

1. Home → person → **Show the doctor**. A full-screen QR, a 15-minute countdown and a red **Stop**.
2. The doctor scans with any phone camera. No account, no app.
3. The doctor sees the Allergies and medicines card on top, then the timeline. Every value has "See the original". Every page carries the watermark "shared by the patient · time".
4. At 15 minutes, or on Stop, the doctor's screen says "This share has ended". The patient's Who looked shows the open, in Nepali.

### Flow 4 · Find a value

1. Home → person → the timeline, newest first, grouped by year, with type chips on top.
2. Search by typing or speaking ("HbA1c", "चिनी"). Results list each confirmed value with its date.
3. Tap a result → **What changed** shows every confirmed value of that test side by side with its date and printed range, and the speaker button reads them aloud.

### Flow 5 · Family and volunteer

1. Sita adds "Aama" from Family home. Each person has their own papers, shares and log.
2. Switching person on a shared phone asks for the PIN.
3. A health volunteer brings her printed sheet. Aama scans its QR with her own phone and signs up there; the volunteer sees none of Aama's papers (R3.2).

### Flow 6 · Clinic and back (R4)

1. At the desk the patient scans the clinic's QR (check-in) or shows their own QR (share into Aangan, live since 16 Dec).
2. After the visit Aangan shows a QR for a paper the clinic keeps. The patient scans it; the paper lands under **Waiting for you**; the patient accepts it into the record.

### The look

- **Type:** body text at least 18 px; Devanagari in a clear open font such as Noto Sans Devanagari or Mukta; numbers in tabular figures so values line up.
- **Colour:** a calm light background, one strong colour for the main button, red only for Stop and Delete. Printed flags use the paper's own letter (H, L), not traffic-light colours.
- **Touch:** every target at least 48 px; one main button per screen, at the bottom where a thumb reaches.
- **Motion:** short and quiet, never decorative; off when the phone asks for reduced motion.
- **Words:** short Nepali first, English second; the same word for the same thing across Abhilekh, Aangan and the website.

## Data and standards

**What Abhilekh keeps**

| Thing | What it holds | Rules |
|---|---|---|
| Account | Sign-in method, PIN, up to 6 people | PIN never stored in plain text |
| Person | Name as the account holder typed it | Every paper, share and log belongs to one person |
| Paper | Original photo or PDF, its SHA-256, date added, date as typed from the paper, type | Never changed or overwritten |
| Reading | Each reader's text, the regions on the photo, agreement result, cost | Kept so every value can be traced |
| Item | Name, value, unit, printed range, printed flag, region, status (confirmed, fixed, unresolved), who confirmed, when | Only confirmed items are shown to a doctor or exported |
| Share | Start, end (15 minutes), who stopped it | Logged where the patient sees it |
| Access log | Every open and refused open | Kept for the patient to read |

**Where it lives today:** the server on Azure App Service, photos in a Google shared drive, texts through Akash SMS, email through Azure Communication Services. Abhilekh does not claim that data stays in Nepal. Delete removes a person's data from every copy within 30 days.

**Standards** (Built in R4, merged 18 Dec, not live yet)

- **FHIR R4:** Patient; DocumentReference for each original, carrying its SHA-256; Observation for each confirmed value; MedicationStatement as printed; AllergyIntolerance for allergies the patient told, marked as told by the patient; Provenance for each paper. No published NP Core FHIR R4 profiles were found, so the bundles use base FHIR R4 with the HL7 IPS profiles.
- **Codes:** a LOINC code is added only when both the printed name and the printed unit match a short exact list. Otherwise the item keeps its printed text and no code. Printed flags stay as printed text. Medicine names are matched exactly against the DDA register (13,534 names) and carry no code. Dates stay as printed; a BS date is never converted.
- **International Patient Summary (IPS):** a summary built only from confirmed items the patient picks, for travel and referrals.
- **SMART Health Links:** the way to share an IPS or FHIR bundle by QR, with a passcode and an expiry the patient sets.
- **DHIS2 and HMIS:** reporting to the national system is Aangan's job, from the clinic register, not Abhilekh's.

**Country packs** change languages, calendars and the national record link shown. They never change what is stored or the Never-break rules.

## How we will know it works

These are planned measures for the trial. Every number below is a target, not a result.

| Area | Measure | Target for the trial |
|---|---|---|
| Ease | Share of trial users who add and confirm their first paper without help | Most of them; the first-user test sets the baseline |
| Ease | Time to add and confirm a one-page lab slip | About 2 minutes |
| Use at the visit | Visits where the patient showed Abhilekh to the doctor | Counted from share logs |
| Doctor time | Time for a doctor to find a value in the shared view, against finding it in the paper pile | Shorter in the shared view (measured in M6) |
| Accuracy | Decimal or date values pre-ticked without their own tap | Zero, always |
| Accuracy | Confirmed values the patient later corrects | Tracked and reviewed every week |
| Accuracy | Items left Unresolved | Tracked; a rise means the readers need work |
| Trust | Shares stopped early, papers deleted, accounts deleted | Tracked, each read as a signal, not a failure |
| Cost | Reading cost per page and per month | At or under US$0.10 a page and the monthly limit |
| Reliability | Monthly restore test | Passes every month |
| Reach | Clinics the Ministry chooses that keep using it after the trial | Decided by the Ministry |

All measures come from counts and logs. No health values are used for measurement.

## Risks and what we do about them

| Risk | Why it matters | What we do |
|---|---|---|
| A wrong value enters the record | A doctor may act on it | Two readers, own tap for dates and decimals, patient confirms against the photo, original always one tap away |
| Elders find it hard | The people who need it most give up | Volunteer setup, icon-word-voice, read-aloud, first-user test before R1 |
| Reading costs run past the limit | Money spent without control | Per-page cap, monthly limit, "Waiting to be read" instead of failing |
| Data location questions from the government | A government clinic may ask where data is kept | Say plainly where data lives today, and never claim it stays in Nepal |
| Screenshots of a share | "No download" can be read as a promise it cannot keep | Watermark on every page and honest wording on the share screen |
| A shared phone | A family member sees papers not meant for them | PIN before switching person, Stop without PIN |
| Moving faster than the Ministry | We start something the government should start | The Ministry chooses clinics and starts the pilot; R0 must pass first |
| Two-person team | Work stops if one person is away | Tests, status log, this PRD and plain READMEs in the repository |
| Depending on outside services | Claude, Google Vision, Azure or Google Drive change or fail | Originals kept with SHA-256, full export, readers swappable |
| Fake clinic or lab names | A patient trusts a name nobody checked | Names shown as typed and the original letterhead always visible; Abhilekh does not verify identities |
| Advice creeping in | A chart or colour starts to read as a judgement | Every new screen reviewed against the Never-break rules before merge |

## Open decisions

These wait for Dr. Shrestha.

| # | Decision | Options | Needed before |
|---|---|---|---|
| 1 | Switch on the US$50 monthly reading limit and the "Ready to check" SMS | Yes now, or wait for the trial | R0 |
| 2 | Support person and number shown in Help | His pick | R0.9 |
| 3 | Native Nepali reviewer | His pick | R0.6 |
| 4 | What we offer the Ministry for the pilot, and real or SAMPLE papers in the first-user test | The Ministry starts the pilot; we propose, they decide | R0.10 |
| 5 | Change charts for HbA1c, weight and waist | Leave out, or show values side by side only with no target lines, so it never reads as advice | After R1 |
| 6 | Labs: free to join, and which promotion offers to use | ZenTrust decides | R4.5 |
| 7 | If clinics or labs are ever charged for a service, how the money is received | Ask a CPA before any charge | Before any pricing |

## Later work

| What | When | Notes |
|---|---|---|
| Aangan for Mac | After R4 and the pilot | Agreed 18 Dec 2026. The pilot clinics use Windows, so it is not needed for the Ministry trial. A Mac build needs a real Mac to test on, and an Apple developer account (US$99 a year) so it opens without warnings; that spending waits for Dr. Shrestha's yes. |

**Not in this PRD:** Aangan's own roadmap (form builder, printout layouts, DHIS2 reporting) and the Abhilekh website. They have their own PRDs in Kakani-3 › Abhilekh.

**Sources:** Abhilekh PRD v1.0 (18 Dec 2026); Abhilekh live app check-up (16 Dec 2026); Abhilekh and Aangan: where they stand (18 Dec 2026); Abhilekh and Aangan going global: UI and UX ideas (18 Dec 2026); app build plan v1 (25 Nov); Entry and workspaces PRD v0.1 (8 Dec); repository CLAUDE.md; Abhilekh pull requests #90 and #92 to #96; Aangan pull requests #111 and #112.
