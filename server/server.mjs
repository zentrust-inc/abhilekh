// Abhilekh share server. Live test with real papers from 25 Nov 2026 (patients have consented); the invented SAMPLE papers remain as a demo.
// Zero dependencies: node:http + a JSON file. Expiry and revocation are enforced HERE, not in the page.
//
// What it does: stores shares of confirmed records, serves the doctor's view only while a share is live,
// logs every open and every refused open, lets the patient stop a share.
// Sign-in (auth.mjs): Nepal mobile number (one SMS code), email address (one code by email) or Google, then a 6-digit PIN; the PIN is asked again to create or stop a
// share. Every share belongs to the account that made it.
// Family (build plan M1): one account can hold several people ("Me", "Aama"). Each person has their own papers; the person in
// view is kept per session, and changing it needs the PIN (or fingerprint/face), so a shared phone does not open someone else's papers.
// Photos (M1): "Add a paper" keeps the photo exactly as taken (SHA-256, never changed or overwritten) in the originals store.
// A photo is not read yet and cannot be shared: only papers the patient has confirmed reach a doctor.
import http from 'node:http';
import vm from 'node:vm';
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { dirname, join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createAuth, identify } from './auth.mjs';
import { akashSender, memorySender, noSender } from './sms.mjs';
import { acsMailSender, memoryMail, noMail } from './mail.mjs';
import { createBackup, googleDriveUploader, moveToDrive, moveArchivedPhotos } from './backup.mjs';
import { createDrive } from './drive.mjs';
import { localOriginals, driveOriginals, EXT } from './originals.mjs';
import { createReading, cropsOf } from './reading.mjs';
import { createRegister } from './register.mjs';
import { createRecordModel } from './record.mjs';
import { exchangeView } from './exchange.mjs';
import { readingSettings, createReadyNotice } from './notice.mjs';
import { createHandover, HANDOVER_MAX } from './handover.mjs';
import { createCheckin } from './checkin.mjs';
import { createShl, SHL_CHOICES } from './shl.mjs';
import * as fhir from './fhir.mjs';
import { readPacks, choosePack, publicPack } from './pack.mjs';
// The reader lives in reader/ (one home, reused from Chautari). In the repository it is ../reader; on the server it is
// deployed next to this file as ./reader.
const READER = existsSync(join(dirname(fileURLToPath(import.meta.url)), 'reader')) ? './reader/' : '../reader/';
const { loose, norm, mustConfirmValue, confirmsDose } = await import(READER + 'normalise.mjs');
const { loadList, checkMedicine, namePart } = await import(READER + 'medicine-check.mjs');
const { valueRegion, rangeRegion, dateRegion, textRegion, lineRegion } = await import(READER + 'regions.mjs');
const { checkCopy } = await import(READER + 'copy.mjs');
// Spec v1.0 checklist (reader/checklist.mjs reads ../schema/checklist.json). Loaded so that a deployment without it
// still runs: only the record endpoints answer 503 until schema/ is deployed next to reader/.
let CHECKLIST = null;
try { CHECKLIST = await import(READER + 'checklist.mjs'); } catch (e) { console.error('Checklist rules not loaded: ' + e.message); }
const RULES = { checkCopy, loose, norm, mustConfirmValue, confirmsDose, checkMedicine, namePart, valueRegion, rangeRegion, dateRegion, textRegion, lineRegion, ddaIndex: loadList(fileURLToPath(new URL(READER + 'dda/nlem-2021.json', import.meta.url))) };

const HERE = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(HERE, 'public');
// Date of birth (decided 26 Nov 2026): picked from Year, Month, Day lists. BS month lengths for BS 1983-2090 come from
// public/bs-months.json (made by derived/make_bs_months.py); AD dates are checked by the AD calendar. Up to 100 years
// back, never in the future. Stored as picked (YYYY-MM-DD with BS or AD); never converted, never turned into an age.
const BSM = JSON.parse(readFileSync(join(PUBLIC, 'bs-months.json'), 'utf8'));
// The same date reading the page uses (public/find.js), so Family home orders papers exactly as the timeline does (R1).
// Read-aloud voice (R2.2): the phone's own voice, nothing else (owner's choice, 18 Dec 2026). No cloud voice, nothing
// sent anywhere: the words are spoken on the phone. The page shows the button only when the phone has a voice.
const VOICE = 'phone';
// Family abroad (R3.5): a family member who can only look. The joining code lasts 24 hours and works once; the access
// lasts as long as the patient picked, and the patient can remove it at any moment with no PIN.
const SETUP_MS = 24 * 3600 * 1000; // a volunteer number joins an account only on the day it is made
const INVITE_MS = 24 * 3600 * 1000;
const ABROAD_DAYS = [30, 90, 365];
const ABROAD_MAX = 5; // family members who can look at one person's papers
const FIND = (() => { const c = {}; vm.runInNewContext(readFileSync(join(PUBLIC, 'find.js'), 'utf8'), c); return c.abkFind; })();
export function checkDob(dob, calendar, today) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob || ''); if (!m) return false;
  const [y, mo, d] = [+m[1], +m[2], +m[3]], t = today.toISOString().slice(0, 10);
  if (mo < 1 || mo > 12 || d < 1) return false;
  if (calendar === 'AD') {
    const x = new Date(Date.UTC(y, mo - 1, d));
    return x.getUTCMonth() === mo - 1 && x.getUTCDate() === d && dob <= t && y >= +t.slice(0, 4) - 100;
  }
  if (calendar !== 'BS') return false;
  const ml = BSM.months[String(y)]; if (!ml || d > ml[mo - 1]) return false;
  const start = new Date(BSM.first_baisakh_ad[String(y)] + 'T00:00:00Z');
  const daysIn = ml.slice(0, mo - 1).reduce((a, b) => a + b, 0) + d - 1;
  return new Date(start.getTime() + daysIn * 864e5).toISOString().slice(0, 10) <= t; // only to refuse a future date; never stored
}
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // 31 letters/digits, no look-alikes
const ALLOWED_MINUTES = [15]; // PRD v2.1 FR-064A: a share lasts 15 minutes. Never "forever". (TEST_MODE also allows 1 minute.)
const RETRIES = 2; // a paper the readers could not read can be read again at most twice (16 Dec 2026): each reading costs money
const MAX_PEOPLE = 6;
const KIND_TITLE = { lab_report: 'Lab report', prescription: 'Prescription', other: 'Paper' };
const MAX_PHOTO = 15 * 1024 * 1024; // 15 MB: a phone photo, with room to spare
const TYPES = { '.json': 'application/json; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8' };

