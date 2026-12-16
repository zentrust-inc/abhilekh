# अभिलेख (Abhilekh)

**Your medical history follows you, not a plastic bag.**

A patient-controlled portable health record for Nepal, run as a social enterprise. The patient photographs a prescription or lab report; Abhilekh reads it and suggests the entries; the patient confirms them; a doctor sees the history through a QR code that the patient controls.

Abhilekh keeps the record and shows what the paper says. It gives no advice: no interpretation, no added lines about results, no alarms.

**Status: live test (since 25 Nov 2026).** The app at app.abhilekh.org is being tested with real papers of patients who have signed consent ("test papers"). Since 25 Nov the live app keeps each photo exactly as taken (Google shared drive), reads it with two readers in the background (limits US$0.10 a page and US$20 a month; reading pauses when the month's limit is reached), and lets the patient check each line against the paper before adding it to the record. Shares, family records, Download my record, delete and Try it first (invented SAMPLE · नमूना papers) are also live. Not built yet: a "ready to check" notice, a timeline by the paper's date, search, read-aloud, a printed summary and offline capture. Sharing into Aangan (PR #72) is on main but not yet on the live app. Hosting is Microsoft Azure; originals and backups are in Google Drive. Full check: "Abhilekh live app check-up (16 Dec 2026)" in Kakani-3 › Abhilekh.

## What is here

| Path | What it is |
|---|---|
| `server/` | The app at app.abhilekh.org: sign-in (SMS, email or Google, then a PIN; fingerprint or face as an option), family records (up to 6 people per account), photos kept as taken, reading in the background, the patient's check screen, 15-minute shares with a log, the doctor's view, Download my record, delete. See `server/README.md` |
| `reader/` | The two readers (reused from Chautari), the agreement rule, value regions, decimal and date rules, DDA medicine check, scorer. Called by the app for every new photo since 25 Nov 2026 (`server/reading.mjs`) |
| `schema/` | Record model (spec v1.0) checklist and SQL, and the `zentrust.exchange.v1` schema for sharing with Aangan |
| `derived/` | Bikram Sambat calendar table and date-token tools used for dates of birth and dates on papers |
| `prototype/` | Stand-alone pages: `confirm/` (checking values against the paper), `flow/`, `share/` |
| `samples/` | Fictional test sets v1–v3: clean scans and phone photos with answer keys and scores |
| `site-src/` | Source and build script for the public website |
| `site-next/` | The public website abhilekh.org (Cloudflare Pages publishes this folder) |
| `docs/` | Plans and the status log (repo copies of the Drive docs) |
| `film/` | Film sources and scripts |
| `CLAUDE.md` | Working rules for anyone (human or Claude) changing this repository |

## How to use it

Step-by-step guides for patients, doctors, family helpers and support, in English and Nepali: [docs/guides/](docs/guides/README.md).

## Where the rest lives

- Product baseline: **Abhilekh PRD v2.1** (24 Nov 2026). Build order: **Abhilekh app build plan v1** (25 Nov 2026). Status log and other docs: Google Drive › Kakani-3 › Abhilekh.
- The photo reader Abhilekh reuses: [zentrust-inc/chautari](https://github.com/zentrust-inc/chautari), `reader/` (two independent readers must agree before a value is ticked).

## The four steps (plan)

1. **Photograph:** camera or gallery; the photo is kept exactly as taken, never straightened or cropped, never overwritten.
2. **Read:** two readers read the page; a value is pre-ticked only when both agree. Dates are always typed by the patient; a value with a decimal point always needs its own tap. When the readers disagree, the field says "Unresolved. Original document available." Medicine names are checked against the Department of Drug Administration (DDA) list; a name not on it is shown as written and flagged, never guessed.
3. **Confirm:** nothing enters the record until the patient (or a named clinician) confirms it against the original.
4. **Share:** a QR or link that lasts 15 minutes, with a watermark and no download; no account needed for the doctor; every look is logged; the patient can stop it at any time.
