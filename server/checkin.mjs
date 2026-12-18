// R4.3 QR check-in at the clinic (18 Dec 2026). The clinic desk (Aangan on the clinic PC) shows a QR. The patient scans it
// with their own phone, sees which clinic is asking, picks the papers to show, and confirms with fingerprint, face or PIN.
// That makes an ordinary 15-minute share named to that clinic. The desk learns only what the patient chose: the name the
// patient typed and the link to that share. The patient can stop the share at any time, like any other share.
//
// How it travels:
// - The desk asks for a check-in (no sign-in: it holds only the clinic's name). It gets an id for the QR and a secret that
//   only the desk knows. The QR opens app.abhilekh.org/?c=<id>. It waits 10 minutes.
// - The desk asks, with its secret, whether the patient has answered. Nothing comes back until the patient shares.
// - The patient's phone (signed in) reads the clinic's name, then shares or says "Not now".
//
// Rules this file keeps (Never-break): the patient controls access (the share lasts 15 minutes, is logged, carries the
// watermark and can be stopped without a PIN, because it is an ordinary share); the patient confirms (nothing is shared
// without the patient's tap and fingerprint, face or PIN); no advice.
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const CHECKIN_TTL_MS = 10 * 60000;
export const CHECKIN_KEEP_MS = 60 * 60000; // the desk can still read the answer for an hour; then the entry is gone
export const ID_RE = /^[a-z2-9]{20}$/;
const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;
const hash = s => createHash('sha256').update(String(s)).digest();
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export function createCheckin({ store, save, now = () => Date.now(), perHour = 120 }) {
  store.checkins = store.checkins || []; // [{ id, secret (sha256 hex), clinic, created, expires, state, claimedBy, shareId, name }]
  const asked = new Map(); // ip -> [times]
  const find = id => ID_RE.test(String(id)) && store.checkins.find(c => c.id === id);
  const open = c => now() < Date.parse(c.expires);
  const sweep = () => {
    const before = store.checkins.length;
    store.checkins = store.checkins.filter(c => now() < Date.parse(c.created) + CHECKIN_KEEP_MS);
    if (store.checkins.length !== before) save();
  };
  return {
    sweep,
    // From the desk: the clinic's name only. Returns the id for the QR and the desk's secret.
    start(body, ip) {
      sweep();
      const clinic = clean(body && body.clinic, 120);
      if (!clinic) return [400, { error: 'Give the clinic\'s name.' }];
      const t = now(), a = (asked.get(ip) || []).filter(x => t - x < 3600000);
      if (a.length >= perHour) return [429, { error: 'Too many check-ins from here in the last hour. Try again later.' }];
      a.push(t); asked.set(ip, a);
      const id = Array.from(randomBytes(20), b => ALPHABET[b % 31]).join('');
      const secret = randomBytes(32).toString('base64url');
      const c = { id, secret: hash(secret).toString('hex'), clinic, created: new Date(t).toISOString(), expires: new Date(t + CHECKIN_TTL_MS).toISOString(),
        state: 'waiting', claimedBy: null, shareId: null, name: null };
      store.checkins.push(c); save();
      return [201, { id, secret, expires_at: c.expires }];
    },
    // To the desk, with its secret: whether the patient answered. shareState tells whether the share is still live.
    desk(id, secret, shareState) {
      sweep();
      const c = find(id);
      if (!c || !SECRET_RE.test(String(secret || '')) || !timingSafeEqual(hash(secret), Buffer.from(c.secret, 'hex'))) return [404, { error: 'No such check-in.' }];
      if (c.state === 'shared') {
        const s = shareState(c.shareId);
        return [200, { state: s.state === 'live' ? 'shared' : s.state === 'revoked' ? 'stopped' : 'ended', name: c.name || '', share_url: s.state === 'live' ? 'https://app.abhilekh.org/s/' + c.shareId : null, share_expires: s.expires || null }];
      }
      if (c.state === 'declined') return [200, { state: 'declined' }];
      return [200, { state: open(c) ? 'waiting' : 'ended', expires_at: c.expires }];
    },
    // To the patient's phone: which clinic is asking. The first signed-in account to open it keeps it.
    look(id, accountId) {
      const c = find(id);
      if (!c || !open(c) || c.state !== 'waiting') return [410, { error: 'This check-in has ended. Ask the clinic to show the QR again.' }];
      if (c.claimedBy && c.claimedBy !== accountId) return [410, { error: 'This check-in was already opened on another account. Ask the clinic to show the QR again.' }];
      if (!c.claimedBy) { c.claimedBy = accountId; save(); }
      return [200, { clinic: c.clinic, expires_at: c.expires }];
    },
    mayAnswer(id, accountId) { const c = find(id); return !!(c && open(c) && c.state === 'waiting' && c.claimedBy === accountId) ? c : null; },
    shared(id, shareId, name) { const c = find(id); c.state = 'shared'; c.shareId = shareId; c.name = clean(name, 80); save(); },
    decline(id, accountId) {
      const c = find(id);
      if (!c || c.claimedBy !== accountId) return [404, { error: 'No such check-in.' }];
      if (c.state === 'waiting') { c.state = 'declined'; save(); }
      return [200, { state: c.state }];
    },
  };
}
