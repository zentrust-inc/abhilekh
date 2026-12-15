// The doctor's view (public/doctor.js) flags a medicine that is not on the DDA register. The page draws what the share
// carries, so this checks the share: a line not on the register reaches the doctor with dda "not_found" and no register
// entry (the condition doctor.js shows the flag on), and the page holds the flag's words. SAMPLE content only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jpeg from 'jpeg-js';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';

const PIN = '482915';
const A = { kind: 'prescription', date_as_printed: '2083-08-09', facility: 'Namuna Clinic (SAMPLE)', clinician: null, results: [],
  medicines: [{ as_written: 'Tab Glucofix 2', dose: '1-0-0', duration: null }, { as_written: 'Tab Metformin 500 mg', dose: '1-0-1', duration: null }], notes: [] };
const V = { words: [], lines: ['Namuna Clinic (SAMPLE)', '2083-08-09', 'Tab Glucofix 2 1-0-0', 'Tab Metformin 500 mg 1-0-1'] };
const PHOTO = Buffer.from(jpeg.encode({ data: Buffer.alloc(300 * 200 * 4, 180), width: 300, height: 200 }, 90).data);

test('the doctor sees "Not found on the DDA register" for a line that is not on it', async () => {
  const sms = memorySender();
  const app = createApp({ sms, secureCookies: false, storePath: join(mkdtempSync(join(tmpdir(), 'abk-dv-')), 'store.json'), photos: true,
    readers: { claude: async () => ({ data: A, usd: 0.03 }), vision: async () => ({ data: V, usd: 0.0015 }) }, readingLimits: { logger: { log() {}, error() {} } } });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port, jar = {};
  const call = async (p, method = 'GET', body, headers = {}) => {
    const h = { ...headers }; if (body !== undefined && !h['content-type']) h['content-type'] = 'application/json';
    const ck = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); if (ck) h.cookie = ck;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  try {
    await call('/api/auth/code', 'POST', { phone: '9841000002' });
    const code = sms.sent.at(-1).text.match(/\d{6}/)[0];
    const ver = await call('/api/auth/verify', 'POST', { phone: '9841000002', code });
    await call('/api/auth/pin', 'POST', { ticket: ver.json.ticket, pin: PIN });
    const id = (await call('/api/papers', 'POST', PHOTO, { 'content-type': 'image/jpeg', 'x-abhilekh-upload': '1' })).json.papers[0].id;
    for (let i = 0; i < 200 && !app.reading.idle(); i++) await new Promise(r => setTimeout(r, 5));
    const f = v => ({ value: v, ok: true });
    const done = await call('/api/papers/' + id + '/confirm', 'POST', { date: f('2083-08-09'), facility: 'Namuna Clinic (SAMPLE)', clinician: '', results: [],
      medicines: [{ as_written: f('Tab Glucofix 2'), dose: f('1-0-0'), duration: { value: '', none: true } }, { as_written: f('Tab Metformin 500 mg'), dose: f('1-0-1'), duration: { value: '', none: true } }] });
    assert.equal(done.status, 200, JSON.stringify(done.json));
    const sh = await call('/api/shares', 'POST', { docs: [done.json.docs[0].id], minutes: 15, pin: PIN });
    const view = (await fetch(base + '/api/s/' + sh.json.id).then(r => r.json())).docs[0].medicines;
    const brand = view.find(m => m.as_written === 'Tab Glucofix 2'), generic = view.find(m => m.as_written === 'Tab Metformin 500 mg');
    assert.equal(brand.dda, 'not_found');           // doctor.js shows the flag: no register entry and dda "not_found"
    assert.ok(!brand.register);
    assert.notEqual(generic.dda, 'not_found');      // a listed medicine gets no flag
    const page = readFileSync(new URL('../public/doctor.js', import.meta.url), 'utf8');
    assert.match(page, /!r&&m\.dda==='not_found'\)row\.append\(el\('div',\{class:'mute'\},'Not found on the DDA register: shown as written\.'\)\)/);
  } finally { srv.closeAllConnections(); srv.close(); }
});
