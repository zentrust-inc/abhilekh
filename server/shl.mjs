// R4.4 (18 Dec 2026): SMART Health Links (SHL, HL7 / SMART, "shlink:/"), so the patient can hand her checked papers to
// another health app or system, in Nepal or abroad, as FHIR R4 and an International Patient Summary.
//
// How it works:
//   - The patient picks papers (and, if she wants, the allergies she told and her details), a passcode and how long the
//     link lasts. The server builds the bundles (fhir.mjs), locks each one with a NEW key (JWE: dir + A256GCM), keeps
//     only the locked files, and gives the link to her phone once. The key is in the link, never kept here.
//   - Whoever has the link asks for the files (POST /shl/:id, with the passcode and their name). The server checks the
//     passcode, logs the open where the patient sees it, and hands back the locked files. Only the link can open them.
//
// Rules this file keeps (Never-break, and PRD R4.4):
// - The patient controls access. A link has a passcode and an end time she sets (15 minutes unless she picks longer),
//   every open and every refused open is logged where she sees it, and Stop needs no PIN. Wrong passcodes are counted:
//   after 10 the link stops for good.
// - The patient confirms. Only papers she checked can be picked, and nothing is picked for her.
// - No secrets kept: the key that opens the files is never stored; a passcode is kept only as a salted scrypt hash.
import { createCipheriv, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const SHL_CHOICES = { '15m': 15 * 60000, '1d': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5 }; // the patient picks; 15 minutes is the default
export const SHL_TRIES = 10;
const ID_RE = /^[A-Za-z0-9_-]{43}$/;
const LABEL = 'Patient summary from Abhilekh';
const b64u = b => Buffer.from(b).toString('base64url');

// JWE compact serialisation, "dir" + "A256GCM", as the SHL spec asks.
export function jwe(plain, key, cty = 'application/fhir+json') {
  const prot = b64u(JSON.stringify({ alg: 'dir', enc: 'A256GCM', cty }));
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv); c.setAAD(Buffer.from(prot, 'ascii'));
  const ct = Buffer.concat([c.update(Buffer.from(plain, 'utf8')), c.final()]);
  return prot + '..' + b64u(iv) + '.' + b64u(ct) + '.' + b64u(c.getAuthTag());
}
const hashPass = (pass, salt) => scryptSync(String(pass), salt, 32);

