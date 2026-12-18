// R4.3 QR check-in at the clinic (18 Dec 2026): the desk asks, the patient picks the papers and confirms, and the answer is
// an ordinary 15-minute share named to the clinic. SAMPLE only: invented papers and made-up numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.mjs';
import { memorySender } from '../sms.mjs';

const PIN = '482915';
async function start() {
  let t = Date.parse('2026-12-18T02:00:00Z');
  const clock = { now: () => t, advance: min => { t += min * 60000; } };
  const sms = memorySender();
  const dir = mkdtempSync(join(tmpdir(), 'abk-ci-'));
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
      return { status: r.status, json: await r.json().catch(() => null) };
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
  // The clinic desk: no account, no cookie.
  const desk = {
    start: (body, hdr = true) => fetch(base + '/api/checkin', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...(hdr ? { 'x-abhilekh-checkin': '1' } : {}) } }).then(async r => ({ status: r.status, json: await r.json() })),
    ask: (id, secret) => fetch(base + '/api/checkin/' + id + '/desk', { headers: { 'x-abhilekh-checkin': '1', 'x-abhilekh-checkin-secret': secret } }).then(async r => ({ status: r.status, json: await r.json() })),
  };
  return { clock, dir, base, signUp, phone, desk, close: async () => { srv.closeAllConnections(); srv.close(); } };
}

test('R4.3 the desk gets a QR link and a secret; nothing comes back until the patient answers', async () => {
  const s = await start();
  assert.equal((await s.desk.start({ clinic: 'Udaharan Health Post (SAMPLE)' }, false)).status, 400, 'a cross-site form cannot start one');
  assert.equal((await s.desk.start({ clinic: '   ' })).status, 400);
  const d = await s.desk.start({ clinic: 'Udaharan Health Post (SAMPLE)' });
  assert.equal(d.status, 201);
  assert.match(d.json.id, /^[a-z2-9]{20}$/);
  assert.equal(d.json.link, 'https://app.abhilekh.org/?c=' + d.json.id);
  assert.equal(d.json.expires_at, '2026-12-18T02:10:00.000Z', 'waits 10 minutes');
  assert.match(d.json.secret, /^[A-Za-z0-9_-]{43}$/);
  const kept = JSON.parse(readFileSync(join(s.dir, 'store.json'), 'utf8')).checkins[0];
  assert.notEqual(kept.secret, d.json.secret, 'only a hash of the desk\'s secret is kept');
  assert.deepEqual((await s.desk.ask(d.json.id, d.json.secret)).json, { state: 'waiting', expires_at: '2026-12-18T02:10:00.000Z' });
  assert.equal((await s.desk.ask(d.json.id, 'x'.repeat(43))).status, 404, 'a wrong secret learns nothing');
  assert.equal((await fetch(s.base + '/api/checkin/' + d.json.id + '/desk')).status, 400);
  assert.equal((await s.phone()('/api/checkin/' + d.json.id)).status, 401, 'the patient side is signed in only');
  s.clock.advance(11);
  assert.equal((await s.desk.ask(d.json.id, d.json.secret)).json.state, 'ended');
  await s.close();
});

test('R4.3 the patient picks papers and confirms; the desk gets the name typed and a 15-minute share link', async () => {
  const s = await start();
  const d = (await s.desk.start({ clinic: 'Udaharan Health Post (SAMPLE)' })).json;
  const a = await s.signUp('9841000201'), b = await s.signUp('9841000202');
  assert.deepEqual((await a('/api/checkin/' + d.id)).json, { clinic: 'Udaharan Health Post (SAMPLE)', expires_at: d.expires_at });
  assert.equal((await b('/api/checkin/' + d.id)).status, 410, 'another account cannot answer once it was opened');
  const doc = (await a('/api/record')).json.docs[0].id;
  assert.equal((await a('/api/checkin/' + d.id + '/share', 'POST', { docs: [doc], name: 'Parbati Udaharan' })).status, 400, 'needs fingerprint, face or PIN');
  assert.equal((await a('/api/checkin/' + d.id + '/share', 'POST', { docs: [], pin: PIN })).status, 400, 'nothing is picked for the patient');
  assert.equal((await b('/api/checkin/' + d.id + '/share', 'POST', { docs: [doc], pin: PIN })).status, 410);
  const sh = await a('/api/checkin/' + d.id + '/share', 'POST', { docs: [doc], name: 'Parbati Udaharan', pin: PIN, minutes: 999 });
  assert.equal(sh.status, 201);
  assert.equal(sh.json.who, 'Udaharan Health Post (SAMPLE)', 'named to the clinic that asked');
  assert.equal(sh.json.minutes, 15, 'always 15 minutes');
  assert.equal(sh.json.allowClinicSave, false, 'no copy unless the patient ticks it');
  assert.match(sh.json.log[0].t, /You checked in at Udaharan Health Post \(SAMPLE\)/);
  const ans = (await s.desk.ask(d.id, d.secret)).json;
  assert.deepEqual(ans, { state: 'shared', name: 'Parbati Udaharan', share_url: 'https://app.abhilekh.org/s/' + sh.json.id, share_expires: sh.json.expires });
  const view = await fetch(s.base + '/api/s/' + sh.json.id).then(r => r.json());
  assert.deepEqual(view.docs.map(x => x.id), [doc], 'the clinic sees only the paper picked');
  assert.equal((await a('/api/checkin/' + d.id + '/share', 'POST', { docs: [doc], pin: PIN })).status, 410, 'one answer only');
  // stopped by the patient, without a PIN: the desk sees it stopped and gets no link
  assert.equal((await a('/api/shares/' + sh.json.id + '/stop', 'POST', {})).status, 200);
  assert.deepEqual((await s.desk.ask(d.id, d.secret)).json, { state: 'stopped', name: 'Parbati Udaharan', share_url: null, share_expires: sh.json.expires });
  await s.close();
});

test('R4.3 "Not now" tells the desk no, and a check-in past 10 minutes cannot be answered', async () => {
  const s = await start();
  const a = await s.signUp('9841000203');
  const d1 = (await s.desk.start({ clinic: 'Udaharan Health Post (SAMPLE)' })).json;
  await a('/api/checkin/' + d1.id);
  assert.equal((await a('/api/checkin/' + d1.id + '/decline', 'POST', {})).status, 200);
  assert.deepEqual((await s.desk.ask(d1.id, d1.secret)).json, { state: 'declined' });
  assert.equal((await a('/api/shares')).json.shares.length, 0, 'nothing was shared');
  const d2 = (await s.desk.start({ clinic: 'Udaharan Health Post (SAMPLE)' })).json;
  await a('/api/checkin/' + d2.id);
  s.clock.advance(11);
  const doc = (await a('/api/record')).json.docs[0].id;
  assert.equal((await a('/api/checkin/' + d2.id + '/share', 'POST', { docs: [doc], pin: PIN })).status, 410);
  assert.equal((await a('/api/checkin/' + d2.id)).status, 410);
  s.clock.advance(60);
  assert.equal((await s.desk.ask(d2.id, d2.secret)).status, 404, 'gone after an hour');
  await s.close();
});
