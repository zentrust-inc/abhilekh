// R3, anywhere (18 Dec 2026): a photo checked by its SHA-256 when it arrives late, no reminders, no helper codes,
// family abroad who can only look, the lock-screen card picture, volunteer setup with a printed number, and the same names on earlier papers. SAMPLE only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import jpeg from 'jpeg-js';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';

const PIN = '482915', PIN2 = '739164';
const A = { kind: 'prescription', date_as_printed: '2083-08-09', facility: 'Udaharan Clinic (SAMPLE)', clinician: null, results: [],
  medicines: [{ as_written: 'Tab Metformin 500 mg', dose: '1-0-1', duration: '30 days' }], notes: [] };
const V = { words: [], lines: ['Udaharan Clinic (SAMPLE)', '2083-08-09', 'Tab Metformin 500 mg 1-0-1 30 days'] };
const photoOf = shade => Buffer.from(jpeg.encode({ data: Buffer.alloc(300 * 200 * 4, shade), width: 300, height: 200 }, 90).data);
const sha = b => createHash('sha256').update(b).digest('hex');

async function start(opts = {}) {
  let t = Date.parse('2026-12-18T02:00:00Z');
  const clock = { now: () => t, advance: min => { t += min * 60000; } };
  const sms = memorySender();
  const dir = mkdtempSync(join(tmpdir(), 'abk-r3-'));
  const app = createApp({ now: clock.now, sms, secureCookies: false, storePath: join(dir, 'store.json'), photos: true,
    readers: { claude: async () => ({ data: A, usd: 0.03 }), vision: async () => ({ data: V, usd: 0.0015 }) }, readingLimits: { logger: { log() {}, error() {} } }, ...opts });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const phone = () => {
    const jar = {};
    return async (p, method = 'GET', body, headers = {}) => {
      const h = { ...headers }; if (body !== undefined && !h['content-type']) h['content-type'] = 'application/json';
      const ck = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); if (ck) h.cookie = ck;
      const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) });
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
      return { status: r.status, json: await r.json().catch(() => null) };
    };
  };
  const signUp = async (num, pin) => {
    const call = phone();
    await call('/api/auth/code', 'POST', { phone: num });
    const code = sms.sent.filter(m => m.to === num).at(-1).text.match(/\d{6}/)[0];
    const v = await call('/api/auth/verify', 'POST', { phone: num, code });
    await call('/api/auth/pin', 'POST', { ticket: v.json.ticket, pin });
    return call;
  };
  const idle = async () => { for (let i = 0; i < 400 && !app.reading.idle(); i++) await new Promise(r => setTimeout(r, 5)); };
  const up = (call, buf, extra = {}, path = '/api/papers') => call(path, 'POST', buf, { 'content-type': 'image/jpeg', 'x-abhilekh-upload': '1', ...extra });
  return { app, clock, signUp, idle, up, close: () => { srv.closeAllConnections(); srv.close(); } };
}
const f = (value, ok = true) => ({ value, ok, unresolved: false });
const checked = () => ({ date: f('2083-08-09'), facility: 'Udaharan Clinic (SAMPLE)', clinician: '', results: [],
  medicines: [{ as_written: f('Tab Metformin 500 mg'), dose: f('1-0-1'), duration: f('30 days') }] });

test('R3.1 a photo sent late is checked by its SHA-256: a changed photo is refused, the same photo is kept once', async () => {
  const s = await start();
  const me = await s.signUp('9841000001', PIN);
  const buf = photoOf(170);
  const bad = await s.up(me, buf, { 'x-abhilekh-sha256': sha(photoOf(171)) });
  assert.equal(bad.status, 422);
  assert.match(bad.json.error, /changed on the way/);
  assert.equal((await me('/api/record')).json.papers.length, 0);                    // nothing was added
  const ok = await s.up(me, buf, { 'x-abhilekh-sha256': sha(buf).toUpperCase() });
  assert.equal(ok.status, 201);
  assert.equal(ok.json.sha256, sha(buf));                                            // the server's matches the phone's
  assert.equal((await s.up(me, buf, { 'x-abhilekh-sha256': sha(buf) })).json.already, true); // sent twice: kept once
  assert.equal((await me('/api/record')).json.papers.length, 1);
  await s.idle(); s.close();
});

