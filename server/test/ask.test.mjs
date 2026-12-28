// Ask my papers (28 Dec 2026). public/find.js, speak.js and ask.js are loaded as the browser loads them. SAMPLE only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const ctx = {}; for (const f of ['find.js', 'speak.js', 'ask.js']) vm.runInNewContext(read(f), ctx);
const A = ctx.abkAsk, S = ctx.abkSpeak, BSM = JSON.parse(read('bs-months.json'));
const R = (test, value, unit = 'mg/dL', range = '', flag = '') => ({ test, value, unit, range, flag });
const DOCS = [
  { id: 'd1', title: 'Lab report', facility: 'Namuna Lab', date: '2082-05-10', results: [R('FBS', '140', 'mg/dL', '70-110', 'H'), R('Creatinine', '0.9')], medicines: [] },
  { id: 'd2', title: 'Lab report', facility: 'Udaharan Lab', date: '2083-08-09', results: [R('FBS', '126', 'mg/dL', '70-110', 'H'), R('HbA1c', '7.1', '%', '4.0-5.6', 'H')], medicines: [] },
  { id: 'd3', title: 'Prescription', facility: 'Namuna Clinic', date: '2083-08-10', results: [], medicines: [{ as_written: 'Tab Metformin 500 mg', dose: '1-0-1', duration: '30 days' }] },
  { id: 'd4', title: 'Prescription', facility: 'Namuna Clinic', date: '2081-01-10', results: [], medicines: [{ as_written: 'Tab Amlodipine 5 mg', dose: '1-0-0' }] },
];
const REC = { docs: DOCS, papers: [{ status: 'confirmed' }, { status: 'ready' }], stated: { allergies: [] }, label: 'Parbati (SAMPLE)', person: 'p1', people: [{ id: 'p1', name: 'Parbati (SAMPLE)' }, { id: 'p2', name: 'Hari' }] };
const ask = (q, rec = REC, o) => JSON.parse(JSON.stringify(A.answer(q, rec, 2026, BSM, o)));
const got = (q, rec, o) => ask(q, rec, o).groups.flatMap(g => g.items.map(i => i.name + ' ' + (i.value || '') + '@' + i.doc.id));

test('the newest value, asked in English or Nepali, however the name is said', () => {
  for (const q of ['What was my last sugar?', 'blood sugar', 'मेरो पछिल्लो चिनी कति थियो?', 'मेरो चिनीको रिपोर्ट', 'सुगर कति छ', 'fasting blood sugar']) assert.deepEqual(got(q), ['FBS 126@d2'], q);
  for (const q of ['what is my HbA1c', 'my hb a1c', 'एचबीए१सी कति थियो', 'glycated haemoglobin result']) assert.deepEqual(got(q), ['HbA1c 7.1@d2'], q);
  assert.deepEqual(got('क्रियाटिनिन कति थियो'), ['Creatinine 0.9@d1']);
});

test('two tests in one question give two answers', () => {
  const a = ask('my creatinine and hba1c'); assert.deepEqual(a.groups.map(g => g.items[0].value), ['0.9', '7.1']);
});

test('another time than the newest shows every value, so none is picked wrongly', () => {
  for (const q of ['what was my sugar last year', 'sugar in 2082', 'my first sugar', 'how has my sugar changed', 'पहिलेको चिनी कति थियो', '२०८२ को चिनी']) {
    const a = ask(q); assert.equal(a.groups[0].order, 'all', q); assert.equal(a.groups[0].items.length, 2, q);
  }
});

test('medicines: by the printed name, or the newest paper that has any; never a mapped name', () => {
  assert.deepEqual(got('my metformin dose'), ['Tab Metformin 500 mg @d3']);
  for (const q of ['what medicines am I taking', 'मेरो औषधि के के हो', 'कुन दवाई']) { assert.deepEqual(got(q), ['Tab Metformin 500 mg @d3'], q); assert.equal(ask(q).medicines, true); }
  assert.deepEqual(got('my metfromin'), []); assert.equal(ask('my metfromin').kind, 'unknown'); // a wrong spelling is not corrected
});

test('nothing on the papers: it says so, and says what was not looked at', () => {
  const a = ask('my TSH'); assert.equal(a.kind, 'lines'); assert.equal(a.groups[0].order, 'none'); assert.equal(a.waiting, 1);
  assert.equal(ask('how are you').kind, 'unknown'); assert.equal(ask('my blood test').kind, 'unknown'); assert.equal(ask('500 mg').kind, 'unknown'); assert.equal(ask('').kind, 'unknown');
});

test('a question about someone else is not answered from these papers until she says so', () => {
  for (const q of ["my mother's sugar", 'आमाको चिनी कति थियो', 'बुबाको चिनी', "what is Hari's sugar", 'hari sugar']) assert.equal(ask(q).kind, 'person', q);
  assert.deepEqual(got('आमाको चिनी कति थियो', REC, { here: true }), ['FBS 126@d2']);
  assert.deepEqual(got('Parbati sugar'), ['FBS 126@d2']);                                   // the person whose papers are open
  assert.deepEqual(got('आमाको चिनी', { ...REC, label: 'आमा', people: [{ id: 'p1', name: 'आमा' }] }), ['FBS 126@d2']);
});

