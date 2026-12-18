// Build plan M3: the patient checks what the readers found against the paper, then adds it to the record. SAMPLE content only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jpeg from 'jpeg-js';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';

const PIN = '482915';
const A = { kind: 'lab_report', date_as_printed: '2083-08-09', facility: 'Namuna Lab (SAMPLE)', clinician: null,
  results: [{ test: 'TSH', value: '6.8', unit: 'µIU/mL', range: '0.4-4.0', flag: 'H' }, { test: 'Hemoglobin', value: '13', unit: 'g/dL', range: '12-16', flag: null }],
  medicines: [{ as_written: 'Tab Metformin 500 mg', dose: '1-0-1', duration: '30 days' }], notes: [] };
const V = { words: [], lines: ['Namuna Lab (SAMPLE)', '2083-08-09', 'TSH 6.8 µIU/mL 0.4-4.0 H', 'Hemoglobin 18 g/dL 12-16', 'Tab Metformin 500 mg 1-0-1 30 days'] };
const PHOTO = Buffer.from(jpeg.encode({ data: Buffer.alloc(300 * 200 * 4, 180), width: 300, height: 200 }, 90).data);

async function start(rA = A, rV = V, readers = null) {
  const sms = memorySender();
  const dir = mkdtempSync(join(tmpdir(), 'abk-m3-'));
  const app = createApp({ sms, secureCookies: false, storePath: join(dir, 'store.json'), photos: true,
    readers: readers || { claude: async () => ({ data: rA, usd: 0.03 }), vision: async () => ({ data: rV, usd: 0.0015 }) }, readingLimits: { logger: { log() {}, error() {} } } });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const jar = {};
  const call = async (p, method = 'GET', body, headers = {}) => {
    const h = { ...headers }; if (body !== undefined && !h['content-type']) h['content-type'] = 'application/json';
    const ck = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); if (ck) h.cookie = ck;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const buf = Buffer.from(await r.arrayBuffer()); let json = null; try { json = JSON.parse(buf.toString()); } catch {}
    return { status: r.status, json, buf };
  };
  await call('/api/auth/code', 'POST', { phone: '9841000001' });
  const code = sms.sent.at(-1).text.match(/\d{6}/)[0];
  const v = await call('/api/auth/verify', 'POST', { phone: '9841000001', code });
  await call('/api/auth/pin', 'POST', { ticket: v.json.ticket, pin: PIN });
  const up = await call('/api/papers', 'POST', PHOTO, { 'content-type': 'image/jpeg', 'x-abhilekh-upload': '1' });
  const id = up.json.papers[0].id;
  for (let i = 0; i < 200 && !app.reading.idle(); i++) await new Promise(r => setTimeout(r, 5));
  const anon = async p => { const r = await fetch(base + p); return { status: r.status, json: await r.json().catch(() => null) }; };
  return { call, anon, id, base, app, close: () => { srv.closeAllConnections(); srv.close(); } };
}
const f = (value, ok = false, unresolved = false) => ({ value, ok, unresolved });
const good = () => ({ date: f('2083-08-09', true), facility: 'Namuna Lab (SAMPLE)', clinician: '',
  results: [{ test: f('TSH', true), value: f('6.8', true), unit: f('µIU/mL', true), range: f('0.4-4.0', true), flag: f('H', true) },
            { test: f('Hemoglobin', true), value: f('', false, true), unit: f('g/dL', true), range: f('12-16', true), flag: f('') }],
  medicines: [{ as_written: f('Tab Metformin 500 mg', true), dose: f('1-0-1', true), duration: f('30 days', true) }] });

