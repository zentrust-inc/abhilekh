# Abhilekh entry and workspaces — PRD v0.1 (draft for review)

Dec 8, 2026 · @Zenslim

## Summary and scope

Abhilekh becomes the name of the whole product: one entry screen sends
patients, clinics and labs to their own workspace. Patients keep their
papers (the Abhilekh app). Clinics work in Aangan. Labs get a small
screen to send reports. This is a draft for review: nothing is built,
renamed or deployed from it yet.

- **Core features only.** Each clinic or lab shapes its own screens
  later; Abhilekh builds the shared parts: entry, identity, connections,
  sending papers.

- **The chooser directs; it does not grant access.** Clinic and lab
  access still depends on enrolment and connection.

- **Reference:** Svastheya's role chooser (app.svastheya.in), studied on
  8 Dec 2026. Its pattern is kept; the screens are our own.

## Decisions (8 Dec 2026)

| \#  | Decision                                                                                                                                                             |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| D1  | **Abhilekh is the name of the whole product.** Patients, clinics and labs all keep records under it.                                                                 |
| D2  | **Three choices on the entry screen:** My records, Clinic or doctor, Lab. A doctor working alone is a clinic of one.                                                 |
| D3  | **Identity = name + place.** "Zen Healthcare" + "Balaju"; "Reliable Diagnostic Lab" + "Balaju". The place is the branch; one organisation can have several branches. |
| D4  | **Registration numbers are optional** (NMC number for doctors, lab registration number).                                                                             |
| D5  | **No identity check by Abhilekh.** The patient meets the clinic or lab in person; that is the check.                                                                 |
| D6  | **Doctors' names under a clinic** appear only if the clinic chooses (a big clinic may); this belongs to the clinic's own screens, not core.                          |
| D7  | **Everyone connects first.** Patient, clinic and lab link by QR or one tap before any paper moves. A lab never types a stranger's number.                            |
| D8  | **Who paid decides where a lab report goes.** Patient paid the lab: to the patient. Clinic card: to the clinic only.                                                 |
| D9  | **Labs will be promoted and given reasons to join** Abhilekh.                                                                                                        |
| D10 | **Keep it simple.** A lab report reaching the clinic works like today's email or portal download: it waits until the clinic opens it.                                |

## What exists today

Checked on 8 Dec 2026 against the live sites and the repos
zentrust-inc/abhilekh and zentrust-inc/aangan. Patient sign-in, family
records, doctor share links and Aangan on a phone are live; the sample
and anything for labs are not.

