// UI brief (20 Dec 2026): Home leads with whose papers are open and the newest paper itself; every share starts with
// nothing picked and is checked on one screen (whose, exactly what, who can open it, when it ends, the separate
// keep-a-copy permission) before it is made; check-in can be declined in one tap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const html = read('patient.html'), js = read('patient.js'), r4 = read('r4.js');

test('nothing is picked for the patient in any share', () => {
  for (const id of ['meShare', 'toldShare', 'clinicSave']) {
    const tag = html.match(new RegExp('<input[^>]*id="' + id + '"[^>]*>'))[0];
    assert.ok(!/\schecked/.test(tag), id + ' starts unticked');
  }
  assert.ok(!/\$\('(meShare|toldShare|clinicSave)'\)\.checked=true/.test(js), 'nothing ticks them later');
  assert.ok(js.includes("cb.checked=samePerson&&picked.get(id)===true"), 'a paper is ticked only if the patient ticked it');
  assert.ok(!/cb\.checked=true/.test(r4) && !/checked:/.test(r4), 'check-in and app links tick nothing');
});

test('every share is checked on one screen before it is made', () => {
  assert.ok(html.includes('id="review"') && html.includes('id="reviewCard"') && html.includes('id="reviewBack"'));
  for (const row of ['Whose papers', 'What you share', 'Who can open it', 'When it ends', 'Clinic may keep a copy']) assert.ok(js.includes("'" + row + "'"), row);
  // an ordinary share is not locked to the name typed for it
  assert.ok(js.includes('it does not lock the share to one person'));
  assert.equal((r4.match(/shareReview\(/g) || []).length, 2, 'check-in and app links use the same check');
  assert.ok(r4.includes("'Decline, share nothing'"));
});

test('home shows whose papers, the newest paper and where a returned paper went', () => {
  assert.ok(html.includes('id="whoseLbl"') && html.includes('id="personBtn"'));
  assert.ok(js.includes('function recentCard(') && js.includes("'Date on the paper: '") && js.includes("'Open original'"));
  assert.ok(js.includes("'Saved to '+SAVED.name") && r4.includes('SAVED={person,'));
  assert.ok(js.includes("'Share only this paper'"));
});

test('the new lines have Nepali', () => {
  const store = { abhLang: 'ne' };
  const doc = { readyState: 'complete', documentElement: {}, body: { nodeType: 1, nodeName: 'BODY', childNodes: [], hasAttribute: () => false },
    title: '', querySelectorAll: () => [], addEventListener() {} };
  const win = { dispatchEvent() {} };
  const ctx = { window: win, document: doc, localStorage: { getItem: k => store[k], setItem: (k, v) => { store[k] = v; } }, navigator: { language: 'en' },
    MutationObserver: class { observe() {} }, Event: class {} };
  ctx.window = Object.assign(win, ctx);
  vm.runInNewContext(read('i18n.js'), ctx);
  const tr = win.i18n.tr, ne = s => /[ऀ-ॿ]/.test(tr(s));
  for (const s of ['Papers of', 'Newest paper', 'Open original', 'Share only this paper', 'Review what you share', 'Check before you share',
    'Change what I share', 'Whose papers', 'What you share', 'Who can open it', 'When it ends', 'Clinic may keep a copy', 'No, not allowed',
    'Decline, share nothing', 'Nothing is picked until you pick it.', 'A separate permission, off unless you turn it on',
    'Anyone you show the code or link to, until it ends. The name you typed is only a label on your list; it does not lock the share to one person.']) assert.ok(ne(s), s);
  assert.ok(tr('Saved to Aama').startsWith('Aama'));
  assert.ok(tr('See all 4 papers').includes('4'));
  assert.ok(ne('15 minutes from now, about 10:45. You can stop it sooner.') && tr('15 minutes from now, about 10:45. You can stop it sooner.').includes('10:45'));
  assert.ok(ne("Example Clinic's desk gets a link. Anyone who has that link can open it until it ends."));
});