test('R3.1 a queued photo goes to the person it was taken for, and only to someone on this account', async () => {
  const s = await start();
  const me = await s.signUp('9841000001', PIN);
  const other = await s.signUp('9841000002', PIN2);
  const self = (await me('/api/record')).json.person;
  const aama = (await me('/api/people', 'POST', { name: 'Aama (SAMPLE)' })).json.person;   // now viewing Aama
  assert.notEqual(self, aama);
  assert.equal((await s.up(me, photoOf(150), { 'x-abhilekh-person': self })).status, 201);
  const ppl = (await me('/api/record')).json.people;
  assert.equal(ppl.find(p => p.id === self).papers, 1);
  assert.equal(ppl.find(p => p.id === aama).papers, 0);
  const theirs = (await other('/api/record')).json.person;
  const r = await s.up(me, photoOf(151), { 'x-abhilekh-person': theirs });
  assert.equal(r.status, 404);
  assert.match(r.json.error, /not on this account/);
  assert.equal((await other('/api/record')).json.papers.length, 0);
  await s.idle(); s.close();
});

test('R3.5 family abroad: PIN to invite, one-time code, only the chosen papers as printed, every open logged, Remove with no PIN', async () => {
  const s = await start();
  const pt = await s.signUp('9841000001', PIN);
  const fam = await s.signUp('9841000002', PIN2);
  const third = await s.signUp('9841000003', PIN2);
  const pid = (await s.up(pt, photoOf(140))).json.papers[0].id;
  await s.idle();
  const doc = (await pt('/api/papers/' + pid + '/confirm', 'POST', checked())).json.docs[0];
  const noPin = await pt('/api/abroad/invite', 'POST', { name: 'Bikash', docs: [doc.id], days: 30 });
  assert.ok(noPin.status === 400 || noPin.status === 401);
  assert.equal((await pt('/api/record')).json.abroad.length, 0);
  assert.match((await pt('/api/abroad/invite', 'POST', { name: 'Bikash', docs: [doc.id], days: 7, pin: PIN })).json.error, /30, 90 or 365/);
  assert.match((await pt('/api/abroad/invite', 'POST', { name: 'Bikash', docs: ['dnothere'], days: 30, pin: PIN })).json.error, /at least one checked paper/);
  assert.match((await pt('/api/abroad/invite', 'POST', { name: ' ', docs: [doc.id], days: 30, pin: PIN })).json.error, /name of the family member/);
  const inv = await pt('/api/abroad/invite', 'POST', { name: 'Bikash', docs: [doc.id], days: 30, pin: PIN });
  assert.equal(inv.status, 201);
  assert.equal(inv.json.record.abroad[0].state, 'waiting');
  const fid = inv.json.record.abroad[0].id;
  assert.equal((await fam('/api/looking/' + fid)).status, 410);                            // not joined yet: nothing shown
  assert.match((await fam('/api/looking/join', 'POST', { code: 'zzzzzzzz' })).json.error, /does not work/);
  assert.match((await pt('/api/looking/join', 'POST', { code: inv.json.code })).json.error, /own Abhilekh account/);
  const j = await fam('/api/looking/join', 'POST', { code: inv.json.code.toUpperCase().replace(/(....)/, '$1 ') });
  assert.equal(j.status, 201);
  assert.deepEqual(j.json.looking.map(l => l.papers), [1]);
  assert.match((await third('/api/looking/join', 'POST', { code: inv.json.code })).json.error, /does not work/); // one use
  // A paper checked later is not added by itself.
  const pid2 = (await s.up(pt, photoOf(141))).json.papers.find(p => p.id !== pid).id;
  await s.idle();
  await pt('/api/papers/' + pid2 + '/confirm', 'POST', checked());
  const seen = await fam('/api/looking/' + fid);
  assert.equal(seen.status, 200);
  assert.equal(seen.json.viewer, 'Bikash');
  assert.equal(seen.json.docs.length, 1);
  assert.equal(seen.json.docs[0].medicines[0].as_written, 'Tab Metformin 500 mg');
  assert.equal(seen.json.docs[0].medicines[0].crop, undefined);
  assert.equal(seen.json.docs[0].photo, true);
  assert.equal((await fam('/api/looking/' + fid + '/original/' + doc.id)).status, 200);
  assert.equal((await fam('/api/looking/' + fid + '/original/d' + pid2.slice(1))).status, 404);  // not chosen
  assert.equal((await third('/api/looking/' + fid)).status, 410);                           // nobody else
  const mine = (await pt('/api/record')).json.abroad[0];
  assert.equal(mine.state, 'live');
  assert.deepEqual(mine.opens.map(o => o.what), ['original', 'papers']);                    // newest first
  assert.equal((await pt('/api/abroad/' + fid + '/papers', 'POST', { docs: [doc.id, 'd' + pid2.slice(1)] })).status >= 400, true); // changing needs the PIN
  assert.equal((await pt('/api/abroad/' + fid + '/papers', 'POST', { docs: [doc.id, 'd' + pid2.slice(1)], pin: PIN })).json.abroad[0].docs.length, 2);
  assert.equal((await fam('/api/looking/' + fid)).json.docs.length, 2);
  const rm = await pt('/api/abroad/' + fid + '/remove', 'POST', {});                       // no PIN
  assert.equal(rm.status, 200);
  assert.equal(rm.json.abroad.length, 0);
  assert.equal((await fam('/api/looking/' + fid)).status, 410);
  assert.deepEqual((await fam('/api/looking')).json.looking, []);
  await s.idle(); s.close();
});