| Destination                                                                         | Address                       | Status                                                                |
|-------------------------------------------------------------------------------------|-------------------------------|-----------------------------------------------------------------------|
| Patient sign-in: Google, face or fingerprint, mobile or email + PIN                 | app.abhilekh.org              | Live                                                                  |
| Papers for a family member                                                          | app.abhilekh.org              | Live                                                                  |
| Doctor opens a patient's share QR (15 min, no account)                              | app.abhilekh.org/s/…          | Live                                                                  |
| "Try it first": Parbati's SAMPLE record                                             | app.abhilekh.org              | Built, undeployed (PR \#59; live /api/sample answers "Sign in first") |
| Language first, नेपाली by default                                                    | app.abhilekh.org              | Built, undeployed (PR \#59)                                           |
| Balaju pilot page                                                                   | abhilekh.org/balaju           | Live                                                                  |
| Checkout card and poster QR, source-tagged                                          | → abhilekh.org/balaju         | Proposed (30-day plan, from 15 Dec)                                   |
| Aangan on phone or notebook: enrolled device → PIN → search                         | clinic.abhilekh.org           | Live                                                                  |
| Aangan on a new device: "Scan the code on the clinic PC" or "Type the recovery key" | clinic.abhilekh.org           | Live                                                                  |
| Aangan on the clinic PC                                                             | 127.0.0.1:8765 (that PC only) | Live                                                                  |
| Entry screen (chooser)                                                              | —                             | Proposed                                                              |
| Clinic and lab names, branches, connections                                         | —                             | Proposed                                                              |
| Anything for labs                                                                   | —                             | Proposed (app.abhilekh.org/lab answers 404)                           |

**Fix before 15 Dec:** the /balaju page tells patients to press "पहिले
हेर्नुहोस्", which is not live until PR \#59 is deployed.

## Entry screen

One screen, three tiles, one tap each: no Continue button. Language
comes first, नेपाली by default.

┌─────────────────────────────────┐  
│ \[नेपाली\] English │  
│ │  
│ अभिलेख Abhilekh │  
│ │  
│ ┌───────────────────────────┐ │  
│ │ मेरो कागज · My records │ │  
│ │ mine or my family's │ │  
│ └───────────────────────────┘ │  
│ ┌───────────────────────────┐ │  
│ │ क्लिनिक · Clinic or doctor │ │  
│ │ staff and doctors (Aangan) │ │  
│ └───────────────────────────┘ │  
│ ┌───────────────────────────┐ │  
│ │ ल्याब · Lab │ │  
│ │ send reports to patients │ │  
│ │ and clinics │ │  
│ └───────────────────────────┘ │  
│ │  
│ पहिले हेर्नुहोस् → Parbati's sample │  
└─────────────────────────────────┘

- **E1** The screen shows only when nobody is signed in on this device
  and no choice is remembered.

- **E2** The device remembers the last choice; each workspace has a
  small "change" link back to this screen.

- **E3** A person can use more than one workspace on the same phone (a
  doctor who also keeps his own papers). Unlike Svastheya, no signing
  out to switch.

- **E4** "Try it first" opens Parbati's SAMPLE record for anyone, with
  no sign-in and nothing saved.

- **E5** Each tile only opens its workspace. Access is decided there:
  PIN and enrolment for clinics, sign-in and connection for labs.

- **E6** Address: app.abhilekh.org/, the app's own first screen. The
  website's buttons link there; no extra page in between.

Nepali wording (draft; a native speaker reviews before launch):

| Tile             | Nepali           | Line under it                       |
|------------------|------------------|-------------------------------------|
| My records       | मेरो अभिलेख        | आफ्नो र परिवारको कागज                |
| Clinic or doctor | क्लिनिक वा डाक्टर  | क्लिनिकका कर्मचारी र डाक्टरका लागि     |
| Lab              | ल्याब             | रिपोर्ट बिरामी वा क्लिनिकलाई पठाउनुहोस् |
| Sample link      | पहिले नमूना हेर्नुहोस् | पार्वतीको नमूना अभिलेख, केही सुरक्षित हुँदैन |

## Route map


routes · entry screen, 3 workspaces, 2 skip routes

The chooser only opens a workspace; enrolment and connections decide
what anyone can see there. The checkout QR and the doctor's share QR
never show the chooser.

## Identity and connections

Clinics and labs share one model: an organisation with branches, staff
who join a branch, and connections to patients and to each other.

- **I1 Organisation:** a name, e.g. Zen Healthcare, Reliable Diagnostic
  Lab.

- **I2 Branch:** a place under the organisation, e.g. Balaju. Name +
  place is what people see: "Zen Healthcare · Balaju". A branch has a
  phone number; registration number optional.

- **I3 Register:** the first person sets up the organisation and its
  first branch and becomes the admin. About one minute.

- **I4 Join:** other staff join a branch with a code from the admin. For
  Aangan this is today's "Scan the code on the clinic PC".

- **I5 Connections:** made by QR or one tap, once. Patient ↔ clinic,
  patient ↔ lab, clinic ↔ lab. After the first connection, the other
  side appears in a list; picking from the list is how anything is sent.

- **I6 No checks by Abhilekh:** names are shown as the clinic or lab
  typed them.

- **I7 Doctors' names:** optional, added by the clinic if it wants them
  shown.

|                 | Clinic                       | Lab                                |
|-----------------|------------------------------|------------------------------------|
| Example         | Zen Healthcare · Balaju      | Reliable Diagnostic Lab · Balaju   |
| Required        | Name, place, phone           | Name, place, phone                 |
| Optional        | NMC number, doctors' names   | Lab registration number            |
| Staff join with | Code on the clinic PC (live) | Code from the lab admin (proposed) |

## My records

Mostly built already; the new parts are the lab inbox and clinic/lab
names on connections.

| \#  | Requirement                                                                                                     | Status             |
|-----|-----------------------------------------------------------------------------------------------------------------|--------------------|
| P1  | Sign in: Google, face or fingerprint, mobile or email + 6-digit PIN                                             | Live               |
| P2  | Keep papers for myself or a family member                                                                       | Live               |
| P3  | Try Parbati's SAMPLE record without signing in                                                                  | Built, undeployed  |
| P4  | Connect to a clinic or lab by scanning its QR; connected ones listed by name + place                            | Proposed           |
| P5  | Reports from a lab I paid directly arrive in My papers, marked with the lab's name + place, as the original PDF | Proposed           |
| P6  | A lab report for a family member: the account holder picks whose paper it is                                    | Proposed (uses P2) |
| P7  | Show my papers to a doctor by QR: 15 minutes, watermark, no download, logged, stop without PIN                  | Live               |

Rules unchanged: papers shown as printed, no advice, nothing reaches a
doctor until the patient confirms it.

## Clinic or doctor (Aangan)

Aangan stays as it is; the clinic gets a saved name and a way to receive
lab reports.

| \#  | Requirement                                                                                                                                                                        | Status                         |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------|
| C1  | The Clinic tile opens clinic.abhilekh.org                                                                                                                                          | Proposed (the address is live) |
| C2  | Enrolled device: PIN → search                                                                                                                                                      | Live                           |
| C3  | New device: "Scan the code on the clinic PC" or "Type the recovery key"                                                                                                            | Live                           |
| C4  | Register a clinic: name + place + phone, NMC optional. For Zen Healthcare this only names the Aangan that already exists                                                           | Proposed                       |
| C5  | More than one branch under one clinic name                                                                                                                                         | Proposed                       |
| C6  | Clinic QR for patients to connect; connected patients listed                                                                                                                       | Proposed                       |
| C7  | Clinic ↔ lab connection, made once                                                                                                                                                 | Proposed                       |
| C8  | Lab reports for card patients arrive for the clinic and wait until the clinic opens them, like email today; Aangan picks them up into New reports and + Lab report from PDF as now | Proposed                       |
| C9  | The clinic card carries only the patient's name and surname; the lab sends that name with the report and Aangan matches it by name, as today                                       | Proposed                       |

Unchanged: the register stays on the clinic PC; Aangan opens only when
you open it.

## Lab

A lab already makes a PDF for every report; Abhilekh gets that PDF to
whoever paid. All lab parts are proposed.

| Patient came                     | Report goes to                                | Patient gets it                                                          |
|----------------------------------|-----------------------------------------------|--------------------------------------------------------------------------|
| Paid the lab directly            | The patient's Abhilekh                        | From the lab, straight into My papers                                    |
| With a clinic card (clinic pays) | The clinic only, e.g. Zen Healthcare · Balaju | From the clinic, as today: status sheet + report on the lab's letterhead |

┌ Reliable Diagnostic Lab · Balaju ──────┐  
│ Send a report │  
│ \[ Choose PDF \] report_4471.pdf │  
│ Paid by: ( ) Patient (•) Clinic │  
│ Clinic: \[ Zen Healthcare · Balaju ▾\]│  
│ Name: \[ name on the card \] │  
│ ─ or, when Paid by: Patient ─ │  
│ Patient: \[ connected patients ▾ \] │  
│ \[ Send \] │  
│ Sent today: 14 │  
└────────────────────────────────────────┘

| \#  | Requirement                                                                                                                                                                |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| L1  | The Lab tile opens the lab part of app.abhilekh.org (no separate lab app): Register a lab, Join my lab (code), Sign in                                                     |
| L2  | Register: name + place + phone; registration number optional; the first person is admin                                                                                    |
| L3  | Staff join a branch with a code from the admin                                                                                                                             |
| L4  | Lab QR at the counter for patients to connect; connected patients listed                                                                                                   |
| L5  | Send a report: choose the PDF, choose Paid by: Patient or Clinic, pick from connected patients or clinics, for a clinic card the patient's name and surname as on the card |
| L6  | The SMS to a patient says only that a report is waiting, e.g. "Reliable Diagnostic Lab, Balaju has a report for you on Abhilekh"; no results                               |
| L7  | The lab sees only its own sent list; it never sees a patient's other papers and cannot change a report once sent                                                           |
| L8  | The lab screen works in a phone or PC browser; nothing to install                                                                                                          |

### Why labs join

What Abhilekh gives a lab today, by design:

1.  **Free to join and use** (proposed; ZenTrust decides).

2.  **Nothing to install.** A browser on the lab's own PC or phone; the
    lab keeps its own software and sends the PDF it already makes.

3.  **Fewer calls and visits.** Patients who paid get the report on
    their phone; no printing, no "is my report ready?" trips.

4.  **One place for clinic reports.** Card-patient reports reach
    connected clinics without email, WhatsApp or portal passwords.

5.  **The lab's name stays on the paper.** Every report in a patient's
    record shows the lab's name and place, for years.

6.  **Read exactly.** The original PDF is kept and read; doctors see the
    lab's own letterhead, not a blurred photo.

7.  **Less to worry about.** The lab sees only its own sent list, never
    a patient's other papers.

Promotion offers to choose from (ZenTrust decides which, if any):

- [ ] Partner labs listed by name and place on abhilekh.org/labs

- [ ] Early-partner mark for the first labs to join

- [ ] Named on clinic checkout cards and posters where that clinic sends
  its card patients

- [ ] A post on the Abhilekh WhatsApp Channel when a lab joins

- [ ] Help at the counter in the first week: Abhilekh staff set up the
  lab QR and train one person

## Out of scope

- Each clinic's or lab's own screens beyond the core (doctor lists,
  branding, reports).

- Identity checks, licence verification, approvals by Abhilekh.

- Automatic links to lab portals; reminders; billing and payments.

- Any interpretation of results. Papers are shown as printed.

## Rollout at Balaju

1.  Before 15 Dec: deploy PR \#59 so "Try it first" works, and point the
    /balaju buttons straight to the sample and to sign-in. Checkout
    patients skip the chooser.

2.  First week of checkout: no chooser change during the pilot launch.

3.  Then: the chooser with My records and Clinic or doctor; Zen
    Healthcare · Balaju named in Aangan.

4.  Then: Lab tile and the lab screen, starting with the first lab that
    agrees to join.

## Questions settled (8 Dec 2026)

| \#  | Question                     | Answer                                                      |
|-----|------------------------------|-------------------------------------------------------------|
| Q1  | Chooser address              | app.abhilekh.org/, the app's first screen                   |
| Q2  | Lab screen address           | A part of app.abhilekh.org; no separate lab app like Aangan |
| Q3  | What the clinic card carries | The patient's name and surname only                         |
| Q4  | Why labs join                | See "Why labs join"; promotion offers still to choose       |
| Q5  | Nepali wording for the tiles | Draft in "Entry screen"; native review before launch        |

Still open: which lab is first.
