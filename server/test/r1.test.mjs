// R1, find and follow (18 Dec 2026): the timeline by the paper's date, exact search, and the same test side by side.
// public/find.js is loaded on its own, as the browser loads it. SAMPLE content only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.runInNewContext(readFileSync(new URL('../public/find.js', import.meta.url), 'utf8'), ctx);
const F = ctx.abkFind;
const BSM = JSON.parse(readFileSync(new URL('../public/bs-months.json', import.meta.url), 'utf8'));
const Y = 2026;
const day = r => new Date(r.key * 864e5).toISOString().slice(0, 10);
const plain = x => JSON.parse(JSON.stringify(x));

const DOCS = [
  { id: 'd1', title: 'Lab report', facility: 'Namuna Lab (SAMPLE)', date: '2083-08-09', origin: 'sample', paper: 'p1',
    results: [{ test: 'HbA1c', value: '7.1', unit: '%', range: '4.0-5.6', flag: 'H' }, { test: 'FBS', value: '126', unit: 'mg/dL', range: '70-110', flag: 'H' }],
    medicines: [{ as_written: 'Tab Metformin 500 mg', dose: '1-0-1', duration: '30 days' }] },
  { id: 'd2', title: 'Lab report', facility: 'Udaharan Clinic (SAMPLE)', date: '12/06/2025', origin: 'sample', paper: 'p2',
    results: [{ test: 'Glycated Haemoglobin', value: '6.8', unit: '%', range: '4-5.6', flag: '' }, { test: 'RBS', value: '140', unit: 'mg/dL', range: '<140', flag: '' }], medicines: [] },
  { id: 'd3', title: 'Prescription', facility: 'Namuna Clinic (SAMPLE)', date: '', origin: 'sample', results: [], medicines: [{ as_written: 'Tab Metformin 500 mg', dose: '1-0-0' }] },
  { id: 'd4', title: 'Paper', facility: 'X (SAMPLE)', date: 'Mangsir, last year', origin: 'sample', results: [], medicines: [] },
  { id: 'd5', title: 'Lab report', facility: 'Namuna Lab (SAMPLE)', date: '2081-01-02', origin: 'sample', results: [{ test: 'Hemoglobin', value: '12', unit: 'g/dL', range: '12-16', flag: '' }], medicines: [] }
];

test('dates are read only to put papers in order: BS by the checked table, AD as written in Nepal, day first', () => {
  assert.equal(day(F.readDate('2083-08-09', Y, BSM)), '2026-11-25');    // 9 Mangsir 2083 BS
  assert.equal(F.readDate('2083-08-09', Y, BSM).cal, 'BS');
  assert.equal(F.readDate('२०८३/०८/०९', Y, BSM).key, F.readDate('2083-08-09', Y, BSM).key); // Nepali digits
  assert.equal(day(F.readDate('24/11/2026', Y)), '2026-11-24');
  assert.equal(day(F.readDate('11/24/2026', Y)), '2026-11-24');           // only when the numbers say so
  assert.equal(day(F.readDate('03/04/2026', Y)), '2026-04-03');           // day first otherwise
  assert.equal(day(F.readDate('Dec 12, 2026', Y)), '2026-12-12');
  assert.equal(F.readDate('Mangsir, last year', Y), null);
  assert.equal(F.readDate('', Y), null);
  assert.ok(F.readDate('2083-08-09', Y, BSM).key > F.readDate('24/11/2026', Y).key); // a day apart, in the right order
});

test('the timeline: not checked first, then by year newest first, then other dates, then no date; nothing is rewritten', () => {
  const g = plain(F.timeline(DOCS, [{ id: 'p9', status: 'ready' }, { id: 'p1', status: 'confirmed' }], Y, BSM));
  assert.deepEqual(g.map(x => x.label), ['Date not checked', '2083 BS', '2025 AD', '2081 BS', 'Date written another way', 'No date on the paper']);
  assert.deepEqual(g[0].papers.map(p => p.id), ['p9']);                   // a checked paper is not listed twice
  assert.deepEqual(g.flatMap(x => x.docs.map(d => d.date)), ['2083-08-09', '12/06/2025', '2081-01-02', 'Mangsir, last year', '']); // as typed
  // an old paper added today falls into its own year, not today's
  const old = { id: 'd6', title: 'Lab report', facility: 'X (SAMPLE)', date: '2070-05-01', results: [], medicines: [] };
  assert.equal(plain(F.timeline([old, ...DOCS], [], Y, BSM)).at(-3).label, '2070 BS');
});

