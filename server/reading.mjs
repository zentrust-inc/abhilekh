// Reading the photos (build plan M2). Two readers from two companies, as in the Chautari reader:
//   - Claude copies the paper into fields (JSON): date, facility, doctor, test rows, medicine lines.
//   - Google Cloud Vision reads the same photo as plain lines of text with word boxes (it does not fill fields).
// Vision then confirms or disputes each field Claude copied: a field counts as read the same only when the same
// characters stand on the matching line of Vision's text. Nothing here interprets a result.
//
//   - Claude's copy is on Vision's line               -> "agreed"   (pre-ticked later, in the confirm screen, M3)
//   - The date, or any copy with a decimal point       -> "confirm"  (the patient always checks it herself): value, unit,
//     range, medicine line (strength), dose, duration
//   - A medicine line: agreed only when the whole line, strength included, is on Vision's row; a name found with a
//     different strength (or none) is "unresolved"
//   - Not on Vision's line, or only one reader answered -> "unresolved": "Unresolved. Original document available."
//   - A medicine name not exactly on the DDA list      -> shown as written, flagged.
// Vision's word boxes also give, where they can be found, the region of the photo each value came from (regions.mjs);
// a region that cannot be found is left out, never guessed.
//
// The original is never changed. The readers get a smaller JPEG copy made in memory (long side at most 2000 px), because a
// phone photo is often larger than a reader accepts; the copy is not kept. Regions are given in the original's pixels.
//
// Cost (decided 25 Nov 2026): at most US$0.10 a page and US$20 a month (settable since 15 Dec 2026: notice.mjs). A page is only started when the month still has
// US$0.10 left; when the month is used up, photos wait ("paused") and are read next month. Spend is kept in the store.
import { createHash } from 'node:crypto';
import jpeg from 'jpeg-js';
import { applyRegister } from './register.mjs';

const MAX_SIDE = 2000;

// A smaller copy for the readers. Non-JPEG photos (PNG, WebP, HEIC) are sent as they are.
export function readingCopy(buf, mime) {
  if (mime !== 'image/jpeg') return { buf, mime, scale: 1 };
  const img = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 1024, maxResolutionInMP: 200 });
  const f = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  if (f === 1 && buf.length < 3.5 * 1024 * 1024) return { buf, mime, scale: 1 };
  const w = Math.max(1, Math.round(img.width * f)), h = Math.max(1, Math.round(img.height * f));
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) { // box filter: average the source pixels that fall in each target pixel
    const y0 = Math.floor(y / f), y1 = Math.min(img.height, Math.max(y0 + 1, Math.floor((y + 1) / f)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x / f), x1 = Math.min(img.width, Math.max(x0 + 1, Math.floor((x + 1) / f)));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = (yy * img.width + xx) * 4; r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++; }
      const o = (y * w + x) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return { buf: Buffer.from(jpeg.encode({ data: out, width: w, height: h }, 85).data), mime: 'image/jpeg', scale: f };
}

