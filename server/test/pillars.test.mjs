// Four Pillars reflection (decided 5 Dec 2026): the patient's own answers, private to her record. Invented answers only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';
import { BANK, reflectionOf } from '../pillars.mjs';

const PIN = '482915';
async function start() {
  const sms = memorySender();
  const app = createApp({ sms, secureCookies: false, storePath: join(mkdtempSync(join(tmpdir(), 'abk-pillars-')), 'store.json') });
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
  return { signUp, anon, close: () => { srv.closeAllConnections(); srv.close(); } };
}


test('the bank has 12 questions, 3 per pillar, each with three lists in English and Nepali', () => {
  assert.equal(BANK.questions.length, 12);
  for (const p of BANK.pillars) assert.equal(BANK.questions.filter(q => q.pillar === p.key).length, 3);
  for (const q of BANK.questions) {
    assert.ok(q.core.en && q.core.ne, q.id);
    assert.deepEqual(Object.keys(q.bands).sort(), ['circumstances', 'sustains', 'varies']);
    for (const b of Object.values(q.bands)) { assert.ok(b.prompt.en && b.prompt.ne); for (const c of b.choices) assert.ok(c.en && c.ne); }
  }
  assert.deepEqual(BANK.questions.filter(q => q.not_applicable).map(q => q.id), ['C2', 'I1', 'I2']);
  assert.equal(BANK.scale.length, 5);
});

test('the list follows the score: one for 1-2 and 4-5, up to three for 3; lone choices stand alone', () => {
  const one = a => reflectionOf({ answers: { A1: a } });
  assert.equal(one({ score: 2, picks: ['c0'] }).ok.answers.A1.band, 'circumstances');
  assert.match(one({ score: 2, picks: ['c0', 'c1'] }).error, /Choose one/);
  assert.equal(one({ score: 3, picks: ['c0', 'c1', 'something_else'], other: ' my  words ' }).ok.answers.A1.other, 'my words');
  assert.match(one({ score: 3, picks: ['c0', 'c1', 'c2', 'c3'] }).error, /up to three/);
  assert.match(one({ score: 5, picks: ['c9'] }).error, /list shown/);
  assert.match(one({ score: 4, picks: ['not_sure', 'c0'] }).error, /stands alone/);
  assert.equal(one({ score: 4, picks: ['skip'] }).ok.answers.A1.null_reason, 'skip');
  assert.equal(one({ score: 4 }).ok.answers.A1.picks, undefined);           // the follow-up is optional
  assert.match(one({ score: 6 }).error, /1 to 5/);
  assert.match(one({ not_applicable: true }).error, /no such option/);       // only C2, I1, I2
  const i1 = reflectionOf({ answers: { I1: { score: 1, picks: ['c5'] } } }).ok.answers.I1;   // "I rarely noticed ... afterward"
  assert.equal(i1.null_reason, 'c5');
  assert.deepEqual(reflectionOf({ answers: { I2: { not_applicable: true } } }).ok.answers.I2, { not_applicable: true, null_reason: 'not_applicable' });
  assert.equal(reflectionOf({ answers: {} }).error, 'Answer at least one question, or skip this for now.');
  assert.equal(reflectionOf({ answers: { Z9: { score: 1 } } }).error, 'Unknown question.');
});

test('a reflection is kept as answered, with no score or meaning added; deleting needs the PIN; no share includes it', async () => {
  const s = await start();
  try {
    const me = await s.signUp('9841000401');
    const r = await me('/api/reflections', 'POST', { answers: { A1: { score: 3, picks: ['c0'] }, C2: { not_applicable: true } }, notes: { aahar: 'SAMPLE note', nope: 'x' } });
    assert.equal(r.status, 400);                                             // unknown pillar note
    const ok = await me('/api/reflections', 'POST', { answers: { A1: { score: 3, picks: ['c0'] }, C2: { not_applicable: true } }, notes: { aahar: 'SAMPLE note' } });
    assert.equal(ok.status, 201);
    const f = ok.json.reflections[0];
    assert.deepEqual(Object.keys(f).sort(), ['answers', 'at', 'bank', 'id', 'notes']);   // no total, no average, no advice
    assert.deepEqual(f.answers.A1, { score: 3, band: 'varies', picks: ['c0'] });
    assert.equal(f.answers.V1.skipped, true);
    assert.equal(f.notes.aahar, 'SAMPLE note');
    await me('/api/record/sample', 'POST', {});
    const sh = await me('/api/shares', 'POST', { docs: ['L21'], stated: true, details: true, reflections: true, minutes: 15, pin: PIN });
    const seen = await s.anon('/api/s/' + sh.json.id);
    assert.equal(JSON.stringify(seen.json).includes('SAMPLE note'), false);
    const ex = await me('/api/record/export', 'POST', {});
    assert.equal(ex.json.reflections_told.length, 1);                        // her download has everything
    assert.equal((await me(`/api/reflections/${f.id}/delete`, 'POST', { pin: '000000' })).status, 401);
    const d = await me(`/api/reflections/${f.id}/delete`, 'POST', { pin: PIN });
    assert.equal(d.status, 200);
    assert.deepEqual(d.json.reflections, []);
  } finally { s.close(); }
});