test('R3.5 limits: the code lasts 24 hours, access ends on the day picked, 5 per person, the viewer can stop, deleting an account removes it', async () => {
  const s = await start();
  const pt = await s.signUp('9841000001', PIN);
  const fam = await s.signUp('9841000002', PIN2);
  const pid = (await s.up(pt, photoOf(142))).json.papers[0].id;
  await s.idle();
  const doc = (await pt('/api/papers/' + pid + '/confirm', 'POST', checked())).json.docs[0];
  const ask = () => pt('/api/abroad/invite', 'POST', { name: 'Didi', docs: [doc.id], days: 30, pin: PIN });
  const late = (await ask()).json;
  s.clock.advance(24 * 60 + 1);
  assert.match((await fam('/api/looking/join', 'POST', { code: late.code })).json.error, /does not work/);
  assert.equal((await pt('/api/record')).json.abroad[0].state, 'unused');
  for (let n = 0; n < 4; n++) assert.equal((await ask()).status, 201);
  assert.match((await ask()).json.error, /Up to 5 family members/);
  const rec = (await pt('/api/record')).json.abroad;
  for (const f of rec.slice(1)) await pt('/api/abroad/' + f.id + '/remove', 'POST', {});
  const inv = (await ask()).json;
  await fam('/api/looking/join', 'POST', { code: inv.code });
  const fid = inv.record.abroad.find(f => f.state === 'waiting').id;
  assert.equal((await fam('/api/looking/' + fid)).status, 200);
  const f0 = s.app.store().abroad.find(f => f.id === fid);
  assert.equal(Date.parse(f0.until) - Date.parse(f0.created), 30 * 86400000);              // 30 days, as picked
  f0.until = new Date(s.clock.now() - 1).toISOString();                                  // that day has come
  assert.equal((await fam('/api/looking/' + fid)).status, 410);                             // ended on the day picked
  assert.equal((await pt('/api/record')).json.abroad.find(f => f.id === fid).state, 'ended');
  const inv2 = (await ask()).json;
  await fam('/api/looking/join', 'POST', { code: inv2.code });
  assert.equal((await fam('/api/looking')).json.looking.length, 1);
  const fid2 = (await fam('/api/looking')).json.looking[0].id;
  assert.deepEqual((await fam('/api/looking/' + fid2 + '/leave', 'POST', {})).json.looking, []);  // the viewer can stop
  assert.equal((await pt('/api/record')).json.abroad.some(f => f.id === fid2), false);
  const inv3 = (await ask()).json;
  await fam('/api/looking/join', 'POST', { code: inv3.code });
  assert.equal((await fam('/api/account/delete', 'POST', { confirm: 'DELETE', pin: PIN2 })).status, 200);
  assert.equal(s.app.store().abroad.some(f => f.viewerId && f.ownerId), false);
  await s.idle(); s.close();
});

