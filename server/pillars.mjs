// Four Pillars of Well-being (decided 5 Dec 2026): the patient's own reflection on the past four weeks.
// The question bank is public/pillars.json (12 core questions, a follow-up list for each score band, English and Nepali).
// Rules kept here, from the Four Pillars Assessment Plan:
//   - Reflection only. Abhilekh gives no advice, no score meaning, no comparison between pillars, no alarm.
//   - The core answer (1 to 5) comes first; only then the matching list: 1-2 circumstances (one), 3 what varies (up to
//     three), 4-5 what sustains it (one). "Something else" opens own words and counts toward the limit. "I'm not sure"
//     and "Prefer to skip" stand alone and are kept as no answer with that reason, like I1's "I rarely noticed ...".
//   - C2, I1 and I2 have a "this did not happen" option: no rating, kept with that reason, no follow-up.
//   - A skipped question has no rating and no follow-up. Pillar notes are the patient's own words, never scored.
//   - The patient decides when to do it. It stays in her record; nothing here shares it with anyone.
import { readFileSync } from 'node:fs';

export const BANK = JSON.parse(readFileSync(new URL('./public/pillars.json', import.meta.url), 'utf8'));
const Q = new Map(BANK.questions.map(q => [q.id, q]));
const PILLARS = BANK.pillars.map(p => p.key);
const ALWAYS = new Map(BANK.always.map(a => [a.key, a]));
export const MAX_REFLECTIONS = 60;

export function bandOf(score) {
  for (const [k, b] of Object.entries(BANK.bands)) if (b.scores.includes(score)) return k;
  return null;
}

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

// One answer as sent by the app -> the answer as kept, or an error message.
//   { score: 1..5, picks: ['c0', 'c3', 'something_else' | 'not_sure' | 'skip'], other: 'own words' }
//   { not_applicable: true }   (C2, I1, I2 only)
//   { skipped: true }
function answerOf(q, a) {
  if (!a || a.skipped) return { ok: { skipped: true } };
  if (a.not_applicable) {
    if (!q.not_applicable) return { error: 'This question has no such option.' };
    return { ok: { not_applicable: true, null_reason: 'not_applicable' } };
  }
  const score = a.score;
  if (!Number.isInteger(score) || score < 1 || score > 5) return { error: 'Choose a number from 1 to 5.' };
  const band = bandOf(score), list = q.bands[band];
  const out = { score, band };
  const picks = Array.isArray(a.picks) ? [...new Set(a.picks.map(String))] : [];
  if (!picks.length) return { ok: out }; // the follow-up is optional
  const choice = k => /^c\d+$/.test(k) ? list.choices[Number(k.slice(1))] : null;
  for (const k of picks) if (!ALWAYS.has(k) && !choice(k)) return { error: 'Choose from the list shown.' };
  const alone = picks.filter(k => ALWAYS.get(k)?.exclusive || choice(k)?.exclusive);
  if (alone.length && picks.length > 1) return { error: 'That choice stands alone. Choose only it, or something else.' };
  if (alone.length) return { ok: { ...out, picks, null_reason: alone[0] } };
  const limit = list.select === 'up_to_3' ? 3 : 1;
  if (picks.length > limit) return { error: limit === 1 ? 'Choose one.' : 'Choose up to three.' };
  out.picks = picks;
  if (picks.includes('something_else')) { const other = clean(a.other, 300); if (other) out.other = other; }
  return { ok: out };
}

// The whole reflection as sent -> { ok: reflection } or { error }. Unknown question ids are refused.
export function reflectionOf(body) {
  const answers = {}, notes = {};
  const sent = body && typeof body.answers === 'object' && body.answers ? body.answers : {};
  for (const id of Object.keys(sent)) if (!Q.has(id)) return { error: 'Unknown question.' };
  for (const q of BANK.questions) {
    const r = answerOf(q, sent[q.id]);
    if (r.error) return { error: r.error };
    answers[q.id] = r.ok;
  }
  const sentNotes = body && typeof body.notes === 'object' && body.notes ? body.notes : {};
  for (const k of Object.keys(sentNotes)) {
    if (!PILLARS.includes(k)) return { error: 'Unknown question.' };
    const t = clean(sentNotes[k], 1000); if (t) notes[k] = t;
  }
  if (!Object.values(answers).some(a => !a.skipped) && !Object.keys(notes).length) return { error: 'Answer at least one question, or skip this for now.' };
  return { ok: { answers, notes, bank: BANK.version } };
}