test('nothing can be shared until checked; the rules are enforced by the server, not only the page', async () => {
  const s = await start();
  assert.equal((await s.call('/api/record')).json.papers[0].status, 'ready');
  assert.equal((await s.call('/api/record')).json.docs.length, 0);
  let b = good(); b.date = f('', true);
  assert.equal((await s.call('/api/papers/' + s.id + '/confirm', 'POST', b)).status, 400);           // no date, no record
  b = good(); b.date = f('2083-08-09', false);
  assert.match((await s.call('/api/papers/' + s.id + '/confirm', 'POST', b)).json.error, /Check the date/); // both readers agreed: still her own tick
  b = good(); b.date = '2083-08-09';
  assert.match((await s.call('/api/papers/' + s.id + '/confirm', 'POST', b)).json.error, /Check the date/); // an old page sending a bare date
  b = good(); b.results[0].value = f('6.8', false);
  assert.match((await s.call('/api/papers/' + s.id + '/confirm', 'POST', b)).json.error, /Check the value of TSH/); // decimal: own tick
  b = good(); b.results[1].value = f('', false, false);
  assert.match((await s.call('/api/papers/' + s.id + '/confirm', 'POST', b)).json.error, /leave it Unresolved/);   // unresolved: type or leave
  b = good(); b.results.pop();
  assert.equal((await s.call('/api/papers/' + s.id + '/confirm', 'POST', b)).status, 400);           // every line answered
  s.close();
});

test('checked: the paper becomes a record entry with crops, can be shared, and the doctor can open the whole original only while live', async () => {
  const s = await start();
  const b = good(); b.results[1].removed = false; b.medicines[0].duration = { value: 'ignored', none: true }; // "Not written on the paper"
  const r = await s.call('/api/papers/' + s.id + '/confirm', 'POST', b);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.papers[0].status, 'confirmed');
  const d = r.json.docs[0];
  assert.equal(d.title, 'Lab report');
  assert.equal(d.kind, 'lab_report'); // kept for the kind-of-paper chips (6 Dec 2026)
  assert.equal(d.date, '2083-08-09');
  assert.equal(d.origin, 'photo');
  assert.deepEqual(d.results.map(x => [x.test, x.value]), [['TSH', '6.8'], ['Hemoglobin', 'Unresolved. Original document available.']]);
  assert.equal(d.medicines[0].as_written, 'Tab Metformin 500 mg');
  assert.equal(d.medicines[0].dose, '1-0-1');
  assert.equal(d.medicines[0].duration, '');
  assert.equal((await s.call('/api/papers/' + s.id + '/confirm', 'POST', good())).status, 409);       // once
  const sh = await s.call('/api/shares', 'POST', { docs: [d.id], minutes: 15, pin: PIN });
  assert.equal(sh.status, 201);
  const view = await s.anon('/api/s/' + sh.json.id);
  assert.equal(view.json.docs[0].results[1].value, 'Unresolved. Original document available.');
  const o = await fetch(s.base + '/api/s/' + sh.json.id + '/original/' + d.id);
  assert.equal(o.status, 200);
  assert.ok(Buffer.from(await o.arrayBuffer()).equals(PHOTO));                                    // the original, unchanged
  assert.equal((await fetch(s.base + '/api/s/' + sh.json.id + '/original/d000000000000')).status, 410);    // only papers in this share
  await s.call('/api/shares/' + sh.json.id + '/stop', 'POST', {});
  assert.equal((await fetch(s.base + '/api/s/' + sh.json.id + '/original/' + d.id)).status, 410);  // stopped: nothing
  s.close();
});

test('a line the readers invented can be removed ("not on the paper")', async () => {
  const s = await start();
  const b = good(); b.results[1] = { removed: true };
  const r = await s.call('/api/papers/' + s.id + '/confirm', 'POST', b);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.docs[0].results.map(x => x.test), ['TSH']);
  s.close();
});

test('a dose with a decimal point needs her own tick; the server enforces it', async () => {
  const A3 = { ...A, results: [], medicines: [{ as_written: 'Tab Atenolol 50 mg', dose: '0.5-0-0.5', duration: null }] };
  const V3 = { ...V, lines: [...V.lines, 'Tab Atenolol 50 mg 0.5-0-0.5'] };
  const s = await start(A3, V3);
  const body = ok => ({ date: f('2083-08-09', true), facility: 'Namuna Lab (SAMPLE)', clinician: '', results: [],
    medicines: [{ as_written: f('Tab Atenolol 50 mg', true), dose: f('0.5-0-0.5', ok), duration: { value: '', none: true } }] });
  const no = await s.call('/api/papers/' + s.id + '/confirm', 'POST', body(false));
  assert.equal(no.status, 400);
  assert.match(no.json.error, /Check the dose/);
  const yes = await s.call('/api/papers/' + s.id + '/confirm', 'POST', body(true));
  assert.equal(yes.status, 200, JSON.stringify(yes.json));
  assert.equal(yes.json.docs[0].medicines[0].dose, '0.5-0-0.5');
  s.close();
});

