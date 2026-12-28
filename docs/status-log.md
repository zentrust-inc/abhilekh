# Abhilekh status log (repo copy)

Newest first. The full log, with entries before 6 Dec 2026, is the Drive doc "अभिलेख (Abhilekh) — status log" in Kakani-3 › Abhilekh.

## 28 Dec 2026 (07:05 UTC, 12:50 Nepal time) — release check: two blockers found and fixed; live reader works

- Walked a new patient's whole path in Chrome at phone size, Nepali and English, on a test copy: SMS code, PIN, photo, check, Ask, share, doctor's view, Stop, download, and sign-in after a restored database. All steps pass (SAMPLE only).
- **Blocker 1: "Stop sharing now", "Delete this paper" and "Delete my account" had red words on red.** Fixed in #107; style.css and sw.js deployed (old copies in /home/data/deploy-backups/20261228-before-pr107/). Checked live.
- **Blocker 2: the live Claude API key was not valid (HTTP 401), so no paper could be read.** Found by adding one SAMPLE page (test set v3, L22) to Dr. Shrestha's account. He made a new key and saved it in Azure; the app restarted at 07:03 UTC. The same page then read: all 5 values, units, ranges and the date match the answer key; 15 fields agreed, 3 to confirm, 5 for the patient to check.
- Nothing had warned us the reader was down. Proposed: a small daily check that alerts Dr. Shrestha.
- Backup: today's snapshot is identical to the live store (4 accounts, no real papers). A restore of the live app into a separate app is still not done.
- #106 (a line and a link about Aangan in the app) is merged but its app files are not deployed.
- Not checked: a real low-cost phone; a real SMS today; real spoken Nepali.

## 28 Dec 2026 (06:19 UTC, 12:04 Nepal time) — #99 and #102 to #104 deployed to the live app

- Dr. Shrestha merged #102, #103 and #104 and said "Yes, deploy". Deployed main at cfd5349 to the Azure app abhilekh-share-sample. The full server suite passed on main first: 224 of 224.
- The 10 live files to be replaced matched the R4 deploy (84ca5c7) exactly. They were copied to /home/data/deploy-backups/20261228-before-pr99-104/ and each copy was read back and matched.
- Uploaded 14 files from GitHub at cfd5349: server.mjs, handover.mjs and the new export.mjs; in public/, help.js, i18n.js, patient.html, patient.js, r2.js, r4.js, style.css, sw.js and the new ask.js, r5.js, zip.js. Each was read back and its SHA-256 matched.
- No app setting changed. Restarted from the portal; the new version took over about 75 seconds later. The start-up log is clean.
- Checked live, in the Demo: the menu opens in full; Ask answers "मेरो औषधि के के हो" from the SAMPLE prescription. Signed out, /api/me and the record download answer 401.
- Not checked live: a signed-in account, the ZIP download, a real microphone, a real phone.
- Rollback: copy the 10 files back, delete the 4 new ones, restart.

## 28 Dec 2026 — Empty menu found and fixed; whole-record download; Ask your papers (three pull requests, not deployed)