export function createShl({ store, save, now, origin = 'https://app.abhilekh.org' }) {
  store.shl = store.shl || []; // [{ id, ownerId, personId, docs, stated, details, created, expires, revokedAt, lockedAt, pass:{salt,hash}, tries, files:[{contentType,jwe}], log, opens }]
  const tickets = new Map(); // short-lived file addresses, for a reader that asks for files by location: ticket -> { id, n, until }
  const find = id => ID_RE.test(String(id)) && store.shl.find(x => x.id === id);
  const stateOf = s => s.revokedAt ? 'revoked' : s.lockedAt ? 'locked' : now() >= Date.parse(s.expires) ? 'expired' : 'live';
  const log = (s, t) => { s.log.push({ at: new Date(now()).toISOString(), t }); if (s.log.length > 200) s.log.splice(0, s.log.length - 200); };
  const out = s => ({ id: s.id, docs: s.docs, stated: s.stated, details: s.details, created: s.created, expires: s.expires,
    choice: s.choice, revokedAt: s.revokedAt || null, state: stateOf(s), triesLeft: s.tries, log: s.log, label: LABEL });

  return {
    stateOf, out,
    // files: [{ contentType, json }] already checked. Returns the stored link and the one-time "shlink:/" for her phone.
    make({ ownerId, personId, docs, stated, details, passcode, choice, files }) {
      const key = randomBytes(32), salt = randomBytes(16), t = now();
      const s = { id: b64u(randomBytes(32)), ownerId, personId, docs, stated, details, choice,
        created: new Date(t).toISOString(), expires: new Date(t + SHL_CHOICES[choice]).toISOString(), revokedAt: null, lockedAt: null,
        pass: { salt: salt.toString('base64'), hash: hashPass(passcode, salt).toString('base64') }, tries: SHL_TRIES,
        files: files.map(f => ({ contentType: f.contentType, jwe: jwe(JSON.stringify(f.json), key) })), log: [] };
      log(s, 'You made this link for another health app or system. It needs the passcode you chose.');
      store.shl.push(s); save();
      const payload = { url: origin + '/shl/' + s.id, key: b64u(key), exp: Math.floor(Date.parse(s.expires) / 1000), flag: 'P', label: LABEL, v: 1 };
      key.fill(0);
      return { shl: out(s), link: origin + '/shl#shlink:/' + b64u(JSON.stringify(payload)) };
    },
    list: (ownerId, personId) => store.shl.filter(s => s.ownerId === ownerId && s.personId === personId).map(out).reverse(),
    stop(id, ownerId) {
      const s = find(id);
      if (!s || s.ownerId !== ownerId) return [404, { error: 'No such link.' }];
      if (stateOf(s) === 'live') { s.revokedAt = new Date(now()).toISOString(); log(s, 'You stopped this link.'); }
      s.files = []; save(); // stopped, ended or locked: the locked files go at once
      return [200, out(s)];
    },
    // A paper that is deleted takes every link that held it with it; deleting the account takes them all.
    dropDocs(ownerId, ids) { const before = store.shl.length; store.shl = store.shl.filter(s => !(s.ownerId === ownerId && s.docs.some(d => ids.has(d)))); if (store.shl.length !== before) save(); },
    dropOwner(ownerId) { store.shl = store.shl.filter(s => s.ownerId !== ownerId); },
    sweep() { let n = 0; for (const s of store.shl) if (stateOf(s) !== 'live' && s.files.length) { s.files = []; n++; } if (n) save(); },
    // The SHL manifest request: { recipient, passcode, embeddedLengthMax? }.
    manifest(id, body) {
      const s = find(id);
      if (!s) return [404, { error: 'This link is not valid.' }];
      const st = stateOf(s);
      if (st !== 'live') {
        log(s, 'Someone tried to open it, but it was ' + (st === 'revoked' ? 'stopped' : st === 'locked' ? 'locked after too many wrong passcodes' : 'out of time') + '. Nothing was shown.');
        s.files = []; save();
        return [404, { error: 'This link has ended.' }];
      }
      const recipient = String(body?.recipient ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80);
      if (!recipient) return [400, { error: 'Say who is opening it (recipient).' }];
      const got = hashPass(String(body?.passcode ?? '').slice(0, 64), Buffer.from(s.pass.salt, 'base64'));
      if (!timingSafeEqual(got, Buffer.from(s.pass.hash, 'base64'))) {
        s.tries = Math.max(0, s.tries - 1);
        log(s, recipient + ' typed a wrong passcode. Nothing was shown.');
        if (!s.tries) { s.lockedAt = new Date(now()).toISOString(); s.files = []; log(s, 'The link stopped after ' + SHL_TRIES + ' wrong passcodes.'); }
        save();
        return [401, { error: 'Wrong passcode.', remainingAttempts: s.tries }];
      }
      log(s, 'Opened by ' + recipient + '.'); save();
      const max = Number(body?.embeddedLengthMax);
      const files = s.files.map((f, n) => {
        if (!(max >= 0) || f.jwe.length <= max) return { contentType: f.contentType, embedded: f.jwe };
        const ticket = b64u(randomBytes(32)); tickets.set(ticket, { id: s.id, n, until: now() + 60000 });
        return { contentType: f.contentType, location: origin + '/shl/f/' + ticket };
      });
      return [200, { files }];
    },
    // A file asked for by location: once, within a minute, and only while the link is live.
    file(ticket) {
      for (const [k, v] of tickets) if (now() > v.until) tickets.delete(k);
      const t = tickets.get(ticket); tickets.delete(ticket);
      const s = t && find(t.id);
      if (!s || stateOf(s) !== 'live' || !s.files[t.n]) return null;
      return s.files[t.n].jwe;
    },
  };
}
