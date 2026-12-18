// R4.4 SMART Health Links with FHIR R4 and the International Patient Summary (18 Dec 2026). SAMPLE only: the invented
// SAMPLE papers and made-up names and numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createDecipheriv } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';
import * as fhir from '../fhir.mjs';

const PIN = '482915';
async function start() {
  let t = Date.parse('2026-12-18T02:00:00Z');
  const clock = { now: () => t, advance: min => { t += min * 60000; } };
  const sms = memorySender();
  const dir = mkdtempSync(join(tmpdir(), 'abk-shl-'));
  const app = createApp({ now: clock.now, sms, secureCookies: false, storePath: join(dir, 'store.json'),
    readers: { claude: async () => ({ data: {}, usd: 0 }), vision: async () => ({ data: { words: [], lines: [] }, usd: 0 }) }, readingLimits: { logger: { log() {}, error() {} } } });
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
      const text = await r.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: r.status, json, text, headers: r.headers };
    };
  };
  const signUp = async num => {
    const call = phone();
    await call('/api/auth/code', 'POST', { phone: num });
    const code = sms.sent.filter(m => m.to === num).at(-1).text.match(/\d{6}/)[0];
    const v = await call('/api/auth/verify', 'POST', { phone: num, code });
    await call('/api/auth/pin', 'POST', { ticket: v.json.ticket, pin: PIN });
    await call('/api/record/sample', 'POST', {});
    return call;
  };
  // Another app or system that holds the link: no account, no cookie.
  const reader = (u, body) => fetch(base + new URL(u).pathname, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    .then(async r => ({ status: r.status, json: await r.json(), headers: r.headers }));
  return { clock, dir, base, signUp, reader, close: async () => { srv.closeAllConnections(); srv.close(); } };
}
const payloadOf = link => { const m = link.match(/^https:\/\/app\.abhilekh\.org\/shl#shlink:\/([A-Za-z0-9_-]+)$/); assert.ok(m, link); return JSON.parse(Buffer.from(m[1], 'base64url').toString()); };
function openJwe(jwe, key) {
  const [prot, enc, iv, ct, tag] = jwe.split('.');
  assert.equal(enc, '', 'dir: no encrypted key');
  assert.deepEqual(JSON.parse(Buffer.from(prot, 'base64url')), { alg: 'dir', enc: 'A256GCM', cty: 'application/fhir+json' });
  const d = createDecipheriv('aes-256-gcm', Buffer.from(key, 'base64url'), Buffer.from(iv, 'base64url'));
  d.setAAD(Buffer.from(prot, 'ascii')); d.setAuthTag(Buffer.from(tag, 'base64url'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]).toString());
}

test('R4.4 a SMART Health Link: passcode and end time the patient sets; the key is never kept; every open is logged', async () => {
  const s = await start();
  try {
    const call = await s.signUp('9800000041');
    await call('/api/stated/allergies', 'POST', { substance: 'Penicillin (SAMPLE)', reaction: 'Rash (SAMPLE)' });
    const rec = (await call('/api/record')).json;
    const ids = rec.docs.map(d => d.id);
    assert.ok(ids.length >= 2);
    // Nothing is made without the PIN, a passcode, a length and something chosen.
    assert.equal((await call('/api/shl', 'POST', { docs: ids, passcode: 'mango-77', choice: '1d' })).status, 400);
    assert.equal((await call('/api/shl', 'POST', { docs: [], passcode: 'mango-77', choice: '1d', pin: PIN })).json.error, 'Choose at least one report to share.');
    assert.equal((await call('/api/shl', 'POST', { docs: ids, passcode: 'abc', choice: '1d', pin: PIN })).status, 400, 'passcode too short');
    assert.equal((await call('/api/shl', 'POST', { docs: ids, passcode: PIN, choice: '1d', pin: PIN })).json.error, 'Choose a passcode that is not your PIN.');
    assert.equal((await call('/api/shl', 'POST', { docs: ids, passcode: 'mango-77', choice: 'forever', pin: PIN })).status, 400, 'no "forever"');

    const made = await call('/api/shl', 'POST', { docs: ids, stated: true, passcode: 'mango-77', choice: '15m', pin: PIN });
    assert.equal(made.status, 201);
    assert.equal(made.json.shl.expires, '2026-12-18T02:15:00.000Z', '15 minutes');
    const p = payloadOf(made.json.link);
    assert.equal(p.flag, 'P'); assert.equal(p.v, 1); assert.match(p.key, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(p.exp, Date.parse('2026-12-18T02:15:00Z') / 1000);
    assert.match(p.url, /^https:\/\/app\.abhilekh\.org\/shl\/[A-Za-z0-9_-]{43}$/);
    const stored = readFileSync(join(s.dir, 'store.json'), 'utf8');
    assert.ok(!stored.includes(p.key), 'the key is not kept');
    assert.ok(!stored.includes('mango-77'), 'the passcode is not kept');
    assert.ok(!JSON.stringify(JSON.parse(stored).shl).includes('Penicillin'), 'the files are kept locked');

    // A wrong passcode is refused and counted; the patient sees it.
    const wrong = await s.reader(p.url, { recipient: 'Dr. Udaharan (SAMPLE)', passcode: 'nope-nope' });
    assert.equal(wrong.status, 401); assert.equal(wrong.json.remainingAttempts, 9);
    assert.equal(wrong.headers.get('access-control-allow-origin'), '*');
    assert.equal((await s.reader(p.url, { passcode: 'mango-77' })).status, 400, 'the reader must say who it is');

    const ok = await s.reader(p.url, { recipient: 'Dr. Udaharan (SAMPLE)', passcode: 'mango-77' });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.files.length, 2);
    const [ips, all] = ok.json.files.map(f => { assert.equal(f.contentType, 'application/fhir+json'); return openJwe(f.embedded, p.key); });
    assert.deepEqual(fhir.problems(ips), []); assert.deepEqual(fhir.problems(all), []);
    assert.equal(ips.type, 'document'); assert.equal(all.type, 'collection');
    const comp = ips.entry[0].resource;
    assert.equal(comp.type.coding[0].code, '60591-5');
    assert.deepEqual(comp.section.map(x => x.code.coding[0].code), ['10160-0', '48765-2', '11450-4', '30954-2']);
    // As printed: TSH 2.45 µIU/mL keeps its value; it gets LOINC only because name and unit match exactly.
    const obs = all.entry.map(e => e.resource).filter(r => r.resourceType === 'Observation');
    const tsh = obs.find(o => o.code.text === 'TSH');
    assert.deepEqual(tsh.valueQuantity, { value: 2.45, unit: 'µIU/mL' });
    assert.equal(tsh.code.coding[0].code, '3016-3');
    assert.deepEqual(tsh.referenceRange, [{ text: '0.40 – 4.00' }]);
    assert.ok(tsh.meta.tag.some(x => x.code === 'SAMPLE'), 'SAMPLE papers stay labelled SAMPLE');
    const colour = obs.find(o => o.code.text === 'Colour');
    assert.equal(colour.valueString, 'Pale yellow'); assert.equal(colour.code.coding, undefined, 'no code without an exact match');
    for (const o of obs) for (const i of o.interpretation || []) assert.equal(i.coding, undefined, 'printed flags stay printed text');
    const allergy = all.entry.map(e => e.resource).find(r => r.resourceType === 'AllergyIntolerance');
    assert.equal(allergy.code.text, 'Penicillin (SAMPLE)'); assert.equal(allergy.note[0].text, 'Told by the patient · not from a paper');
    assert.equal(allergy.verificationStatus.coding[0].code, 'unconfirmed');
    assert.ok(all.entry.some(e => e.resource.resourceType === 'DocumentReference'));

    // A reader that wants files by address gets a one-time address, for a minute only.
    const loc = await s.reader(p.url, { recipient: 'A records system (SAMPLE)', passcode: 'mango-77', embeddedLengthMax: 0 });
    const where = loc.json.files[0].location;
    assert.match(where, /^https:\/\/app\.abhilekh\.org\/shl\/f\/[A-Za-z0-9_-]{43}$/);
    const f1 = await fetch(s.base + new URL(where).pathname); assert.equal(f1.status, 200);
    assert.equal(openJwe(await f1.text(), p.key).type, 'document');
    assert.equal((await fetch(s.base + new URL(where).pathname)).status, 404, 'once only');

    const list = (await call('/api/shl')).json.links;
    assert.equal(list.length, 1); assert.equal(list[0].triesLeft, 9);
    assert.deepEqual(list[0].log.map(x => x.t), ['You made this link for another health app or system. It needs the passcode you chose.',
      'Dr. Udaharan (SAMPLE) typed a wrong passcode. Nothing was shown.', 'Opened by Dr. Udaharan (SAMPLE).', 'Opened by A records system (SAMPLE).']);

    // At the end time it stops, and the locked files are thrown away.
    s.clock.advance(15);
    assert.equal((await s.reader(p.url, { recipient: 'Dr. Udaharan (SAMPLE)', passcode: 'mango-77' })).status, 404);
    const after = JSON.parse(readFileSync(join(s.dir, 'store.json'), 'utf8')).shl[0];
    assert.equal(after.files.length, 0);
  } finally { await s.close(); }
});

test('R4.4 Stop needs no PIN; 10 wrong passcodes stop the link; deleting a paper takes its links with it', async () => {
  const s = await start();
  try {
    const call = await s.signUp('9800000042');
    const ids = (await call('/api/record')).json.docs.map(d => d.id);
    const a = (await call('/api/shl', 'POST', { docs: [ids[0]], passcode: 'river-2083', choice: '7d', pin: PIN })).json;
    assert.equal(a.shl.expires, '2026-12-25T02:00:00.000Z', '7 days, because she chose it');
    const st = await call('/api/shl/' + a.shl.id + '/stop', 'POST', {});
    assert.equal(st.status, 200); assert.equal(st.json.state, 'revoked');
    assert.equal((await s.reader(payloadOf(a.link).url, { recipient: 'X', passcode: 'river-2083' })).status, 404);

    const b = (await call('/api/shl', 'POST', { docs: [ids[0]], passcode: 'river-2083', choice: '1d', pin: PIN })).json;
    const url = payloadOf(b.link).url;
    for (let i = 9; i >= 0; i--) assert.equal((await s.reader(url, { recipient: 'X', passcode: 'wrong-' + i })).json.remainingAttempts, i);
    assert.equal((await s.reader(url, { recipient: 'X', passcode: 'river-2083' })).status, 404, 'locked for good');
    assert.equal((await call('/api/shl')).json.links[0].state, 'locked');

    const c = (await call('/api/shl', 'POST', { docs: [ids[1]], passcode: 'river-2083', choice: '1d', pin: PIN })).json;
    assert.equal((await call('/api/docs/' + ids[1] + '/delete', 'POST', { pin: PIN })).status, 200);
    assert.ok(!(await call('/api/shl')).json.links.some(l => l.id === c.shl.id), 'a link that held a deleted paper goes too');
  } finally { await s.close(); }
});

test('R4.4 FHIR: codes only on an exact match, numbers only when they read back as printed, dates never converted', () => {
  assert.equal(fhir.loincFor('HbA1c', '%').code, '4548-4');
  assert.equal(fhir.loincFor('  hba1c ', '%').code, '4548-4');
  assert.equal(fhir.loincFor('HbA1c', 'mmol/mol'), null, 'another unit is another test');
  assert.equal(fhir.loincFor('Sugar', 'mg/dl'), null);
  const input = { seed: 'x', made: '2026-12-18T02:00:00.000Z', person: { name: 'Parbati Udaharan (SAMPLE)', details: { dob: '2040-05-12', calendar: 'BS', sex: 'female' } },
    docs: [{ id: 'd1', paperId: 'p1', title: 'Lab report', facility: 'Namuna Lab (SAMPLE)', date_as_written: '2083-09-02', confirmedAt: '2026-12-17T10:00:00.000Z',
      results: [{ test: 'Haemoglobin', value: '12.0', unit: 'g/dL', range: '12 – 15', flag: 'L' }, { test: 'HbA1c', value: '6.8', unit: '%', range: '4.0 – 5.6', flag: 'H' },
        { test: 'Platelets', value: 'Unresolved. Original document available.', unit: '', range: '', flag: null }],
      medicines: [{ as_written: 'Tab Udaharan 500 mg (SAMPLE)', dose: '1-0-1', duration: '5 days', dda: 'not_found' }] }],
    photos: [{ id: 'p1', sha256: 'a'.repeat(64), mime: 'image/jpeg', from: { clinic: 'Udaharan Clinic (SAMPLE)' } }] };
  const all = fhir.record(input), ips = fhir.summary(input);
  assert.deepEqual(fhir.problems(all), []); assert.deepEqual(fhir.problems(ips), []);
  const r = all.entry.map(e => e.resource);
  const hb = r.find(x => x.code?.text === 'Haemoglobin');
  assert.equal(hb.valueString, '12.0 g/dL', '"12.0" would lose its zero as a number, so it stays text');
  assert.equal(hb.code.coding[0].code, '718-7');
  assert.deepEqual(hb.interpretation, [{ text: 'L' }]);
  assert.deepEqual(hb.note, [{ text: 'Date as printed on the paper: 2083-09-02' }]);
  assert.equal(hb.effectiveDateTime, undefined, 'a BS date is not turned into an AD date');
  assert.deepEqual(r.find(x => x.code?.text === 'HbA1c').valueQuantity, { value: 6.8, unit: '%' });
  assert.ok(!r.some(x => x.code?.text === 'Platelets'), 'an Unresolved line is not sent');
  const med = r.find(x => x.resourceType === 'MedicationStatement');
  assert.equal(med.medicationCodeableConcept.text, 'Tab Udaharan 500 mg (SAMPLE)');
  assert.equal(med.medicationCodeableConcept.coding, undefined);
  assert.ok(med.note.some(n => /DDA/.test(n.text)));
  const pt = r.find(x => x.resourceType === 'Patient');
  assert.equal(pt.birthDate, undefined); assert.equal(pt.extension[0].valueString, '2040-05-12 BS'); assert.equal(pt.gender, 'female');
  assert.equal(r.find(x => x.resourceType === 'DocumentReference').identifier[0].value, 'a'.repeat(64));
  assert.match(r.find(x => x.resourceType === 'Provenance').activity.text, /^Sent by Udaharan Clinic \(SAMPLE\)/);
  assert.deepEqual(fhir.record(input), all, 'the same choice makes the same bundle');
  // Nothing in either bundle says better or worse.
  assert.ok(!/normal|abnormal|high|low|good|bad|risk/i.test(JSON.stringify(ips.entry.map(e => e.resource.text?.div || ''))));
});