test('search is exact: whole words of the printed name or a listed spelling, never part of a word, never a guess', () => {
  const names = q => plain(F.search(DOCS, q, Y, BSM).map(x => x.name + '@' + x.doc.id));
  assert.deepEqual(names('HbA1c'), ['HbA1c@d1', 'Glycated Haemoglobin@d2']);   // listed spelling, newest paper first
  assert.deepEqual(names('glycated haemoglobin'), ['HbA1c@d1', 'Glycated Haemoglobin@d2']);
  assert.deepEqual(names('metformin'), ['Tab Metformin 500 mg@d1', 'Tab Metformin 500 mg@d3']); // the paper with no date last
  assert.deepEqual(names('met'), []);
  assert.deepEqual(names('metfromin'), []);                                   // no spelling correction
  assert.deepEqual(names('HBA1C'), names('hba1c'));
  assert.deepEqual(names('चिनी'), ['FBS@d1', 'RBS@d2']);                     // a listed word for every sugar test
  assert.deepEqual(names('FBS'), ['FBS@d1']);                                 // fasting is not random
  assert.deepEqual(names('  '), []);
});

test('the same test side by side: only names that mean the very same test, values exactly as printed', () => {
  const seen = plain(F.seenTwice(DOCS, Y, BSM));
  assert.deepEqual(seen.map(g => g.key), ['hba1c']);                     // FBS and RBS are never put together
  assert.deepEqual(seen[0].items.map(i => [i.doc.date, i.value, i.unit, i.range, i.flag]), [['2083-08-09', '7.1', '%', '4.0-5.6', 'H'], ['12/06/2025', '6.8', '%', '4-5.6', '']]);
  assert.equal(F.sameKey('Haemoglobin'), F.sameKey('Hb'));
  assert.notEqual(F.sameKey('Hemoglobin'), F.sameKey('HbA1c'));
});

test('no advice: R1 code has no arrows, no colours for values and no words saying better or worse', () => {
  const find = readFileSync(new URL('../public/find.js', import.meta.url), 'utf8');
  const pj = readFileSync(new URL('../public/patient.js', import.meta.url), 'utf8');
  const r1 = pj.slice(pj.indexOf('// ---- R1, find and follow'), pj.indexOf('function paint(){')) +
    pj.slice(pj.indexOf('// R1.4 values as items'), pj.indexOf('paintSeen();paintFind();'));
  assert.ok(r1.includes('Each value on its own'));
  for (const src of [find.replace(/^\s*\/\/.*$/gm, ''), r1.replace(/^\s*\/\/.*$/gm, '')]) {
    assert.ok(!/[↑↓▲▼⬆⬇]|&uarr;|&darr;/.test(src), 'an arrow');
    assert.ok(!/\b(better|worse|improv\w*|normal|abnormal|high|low|rising|falling)\b/i.test(src), 'a word that judges');
    assert.ok(!/color:|background:/.test(src), 'a colour');
  }
});

test('What changed, values as items and Family home: every value of one test, every value on its own, the newest date as typed', () => {
  const same = plain(F.sameTest(DOCS, 'Glycated Haemoglobin', Y, BSM).map(i => [i.doc.id, i.value]));
  assert.deepEqual(same, [['d1', '7.1'], ['d2', '6.8']]);                      // newest paper first, both spellings
  assert.deepEqual(plain(F.sameTest(DOCS, 'FBS', Y, BSM).map(i => i.doc.id)), ['d1']); // never mixed with RBS
  assert.deepEqual(plain(F.values(DOCS, 'result', Y, BSM).map(i => i.name + '@' + i.doc.id)),
    ['HbA1c@d1', 'FBS@d1', 'Glycated Haemoglobin@d2', 'RBS@d2', 'Hemoglobin@d5']);
  assert.deepEqual(plain(F.values(DOCS, 'medicine', Y, BSM).map(i => i.doc.id)), ['d1', 'd3']);
  const it = F.values(DOCS, 'result', Y, BSM)[0];                              // each row carries what R1.4 lists
  assert.deepEqual(plain([it.name, it.value, it.unit, it.range, it.flag, it.doc.date, it.doc.paper]), ['HbA1c', '7.1', '%', '4.0-5.6', 'H', '2083-08-09', 'p1']);
  assert.equal(F.newestDate(DOCS, Y, BSM), '2083-08-09');                      // as typed, never converted
  assert.equal(F.newestDate([{ date: '12/06/2025' }, { date: '2081-01-02' }], Y, BSM), '12/06/2025');
  assert.equal(F.newestDate([{ date: '' }, { date: 'Mangsir, last year' }], Y, BSM), null);
  assert.equal(F.newestDate([], Y, BSM), null);
});