export function createReading({ store, save, keep, readers, rules, register = null, record = null, now = () => Date.now(), monthCapUsd = 20, pageCapUsd = 0.10, onBatch = null, logger = console }) {
  const { mustConfirmValue, checkMedicine, namePart, ddaIndex, loose, norm, confirmsDose, valueRegion, rangeRegion, dateRegion, textRegion, lineRegion } = rules;
  const queue = [];
  let running = false;
  store.reading = store.reading || { spend: {} };
  store.register = store.register || { missing: {} }; // names both readers agreed on that are not on the register (no patient details)
  const withRegister = r => register ? applyRegister(r, register, store.register.missing, now) : r;
  const month = () => new Date(now()).toISOString().slice(0, 7);
  const spent = () => store.reading.spend[month()] || 0;

  const all = () => Object.values(store.records || {}).flatMap(r => (r.people || []).flatMap(p => p.papers || []));
  const find = id => all().find(p => p.id === id);

  function enqueue(id) { if (!queue.includes(id)) queue.push(id); pump(); }
  // At start-up: everything not yet read (and anything a restart interrupted) goes back in the queue.
  function resume() { for (const p of all()) if (['waiting', 'reading', 'paused'].includes(p.status)) { p.status = 'waiting'; enqueue(p.id); } }

  async function pump() {
    if (running) return;
    running = true;
    const readyNow = []; // papers that became ready in this run: one "ready to check" notice per account (notice.mjs)
    try {
      while (queue.length) {
        const id = queue.shift(), p = find(id);
        if (!p || p.status === 'ready') continue;
        if (spent() + pageCapUsd > monthCapUsd) { p.status = 'paused'; save(); logger.log('Reading paused: monthly limit reached'); continue; }
        p.status = 'reading'; save();
        try {
          const orig = await keep.get(p.ref);
          if (createHash('sha256').update(orig).digest('hex') !== p.sha256) throw new Error('original does not match its SHA-256');
          const copy = readingCopy(orig, p.mime);
          const [a, b] = await Promise.allSettled([readers.claude(copy.buf, copy.mime), readers.vision(copy.buf, copy.mime)]);
          const usd = [a, b].reduce((s, r) => s + (r.status === 'fulfilled' ? r.value.usd || 0 : 0), 0);
          store.reading.spend[month()] = spent() + usd;
          if (usd > pageCapUsd) logger.error('Reading: one page cost US$' + usd.toFixed(3) + ', above the page limit');
          if (a.status === 'rejected') throw new Error('the Claude reader failed: ' + String(a.reason?.message).slice(0, 120) + (b.status === 'rejected' ? ' / Vision: ' + String(b.reason?.message).slice(0, 80) : ''));
          const oldCopy = p.reading?.copy || null; // kept only to reconcile decisions already made on the earlier reading
          p.reading = withRegister(compare(a.value.data, b.status === 'fulfilled' ? b.value.data : null, copy.scale));
          // the whole copy of the page (prompt v2), every field checked against Vision's lines; shown later screen by screen
          if (a.value.full && rules.checkCopy) p.reading.copy = rules.checkCopy(a.value.full, b.status === 'fulfilled' ? b.value.data.lines || [] : null);
          // Vision's lines are kept with the reading for the coverage check (spec v1.0, C4); none when Vision failed.
          if (b.status === 'fulfilled' && Array.isArray(b.value.data?.lines)) p.reading.vision_lines = b.value.data.lines;
          p.reading.at = new Date(now()).toISOString();
          p.reading.usd = Math.round(usd * 10000) / 10000;
          p.reading.readers = [a, b].map(r => r.status === 'fulfilled' ? r.value.model : 'failed');
          if (record && oldCopy && p.reading.copy) record.reconcile(p, oldCopy); // decided paths whose text changed are reopened
          p.status = 'ready'; delete p.error; readyNow.push(p.id);
          logger.log('Read ' + p.id + ': ' + p.reading.summary.fields + ' fields, ' + p.reading.summary.agreed + ' agreed, US$' + usd.toFixed(3));
        } catch (e) {
          p.status = 'failed'; p.error = String(e.message).slice(0, 200);
          logger.error('Reading failed for ' + p.id + ': ' + p.error);
        }
        save();
      }
    } finally {
      running = false;
      if (onBatch && readyNow.length) try { await onBatch(readyNow); } catch (e) { logger.error('After reading: ' + e.message); }
    }
  }

  // ---- Claude's fields, confirmed or disputed by Vision's lines ----
  const blank = v => v == null || String(v).trim() === '' || String(v).trim() === '-';
  const FLAGS = new Set(['h', 'l', 'hh', 'll', '*']);
  const on = (text, v) => loose(text).includes(loose(v));
  // one field: Claude's copy (a) checked against Vision's text (where). Vision missing: nothing can be agreed.
  function field(a, where, { confirm = false, emptyOk = true } = {}) {
    if (blank(a)) return { text: '', state: 'empty' };
    const a1 = String(a);
    if (where === null || !on(where, a1)) return { text: '', state: 'unresolved', a: a1 };
    return { text: a1, state: confirm ? 'confirm' : 'agreed' };
  }
  // The clinic's and the doctor's name count as read the same only when the name stands whole on one of Vision's lines,
  // as whole words (16 Dec 2026). Before, a name agreed if its letters were anywhere on the page, even spread over two
  // lines or inside a longer word ("Dr. Ram" inside "Dr. Ramesh"). Otherwise Unresolved: the patient types it.
  const wordsOf = t => ' ' + norm(t).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim() + ' ';
  function nameField(a, lines) {
    if (blank(a)) return { text: '', state: 'empty' };
    const a1 = String(a), w = wordsOf(a1);
    if (lines === null || !w.trim() || !lines.some(l => wordsOf(l).includes(w))) return { text: '', state: 'unresolved', a: a1 };
    return { text: a1, state: 'agreed' };
  }
  function flagField(a, row) {
    if (row === null) return blank(a) ? { text: '', state: 'empty' } : { text: '', state: 'unresolved', a: String(a) };
    const toks = norm(row).split(/[\s|]+/);
    if (blank(a)) { const f = toks.find(t => FLAGS.has(t)); return f ? { text: '', state: 'unresolved', b: f.toUpperCase() } : { text: '', state: 'empty' }; }
    return toks.includes(norm(a)) ? { text: String(a), state: 'agreed' } : { text: '', state: 'unresolved', a: String(a) };
  }
  // Any copy with a decimal point gets the patient's own tick (Never-break rule), whichever field it is in.
  const dec = v => !blank(v) && mustConfirmValue(String(v));
  // A medicine line counts as read the same only when the whole line is on Vision's row: either the characters as a
  // whole, or every strength in it (number with its unit, e.g. "500 mg", "2.5mg", "5 ml") standing on the row on its own.
  const STRENGTH = /(?<![\d.])(\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?)(?![\d.])\s*(mg|mcg|µg|ug|g|ml|iu|%)?(?![\p{L}])/giu;
  const esc = t => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  function wholeLineOn(row, line) {
    if (on(row, line)) return true;
    const r = norm(row), parts = [...norm(line).matchAll(STRENGTH)];
    if (!parts.length) return false; // no strength written: the characters as a whole were not on the row
    return parts.every(([, n, u]) => {
      const num = esc(n.replace(/\s+/g, '')).replace(/\\\//g, '\\s*\\/\\s*');
      const re = new RegExp('(?:^|[^\\d.])' + num + (u ? '\\s*' + esc(u) + '(?![\\p{L}])' : '(?![\\d.]|\\s*(?:mg|mcg|µg|ug|g|ml|iu|%)(?![\\p{L}]))'), 'u');
      return re.test(r);
    });
  }
  const scaled = (r, f) => r ? { box: r.box.map(v => Math.round(v / f)), how: r.how } : null;

  function compare(A, V, scale = 1) {
    const lines = V ? V.lines || [] : null, words = V ? V.words || [] : [];
    const all = lines === null ? null : lines.join('\n');
    const rowOf = test => { if (lines === null) return null; const t = loose(test); const r = t ? lines.filter(l => loose(l).includes(t)) : []; return r.length ? r.join('  ') : ''; };
    const region = fn => { try { return V ? scaled(fn(), scale) : null; } catch { return null; } };
    A = A || {};
    const out = {
      kind: ['prescription', 'lab_report'].includes(A.kind) ? A.kind : 'other',
      date: { ...field(A.date_as_printed, all, { confirm: true }), region: region(() => dateRegion(words)) }, // agreed: filled in, the patient ticks it; otherwise she types it
      // every line links to where it stands on the photo (rule: the image is the record); not found means no region
      facility: { ...nameField(A.facility, lines), region: blank(A.facility) || !textRegion ? null : region(() => textRegion(words, String(A.facility))) },
      clinician: { ...nameField(A.clinician, lines), region: blank(A.clinician) || !textRegion ? null : region(() => textRegion(words, String(A.clinician))) },
      results: [], medicines: [],
      oneReader: lines === null,
    };
    for (const r of A.results || []) {
      const row = rowOf(r.test);
      const found = row === null ? null : row === '' ? null : row;
      out.results.push({
        test: row === null || row === '' ? { text: '', state: 'unresolved', a: String(r.test || '') } : { text: String(r.test), state: 'agreed' },
        value: field(r.value, found, { confirm: mustConfirmValue(r.value, r.range) }),
        unit: field(r.unit, found, { confirm: dec(r.unit) }), range: field(r.range, found, { confirm: dec(r.range) }), flag: flagField(r.flag, found),
        vregion: region(() => valueRegion(words, r.test, r.value)), rregion: region(() => rangeRegion(words, r.test)),
      });
    }
    for (const m of A.medicines || []) {
      const name = namePart(m.as_written || '');
      const medLines = lines === null ? null : lines.filter(l => name && loose(l).includes(loose(name)));
      const row = medLines === null || !medLines.length ? null : medLines.join('  ');
      const dose = blank(m.dose) ? { text: '', state: 'empty' }
        : row !== null && (confirmsDose(row, m.dose) || on(row, m.dose)) ? { text: String(m.dose), state: dec(m.dose) ? 'confirm' : 'agreed' } : { text: '', state: 'unresolved', a: String(m.dose) };
      // The whole line, strength included, must stand on Vision's row: a name found with another strength is never agreed.
      const whole = String(m.as_written || '');
      const lineOk = row !== null && wholeLineOn(row, whole);
      out.medicines.push({
        as_written: !lineOk ? { text: '', state: 'unresolved', a: whole } : { text: whole, state: dec(whole) ? 'confirm' : 'agreed' },
        dose, duration: field(m.duration, row, { confirm: dec(m.duration) }),
        dda: checkMedicine(m.as_written || '', ddaIndex).status, // 'on_list' | 'not_found': shown as written either way
        region: name && lineRegion ? region(() => lineRegion(words, name)) : null,
      });
    }
    const fs = [out.date, out.facility, out.clinician, ...out.results.flatMap(r => [r.test, r.value, r.unit, r.range, r.flag]), ...out.medicines.flatMap(m => [m.as_written, m.dose, m.duration])].filter(f => f.state !== 'empty');
    out.summary = { fields: fs.length, agreed: fs.filter(f => f.state === 'agreed').length, confirm: fs.filter(f => f.state === 'confirm').length, unresolved: fs.filter(f => f.state === 'unresolved').length };
    return out;
  }

  // Photos read before the register was there (or with an older one): add the register to what is not yet checked.
  function refreshRegister() {
    if (!register || !register.loaded()) return 0;
    let n = 0;
    for (const p of all()) if (p.status === 'ready' && p.reading && p.reading.registerVersion !== register.version()) { withRegister(p.reading); n++; }
    if (n) save();
    return n;
  }

  return { enqueue, resume, pump, compare, refreshRegister, spent, idle: () => !running && !queue.length };
}

// Crops of the original for the confirm screen and the doctor's view (M3): the region each value came from, with a margin.
// The original is decoded once; each crop is a new small JPEG (data URL). Regions are in the original's pixels as the
// JPEG stores them (the same frame Vision's boxes were scaled back to). A missing or empty region gives no crop.
export function cropsOf(buf, mime, boxes) {
  if (mime !== 'image/jpeg' || !boxes.some(Boolean)) return boxes.map(() => null);
  const img = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 1024, maxResolutionInMP: 200 });
  return boxes.map(b => {
    if (!b) return null;
    const m = Math.max(12, Math.round((b[3] - b[1]) * 0.6));
    const x0 = Math.max(0, Math.floor(b[0] - m)), y0 = Math.max(0, Math.floor(b[1] - m)), x1 = Math.min(img.width, Math.ceil(b[2] + m)), y1 = Math.min(img.height, Math.ceil(b[3] + m));
    if (x1 - x0 < 4 || y1 - y0 < 4) return null;
    const f = Math.min(1, 900 / (x1 - x0));
    const w = Math.max(1, Math.round((x1 - x0) * f)), h = Math.max(1, Math.round((y1 - y0) * f));
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((y0 + Math.floor(y / f)) * img.width + (x0 + Math.floor(x / f))) * 4, o = (y * w + x) * 4;
      out[o] = img.data[i]; out[o + 1] = img.data[i + 1]; out[o + 2] = img.data[i + 2]; out[o + 3] = 255;
    }
    return 'data:image/jpeg;base64,' + Buffer.from(jpeg.encode({ data: out, width: w, height: h }, 85).data).toString('base64');
  });
}
