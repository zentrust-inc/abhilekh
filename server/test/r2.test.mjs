// R2, show and speak (18 Dec 2026): Who looked (opens and how long), the emergency card, the read-aloud words, and the
// Never-break checks on the new pages. SAMPLE content only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';

const PIN = '482915';
const SAMPLE = { docs: [
  { id: 'S1', kind: 'lab_report', title: 'Lab report', facility: 'Namuna Lab (SAMPLE)', date_as_written: '2083-08-09', origin: 'sample',
    results: [{ test: 'Blood Group (ABO/Rh)', value: 'B Positive', unit: '', range: '', flag: '' }, { test: 'Hemoglobin', value: '13', unit: 'g/dL', range: '12-16', flag: '' }],
    medicines: [] },
  { id: 'S2', kind: 'prescription', title: 'Prescription', facility: 'Udaharan Clinic (SAMPLE)', date_as_written: '24/11/2026', origin: 'sample',
    results: [], medicines: [{ as_written: 'Tab Metformin 500 mg', dose: '1-0-1', duration: '30 days' }, { as_written: 'Tab Amlodipine 5 mg', dose: '0-0-1', duration: '30 days' }] }
] };

async function start(opts = {}) {
  let t = Date.parse('2026-12-18T08:00:00Z');
  const clock = { now: () => t, advance: min => { t += min * 60000; } };
  const sms = memorySender();
  const dir = mkdtempSync(join(tmpdir(), 'abk-r2-'));
  const recordPath = join(dir, 'sample.json'); writeFileSync(recordPath, JSON.stringify(SAMPLE));
  const app = createApp({ now: clock.now, sms, secureCookies: false, recordPath, storePath: join(dir, 'store.json'), ...opts });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const phone = () => {
    const jar = {};
    return async (p, method = 'GET', body) => {
      const h = {}; if (body !== undefined) h['content-type'] = 'application/json';
      const ck = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); if (ck) h.cookie = ck;
      const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
      return { status: r.status, json: await r.json().catch(() => null) };
    };
  };
  const signUp = async num => {
    const call = phone();
    await call('/api/auth/code', 'POST', { phone: num });
    const code = sms.sent.filter(m => m.to === num).at(-1).text.match(/\d{6}/)[0];
    const v = await call('/api/auth/verify', 'POST', { phone: num, code });
    await call('/api/auth/pin', 'POST', { ticket: v.json.ticket, pin: PIN });
    assert.equal((await call('/api/record/sample', 'POST', {})).status, 200);
    return call;
  };
  const me = await signUp('9841000001');
  const anon = async (p, method = 'GET', body) => { const r = await fetch(base + p, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; };
  return { me, anon, clock, signUp, close: () => { srv.closeAllConnections(); srv.close(); } };
}

test('Who looked: each open is kept, and the doctor page saying it is still open gives how long it stayed open', async () => {
  const s = await start();
  const c = await s.me('/api/shares', 'POST', { docs: ['S1'], who: 'Dr. Namuna', minutes: 15, pin: PIN });
  assert.equal(c.status, 201);
  const o = await s.anon('/api/s/' + c.json.id);
  assert.equal(o.status, 200);
  assert.ok(o.json.open, 'the doctor page gets an id for this open');
  s.clock.advance(4);
  assert.equal((await s.anon('/api/s/' + c.json.id + '/seen', 'POST', { open: o.json.open })).status, 200);
  assert.equal((await s.anon('/api/s/' + c.json.id + '/seen', 'POST', { open: 'nope' })).status, 404);
  const sh = (await s.me('/api/shares')).json.shares[0];
  assert.equal(sh.opens.length, 1);
  assert.equal(sh.opens[0].where, 'doctor');
  assert.equal(Date.parse(sh.opens[0].last) - Date.parse(sh.opens[0].at), 4 * 60000);
  assert.deepEqual(Object.keys(sh.opens[0]).sort(), ['at', 'last', 'where']); // nothing about the doctor or the phone
  s.close();
});

test('after the patient stops a share, the doctor page is told at once and nothing more is kept', async () => {
  const s = await start();
  const c = await s.me('/api/shares', 'POST', { docs: ['S1'], minutes: 15, pin: PIN });
  const o = await s.anon('/api/s/' + c.json.id);
  s.clock.advance(2);
  assert.equal((await s.me('/api/shares/' + c.json.id + '/stop', 'POST', {})).status, 200); // one tap, no PIN
  const r = await s.anon('/api/s/' + c.json.id + '/seen', 'POST', { open: o.json.open });
  assert.equal(r.status, 410);
  assert.deepEqual(r.json, { state: 'revoked' });
  const sh = (await s.me('/api/shares')).json.shares[0];
  assert.equal(sh.stoppedBy, 'you');
  assert.equal(sh.opens[0].last, sh.opens[0].at); // not lengthened after the stop
  s.close();
});

test('a time on the doctor page is never counted past the end of the share', async () => {
  const s = await start();
  const c = await s.me('/api/shares', 'POST', { docs: ['S1'], minutes: 15, pin: PIN });
  const o = await s.anon('/api/s/' + c.json.id);
  s.clock.advance(16);
  assert.equal((await s.anon('/api/s/' + c.json.id + '/seen', 'POST', { open: o.json.open })).status, 410);
  s.close();
});

