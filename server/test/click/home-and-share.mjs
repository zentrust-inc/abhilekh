// Click-through of Home and Share (home and sharing) with SAMPLE data, signed in. Prints PASS/FAIL per step.
import { start, wait, text, shown, byText, lock, sha, PIN } from './harness.mjs';
const repo = new URL('../../../', import.meta.url).pathname, lang = process.argv[2] || 'en';
const s = await start(repo);
const tick = () => new Promise(r => setTimeout(r, 30));
const out = [], ok = (name, cond, info = '') => { out.push((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); };
const PDF = Buffer.from('%PDF-1.4\n% SAMPLE discharge summary, invented for a test. Nothing in it is real and nothing in it is read by anyone at all.\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const desk = {
  start: () => fetch(s.base + '/api/checkin', { method: 'POST', body: JSON.stringify({ clinic: 'Udaharan Health Post (SAMPLE)' }), headers: { 'content-type': 'application/json', 'x-abhilekh-checkin': '1' } }).then(r => r.json()),
  ask: (id, secret) => fetch(s.base + '/api/checkin/' + id + '/desk', { headers: { 'x-abhilekh-checkin': '1', 'x-abhilekh-checkin-secret': secret } }).then(r => r.json()),
};
const page = async path => {
  const dom = await s.open(path); const w = dom.window, d = w.document;
  w.localStorage.setItem('abhLang', lang); if (w.i18n) w.i18n.set(lang);
  await wait(() => shown(d.getElementById('app')) && d.querySelector('#homeCards .card'));
  return { dom, w, d };
};
try {
  await s.signUp('9841000301');
  await s.call('/api/record/sample', 'POST', {});
  const me = (await s.call('/api/record')).json;
  // ---- Home ----
  let { dom, w, d } = await page('/');
  ok('Home leads with whose papers', text(d.getElementById('homeTitle')) === (lang === 'en' ? 'My papers' : 'मेरा कागजात'), text(d.getElementById('homeTitle')));
  ok('the first tile is Add a paper', text(d.querySelector('.tiles .tile b')) === (lang === 'en' ? 'Add a paper' : 'कागज थप्नुहोस्'), text(d.querySelector('.tiles .tile b')));
  const recent = d.querySelector('#homeCards .recent');
  ok('the newest paper shows its title, source and paper date', recent && /Thyroid report|Urine report/.test(text(recent)) && /fictional/.test(text(recent)) && /25\/11\/2026|24\/11\/2026/.test(text(recent)), text(recent).slice(0, 160));
  dom.window.close();
  // a second person: the name leads and Switch person is beside it
  await s.call('/api/people', 'POST', { name: 'Aama (SAMPLE)' });
  ({ dom, w, d } = await page('/'));
  ok('with family, the open person is named', text(d.getElementById('homeTitle')) === 'Aama (SAMPLE)' && shown(d.getElementById('whoseLbl')), text(d.getElementById('whoseLbl')) + ' / ' + text(d.getElementById('homeTitle')));
  ok('Switch person is beside the name', text(d.getElementById('personBtn')) === (lang === 'en' ? 'Switch person' : 'अर्को व्यक्ति रोज्नुहोस्'), text(d.getElementById('personBtn')));
  dom.window.close();
  await s.call('/api/people/switch', 'POST', { person: me.person, pin: PIN });

  // ---- Share one paper ----
  ({ dom, w, d } = await page('/'));
  const boxes = () => [...d.querySelectorAll('#docs input, #meShare, #toldShare, #clinicSave')];
  w.tab('share');
  ok('the Share tab starts with nothing picked', boxes().every(b => !b.checked), boxes().filter(b => b.checked).map(b => b.id).join(','));
  d.getElementById('review').click();
  await tick();
  ok('Review with nothing picked asks to choose', /Choose what to share|शेयर गर्ने|छान्नुहोस्/.test(text(d.getElementById('makeErr'))), text(d.getElementById('makeErr')));
  w.tab('papers');
  const shareBtn = [...d.querySelectorAll('#papers button')].find(b => /Share only this paper|यो कागज मात्र साझा गर्नुहोस्/.test(text(b)));
  ok('each paper has Share only this paper', !!shareBtn);
  shareBtn.click();
  await tick();
  const picked = boxes().filter(b => b.checked).map(b => b.id);
  ok('Share only this paper picks that paper and nothing else', picked.length === 1 && picked[0].startsWith('d-'), picked.join(','));
  ok('the Share tab is open', shown(d.getElementById('tab-share')));
  d.getElementById('review').click();
  await tick();
  const rv = d.getElementById('reviewCard');
  ok('the check screen opens', shown(rv) && !shown(d.getElementById('make')));
  const items = [...rv.querySelectorAll('.picked li')].map(text);
  ok('it lists exactly what is picked', items.length === 1, items.join(' | '));
  const dts = [...rv.querySelectorAll('dt')].map(text);
  ok('it shows whose, what, who can open it, when it ends, keep-a-copy', dts.length === 5, dts.join(' | '));
  ok('it says the name does not lock the share', /does not lock|बाँध्दैन/.test(text(rv)));
  ok('keep-a-copy shows as not allowed', /No, not allowed|पाउँदैन/.test(text(rv)));
  ok('the PIN is asked on the check screen', rv.contains(d.getElementById('sharePinBox')));
  d.getElementById('sharePin').value = PIN;
  d.getElementById('create').click();
  await wait(() => !shown(rv), 4000).catch(() => {});
  const shares = (await s.call('/api/shares')).json.shares;
  ok('one share was made, with that one paper only', shares.length === 1 && shares[0].docs.length === 1 && !shares[0].stated && !shares[0].details, JSON.stringify(shares.map(x => ({ docs: x.docs, stated: x.stated, details: x.details, keep: x.allowClinicSave }))));
  ok('after sharing, nothing is left picked', boxes().every(b => !b.checked));
  const stop = [...d.querySelectorAll('#shares button')].find(b => /Stop sharing|रोक्नुहोस्/.test(text(b)));
  ok('Stop sharing is on the share', !!stop, stop ? text(stop) : '');
  dom.window.close();

  // ---- Check-in: decline ----
  const c1 = await desk.start();
  ({ dom, w, d } = await page('/?c=' + c1.id));
  await wait(() => d.querySelector('.checkin .decline'));
  const ck = () => [...d.querySelectorAll('.checkin input[type=checkbox]')];
  ok('check-in starts with nothing picked', ck().length > 0 && ck().every(b => !b.checked));
  d.querySelector('.checkin .decline').click();
  await wait(async () => true); await new Promise(r => setTimeout(r, 300));
  ok('Decline, share nothing tells the desk declined', (await desk.ask(c1.id, c1.secret)).state === 'declined');
  ok('no share was made by declining', (await s.call('/api/shares')).json.shares.length === 1);
  dom.window.close();

  // ---- Check-in: share one paper, after the check screen ----
  const c2 = await desk.start();
  ({ dom, w, d } = await page('/?c=' + c2.id));
  await wait(() => d.querySelector('.checkin .decline'));
  ck()[0].click();
  w.paint(); await tick(); // Home redraws every 10 seconds; what was ticked must stay ticked
  ok('a tick on the check-in card survives a redraw', ck()[0].checked && ck().filter(b => b.checked).length === 1);
  const look = [...d.querySelectorAll('.checkin .go')].find(b => shown(b)); // Review what you share
  look.click();
  await tick();
  const crev = d.querySelector('.checkin .review-facts');
  ok('check-in shows the check screen', !!crev && /desk gets a link|डेस्कले लिङ्क/.test(text(crev)), crev ? text(crev).slice(0, 200) : '');
  d.getElementById('ck-pin').value = PIN;
  [...d.querySelectorAll('.checkin .go')].find(b => shown(b)).click(); // Share with this clinic, on the check screen
  let a2; for (let i = 0; i < 60; i++) { a2 = await desk.ask(c2.id, c2.secret); if (a2.state === 'shared') break; await new Promise(r => setTimeout(r, 50)); }
  ok('the desk gets the share after confirming', a2.state === 'shared', a2.state);
  dom.window.close();

  // ---- A PDF back from the clinic, added to Aama, opened again ----
  const aama = (await s.call('/api/record')).json.people.find(p => p.name === 'Aama (SAMPLE)').id;
  await s.call('/api/people/switch', 'POST', { person: aama, pin: PIN });
  const pkg = { format: 'zentrust.return.v1', clinic: 'Udaharan Clinic (SAMPLE)', sent_at: '2026-12-20T04:00:00Z', doc_type: 'Discharge summary', date_written: '2026-12-19',
    patient_as_registered: 'Aama (SAMPLE)', pages: [{ mime: 'application/pdf', sha256: sha(PDF), data: PDF.toString('base64') }] };
  const { body, k } = await lock(pkg);
  const put = await fetch(s.base + '/api/handover', { method: 'POST', body, headers: { 'content-type': 'application/octet-stream', 'x-abhilekh-handover': '1' } }).then(r => r.json());
  ({ dom, w, d } = await page('/?r=' + put.id + '#k=' + k));
  const addBtn = await wait(() => [...d.querySelectorAll('.waiting button')].find(b => /Add to my papers|मेरा कागजातमा थप्नुहोस्/.test(text(b))), 6000);
  ok('the waiting paper says whose papers it joins', /Aama \(SAMPLE\)/.test(text(d.querySelector('.waiting'))));
  addBtn.click();
  const saved = await wait(() => d.querySelector('.saved'), 6000).catch(() => null);
  ok('Home says Saved to Aama', !!saved && /Aama \(SAMPLE\)/.test(text(saved)), saved ? text(saved) : 'no card');
  const link = saved && saved.querySelector('a[href*="/original"]');
  const r = await s.call('/api/record');
  const o = link ? await s.bytes(link.getAttribute('href')) : null;
  ok('Open original gives the PDF exactly as the clinic sent it', !!o && o.status === 200 && o.buf.equals(PDF), link ? link.getAttribute('href') + ' -> ' + (o && o.status) : 'no link');
  const hers = r.json.papers;
  ok('the PDF is under Aama', hers.some(p => p.mime === 'application/pdf' && p.sha256 === sha(PDF) && p.from && p.from.date === '2026-12-19'), JSON.stringify(hers.map(p => [p.mime, p.from && p.from.date])));
  const mine = (await s.call('/api/people/switch', 'POST', { person: me.person, pin: PIN })).json.papers;
  ok('and not under the other person', !mine.some(p => p.sha256 === sha(PDF)));
  dom.window.close();
} catch (e) { out.push('ERROR ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
console.log(out.join('\n'));
console.log('page errors:', s.errors.length ? s.errors.slice(0, 5) : 'none');
s.close(); process.exit(0);
