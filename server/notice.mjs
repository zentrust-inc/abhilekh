// "A paper is ready to check" (build plan M2, decided by Dr. Shrestha 15 Dec 2026: a notice by SMS) and the reading limits
// from the server's settings.
//
// Settings (Azure app settings; none set means nothing changes):
//   READING_MONTH_CAP_USD   monthly reading limit in US dollars (default 20)
//   READING_PAGE_CAP_USD    limit for one page in US dollars (default 0.10)
//   READY_NOTICE_SMS=on     one SMS to a mobile-number account when its papers are ready to check
//   READY_NOTICE_EMAIL=on   the same notice by email to an email or Google account
// Both notices are off unless switched on: each SMS uses one Akash credit and each email goes through Azure mail.
//
// The notice says only that a paper is ready: no name, no paper, no value, nothing about health. At most one notice per
// account per day (Nepal time), however many papers are read; a batch of papers read together gives one notice.
// Stored: the last day a notice was sent, per account id. Nothing else.
export const NOTICE_TEXT = 'Abhilekh: a paper is ready to check. Open the app to check it against the paper.';
export const NOTICE_SUBJECT = 'Abhilekh: a paper is ready to check';

const money = (v, d) => { const n = Number(v); return v != null && String(v).trim() !== '' && Number.isFinite(n) && n > 0 ? n : d; };
export function readingSettings(env = process.env) {
  return {
    limits: { monthCapUsd: money(env.READING_MONTH_CAP_USD, 20), pageCapUsd: money(env.READING_PAGE_CAP_USD, 0.10) },
    notice: { sms: env.READY_NOTICE_SMS === 'on', email: env.READY_NOTICE_EMAIL === 'on' },
  };
}

const nepalDay = t => new Date(t + 345 * 60000).toISOString().slice(0, 10); // UTC+05:45

export function createReadyNotice({ store, save, sms, mail, now = () => Date.now(), on = { sms: false, email: false }, logger = console }) {
  store.notices = store.notices || {};
  const ownerOf = paperId => Object.entries(store.records || {}).find(([, r]) => (r.people || []).some(p => (p.papers || []).some(x => x.id === paperId)))?.[0];
  // ids: papers that became ready in one run of the reader. Returns how many notices were sent.
  return async function notify(ids) {
    if (!on.sms && !on.email) return 0;
    const owners = [...new Set(ids.map(ownerOf).filter(Boolean))];
    const today = nepalDay(now());
    let n = 0;
    for (const id of owners) {
      if (store.notices[id] === today) continue;
      const a = (store.accounts || []).find(x => x.id === id);
      if (!a) continue;
      let r = null;
      if (a.kind === 'phone' && a.phone && on.sms) r = await sms.send(a.phone, NOTICE_TEXT);
      else if ((a.kind === 'email' || a.kind === 'google') && a.email && on.email) r = await mail.send(a.email, NOTICE_SUBJECT, NOTICE_TEXT + '\n\nThis message says nothing about what the paper holds.');
      if (!r) continue;
      if (!r.ok) { logger.error('Ready notice not sent: ' + r.reason); continue; }
      store.notices[id] = today; n++;
    }
    if (n) { save(); logger.log('Ready notices sent: ' + n); }
    return n;
  };
}