export function createApp({ storePath, recordPath = join(HERE, 'data', 'sample-record.json'), testMode = false, seedSample = false, photos = false, originals = null, readers = null, readingLimits = {}, registerIndex = null, now = () => Date.now(), sms = memorySender(), mail = memoryMail(), google = null, rp = null, secureCookies = true, authLimits, onSave = null, helpWhatsapp = null, readyNotice = { sms: false, email: false }, admins = [], pack = null } = {}) {
  // R4.7: the country pack changes only what is shown. Nepal unless another pack is given.
  const PACK = publicPack(pack || choosePack(readPacks(join(HERE, 'packs')).packs).pack);
  const record = JSON.parse(readFileSync(recordPath, 'utf8'));
  // 'Try it first' (6 Dec 2026): a read-only SAMPLE record anyone can look at before signing up. Invented data only.
  const guestPath = join(HERE, 'data', 'sample-guest.json');
  const guestExtra = existsSync(guestPath) ? JSON.parse(readFileSync(guestPath, 'utf8')) : { label: 'SAMPLE', docs: [], allergies: [] };
  const docOut = d => ({ id: d.id, title: d.title, facility: d.facility, date: d.date_as_written, origin: d.origin || 'sample', kind: d.kind || null, paper: d.paperId || null, results: d.results.map(({ img, ...r }) => ({ ...r, crop: !!img })), medicines: (d.medicines || []).map(({ img, ...m }) => ({ ...m, crop: !!img })) }); // crop: this line of the photo can be opened (R1)
  const guestRecord = () => ({ guest: true, label: guestExtra.label, person: null, people: [],
    docs: [...record.docs.filter(d => d.patient === 'Parbati Udaharan'), ...guestExtra.docs].map(d => docOut({ ...d, origin: 'sample' })).reverse(),
    papers: [], stated: { allergies: guestExtra.allergies || [] }, details: { dob: null, calendar: null, sex: null, updated: null }, photos: false, testMode: false, minutes: [], help: { whatsapp: null }, voice: VOICE }); // read aloud in Demo too: the phone's own voice
  let store = { shares: [] };
  if (storePath) {
    mkdirSync(dirname(storePath), { recursive: true });
    if (existsSync(storePath)) store = JSON.parse(readFileSync(storePath, 'utf8'));
  }
  // R3.5: { id, ownerId, personId, name, docs, created, until, viewerId, codeHash, codeUntil, opens } one family member, one person
  store.abroad = store.abroad || [];
  delete store.helpers; delete store.helperInvites; // helper mode was taken out before release
  // Volunteer setup (R3.2): a health volunteer hands a resident a printed sheet with a QR and a short number (V-012). The
  // resident installs Abhilekh on their OWN phone; the account keeps only "set up with V-012". The volunteer never gets
  // any access to the record. Only the Abhilekh team (ADMIN_ACCOUNTS) sees a monthly count per volunteer, no names of residents.
  store.volunteers = store.volunteers || []; // [{ code: 'V-001', name, created }]
  store.setups = store.setups || {}; // { [accountId]: { v: 'V-001', at } }
  const adminKeys = new Set((admins || []).map(x => identify({ id: x })).filter(x => !x.error).map(x => x.key));
  store.records = store.records || {}; // one record per account: { people: [{ id, name, docs, papers }] }. Nobody else's papers are ever visible.
  const pid = () => 'p' + randomBytes(6).toString('hex');
  // Records made before M1 were { label, docs }: they become the account's first person, papers and name kept.
  for (const [k, r] of Object.entries(store.records)) if (!Array.isArray(r.people)) store.records[k] = { people: [{ id: pid(), name: r.label || '', docs: r.docs || [], papers: [] }] };
  // R4.2 records back from the clinic: locked papers wait here for 24 hours at most (handover.mjs). The key is never here.
  const handover = createHandover({ store, save: () => save(), dir: join(storePath ? dirname(storePath) : join(tmpdir(), 'abhilekh-' + randomBytes(4).toString('hex')), 'handover'), now });
  // R4.3 QR check-in: the desk's ask waits 10 minutes; the answer is an ordinary 15-minute share (checkin.mjs).
  const checkin = createCheckin({ store, save: () => save(), now });
  const shl = createShl({ store, save: () => save(), now });
  const keep = originals || localOriginals(join(storePath ? dirname(storePath) : join(HERE, 'data'), 'originals'));
  const save = () => {
    if (!storePath) return;
    const tmp = storePath + '.tmp';
    writeFileSync(tmp, JSON.stringify(store));
    renameSync(tmp, storePath); // atomic: never a half-written file
    if (onSave) try { onSave(); } catch (e) { console.error('After save: ' + e.message); } // the live copy to Drive (backup.mjs)
  };
  // M2: photos are read by the two readers (Claude, Google Vision) when both are set up; otherwise they wait.
  const register = createRegister({ index: registerIndex, namePart: RULES.namePart });
  // Spec v1.0 record model: consensus, the append-only decision log, the gate, items (record.mjs).
  const model = CHECKLIST ? createRecordModel({ expand: CHECKLIST.expand, gate: CHECKLIST.gate, needsOwnTap: CHECKLIST.needsOwnTap, loose, now }) : null;
  // "A paper is ready to check" (notice.mjs): off unless switched on in the settings; one per account per day, no health details.
  const notify = createReadyNotice({ store, save, sms, mail, now, on: readyNotice, logger: readingLimits.logger || console });
  const reading = readers ? createReading({ store, save, keep, readers, rules: RULES, register, record: model, now, onBatch: notify, ...readingLimits }) : null;
  const auth = createAuth({ store, save, now, sms, mail, google, rp, testMode, secureCookies, limits: authLimits });
  const token = () => Array.from(randomBytes(14), b => ALPHABET[b % 31]).join('');
  const stateOf = s => (s.revokedAt ? 'revoked' : now() >= Date.parse(s.expires) ? 'expired' : 'live');
  const log = (s, t) => { s.log.push({ at: new Date(now()).toISOString(), t }); };
  // Who looked (R2.6): each open on a doctor's phone, with when it was last seen open, so the patient sees for how long.
  const opensOut = s => (s.opens || []).map(o => ({ at: o.at, last: o.last, where: o.where }));
  const publicShare = s => ({ id: s.id, docs: s.docs, stated: !!s.stated, details: !!s.details, allowClinicSave: s.allowClinicSave === true, who: s.who, created: s.created, expires: s.expires, minutes: s.minutes, revokedAt: s.revokedAt || null, stoppedBy: s.revokedAt ? 'you' : null, state: stateOf(s), log: s.log, opens: opensOut(s) });

  // refused guesses of unknown tokens: slow down anyone trying to find a live link
  const misses = new Map();
  // Kathmandu month (UTC+5:45) of a time, as YYYY-MM
  const ktmMonth = t => new Date(t + (5 * 60 + 45) * 60000).toISOString().slice(0, 7);
  const firstPaperAt = id => { const r = store.records[id]; if (!r) return null;
    const ts = r.people.flatMap(p => [...(p.papers || []).map(x => x.added), ...(p.docs || []).filter(d => (d.origin || 'sample') !== 'sample').map(d => d.confirmedAt)]).filter(Boolean).map(Date.parse).filter(Number.isFinite);
    return ts.length ? Math.min(...ts) : null; };
  // An account counts for its volunteer only when: the phone number was confirmed by SMS, the resident set a PIN, and a first paper was added.
  const volunteerReport = () => {
    const rows = store.volunteers.map(v => ({ code: v.code, name: v.name, created: v.created, setUp: 0, counted: 0, months: {} }));
    const byCode = new Map(rows.map(r => [r.code, r]));
    for (const [id, su] of Object.entries(store.setups)) {
      const row = byCode.get(su.v); const a = (store.accounts || []).find(x => x.id === id);
      if (!row || !a) continue;
      row.setUp++;
      const first = firstPaperAt(id);
      if (a.kind !== 'phone' || !a.pinHash || first === null) continue;
      row.counted++;
      const m = ktmMonth(Math.max(first, Date.parse(su.at)));
      row.months[m] = (row.months[m] || 0) + 1;
    }
    const months = [...new Set(rows.flatMap(r => Object.keys(r.months)))].sort().reverse();
    return { volunteers: rows, months, thisMonth: ktmMonth(now()) };
  };
  const tooManyMisses = ip => { const t = now(), a = (misses.get(ip) || []).filter(x => t - x < 60000); a.push(t); misses.set(ip, a); return a.length > 30; };

  const send = (res, code, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const readRaw = (req, max) => new Promise((resolve, reject) => {
    let n = 0, over = false; const chunks = [];
    req.on('data', c => { n += c.length; if (n > max) over = true; else chunks.push(c); });
    req.on('end', () => resolve(over ? null : Buffer.concat(chunks)));
    req.on('error', reject);
  });
  const readJson = (req, max = 20000) => new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > max) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
  const file = (res, name) => {
    const p = join(PUBLIC, name);
    if (!existsSync(p)) return send(res, 404, { error: 'not found' });
    send(res, 200, readFileSync(p), TYPES[extname(p)] || 'application/octet-stream');
  };

  const handler = async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      const path = url.pathname;
      // Azure App Service puts the caller's address first in x-forwarded-for (with a :port).
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim().replace(/:\d+$/, '');
      // Every POST must be JSON: a plain cross-site form cannot send it (with SameSite=Strict cookies, against CSRF).
      // The photo upload is the one exception: raw image bytes, and it must carry the X-Abhilekh-Upload header (a cross-site form cannot).
      if (req.method === 'POST' && !String(req.headers['content-type'] || '').startsWith('application/json') && path !== '/api/papers' && path !== '/api/handover') return send(res, 415, { error: 'Send JSON.' });
      if (req.method === 'GET' && path === '/healthz') return send(res, 200, { ok: true });
      if (req.method === 'GET' && path === '/') return file(res, 'patient.html');
      if (req.method === 'GET' && path === '/admin') return file(res, 'admin.html'); // the shell shows nothing; data only for ADMIN_ACCOUNTS
      if (req.method === 'GET' && (path === '/style.css' || path === '/help.js' || path === '/qrcode.js' || path === '/admin.js' || path === '/doctor.js' || path === '/patient.js' || path === '/i18n.js' || path === '/medline.js' || path === '/find.js' || path === '/speak.js' || path === '/r2.js' || path === '/r3.js' || path === '/r4.js' || path === '/shl.js' || path === '/sw.js' || path === '/manifest.webmanifest' || path === '/bs-months.json' || path === '/icon.png')) return file(res, path.slice(1));
      if (req.method === 'GET' && /^\/s\/[a-z0-9]+$/.test(path)) return file(res, 'doctor.html'); // the shell shows nothing; data comes from /api/s/:id

      if (req.method === 'GET' && path === '/api/pack') return send(res, 200, PACK); // public: display settings only, no data
      if (req.method === 'GET' && path === '/api/sample') return send(res, 200, guestRecord()); // public on purpose: invented SAMPLE data only, nothing saved
      // R4.2: the clinic PC (Aangan) leaves a locked paper for a patient. No sign-in: it holds only locked bytes, which
      // nobody can open without the key in the clinic's QR. It must carry X-Abhilekh-Handover (a cross-site form cannot).
      if (req.method === 'POST' && path === '/api/handover') {
        if (req.headers['x-abhilekh-handover'] !== '1') return send(res, 400, { error: 'Bad request.' });
        const [code, out] = handover.put(await readRaw(req, HANDOVER_MAX), ip);
        return send(res, code, code === 201 ? { ...out, link: 'https://app.abhilekh.org/?r=' + out.id } : out);
      }
      // R4.3: the clinic desk (Aangan) asks for a check-in and later asks whether the patient shared. No sign-in: the ask
      // holds only the clinic's name, and the answer needs the desk's own secret. Both carry X-Abhilekh-Checkin.
      if (req.method === 'POST' && path === '/api/checkin') {
        if (req.headers['x-abhilekh-checkin'] !== '1') return send(res, 400, { error: 'Bad request.' });
        const [code, out] = checkin.start(await readJson(req, 2000), ip);
        return send(res, code, code === 201 ? { ...out, link: 'https://app.abhilekh.org/?c=' + out.id } : out);
      }
      const dm = path.match(/^\/api\/checkin\/([a-z2-9]{20})\/desk$/);
      if (req.method === 'GET' && dm) {
        if (req.headers['x-abhilekh-checkin'] !== '1') return send(res, 400, { error: 'Bad request.' });
        const shareState = id => { const s = store.shares.find(x => x.id === id); return s ? { state: stateOf(s), expires: s.expires } : { state: 'gone' }; };
        const [code, out] = checkin.desk(dm[1], req.headers['x-abhilekh-checkin-secret'], shareState);
        return send(res, code, out);
      }
      // R4.4 SMART Health Links: a health app or system that holds the link asks for the locked files with the passcode.
      // Any app may ask (CORS), and it gets only locked files: the key is in the link, not here.
      if (path === '/shl' && req.method === 'GET') return file(res, 'shl.html');
      const lm = path.match(/^\/shl\/([A-Za-z0-9_-]{43})$/), lf = path.match(/^\/shl\/f\/([A-Za-z0-9_-]{43})$/);
      if (lm || lf) {
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' };
        if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
        const reply = (code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { ...cors, 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
        if (lm && req.method === 'POST') {
          if (!store.shl.some(x => x.id === lm[1]) && tooManyMisses(ip)) return reply(429, { error: 'Too many tries.' });
          const [code, out] = shl.manifest(lm[1], await readJson(req, 2000));
          return reply(code, out);
        }
        if (lf && req.method === 'GET') { const j = shl.file(lf[1]); return j ? reply(200, j, 'application/jose') : reply(404, { error: 'This file address has ended.' }); }
        return reply(405, { error: 'Bad request.' });
      }
      if (await auth.route(req, res, path, { ip, send, readJson })) return;

      // --- patient side: signed in only. Each account sees only its own people and papers. ---
      const cur = path.startsWith('/api/') && !path.startsWith('/api/s/') ? auth.current(req) : null;
      if (path.startsWith('/api/') && !path.startsWith('/api/s/') && !cur) return send(res, 401, { error: 'Sign in first.' });
      const mineOnly = s => s.ownerId === cur.account.id;
      const sampleDocs = () => record.docs.map(d => ({ ...JSON.parse(JSON.stringify(d)), origin: 'sample' }));
      const acct = () => (store.records[cur.account.id] = store.records[cur.account.id] || { people: [{ id: pid(), name: '', docs: seedSample ? sampleDocs() : [], papers: [] }] }); // seedSample: tests only
      const mine = () => { const r = acct(); return r.people.find(p => p.id === cur.session.personId) || r.people[0]; }; // the person in view on this session
      const forPerson = s => mineOnly(s) && (s.personId ? s.personId === mine().id : mine() === acct().people[0]); // shares made before M1 belong to the first person
      const paperOut = p => ({ id: p.id, sha256: p.sha256, mime: p.mime, bytes: p.bytes, added: p.added, status: p.status, retriesLeft: p.status === 'failed' ? Math.max(0, RETRIES - (p.retries || 0)) : undefined, reading: p.reading ? { ...p.reading, usd: undefined } : null, from: p.from || null });
      // My details (decided 26 Nov 2026): identity only, as the patient typed it. Date of birth only, never an age (the
      // owner's decision: no age is typed and none is computed). Never reconciled with an age a paper prints.
      const detailsOf = r => { const d = r.details || {}; return { dob: d.dob || null, calendar: d.calendar || null, sex: d.sex || null, updated: d.updated || null }; };
      const hasDetails = r => { const d = detailsOf(r); return !!(d.dob || d.sex); };
      // Family home (R1): when this person's newest paper was added (photo taken in, or checked). Never a date read from a paper.
      const lastAdded = p => [...p.papers.map(x => x.added), ...p.docs.map(x => x.confirmedAt)].filter(Boolean).sort().at(-1) || null;
      // Family home (R1.6): the date printed on this person's newest paper, exactly as typed from it. SAMPLE pages do not count.
      const lastPaperDate = p => FIND.newestDate(p.docs.filter(d => (d.origin || 'sample') !== 'sample').map(d => ({ date: d.date_as_written })), new Date(now()).getFullYear(), BSM);
      const abroadState = f => now() >= Date.parse(f.until) ? 'ended' : f.viewerId ? 'live' : f.codeUntil > now() ? 'waiting' : 'unused';
      const abroadOf = r => store.abroad.filter(f => f.ownerId === cur.account.id && f.personId === r.id).map(f => ({ id: f.id, name: f.name, docs: f.docs, days: f.days, created: f.created, until: f.until, state: abroadState(f), opens: (f.opens || []).slice(-20).reverse() }));
      const summary = () => { const r = mine(); return { label: r.name, person: r.id, people: acct().people.map(p => ({ id: p.id, name: p.name, papers: p.docs.length + p.papers.length, lastAdded: lastAdded(p), lastPaperDate: lastPaperDate(p) })), docs: r.docs.map(docOut).reverse(), papers: r.papers.map(paperOut).reverse(), stated: { allergies: (r.stated && r.stated.allergies) || [] }, details: detailsOf(r), emergency: r.emergency || null, abroad: abroadOf(r), looking: store.abroad.filter(f => f.viewerId === cur.account.id && abroadState(f) === 'live').length, voice: VOICE, photos: photos || testMode, testMode, minutes: ALLOWED_MINUTES, help: { whatsapp: helpWhatsapp } }; };
      if (req.method === 'GET' && path === '/api/record') return send(res, 200, summary());
      if (req.method === 'POST' && path === '/api/record/sample') { // copy the invented SAMPLE papers into THIS account only; asking twice adds nothing
        const r = mine();
        for (const d of record.docs) if (!r.docs.some(x => x.id === d.id)) r.docs.push({ ...JSON.parse(JSON.stringify(d)), origin: 'sample' });
        save(); return send(res, 200, summary());
      }
      if (req.method === 'POST' && path === '/api/record/label') {
        const b = await readJson(req);
        mine().name = String(b.label || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        save(); return send(res, 200, summary());
      }
      // Emergency card (R2.5): the patient picks what it shows, from checked papers only (plus allergies she told and a
      // contact she types). Only references are kept: the card always shows the line exactly as the checked paper has it.
      // It opens no record: there is no link or QR on it. The patient can save it as a picture for the lock screen (R3).
      if (req.method === 'POST' && path === '/api/emergency') {
        const b = await readJson(req), r = mine();
        if (b.clear === true) { delete r.emergency; save(); return send(res, 200, summary()); }
        const line = (x, kind) => { if (!x || typeof x !== 'object') return null; const d = r.docs.find(d => d.id === x.doc); const list = d && (kind === 'r' ? d.results : d.medicines); const i = Number(x.i); return list && Number.isInteger(i) && list[i] ? { doc: d.id, i } : undefined; };
        const blood = line(b.blood, 'r');
        if (blood === undefined) return send(res, 400, { error: 'Choose a line from a checked paper.' });
        if (blood && !FIND.isBloodGroup(r.docs.find(d => d.id === blood.doc).results[blood.i].test)) return send(res, 400, { error: 'That line is not a blood group.' });
        const meds = (Array.isArray(b.medicines) ? b.medicines : []).slice(0, 20).map(x => line(x, 'm'));
        if (meds.includes(undefined) || meds.includes(null)) return send(res, 400, { error: 'Choose a line from a checked paper.' });
        const clean = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
        const contact = { name: clean(b.contact && b.contact.name, 40), phone: clean(b.contact && b.contact.phone, 20) };
        if (contact.phone && !/^\+?[0-9 ()-]{6,20}$/.test(contact.phone)) return send(res, 400, { error: 'Type the phone number with digits only.' });
        r.emergency = { name: b.name === true, blood, allergies: b.allergies === true, medicines: meds, contact, updated: new Date(now()).toISOString() };
        save(); return send(res, 200, summary());
      }
      // --- family: one account, several people. Adding needs no PIN (a new record is empty); changing who is in view does. ---
      if (req.method === 'POST' && path === '/api/people') {
        const b = await readJson(req);
        const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!name) return send(res, 400, { error: 'Type a name for this person.' });
        if (acct().people.length >= MAX_PEOPLE) return send(res, 400, { error: 'One account can hold up to 6 people.' });
        const p = { id: pid(), name, docs: [], papers: [] };
        acct().people.push(p); cur.session.personId = p.id; save();
        return send(res, 201, summary());
      }
      if (req.method === 'POST' && path === '/api/people/switch') {
        const b = await readJson(req);
        const p = acct().people.find(x => x.id === b.person);
        if (!p) return send(res, 404, { error: 'No such person.' });
        if (p === mine()) return send(res, 200, summary());
        const pin = auth.confirm(cur.account, b);
        if (!pin.ok) return send(res, pin.status, pin);
        cur.session.personId = p.id; save();
        return send(res, 200, summary());
      }
      // --- photos: the original is kept exactly as sent; nothing is read or shared yet ---
      // The photo itself: kept exactly as sent. R3.1: a photo taken with no signal waits on the phone and is sent later; the
      // phone sends the SHA-256 it made, and the photo is refused if what arrived is not the same.
      const takePhoto = async r => {
        if (!(photos || testMode)) return [403, { error: 'Adding photos is not switched on yet.' }];
        if (req.headers['x-abhilekh-upload'] !== '1') return [400, { error: 'Bad request.' }]; // a cross-site form cannot set this header
        const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        // R4.2: a page the patient accepted from a clinic ("Waiting for you") says which clinic, and may be a PDF.
        const hid = String(req.headers['x-abhilekh-from'] || '');
        const fromClinic = hid ? handover.mayAdd(hid, cur.account.id) : false;
        if (hid && !fromClinic) return [410, { error: 'This has ended. Ask the clinic to show the QR again.' }];
        // A paper from a clinic goes to one person only: the one its first page went to (an interrupted Add, then a switch
        // of person and a retry, must not split it between two people).
        const boundTo = fromClinic ? handover.bindTo(hid, cur.account.id, r.id) : null;
        if (boundTo) { const to = acct().people.find(p => p.id === boundTo);
          return [409, { error: 'This paper is being added to the papers of ' + ((to && to.name) || 'another person') + '. The rest goes there too.', person: boundTo, name: (to && to.name) || '' }]; }
        if (!EXT[mime] && !(fromClinic && mime === 'application/pdf')) return [415, { error: 'Send a photo (JPEG, PNG, WebP or HEIC).' }];
        const buf = await readRaw(req, MAX_PHOTO);
        if (!buf) return [413, { error: 'This photo is larger than 15 MB.' }];
        if (buf.length < 100) return [400, { error: 'This photo is empty.' }];
        const sha256 = createHash('sha256').update(buf).digest('hex');
        const said = String(req.headers['x-abhilekh-sha256'] || '').toLowerCase();
        if (said && said !== sha256) return [422, { error: 'The photo changed on the way. Nothing was added. It will be sent again.' }];
        if (r.papers.some(x => x.sha256 === sha256)) return [200, { already: true }]; // the same photo twice: kept once
        let ref;
        try { ref = await keep.put(sha256, mime, buf); } catch (e) { console.error('Original not kept: ' + e.message); return [503, { error: 'The photo could not be kept just now. Nothing was added. Try again in a minute.' }]; }
        const paper = { id: pid(), sha256, mime, bytes: buf.length, ref, added: new Date(now()).toISOString(), status: mime === 'application/pdf' ? 'kept' : 'waiting' };
        if (fromClinic) { let clinic = ''; try { clinic = decodeURIComponent(String(req.headers['x-abhilekh-from-clinic'] || '')); } catch (e) {}
          const day = String(req.headers['x-abhilekh-from-date'] || ''); // the date the clinic gave for the paper, if any
          paper.from = { clinic: clinic.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120) || null, via: 'Aangan', accepted: paper.added,
            ...(/^\d{4}-\d{2}-\d{2}$/.test(day) ? { date: day } : {}) }; }
        r.papers.push(paper);
        save(); if (reading && paper.status === 'waiting') reading.enqueue(paper.id); return [201, { sha256 }]; // a PDF is kept as sent; the readers read photos only
      };
      // R4.2: the patient's phone fetches the locked paper (it opens it with the key from the QR) and, once the patient has
      // chosen "Add to my papers" or "Not mine", says it is done, which removes the locked copy at once.
      const hm = path.match(/^\/api\/handover\/([a-z2-9]{20})(\/done)?$/);
      if (req.method === 'GET' && hm && !hm[2]) {
        const [code, out] = handover.get(hm[1], cur.account.id);
        if (code !== 200) return send(res, code, out);
        res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': out.length, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
        return res.end(out);
      }
      if (req.method === 'POST' && hm && hm[2]) { const [code, out] = handover.done(hm[1], cur.account.id); return send(res, code, out); }
      if (req.method === 'POST' && path === '/api/papers') {
        // R3.1: a photo queued on the phone names the person it was taken for. Adding needs no PIN, so it goes to that person.
        const who = req.headers['x-abhilekh-person'];
        const r = who ? acct().people.find(p => p.id === String(who)) : mine();
        if (!r) return send(res, 404, { error: 'This photo was taken for someone who is not on this account.' });
        const [code, out] = await takePhoto(r);
        return send(res, code, code >= 300 ? out : { ...summary(), ...out });
      }
      // --- Family abroad (R3.5). The patient picks one family member, the checked papers they may see, and for how long
      // (30, 90 or 365 days), and confirms with their PIN. A one-time code, good for 24 hours, joins it to the family
      // member's own Abhilekh account. They can only look: the chosen papers exactly as printed, under a watermark with
      // their name, with no download. Every open is logged for the patient. The patient removes them at once, with no PIN.
      // A paper checked later is not added unless the patient adds it.
      const pickDocs = b => (Array.isArray(b.docs) ? [...new Set(b.docs.map(String))] : []).filter(id => mine().docs.some(d => d.id === id));
      if (req.method === 'POST' && path === '/api/abroad/invite') {
        const b = await readJson(req);
        const pin = auth.confirm(cur.account, b);
        if (!pin.ok) return send(res, pin.status, pin);
        const hold = auth.holdUntil(cur.account);
        if (hold) return send(res, 403, { error: 'New shares are paused until ' + new Date(hold).toISOString() + ', 24 hours after your PIN was reset with a new code. You can still stop shares.', sharesPausedUntil: new Date(hold).toISOString() });
        const r = mine();
        const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!name) return send(res, 400, { error: 'Type the name of the family member.' });
        const docs = pickDocs(b);
        if (!docs.length) return send(res, 400, { error: 'Choose at least one checked paper.' });
        const days = Number(b.days);
        if (!ABROAD_DAYS.includes(days)) return send(res, 400, { error: 'Choose 30, 90 or 365 days.' });
        if (store.abroad.filter(f => f.ownerId === cur.account.id && f.personId === r.id && abroadState(f) !== 'ended').length >= ABROAD_MAX) return send(res, 400, { error: 'Up to 5 family members can look at one person’s papers.' });
        const code = Array.from(randomBytes(8), x => ALPHABET[x % 31]).join(''), t = now();
        store.abroad.push({ id: 'f' + randomBytes(6).toString('hex'), ownerId: cur.account.id, personId: r.id, name, docs, days, created: new Date(t).toISOString(),
          until: new Date(t + days * 86400000).toISOString(), viewerId: null, codeHash: createHash('sha256').update(code).digest('hex'), codeUntil: t + INVITE_MS, opens: [] });
        save(); return send(res, 201, { code, expires: new Date(t + INVITE_MS).toISOString(), record: summary() });
      }
      let mp = path.match(/^\/api\/abroad\/(f[0-9a-f]+)\/(remove|papers)$/);
      if (req.method === 'POST' && mp) {
        const f = store.abroad.find(x => x.id === mp[1] && x.ownerId === cur.account.id && x.personId === mine().id);
        if (!f) return send(res, 404, { error: 'No such family member.' });
        if (mp[2] === 'remove') { store.abroad = store.abroad.filter(x => x !== f); save(); return send(res, 200, summary()); } // no PIN: it only removes access
        const b = await readJson(req);
        const pin = auth.confirm(cur.account, b);
        if (!pin.ok) return send(res, pin.status, pin);
        const docs = pickDocs(b);
        if (!docs.length) return send(res, 400, { error: 'Choose at least one checked paper.' });
        f.docs = docs; save(); return send(res, 200, summary());
      }
      const lookingOut = () => store.abroad.filter(f => f.viewerId === cur.account.id && abroadState(f) === 'live').map(f => {
        const p = ((store.records[f.ownerId] || { people: [] }).people).find(x => x.id === f.personId);
        return p ? { id: f.id, person: p.name || '', until: f.until, papers: f.docs.filter(id => p.docs.some(d => d.id === id)).length } : null;
      }).filter(Boolean);
      if (req.method === 'GET' && path === '/api/looking') return send(res, 200, { looking: lookingOut() });
      if (req.method === 'POST' && path === '/api/looking/join') {
        const b = await readJson(req);
        const hash = createHash('sha256').update(String(b.code || '').toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex');
        const f = store.abroad.find(x => x.codeHash === hash && !x.viewerId && x.codeUntil > now() && abroadState(x) !== 'ended');
        if (!f) { if (tooManyMisses(ip)) return send(res, 429, { error: 'Too many tries.' }); return send(res, 400, { error: 'This code does not work. Ask for a new one.' }); }
        if (f.ownerId === cur.account.id) return send(res, 400, { error: 'This code is for the family member’s own Abhilekh account.' });
        f.viewerId = cur.account.id; delete f.codeHash; save();
        return send(res, 201, { looking: lookingOut() });
      }
      mp = path.match(/^\/api\/looking\/(f[0-9a-f]+)(?:\/(leave)|\/original\/(d[0-9a-f]+))?$/);
      if (mp) {
        const f = store.abroad.find(x => x.id === mp[1] && x.viewerId === cur.account.id);
        if (req.method === 'POST' && mp[2] === 'leave') { if (f) { store.abroad = store.abroad.filter(x => x !== f); save(); } return send(res, 200, { looking: lookingOut() }); }
        const p = f && ((store.records[f.ownerId] || { people: [] }).people).find(x => x.id === f.personId);
        if (req.method !== 'GET' || !f || !p || abroadState(f) !== 'live') return send(res, 410, { error: 'This access has ended.' });
        const seen = what => { f.opens = [...(f.opens || []), { at: new Date(now()).toISOString(), what }].slice(-200); save(); };
        if (mp[3]) { // the whole original photo of a chosen paper (the page lays the watermark over it)
          const doc = f.docs.includes(mp[3]) && p.docs.find(d => d.id === mp[3]);
          const paper = doc && p.papers.find(x => x.id === doc.paperId);
          if (!paper) return send(res, 404, { error: 'not found' });
          let buf; try { buf = await keep.get(paper.ref); } catch (e) { return send(res, 503, { error: 'The original could not be fetched just now.' }); }
          if (createHash('sha256').update(buf).digest('hex') !== paper.sha256) return send(res, 500, { error: 'This original does not match what was kept.' });
          seen('original');
          res.writeHead(200, { 'content-type': paper.mime, 'content-length': buf.length, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline', 'referrer-policy': 'no-referrer' });
          return res.end(buf);
        }
        seen('papers');
        const docs = f.docs.map(id => p.docs.find(d => d.id === id)).filter(Boolean).map(d => { const o = docOut(d); return { ...o, photo: o.origin === 'photo' && !!d.paperId, results: o.results.map(({ crop, ...x }) => x), medicines: o.medicines.map(({ crop, ...x }) => x) }; });
        return send(res, 200, { person: p.name || '', viewer: f.name, until: f.until, docs });
      }
      mp = path.match(/^\/api\/papers\/(p[0-9a-f]+)\/original$/);
      if (req.method === 'GET' && mp) {
        const p = mine().papers.find(x => x.id === mp[1]); // only the person in view, on their own account
        if (!p) return send(res, 404, { error: 'No such paper.' });
        let buf;
        try { buf = await keep.get(p.ref); } catch (e) { console.error('Original not read: ' + e.message); return send(res, 503, { error: 'The original could not be fetched just now.' }); }
        if (createHash('sha256').update(buf).digest('hex') !== p.sha256) { console.error('Original changed: ' + p.id); return send(res, 500, { error: 'This original does not match what was kept.' }); }
        res.writeHead(200, { 'content-type': p.mime, 'content-length': buf.length, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline', 'referrer-policy': 'no-referrer' });
        return res.end(buf);
      }
      // One line of a checked paper, cut from the photo when it was checked (R1: values as items). The person in view only.
      mp = path.match(/^\/api\/docs\/([A-Za-z0-9_-]{1,40})\/crop\/(r|m)\/(\d{1,3})$/);
      if (req.method === 'GET' && mp) {
        const d = mine().docs.find(x => x.id === mp[1]);
        const line = d && (mp[2] === 'r' ? d.results : (d.medicines || []))[+mp[3]];
        const im = line && typeof line.img === 'string' && line.img.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
        if (!im) return send(res, 404, { error: 'No such paper.' });
        const buf = Buffer.from(im[1], 'base64');
        res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': buf.length, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline', 'referrer-policy': 'no-referrer' });
        return res.end(buf);
      }
      // --- Download my record (decided 26 Nov 2026; no PIN, owner's decision): the patient's own copy of the person in
      // view (opening another person's papers already asks for the PIN). Exactly
      // what the record holds, word for word: checked papers (and SAMPLE pages, labelled), papers not checked yet (photo
      // only), and allergies told by the patient (labelled). Nothing derived is added (no register details, no crops).
      // The phone turns it into a PDF ("Save as PDF") so Nepali script prints correctly; every page carries the stamp.
      if (req.method === 'POST' && path === '/api/record/export') {
        const r = mine(), made = new Date(now()).toISOString();
        const photo = id => { const p = r.papers.find(x => x.id === id); return p ? { paper: p.id, sha256: p.sha256, mime: p.mime } : null; };
        const checked = r.docs.map(d => ({
          kind: d.origin === 'photo' ? 'checked' : 'sample', title: d.title || null, facility: d.facility || null, clinician: d.clinician || null,
          date_as_written: d.date_as_written || null, confirmed_at: d.confirmedAt || null,
          results: (d.results || []).map(x => ({ test: x.test ?? null, value: x.value ?? null, unit: x.unit ?? null, range: x.range ?? null, flag: x.flag ?? null })),
          medicines: (d.medicines || []).map(m => ({ as_written: m.as_written ?? null, dose: m.dose ?? null, duration: m.duration ?? null })),
          photo: d.paperId ? photo(d.paperId) : null }));
        const unchecked = r.papers.filter(p => p.status !== 'confirmed').map(p => ({ kind: 'not_checked', status: p.status, added: p.added, photo: { paper: p.id, sha256: p.sha256, mime: p.mime } }));
        return send(res, 200, {
          format: 'abhilekh.export.v1', made_at: made,
          stamp: 'Copy made by the patient on ' + made.slice(0, 10) + ' · from Abhilekh · Not institution-verified',
          person: { name: r.name || null },
          details_told: hasDetails(r) ? { ...detailsOf(r), source: 'Told by the patient · not from a paper' } : null,
          allergies_told: ((r.stated && r.stated.allergies) || []).map(({ substance, reaction, added }) => ({ substance, reaction, added, source: 'Told by the patient · not from a paper' })),
          papers: [...checked, ...unchecked] });
      }

      // --- My details (decided 26 Nov 2026): date of birth as picked (BS or AD, YYYY-MM-DD) and sex. No age. No PIN (like adding an allergy). Sending both empty clears them.
      if (req.method === 'POST' && path === '/api/person/details') {
        const b = await readJson(req);
        const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
        const dob = clean(b.dob, 30), calendar = clean(b.calendar, 2).toUpperCase(), sex = clean(b.sex, 10).toLowerCase();
        if (dob && !['BS', 'AD'].includes(calendar)) return send(res, 400, { error: 'Choose BS or AD for the date of birth.' });
        if (dob && !checkDob(dob, calendar, new Date(now()))) return send(res, 400, { error: 'Choose the year, month and day of your date of birth.' });
        if (sex && !['female', 'male', 'other'].includes(sex)) return send(res, 400, { error: 'Bad request.' });
        const r = mine();
        r.details = dob || sex ? { dob: dob || null, calendar: dob ? calendar : null, sex: sex || null, updated: new Date(now()).toISOString() } : undefined;
        save(); return send(res, 200, summary());
      }

      // --- Told by the patient (decided 26 Nov 2026): allergies only. Kept apart from what papers say, shown everywhere as
      // "Told by the patient · not from a paper". Stored as typed; Abhilekh adds nothing (no severity, no drug matching, no
      // warning). Adding needs no PIN, like adding a paper; removing needs the PIN, like deleting a paper.
      if (req.method === 'POST' && path === '/api/stated/allergies') {
        const b = await readJson(req);
        const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
        const substance = clean(b.substance, 80), reaction = clean(b.reaction, 160);
        if (!substance) return send(res, 400, { error: 'Type what you are allergic to.' });
        const r = mine(); r.stated = r.stated || { allergies: [] };
        if (r.stated.allergies.length >= 30) return send(res, 400, { error: 'Up to 30 allergies can be added.' });
        r.stated.allergies.push({ id: 'a' + randomBytes(6).toString('hex'), substance, reaction: reaction || null, added: new Date(now()).toISOString() });
        save();
        return send(res, 201, summary());
      }
      mp = path.match(/^\/api\/stated\/allergies\/(a[0-9a-f]+)\/delete$/);
      if (req.method === 'POST' && mp) {
        const b = await readJson(req);
        const ok = auth.confirm(cur.account, b);
        if (!ok.ok) return send(res, ok.status, ok);
        const r = mine(), list = (r.stated && r.stated.allergies) || [];
        if (!list.some(a => a.id === mp[1])) return send(res, 404, { error: 'No such allergy.' });
        r.stated.allergies = list.filter(a => a.id !== mp[1]);
        save();
        return send(res, 200, summary());
      }

      // --- Deleting (decided 26 Nov 2026). The patient deletes a paper or her whole account, confirmed with her PIN or
      // fingerprint/face. Gone at once from the app, and from store-live.json in Google Drive within a minute; the photo
      // is deleted in the shared drive (or put in its trash, which Google empties after 30 days); dated snapshots older
      // than 30 days are removed (backup.mjs). So every copy is gone within 30 days. Nothing is kept about what it was.
      const refUsed = ref => Object.values(store.records).some(r => (r.people || []).some(p => (p.papers || []).some(x => x.ref === ref)));
      const dropShares = ids => {
        if (!ids.size) return;
        for (const s of store.shares.filter(mineOnly)) s.docs = s.docs.filter(d => !ids.has(d));
        store.shares = store.shares.filter(s => !(mineOnly(s) && !s.docs.length)); // a share with nothing left in it goes too
        shl.dropDocs(cur.account.id, ids); // a SMART Health Link that held a deleted paper goes too
      };
      const removePhoto = async ref => {
        if (!ref || refUsed(ref)) return 'kept';
        try { return await keep.remove(ref); } catch (e) { console.error('Original not removed: ' + e.message); return 'failed'; }
      };
      async function dropPaper(r, p) {
        const gone = new Set(r.docs.filter(d => d.paperId === p.id).map(d => d.id));
        r.docs = r.docs.filter(d => d.paperId !== p.id);
        r.papers = r.papers.filter(x => x !== p);
        dropShares(gone);
        return removePhoto(p.ref);
      }
      mp = path.match(/^\/api\/(papers|docs)\/([A-Za-z0-9_-]{1,40})\/delete$/);
      if (req.method === 'POST' && mp) {
        const b = await readJson(req);
        const ok = auth.confirm(cur.account, b);
        if (!ok.ok) return send(res, ok.status, ok);
        const r = mine();
        const doc = mp[1] === 'docs' ? r.docs.find(d => d.id === mp[2]) : null;
        const p = mp[1] === 'papers' ? r.papers.find(x => x.id === mp[2]) : doc?.paperId ? r.papers.find(x => x.id === doc.paperId) : null;
        if (!p && !doc) return send(res, 404, { error: 'No such paper.' });
        let photo = 'none';
        if (p) photo = await dropPaper(r, p);
        else { r.docs = r.docs.filter(d => d !== doc); dropShares(new Set([doc.id])); } // an entry with no photo (a SAMPLE page)
        save();
        return send(res, 200, { ...summary(), deleted: true, photo });
      }
      // Volunteer setup (R3.2): the number from the printed sheet, sent once by the new account itself, on the day it is made.
      if (req.method === 'POST' && path === '/api/setup-by') {
        const b = await readJson(req);
        const code = String(b.v || '').toUpperCase().replace(/[^V0-9]/g, '').replace(/^V?0*(\d{1,4})$/, (_, n) => 'V-' + n.padStart(3, '0'));
        const v = store.volunteers.find(x => x.code === code);
        if (!v) return send(res, 400, { error: 'This volunteer number is not known.' });
        if (store.setups[cur.account.id]) return send(res, 200, { setUpWith: store.setups[cur.account.id].v });
        if (now() - cur.account.created > SETUP_MS) return send(res, 400, { error: 'A volunteer number can be added only on the day the account is made.' });
        store.setups[cur.account.id] = { v: v.code, at: new Date(now()).toISOString() }; save();
        return send(res, 201, { setUpWith: v.code });
      }
      if (path === '/api/admin' || path.startsWith('/api/admin/')) {
        if (!adminKeys.has(cur.account.key)) return send(res, 403, { error: 'This page is only for the Abhilekh team.' });
        if (req.method === 'GET' && path === '/api/admin') return send(res, 200, volunteerReport());
        if (req.method === 'POST' && path === '/api/admin/volunteers') {
          const b = await readJson(req);
          const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
          if (!name) return send(res, 400, { error: 'Type the volunteer’s name.' });
          const code = 'V-' + String(store.volunteers.length + 1).padStart(3, '0');
          store.volunteers.push({ code, name, created: new Date(now()).toISOString() }); save();
          return send(res, 201, volunteerReport());
        }
        return send(res, 404, { error: 'not found' });
      }
      if (req.method === 'POST' && path === '/api/account/delete') {
        const b = await readJson(req);
        if (b.confirm !== 'DELETE') return send(res, 400, { error: 'Type DELETE to confirm.' });
        const ok = auth.confirm(cur.account, b);
        if (!ok.ok) return send(res, ok.status, ok);
        const rec = store.records[cur.account.id] || { people: [] };
        const refs = rec.people.flatMap(p => (p.papers || []).map(x => x.ref)).filter(Boolean);
        delete store.records[cur.account.id];
        if (store.notices) delete store.notices[cur.account.id];
        store.shares = store.shares.filter(s => s.ownerId !== cur.account.id);
        shl.dropOwner(cur.account.id);
        store.abroad = store.abroad.filter(f => f.ownerId !== cur.account.id && f.viewerId !== cur.account.id);
        delete store.setups[cur.account.id];
        const photos = { deleted: 0, trashed: 0, failed: 0, kept: 0 };
        for (const ref of refs) photos[await removePhoto(ref)]++;
        auth.removeAccount(res, cur.account); // saves; clears the sign-in cookies
        return send(res, 200, { deleted: true, photos });
      }

      // --- Spec v1.0 record (data only; the screens come later). The person in view, on their own account. ---
      // GET  /api/papers/:id/model   the copy per path (agreement, pre-fill, state), what blocks it, and its items once clear
      // POST /api/papers/:id/events  { events: [{ path, action, value?, bulk? }] } appended to the paper's log, all or none
      mp = path.match(/^\/api\/papers\/(p[0-9a-f]+)\/(model|events)$/);
      if (mp) {
        if (!model) return send(res, 503, { error: 'The record rules are not deployed yet.' });
        const p = mine().papers.find(x => x.id === mp[1]);
        if (!p) return send(res, 404, { error: 'No such paper.' });
        const view = () => ({ paper: p.id, status: p.status, model: 'abhilekh.record.v1', copy_at: p.reading?.at || null,
          fields: Object.values(model.current(p)), gate: model.gateOf(p), items: model.itemsOf(p), log: (p.log || []).length });
        if (req.method === 'GET' && mp[2] === 'model') return send(res, 200, view());
        if (req.method === 'POST' && mp[2] === 'events') {
          if (!p.reading?.copy) return send(res, 409, { error: 'This paper has no full copy yet.' });
          const b = await readJson(req, 200000);
          if (!Array.isArray(b.events) || !b.events.length || b.events.length > 2000) return send(res, 400, { error: 'Send a list of events.' });
          try { model.append(p, b.events, { kind: 'patient', person: mine().id }); }
          catch (e) { return send(res, e.status || 400, { error: e.status ? e.message : 'Bad request.' }); }
          save();
          return send(res, 200, view());
        }
        return send(res, 405, { error: 'Not allowed.' });
      }
      // --- M3: the patient checks what the readers found against the paper, then adds it to the record ---
      // Rules (PRD v2.1, date changed 25 Nov 2026): the date is filled in only when both readers agree and then needs its own tick, otherwise typed; a value with a decimal point needs its own tick; an Unresolved field is
      // typed from the paper or left Unresolved. Nothing reaches a doctor until this is done. The server checks the same.
      // A paper the readers could not read (16 Dec 2026): the patient can ask for it to be read again, at most twice,
      // since each reading costs money. The original is the same; nothing else changes.
      mp = path.match(/^\/api\/papers\/(p[0-9a-f]+)\/retry$/);
      if (req.method === 'POST' && mp) {
        const r = mine(), p = r.papers.find(x => x.id === mp[1]);
        if (!p) return send(res, 404, { error: 'No such paper.' });
        if (p.status !== 'failed') return send(res, 409, { error: 'This paper is not waiting to be read again.' });
        if (!reading) return send(res, 503, { error: 'Reading is not switched on yet. Try again later.' });
        if ((p.retries || 0) >= RETRIES) return send(res, 409, { error: 'This paper was already read again twice. Take a clearer photo and add it again.' });
        p.retries = (p.retries || 0) + 1; p.status = 'waiting'; delete p.error; save();
        reading.enqueue(p.id);
        return send(res, 200, summary());
      }
      mp = path.match(/^\/api\/papers\/(p[0-9a-f]+)\/confirm$/);
      if (req.method === 'POST' && mp) {
        const r = mine(), p = r.papers.find(x => x.id === mp[1]);
        if (!p) return send(res, 404, { error: 'No such paper.' });
        if (p.status !== 'ready' || !p.reading) return send(res, 409, { error: 'This paper is not ready to check yet.' });
        const b = await readJson(req, 200000);
        const str = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
        const rd = p.reading, UN = 'Unresolved. Original document available.';
        // the date: filled in only when both readers agreed, and then the patient ticks it herself; otherwise she types it
        const sentDate = b.date && typeof b.date === 'object' ? b.date : { value: b.date, ok: false };
        const date = str(sentDate.value, 40);
        // A paper with no date (16 Dec 2026): she ticks "No date on the paper". Only when the readers did not both read a
        // date: if both read one, she checks it against the paper or types what is printed.
        const noDate = !date && sentDate.none === true && !(rd.date && rd.date.state === 'confirm');
        if (!date && !noDate) return send(res, 400, { error: 'Type the date exactly as it is printed on the paper.' });
        if (!noDate && rd.date && rd.date.state === 'confirm' && !sentDate.ok) return send(res, 400, { error: 'Check the date against the paper.' });
        // each submitted field: { value, ok } where ok = the patient ticked "Matches the paper" (or typed it) or chose to leave it Unresolved
        const sameText = (v, from) => !!v && !!from && [from.text, from.a].some(t => t && loose(t) === loose(v)); // what she confirmed is what the readers found
        const take = (sent, from, label) => {
          if (sent?.none) return ''; // "Not written on the paper"
          const v = str(sent?.value), keep = !!sent?.unresolved;
          if (from && from.state === 'confirm' && !sent?.ok && !keep) throw Object.assign(new Error('Check ' + label + ' against the paper.'), { status: 400 });
          if (from && from.state === 'unresolved' && !v && !keep) throw Object.assign(new Error('Type ' + label + ' from the paper, or leave it Unresolved.'), { status: 400 });
          return keep && !v ? UN : v;
        };
        let results, medicines;
        try {
          const R = Array.isArray(b.results) ? b.results : [], M = Array.isArray(b.medicines) ? b.medicines : [];
          if (R.length !== rd.results.length || M.length !== rd.medicines.length) return send(res, 400, { error: 'Bad request.' });
          results = rd.results.map((x, i) => R[i]?.removed ? null : ({ test: take(R[i].test, x.test, 'the test name'), value: take(R[i].value, x.value, 'the value of ' + (x.test.text || x.test.a || 'a test')), unit: take(R[i].unit, x.unit, 'the unit'), range: take(R[i].range, x.range, 'the printed range'), flag: take(R[i].flag, x.flag, 'the printed flag'), box: x.vregion?.box || null })).filter(Boolean);
          medicines = rd.medicines.map((x, i) => { if (M[i]?.removed) return null; const w = take(M[i].as_written, x.as_written, 'the medicine line');
            const reg = register.lookup(w); // looked up again on what the patient confirmed: exact name only
            return { as_written: w, dose: take(M[i].dose, x.dose, 'the dose'), duration: take(M[i].duration, x.duration, 'the duration'), dda: reg ? 'on_register' : x.dda === 'on_register' ? 'not_found' : x.dda, register: reg, box: sameText(w, x.as_written) ? x.region?.box || null : null }; }).filter(Boolean);
        } catch (e) { return send(res, e.status || 400, { error: e.status ? e.message : 'Bad request.' }); }
        // The image is the record: every line links to where it stands on the photo. A line the patient typed differently
        // from what the readers found keeps no link (the region was found for the readers' words, not hers).
        const facility = str(b.facility) || '', clinician = str(b.clinician) || '';
        const heads = [rd.date?.region?.box || null, sameText(facility, rd.facility) ? rd.facility?.region?.box || null : null, sameText(clinician, rd.clinician) ? rd.clinician?.region?.box || null : null];
        const boxes = [...heads, ...results.map(x => x.box), ...medicines.map(x => x.box)];
        let crops = boxes.map(() => null);
        try { crops = cropsOf(await keep.get(p.ref), p.mime, boxes); } catch (e) { console.error('Crops not made: ' + e.message); }
        const cropAt = i => crops[i] ? { img: crops[i] } : {};
        const doc = { id: 'd' + p.id.slice(1), paperId: p.id, origin: 'photo', kind: rd.kind || 'other', title: KIND_TITLE[rd.kind] || 'Paper', facility, clinician, patient: '', date_as_written: date,
          ...(crops[0] ? { date_img: crops[0] } : {}), ...(crops[1] ? { facility_img: crops[1] } : {}), ...(crops[2] ? { clinician_img: crops[2] } : {}),
          results: results.map(({ box, ...x }, i) => ({ ...x, ...cropAt(3 + i) })),
          medicines: medicines.map(({ box, ...x }, i) => ({ ...x, ...cropAt(3 + results.length + i) })), confirmedAt: new Date(now()).toISOString() };
        r.docs = r.docs.filter(d => d.paperId !== p.id); r.docs.push(doc);
        p.status = 'confirmed'; save();
        return send(res, 200, summary());
      }
      if (req.method === 'GET' && path === '/api/shares') return send(res, 200, { shares: store.shares.filter(forPerson).map(publicShare).reverse() });
      // A new share: confirmed with fingerprint, face or PIN, from the patient's own checked papers. Used by the share
      // sheet and by a check-in at a clinic (R4.3), which names the clinic and lasts 15 minutes.
      const makeShare = (b, fixed = {}) => {
        const pin = auth.confirm(cur.account, b);
        if (!pin.ok) return [pin.status, pin];
        const hold = auth.holdUntil(cur.account);
        if (hold) return [403, { error: 'New shares are paused until ' + new Date(hold).toISOString() + ', 24 hours after your PIN was reset with a new code. You can still stop shares.', sharesPausedUntil: new Date(hold).toISOString() }];
        const docs = Array.isArray(b.docs) ? [...new Set(b.docs)].filter(id => mine().docs.some(d => d.id === id)) : [];
        const stated = !!b.stated && !!(mine().stated && mine().stated.allergies.length); // allergies told by the patient, if she chose them
        const details = !!b.details && hasDetails(mine()); // date of birth / age and sex as typed, if she chose them
        if (!docs.length && !stated && !details) return [400, { error: 'Choose at least one report to share.' }];
        const minutes = fixed.minutes || Number(b.minutes);
        if (!(ALLOWED_MINUTES.includes(minutes) || (testMode && minutes === 1))) return [400, { error: 'A share lasts 15 minutes.' }];
        const who = String(fixed.who || b.who || '').slice(0, 80);
        const t = now();
        const s = { id: token(), ownerId: cur.account.id, personId: mine().id, docs, stated, details, who,
          allowClinicSave: b.allowClinicSave === true, created: new Date(t).toISOString(),
          expires: new Date(t + minutes * 60000).toISOString(), minutes, revokedAt: null, log: [] };
        log(s, fixed.note || ('You created this share' + (who ? ' for ' + who : '') + '.'));
        store.shares.push(s); save();
        return [201, s];
      };
      if (req.method === 'POST' && path === '/api/shares') {
        const [code, out] = makeShare(await readJson(req));
        return send(res, code, code === 201 ? publicShare(out) : out);
      }
      // R4.4: the person's checked papers as FHIR R4 and an International Patient Summary (fhir.mjs). Built only from
      // what is checked, with every result, medicine and allergy as printed or as told.
      const fhirOf = (r, b, seed, made) => {
        const docs = b.docs === 'all' ? r.docs.slice() : (Array.isArray(b.docs) ? [...new Set(b.docs)] : []).map(id => r.docs.find(d => d.id === id)).filter(Boolean);
        const input = { seed, made, person: { name: r.name || '', details: b.details && hasDetails(r) ? detailsOf(r) : null }, docs, photos: r.papers || [],
          allergies: b.stated && r.stated ? r.stated.allergies : [] };
        const ips = fhir.summary(input), all = fhir.record(input);
        const bad = [...fhir.problems(ips), ...fhir.problems(all)];
        if (bad.length) { console.error('FHIR not made: ' + bad.join('; ')); return null; }
        return { ips, all, docs };
      };
      // Her own copy, for another app she uses. Nothing leaves except to her own phone.
      if (req.method === 'GET' && path === '/api/fhir') {
        const r = mine(), made = new Date(now()).toISOString();
        const f = fhirOf(r, { docs: 'all', stated: true, details: true }, r.id + '|' + made, made);
        if (!f) return send(res, 500, { error: 'This copy could not be made just now.' });
        res.writeHead(200, { 'content-type': 'application/fhir+json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
          'content-disposition': 'attachment; filename="abhilekh-fhir-' + made.slice(0, 10) + '.json"' });
        return res.end(JSON.stringify({ resourceType: 'Bundle', type: 'collection', timestamp: made, entry: [{ resource: f.ips }, { resource: f.all }] }, null, 1));
      }
      if (req.method === 'GET' && path === '/api/shl') { shl.sweep(); return send(res, 200, { links: shl.list(cur.account.id, mine().id) }); }
      if (req.method === 'POST' && path === '/api/shl') {
        const b = await readJson(req);
        const pin = auth.confirm(cur.account, b);
        if (!pin.ok) return send(res, pin.status, pin);
        const hold = auth.holdUntil(cur.account);
        if (hold) return send(res, 403, { error: 'New shares are paused until ' + new Date(hold).toISOString() + ', 24 hours after your PIN was reset with a new code. You can still stop shares.', sharesPausedUntil: new Date(hold).toISOString() });
        const r = mine();
        const docs = Array.isArray(b.docs) ? [...new Set(b.docs)].filter(id => r.docs.some(d => d.id === id)) : [];
        const stated = !!b.stated && !!(r.stated && r.stated.allergies.length), details = !!b.details && hasDetails(r);
        if (!docs.length && !stated) return send(res, 400, { error: 'Choose at least one report to share.' });
        if (!Object.hasOwn(SHL_CHOICES, b.choice)) return send(res, 400, { error: 'Choose how long the link lasts.' });
        const passcode = String(b.passcode ?? '');
        if (!/^\S{6,32}$/.test(passcode)) return send(res, 400, { error: 'Choose a passcode of 6 to 32 letters or digits, with no spaces.' });
        if (passcode === String(b.pin ?? '')) return send(res, 400, { error: 'Choose a passcode that is not your PIN.' });
        const made = new Date(now()).toISOString();
        const f = fhirOf(r, { docs, stated, details }, randomBytes(16).toString('hex'), made);
        if (!f) return send(res, 500, { error: 'This link could not be made just now.' });
        const out = shl.make({ ownerId: cur.account.id, personId: r.id, docs, stated, details, passcode, choice: b.choice,
          files: [{ contentType: 'application/fhir+json', json: f.ips }, { contentType: 'application/fhir+json', json: f.all }] });
        return send(res, 201, out);
      }
      const lsm = path.match(/^\/api\/shl\/([A-Za-z0-9_-]{43})\/stop$/);
      if (req.method === 'POST' && lsm) { const [code, out] = shl.stop(lsm[1], cur.account.id); return send(res, code, out); } // no PIN: stopping only removes access
      // R4.3 check-in, the patient's side (signed in): which clinic asks; share with it; or "Not now".
      const cm = path.match(/^\/api\/checkin\/([a-z2-9]{20})(\/share|\/decline)?$/);
      if (req.method === 'GET' && cm && !cm[2]) { const [code, out] = checkin.look(cm[1], cur.account.id); return send(res, code, out); }
      if (req.method === 'POST' && cm && cm[2] === '/decline') { const [code, out] = checkin.decline(cm[1], cur.account.id); return send(res, code, out); }
      if (req.method === 'POST' && cm && cm[2] === '/share') {
        const c = checkin.mayAnswer(cm[1], cur.account.id);
        if (!c) return send(res, 410, { error: 'This check-in has ended. Ask the clinic to show the QR again.' });
        const b = await readJson(req);
        const [code, out] = makeShare(b, { minutes: 15, who: c.clinic, note: 'You checked in at ' + c.clinic + ' and created this share for them.' });
        if (code !== 201) return send(res, code, out);
        checkin.shared(c.id, out.id, b.name);
        return send(res, 201, publicShare(out));
      }
      let m = path.match(/^\/api\/shares\/([a-z0-9]+)\/stop$/);
      if (req.method === 'POST' && m) {
        const s = store.shares.find(x => x.id === m[1] && mineOnly(x));
        if (!s) return send(res, 404, { error: 'No such share.' });
        // Stopping needs no PIN: it only removes access, so it must be easy, even in a hurry. (Creating a share still asks.)
        if (stateOf(s) === 'live') { s.revokedAt = new Date(now()).toISOString(); log(s, 'You stopped this share.'); save(); }
        return send(res, 200, publicShare(s));
      }

      // --- doctor side: the ONLY place a record leaves, and only while the share is live ---
      // the whole original photo of a confirmed paper, only while the share is live (the doctor's view lays the watermark over it)
      m = path.match(/^\/api\/s\/([a-z0-9]+)\/original\/(d[0-9a-f]+)$/);
      if (req.method === 'GET' && m) {
        const s = store.shares.find(x => x.id === m[1]);
        if (!s || stateOf(s) !== 'live' || !s.docs.includes(m[2])) return send(res, 410, { error: 'This share is not live.' });
        const ppl = (store.records[s.ownerId] || { people: [] }).people;
        const doc = ppl.flatMap(p => p.docs).find(d => d.id === m[2]);
        const paper = doc && ppl.flatMap(p => p.papers).find(p => p.id === doc.paperId);
        if (!paper) return send(res, 404, { error: 'not found' });
        let buf; try { buf = await keep.get(paper.ref); } catch (e) { return send(res, 503, { error: 'The original could not be fetched just now.' }); }
        if (createHash('sha256').update(buf).digest('hex') !== paper.sha256) return send(res, 500, { error: 'This original does not match what was kept.' });
        log(s, 'The original photo was opened on a doctor\'s phone.'); save();
        res.writeHead(200, { 'content-type': paper.mime, 'content-length': buf.length, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline', 'referrer-policy': 'no-referrer' });
        return res.end(buf);
      }
      // Who looked (R2.6): the doctor's page says every 30 seconds that it is still open; nothing else is sent or kept.
      m = path.match(/^\/api\/s\/([a-z0-9]+)\/seen$/);
      if (req.method === 'POST' && m) {
        const s = store.shares.find(x => x.id === m[1]);
        if (!s || stateOf(s) !== 'live') return send(res, 410, { state: s ? stateOf(s) : 'gone' });
        const b = await readJson(req, 200), o = (s.opens || []).find(x => x.id === b.open);
        if (!o) return send(res, 404, { error: 'No such open.' });
        o.last = new Date(Math.min(now(), Date.parse(s.expires))).toISOString(); save();
        return send(res, 200, { ok: true, expires: s.expires });
      }
      m = path.match(/^\/api\/s\/([a-z0-9]+)(\/exchange)?$/);
      if (req.method === 'GET' && m) {
        const s = store.shares.find(x => x.id === m[1]);
        if (!s) { if (tooManyMisses(ip)) return send(res, 429, { error: 'Too many tries.' }); return send(res, 404, { error: 'This link is not valid.' }); }
        const st = stateOf(s);
        if (st !== 'live') {
          log(s, 'Someone tried to open it, but it was ' + (st === 'revoked' ? 'stopped' : 'out of time') + '. Nothing was shown.'); save();
          return send(res, 410, { state: st });
        }
        if (m[2] && url.searchParams.get('check') === '1') return send(res, 200, { expires_at: s.expires });
        log(s, m[2] ? 'Opened in Aangan.' : 'Opened on a doctor\'s phone.');
        const open = { id: token(), at: new Date(now()).toISOString(), last: new Date(now()).toISOString(), where: m[2] ? 'aangan' : 'doctor' };
        s.opens = [...(s.opens || []), open].slice(-50); save();
        // The papers of the person it was made for. (Shares made before M1 have no person: any of the owner's people;
        // shares made before records were per patient point at the same ids in the shared SAMPLE file.)
        const ppl = (store.records[s.ownerId] || { people: [] }).people;
        const own = (s.personId ? ppl.filter(p => p.id === s.personId) : ppl).flatMap(p => p.docs);
        const docs = s.docs.map(id => own.find(d => d.id === id) || record.docs.find(d => d.id === id)).filter(Boolean);
        // Allergies told by the patient: only if she chose them for this share; always labelled as not from a paper.
        const person = s.personId ? ppl.find(p => p.id === s.personId) : ppl[0];
        const told = s.stated && person && person.stated ? person.stated.allergies.map(({ substance, reaction, added }) => ({ substance, reaction, added })) : [];
        const det = s.details && person && hasDetails(person) ? (({ dob, calendar, sex }) => ({ label: 'Told by the patient · not from a paper', dob, calendar, sex }))(detailsOf(person)) : null;
        if (m[2]) {
          const photographs = (s.personId ? (person ? [person] : []) : ppl).flatMap(p => p.papers || []);
          return send(res, 200, exchangeView(s, docs, photographs, told, det ? detailsOf(person) : null));
        }
        return send(res, 200, { state: 'live', expires: s.expires, open: open.id, docs, stated: told.length ? { label: 'Told by the patient · not from a paper', allergies: told } : null, details: det });
      }
      send(res, 404, { error: 'not found' });
    } catch (e) {
      send(res, 400, { error: 'Bad request.' });
    }
  };
  return { handler, store: () => store, reading, register, useRegister: i => { register.set(i); return reading ? reading.refreshRegister() : 0; } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dataDir = process.env.DATA_DIR || join(HERE, 'data');
  const testMode = process.env.TEST_MODE === '1';
  // Real SMS only when the Akash token is set (Azure app settings). Without it: in TEST_MODE the code is shown on
  // screen; otherwise the server says plainly that codes are not switched on (never "sent" when nothing was sent).
  const sms = process.env.AKASH_SMS_TOKEN ? akashSender({ token: process.env.AKASH_SMS_TOKEN }) : testMode ? memorySender() : noSender();
  // Same for email: real mail only when the connection string is set (Azure app settings).
  const mail = process.env.ACS_EMAIL_CONNECTION_STRING ? acsMailSender({ connectionString: process.env.ACS_EMAIL_CONNECTION_STRING, from: process.env.MAIL_FROM || 'DoNotReply@abhilekh.org' }) : testMode ? memoryMail() : noMail();
  // Google sign-in only when both settings exist (Azure app settings). The client secret never goes in the repository.
  const publicUrl = (process.env.PUBLIC_URL || 'https://app.abhilekh.org').replace(/\/$/, '');
  const google = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET, redirectUri: publicUrl + '/api/auth/google/callback', fetchImpl: fetch } : null;
  const rp = { id: new URL(publicUrl).hostname, origin: new URL(publicUrl).origin }; // passkeys belong to this site only
  console.log('SMS sender: ' + sms.name + '; mail sender: ' + mail.name + '; Google sign-in: ' + (google ? 'on' : 'off') + '; passkeys: ' + rp.id);
  // Originals (paper photos): the Google shared drive when the Google settings are set, else the app's own disk.
  // Adding photos is on only with PHOTOS_ENABLED=1 (on in production since 25 Nov 2026, live test with real papers).
  let originals = null;
  if (process.env.GOOGLE_BACKUP_SA_JSON && process.env.GOOGLE_BACKUP_FOLDER_ID) {
    try { originals = driveOriginals(createDrive({ credentials: JSON.parse(process.env.GOOGLE_BACKUP_SA_JSON) }), process.env.GOOGLE_BACKUP_FOLDER_ID); }
    catch (e) { console.error('Originals: Google Drive settings are not usable: ' + e.message); }
  }
  const photos = process.env.PHOTOS_ENABLED === '1';
  // M2 readers: Claude (fields) and Google Cloud Vision (lines that confirm them). Both keys must be set (Azure app
  // settings only). Limits: US$0.10 a page, US$20 a month (25 Nov 2026), unless set in the settings (notice.mjs).
  let readers = null;
  if (process.env.ANTHROPIC_API_KEY && process.env.VISION_API_KEY) {
    const eng = await import(READER + 'engines.mjs'), vis = await import(READER + 'vision.mjs');
    readers = { claude: (b, m) => eng.readClaudeBytes(b, m), vision: b => vis.readVisionBytes(b) };
  }
  const rs = readingSettings(process.env); // READING_MONTH_CAP_USD, READING_PAGE_CAP_USD, READY_NOTICE_SMS, READY_NOTICE_EMAIL
  console.log('Reading: ' + (readers ? 'on (Claude + Google Vision; US$' + rs.limits.pageCapUsd.toFixed(2) + ' a page, US$' + rs.limits.monthCapUsd + ' a month)' : 'off (ANTHROPIC_API_KEY and VISION_API_KEY are both needed)'));
  console.log('Ready-to-check notice: SMS ' + (rs.notice.sms ? 'on' : 'off') + ', email ' + (rs.notice.email ? 'on' : 'off'));
  console.log('Photos: ' + (photos || testMode ? 'on' : 'off (PHOTOS_ENABLED)') + '; originals kept in ' + (originals ? 'Google Drive' : join(dataDir, 'originals')));
  let backup = null; // set below; every save tells it the store changed
  const pk = readPacks(join(HERE, 'packs'));
  for (const [f, why] of Object.entries(pk.refused)) console.log(`Country pack ${f} was not used: ${why.join(' ')}`);
  const chosen = choosePack(pk.packs, process.env.ABHILEKH_PACK || '');
  if (chosen.note) console.log(chosen.note);
  const app = createApp({ storePath: join(dataDir, 'store.json'), testMode, pack: chosen.pack, photos, originals, readers, readingLimits: rs.limits, readyNotice: rs.notice, sms, mail, google, rp, secureCookies: process.env.INSECURE_COOKIES !== '1', onSave: () => backup?.changed(),
    helpWhatsapp: (process.env.HELP_WHATSAPP || '').replace(/\D/g, '') || null, // Help › Contact us; hidden until set
    admins: (process.env.ADMIN_ACCOUNTS || '').split(',').map(x => x.trim()).filter(Boolean) }); // the volunteer count page; nobody until set
  // Daily backup of store.json: local copies in DATA_DIR/backups, plus Google Drive when both Google settings are set.
  let uploader = null;
  if (process.env.GOOGLE_BACKUP_SA_JSON && process.env.GOOGLE_BACKUP_FOLDER_ID) {
    try { uploader = googleDriveUploader({ credentials: JSON.parse(process.env.GOOGLE_BACKUP_SA_JSON), folderId: process.env.GOOGLE_BACKUP_FOLDER_ID }); }
    catch (e) { console.error('Backups: Google Drive settings are not usable: ' + e.message); }
  }
  console.log('Backups: ' + (uploader ? 'live copy to Google Drive within a minute of every change; daily snapshots to ' + join(dataDir, 'backups') + ' and Google Drive'
    : 'daily snapshots to ' + join(dataDir, 'backups') + ' only; no second place set (GOOGLE_BACKUP_SA_JSON, GOOGLE_BACKUP_FOLDER_ID)'));
  backup = createBackup({ storePath: join(dataDir, 'store.json'), dir: join(dataDir, 'backups'), uploader });
  backup.start();
  // Archives left on this disk (test papers) belong only in the shared drive: move them, deleting here only when Drive confirms.
  // Their photos go first (within the shared drive, originals -> test-papers/photos), while the archive is still here to say which.
  if (uploader) (async () => {
    try {
      const drive = createDrive({ credentials: JSON.parse(process.env.GOOGLE_BACKUP_SA_JSON) });
      const p = await moveArchivedPhotos({ dir: join(dataDir, 'test-papers'), drive, rootFolderId: process.env.GOOGLE_BACKUP_FOLDER_ID, folderName: 'test-papers', liveStore: app.store() });
      if (p.moved || p.skipped || p.failed) console.log('Test-paper photos to test-papers/photos: ' + p.moved + ' moved, ' + p.skipped + ' still used by an account, ' + p.failed + ' failed');
      if (p.failed) return console.error('Test papers kept here until every photo is moved.');
      const r = await moveToDrive({ dir: join(dataDir, 'test-papers'), uploader, folderName: 'test-papers' });
      if (r.moved || r.kept) console.log('Test papers to Google Drive: ' + r.moved + ' moved, ' + r.kept + ' kept here');
    } catch (e) { console.error('Test papers not moved: ' + e.message); }
  })();
  const port = Number(process.env.PORT || 8080);
  http.createServer(app.handler).listen(port, () => console.log('Abhilekh server on port ' + port));
  if (app.reading) app.reading.resume(); // read what is waiting, including photos added before reading was switched on
  // The DDA register (brand index): the newest abhilekh-register-index-*.json in the shared drive's "register" folder.
  if (process.env.GOOGLE_BACKUP_SA_JSON && process.env.GOOGLE_BACKUP_FOLDER_ID) (async () => {
    try {
      const drive = createDrive({ credentials: JSON.parse(process.env.GOOGLE_BACKUP_SA_JSON) });
      const folder = await drive.folder('register', process.env.GOOGLE_BACKUP_FOLDER_ID);
      const f = await drive.latest('abhilekh-register-index-', folder);
      if (!f) return console.log('Register: none found in the shared drive (folder "register")');
      const index = JSON.parse((await drive.download(f.id)).toString('utf8'));
      const n = app.useRegister(index);
      console.log('Register: ' + f.name + ' (' + Object.keys(index.entries).length + ' names); added to ' + n + ' papers waiting to be checked');
    } catch (e) { console.error('Register not loaded: ' + e.message); }
  })();
}