test('no advice: a question about good or bad gets the printed line and the plain note', () => {
  for (const q of ['is my sugar high', 'is my sugar normal?', 'मेरो चिनी बढी छ?', 'चिनी ठीक छ']) { const a = ask(q); assert.equal(a.judge, true, q); assert.deepEqual(got(q), ['FBS 126@d2'], q); }
  const said = A.words(A.answer('is my sugar high', REC, 2026, BSM), 'en', S);
  assert.match(said, /126, mg\/dL/); assert.match(said, /printed range: 70 to 110/); assert.match(said, /does not say what a result means/);
  assert.ok(!/\bhigh\b|\bnormal\b|\bbad\b/i.test(said));
});

test('when the newest cannot be known, nothing is called the newest', () => {
  const nod = { ...DOCS[0], id: 'd9', date: '', results: [R('FBS', '99')] };
  assert.equal(ask('my sugar', { ...REC, docs: [nod] }).groups[0].order, 'all');
  const a = ask('my sugar', { ...REC, docs: [...DOCS, nod] }).groups[0]; assert.equal(a.order, 'newest'); assert.equal(a.undated, 1); assert.equal(a.total, 3);
  const tie = { ...DOCS[1], id: 'd8', results: [R('RBS', '180')] };
  assert.deepEqual(got('my sugar', { ...REC, docs: [...DOCS, tie] }), ['FBS 126@d2', 'RBS 180@d8']); // same date: both
});

test('a urine sugar question never hears a blood sugar alone', () => {
  const u = { id: 'd7', title: 'Urine report', facility: 'Namuna Lab', date: '2083-01-01', results: [R('Sugar', 'Nil', '')], medicines: [] };
  assert.ok(got('urine sugar', { ...REC, docs: [...DOCS, u] }).includes('Sugar Nil@d7'));
});

test('allergies come only from what she told, and that is said', () => {
  const a = ask('am I allergic to penicillin'); assert.equal(a.kind, 'allergies');
  assert.match(A.words(a, 'en', S), /does not read allergies from papers/);
  assert.match(A.words(ask('मेरो एलर्जी', { ...REC, stated: { allergies: [{ substance: 'Penicillin', reaction: 'Rash' }] } }), 'ne', S), /Penicillin, Rash/);
});

test('what is said names the paper first, in Nepali too', () => {
  assert.match(A.words(A.answer('मेरो चिनी', REC, 2026, BSM), 'ne', S), /^यो कागजबाट: Lab report, Udaharan Lab, 2083-08-09\. FBS, 126, mg\/dL/);
});

test('every fixed line of the Ask screen has Nepali text', () => {
  const store = { abhLang: 'ne' }, doc = { readyState: 'complete', documentElement: {}, body: { nodeType: 1, nodeName: 'BODY', childNodes: [], hasAttribute: () => false }, title: '', querySelectorAll: () => [], addEventListener() {} };
  const win = { dispatchEvent() {} }, c = { window: win, document: doc, localStorage: { getItem: k => store[k], setItem() {} }, navigator: { language: 'en' }, MutationObserver: class { observe() {} }, Event: class {} };
  Object.assign(win, c); vm.runInNewContext(read('i18n.js'), c);
  const lines = [...read('r5.js').matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map(m => m[1].replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))).filter(t => /^[A-Z1-9][^<]* .*[a-z]/.test(t) || ['Ask', 'Speak'].includes(t));
  assert.ok(lines.length > 25, String(lines.length));
  assert.deepEqual([...lines, 'From the papers of Hari', '3 papers are not checked yet, so they were not looked at.'].filter(t => !/From the papers of $/.test(t) && !/[ऀ-ॿ]/.test(win.i18n.tr(t))), []);
});

test('a printed range with a flag is wholly in Nepali; before sharing, she is told about screenshots', () => {
  const store = { abhLang: 'ne' }, doc = { readyState: 'complete', documentElement: {}, body: { nodeType: 1, nodeName: 'BODY', childNodes: [], hasAttribute: () => false }, title: '', querySelectorAll: () => [], addEventListener() {} };
  const win = { dispatchEvent() {} }, c = { window: win, document: doc, localStorage: { getItem: k => store[k], setItem() {} }, navigator: { language: 'en' }, MutationObserver: class { observe() {} }, Event: class {} };
  Object.assign(win, c); vm.runInNewContext(read('i18n.js'), c);
  assert.ok(!/printed on the paper/.test(win.i18n.tr('Printed range: 70-110 · flag printed on the paper: H')));
  assert.match(win.i18n.tr('Printed range: 70-110'), /^छापिएको दायरा: 70-110$/);
  for (const f of ['patient.js', 'r2.js']) assert.match(read(f), /A web page cannot stop a screenshot or a photo of the screen\./);
});