- Dr. Shrestha asked to do what can be done to make Abhilekh better. The direction: screens will be replaced, the record must last. Nothing deployed; no live setting changed; SAMPLE data only.
- **Live bug found: the patient's menu opens empty** (My details, PIN, Download, Help, Delete, Sign out unreachable). The style that hides the volunteer's printed sheet (R3.2) also hid the menu; both use the class `sheet`. The live style.css has the same rule (read 28 Dec). Fixed in #102, with a test. Deploy this first.
- **Download my record, v2** (#103, contains #102): the data file now holds what the readers first found (labelled not checked), what she changed, where each value stands on the photo, and the full copy. New button: everything in one ZIP with every original photo, each checked against its SHA-256. Format: docs/record-file-v2.md.
- **Ask your papers** (this pull request, contains #102 and #103): one microphone on Home and under My papers. The question is searched for a listed or printed name on the phone, with no AI; the answer is always lines of her checked papers, as printed. A question about someone else is not answered until she says so. The phone's speech service hears the voice; the page says so before first use.
- R0.8 done: the share check screen and the full-screen QR now say a screenshot cannot be stopped. A Nepali result line that was partly in English is fixed.
- Tests: 223 server tests pass, 1 skipped. Click-throughs pass in both languages. Chrome at 360 px, both languages, with a stand-in for the speech service.
- Not checked: real spoken Nepali on a phone; printing the volunteer sheet; the live app signed in.
- For Dr. Shrestha: review the list of spoken test names (HEARD in server/public/ask.js). Decide whether Abhilekh should load a record file back in, and whether those papers count as checked.

## 18 Dec 2026 (11:49 UTC, 17:34 Nepal time) — R4 deployed to the live app

- Dr. Shrestha said "Deploy R4 to live". Deployed main at 84ca5c7 (R4: #92 to #97) to the Azure app abhilekh-share-sample. Full server suite passed on main first: 200 of 200 (Node 22, real jpeg-js).
- Before: the 8 live files to be replaced matched the R3 deploy (5f9e9bc) exactly, and none of the new files were there yet. The 8 were copied to /home/data/deploy-backups/20261218-1150-before-r4/ and each copy was read back and matched.
- Uploaded 18 files from GitHub at 84ca5c7: server.mjs, originals.mjs and the new checkin.mjs, fhir.mjs, handover.mjs, pack.mjs, shl.mjs, packs/np.json, packs/sample.json; in public/, help.js, i18n.js, patient.html, patient.js, style.css, sw.js and the new r4.js, shl.html, shl.js. Each was read back from the server and its SHA-256 matched the repository. No new package.
- No app setting changed (ABHILEKH_PACK is not set, so the Nepal pack is used). App restarted from the portal at 11:47 UTC.
- Start-up log at 11:49 UTC is clean and the same as at the R3 deploy: SMS akash, Google sign-in on, passkeys on, reading on (US$0.10 a page, US$20 a month), ready notice off, photos on, backup uploaded, register 13,534 names.
- Checked live, signed out, no patient data: /healthz 200; /api/me 401; the served r4.js, shl.js, patient.js, i18n.js, help.js, style.css, sw.js and the /shl page match 84ca5c7 by SHA-256; the start page shows My records, Clinic or doctor and Demo with "Country pack Nepal"; /api/pack answers; the Demo record carries the voice setting and Read aloud shows on its medicine lines; POST /api/checkin without the check-in header is refused (400); an unknown check-in or handover asks for sign-in (401); an unknown share link is 404.
- Not checked live: a real check-in or paper sent from an Aangan PC, a SMART Health Link opened in a reader app, Waiting for you on a signed-in account, and a real phone.
- Rollback if needed: copy the 8 files back from the backup folder, delete the 10 new files and the packs folder, restart.

## 18 Dec 2026 (17:10 Nepal time) — R4 connected built and merged (not deployed); PRD v1.1 saved

- Dr. Shrestha's R4 brief: build all of R4 from the PRD as pull requests, no deploy until he says yes. Built in parts; he reviewed and merged each one: Abhilekh #92 (read aloud in Demo), #93 (R4.2 papers back from the clinic wait under Waiting for you), #94 (R4.3 QR check-in, Abhilekh side), #95 (R4.4 SMART Health Links with FHIR R4 and the International Patient Summary), #96 (R4.6 one front door, R4.7 country packs); Aangan #111 (send a paper to the patient's Abhilekh), #112 (check in at the desk) and #113 (test fix). Nothing deployed to app.abhilekh.org; no live setting changed. Aangan #111 and #112 change the Aangan phone site; merging them ran its Cloudflare build (aangan-clinic, passed), so clinic.abhilekh.org probably shows them now (not checked from here). Aangan's desk check-in and send-back work only once Abhilekh #93 and #94 are deployed.
- Aangan #112's Windows test failed after it was merged: a test check-in time had already passed, and the help page count was out of date (18, now 20). Fixed in Aangan #113 (tests only); all its checks passed, merged 11:19 UTC.
- Tests: Abhilekh 200 of 200 pass. Aangan 377 pass and 85 skipped here (no browser); its browser tests pass on Windows CI.
- PRD v1.1 saved as a new version in Kakani-3 › Abhilekh (v1.0 left as it was), and copied to docs/prd-v1.1.md: R3 rows say what shipped, R3.3 reminders removed, R4 rows built (merged, not live), decisions 2, 3, 4, 5 and 9 removed and the rest renumbered, Aangan for Mac listed as later work (after R4 and the pilot).
- Not checked: the new screens in a browser on a phone; SMART Health Link bundles through the official HL7 FHIR validator; a real Aangan PC against Abhilekh.
- Next: deploy R4 when Dr. Shrestha says yes, Abhilekh first.

## 18 Dec 2026 (night, 10:05 UTC) — R2 and R3 deployed to the live app

- Dr. Shrestha merged #90 and said "Merged, deploy now". Deployed main at 5f9e9bc (R2 and R3) to the Azure app abhilekh-share-sample.
- Before: the live files matched the R1 release exactly. The 8 files to be replaced were copied to /home/data/deploy-backups/20261218-1015-before-r2-r3/ and each copy was read back and matched.
- Uploaded 15 files from GitHub at 5f9e9bc: server.mjs and, in public/, admin.html, admin.js, doctor.html, doctor.js, find.js, i18n.js, manifest.webmanifest, patient.html, patient.js, r2.js, r3.js, speak.js, style.css, sw.js. Each was read back from the server and its SHA-256 matched the repository.
- One app setting added: ADMIN_ACCOUNTS (the two team accounts Dr. Shrestha named; the values are kept out of this public repository). No other setting changed; 15 settings now. Saving it restarted the app.
- Start-up log at 10:05 UTC is clean and the same as at the R1 deploy: SMS akash, Google sign-in on, passkeys on, reading on (US$0.10 a page, US$20 a month), ready notice off, photos on, backup uploaded, register 13,534 names.
- Checked live: /admin opens and asks a signed-out visitor to sign in first (/api/admin answers 401); /?v=V-001 loads the start page, keeps the number on the phone and cleans the address; the service worker and manifest are served; the demo shows Allergies and medicines first; a share page (/s/…) opens with the English/Nepali switch and says an unknown link is not valid.
- Not checked live: the team page and printed sheet when signed in as a team account, read aloud on a signed-in account, and a doctor opening a real share. Read aloud does not show in Demo mode, because the demo record does not carry the voice setting.

## 18 Dec 2026 (night) — R3 changed to Dr. Shrestha's direction (same pull request #90, not merged or deployed)

- His rules for building the apps, in his words: "no more lawyer or any mandatory legal advice is needed to build our apps"; "Our apps do not give reminders or follow-ups". The R3 pull request was changed to match. Not deployed; no live setting changed.
- Reminders taken out everywhere: no route, no fields in the record, no buttons, no guide section. The decision on a reminder channel is gone.
- Helper codes taken out: he pointed out that photos a volunteer takes stay on the volunteer's phone, so removing her does not remove them. In their place, volunteer setup (R3.2): the team adds a volunteer on a new team-only page (/admin, open only to the accounts in the ADMIN_ACCOUNTS setting, which is not set yet) and prints her one-page Nepali sheet with a QR and her number (V-001). The resident scans it with their own phone and signs up there; the number is kept on that phone and sent once after sign-up, only on the account's first day. The account keeps only "set up with V-001"; the volunteer gets no access to any record. The team page shows, per volunteer and per Kathmandu month, the accounts that count: phone confirmed by SMS, own PIN set, first paper added. No resident's name, number or paper is on it. A sample sheet is in docs/guides/volunteer-sheet.ne.md.
- Getting started: for an account's first 30 days, Home shows the first steps (sign up, own PIN, first paper, the doctor screen, read aloud, family), each ticked from what was done, with **Hide this**. No reminders: it is only shown on Home.
- Read aloud uses the phone's own voice (speechSynthesis), Nepali voice if the phone has one; nothing is sent anywhere to be read. The buttons now show on the app.
- R3.5 Family abroad built: with the PIN, the patient picks a name, the papers and 30, 90 or 365 days, and gets a one-time code (24 hours). The family member types it under **Records I can look at** in their own account and can only look: the chosen papers as printed and the original photo, with their name and the time over every page, no download. Every open is logged under **Who looked**. **Remove** with no PIN; it also ends on the last day. Up to 5 per person.
- Lock-screen picture: the emergency card can be saved as a picture (only the lines the patient picked, no link or QR) to set as the lock-screen wallpaper.
- Tests: 184 of 184 with the real jpeg-js (new: no reminders, family abroad, its limits, lock-screen picture, volunteer setup and counts, the team page). The new screens were driven in a test browser (jsdom) against a test server: team page and printed sheet, a resident arriving from the QR, Getting started in both languages, family abroad from code to the look-only view, the lock-screen picture.
- Guides updated in English and Nepali (patient guide sections 22, 23, 26, 27; family helper guide section 7; support guide).

## 18 Dec 2026 (evening) — R3 anywhere built (pull request, not merged or deployed)

- R2 (#89) was merged by Dr. Shrestha and is not deployed. He then said "Build R3". Built R3.1 to R3.4 of the PRD on branch r3-anywhere. Not deployed; no live setting changed.
- R3.1 Offline and installable: a web app manifest and a service worker that keeps only the app's own files (never /api/ or a share page). A photo taken with no signal waits on the phone (IndexedDB) exactly as taken, with **Will send when there is signal**, and sends when the signal returns or on **Send now**. The phone sends the photo's SHA-256; the server refuses it (nothing added, sent again) if what arrived is different. A queued photo goes to the person it was taken for, and only to a person on the same account. If the app opens with no signal, the no-signal screen still offers a photo for the person last open.
- R3.2 Helper mode: the patient gives a one-time 8-letter code (24 hours, up to 5 helpers per person). The volunteer joins under **I am a helper** on her own phone and adds photos (up to 30 a day per person). Each paper shows **Added by <name>, helper**. She sees only waiting or checked, never what the paper says. The patient must type her own PIN (or use a passkey) to confirm a helper's paper. **Remove** takes a helper off at once, with no PIN. Not built: the patient checking on the volunteer's phone without signing in.
- R3.3 Reminders: from a medicine line of a checked paper, word for word (as written · dose · how long). The patient picks 1 to 6 times; nothing is suggested. **Stop this reminder** is one tap, no PIN. Shown on Home. Nothing is sent: the channel and cost wait on decision 9. The server can list what would be due at a given minute (Nepal time), with sent = 0.
- R3.4 Same names on earlier papers: on a paper ready to check, the lines on checked papers with exactly the same printed name (norm() only, no listed spellings), newest first, each with its date and its original.
- R3.5 Family abroad read-only: not built; waits on decision 4 (lawyer).
- Tests: 182 of 182 with the real jpeg-js (8 new in test/r3.test.mjs). The new tests caught a server bug before commit (a variable used before it was declared, which broke the routes after it); fixed. The screens were driven in a test browser (jsdom, with a stand-in for IndexedDB) against a test server: offline queue and send, helper code and join, helper photo, the helper chip and PIN card, a reminder, and same names. Not tried on a real phone.
- New Nepali lines (about 75) are drafts for the native reviewer. Patient guide sections 24 to 28 and family helper guide section 7 added (English and Nepali).

## 18 Dec 2026 (afternoon) — R2 show and speak built (pull request, not merged or deployed)

- Dr. Shrestha said "build R2". Built every R2 line of the PRD on branch r2-show-and-speak. Not deployed; no live setting changed.
- R2.1 Show the doctor: right after a share is made, and from **Show a doctor** on Home, the share opens full screen: big QR, minutes and seconds left, a one-tap red **Stop sharing now** (no PIN), **Close (keeps sharing)**; the screen stays on. When it ends: **This share has ended.** The doctor's page now has an English/नेपाली switch (opens in English, keeps its own choice), puts **Allergies and medicines** first, says **This share has ended.** with the reason, and changes within about 30 seconds when the patient stops it.
- R2.6 Who looked: each open is kept with when it was last seen open (the doctor's page says so every 30 seconds; nothing about the doctor or phone is sent). A **Who looked** card shows when, where (doctor's phone or a clinic's Aangan), about how long, and "You stopped it N minutes early".
- R2.4 Print one page: for an active share, one page with every shared line newest paper first (date on the paper, test or medicine, as printed, printed range, printed flag), told allergies and details only if included, and the QR with the time it works until.
- R2.5 Emergency card: the patient picks name, a blood group line from a checked paper (the server refuses any line that is not a blood group), told allergies (labelled as not from a paper), medicines from checked papers, and a contact. Shown full screen and printable. No link, no QR. Only references are stored, so the card always shows the line exactly as the paper has it. Lock-screen use waits on decision 4 (lawyer).
- R2.2 Read aloud: public/speak.js turns a line into words exactly as printed (a flag "H" is said "H"). The voice waits on decision 5, so the buttons stay hidden on the live app; a test copy shows "Would say: …" instead.
- R2.3: icons on the bottom buttons; pressing and holding a big button reads it once a voice is set. Labels kept as they are (already short).
- Tests: 174 of 174 with the real jpeg-js (10 new in test/r2.test.mjs). The screens were also driven in a test browser (jsdom) against a test server: full screen, Stop, Who looked, print, emergency card, read-aloud words, doctor page in both languages. Not tried on a real phone.
- New Nepali lines (about 80) are drafts for the native reviewer. Patient and doctor guides (English and Nepali) updated.

## 18 Dec 2026 (13:52 Nepal time) — R1 deployed to the live app (#86, #87)

- Deployed by Claude via Kudu on Dr. Shrestha's yes ("ok deploy R1"), main 9eff26d (R1 only, nothing from R2). Full server suite passed on main first: 164 of 164 (Node 22, real jpeg-js 0.4.4).
- The 5 live files that change matched the 16 Dec 14:05 deploy (b695f0c) exactly and were backed up to /home/data/deploy-backups/20261218-0818-before-pr86-87/ (each read back and checked). Then 6 files (server.mjs, public/i18n.js, public/patient.html, public/patient.js, public/style.css and the new public/find.js) were fetched from GitHub at 9eff26d, each checked by SHA-256 before and after upload. No app setting changed. App restarted from the portal at 08:20 UTC.
- Start-up log clean: SMS akash, Google sign-in on, passkeys on, reading on (US$0.10 a page, US$20 a month), ready notice off, photos on, backup uploaded, register 13,534 names.
- Checked on the live app with Try it first (SAMPLE papers): find.js and the new patient.js are served; timeline by the paper's date (2026 AD, newest first); search finds Amlodipine on the prescription; Lab results › "Each value on its own" lists each value as printed; no script errors.
- Not checked: the family card (it is hidden in Try it first and needs a signed-in account; covered by the tests); real phones; native Nepali review.

## 18 Dec 2026 (later) — R1 finished: the parts of R1 that #86 left partly done (pull request, not merged or deployed)

- #86 was merged by Dr. Shrestha; the full suite then ran with the real jpeg-js 0.4.4: 163 of 163 (the entry below says a stand-in was used; that was before the merge). He then said "finish all R1 first", so nothing is deployed.
- Checked every R1 line of the PRD against #86. Built on branch r1-finish:
  - R1.4 values as items: with Lab results or Medicines chosen, **Each value on its own** lists every checked line by itself, newest paper first, under its year, with name, value, unit, printed range, printed flag, date, this line on the photo and the whole page. Lines inside a paper also open the whole page.
  - R1.5 What changed: **See this test on every paper** under any test that is on two or more papers (side by side, as printed). In the side-by-side table each row now opens both originals: **Line** (the crop) and **Page**.
  - R1.6 Family home: the card shows even for one person (under "Your papers"), with **Add someone I look after**; each card shows the date printed on the newest paper, exactly as typed (read with the same public/find.js the page uses, SAMPLE pages left out), otherwise when the last paper was added.
- New Nepali lines are drafts for the native reviewer. Patient guides (English and Nepali) updated.
- Checked: server tests 164 of 164 with the real jpeg-js (1 new test, 2 new checks in the R1 server test). Not checked: a real browser or phone.
- Only Dr. Shrestha or real-world tests can finish: speaking a search (R1.3, the voice decision; the phone keyboard's microphone works now), the phone test (R0.5), the Nepali review (R0.6), the listed spellings in public/find.js, and the first-user test (R0.10).

## 18 Dec 2026 — R1, find and follow (pull request, not merged or deployed)

- Dr. Shrestha said "start R1" after the PRD (Claude Doc "Abhilekh PRD v1.0", 18 Dec). Built on branch r1-find-and-follow for him to review and merge. Nothing deployed; no app setting changed.
- My papers: papers listed by the date typed from the paper, newest first, under their year (BS or AD as printed); papers not checked yet first under "Date not checked"; then dates written another way; then "No date on the paper". BS dates are put in order with the checked BS table (bs-months.json). No date is shown converted.
- Find a test or medicine: whole words of the printed name, or a spelling on a short listed table in public/find.js (for example HbA1c = Glycated Haemoglobin; चिनी finds every sugar test). Part of a word finds nothing; no spelling correction. The listed table is for Dr. Shrestha to review.
- Tests on more than one paper: values side by side with the date, printed range and printed flag, exactly as printed. Only names that mean the very same test sit together (fasting and random sugar never do). No arrows, colours or words saying better or worse.
- Values as items: every checked line opens its own place on the photo (new patient-only route /api/docs/:id/crop/r|m/:i, person in view only); search results also open the whole page.
- Family home: one card per person on Home with name, paper count and when the last paper was added; opening another person still asks for the PIN.
- New Nepali lines are drafts for the native reviewer. Patient guides (English and Nepali) updated.
- Checked: server tests 163 of 163 (157 before, 6 new), run with a local stand-in for jpeg-js because installing packages needs Dr. Shrestha's yes. Not checked: real jpeg-js, a real browser or phone.

## 16 Dec 2026 (14:05) — New start page deployed to the live app (#84)

- Deployed by Claude via Kudu on Dr. Shrestha's yes, after he merged #84 (main b695f0c). Full server test suite passed on main first: 157 of 157 (Node 22). The entry below describes the change.
- The 5 live files matched the 12:41 deploy (056c56a) exactly and were backed up to /home/data/deploy-backups/20261216-1400-before-pr84/. Then 6 files (server.mjs, public/patient.html, public/patient.js, public/style.css, public/i18n.js and the new public/icon.png) were fetched from GitHub at b695f0c, each checked by SHA-256 before and after upload. No app setting changed. App restarted from the portal at 13:58.
- Checked live, signed out, no patient data: /healthz ok; start-up log on Node 22.24 with no error or warning lines (reading on, ready notice SMS off and email off, SMS akash, Google sign-in on, passkeys, photos, backup, register 13,534 names, port 8080); /icon.png served as image/png (proves the new server.mjs); served patient.js, i18n.js and style.css match b695f0c by SHA-256; in a browser the start page shows the logo, both cards and the toggle, the toggle switches Nepali and English, Sign in opens the sign-in screen and Back returns, Demo opens the SAMPLE record; /api/me 401; ?try=1 and /api/sample 200. Not yet tried on a real phone. No rollback. Counts only.
- Rollback if needed: copy the 5 files back from the backup folder, delete public/icon.png, restart.
- Still open: try the start page on a low-cost Android phone and a clinic PC; Google sign-in secret rotation; backup restore test; native Nepali review of the new card text; support contact; reading budget (USD 50) and the ready notice.

## 16 Dec 2026 — Start page in Aangan's style, with a नेपाली / English toggle (#84)

- Dr. Shrestha asked for app.abhilekh.org to open like Aangan's start page, with a toggle between Nepali and English. New first screen for anyone signed out: the Abhilekh logo (the purple mark he sent, also the browser icon), "Abhilekh अभिलेख", and two cards in Aangan's style: **Sign in** (opens the same sign-in steps as before, with a Back link) and **Demo** (the SAMPLE record, as Try it first). Signing out now returns here.
- The toggle (नेपाली · English, top right) replaces the separate language screen of 6 Dec; नेपाली is still the default. The planned नेपाल भाषा and मैथिली chips are no longer shown.
- No change to sign-in logic, Google sign-in, passkeys, shares or the doctor's view. Guides (patient and support, English and Nepali) updated. New Nepali lines are drafts for the native reviewer.
- Checked: all 157 server tests pass, plus new tests for the start page and the logo. Not checked: the page was not opened in a real browser or phone here; a static preview was made for Dr. Shrestha to look at.

## 16 Dec 2026 (12:43) — Three trial-gap fixes deployed to the live app (#79, #80, #82)

- Deployed by Claude via Kudu on Dr. Shrestha's yes, after he merged #79, #80 and #82 (main 056c56a). #81 (two-reader name check) closed unmerged at his word. Full test suite passed on main first: server 154 of 154, reader 37 of 37 (Node 22).
- #79: sign-in codes no longer run out after 10 an hour when a whole clinic shares one Wi-Fi. #80: date, clinic, doctor and medicine lines now link to their region of the photo. #82: a paper can be read again after a failed reading, and a paper with no date can be added and shows "No date on the paper".
- The 7 live files matched this morning's deploy (d1185a6) exactly and were backed up to /home/data/deploy-backups/20261216-1245-before-pr79-82/. Then 7 changed files (server.mjs, reading.mjs, auth.mjs, public/doctor.js, public/i18n.js, public/patient.js, reader/regions.mjs) were fetched from GitHub at 056c56a, each checked by SHA-256 before and after upload. No new files; no app setting changed. App restarted from the portal at 12:41.
- Checked live, signed out, no patient data: /healthz ok; start-up log clean on Node 22.24 (SMS akash, Google sign-in on, passkeys on, reading on at US$0.10 a page and US$20 a month, ready notice SMS off and email off, photos on, backup uploaded, register 13,534 names, server on 8080, only certificate warnings); /api/me 401; served doctor.js, patient.js and i18n.js match 056c56a by SHA-256 (new "See the original", "Read it again" and "No date on the paper" text present); ?try=1 and /api/sample 200; store-live.json in the shared drive updated at 12:43. No rollback. Counts only.
- Rollback if needed: copy the 7 files back from the backup folder and restart.
- Still open: Google sign-in secret rotation; backup restore test; a real Windows PC and a low-cost Android phone; native Nepali review; support contact; reading budget (USD 50) and the ready notice; key files in the 11 Dec dev folder copy in Drive.

## 16 Dec 2026 (11:25) — Main deployed to the live app (#72, #74, #75, #76); runtime on Node 22

- Deployed by Claude via Kudu on Dr. Shrestha's yes. Full test suite passed first (150 of 150 on Node 22). Azure was already on Node 22 LTS (startup `node server.mjs`), so no setting changed; the container runs Node 22.24.0. This closes the Node end-of-life notice from 26 Nov (Node 22 is supported until 30 Apr 2027).
- The 7 live files matched the 8 Dec deploy (53a91f6) exactly and were backed up to /home/data/deploy-backups/20261216-1122-before-pr72-76/. Then 7 changed files (server.mjs, reading.mjs, README.md, public/doctor.js, public/i18n.js, public/patient.html, public/patient.js) and 3 new ones (notice.mjs, exchange.mjs, schema/zentrust.exchange.v1.schema.json) were fetched from GitHub at d1185a6, each checked by SHA-256 before and after upload. App restarted from the portal at 11:24.
- No app setting added: reading limits stay at the defaults (US$0.10 a page, US$20 a month); ready-to-check notice off (SMS off, email off).
- Checked live, signed out, no patient data: /healthz ok; start-up log clean (SMS akash, Google sign-in on, passkeys on, reading on, photos on, backup uploaded, register 13,534 names, no checklist error); /api/me 401; doctor's view has the DDA-register flag; clinic-copy option on the patient page; decimal "check it yourself" text served; a bad share link's exchange returns the new 404 text; ?try=1 and /api/sample 200; store-live.json in the shared drive updated at 11:25. All 10 checks passed; no rollback. Counts only.
- Rollback if needed: copy the 7 files back from the backup folder, delete the 3 new files, restart.
- Still open: Dr. Shrestha's yes for the reading budget (USD 50) and the ready notice; Aangan release; support contact; a real Windows PC and a low-cost Android phone; native Nepali review; key file and old client secret in Drive (remove, rotate).

## 16 Dec 2026 — Live app check-up; README corrected (readme-truth)

- Checked main (9e1e70c) and the status log against what the live app does. Reading and the patient's check screen have been live since 25 Nov; the README said reading was not built. README status line and "What is here" now match.
- Live patient page matches the 8 Dec deploy (53a91f6). PR #72 (sharing into Aangan) is merged on main but not on the live app. Live app settings were not read (no Azure access); "switched on" comes from the start-up lines in the status log.
- "Never break" rules: patient confirms before anything reaches a doctor is met; no advice is met in the code checked. Partly met: every value linked to its photo region (results only), two readers plus own tap (decimals in ranges, doses and strengths were pre-ticked at 9e1e70c; PR #74, merged 16 Dec, fixes this on main, not yet live), shares (no download is enforced only in the browser), DDA flag (shown to the patient, not on the doctor's view).
- Build plan: M0 and M1 done; M2, M3, M4 partly; M5 and M6 not started.
- Full findings and ranked gaps: Google Doc "Abhilekh live app check-up (16 Dec 2026)" in Kakani-3 › Abhilekh. Counts only; no test paper content.

## 15 Dec 2026 — Getting both apps ready for real doctors and clinics

- Dr. Shrestha's direction: make Abhilekh and Aangan usable by real doctors, clinics and patients, as a finished product with how-to-use guides. Real patient data at outside clinics is his decision; nothing is deployed until he merges and says so.
- This PR (Never-break rule, any decimal value gets its own tap): unit, printed range, medicine line (strength), dose and duration with a decimal point now need the patient's own tick; a medicine line counts as read the same only when its strength is on Vision's row too (a name found with another strength is Unresolved). The dose picker now handles "check it yourself". Tests on invented lines.
- Also opened today: the doctor's view flags a medicine not found on the DDA register; reading limits settable from the server's settings, and an optional "a paper is ready to check" SMS (off until switched on); how-to-use guides. In zentrust-inc/aangan: a log file for clinic problems, and guides.
- Not checked: a real low-cost Android phone, native Nepali review, the live app (still the 8 Dec build).

## 10 Dec 2026 — Patient-controlled sharing with Aangan (B9)

- The 15-minute QR opens selected records in Aangan read-only. Patients can stop the share from Abhilekh.
- An unchecked option lets a patient authorize a clinic copy of the shared text and printed results. The clinician confirms the save on the chosen clinic record. Photos stay in the watermarked original viewer.
- Automated coverage uses invented records for selection, permission, expiry and stopping a share. A real Windows clinic PC, a physical phone camera and native Nepali wording still need review.

## 8 Dec 2026 (20:45): Patients and labs pages rewritten as stories (PR)

- PR #70 merged (clinics stories live on merge). New PR rewrites /patients and /labs from Dr. Shrestha's drafts in the same voice: a moment people recognise, the stake, a short closing line. Rule he set for all public pages: sell the emotional hook; write like Chanakya with Lao Tzu and Osho.
- /patients: "It's right here, doctor." Six moments; every claim checked against the live app (photo kept untouched, values checked against the paper, Unresolved, family records, 15-minute watermarked view-only QR share, log, stop without PIN, sign-in by SMS, email or Google). The "Coming next" section is removed: nothing planned on a live page.
- /labs: "The report is ready. The phone is still ringing." Nothing for labs works yet, and the page says so in words ("We're working on what happens afterward"), with no Planned tags. Added the Viber resend moment and the lab's name on the page for years.
- Checked: Chrome 390 px and 1280 px, ne/en; no errors; no sideways scroll. Not checked: native Nepali review.

## 8 Dec 2026 (20:25): Clinics page text replaced with Dr. Shrestha's story version (PR #70)

- /clinics rewritten from Dr. Shrestha's own draft: headline "The patient is on the phone. The file is back at the clinic." and six moments in the doctor's words (the call about the tablets, "was it higher last time?", the hospital papers, the lost file, the internet down, the patient's QR), then 5 FAQs (also in the FAQ markup) and a closing question with the email link. Nepali first, written as speech.
- His rules for this page: emotional hooks, not a to-do list; no hero buttons; no names of people, clinics or organisations; nothing labelled Planned (features not built yet are left off, not claimed); no physical setup offered. The 19:50 version below is replaced.
- Checked: Chrome 390 px and 1280 px, ne/en; no errors; no sideways scroll; FAQ markup parses. Not checked: native Nepali review. The home-page clinics card still has the 19:50 wording.

## 8 Dec 2026 (19:50): Clinics page rewritten as "Abhilekh for clinics and doctors" (PR)

- /clinics now presents the clinic register (Aangan, renamed "Abhilekh for clinics and doctors" by Dr. Shrestha): your patient register on your own computer, one search box, one page per patient, lab values from PDF, papers by phone on the clinic Wi-Fi, forms changed by the doctor, staff phones; where records stay; links to the patient's Abhilekh (QR live; send, connect and requests Planned); 8 FAQs (also in the FAQ markup); "Write to us to try it" and the GitHub code. Download, demo, each clinic's own Drive, open-source licence and OpenMRS/Bahmni-based forms tagged Planned. Facts taken from the Aangan README and Dr. Shrestha's docs "Aangan: features so far" and "Aangan → Abhilekh: sending papers to a patient". Home clinics card updated to match.
- Checked: Chrome 390 px and 1280 px, ne/en; no errors; no sideways scroll. Not checked: native Nepali review.
- Agreed direction (to build next, in zentrust-inc/aangan): AGPL-3.0 with a healthcare disclaimer; default forms borrowed from Bahmni/OpenMRS; Zen Healthcare forms as an optional pack; Sync to each clinic's own Google Drive; Windows installer on GitHub; browser demo with SAMPLE patients.

## 8 Dec 2026 (18:30): app deployed with PRs #59 and #65; clinics headline narrowed (PR #68)

- Deployed by Claude via Kudu on Dr. Shrestha's yes. Live files matched main as it was just before #59, so the deploy was exactly #59 + #65: 6 changed files (server.mjs, README.md, public/i18n.js, patient.html, patient.js, style.css) and 1 new (data/sample-guest.json), fetched from GitHub at main 53a91f6 and each checked by SHA-256. Old files backed up to /home/data/deploy-backups/20261208-1815-before-pr59-65/. App restarted from the portal; start-up log clean (SMS akash, Google sign-in on, passkeys on, reading on, photos on, backup uploaded, register 13,534 names).
- Checked live: /healthz 200; /api/me, /api/record, /api/shares 401 signed out; /api/sample 200 with Parbati's SAMPLE record and no cookie; app.abhilekh.org/?try=1 opens the SAMPLE record in Nepali at phone size. So the website's "See a sample first" button now works.
- PR #68: clinics headline narrowed to "To read a patient's QR, the doctor installs nothing." (Aangan runs on the clinic PC). Reading a QR needs internet; Aangan on the clinic PC is local per the entry PRD, offline there likely but not tested.
- Not checked: a real phone; native Nepali review. Open: Node runtime end-of-life notice from 26 Nov.

## 8 Dec 2026 (late): v4.1 live; Aama's film back in the hero (PR)

- PR #66 merged; checked live on abhilekh.org (clinics headline, two-readers demo, accuracy FAQ all served).
- New PR at Dr. Shrestha's request: Aama's film (same thumbnail, YouTube only on tap) moves back to the top of the home page in place of the sample phone; the lower film section is removed. This departs from website PRD v4 (W3, hero row "No film here"); the PRD needs the same change. Film still on /patients. Home on a phone: ~5,800 px Nepali, ~6,100 px English.
- Checked: Chrome 390 px and 1280 px, ne/en; tap loads the YouTube player; no script errors; no sideways scroll. Next: app deploy (#59 + #65) after Dr. Shrestha's yes.

## 8 Dec 2026 (night): website v4 live; v4.1 PR open

- PRs #64 (website v4) and #65 (app ?try=1) merged by Dr. Shrestha. abhilekh.org already shows v4 (checked 8 Dec, 18:00), so the site publishes on merge; the app change (#65) still needs its deploy.
- v4.1 PR adds: a tap-a-value SAMPLE report on the home page (Reader A / Reader B per value; Anti-TPO shows "Unresolved. Original document available."; invented values, labelled illustration); the six rules now say how each is kept; clinics headline "The doctor installs nothing" (no app, no account to read a QR); FAQ "How accurate is it?" (also in the FAQ markup). No "free" wording; no "what if Abhilekh stops"; Labs card still Planned.
- Checked: Chrome at 390 px and 1280 px, Nepali and English; the tap switches panels; no script errors; no sideways scrolling. Home on a phone: ~6,300 px Nepali, ~6,600 px English.
- Not checked: real Android phones; native Nepali review of the new lines. Next: deploy app (#59 + #65) after Dr. Shrestha's yes. Merging #66 will publish it to abhilekh.org.

## 8 Dec 2026 (evening): website v4 built (PR, not deployed)

- Website v4 built in `site-next/` from a small generator in `site-src/` (PRD: docs/website-prd-v4.md; entry PRD copied to docs/entry-and-workspaces-prd-v0.1.md). Eight pages: /, /patients, /clinics, /labs, /privacy (12 sections, providers named), /delete, /about, /updates; old addresses redirect (/families, /how-it-works, /doctors, /trust, /balaju). Home ~4,700 px on a phone (was ~16,500); HTML ~25 KB (was 120 KB).
- "See a sample first" links to app.abhilekh.org/?try=1 (separate app PR adds that link; needs the app deploy with PR #59).
- Checked: every page at 390 px and 1280 px in Chrome, Nepali and English; no script errors; no sideways scrolling.
- Not checked: real Android phones on mobile data; native Nepali review; redirects on Cloudflare (only written, not served yet). Open: deletion days incl. backups (stated as "being decided" on /privacy and /delete).

## 6 Dec 2026 (evening): Balaju pilot plan, invitation list, website for the pilot

- Plan: "Abhilekh at Balaju: first 30 days" (docs/balaju-first-30-days-plan.md; Claude doc, Drive and project copies). Goal 100 activated users in 30 days; WhatsApp Channel created (link on /balaju); Dr. Shrestha decided to invite clinic-held contacts, patients with 2+ visits first.
- Aangan (counts only): 2,406 patients; 687 with 2+ visits; 660 with a mobile; 623 messages (34 shared numbers). 9 messages (10 people) removed as deceased by Dr. Shrestha; 614 remain. List, do-not-contact file and send page are on the clinic PC only (F:\Mero Kagaz\Register\exports).
- Website: new /balaju page (film, sample, keep my paper, WhatsApp Channel); "planning stage" and "do not upload real papers" removed; status timeline, updates log and privacy notice updated (photos kept in Google storage; photos read by Anthropic Claude and Google Cloud Vision).
- Checked: pages at phone size in Chrome, Nepali; no script errors. Not checked: real phones; Nepali wording by a native speaker; the film poster image (media/film-v4-poster.jpg) is still missing from the repo; PR #59 still not deployed, so "Try it first" is not live yet.

## 6 Dec 2026 (afternoon): the four Svastheya ideas built

- Built in one pull request: language first screen (नेपाली by default; the app no longer follows the phone's language), "Try it first" read-only SAMPLE record of Parbati (`GET /api/sample`, the only patient endpoint without sign-in, invented data only, nothing saved), kind-of-paper chips on My papers, and the pinned "Allergies and medicines" card.
- Wording changed while building: "Medicines written on your papers" (not "current medicines"), and the card says Abhilekh does not read allergies from papers yet (not "none found").
- Checked: 141 server tests pass (6 new); every screen looked at in Chrome at phone size, in Nepali and English, as a guest and signed in; no page errors.
- Not checked: not on a real phone; not deployed; Nepali wording not yet reviewed by a native speaker; X-ray and scan papers fall under Other until the readers tell imaging reports apart.

## 6 Dec 2026 (morning)

- Reviewed svastheya.in (an Indian family health-record app) and its live web app.
- Adopted into the app build plan: "Try it first" guest preview with Parbati's SAMPLE record (M1); language chips on the first screen, नेपाली by default (M1); paper-type chips above the timeline (M3); pinned allergies and current medicines card, as printed, empty = "none found on your papers" (M4). Labs sending reports to the patient went to the backlog.
- Website PRD v3.0, section 4.8: the privacy page states where the record is kept, encryption, who can see it, no AI training or sale, breach notice, and delete-without-signing-in at /privacy/#delete. Open: deletion days (with backups) and the staff-access rule.
- New rule: every doc created is also pushed to this repo (docs/). Updated copies saved to Drive.
- Not done: this entry could not be added to the Drive status log (the Drive connection cannot edit that file). Checked: the docs/ exports match the Claude docs byte for byte. Not checked: nothing was built or tested in the app.
