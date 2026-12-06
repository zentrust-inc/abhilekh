# Abhilekh app build plan v1

Nov 25, 2026 · @Zenslim

This plan makes the app match **PRD v2.1** (the approved baseline) and **film script v4**, the 3-minute story of Aama, Sita and the doctor. It is based on the code in zentrust-inc/abhilekh at `main` b99b691 (24 Nov). Planning stage: fictional SAMPLE · नमूना papers only until the real-or-fictional decision is made.

## Where the app stands today

**Built and deployed (app.abhilekh.org)**

- Sign-in: Nepal mobile number (one SMS) or email code or Google, then a 6-digit PIN; fingerprint or face as an option.
- One record per patient, but it holds only SAMPLE papers.
- Shares: QR link, a log of every open and refused open, stopping needs no PIN.
- Doctor view: value, unit, printed range, printed flag, and "See the original" crop for each value.
- English / नेपाली switch.

**Built, but only outside the app**

- The two readers (`reader/`): Claude + Google Vision, the agreement rule, value regions on the original, DDA medicine check. They run as command-line scripts on test sets, not when a patient adds a paper.
- The confirm screen (`prototype/confirm/`): dates typed, a separate tap for every decimal value, no confirm-all. It runs in the browser's memory only.

**Different from PRD v2.1**

- Share lengths are 1 hour, 24 hours or 7 days. PRD v2.1: **15 minutes** by default, watermark on, download off.
- No "Unresolved. Original document available." wording yet; earlier text says "left empty".
- All records sit in one file, `store.json`, with no backup.

**Not built**

- Taking and keeping a photo of a paper.
- Reading a new paper inside the app, the "Ready to check" notice, confirming in the app.
- Folders (Lab results, Medicines), a timeline, search.
- Nepali read-aloud, the show-the-doctor screen, the printed one-page summary with QR, export.
- A family member helping (Sita doing it for Aama).
- Offline capture.

## What the film promises, scene by scene

| Film scene | Needed in the app | Milestone |
| --- | --- | --- |
| 6 · One photo, "Original kept" | Camera, photo stored unchanged, original always viewable | M1 |
| 7 · Reading; a blurry value is Unresolved | Two readers on the server, regions, "Unresolved" | M2 |
| 8 · "Ready to check", no health details | Notice when reading is done | M2 |
| 9 · Sita checks each value at home | Confirm screen inside the app; nothing enters the record unchecked | M3 |
| 10 · Lab results and Medicines, search | Folders, timeline, search | M3 |
| 11 · Old papers from the bag, one by one | Many papers, any date; timeline fills backwards | M1–M3 |
| 5, 9, 11 · Sita does it for Aama (Planned) | A family member manages Aama's record | M1 |
| 12 · Aama hears her report (Planned) | Nepali read-aloud of confirmed values | M4 |
| 14 · Slip → history (Planned) | Photo of a new slip shows past results and medicines for the same tests | M5 |
| 15 · Aama shows the QR; doctor sees the original | Show-the-doctor screen, crops (exists) | M4 |
| 16 · Share ends after 15 minutes; who looked | 15-minute default, log in Nepali (log exists) | M0 |

## Milestones

Each milestone ends with a pull request for Dr. Shrestha to review and merge, tests passing, and a check on a real Android phone. Sizes: S = a day or two, M = about a week, L = more than a week.

### M0 · Bring today's app in line with PRD v2.1 (S)

- Shares: 15 minutes by default; remove the 1 hour / 24 hours / 7 days options (keep a 1-minute option in test mode only).
- Doctor view: watermark ("SAMPLE · shared by the patient · time") across every page and crop; no download, no right-click save, no print styles.
- Replace any "left empty" wording with "Unresolved. Original document available." (English and Nepali).
- Daily backup of `store.json` to a second place, and a restore test.
- Clean-up: old `site/` folder, out-of-date READMEs, `CLAUDE.md` rule wording.

### M1 · Take and keep the original (M)

- "Add a paper": phone camera or gallery; the photo is kept exactly as taken (no straightening or cropping).
- Each photo stored with its SHA-256; originals never overwritten.
- Move photos out of `store.json` into the Google shared drive (decided 25 Nov 2026; daily backups already go there), private, served only to the owner or a live share.
- Family helper, simplest form: one account can hold more than one person ("Aama", "Me"). Every paper, share and log belongs to one person. Shared-phone protection: PIN before switching person.

