// R3, anywhere (18 Dec 2026): a photo checked by its SHA-256 when it arrives late, helpers who add photos but never
// read them, reminders copied word for word from a checked paper, and the same names on earlier papers. SAMPLE only.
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

async function start() {
  let t = Date.parse('2026-12-18T02:00:00Z');
  const clock = { now: () => t, advance: min => { t += min * 60000; } };
  const sms = memorySender();
  const dir = mkdtempSync(join(tmpdir(), 'abk-r3-'));
  const app = createApp({ now: clock.now, sms, secureCookies: false, storePath: join(dir, 'store.json'), photos: true,
    readers: { claude: async () => ({ data: A, usd: 0.03 }), vision: async () => ({ data: V, usd: 0.0015 }) }, readingLimits: { logger: { log() {}, error() {} } } });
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

test('R3.2 a helper adds a photo; it is marked with her name, she never sees what it says, and the patient confirms with her own PIN', async () => {
  const s = await start();
  const pt = await s.signUp('9841000001', PIN);
  const sita = await s.signUp('9841000002', PIN2);
  const inv = await pt('/api/helpers/invite', 'POST', {});
  assert.equal(inv.status, 201);
  assert.match(inv.json.code, /^[a-z0-9]{8}$/);
  assert.equal(Date.parse(inv.json.expires) - s.clock.now(), 24 * 3600000);
  assert.equal((await pt('/api/helping/join', 'POST', { code: inv.json.code, name: 'Sita' })).status, 400); // not on her own phone
  assert.match((await sita('/api/helping/join', 'POST', { code: inv.json.code, name: '  ' })).json.error, /Type your name/);
  const j = await sita('/api/helping/join', 'POST', { code: inv.json.code.toUpperCase(), name: 'Sita' });
  assert.equal(j.status, 201);
  const h = j.json.helping[0];
  assert.equal((await s.up(sita, photoOf(160), {}, '/api/helping/h0000000000/papers')).status, 404);
  const add = await s.up(sita, photoOf(160), {}, '/api/helping/' + h.id + '/papers');
  assert.equal(add.status, 201);
  assert.deepEqual(Object.keys(add.json.helping[0].papers[0]).sort(), ['added', 'checked']);   // whether it is checked, nothing more
  assert.equal(add.json.helping[0].papers[0].checked, false);
  assert.equal((await sita('/api/record')).json.papers.length, 0);                           // not in her own record
  assert.equal((await sita('/api/helping/join', 'POST', { code: inv.json.code, name: 'Sita' })).status, 400); // one use
  await s.idle();
  const rec = (await pt('/api/record')).json;
  assert.deepEqual(rec.papers[0].addedBy, { name: 'Sita' });
  assert.deepEqual(rec.helpers.map(x => [x.name, x.added]), [['Sita', 1]]);
  assert.equal(rec.docs.length, 0);                                                          // nothing in the record yet
  const id = rec.papers[0].id;
  assert.ok([400, 401].includes((await pt('/api/papers/' + id + '/confirm', 'POST', checked())).status)); // no PIN: not added
  assert.equal((await pt('/api/record')).json.docs.length, 0);
  assert.equal((await pt('/api/papers/' + id + '/confirm', 'POST', { ...checked(), pin: PIN2 })).status, 401); // the helper's PIN does not work
  const ok = await pt('/api/papers/' + id + '/confirm', 'POST', { ...checked(), pin: PIN });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.equal(ok.json.docs.length, 1);
  const seen = (await sita('/api/helping')).json.helping[0];
  assert.equal(seen.papers[0].checked, true);
  assert.ok(!JSON.stringify(seen).includes('Metformin'));                                    // never what the paper says
  s.close();
});

test('R3.2 the patient removes a helper at once with no PIN, and the helper can add nothing more', async () => {
  const s = await start();
  const pt = await s.signUp('9841000001', PIN);
  const sita = await s.signUp('9841000002', PIN2);
  const code = (await pt('/api/helpers/invite', 'POST', {})).json.code;
  const h = (await sita('/api/helping/join', 'POST', { code, name: 'Sita' })).json.helping[0];
  const hid = (await pt('/api/record')).json.helpers[0].id;
  const r = await pt('/api/helpers/' + hid + '/remove', 'POST', {});
  assert.equal(r.status, 200);
  assert.equal(r.json.helpers.length, 0);
  const add = await s.up(sita, photoOf(161), {}, '/api/helping/' + h.id + '/papers');
  assert.equal(add.status, 404);
  assert.match(add.json.error, /no longer a helper/);
  assert.deepEqual((await sita('/api/helping')).json.helping, []);
  assert.equal((await pt('/api/helpers/' + hid + '/remove', 'POST', {})).status, 404);
  s.close();
});

test('R3.2 limits: a code lasts 24 hours, 5 helpers per person, 30 photos a day from one helper', async () => {
  const s = await start();
  const pt = await s.signUp('9841000001', PIN);
  const late = (await pt('/api/helpers/invite', 'POST', {})).json.code;
  s.clock.advance(24 * 60 + 1);
  const x = await s.signUp('9841000009', PIN2);
  assert.match((await x('/api/helping/join', 'POST', { code: late, name: 'Late' })).json.error, /does not work/);
  const phones = [];
  for (let n = 0; n < 5; n++) {
    const code = (await pt('/api/helpers/invite', 'POST', {})).json.code;
    const hp = await s.signUp('98410001' + String(n).padStart(2, '0'), PIN2); phones.push(hp);
    assert.equal((await hp('/api/helping/join', 'POST', { code, name: 'Helper ' + n })).status, 201);
  }
  assert.match((await pt('/api/helpers/invite', 'POST', {})).json.error, /Up to 5 helpers/);
  const store = s.app.store();
  const h = store.helpers[0], p = store.records[h.ownerId].people.find(q => q.id === h.personId);
  const today = new Date(s.clock.now()).toISOString();
  for (let n = 0; n < 30; n++) p.papers.push({ id: 'p' + n.toString(16).padStart(12, '0'), sha256: 'x' + n, added: today, status: 'waiting', addedBy: { helper: h.id, name: h.name } });
  const r = await s.up(phones[0], photoOf(162), {}, '/api/helping/' + h.id + '/papers');
  assert.equal(r.status, 429);
  assert.match(r.json.error, /30 photos a day/);
  s.close();
});

test('R3.3 a reminder copies the checked line word for word; the patient picks the times; Stop works at once; nothing is sent', async () => {
  const s = await start();
  const me = await s.signUp('9841000001', PIN);
  const pid = (await s.up(me, photoOf(140))).json.papers[0].id;
  await s.idle();
  const doc = (await me('/api/papers/' + pid + '/confirm', 'POST', checked())).json.docs[0];
  assert.match((await me('/api/reminders', 'POST', { doc: doc.id, i: 5, times: ['08:00'] })).json.error, /medicine line/);
  assert.match((await me('/api/reminders', 'POST', { doc: doc.id, i: 0, times: [] })).json.error, /one to six/);
  assert.match((await me('/api/reminders', 'POST', { doc: doc.id, i: 0, times: ['8 am'] })).json.error, /one to six/);
  assert.match((await me('/api/reminders', 'POST', { doc: doc.id, i: 0, times: ['01:00', '02:00', '03:00', '04:00', '05:00', '06:00', '07:00'] })).json.error, /one to six/);
  const r = await me('/api/reminders', 'POST', { doc: doc.id, i: 0, times: ['20:00', '08:00', '08:00'] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.reminders[0].times, ['08:00', '20:00']);
  assert.equal(r.json.remind.channel, null);                                         // decision 9 not made
  // 08:00 in Kathmandu is 02:15 UTC
  const due = s.app.remindersDue(Date.parse('2026-12-19T02:15:00Z'));
  assert.equal(due.sent, 0);
  assert.equal(due.channel, null);
  assert.deepEqual(due.due.map(d => [d.time, d.text]), [['08:00', 'Tab Metformin 500 mg · 1-0-1 · 30 days']]);
  assert.equal(s.app.remindersDue(Date.parse('2026-12-19T02:16:00Z')).due.length, 0);
  const again = await me('/api/reminders', 'POST', { doc: doc.id, i: 0, times: ['09:00'] }); // same line: times changed, not a second reminder
  assert.equal(again.json.reminders.length, 1);
  const stop = await me('/api/reminders/' + again.json.reminders[0].id + '/stop', 'POST', {});  // no PIN
  assert.equal(stop.status, 200);
  assert.equal(stop.json.reminders.length, 0);
  assert.equal(s.app.remindersDue(Date.parse('2026-12-19T03:15:00Z')).due.length, 0);
  assert.equal((await me('/api/reminders/' + again.json.reminders[0].id + '/stop', 'POST', {})).status, 404);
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
