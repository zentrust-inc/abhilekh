// R4.2 records back from the clinic (18 Dec 2026): a clinic leaves a locked paper, the patient's phone opens it with the
// key from the QR, and it joins the record only when the patient adds it. SAMPLE only: invented pages, made-up numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash, webcrypto } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import jpeg from 'jpeg-js';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';

const PIN = '482915';
const A = { kind: 'lab_report', date_as_printed: '2083-09-02', facility: 'Udaharan Clinic (SAMPLE)', clinician: null, results: [], medicines: [], notes: [] };
const V = { words: [], lines: ['Udaharan Clinic (SAMPLE)', '2083-09-02'] };
const photoOf = shade => Buffer.from(jpeg.encode({ data: Buffer.alloc(300 * 200 * 4, shade), width: 300, height: 200 }, 90).data);
const PDF = Buffer.from('%PDF-1.4\n% SAMPLE lab report, invented, only for tests. Nothing in it is real and nothing in it is read by anyone.\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const sha = b => createHash('sha256').update(b).digest('hex');
const b64u = b => Buffer.from(b).toString('base64url');

// What Aangan does on the clinic PC: a package, locked with a new key. The key goes only in the QR.
async function lock(pkg) {
  const raw = webcrypto.getRandomValues(new Uint8Array(32)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const key = await webcrypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(pkg))));
  return { body: Buffer.concat([Buffer.from(iv), Buffer.from(ct)]), k: b64u(raw) };
}
const pkgOf = pages => ({ format: 'zentrust.return.v1', clinic: 'Udaharan Clinic (SAMPLE)', sent_at: '2026-12-18T04:00:00Z', doc_type: 'Lab report',
  date_written: '2083-09-02', patient_as_registered: 'Parbati Udaharan', pages: pages.map(b => ({ mime: b === PDF ? 'application/pdf' : 'image/jpeg', sha256: sha(b), data: b.toString('base64') })) });

async function start() {
  let t = Date.parse('2026-12-18T02:00:00Z');
  const clock = { now: () => t, advance: min => { t += min * 60000; } };
  const sms = memorySender();
  const dir = mkdtempSync(join(tmpdir(), 'abk-r4-'));
  const app = createApp({ now: clock.now, sms, secureCookies: false, storePath: join(dir, 'store.json'), photos: true,
    readers: { claude: async () => ({ data: A, usd: 0.03 }), vision: async () => ({ data: V, usd: 0.0015 }) }, readingLimits: { logger: { log() {}, error() {} } } });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const phone = () => {
    const jar = {};
    return async (p, method = 'GET', body, headers = {}, raw = false) => {
      const h = { ...headers }; if (body !== undefined && !h['content-type']) h['content-type'] = 'application/json';
      const ck = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); if (ck) h.cookie = ck;
      const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) });
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
      return raw && r.ok ? { status: r.status, buf: Buffer.from(await r.arrayBuffer()) } : { status: r.status, json: await r.json().catch(() => null) };
    };
  };
  const signUp = async num => {
    const call = phone();
    await call('/api/auth/code', 'POST', { phone: num });
    const code = sms.sent.filter(m => m.to === num).at(-1).text.match(/\d{6}/)[0];
    const v = await call('/api/auth/verify', 'POST', { phone: num, code });
    await call('/api/auth/pin', 'POST', { ticket: v.json.ticket, pin: PIN });
    return call;
  };
  // The clinic PC: no account, no cookie.
  const clinic = body => fetch(base + '/api/handover', { method: 'POST', body, headers: { 'content-type': 'application/octet-stream', 'x-abhilekh-handover': '1' } }).then(async r => ({ status: r.status, json: await r.json() }));
  const idle = async () => { for (let i = 0; i < 400 && !app.reading.idle(); i++) await new Promise(r => setTimeout(r, 5)); };
  return { app, clock, dir, base, signUp, clinic, phone, close: async () => { await idle(); srv.closeAllConnections(); srv.close(); } };
}

