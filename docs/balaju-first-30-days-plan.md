# Abhilekh at Balaju: first 30 days plan (draft)

6 Dec 2026 · Draft for agreement. No outreach, no real-paper invitations until the gate in section 4 passes and Dr. Shrestha approves. Editable source: Claude doc https://claude.ai/artifact/VRs6Memu6rPrEjn3NTTEtJ

## 1. The plan on one page

- **Goal:** 100 activated users in 30 days (Mon 7 Dec 2026 to Tue 5 Jan 2027). Activated = a verified account holder (SMS or email code) who saves a first paper and reopens its original, after the rollout is approved. Counted separately: sample walkthroughs, sign-ups, WhatsApp Channel followers.
- **Shape:** Week 1 is readiness and the Aangan rehearsal (no outreach). Approval gate on Mon 14 Dec. Live at the checkout desk from Tue 15 Dec: 19 clinic days if Balaju closes on Saturdays.
- **Main path does not need Aangan.** The patient receives her paper as usual and photographs it at checkout with Abhilekh. That is the activation. The Aangan-to-Abhilekh return of a paper runs as a separate rehearsal with a fictional patient and is not a gate for the first 100.
- **WhatsApp:** one WhatsApp Channel (opt-in, one-way, follower numbers hidden). No discussion group in the first 30 days. Never add the 2,400+ clinic-held numbers to any group.
- **The honest math:** 100 in 30 days needs about 20 checkout visits per clinic day plus about 40 activations from home via the Channel. At 12 visits a day it is not reachable without a wider invitation. 1,100 in 90 days cannot come from Balaju alone (section 7).
- **The one number needed:** average visits per clinic day over the last 4 weeks, read from Aangan as a count. Everything below is worked at 12, 20 and 30.

## 2. What works today, checked against the code (6 Dec 2026)