test('a paper with no date can be added: "No date on the paper", only when the readers did not both read a date', async () => {
  const s = await start({ ...A, date_as_printed: null }, { ...V, lines: V.lines.filter(l => l !== '2083-08-09') });
  const b = good(); b.date = { value: '', none: true };
  const r = await s.call('/api/papers/' + s.id + '/confirm', 'POST', b);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.docs[0].date, '');
  s.close();
  const t = await start(); // both readers read 2083-08-09: she checks it or types it, she cannot skip it
  const b2 = good(); b2.date = { value: '', none: true };
  assert.match((await t.call('/api/papers/' + t.id + '/confirm', 'POST', b2)).json.error, /Type the date/);
  t.close();
});

test('a paper the readers could not read can be read again, at most twice', async () => {
  let fail = 3;
  const s = await start(A, V, { claude: async () => { if (fail-- > 0) throw new Error('reader down'); return { data: A, usd: 0.03 }; }, vision: async () => ({ data: V, usd: 0.0015 }) });
  const wait = async () => { for (let i = 0; i < 200 && !s.app.reading.idle(); i++) await new Promise(r => setTimeout(r, 5)); };
  let p = (await s.call('/api/record')).json.papers[0];
  assert.equal(p.status, 'failed');
  assert.equal(p.retriesLeft, 2);
  assert.equal((await s.call('/api/papers/' + s.id + '/retry', 'POST', {})).status, 200); await wait();
  p = (await s.call('/api/record')).json.papers[0];
  assert.equal(p.status, 'failed'); assert.equal(p.retriesLeft, 1);
  assert.equal((await s.call('/api/papers/' + s.id + '/retry', 'POST', {})).status, 200); await wait();
  p = (await s.call('/api/record')).json.papers[0];
  assert.equal(p.retriesLeft, 0);
  assert.match((await s.call('/api/papers/' + s.id + '/retry', 'POST', {})).json.error, /already read again twice/); // the money limit holds
  s.close();
  fail = 1;
  const t = await start(A, V, { claude: async () => { if (fail-- > 0) throw new Error('reader down'); return { data: A, usd: 0.03 }; }, vision: async () => ({ data: V, usd: 0.0015 }) });
  assert.equal((await t.call('/api/papers/' + t.id + '/retry', 'POST', {})).status, 200);
  for (let i = 0; i < 200 && !t.app.reading.idle(); i++) await new Promise(r => setTimeout(r, 5));
  assert.equal((await t.call('/api/record')).json.papers[0].status, 'ready');               // read the second time
  assert.equal((await t.call('/api/papers/' + t.id + '/retry', 'POST', {})).status, 409);   // only a failed paper
  t.close();
});