test('R4.2 a clinic leaves only locked bytes; the first account to open it keeps it; nobody else can fetch it', async () => {
  const s = await start();
  const { body } = await lock(pkgOf([photoOf(200)]));
  assert.equal((await fetch(s.base + '/api/handover', { method: 'POST', body, headers: { 'content-type': 'application/octet-stream' } })).status, 400, 'a cross-site form cannot send it');
  const put = await s.clinic(body);
  assert.equal(put.status, 201);
  assert.match(put.json.id, /^[a-z2-9]{20}$/);
  assert.equal(put.json.link, 'https://app.abhilekh.org/?r=' + put.json.id);
  assert.equal(put.json.expires_at, '2026-12-19T02:00:00.000Z');
  const stored = JSON.parse(readFileSync(join(s.dir, 'store.json'), 'utf8')).handovers;
  assert.deepEqual(Object.keys(stored[0]).sort(), ['bytes', 'claimedBy', 'created', 'expires', 'id'], 'nothing about the patient or the paper is kept here');
  assert.equal((await s.phone()('/api/handover/' + put.json.id)).status, 401, 'signed in only');
  const a = await s.signUp('9841000101'), b = await s.signUp('9841000102');
  const got = await a('/api/handover/' + put.json.id, 'GET', undefined, {}, true);
  assert.equal(got.status, 200);
  assert.deepEqual(got.buf, body, 'exactly the locked bytes the clinic sent');
  assert.equal((await b('/api/handover/' + put.json.id)).status, 410, 'another account cannot fetch it once it was opened');
  assert.equal((await a('/api/handover/' + put.json.id, 'GET', undefined, {}, true)).status, 200, 'the same account can open it again');
  await s.close();
});

test('R4.2 added pages are kept byte for byte with the clinic name; a PDF is kept as sent and never read', async () => {
  const s = await start();
  const jpg = photoOf(180), { body } = await lock(pkgOf([jpg, PDF]));
  const { json: { id } } = await s.clinic(body);
  const a = await s.signUp('9841000103');
  await a('/api/handover/' + id, 'GET', undefined, {}, true);
  const add = (buf, mime, extra = {}) => a('/api/papers', 'POST', buf, { 'content-type': mime, 'x-abhilekh-upload': '1', 'x-abhilekh-sha256': sha(buf), 'x-abhilekh-from': id, 'x-abhilekh-from-clinic': encodeURIComponent('Udaharan Clinic (SAMPLE)'), ...extra });
  assert.equal((await a('/api/papers', 'POST', PDF, { 'content-type': 'application/pdf', 'x-abhilekh-upload': '1' })).status, 415, 'a PDF comes in only from a clinic, never through Add a paper');
  assert.equal((await add(jpg, 'image/jpeg')).status, 201);
  const pdf = await add(PDF, 'application/pdf');
  assert.equal(pdf.status, 201);
  const papers = pdf.json.papers;
  assert.equal(papers.length, 2);
  for (const p of papers) assert.deepEqual(p.from.clinic, 'Udaharan Clinic (SAMPLE)');
  assert.equal(papers.find(p => p.mime === 'application/pdf').status, 'kept');
  assert.notEqual(papers.find(p => p.mime === 'image/jpeg').status, 'kept', 'a photo goes to the readers like any photo');
  const pdfId = papers.find(p => p.mime === 'application/pdf').id;
  const orig = await fetch(s.base + '/api/papers/' + pdfId + '/original', { headers: { cookie: '' } });
  assert.equal(orig.status, 401);
  // done: the locked copy is gone at once, and no more pages can be added from it
  assert.equal((await a('/api/handover/' + id + '/done', 'POST', {})).status, 200);
  assert.equal((await a('/api/handover/' + id)).status, 410);
  assert.equal((await add(photoOf(90), 'image/jpeg')).status, 410);
  assert.deepEqual(readdirSync(join(s.dir, 'handover')), []);
  for (let i = 0; i < 400 && !s.app.reading.idle(); i++) await new Promise(r => setTimeout(r, 5));
  assert.equal((await a('/api/record')).json.papers.find(p => p.mime === 'application/pdf').status, 'kept', 'the readers never touch a PDF');
  await s.close();
});

