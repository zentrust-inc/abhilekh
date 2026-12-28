// Download my record, format abhilekh.export.v2 (28 Dec 2026). The record must be able to leave whole, so another app,
// or a later Abhilekh, can use it without us. v1 held only what the patient confirmed. v2 adds, for every paper:
//   - reading        what the readers found, before she checked it: each field, its state, and where it stands on the photo
//   - full copy      the word-for-word copy of the page, and which parts both readers agreed on
//   - decisions      the paper's append-only log, when it has one
//   - changed        on a checked line, what the readers had read where she typed something else
//   - where          on a checked line, the box on the original photo ([left, top, right, bottom] in pixels)
// Everything from a reader is labelled "not checked". Nothing is interpreted, converted or added. The price of a reading
// is left out: it is not hers. Photos are named by paper with their SHA-256; the phone puts them beside this file (zip.js).
export const FORMAT = 'abhilekh.export.v2';
export const NOT_CHECKED = 'Found by the readers · not checked by the patient';
const RESULT = ['test', 'value', 'unit', 'range', 'flag'], MEDICINE = ['as_written', 'dose', 'duration'];
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf' };

const readAs = f => (f ? f.text || f.a || f.b || '' : '');
const pick = (x, keys) => Object.fromEntries(keys.map(k => [k, x[k] ?? null]));
// Where her line differs from what the readers had read, their words. Empty when she confirmed it as read.
function changed(line, row, keys) {
  if (!row) return null; // a line confirmed before 28 Dec 2026 does not remember its row; the whole reading is still below
  const out = {};
  for (const k of keys) { const was = readAs(row[k]); if (String(line[k] ?? '') !== was) out[k] = was; }
  return Object.keys(out).length ? out : null;
}

export function photoOf(p) {
  return p ? { paper: p.id, sha256: p.sha256, mime: p.mime, file: 'photos/' + p.id + '.' + (EXT[p.mime] || 'bin') } : null;
}

export function readingOf(p) {
  if (!p?.reading) return null;
  const { usd, registerVersion, copy, vision_lines, at, readers, summary, ...found } = p.reading;
  return { source: NOT_CHECKED, read_at: at || null, readers: readers || null, found,
    full_copy: copy?.data ?? null, full_copy_agreement: copy?.states ?? null, text_lines: Array.isArray(vision_lines) ? vision_lines : null };
}

export function buildExport(r, { madeAt, details = null }) {
  const paper = id => (r.papers || []).find(x => x.id === id);
  const checked = (r.docs || []).map(d => {
    const p = d.paperId ? paper(d.paperId) : null, src = p?.lines || null;
    const line = (x, i, list, keys) => {
      const s = src?.[list]?.[i] || null;
      return { ...pick(x, keys), where: s?.box || null, changed: s ? changed(x, p?.reading?.[list]?.[s.row], keys) : null };
    };
    return { kind: d.origin === 'photo' ? 'checked' : 'sample', paper_type: d.kind || null, title: d.title || null, facility: d.facility || null, clinician: d.clinician || null,
      date_as_written: d.date_as_written || null, confirmed_at: d.confirmedAt || null,
      changed: src ? changed({ date: d.date_as_written, facility: d.facility, clinician: d.clinician }, p?.reading, ['date', 'facility', 'clinician']) : null,
      results: (d.results || []).map((x, i) => line(x, i, 'results', RESULT)),
      medicines: (d.medicines || []).map((x, i) => line(x, i, 'medicines', MEDICINE)),
      photo: photoOf(p), added: p?.added || null, from: p?.from || null, reading: readingOf(p), decisions: p?.log || [] };
  });
  const rest = (r.papers || []).filter(p => p.status !== 'confirmed')
    .map(p => ({ kind: 'not_checked', status: p.status, added: p.added, from: p.from || null, photo: photoOf(p), reading: readingOf(p), decisions: p.log || [] }));
  const TOLD = 'Told by the patient · not from a paper';
  return { format: FORMAT, made_at: madeAt,
    stamp: 'Copy made by the patient on ' + madeAt.slice(0, 10) + ' · from Abhilekh · Not institution-verified',
    person: { name: r.name || null },
    details_told: details ? { ...details, source: TOLD } : null,
    allergies_told: ((r.stated && r.stated.allergies) || []).map(({ substance, reaction, added }) => ({ substance, reaction, added, source: TOLD })),
    papers: [...checked, ...rest] };
}
