// R4.7 Country packs. A pack changes only what is SHOWN: the languages offered, which calendar comes first when a
// person types a date of birth, the country's name, and a link out to a national health record if the country has
// one. It never changes what is stored, how papers are read or checked, how long shares last, or any Never-break
// rule; a pack with any other field is refused. Each pack names its publisher and version. The core ships the Nepal
// pack and one SAMPLE pack (invented, to show the shape); the server uses ABHILEKH_PACK, or Nepal when unset.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const PACK_FORMAT = 'abhilekh.pack.v1';
export const PACK_KEYS = ['format', 'id', 'name', 'name_local', 'publisher', 'version', 'sample', 'languages', 'calendars', 'national_record'];
const LANGS = ['ne', 'en'], CALS = ['BS', 'AD'];
const text = (v, max) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= max && !/[<>\u0000-\u001f]/.test(v);

// Every reason a pack cannot be used, in plain words. An empty list means it is fine.
export function packProblems(p) {
  const out = [];
  if (!p || typeof p !== 'object' || Array.isArray(p)) return ['A pack must be one JSON object.'];
  for (const k of Object.keys(p)) if (!PACK_KEYS.includes(k)) out.push(`"${k}" is not something a pack may change.`);
  if (p.format !== PACK_FORMAT) out.push(`format must be ${PACK_FORMAT}.`);
  if (typeof p.id !== 'string' || !/^[a-z]{2,12}$/.test(p.id)) out.push('id must be 2 to 12 small letters.');
  if (!text(p.name, 60)) out.push('name is needed (up to 60 letters).');
  if (p.name_local !== undefined && p.name_local !== '' && !text(p.name_local, 60)) out.push('name_local is too long or has odd characters.');
  if (!text(p.publisher, 80)) out.push('publisher is needed (up to 80 letters).');
  if (typeof p.version !== 'string' || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(p.version)) out.push('version must look like 1.0.0.');
  if (typeof p.sample !== 'boolean') out.push('sample must be true or false.');
  if (p.sample === true && !(/SAMPLE/.test(p.name || '') && /SAMPLE/.test(p.publisher || ''))) out.push('A sample pack says SAMPLE in its name and publisher.');
  const list = (v, allowed, what) => {
    if (!Array.isArray(v) || !v.length || new Set(v).size !== v.length || v.some(x => !allowed.includes(x))) out.push(`${what} must list one or more of ${allowed.join(', ')}, each once.`);
  };
  list(p.languages, LANGS, 'languages');
  list(p.calendars, CALS, 'calendars');
  const n = p.national_record;
  if (n !== null && n !== undefined) {
    if (typeof n !== 'object' || Array.isArray(n) || Object.keys(n).some(k => k !== 'label' && k !== 'url')) out.push('national_record has only label and url.');
    else {
      if (!text(n.label, 60)) out.push('national_record.label is needed (up to 60 letters).');
      let u = null;
      try { u = new URL(n.url); } catch (e) { /* below */ }
      if (!u || u.protocol !== 'https:' || u.username || u.password || u.href !== n.url) out.push('national_record.url must be a plain https address.');
    }
  }
  return out;
}

// All the packs in a folder, by id. A pack with a problem is left out and its problems are returned, never half-used.
export function readPacks(dir) {
  const packs = {}, refused = {};
  let files = [];
  try { files = readdirSync(dir); } catch (e) { return { packs, refused: { [dir]: ['The packs folder is missing.'] } }; }
  for (const f of files.filter(f => f.endsWith('.json')).sort()) {
    let p;
    try { p = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { refused[f] = ['It is not valid JSON.']; continue; }
    const why = packProblems(p);
    if (why.length) refused[f] = why;
    else if (packs[p.id]) refused[f] = [`Another pack already uses the id ${p.id}.`];
    else packs[p.id] = Object.freeze({ ...p, national_record: p.national_record ? Object.freeze({ ...p.national_record }) : null, languages: Object.freeze([...p.languages]), calendars: Object.freeze([...p.calendars]) });
  }
  return { packs, refused };
}

// The pack to use: the one asked for, or Nepal. Asking for a pack that does not exist falls back to Nepal and says so.
// The Nepal pack as shipped, kept here too so the app still starts if the packs folder was not copied.
export const NEPAL = Object.freeze({ format: PACK_FORMAT, id: 'np', name: 'Nepal', name_local: 'नेपाल', publisher: 'Abhilekh', version: '1.0.0', sample: false, languages: Object.freeze(['ne', 'en']), calendars: Object.freeze(['BS', 'AD']), national_record: null });

export function choosePack(packs, want) {
  if (want && packs[want]) return { pack: packs[want], note: null };
  if (!packs.np) return { pack: NEPAL, note: 'The packs folder has no usable np.json; using the built-in Nepal pack.' };
  return { pack: packs.np, note: want ? `No country pack called "${want}"; using Nepal.` : null };
}

// What the app is told: the same fields, nothing else.
export const publicPack = p => ({ id: p.id, name: p.name, name_local: p.name_local || '', publisher: p.publisher, version: p.version, sample: p.sample, languages: [...p.languages], calendars: [...p.calendars], national_record: p.national_record ? { ...p.national_record } : null });
