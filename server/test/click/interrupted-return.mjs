// Click-through: a two-image paper back from a clinic, Add interrupted after the first image, a switch of person, and a
// retry. Pass: both originals in the intended person's papers, none in the other's, no duplicates. SAMPLE data only.
import { start, wait, text, shown, lock, sha, PIN } from './harness.mjs';
import jpeg from 'jpeg-js';
const repo = new URL('../../../', import.meta.url).pathname;
const s = await start(repo);
const out = [], ok = (name, cond, info = '') => out.push((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : ''));
const photoOf = shade => Buffer.from(jpeg.encode({ data: Buffer.alloc(300 * 200 * 4, shade), width: 300, height: 200 }, 90).data);
const papersOf = async person => (await s.call('/api/people/switch', 'POST', { person, pin: PIN })).json.papers;
try {
  await s.signUp('9841000401');
  const me = (await s.call('/api/record')).json.person;
  const aama = (await s.call('/api/people', 'POST', { name: 'Aama (SAMPLE)' })).json.person; // Aama's papers are open
  const one = photoOf(170), two = photoOf(40);
  const pkg = { format: 'zentrust.return.v1', clinic: 'Udaharan Clinic (SAMPLE)', sent_at: '2026-12-20T04:00:00Z', doc_type: 'Lab report', date_written: '2026-12-19',
    patient_as_registered: 'Aama (SAMPLE)', pages: [one, two].map(b => ({ mime: 'image/jpeg', sha256: sha(b), data: b.toString('base64') })) };
  const { body, k } = await lock(pkg);
  const put = await fetch(s.base + '/api/handover', { method: 'POST', body, headers: { 'content-type': 'application/octet-stream', 'x-abhilekh-handover': '1' } }).then(r => r.json());
  // 1. Add, and the connection drops after the first image is kept
  let n = 0;
  let dom = await s.open('/?r=' + put.id + '#k=' + k, { breakFetch: (url, o) => url.pathname === '/api/papers' && (o.method || 'GET') === 'POST' && ++n === 2 });
  let d = dom.window.document;
  dom.window.localStorage.setItem('abhLang', 'en'); dom.window.i18n.set('en');
  let add = await wait(() => [...d.querySelectorAll('.waiting .go')].find(shown), 6000);
  ok('the card says it goes to Aama', /Aama \(SAMPLE\)/.test(text(d.querySelector('.waiting'))));
  add.click();
  await wait(() => /Failed to fetch/.test(text(d.querySelector('.waiting'))), 6000);
  ok('the drop shows on the card', true);
  ok('after the drop, Aama has the first image only', (await papersOf(aama)).length === 1);
  const phone = Object.fromEntries(Object.keys(dom.window.localStorage).map(k => [k, dom.window.localStorage.getItem(k)]));
  dom.window.close();
  // 2. The patient switches to their own papers, opens Abhilekh again and presses the button
  await papersOf(me);
  dom = await s.open('/', { storage: phone }); d = dom.window.document;
  dom.window.localStorage.setItem('abhLang', 'en'); dom.window.i18n.set('en');
  add = await wait(() => [...d.querySelectorAll('.waiting .go')].find(shown), 6000);
  await new Promise(r => setTimeout(r, 30));
  ok('the button now says where the rest goes', /Add the rest to Aama \(SAMPLE\)/.test(text(add)), text(add));
  add.click();
  await wait(() => !d.querySelector('.waiting'), 6000).catch(() => {});
  const hers = await papersOf(aama), mine = await papersOf(me);
  ok('both originals are in Aama\'s papers', hers.map(p => p.sha256).sort().join() === [sha(one), sha(two)].sort().join(), hers.length + ' paper(s)');
  ok('none are in the other person\'s papers', mine.length === 0, mine.length + ' paper(s)');
  ok('no duplicates', new Set(hers.map(p => p.sha256)).size === hers.length);
  await papersOf(aama); // originals open for the person whose papers are open
  for (const p of hers) { const o = await s.bytes('/api/papers/' + p.id + '/original'); ok('original ' + p.sha256.slice(0, 8) + ' is byte for byte', o.status === 200 && sha(o.buf) === p.sha256, 'HTTP ' + o.status); }
  dom.window.close();
} catch (e) { out.push('ERROR ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); }
console.log(out.join('\n'));
console.log('page errors:', s.errors.length ? s.errors.slice(0, 5) : 'none');
s.close(); process.exit(0);