test('the image is the record: the date, clinic, doctor and medicine lines link to their place on the photo', async () => {
  const q = (t, x0, y0, x1, y1) => [t, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]];
  const A2 = { ...A, clinician: 'Dr. Ram Udaharan' };
  const V2 = { lines: [...V.lines, 'Dr. Ram Udaharan'], words: [q('Namuna', 10, 5, 60, 15), q('Lab', 65, 5, 85, 15), q('(SAMPLE)', 90, 5, 140, 15),
    q('Date:', 10, 25, 40, 35), q('2083-08-09', 50, 25, 110, 35), q('Dr.', 10, 40, 25, 50), q('Ram', 30, 40, 55, 50), q('Udaharan', 60, 40, 110, 50),
    q('TSH', 10, 70, 30, 80), q('6.8', 60, 70, 80, 80),
    q('Tab', 10, 150, 30, 160), q('Metformin', 35, 150, 90, 160), q('500', 95, 150, 115, 160), q('mg', 118, 150, 130, 160), q('1-0-1', 140, 150, 170, 160)] };
  const s = await start(A2, V2);
  const b = good(); b.clinician = 'Dr. Ram Udaharan';
  const r = await s.call('/api/papers/' + s.id + '/confirm', 'POST', b);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.docs[0].medicines[0].img, undefined); // the patient's own list carries no crops
  const sh = await s.call('/api/shares', 'POST', { docs: [r.json.docs[0].id], minutes: 15, pin: PIN });
  const d = (await s.anon('/api/s/' + sh.json.id)).json.docs[0];
  for (const k of ['date_img', 'facility_img', 'clinician_img']) assert.match(d[k] || '', /^data:image\/jpeg;base64,/, k);
  assert.match(d.medicines[0].img || '', /^data:image\/jpeg;base64,/);
  s.close();
  // a clinic name the patient typed differently from what the readers found keeps no link
  const t = await start(A2, V2);
  const b2 = good(); b2.facility = 'Some Other Lab';
  const r2 = await t.call('/api/papers/' + t.id + '/confirm', 'POST', b2);
  const sh2 = await t.call('/api/shares', 'POST', { docs: [r2.json.docs[0].id], minutes: 15, pin: PIN });
  const d2 = (await t.anon('/api/s/' + sh2.json.id)).json.docs[0];
  assert.equal(d2.facility_img, undefined);
  assert.match(d2.date_img || '', /^data:image/);
  t.close();
});

// R1, find and follow (18 Dec 2026): each checked line opens its own place on the photo; the family home shows when each
// person's newest paper was added.
test('R1: a checked line opens its crop, for the person in view only; people carry the date their newest paper was added', async () => {
  const q = (t, x0, y0, x1, y1) => [t, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]];
  const V2 = { lines: V.lines, words: [q('Namuna', 10, 5, 60, 15), q('Lab', 65, 5, 85, 15), q('(SAMPLE)', 90, 5, 140, 15), q('2083-08-09', 50, 25, 110, 35),
    q('TSH', 10, 70, 30, 80), q('6.8', 60, 70, 80, 80),
    q('Tab', 10, 150, 30, 160), q('Metformin', 35, 150, 90, 160), q('500', 95, 150, 115, 160), q('mg', 118, 150, 130, 160), q('1-0-1', 140, 150, 170, 160)] };
  const s = await start(A, V2);
  const r = await s.call('/api/papers/' + s.id + '/confirm', 'POST', good());
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const d = r.json.docs[0];
  assert.equal(d.medicines[0].crop, true);
  assert.equal(d.medicines[0].img, undefined);                       // still no crop inside the list itself
  const c = await s.call('/api/docs/' + d.id + '/crop/m/0');
  assert.equal(c.status, 200);
  assert.equal(c.buf[0], 0xff); assert.equal(c.buf[1], 0xd8);         // a JPEG
  assert.equal((await s.call('/api/docs/' + d.id + '/crop/m/5')).status, 404);
  assert.equal((await s.anon('/api/docs/' + d.id + '/crop/m/0')).status, 401);   // signed in only
  const rec = (await s.call('/api/record')).json;
  assert.match(rec.people[0].lastAdded || '', /^\d{4}-\d\d-\d\dT/);
  assert.equal(rec.people[0].lastPaperDate, d.date);                   // R1.6: the newest paper's date, exactly as typed from it
  assert.ok(d.date);
  await s.call('/api/people', 'POST', { name: 'Aama' });                // now Aama is in view
  const rec2 = (await s.call('/api/record')).json;
  assert.equal(rec2.people.length, 2);
  assert.equal(rec2.people[1].lastAdded, null);                        // no papers yet
  assert.equal(rec2.people[1].lastPaperDate, null);
  assert.equal((await s.call('/api/docs/' + d.id + '/crop/m/0')).status, 404); // another person's paper: nothing
  s.close();
});