test('R3.2 volunteer setup: the account keeps only the number; only the team sees counts; a count needs SMS, PIN and a first paper', async () => {
  const s = await start({ admins: ['9841999999', 'not a number'] });
  const team = await s.signUp('9841999999', PIN);
  const someone = await s.signUp('9841000020', PIN);
  // the volunteer page and its data are for the team only
  assert.equal((await someone('/api/admin')).status, 403);
  assert.equal((await someone('/api/admin/volunteers', 'POST', { name: 'Sita (SAMPLE)' })).status, 403);
  assert.equal((await team('/api/admin/volunteers', 'POST', { name: '  ' })).status, 400);
  let r = await team('/api/admin/volunteers', 'POST', { name: 'Sita (SAMPLE)' });
  assert.equal(r.status, 201);
  r = await team('/api/admin/volunteers', 'POST', { name: 'Gita (SAMPLE)' });
  assert.deepEqual(r.json.volunteers.map(v => v.code), ['V-001', 'V-002']);
  // three residents set up their own phones with Sita's sheet
  const a = await s.signUp('9841000021', PIN), b = await s.signUp('9841000022', PIN), c = await s.signUp('9841000023', PIN);
  assert.equal((await a('/api/setup-by', 'POST', { v: 'V-404' })).status, 400);
  assert.equal((await a('/api/setup-by', 'POST', { v: 'v-1' })).json.setUpWith, 'V-001');
  assert.equal((await a('/api/setup-by', 'POST', { v: 'V-002' })).json.setUpWith, 'V-001', 'set once; a second number changes nothing');
  assert.equal((await b('/api/setup-by', 'POST', { v: 'V-001' })).status, 201);
  assert.equal((await c('/api/setup-by', 'POST', { v: 'V001' })).status, 201);
  // the volunteer gets nothing: the number gives no access to any record, and the record does not name the volunteer
  assert.ok(!JSON.stringify((await a('/api/record')).json).includes('V-001'));
  // nobody has added a paper yet: set up, but none counted
  r = await team('/api/admin');
  let sita = r.json.volunteers.find(v => v.code === 'V-001');
  assert.equal(sita.setUp, 3); assert.equal(sita.counted, 0);
  assert.ok(!JSON.stringify(r.json).includes('98410000'), 'no resident phone numbers on the team page');
  // a and b add a first paper; b's account is then marked as not SMS-confirmed (email) to show it does not count
  assert.equal((await s.up(a, photoOf(90))).status, 201);
  assert.equal((await s.up(b, photoOf(91))).status, 201);
  await s.idle();
  const store = s.app.store();
  const bAcct = store.accounts.find(x => x.phone && x.phone.endsWith('0022'));
  bAcct.kind = 'email';
  r = await team('/api/admin');
  sita = r.json.volunteers.find(v => v.code === 'V-001');
  assert.equal(sita.counted, 1);
  assert.deepEqual(sita.months, { '2026-12': 1 }, 'counted in the Kathmandu month of the first paper');
  assert.equal(r.json.thisMonth, '2026-12');
  bAcct.kind = 'phone'; delete bAcct.pinHash;
  assert.equal((await team('/api/admin')).json.volunteers.find(v => v.code === 'V-001').counted, 1, 'no PIN: not counted');
  // a number can join only on the day the account is made
  const late = await s.signUp('9841000024', PIN);
  s.clock.advance(25 * 60);
  assert.equal((await late('/api/setup-by', 'POST', { v: 'V-002' })).status, 400);
  // deleting the account removes the setup too
  assert.equal((await a('/api/account/delete', 'POST', { confirm: 'DELETE', pin: PIN })).status, 200);
  assert.equal(Object.keys(store.setups).length, 2);
  s.close();
});

test('R3.2 the volunteer page and sheet: team data only, no record, no advice; the app sends the number once and keeps a guide with no reminders', () => {
  const pub = n => readFileSync(new URL('../public/' + n, import.meta.url), 'utf8');
  const adminJs = pub('admin.js'), adminHtml = pub('admin.html'), r3 = pub('r3.js'), sw = pub('sw.js');
  assert.match(adminHtml, /noindex/);
  assert.ok(!/\/api\/(record|docs|papers|looking|s\/)/.test(adminJs), 'the team page reads nothing from any record');
  assert.match(adminJs, /\/api\/admin/);
  assert.match(adminJs, /स्वयंसेविकाले तपाईंका कागज हेर्न सक्नुहुन्न/);
  assert.ok(!/remind|सम्झना/i.test((adminJs + r3).replace(/^\s*\/\/.*$/gm, '')), 'no reminders');
  assert.ok(!sw.includes('admin'), 'the offline shell does not keep the team page');
  assert.match(r3, /\/api\/setup-by/);
  assert.match(r3, /history\.replaceState/, 'the number is taken out of the address once kept');
});

