// R4.6 one front door and R4.7 country packs. SAMPLE data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { readPacks, choosePack, packProblems, publicPack, PACK_KEYS } from '../pack.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKS = join(HERE, '..', 'packs');

async function serve(opts = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'abk-pack-'));
  const app = createApp({ secureCookies: false, storePath: join(dir, 'store.json'), readingLimits: { logger: { log() {}, error() {} } }, ...opts });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { base: 'http://127.0.0.1:' + srv.address().port, close: () => new Promise(r => srv.close(r)), dir };
}

test('the shipped packs: Nepal by default, one SAMPLE pack, both pass every check', () => {
  const { packs, refused } = readPacks(PACKS);
  assert.deepEqual(refused, {});
  assert.deepEqual(Object.keys(packs).sort(), ['np', 'sample']);
  assert.equal(choosePack(packs).pack.id, 'np');
  assert.equal(choosePack(packs, 'sample').pack.id, 'sample');
  assert.match(choosePack(packs, 'xx').note, /using Nepal/);
  assert.equal(packs.np.publisher, 'Abhilekh'); assert.match(packs.np.version, /^\d+\.\d+\.\d+$/);
  assert.ok(packs.sample.sample && /SAMPLE/.test(packs.sample.name) && /SAMPLE/.test(packs.sample.publisher));
  assert.ok(Object.isFrozen(packs.np) && Object.isFrozen(packs.np.languages));
});

test('a pack may change only what is shown, never what is stored or a rule', () => {
  const good = JSON.parse(readFileSync(join(PACKS, 'np.json'), 'utf8'));
  assert.deepEqual(packProblems(good), []);
  for (const bad of ['share_minutes', 'readers', 'store', 'units', 'advice', 'reminders', 'rules'])
    assert.ok(packProblems({ ...good, [bad]: 1 }).some(m => m.includes(`"${bad}"`)), bad);
  assert.ok(packProblems({ ...good, languages: ['fr'] }).length);
  assert.ok(packProblems({ ...good, languages: [] }).length);
  assert.ok(packProblems({ ...good, calendars: ['BS', 'BS'] }).length);
  assert.ok(packProblems({ ...good, version: 'v1' }).length);
  assert.ok(packProblems({ ...good, publisher: '' }).length);
  assert.ok(packProblems({ ...good, sample: true }).length, 'a sample pack must say SAMPLE');
  for (const url of ['http://example.org/', 'javascript:alert(1)', 'https://u:p@example.org/', 'https://example.org/ x'])
    assert.ok(packProblems({ ...good, national_record: { label: 'X', url } }).length, url);
  assert.ok(packProblems({ ...good, national_record: { label: 'X', url: 'https://example.org/', id: 'p' } }).length);
  assert.ok(packProblems({ ...good, name: '<b>x</b>' }).length);
  assert.deepEqual(Object.keys(publicPack(readPacks(PACKS).packs.np)).sort(), PACK_KEYS.filter(k => k !== 'format').sort());
});

test('a broken or duplicate pack file is left out with its reasons, never half-used', () => {
  const dir = mkdtempSync(join(tmpdir(), 'abk-packs-'));
  const np = readFileSync(join(PACKS, 'np.json'), 'utf8');
  writeFileSync(join(dir, 'a.json'), np);
  writeFileSync(join(dir, 'b.json'), np);
  writeFileSync(join(dir, 'c.json'), '{ not json');
  writeFileSync(join(dir, 'd.json'), JSON.stringify({ ...JSON.parse(np), id: 'dd', share_minutes: 600 }));
  const { packs, refused } = readPacks(dir);
  assert.deepEqual(Object.keys(packs), ['np']);
  assert.deepEqual(Object.keys(refused).sort(), ['b.json', 'c.json', 'd.json']);
  assert.equal(choosePack({}, '').pack.id, 'np', 'the built-in Nepal pack when np.json is missing');
  assert.deepEqual(publicPack(choosePack({}, '').pack), publicPack(readPacks(PACKS).packs.np), 'built-in Nepal matches np.json');
  assert.equal(Object.keys(readPacks(join(dir, 'nope')).packs).length, 0);
});

test('GET /api/pack is public and gives display settings only; a pack changes nothing that is stored', async () => {
  const s = await serve();
  try {
    const r = await fetch(s.base + '/api/pack');
    assert.equal(r.status, 200);
    const p = await r.json();
    assert.equal(p.id, 'np'); assert.deepEqual(p.languages, ['ne', 'en']); assert.deepEqual(p.calendars, ['BS', 'AD']);
    assert.equal(p.national_record, null);
  } finally { await s.close(); }
  const sample = readPacks(PACKS).packs.sample;
  const t = await serve({ pack: sample });
  try {
    const p = await (await fetch(t.base + '/api/pack')).json();
    assert.equal(p.id, 'sample'); assert.equal(p.national_record.url, 'https://example.org/');
    const sh = await fetch(t.base + '/api/shares', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(sh.status, 401, 'a pack opens nothing');
  } finally { await t.close(); }
});

test('one front door: the first screen points to My records and Clinic or doctor, and opens no record', async () => {
  const s = await serve();
  try {
    const html = await (await fetch(s.base + '/')).text();
    for (const id of ['startSignIn', 'startClinic', 'startTry', 'doorClinic', 'packLine']) assert.match(html, new RegExp(`id="${id}"`), id);
    assert.match(html, /<strong>My records<\/strong>/);
    assert.match(html, /<strong>Clinic or doctor<\/strong>/);
    const door = html.slice(html.indexOf('id="doorClinic"'), html.indexOf('</section>', html.indexOf('id="doorClinic"')));
    assert.match(door, /It opens no one's record\./);
    const links = [...door.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(links, ['https://clinic.abhilekh.org/'], 'the door only links out to Aangan');
    // Share, check-in and SMART Health Link addresses skip the door: they are their own pages or are handled before it.
    assert.equal((await fetch(s.base + '/s/abcdefgh234567')).status, 200);
    assert.equal((await fetch(s.base + '/shl')).status, 200);
    const share = await (await fetch(s.base + '/s/abcdefgh234567')).text();
    assert.doesNotMatch(share, /startClinic/);
  } finally { await s.close(); }
});