test('R4.2 "Not mine" and the 24 hours: nothing joins the record and the locked copy is removed', async () => {
  const s = await start();
  const a = await s.signUp('9841000104'), b = await s.signUp('9841000105');
  const one = (await s.clinic((await lock(pkgOf([photoOf(120)]))).body)).json.id;
  await a('/api/handover/' + one, 'GET', undefined, {}, true);
  assert.equal((await b('/api/handover/' + one + '/done', 'POST', {})).status, 404, 'only the account that opened it');
  assert.equal((await a('/api/handover/' + one + '/done', 'POST', {})).status, 200);
  assert.equal((await a('/api/record')).json.papers.length, 0, 'Not mine: nothing was added');
  const two = (await s.clinic((await lock(pkgOf([photoOf(60)]))).body)).json.id;
  s.clock.advance(24 * 60 + 1);
  assert.equal((await a('/api/handover/' + two)).status, 410, 'after 24 hours it has ended');
  await s.clinic((await lock(pkgOf([photoOf(30)]))).body); // any new paper sweeps the old ones away
  assert.equal(readdirSync(join(s.dir, 'handover')).length, 1);
  await s.close();
});

test('R4.2 the phone opens the paper only with the key from the QR, and refuses a page whose SHA-256 changed', async () => {
  const store = {};
  const ctx = { crypto: webcrypto, atob, TextDecoder, Blob, URLSearchParams, URL, console,
    location: { search: '', hash: '', pathname: '/' }, history: { replaceState() {} },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } } };
  ctx.window = ctx;
  vm.runInNewContext(readFileSync(new URL('../public/r4.js', import.meta.url), 'utf8'), ctx);
  const jpg = photoOf(150), good = await lock(pkgOf([jpg, PDF]));
  const p = await ctx.R4.open(new Uint8Array(good.body), good.k);
  assert.equal(p.clinic, 'Udaharan Clinic (SAMPLE)');
  assert.equal(p.name, 'Parbati Udaharan');
  assert.equal(JSON.stringify(p.pages.map(x => x.sha256)), JSON.stringify([sha(jpg), sha(PDF)]));
  await assert.rejects(ctx.R4.open(new Uint8Array(good.body), b64u(Buffer.alloc(32, 7))), /does not open/);
  const bad = pkgOf([jpg]); bad.pages[0].sha256 = sha(PDF);
  const lockedBad = await lock(bad);
  await assert.rejects(ctx.R4.open(new Uint8Array(lockedBad.body), lockedBad.k), /changed on the way/);
  const html = { ...pkgOf([jpg]) }; html.pages[0].mime = 'text/html';
  const lockedHtml = await lock(html);
  await assert.rejects(ctx.R4.open(new Uint8Array(lockedHtml.body), lockedHtml.k), /could not be read/);
});

test('R4.2 the QR link keeps the key on the phone and takes it out of the address bar', () => {
  const store = {}; let replaced = null;
  const id = 'abcdefghjkmnpqrstuvw', k = b64u(Buffer.alloc(32, 1));
  const ctx = { crypto: webcrypto, atob, TextDecoder, Blob, URLSearchParams, URL, console,
    location: { search: '?r=' + id, hash: '#k=' + k, pathname: '/' }, history: { replaceState: (a, b, u) => { replaced = u; } },
    localStorage: { getItem: x => store[x] ?? null, setItem: (x, v) => { store[x] = String(v); } } };
  ctx.window = ctx;
  vm.runInNewContext(readFileSync(new URL('../public/r4.js', import.meta.url), 'utf8'), ctx);
  assert.equal(replaced, '/');
  assert.equal(JSON.stringify(ctx.R4.wGet().map(x => [x.id, x.k])), JSON.stringify([[id, k]]));
});