test('emergency card: only lines from her own checked papers, a blood group only from a blood group line', async () => {
  const s = await start();
  let r = await s.me('/api/record');
  assert.equal(r.json.emergency, null);
  const ok = { name: true, blood: { doc: 'S1', i: 0 }, allergies: true, medicines: [{ doc: 'S2', i: 0 }], contact: { name: 'Aama (SAMPLE)', phone: '+977 9800000000' } };
  r = await s.me('/api/emergency', 'POST', ok);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.emergency.blood, { doc: 'S1', i: 0 });
  assert.deepEqual(r.json.emergency.medicines, [{ doc: 'S2', i: 0 }]);
  assert.equal(r.json.emergency.contact.name, 'Aama (SAMPLE)');
  assert.ok(!('value' in r.json.emergency.blood), 'only a reference is kept; the card shows the line as the paper has it');
  assert.match((await s.me('/api/emergency', 'POST', { ...ok, blood: { doc: 'S1', i: 1 } })).json.error, /not a blood group/);
  assert.match((await s.me('/api/emergency', 'POST', { ...ok, blood: { doc: 'S1', i: 9 } })).json.error, /checked paper/);
  assert.match((await s.me('/api/emergency', 'POST', { ...ok, medicines: [{ doc: 'nope', i: 0 }] })).json.error, /checked paper/);
  assert.match((await s.me('/api/emergency', 'POST', { ...ok, contact: { name: 'X', phone: 'call me' } })).json.error, /digits/);
  assert.equal((await s.me('/api/emergency', 'POST', { ...ok, blood: null })).json.emergency.blood, null);
  r = await s.me('/api/emergency', 'POST', { clear: true });
  assert.equal(r.json.emergency, null);
  // the card is never in a share or on the doctor page
  await s.me('/api/emergency', 'POST', ok);
  const c = await s.me('/api/shares', 'POST', { docs: ['S1'], minutes: 15, pin: PIN });
  const doc = await s.anon('/api/s/' + c.json.id);
  assert.ok(!JSON.stringify(doc.json).includes('Aama (SAMPLE)'));
  s.close();
});

test('emergency card needs a sign-in', async () => {
  const s = await start();
  assert.equal((await s.anon('/api/emergency', 'POST', { clear: true })).status, 401);
  s.close();
});

test('read aloud uses only the phone\'s own voice: nothing is sent to a voice service', async () => {
  let s = await start();
  assert.equal((await s.me('/api/record')).json.voice, 'phone');
  s.close();
  s = await start({ testMode: true });
  assert.equal((await s.me('/api/record')).json.voice, 'phone');
  s.close();
  const src = readFileSync(new URL('../public/r2.js', import.meta.url), 'utf8');
  assert.match(src, /speechSynthesis/);
  assert.ok(!/fetch\(|\/api\/(?:voice|speak|tts)/i.test(src.slice(src.indexOf('R2.2 Read aloud'))));
});

const ctx = {}; vm.runInNewContext(readFileSync(new URL('../public/speak.js', import.meta.url), 'utf8'), ctx);
const S = ctx.abkSpeak;

test('read-aloud words: the line as printed, ranges joined with plain words, flags said letter for letter', () => {
  assert.equal(S.resultWords({ test: 'Hemoglobin', value: '11.2', unit: 'g/dL', range: '12-16', flag: 'L' }, 'en'),
    'Hemoglobin, 11.2, g/dL. printed range: 12 to 16. flag printed on the paper: L.');
  assert.equal(S.rangeWords('<140', 'en'), 'less than 140');
  assert.equal(S.rangeWords('>= 40 mg/dL', 'en'), 'at least 40 mg/dL');
  assert.equal(S.rangeWords('Negative', 'en'), 'Negative');               // not known: kept as printed
  assert.equal(S.rangeWords('12-16', 'ne'), '12 देखि 16 सम्म');
  assert.equal(S.rangeWords('<140', 'ne'), '140 भन्दा कम');
  assert.equal(S.resultWords({ test: 'Colour', value: 'Pale yellow' }, 'en'), 'Colour, Pale yellow. no range printed.');
  assert.equal(S.medicineWords({ as_written: 'Tab Metformin 500 mg', dose: '1-0-1', duration: '30 days' }, 'en'),
    'Tab Metformin 500 mg. how often: 1-0-1. how long: 30 days.');
  for (const f of ['H', 'L', 'HIGH', '*']) assert.ok(S.resultWords({ test: 'X', value: '1', flag: f }, 'en').endsWith(': ' + f + '.'));
});

test('no advice in the new pages: no words or colours that judge a value', () => {
  for (const f of ['speak.js', 'r2.js']) {
    const src = readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!/\b(normal|abnormal|healthy|unhealthy|dangerous|worse|better|improv|too high|too low|good|bad)\b/i.test(src), f);
    assert.ok(!/[↑↓▲▼]|#(?:0a0|0f0|2e7d32|c62828)\b|\bgreen\b/i.test(src), f);
    assert.ok(!/\b(?:high|low)\b/i.test(src.replace(/highlight/gi, '')), f + ' says high or low');
  }
});

test('the emergency card has no link and no QR to the record', () => {
  const src = readFileSync(new URL('../public/r2.js', import.meta.url), 'utf8');
  const card = src.slice(src.indexOf('function cardBody'), src.indexOf('function view'));
  assert.ok(!/qrSvg|\/s\/|location\.origin/.test(card));
});

test('the doctor page opens in English with its own language choice, and says plainly when a share ended', () => {
  const html = readFileSync(new URL('../public/doctor.html', import.meta.url), 'utf8');
  assert.match(html, /data-i18n-default="en"/);
  assert.match(html, /data-i18n-key="abhDocLang"/);
  assert.match(html, /src="\/i18n\.js"/);
  const js = readFileSync(new URL('../public/doctor.js', import.meta.url), 'utf8');
  assert.match(js, /'This share has ended\.'/);
  assert.match(js, /\/seen'/);
  assert.match(js, /'Allergies and medicines'/);
});
