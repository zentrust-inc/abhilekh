// Click-through: switching family member at the wrong moment, with SAMPLE data only. Prints PASS/FAIL per step.
//   A. A paper back from the clinic is waiting, and the patient switches person before the first Add.
//   B. The Share check screen is open, and the patient switches person.
//   C. The check-in check screen is open, and the patient switches person.
// Pass: every paper ends up with the person whose papers are open when Add is pressed, the card names that person, and no
// share is made from the papers of a person who is no longer open.
import { start, wait, text, shown, lock, sha, PIN } from './harness.mjs';
import jpeg from 'jpeg-js';
const repo = new URL('../../../', import.meta.url).pathname, lang = 'en'; // the steps read English words; the Nepali screens are covered by home-and-share.mjs
const s = await start(repo);
const out = [], ok = (name, cond, info = '') => out.push((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : ''));
const photoOf = shade => Buffer.from(jpeg.encode({ data: Buffer.alloc(300 * 200 * 4, shade), width: 300, height: 200 }, 90).data);
const desk = {
  start: () => fetch(s.base + '/api/checkin', { method: 'POST', body: JSON.stringify({ clinic: 'Udaharan Health Post (SAMPLE)' }), headers: { 'content-type': 'application/json', 'x-abhilekh-checkin': '1' } }).then(r => r.json()),
  ask: (id, secret) => fetch(s.base + '/api/checkin/' + id + '/desk', { headers: { 'x-abhilekh-checkin': '1', 'x-abhilekh-checkin-secret': secret } }).then(r => r.json()),
};
const page = async path => {
  const dom = await s.open(path); const w = dom.window, d = w.document;
  w.localStorage.setItem('abhLang', lang); if (w.i18n) w.i18n.set(lang);
  await wait(() => shown(d.getElementById('app')) && d.querySelector('#homeCards .card'), 6000);
  return { dom, w, d };
};
const HARI = 'Hari Maharjan (SAMPLE)', SITA = 'Sita Maharjan (SAMPLE)';
// The switch as the patient does it: Family, the person, the PIN, Open.
const uiSwitch = async (d, name) => {
  d.querySelector('#nav button[data-tab="home"]').click(); // the Family button is on Home
  d.getElementById('personBtn').click();
  const b = await wait(() => [...d.querySelectorAll('#peopleList .opt-person')].find(x => text(x.querySelector('b')) === name));
  b.click();
  await wait(() => shown(d.getElementById('switchBox')));
  d.getElementById('switchPin').value = PIN;
  d.getElementById('switchGo').click();
  await wait(() => text(d.getElementById('homeTitle')) === name, 6000);
  await new Promise(r => setTimeout(r, 150));
};
const papersOf = async person => (await s.call('/api/people/switch', 'POST', { person, pin: PIN })).json.papers;
const sharesNow = async () => (await s.call('/api/shares')).json.shares;
try {
  await s.signUp('9841000701');
  await s.call('/api/record/label', 'POST', { label: HARI });
  await s.call('/api/record/sample', 'POST', {});
  const hari = (await s.call('/api/record')).json;
  const sita = (await s.call('/api/people', 'POST', { name: SITA })).json.person;
  await s.call('/api/record/sample', 'POST', {});
  const sitaDocs = (await s.call('/api/record')).json.docs.map(d => d.id);
  await s.call('/api/people/switch', 'POST', { person: hari.person, pin: PIN }); // Hari's papers are open

  // ---- A. Switch before the first Add ----
  const one = photoOf(150), two = photoOf(60);
  const pkg = { format: 'zentrust.return.v1', clinic: 'Udaharan Clinic (SAMPLE)', sent_at: '2026-12-20T04:00:00Z', doc_type: 'Lab report', date_written: '2026-12-19',
    patient_as_registered: SITA, pages: [one, two].map(b => ({ mime: 'image/jpeg', sha256: sha(b), data: b.toString('base64') })) };
  const { body, k } = await lock(pkg);
  const put = await fetch(s.base + '/api/handover', { method: 'POST', body, headers: { 'content-type': 'application/octet-stream', 'x-abhilekh-handover': '1' } }).then(r => r.json());
  let { dom, w, d } = await page('/?r=' + put.id + '#k=' + k);
  const card = () => d.querySelector('.waiting:not(.checkin)');
  await wait(() => card() && /papers of/.test(text(card())), 6000);
  ok('A. the waiting card first names Hari, whose papers are open', text(card()).includes('papers of ' + HARI), text(card()).slice(0, 160));
  await uiSwitch(d, SITA);
  ok('A. after switching to Sita, the card names Sita', text(card()).includes('papers of ' + SITA) && !text(card()).includes(HARI), text(card()).replace(/^.*Name at the clinic[^.]*?\)/, '').slice(0, 200));
  [...card().querySelectorAll('button')].find(b => /Add to my papers/.test(text(b))).click();
  await wait(() => d.querySelector('.saved'), 6000).catch(() => null);
  ok('A. the Saved card says Sita', /Saved to Sita Maharjan \(SAMPLE\)/.test(text(d.querySelector('.saved'))), text(d.querySelector('.saved')).slice(0, 80));
  const sp = await papersOf(sita), hp = await papersOf(hari.person);
  const has = (list, b) => list.filter(p => p.sha256 === sha(b)).length;
  ok('A. both images are under Sita, once each', has(sp, one) === 1 && has(sp, two) === 1, JSON.stringify([has(sp, one), has(sp, two)]));
  ok('A. none is under Hari', has(hp, one) === 0 && has(hp, two) === 0);
  dom.window.close();

  // ---- B. The Share check screen is open, then a switch ----
  await s.call('/api/people/switch', 'POST', { person: hari.person, pin: PIN });
  ({ dom, w, d } = await page('/'));
  const before = (await sharesNow()).length;
  d.querySelector('#nav button[data-tab="share"]').click();
  const first = await wait(() => d.querySelector('#docs input'));
  first.click();
  d.getElementById('review').click();
  ok('B. the check screen names Hari', shown(d.getElementById('reviewCard')) && text(d.getElementById('reviewBody')).includes(HARI));
  await uiSwitch(d, SITA);
  const rc = d.getElementById('reviewCard');
  const stillHari = shown(rc) && text(d.getElementById('reviewBody')).includes(HARI);
  ok('B. after the switch, no check screen still shows Hari\'s pick', !stillHari, shown(rc) ? text(d.getElementById('reviewBody')).slice(0, 120) : 'closed');
  ok('B. Sita\'s papers are listed with nothing picked', [...d.querySelectorAll('#docs input')].length === sitaDocs.length && [...d.querySelectorAll('#docs input')].every(c => !c.checked));
  if (shown(rc)) { d.getElementById('sharePin').value = PIN; d.getElementById('create').click(); await new Promise(r => setTimeout(r, 400)); }
  ok('B. no share was made', (await sharesNow()).length === before);
  dom.window.close();

  // ---- C. The check-in check screen is open, then a switch ----
  await s.call('/api/people/switch', 'POST', { person: hari.person, pin: PIN });
  const c = await desk.start();
  ({ dom, w, d } = await page('/?c=' + c.id));
  await wait(() => d.querySelector('.checkin .decline'), 6000);
  const cks = () => [...d.querySelectorAll('.checkin input[type=checkbox]')].filter(b => b.id !== 'ck-keep');
  cks()[0].click();
  [...d.querySelectorAll('.checkin .go')].find(shown).click(); // Review what you share
  ok('C. the check-in check screen names Hari', /Hari Maharjan \(SAMPLE\)/.test(text(d.querySelector('.checkin .review-facts'))));
  await uiSwitch(d, SITA);
  const facts = d.querySelector('.checkin .review-facts');
  ok('C. after the switch, no check-in check screen still shows Hari\'s pick', !(facts && shown(facts) && /Hari Maharjan/.test(text(facts))), facts && shown(facts) ? text(facts).slice(0, 120) : 'closed');
  ok('C. the check-in card lists Sita\'s papers, nothing picked', cks().map(b => b.id).sort().join() === sitaDocs.map(id => 'ck-' + id).sort().join() && cks().every(b => !b.checked), cks().map(b => b.id + (b.checked ? '*' : '')).join(','));
  const go = [...d.querySelectorAll('.checkin .go')].find(b => shown(b) && /Share with this clinic/.test(text(b)));
  if (go) { const pin = d.getElementById('ck-pin'); if (pin) pin.value = PIN; go.click(); await new Promise(r => setTimeout(r, 400)); }
  ok('C. nothing reached the desk', (await desk.ask(c.id, c.secret)).state !== 'shared');
  dom.window.close();
} catch (e) { out.push('ERROR ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
console.log(out.join('\n'));
console.log('page errors:', s.errors.length ? s.errors.slice(0, 5) : 'none');
s.close(); process.exit(out.every(l => l.startsWith('PASS')) ? 0 : 1);
