// Click-through of the QR check-in button, with SAMPLE data only. Prints PASS/FAIL per step.
// Needs jsdom, which the server does not use:  cd server && npm i --no-save jsdom@26 && node test/click/checkin-button.mjs
// Pass: with a paper to share, the buttons can be pressed and the desk gets the share, even after the page refreshes
// itself mid-PIN; with nothing to share, the button stays off and nothing reaches the desk. The check-in goes in two
// steps: "Review what you share", then "Share with this clinic" on the check screen.
import { start, wait, text, shown, PIN } from './harness.mjs';
const repo = new URL('../../../', import.meta.url).pathname;
export async function run() {
  const s = await start(repo);
  const out = [], ok = (name, cond, info = '') => out.push((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : ''));
  const desk = {
    start: () => fetch(s.base + '/api/checkin', { method: 'POST', body: JSON.stringify({ clinic: 'Udaharan Health Post (SAMPLE)' }), headers: { 'content-type': 'application/json', 'x-abhilekh-checkin': '1' } }).then(r => r.json()),
    ask: (id, secret) => fetch(s.base + '/api/checkin/' + id + '/desk', { headers: { 'x-abhilekh-checkin': '1', 'x-abhilekh-checkin-secret': secret } }).then(r => r.json()),
  };
  const checkin = async c => {
    const dom = await s.open('/?c=' + c.id); const w = dom.window, d = w.document;
    w.localStorage.setItem('abhLang', 'en'); if (w.i18n) w.i18n.set('en');
    const go = await wait(() => [...d.querySelectorAll('.checkin button')].find(b => text(b) === 'Review what you share' && shown(b)), 6000);
    return { dom, w, d, go };
  };
  const boxes = d => [...d.querySelectorAll('.checkin input[type=checkbox]')].filter(b => b.id !== 'ck-keep');
  try {
    // 1. A person with SAMPLE papers to share
    await s.signUp('9841000601');
    await s.call('/api/record/sample', 'POST', {});
    const c1 = await desk.start();
    let { dom, w, d, go } = await checkin(c1);
    ok('with papers to share, the button is on', !go.disabled && !go.hasAttribute('disabled'), 'disabled=' + go.disabled);
    ok('nothing is picked at the start', boxes(d).length > 0 && boxes(d).every(b => !b.checked), boxes(d).length + ' boxes');
    go.click();
    await wait(() => /Choose what to share/.test(text(d.querySelector('.checkin'))));
    ok('pressing it with nothing picked asks to choose, and shares nothing', (await desk.ask(c1.id, c1.secret)).state !== 'shared');
    boxes(d)[0].click();
    go.click(); // Review what you share
    go = await wait(() => [...d.querySelectorAll('.checkin button')].find(b => text(b) === 'Share with this clinic' && shown(b)));
    const pinBox = d.getElementById('ck-pin');
    pinBox.focus(); pinBox.value = PIN.slice(0, 3); pinBox.setSelectionRange(3, 3); // the patient is halfway through the PIN
    await w.load(); // the app refreshes itself every 10 seconds
    ok('through the refresh, the PIN box keeps the cursor, so typing goes on without a new tap', d.activeElement === pinBox && pinBox.isConnected && pinBox.selectionStart === 3, 'focused: ' + (d.activeElement && (d.activeElement.id || d.activeElement.tagName)));
    pinBox.value = PIN;
    ok('after the page refreshes itself, the pick, the check screen and the PIN are still there', boxes(d)[0].checked && shown(go) && d.getElementById('ck-pin') === pinBox && pinBox.value === PIN);
    go.click();
    let a; for (let i = 0; i < 80; i++) { a = await desk.ask(c1.id, c1.secret); if (a.state === 'shared') break; await new Promise(r => setTimeout(r, 50)); }
    ok('the desk gets the share', a.state === 'shared', a.state);
    const sh = (await s.call('/api/shares')).json.shares.at(-1);
    ok('the share holds exactly the one paper picked', !!sh && sh.docs.length === 1 && sh.state === 'live', JSON.stringify(sh && sh.docs));
    await wait(() => /Shared with Udaharan Health Post/.test(text(d.getElementById('homeCards'))), 4000).catch(() => null);
    ok('the home page says what was shared and with whom', /Shared with Udaharan Health Post \(SAMPLE\)/.test(text(d.getElementById('homeCards'))));
    dom.window.close();
    // 2. Another family member is opened while the check-in card is up: the card shows that person's papers, not the last one's
    const me = (await s.call('/api/record')).json.person;
    const c3 = await desk.start();
    ({ dom, w, d, go } = await checkin(c3));
    const mine = boxes(d).length;
    await s.call('/api/people', 'POST', { name: 'Aama (SAMPLE)' }); // opens Aama, who has no papers yet
    await w.load();
    go = [...d.querySelectorAll('.checkin button')].find(b => text(b) === 'Review what you share');
    ok('after a switch to Aama, the card lists Aama\'s papers (none) and the button is off', mine > 0 && boxes(d).length === 0 && go.disabled === true, mine + ' then ' + boxes(d).length);
    await s.call('/api/people/switch', 'POST', { person: me, pin: PIN });
    await w.load();
    go = [...d.querySelectorAll('.checkin button')].find(b => text(b) === 'Review what you share');
    ok('after switching back, the papers and the button are back', boxes(d).length === mine && !go.disabled);
    dom.window.close();
    // 3. A person with nothing to share: no papers, no allergies told, no details
    await s.call('/api/auth/logout', 'POST', {});
    await s.signUp('9841000602');
    const c2 = await desk.start();
    ({ dom, w, d, go } = await checkin(c2));
    ok('with nothing to share, the button stays off', go.disabled === true && boxes(d).length === 0);
    ok('and the card says why', /You have no checked papers to share yet/.test(text(d.querySelector('.checkin'))));
    go.click();
    await new Promise(r => setTimeout(r, 300));
    ok('pressing it does nothing, and nothing reaches the desk', (await desk.ask(c2.id, c2.secret)).state !== 'shared');
    dom.window.close();
  } catch (e) { out.push('ERROR ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
  const errors = s.errors.slice(); s.close();
  return { out, errors };
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const { out, errors } = await run();
  console.log(out.join('\n')); console.log('page errors:', errors.length ? errors.slice(0, 5) : 'none');
  process.exit(out.every(l => l.startsWith('PASS')) ? 0 : 1);
}