test('R3 lock-screen picture: only the card lines, no link and no QR; read aloud and family views keep to the rules', () => {
  const r3 = readFileSync(new URL('../public/r3.js', import.meta.url), 'utf8');
  const lock = r3.slice(r3.indexOf('lock-screen emergency card'), r3.indexOf('R3.4'));
  assert.ok(lock.length > 500);
  assert.ok(!/qr|https?:|\/s\/|\/api\//i.test(lock.replace(/^\s*\/\/.*$/gm, '')));
  assert.match(lock, /R2\.cardLines/);
  const r2 = readFileSync(new URL('../public/r2.js', import.meta.url), 'utf8');
  assert.match(r2, /Picture for the lock screen/);
  const look = r3.slice(r3.indexOf('async function look('), r3.indexOf('lock-screen emergency card'));
  assert.match(look, /contextmenu/);
  assert.match(look, /class:'wm'/);
  assert.ok(!/download/i.test(look));
});

test('R3 gives no reminders: there is no reminder route and the record carries no reminder fields', async () => {
  const s = await start();
  const me = await s.signUp('9841000001', PIN);
  assert.equal((await me('/api/reminders', 'POST', { doc: 'd1', i: 0, times: ['08:00'] })).status, 404);
  const rec = (await me('/api/record')).json;
  assert.equal(rec.reminders, undefined);
  assert.equal(rec.remind, undefined);
  assert.equal(s.app.remindersDue, undefined);
  for (const f of ['r3.js', 'patient.js', 'r2.js']) assert.ok(!/remind/i.test(readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '')), f);
  s.close();
});

test('R3.4 same names on earlier papers: exact names only, newest first, each with its own paper', () => {
  const ctx = {};
  vm.runInNewContext(readFileSync(new URL('../public/find.js', import.meta.url), 'utf8'), ctx);
  const F = ctx.abkFind;
  const BSM = JSON.parse(readFileSync(new URL('../public/bs-months.json', import.meta.url), 'utf8'));
  const docs = [
    { id: 'd1', date: '2083-05-01', results: [{ test: 'HbA1c', value: '7.1', unit: '%' }], medicines: [{ as_written: 'Tab Metformin 500 mg', dose: '1-0-1' }] },
    { id: 'd2', date: '2083-07-01', results: [{ test: 'hba1c', value: '6.9', unit: '%' }, { test: 'Glycated Hb', value: '6.9' }], medicines: [{ as_written: 'Tab Metformin 1000 mg' }] }
  ];
  const out = JSON.parse(JSON.stringify(F.sameNamesBefore([{ type: 'result', name: 'HBA1C' }, { type: 'medicine', name: 'Tab Metformin 500 mg' }, { type: 'result', name: 'Ferritin' }], docs, 2026, BSM)));
  assert.equal(out.length, 2);
  assert.deepEqual(out[0].past.map(it => [it.doc.id, it.value]), [['d2', '6.9'], ['d1', '7.1']]);  // newest paper first; "Glycated Hb" is not the same name
  assert.deepEqual(out[1].past.map(it => [it.doc.id, it.name]), [['d1', 'Tab Metformin 500 mg']]);   // 1000 mg is not the same line
});

test('R3 pages give no advice, and the offline shell never keeps the record or a share', () => {
  const src = readFileSync(new URL('../public/r3.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/\b(normal|abnormal|healthy|unhealthy|dangerous|worse|better|improv|too high|too low|good|bad|should take|take with|before food|after food)\b/i.test(src));
  assert.ok(!/[↑↓▲▼]|#(?:0a0|0f0|2e7d32|c62828)\b|\bgreen\b/i.test(src));
  assert.ok(!/\b(?:high|low)\b/i.test(src.replace(/highlight/gi, '')));
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /\/api\//);
  assert.match(sw, /\/s\//);
  const files = JSON.parse(sw.match(/FILES\s*=\s*(\[[^\]]*\])/)[1].replace(/'/g, '"'));
  assert.ok(files.every(f => !f.startsWith('/api') && !f.startsWith('/s/')));
  const html = readFileSync(new URL('../public/patient.html', import.meta.url), 'utf8');
  assert.match(html, /rel="manifest"/);
  assert.match(html, /src="\/r3\.js"/);
  const man = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(man.start_url, '/');
  assert.equal(man.display, 'standalone');
});