Checked: repos zentrust-inc/abhilekh (main 4b41db9, PR #59 merged 12:33 today) and zentrust-inc/zentrust-register, now Aangan (main 66d91bf, 4 Dec). Not checked: the live app (not reachable from Claude's workspace today), and nothing on a real phone.

**Abhilekh, works in code and (except #59) deployed**

- Sign-up with a Nepal mobile number (one SMS code via Akash SMS), email code or Google, then a 6-digit PIN; optional fingerprint or face.
- Add a paper by photo; the original is kept unchanged in the Google shared drive with its SHA-256 and can be reopened. This is the activation step.
- Two readers (Claude + Google Vision) read in the background, capped at US$0.10 a page and US$20 a month. When the month is used up, photos wait and are read the next month. Saving and reopening the original still works.
- One account can hold several people (family helper, PIN to switch).
- Shares: QR, 15 minutes, watermark, no download, log, stop without PIN.
- Merged today, **not yet deployed**: language chips with नेपाली by default, "Try it first" read-only SAMPLE record of Parbati (no sign-in), paper-type chips, the allergies and medicines card.

**Aangan (clinic PC), works today**

- Offline register at 127.0.0.1:8765 on the clinic PC; universal search; patient page; papers added to a patient (documents.py).
- Shared codes v0.1 in codes/: lab list, exchange format zentrust.exchange.v1 (JSON schema), three SAMPLE messages and a checker.

**Not built, needed for the rehearsal**

- A link between one Aangan patient and one verified Abhilekh person, made by the patient.
- Any way to send: Aangan is offline by design and its rule is that patient data never leaves the PC.
- An Abhilekh endpoint to receive a clinic paper, an inbox to keep or decline it, and a receipt back to Aangan.
- A guard that sends only the finalized paper. The SAMPLE from_clinic message today also carries medicine changes, a reason and a next-check date. For this rehearsal those stay off.

**Out of date in public text (must change before any invitation)**

- abhilekh.org still says "Planning stage. Sample papers only. Please do not upload real medical papers yet." and marks family help as Planned.
- The film on Aama Never Left (WpTg0NLEsrY) describes Abhilekh as planning stage and lists Nepali read-aloud without saying it is Planned. The website hero uses a different upload (mw13BK-zZ8M). Pick one as the lead film.

## 3. Aangan to Abhilekh: the rehearsal (fictional patient only)

The aim: Balaju returns one finalized paper to the correct verified patient, with a receipt; clinic forms are never sent; the ordinary paper visit carries on unchanged.

**Proposed design (for approval)**

1. Patient (SAMPLE: Parbati) opens Abhilekh, chooses the person (Aama), taps "Receive from clinic" and confirms with her PIN. The phone shows a 6-digit code for 10 minutes, single use, tied to that person.
2. At the desk, the paper is printed and handed over as always.
3. Staff opens the patient in Aangan, picks one finalized paper, types the code, reads the person's name aloud from the patient's screen, and presses Send.
4. Aangan makes one outbound HTTPS call with the PDF and a zentrust.exchange.v1 message that holds only the paper: clinic, visit date, SHA-256, file type. A whitelist in Aangan drops everything else: Wellbeing forms, the Wheel, Story so far, criteria, History notes, medicine changes.
5. Abhilekh checks the code, stores the original unchanged, and shows it under "From the clinic: keep or decline". Nothing enters her record until she keeps it.
6. Abhilekh returns a receipt (receipt id, SHA-256, time). Aangan saves it on the patient page and can print it.

**Decision:** step 4 is the first time Aangan sends anything off the clinic PC. It is one paper, started by the patient's code, and only for this rehearsal now. Approve, or keep Aangan fully offline and rely on the photo at checkout.

**Rehearsal passes when (all with SAMPLE data)**

- Right person: a wrong, expired or reused code is refused; the paper lands only in Aama, not in another person on the same account.
- Receipt SHA-256 equals the SHA-256 of the file in Aangan and of the original in Abhilekh.
- A test proves no clinic-form field can leave Aangan, even if added to the message by mistake.
- If the internet is down, the visit still ends normally with the printed paper and Aangan shows "Not sent".
- Decline works, and a declined paper leaves nothing in the record.
- Done on two real Android phones, in Nepali.

Size: about a week, two pull requests (Abhilekh and Aangan) for review.

## 4. Gate before inviting anyone to use real papers

All must pass; then Dr. Shrestha approves the rollout in writing (one line in the status log).

1. PR #59 deployed; health check and start-up log clean.
2. The full checkout journey (section 6) on three real Android phones: one cheap, one mid-range, one older, on Ncell and NTC mobile data. Times recorded.
3. Sign-up SMS arrives within 2 minutes on both Ncell and NTC.
4. Saving a paper and reopening its original works on each phone, including on slow data.
5. Website and film description updated: no "planning stage / do not upload real papers", family help no longer Planned, planned features labelled.
6. Privacy page as in website PRD v3.0 section 4.8 is live, including delete-without-sign-in; deletion days decided.
7. Native Nepali review of every screen in the journey and the checkout card.
8. Counting in place (section 8), counts only, no personal data.
9. Reader budget decided: at US$20 a month, roughly 200 pages a month get read. 100 users with old papers will exceed it. Either raise the cap or accept that reading waits; activation is not affected.
10. Backup restore tested once.

## 5. WhatsApp: recommendation

**A WhatsApp Channel now, no discussion group in the first 30 days, and a Community considered at day 30 only if people ask for two-way help.**

| | Opt-in discussion group | WhatsApp Channel | Channel + group |
|---|---|---|---|
| Size | 1,024 per group, rising to 1,500 as WhatsApp rolls it out; a Community announcement group holds 2,000 | No practical cap for us | Both |
| Phone numbers | Members can see each other's numbers in an ordinary group. In a clinic group that reveals who is a Zen Healthcare patient | Followers' numbers are hidden from the admin and other followers | Group part has the same exposure |
| Two-way | Yes, all members | No: posts, polls, reactions only | Yes |
| Moderation for one person | High: questions about results, medicines, forwards, spam, every day | Very low: 2 to 3 posts a week | High |
| Permission | Joining must be the person's own choice; adding numbers is not consent | Following is always the person's own choice | |

Why: the aim is to stop one-to-one messaging, and a group moves that work into public, where people will ask health questions that then need answering or moderating. A Channel carries the film clips, short how-tos and clinic notices with almost no upkeep, and never shows anyone's number.

**Permission for the 2,400+ clinic-held contacts.** Patients gave these numbers to the clinic for their care. Treat that as permission for care, not for promotion. In order of preference:

1. In person at checkout: the card's QR has a "Follow on WhatsApp" button. Clearest consent.
2. People who already joined the Zen Healthcare WhatsApp Community linked on zenhealthcare.com.np: one announcement there pointing to the Channel.
3. A single invitation from the clinic number to the clinic-held contacts, with no health details, saying how to follow and how to say no. Dr. Shrestha's call; send once, never repeat, never add anyone to a group. Claude is not a lawyer and has not checked Nepal's privacy law for this.

No Channel post ever mentions a patient, a result or advice. Questions go to "Ask at your next visit", or a short help page.

**If two-way help is needed at day 30:** a Community whose announcement group hides members' phone numbers, with small help groups the admin approves.

## 6. The QR and sample journey at checkout

**Materials:** an A6 card handed with every paper, and an A4 poster at the desk. Both carry one QR to abhilekh.org/balaju (a new one-screen Nepali page). The QR has a source tag so scans are counted in total, never per person.

**Card text (draft, needs native review):** आजको कागज हराउन नदिनुहोस्। फोटो खिचेर अभिलेखमा राख्नुहोस्, मूल कागज जहिले पनि हेर्न सकिन्छ। · Zen Healthcare, Balaju · Abhilekh shows what the paper says; it gives no advice.

**Self-service path (most patients, about 3 minutes)**

1. Scan the QR at the desk or later at home.
2. abhilekh.org/balaju: a 30-second clip, then three buttons: "नमूना हेर्नुहोस्" (Try it first), "मेरो कागज राख्नुहोस्" (Keep my paper), "WhatsApp मा पछ्याउनुहोस्" (Follow).
3. Try it first: Parbati's SAMPLE record, read-only, nothing saved. (Counts as a walkthrough.)
4. Keep my paper: number, SMS code, PIN (sign-up).
5. Choose who the paper is for: Me, or add Aama.
6. Photo of today's paper. "Original kept."
7. Tap the paper to open the original. (Activation.)

**Hands-on lane (the few who need it)**

- Offer help only when someone asks or is stuck for 2 minutes. At most 3 helped sign-ups a day, about 8 minutes each.
- No smartphone, or not today: "Take this card home; your son or daughter can keep your papers for you." The family helper adds the person later from home; old papers from the bag come along too.
- Never type a patient's PIN for them.

**Checkout script (15 seconds):** "This is your paper, as always. If you want, take a photo of it with this, then you can never lose it. Want to see a sample first? Scan here."

## 7. The math

Assumptions to replace with week-1 numbers: 19 live clinic days; 90% of visits get the card; 45% open the page; 22% of visits sign up; 15% of visits activate (70% of sign-ups). Home path: 8% of Channel followers activate from home with old papers.

| Visits per clinic day | Checkout activations (19 days) | Channel followers needed for the rest | Reachable? |
|---|---|---|---|
| 12 | 34 | 825 | Only with the option 3 invitation reaching many contacts |
| 20 | 57 | 540 | Yes, if the invitation or existing Community brings 500+ followers |
| 30 | 86 | 175 | Yes, from checkout plus a small Channel |
| 35 | 100 | 0 | Checkout alone |

**Time at the desk:** at 20 visits a day, about 4 sign-ups a day, about 1 needing help: roughly 10 minutes a day, plus 15 minutes a week to post on the Channel.

**90 days, 1,100:** days 31 to 90 add about 51 clinic days. At 20 visits a day that is about 150 more from checkout, and the Channel tail from 2,400 contacts adds perhaps 100 to 200. A realistic Balaju-only total at day 90 is about 300 to 450. 1,100 needs a second source of about 700: other clinics or labs, the Diabetes Free Nepal network, or Reels reaching new families. Keep 1,100 as the stretch goal and pick the second source at day 30 from real conversion numbers.

## 8. What we count (counts only)

- Sample walkthroughs: opens of "Try it first" from the Balaju QR, per day.
- Sign-ups: verified accounts created from the Balaju source, per day.
- Activated: accounts with a saved paper whose original was reopened, per day.
- Channel followers: the number WhatsApp shows the admin.
- Helped sign-ups: a tally kept at the desk.
- Aangan rehearsal: pass/fail per check.

No names, numbers or papers in any count. A weekly line goes to the status log.

## 9. Campaign message and creative quality bar

**Message:** कागजको झोला होइन, अब स्वास्थ्य इतिहास आमाकै हातमा। Support line: "The paper stays. The history moves." Messenger: Zen Healthcare, Balaju, the clinic patients already know.

**Quality bar for every clip, post and card**

1. True on the day it is posted. A planned feature (read-aloud, slip to history) is cut or labelled "योजना / Planned" on screen.
2. Nepali first, burned-in captions, words a 10-year-old understands.
3. No advice, no meaning of results, no health claims. Diabetes Free Nepal is the relationship, not a claim made in an Abhilekh clip.
4. Only SAMPLE papers on screen, labelled.
5. One idea per clip; the bag or the paper is on screen in the first 2 seconds; end card: QR, "Zen Healthcare, Balaju", abhilekh.org.
6. 9:16, readable on a cheap phone, same narrator voice as the film, built in Canva as editable layers.
7. Dr. Shrestha approves each clip before it is posted.

**Lead film and five excerpts (vertical, for Reels, TikTok and Shorts)**

- E1 The bag (about 25 s): the lost report and the repeated test.
- E2 One photo, original kept (about 20 s).
- E3 A blurry number is never guessed (about 20 s).
- E4 Checked at home, when she's ready (about 25 s).
- E5 QR for the doctor, ends in 15 minutes (about 25 s).

No new films until the excerpts have run for two weeks and the counts show which one brings walkthroughs.

## 10. First-week checklist (Mon 7 to Sun 13 Dec)

**Dr. Shrestha**

- [ ] Average visits per clinic day (count from Aangan).
- [ ] Decide: Aangan sending one paper for the rehearsal (section 3).
- [ ] Decide: WhatsApp Channel only (section 5), and whether to send the one-time invitation.
- [ ] Decide: reader budget (gate item 9) and the lead film ID.
- [ ] Create the WhatsApp Channel from the clinic phone, name and photo as drafted. Do not post yet.
- [ ] Merge the PRs as they come; hold three Android phones for the real-phone test (about 45 minutes).
- [ ] Approve the card and poster; print 300 cards.

**Claude**

- [ ] Deploy PR #59 after OK; check logs.
- [ ] PR: abhilekh.org/balaju page, website text update, source-tagged QR, counts-only report.
- [ ] PRs: Aangan rehearsal (Abhilekh inbox + receipt; Aangan send + whitelist + receipt), SAMPLE only.
- [ ] Card, poster, Channel name and first four posts, E1 and E2 excerpts in Canva; drafts for approval.
- [ ] Real-phone test script and the gate checklist; run the rehearsal together.
- [ ] Status-log entry each session.

**Codex (independent check)**

- [ ] Review each PR and re-run all tests (server, reader, Aangan).
- [ ] Security review of the clinic inbox: code guessing, reuse, expiry, wrong-person delivery.
- [ ] Try to make Aangan send a clinic-form field; the whitelist test must catch it.
- [ ] Check the counts report returns no personal data.
- [ ] Re-derive the section 7 math from the formula and the real visit count.
- [ ] Compare website, card and clip text against what the deployed app does.

## 11. Days 8 to 30

- **Mon 14 Dec:** gate review; approve or fix and re-check.
- **Tue 15 Dec:** checkout card starts; Channel opens with E1; announcement to the existing clinic WhatsApp Community.
- **Week 3:** E2 and E3; first real conversion numbers replace the assumptions; adjust the script or card if walkthroughs don't turn into sign-ups.
- **Week 4:** E4 and E5; decide the 90-day second source; decide whether a help Community is needed.
- **Every Friday:** one counts line to the status log.

## 12. Decisions needed

1. Visits per clinic day (a number).
2. Aangan sends one paper, patient-started, for the rehearsal: yes or no.
3. WhatsApp: Channel only for 30 days: yes or no. One-time invitation to clinic-held contacts: yes or no.
4. Reader budget: raise the US$20 cap, or let reading wait.
5. Lead film: WpTg0NLEsrY (Aama Never Left) or mw13BK-zZ8M (website).
6. 90-day target: keep 1,100 as a stretch and choose a second source at day 30.
7. CLAUDE.md and the project still name Srijana as lead; the working team is now Dr. Shrestha, Claude and Codex. Update?