test('R4.2 an interrupted Add, a switch of person and a retry: the whole paper goes to the first person, once', async () => {
  // UI brief (20 Dec 2026), the pass condition: both originals in the intended profile, none in the other, no duplicates.
  const s = await start();
  const one = photoOf(170), two = photoOf(40);
  const { json: { id } } = await s.clinic((await lock(pkgOf([one, two]))).body);
  const a = await s.signUp('9841000111');
  const me = (await a('/api/record')).json.person;
  const aama = (await a('/api/people', 'POST', { name: 'Aama (SAMPLE)' })).json.person; // a second person, now open
  await a('/api/handover/' + id, 'GET', undefined, {}, true);
  const add = (buf, person) => a('/api/papers', 'POST', buf, { 'content-type': 'image/jpeg', 'x-abhilekh-upload': '1', 'x-abhilekh-sha256': sha(buf),
    'x-abhilekh-from': id, 'x-abhilekh-from-clinic': encodeURIComponent('Udaharan Clinic (SAMPLE)'), 'x-abhilekh-person': person });
  // Add starts for Aama; the first image is kept, then the connection drops
  assert.equal((await add(one, aama)).status, 201);
  // the patient switches to their own papers and presses Add again: refused, and told where the paper is going
  const wrong = await add(two, me);
  assert.equal(wrong.status, 409);
  assert.equal(wrong.json.person, aama);
  assert.match(wrong.json.error, /Aama \(SAMPLE\)/);
  assert.equal((await add(one, me)).status, 409, 'not even the page that is already kept');
  // the retry goes to Aama (as the phone now does by itself): the first image is already there, the second joins it
  const again = await add(one, aama);
  assert.equal(again.status, 200);
  assert.equal(again.json.already, true);
  assert.equal((await add(two, aama)).status, 201);
  assert.equal((await a('/api/handover/' + id + '/done', 'POST', {})).status, 200);
  const switchTo = async p => (await a('/api/people/switch', 'POST', { person: p, pin: PIN })).json;
  const hers = (await switchTo(aama)).papers, mine = (await switchTo(me)).papers;
  assert.deepEqual(hers.map(p => p.sha256).sort(), [sha(one), sha(two)].sort(), 'both originals, in the intended profile');
  assert.equal(hers.length, 2, 'no duplicates');
  assert.equal(mine.length, 0, 'none in the other profile');
  for (const p of hers) assert.equal(p.from.clinic, 'Udaharan Clinic (SAMPLE)');
  await s.close();
});

test('R4.2 a returned PDF opens again, byte for byte, under the person it was added to only', async () => {
  const s = await start();
  const { json: { id } } = await s.clinic((await lock(pkgOf([PDF]))).body);
  const a = await s.signUp('9841000112');
  const me = (await a('/api/record')).json.person;
  const aama = (await a('/api/people', 'POST', { name: 'Aama (SAMPLE)' })).json.person;
  await a('/api/handover/' + id, 'GET', undefined, {}, true);
  const r = await a('/api/papers', 'POST', PDF, { 'content-type': 'application/pdf', 'x-abhilekh-upload': '1', 'x-abhilekh-sha256': sha(PDF),
    'x-abhilekh-from': id, 'x-abhilekh-from-clinic': encodeURIComponent('Udaharan Clinic (SAMPLE)'), 'x-abhilekh-person': aama });
  assert.equal(r.status, 201);
  await a('/api/handover/' + id + '/done', 'POST', {});
  const pdf = (await a('/api/people/switch', 'POST', { person: aama, pin: PIN })).json.papers.find(p => p.mime === 'application/pdf');
  assert.ok(pdf, 'listed under Aama');
  const orig = await a('/api/papers/' + pdf.id + '/original', 'GET', undefined, {}, true);
  assert.equal(orig.status, 200);
  assert.deepEqual(orig.buf, PDF, 'the original, exactly as the clinic sent it');
  const mine = (await a('/api/people/switch', 'POST', { person: me, pin: PIN })).json.papers;
  assert.equal(mine.length, 0, 'not under the other person');
  await s.close();
});