### M2 · Read the paper in the app (M)

- When a photo is added, the server runs the two readers in the background (the existing `reader/` code), with a cost cap per page.
- Regions from `regions.mjs`, crops cut from the original.
- Reading rules from PRD v2.1: two readers must agree before a value is pre-ticked; dates always typed; every decimal value gets its own tap; disagreement → "Unresolved. Original document available."; medicine names only matched exactly against the DDA list.
- Status on the paper: Reading → Ready to check. A notice that says only "A paper is ready to check", no health details.

### M3 · Confirm and organise (M)

- Port the confirm prototype into the app. "Add to my record" only when every item is checked.
- Record organised into Lab results and Medicines, newest first, each value linked to its crop and whole page.
- Timeline by the date typed from the paper, so old papers fall into place.
- Search by test or medicine name, as printed.

### M4 · Voice and the doctor (M)

- Nepali read-aloud: a speaker button on a confirmed paper reads test name, value, unit and printed range as printed. No meaning added.
- Show-the-doctor screen: big QR, 15-minute timer, "Stop" button.
- "Who looked, and when" in plain Nepali.
- One-page printed summary with QR, for people without a phone at the clinic.
- Export: original photos + SHA-256 list + readable PDF summary.

### M5 · Offline and slip → history (M–L)

- Offline capture: the app installs to the home screen; photos taken without signal are queued and sent later.
- Slip → history (Planned in the film): read a new prescription or test slip, then show past results and medicines with the same name as printed (exact match only, no guessing), each with its original.

### M6 · First-user test (S, plus field time)

- 3–5 elders from Aama's group, on their own phones, without help, SAMPLE papers only.
- Tasks: add a paper, hear it, show it to a doctor, stop the share.
- Also time a doctor reading the shared view against finding the same paper in a bag.

## Added 6 Dec 2026: four ideas from svastheya.in

Dr. Shrestha approved these after reviewing Svastheya, an Indian family health-record app. Each goes into the milestone named, and none adds advice or interpretation.

| Idea | What Abhilekh does | Milestone |
| --- | --- | --- |
| Look before you join | "Try it first" on the opening screen opens Parbati's SAMPLE record, read-only, with a SAMPLE banner. Taking a photo, saving or sharing asks for the phone number and PIN. | M1 |
| Language first | The very first screen is a choice of big chips, each in its own script, नेपाली picked by default. Others (नेपाल भाषा, मैथिली) show as Planned until ready. | M1 |
| Show-the-doctor card | Allergies and current medicines pinned at the top, each exactly as printed, with the date and a tap to the original paper. Empty means "none found on your papers", never "no allergies". | M4 (with show-the-doctor) |
| Paper-type chips | Above the timeline: सबै · Lab results · Medicines · X-ray and scans · Other. One tap, no typing. | M3 (with the timeline) |

Not borrowed: email-and-password sign-in, doctors writing into the record, health tips, dark design.

Built 6 Dec 2026 (one pull request, all four). Two wordings changed while building: the card is "Allergies and medicines", with "Medicines written on your papers" instead of "current medicines" (deciding which are current would be interpretation), and it says Abhilekh does not read allergies from papers yet instead of "none found on your papers" (it does not look). X-ray and scan papers land in Other until the readers can tell an imaging report apart.

## Decisions needed before or during the build

1. **Read-aloud voice** (M4). Option A: record the approved narrator voice once for digits, units and common test names, and play the clips; nothing leaves our server. Option B: call ElevenLabs live for each paper; more natural, but every value read aloud is sent to ElevenLabs and costs per character. Recommendation: A, with B only for words not yet recorded.
2. **Reader cost per page** (M2). Claude + Google Vision for every paper costs money; set a cap per page and per month.
3. **Family helper** (M1). One account holding several people (simple, recommended for now) or separate linked accounts (more work, better if Aama later gets her own phone).
4. **"Ready to check" notice** (M2). Web push (free, needs the app installed) or SMS through Akash (costs per message).
5. **Real or fictional papers** for the M6 test. Until decided: SAMPLE only.

## Not in this plan

- FHIR export, legal-review gates (removed in PRD v2.1).
- Any interpretation, advice or alert about a result.
- Claiming that data stays in Nepal (hosting is Azure).
- Labs sending reports straight to a patient's Abhilekh by phone number (she accepts each one; it stays hers). Backlog, from the 6 Dec 2026 Svastheya review.
