import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { createApp } from '../server.mjs';

// "Try it first" (6 Dec 2026): a read-only SAMPLE record that anyone can open without an account.
async function start() {
  const app = createApp({ storePath: join(mkdtempSync(join(tmpdir(), 'abh-guest-')), 'store.json'), secureCookies: false });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  return { base, close: () => { srv.closeAllConnections(); srv.close(); } };
}

test('the SAMPLE preview opens without signing in and holds only invented SAMPLE data', async () => {
  const s = await start();
  const r = await fetch(s.base + '/api/sample');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('set-cookie'), null); // no session, no account, nothing saved
  const g = await r.json();
  assert.equal(g.guest, true);
  assert.match(g.label, /SAMPLE/);
  assert.ok(g.docs.length >= 2);
  for (const d of g.docs) {
    assert.equal(d.origin, 'sample');
    assert.ok(d.facility.includes('(fictional)'), 'every SAMPLE paper says it is fictional: ' + d.facility);
    for (const x of d.results) assert.equal(x.img, undefined); // no crops in the preview
  }
  assert.ok(g.docs.some(d => d.kind === 'prescription' && d.medicines.length), 'a SAMPLE prescription shows the medicines card');
  assert.ok(g.stated.allergies.length, 'a SAMPLE told allergy shows the allergies card');
  assert.deepEqual(g.papers, []);
  assert.equal(g.photos, false);
  assert.equal(g.voice, 'phone', 'Demo shows Read aloud, in the phone\'s own voice');
  s.close();
});

test('the preview opens nothing else: the rest of the patient side still needs sign-in', async () => {
  const s = await start();
  for (const p of ['/api/record', '/api/shares', '/api/me']) assert.equal((await fetch(s.base + p)).status, 401, p);
  const post = await fetch(s.base + '/api/record/sample', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(post.status, 401);
  s.close();
});

test('the invented SAMPLE data file says it is invented and names no real place', () => {
  const g = JSON.parse(readFileSync(new URL('../data/sample-guest.json', import.meta.url), 'utf8'));
  assert.match(g.about, /fictional|Invented/);
  for (const d of g.docs) for (const k of ['facility', 'clinician']) assert.ok(d[k].includes('(fictional)'), k);
});

// Nepali first (6 Dec 2026): with no choice saved on this phone, the app is in Nepali and the first screen asks.
function loadI18n(store) {
  const doc = { readyState: 'complete', documentElement: {}, body: { nodeType: 1, nodeName: 'BODY', childNodes: [], hasAttribute: () => false }, title: '', querySelectorAll: () => [], addEventListener() {} };
  const win = { dispatchEvent() {} };
  const ctx = { window: win, document: doc, localStorage: { getItem: k => store[k], setItem: (k, v) => { store[k] = v; } }, navigator: { language: 'en-US' }, MutationObserver: class { observe() {} }, Event: class {} };
  ctx.window = Object.assign(win, ctx);
  vm.runInNewContext(readFileSync(new URL('../public/i18n.js', import.meta.url), 'utf8'), ctx);
  return win.i18n;
}

test('Nepali is the default, even on an English phone, until a language is chosen', () => {
  const store = {};
  const i = loadI18n(store);
  assert.equal(i.lang(), 'ne');
  assert.equal(i.chosen(), false);
  i.set('en');
  assert.equal(i.chosen(), true);
  assert.equal(store.abhLang, 'en');
  const again = loadI18n(store);
  assert.equal(again.lang(), 'en');
  assert.equal(again.chosen(), true);
});

test('every new line on the preview, kinds and allergies-and-medicines card has Nepali', () => {
  const i = loadI18n({ abhLang: 'ne' });
  const lines = ['Not sure yet?', 'Try it first, without an account', 'Sign in or create an account', 'Sign in to do this', 'Keep looking',
    'All', 'Lab results', 'Medicines', 'X-ray and scans', 'Other', 'Allergies and medicines', 'Medicines written on your papers',
    'Told by you · not from a paper', 'No medicines on your checked papers yet.', 'Papers of Parbati (SAMPLE)'];
  for (const l of lines) assert.ok(/[ऀ-ॿ]/.test(i.tr(l)), 'no Nepali for: ' + l);
  // and the paper's own words stay as printed
  for (const l of ['Tab. Amlodipine 5 mg', '1-0-0', 'Namuna Health Clinic (fictional)']) assert.equal(i.tr(l), l);
});

test('no advice: the new screen words never say what a medicine or allergy means', () => {
  const src = readFileSync(new URL('../public/patient.js', import.meta.url), 'utf8');
  const pin = src.slice(src.indexOf('function paintPin()'), src.indexOf('function paint(){'));
  assert.ok(pin.length > 200);
  assert.doesNotMatch(pin, /\b(should|safe|dangerous|normal|high|low|stop taking|current)\b/i);
});
