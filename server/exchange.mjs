import { createHash } from 'node:crypto';

const FORMAT = 'zentrust.exchange.v1';
const TOLD = 'Told by the patient · not from a paper';
const text = value => typeof value === 'string' ? value : null;

export function exchangeView(share, docs, photographs, allergies, details) {
  const base = {
    format: FORMAT, from: 'abhilekh', made_at: share.created,
    link_id: createHash('sha256').update('clinic-share:' + share.id).digest('hex'),
  };
  const told = (date, answers) => ({
    ...base, kind: 'told', told: { source: TOLD, entered_by: 'patient', date, answers },
  });
  const papers = docs.flatMap(doc => {
    const photo = photographs.find(p => p.id === doc.paperId);
    if (!photo) return [];
    return [{
      title: text(doc.title), facility: text(doc.facility), clinician: text(doc.clinician),
      date_as_written: text(doc.date_as_written), confirmed_at: text(doc.confirmedAt),
      photo: { sha256: photo.sha256, mime: photo.mime },
      results: doc.results.filter(r => typeof r.test === 'string' && typeof r.value === 'string')
        .map(r => ({ test: r.test, value: r.value, unit: text(r.unit), range: text(r.range), flag: text(r.flag) })),
      medicines: (doc.medicines || []).filter(m => typeof m.as_written === 'string').map(m => ({
        as_written: m.as_written, strength: text(m.strength), dose: text(m.dose), duration: text(m.duration), source: 'paper',
      })),
    }];
  });
  const date = share.created.slice(0, 10);
  const messages = papers.length ? [{ ...base, kind: 'papers', papers }] : [];
  for (const a of allergies) {
    const answer = { code: 'allergen', answer: a.substance, ...(a.reaction ? { note: a.reaction } : {}) };
    messages.push(told(a.added?.slice(0, 10) || date, [answer]));
  }
  if (details) {
    const answers = [];
    if (details.dob) answers.push({ code: 'dob', answer: details.dob, ...(details.calendar ? { note: details.calendar } : {}) });
    if (details.sex) answers.push({ code: 'sex', answer: details.sex });
    if (answers.length) messages.push(told(details.updated?.slice(0, 10) || date, answers));
  }
  return { expires_at: share.expires, allow_save: share.allowClinicSave === true, other_papers: docs.length - papers.length, messages };
}
