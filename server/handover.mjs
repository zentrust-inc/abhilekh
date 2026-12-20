// R4.2 Records back from the clinic (18 Dec 2026): a paper from Aangan (a lab report, a discharge summary, any paper the
// clinic keeps) travels to the patient's own Abhilekh, and joins the record only when the patient accepts it.
//
// How it travels:
// - The clinic PC locks the paper with a new key (AES-256-GCM) and sends only the locked bytes here. The key never comes
//   here: it is only inside the QR the clinic shows, after the "#", which a browser never sends to a server.
// - The locked bytes wait here for 24 hours at most, on the app's own disk, under a random name. Nobody here can read them.
// - The patient scans the QR on their own phone. The phone fetches the locked bytes (signed in only, first account only),
//   opens them with the key from the QR, and shows the paper under "Waiting for you".
// - "Add to my papers" sends each page to the record like any photo (the original kept exactly, with its SHA-256).
//   "Not mine" throws it away. Either way the locked copy here is removed at once.
//
// Rules this file keeps (Never-break): the patient confirms (nothing joins the record without Accept); the image is the
// record (the clinic's pages are kept byte for byte); no advice (nothing is read or explained here).
import { mkdirSync, existsSync, writeFileSync, readFileSync, unlinkSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const HANDOVER_TTL_MS = 24 * 3600 * 1000;
export const HANDOVER_MAX = 20 * 1024 * 1024; // locked bytes: a few pages of photos or a PDF
export const ID_RE = /^[a-z2-9]{20}$/;

export function createHandover({ store, save, dir, now = () => Date.now(), perHour = 60, totalMax = 2 * 1024 * 1024 * 1024 }) {
  mkdirSync(dir, { recursive: true });
  store.handovers = store.handovers || []; // [{ id, created, expires, bytes, claimedBy }] nothing about the patient or the paper
  const sent = new Map(); // ip -> [times]
  const pathOf = id => join(dir, id + '.bin');
  const live = h => now() < Date.parse(h.expires);
  const drop = id => {
    const p = pathOf(id); if (existsSync(p)) unlinkSync(p);
    const i = store.handovers.findIndex(h => h.id === id); if (i >= 0) store.handovers.splice(i, 1);
  };
  // Removes everything past its 24 hours, and any file with no entry (for example after a crash between two writes).
  const sweep = () => {
    let n = 0;
    for (const h of [...store.handovers]) if (!live(h)) { drop(h.id); n++; }
    const known = new Set(store.handovers.map(h => h.id));
    for (const f of readdirSync(dir)) if (f.endsWith('.bin') && !known.has(f.slice(0, -4))) { unlinkSync(join(dir, f)); n++; }
    if (n) save();
    return n;
  };
  return {
    sweep,
    // From the clinic PC: the locked bytes only. Returns the id and when it ends.
    put(buf, ip) {
      sweep();
      const t = now(), a = (sent.get(ip) || []).filter(x => t - x < 3600000);
      if (a.length >= perHour) return [429, { error: 'Too many papers sent from here in the last hour. Try again later.' }];
      if (!buf) return [413, { error: 'This paper is larger than 20 MB.' }];
      if (buf.length < 29) return [400, { error: 'Nothing arrived.' }]; // 12-byte nonce + 16-byte tag + at least one byte
      const held = store.handovers.reduce((s, h) => s + h.bytes, 0);
      if (held + buf.length > totalMax) return [503, { error: 'Abhilekh is holding too many papers just now. Try again in an hour.' }];
      a.push(t); sent.set(ip, a);
      const id = Array.from(randomBytes(20), b => ALPHABET[b % 31]).join('');
      writeFileSync(pathOf(id), buf, { flag: 'wx' });
      const h = { id, created: new Date(t).toISOString(), expires: new Date(t + HANDOVER_TTL_MS).toISOString(), bytes: buf.length, claimedBy: null };
      store.handovers.push(h); save();
      return [201, { id, expires_at: h.expires }];
    },
    // To the patient's phone: the first signed-in account to open it keeps it; nobody else can fetch it after that.
    get(id, accountId) {
      const h = ID_RE.test(id) && store.handovers.find(x => x.id === id);
      if (!h || !live(h) || !existsSync(pathOf(id))) return [410, { error: 'This has ended. Ask the clinic to show the QR again.' }];
      if (h.claimedBy && h.claimedBy !== accountId) return [410, { error: 'This was already opened on another account. Ask the clinic to show the QR again.' }];
      if (!h.claimedBy) { h.claimedBy = accountId; save(); }
      return [200, readFileSync(pathOf(id)), h];
    },
    // The account that opened it may add its pages; true while it is waiting.
    mayAdd(id, accountId) { const h = ID_RE.test(id) && store.handovers.find(x => x.id === id); return !!(h && live(h) && h.claimedBy === accountId); },
    // The first page added fixes whose papers it goes to (an opaque person id on this account, nothing about the paper).
    // A retry after an interruption must go to the same person, so a paper is never split between two people.
    // Returns null when it may go to personId, or the person it is already going to.
    bindTo(id, accountId, personId) {
      const h = ID_RE.test(id) && store.handovers.find(x => x.id === id);
      if (!h || h.claimedBy !== accountId) return null;
      if (!h.addingTo) { h.addingTo = personId; save(); return null; }
      return h.addingTo === personId ? null : h.addingTo;
    },
    // Accepted or "Not mine": the locked copy is removed at once.
    done(id, accountId) {
      const h = ID_RE.test(id) && store.handovers.find(x => x.id === id);
      if (!h || h.claimedBy !== accountId) return [404, { error: 'Nothing is waiting with this name.' }];
      drop(id); save();
      return [200, { removed: true }];
    },
  };
}
