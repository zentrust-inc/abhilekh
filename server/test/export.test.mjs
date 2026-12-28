// Download my record (decided 26 Nov 2026). SAMPLE content only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';

const PIN = '482915';
async function start() {
  const sms = memorySender();
  const app = createApp({ sms, secureCookies: false, storePath: join(mkdtempSync(join(tmpdir(), 'abk-exp-')), 'store.json') });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const signUp = async num => {
    const jar = {};
    const call = async (p, method = 'GET', body) => {
      const h = {}; if (body !== undefined) h['content-type'] = 'application/json';
      const ck = Object.entries(jar).filter(([, v]) => v).map(([k, v]) => k + '=' + v).join('; '); if (ck) h.cookie = ck;
      const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
      let json = null; try { json = await r.json(); } catch {}
      return { status: r.status, json };
    };
    await call('/api/auth/code', 'POST', { phone: num });
    const code = sms.sent.filter(m => m.to === num).at(-1).text.match(/\d{6}/)[0];
    const v = await call('/api/auth/verify', 'POST', { phone: num, code });
    await call('/api/auth/pin', 'POST', { ticket: v.json.ticket, pin: PIN });
    return call;
  };
  const anon = async p => { const r = await fetch(base + p); return { status: r.status, json: await r.json().catch(() => null) }; };
  return { base, signUp, anon, close: () => { srv.closeAllConnections(); srv.close(); } };
}

test('download needs no PIN and holds exactly what the record holds, labelled, with no photos inside', async () => {
  const s = await start();
  try {
    const me = await s.signUp('9800000001');
    await me('/api/stated/allergies', 'POST', { substance: 'Penicillin', reaction: 'Rash' });
    const r = await me('/api/record/export', 'POST', {});
    assert.equal(r.status, 200);
    const x = r.json;
    assert.equal(x.format, 'abhilekh.export.v2');
    assert.match(x.stamp, /^Copy made by the patient on \d{4}-\d{2}-\d{2} · from Abhilekh · Not institution-verified$/);
    assert.deepEqual(x.allergies_told.map(a => [a.substance, a.reaction, a.source]), [['Penicillin', 'Rash', 'Told by the patient · not from a paper']]);
    const sum = (await me('/api/record')).json;
    assert.equal(x.papers.filter(p => p.kind !== 'not_checked').length, sum.docs.length);
    for (const p of x.papers.filter(p => p.kind !== 'not_checked')) for (const v of p.results) assert.deepEqual(Object.keys(v), ['test', 'value', 'unit', 'range', 'flag', 'where', 'changed']);
    const txt = JSON.stringify(x);
    assert.ok(!/base64|data:image|"img"/.test(txt), 'no photo or crop is embedded');
  } finally { s.close(); }
});

test('download without signing in is refused', async () => {
  const s = await start();
  try {
    const r = await fetch(s.base + '/api/record/export', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"pin":"482915"}' });
    assert.notEqual(r.status, 200);
  } finally { s.close(); }
});

// ---- v2 (28 Dec 2026): the whole record. SAMPLE content only. ----
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import jpeg from 'jpeg-js';
import { createHash } from 'node:crypto';

const W = (text, x, y) => [text, [[x, y], [x + text.length * 10, y], [x + text.length * 10, y + 20], [x, y + 20]]]; // as reader/vision.mjs gives them
const CLAUDE = { kind: 'lab_report', date_as_printed: '2083-08-09', facility: 'Namuna Lab', clinician: '', medicines: [], notes: [],
  results: [{ test: 'Glucose', value: '126', unit: 'mg/dL', range: '70-110', flag: 'H' }, { test: 'Urea', value: '30', unit: 'mg/dL', range: '15-40', flag: '' }, { test: 'Sodium', value: '140', unit: 'mmol/L', range: '135-145', flag: '' }] };
const VISION = { words: [W('Namuna', 10, 10), W('Lab', 90, 10), W('2083-08-09', 10, 50), W('Glucose', 10, 100), W('126', 200, 100), W('Urea', 10, 140), W('30', 200, 140), W('Sodium', 10, 180), W('140', 200, 180)],
  lines: ['Namuna Lab', '2083-08-09', 'Glucose 126 mg/dL 70-110 H', 'Urea 30 mg/dL 15-40', 'Sodium 140 mmol/L 135-145'] };
const photo = () => jpeg.encode({ width: 400, height: 300, data: Buffer.alloc(400 * 300 * 4, 200) }, 80).data;

