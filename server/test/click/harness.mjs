// A click-through of the patient app in jsdom (a DOM in Node, not a real browser: no layout, no pixels), against the
// real Abhilekh server started here with SAMPLE data only. Usage: import { start } from './harness.mjs'.
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { webcrypto, createHash } from 'node:crypto';
import { JSDOM, CookieJar, VirtualConsole } from 'jsdom';

export const PIN = '482915';
process.on('unhandledRejection', () => {}); // a closed page's 10-second refresh
export const sha = b => createHash('sha256').update(b).digest('hex');
export const b64u = b => Buffer.from(b).toString('base64url');

export async function start(repo) {
  const { createApp } = await import(join(repo, 'server', 'server.mjs'));
  const { memorySender } = await import(join(repo, 'server', 'sms.mjs'));
  const sms = memorySender();
  const dir = mkdtempSync(join(tmpdir(), 'abk-walk-'));
  const app = createApp({ sms, secureCookies: false, storePath: join(dir, 'store.json'), photos: true,
    readers: { claude: async () => ({ data: { kind: 'other', results: [], medicines: [], notes: [] }, usd: 0 }), vision: async () => ({ data: { words: [], lines: [] }, usd: 0 }) },
    readingLimits: { logger: { log() {}, error() {} } } });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const jar = new CookieJar();
  const call = async (p, method = 'GET', body, headers = {}) => {
    const h = { ...headers }; if (body !== undefined && !Buffer.isBuffer(body) && !h['content-type']) h['content-type'] = 'application/json';
    const ck = jar.getCookieStringSync(base + p); if (ck) h.cookie = ck;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) });
    for (const c of r.headers.getSetCookie()) jar.setCookieSync(c, base + p);
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  const signUp = async num => {
    await call('/api/auth/code', 'POST', { phone: num });
    const code = sms.sent.filter(m => m.to === num).at(-1).text.match(/\d{6}/)[0];
    const v = await call('/api/auth/verify', 'POST', { phone: num, code });
    await call('/api/auth/pin', 'POST', { ticket: v.json.ticket, pin: PIN });
  };
  const errors = [];
  // Opens the app in a fresh page, signed in with the same cookies. failAfter(url, n): make the nth matching request fail.
  const open = async (path = '/', { breakFetch, storage } = {}) => { // storage: this phone's saved items, as on a real phone
    const vc = new VirtualConsole();
    vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e).split('\n')[0]));
    const dom = await JSDOM.fromURL(base + path, { runScripts: 'dangerously', resources: 'usable', cookieJar: jar, pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(w) {
        for (const [k, v] of Object.entries(storage || {})) w.localStorage.setItem(k, v);
        Object.defineProperty(w, 'crypto', { value: webcrypto, configurable: true });
        w.Blob = Blob; w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
        w.URL.createObjectURL = () => 'blob:walk'; w.URL.revokeObjectURL = () => {};
        w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
        w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = function () {};
        w.fetch = async (u, o = {}) => {
          if (!w.location) throw new TypeError('page closed');
          const url = new URL(String(u), w.location.href);
          if (breakFetch && breakFetch(url, o)) throw new TypeError('Failed to fetch (connection dropped, on purpose)');
          const headers = { ...(o.headers || {}) }; const ck = jar.getCookieStringSync(url.href); if (ck) headers.cookie = ck;
          const r = await fetch(url, { ...o, headers });
          for (const c of r.headers.getSetCookie()) jar.setCookieSync(c, url.href);
          return r;
        };
      } });
    const w = dom.window;
    await new Promise(r => w.addEventListener('load', r));
    return dom;
  };
  const bytes = async p => { const r = await fetch(base + p, { headers: { cookie: jar.getCookieStringSync(base + p) } }); return { status: r.status, buf: Buffer.from(await r.arrayBuffer()) }; };
  return { base, call, bytes, signUp, open, errors, sms, close: () => { srv.closeAllConnections(); srv.close(); } };
}

export const wait = async (fn, ms = 4000) => { const t = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('waited too long: ' + fn); await new Promise(r => setTimeout(r, 25)); } };
export const shown = el => { for (let e = el; e && e.style; e = e.parentElement) if (e.style.display === 'none' || e.hidden) return false; return !!el; };
export const text = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
export const byText = (doc, sel, t) => [...doc.querySelectorAll(sel)].find(e => text(e) === t);

// What Aangan does on the clinic PC: a package locked with a new key; the key goes only in the QR.
export async function lock(pkg) {
  const raw = webcrypto.getRandomValues(new Uint8Array(32)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const key = await webcrypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(pkg))));
  return { body: Buffer.concat([Buffer.from(iv), Buffer.from(ct)]), k: b64u(raw) };
}