test('v2 carries the first reading, what she changed, where each line stands, and leaves the price out', async () => {
  const sms = memorySender();
  const app = createApp({ sms, secureCookies: false, photos: true, storePath: join(mkdtempSync(join(tmpdir(), 'abk-exp2-')), 'store.json'),
    readers: { claude: async () => ({ data: CLAUDE, usd: 0.02, model: 'reader-a' }), vision: async () => ({ data: VISION, usd: 0.001, model: 'reader-b' }) }, readingLimits: { logger: { log() {}, error() {} } } });
  const srv = http.createServer(app.handler); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port, jar = {};
  const call = async (p, body, headers = { 'content-type': 'application/json' }) => {
    const r = await fetch(base + p, { method: body === undefined ? 'GET' : 'POST', headers: { ...(body === undefined ? {} : headers), cookie: Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ') }, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  try {
    await call('/api/auth/code', { phone: '9800000002' });
    const v = await call('/api/auth/verify', { phone: '9800000002', code: sms.sent.at(-1).text.match(/\d{6}/)[0] });
    await call('/api/auth/pin', { ticket: v.json.ticket, pin: PIN });
    const img = photo(), up = { 'content-type': 'image/jpeg', 'x-abhilekh-upload': '1' };
    assert.ok((await call('/api/papers', img, up)).status < 300);
    let rec; for (let i = 0; i < 100; i++) { rec = (await call('/api/record')).json; if (rec.papers[0]?.status === 'ready') break; await new Promise(r => setTimeout(r, 20)); }
    const p = rec.papers[0]; assert.equal(p.status, 'ready');
    // not checked yet: the reading is in the copy, labelled
    const before = (await call('/api/record/export', {})).json.papers[0];
    assert.equal(before.kind, 'not_checked');
    assert.equal(before.reading.source, 'Found by the readers · not checked by the patient');
    assert.equal(before.reading.found.results.length, 3);
    // she removes the first line and types another value for the second
    const f = (value, ok = true) => ({ value, ok });
    const line = (x, value = x.value) => ({ test: f(x.test), value: f(value), unit: f(x.unit), range: f(x.range), flag: x.flag ? f(x.flag) : { none: true } });
    const c = await call('/api/papers/' + p.id + '/confirm', { date: f('2083-08-09'), facility: 'Namuna Lab', clinician: '', medicines: [], results: [{ removed: true }, line(CLAUDE.results[1], '36'), line(CLAUDE.results[2])] });
    assert.equal(c.status, 200, JSON.stringify(c.json));
    const x = (await call('/api/record/export', {})).json, d = x.papers[0];
    assert.equal(x.format, 'abhilekh.export.v2');
    assert.deepEqual(d.results.map(r => [r.test, r.value, r.changed]), [['Urea', '36', { value: '30' }], ['Sodium', '140', null]]);
    assert.equal(d.changed, null);
    assert.deepEqual(d.results.map(r => r.where), CLAUDE.results.slice(1).map((_, i) => d.reading.found.results[i + 1].vregion?.box || null));
    assert.ok(d.results.every(r => Array.isArray(r.where) && r.where.length === 4), 'each line has its place on the photo');
    assert.equal(d.reading.found.results[0].test.text, 'Glucose'); // the line she removed is still in the reading
    assert.deepEqual(d.reading.text_lines, VISION.lines);
    assert.deepEqual(d.reading.readers, ['reader-a', 'reader-b']);
    assert.equal(d.photo.sha256, createHash('sha256').update(img).digest('hex'));
    assert.equal(d.photo.file, 'photos/' + p.id + '.jpg');
    assert.ok(!/"usd"|"img"|data:image/.test(JSON.stringify(x)));
    // a doctor's share never carries the readers' unchecked words
    const s = await call('/api/shares', { docs: [c.json.docs[0].id], minutes: 15, pin: PIN, who: '' });
    const list = (await call('/api/shares')).json.shares; assert.equal(list.length, 1, JSON.stringify(s.json));
    const seen = await (await fetch(base + '/api/s/' + list[0].id)).text();
    assert.match(seen, /Urea/); assert.ok(!/"lines"|"row"|"box"|"changed"|"vregion"|Glucose/.test(seen));
  } finally { srv.closeAllConnections(); srv.close(); }
});

test('a line confirmed before v2 says nothing it does not know', async () => {
  const { buildExport } = await import('../export.mjs');
  const x = buildExport({ name: '', docs: [{ id: 'd1', paperId: 'p1', origin: 'photo', results: [{ test: 'Urea', value: '36' }], medicines: [] }], papers: [{ id: 'p1', mime: 'image/jpeg', sha256: 'a', status: 'confirmed', reading: { results: [{ value: { text: '30' } }] } }] }, { madeAt: '2026-12-28T00:00:00.000Z' });
  assert.equal(x.papers[0].results[0].where, null); assert.equal(x.papers[0].results[0].changed, null);
  assert.equal(x.papers[0].reading.found.results[0].value.text, '30');
});

test('the ZIP opens in an ordinary unzip program and every file is byte for byte the same', () => {
  const ctx = { TextEncoder }; vm.runInNewContext(readFileSync(new URL('../public/zip.js', import.meta.url), 'utf8'), ctx);
  assert.equal(ctx.abkZip.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
  const img = photo(), z = ctx.abkZip.zipper(new Date(2026, 11, 28, 11, 30));
  z.add('record.json', new TextEncoder().encode('{"नाम":"SAMPLE"}')); z.add('photos/p1.jpg', new Uint8Array(img));
  const path = join(mkdtempSync(join(tmpdir(), 'abk-zip-')), 'a.zip'); writeFileSync(path, Buffer.concat(z.parts().map(b => Buffer.from(b))));
  // read back through the central directory, as every unzip program does
  const b = readFileSync(path), end = b.length - 22; assert.equal(b.readUInt32LE(end), 0x06054b50);
  let at = b.readUInt32LE(end + 16); const got = {};
  for (let i = 0; i < b.readUInt16LE(end + 10); i++) {
    const n = b.readUInt16LE(at + 28), size = b.readUInt32LE(at + 24), off = b.readUInt32LE(at + 42), name = b.toString('utf8', at + 46, at + 46 + n);
    got[name] = b.subarray(off + 30 + b.readUInt16LE(off + 26), off + 30 + b.readUInt16LE(off + 26) + size); at += 46 + n;
  }
  assert.deepEqual(Object.keys(got), ['record.json', 'photos/p1.jpg']);
  assert.ok(got['photos/p1.jpg'].equals(Buffer.from(img)));
  let has = true; try { execFileSync('unzip', ['-v'], { stdio: 'ignore' }); } catch { has = false; }
  if (has) execFileSync('unzip', ['-t', path], { stdio: 'ignore' }); // throws on any error
});
