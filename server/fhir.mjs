// R4.4 (18 Dec 2026): the patient's checked record as FHIR R4, and as an International Patient Summary (IPS).
//
// Two bundles, built from what the patient chose, at the moment she chose it:
//   - record(...)  a FHIR R4 "collection": Patient; a DocumentReference for each original (with its SHA-256);
//                  an Observation for each checked result; a MedicationStatement for each medicine line as written;
//                  an AllergyIntolerance for each allergy she told Abhilekh; a Provenance saying when each paper was
//                  checked against its original, and by whom.
//   - summary(...) an IPS "document": a Composition with the IPS sections, over the same resources.
//
// Rules this file keeps (Never-break):
// - No advice. Values, units, printed ranges and printed flags are copied as printed (text). Nothing is interpreted:
//   a printed "H" stays the text "H", never a coded "high". No range is added, no unit is converted.
// - Evidence over guessing. A LOINC code is added only when the printed test name AND the printed unit match a row
//   of LOINC_EXACT exactly (after folding case and spaces). Anything else keeps its printed text and no code.
//   A value is sent as a number only when the number reads back exactly as printed ("2.40" stays text "2.40").
//   Dates stay as printed: a paper's date is never converted (BS stays BS). A line left "Unresolved" is not sent.
// - The image is the record. Each DocumentReference carries the SHA-256 of the original; the original stays here.
// - Told by the patient is labelled as told by the patient, never as from a paper.
import { createHash } from 'node:crypto';

export const FHIR_VERSION = '4.0.1';
const IPS_PROFILE = 'http://hl7.org/fhir/uv/ips/StructureDefinition/';
const NS = 'https://app.abhilekh.org/fhir/';
const LOINC = 'http://loinc.org';
const ABSENT = 'http://hl7.org/fhir/StructureDefinition/data-absent-reason';
const UNRESOLVED = 'Unresolved. Original document available.';
const TOLD = 'Told by the patient · not from a paper';

// Exact printed name + exact printed unit -> LOINC. Kept short on purpose; a row is added only when the name and unit
// on the paper can mean nothing else. Names and units are compared after folding case and spaces only.
export const LOINC_EXACT = [
  { names: ['hba1c', 'hb a1c', 'glycated haemoglobin', 'glycated hemoglobin', 'glycosylated haemoglobin', 'glycosylated hemoglobin'], units: ['%'], code: '4548-4', display: 'Hemoglobin A1c/Hemoglobin.total in Blood' },
  { names: ['tsh'], units: ['µiu/ml', 'μiu/ml', 'uiu/ml', 'miu/l'], code: '3016-3', display: 'Thyrotropin [Units/volume] in Serum or Plasma' },
  { names: ['haemoglobin', 'hemoglobin', 'hb'], units: ['g/dl'], code: '718-7', display: 'Hemoglobin [Mass/volume] in Blood' },
  { names: ['serum creatinine', 'creatinine'], units: ['mg/dl'], code: '2160-0', display: 'Creatinine [Mass/volume] in Serum or Plasma' },
  { names: ['total cholesterol', 'cholesterol, total', 'cholesterol total', 'serum cholesterol'], units: ['mg/dl'], code: '2093-3', display: 'Cholesterol [Mass/volume] in Serum or Plasma' },
  { names: ['triglycerides', 'triglyceride', 'serum triglycerides'], units: ['mg/dl'], code: '2571-8', display: 'Triglyceride [Mass/volume] in Serum or Plasma' },
  { names: ['hdl cholesterol', 'hdl-cholesterol', 'hdl'], units: ['mg/dl'], code: '2085-9', display: 'Cholesterol in HDL [Mass/volume] in Serum or Plasma' },
];
const fold = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
export function loincFor(test, unit) {
  const t = fold(test), u = fold(unit);
  const row = LOINC_EXACT.find(r => r.names.includes(t) && r.units.includes(u));
  return row ? { system: LOINC, code: row.code, display: row.display } : null;
}

const usable = v => typeof v === 'string' && v.trim() !== '' && v !== UNRESOLVED;
const absent = code => ({ extension: [{ url: ABSENT, valueCode: code }] });
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const div = html => ({ status: 'generated', div: '<div xmlns="http://www.w3.org/1999/xhtml">' + html + '</div>' });
// A number goes out as a number only if it reads back exactly as printed.
const asNumber = v => /^-?\d+(\.\d+)?$/.test(v) && String(Number(v)) === v ? Number(v) : null;
// A stable id from the bundle's seed and a name, shaped as a UUID, so a bundle made twice from the same choice is the same.
const uuidOf = (seed, name) => { const h = createHash('sha256').update(seed + '|' + name).digest('hex');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-8' + h.slice(17, 20) + '-' + h.slice(20, 32); };

/**
 * @param seed      a string that makes the ids of this bundle (a share id, or the person's id and the time)
 * @param made      ISO time the bundle was made
 * @param person    { name, details: { dob, calendar, sex } | null }
 * @param docs      the checked papers the patient chose (store docs)
 * @param photos    the person's kept originals (to find each paper's SHA-256 and type)
 * @param allergies allergies she told Abhilekh, if she chose them: [{ substance, reaction, added }]
 */
function build({ seed, made, person, docs, photos = [], allergies = [] }) {
  const id = name => uuidOf(seed, name);
  const ref = rid => 'urn:uuid:' + rid;
  const entries = []; const add = r => { entries.push({ fullUrl: ref(r.id), resource: r }); return r; };
  const patientId = id('patient');
  const subject = { reference: ref(patientId) };
  const det = person.details || null;

  const patient = { resourceType: 'Patient', id: patientId, meta: { profile: [IPS_PROFILE + 'Patient-uv-ips'] },
    text: div('<p>' + esc(person.name || 'Name not given') + '</p>'),
    name: [{ text: person.name || 'Name not given' }] };
  if (det && det.sex) patient.gender = det.sex; // female | male | other, as she chose
  if (det && det.dob && det.calendar === 'AD') patient.birthDate = det.dob;
  else {
    patient._birthDate = absent(det && det.dob ? 'unsupported' : 'unknown');
    // Told in Bikram Sambat: kept as told, never converted.
    if (det && det.dob) patient.extension = [{ url: NS + 'StructureDefinition/birth-date-as-told', valueString: det.dob + ' ' + det.calendar }];
  }
  add(patient);

  const results = [], medicines = [], papers = [], provenance = [];
  let left = 0;
  for (const d of docs) {
    const photo = photos.find(p => p.id === d.paperId) || null;
    const sample = d.origin === 'sample';
    const meta = sample ? { tag: [{ system: NS + 'tag', code: 'SAMPLE', display: 'Invented SAMPLE paper, not a real record' }] } : undefined;
    const printed = [d.facility, d.date_as_written].filter(usable).join(' · ');
    const docRef = { resourceType: 'DocumentReference', id: id('doc:' + d.id), ...(meta ? { meta } : {}),
      text: div('<p>' + esc(d.title || 'Paper') + (printed ? ' · ' + esc(printed) : '') + '</p>'),
      status: 'current', type: { text: d.title || 'Paper' }, subject,
      ...(d.confirmedAt ? { date: d.confirmedAt } : {}),
      description: [d.title || 'Paper', usable(d.facility) ? 'from ' + d.facility : null, usable(d.date_as_written) ? 'date as printed ' + d.date_as_written : null].filter(Boolean).join(', '),
      content: [{ attachment: { contentType: photo ? photo.mime : 'image/png', title: 'The original, kept in Abhilekh exactly as photographed' } }] };
    if (photo && photo.sha256) docRef.identifier = [{ system: NS + 'sha256', value: photo.sha256 }];
    add(docRef); papers.push(docRef);
    const targets = [{ reference: ref(docRef.id) }];
    const when = usable(d.date_as_written) ? [{ text: 'Date as printed on the paper: ' + d.date_as_written }] : [];

    (d.results || []).forEach((r, i) => {
      if (!usable(r.test) || !usable(r.value)) { left++; return; }
      const code = loincFor(r.test, r.unit);
      const o = { resourceType: 'Observation', id: id('obs:' + d.id + ':' + i), meta: { profile: [IPS_PROFILE + 'Observation-results-laboratory-uv-ips'], ...(meta || {}) },
        status: 'final',
        category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory' }] }],
        code: { ...(code ? { coding: [code] } : {}), text: r.test }, subject,
        _effectiveDateTime: absent('unknown'), // the paper's date is kept as printed in the note; never converted
        performer: [{ display: usable(d.facility) ? d.facility : 'As printed on the paper' }],
        derivedFrom: [{ reference: ref(docRef.id) }] };
      const n = asNumber(r.value);
      if (n !== null) o.valueQuantity = { value: n, ...(usable(r.unit) ? { unit: r.unit } : {}) };
      else o.valueString = usable(r.unit) ? r.value + ' ' + r.unit : r.value;
      if (usable(r.range)) o.referenceRange = [{ text: r.range }];
      if (usable(r.flag)) o.interpretation = [{ text: r.flag }]; // the printed flag, as printed; never coded
      const note = [...when, ...(sample ? [{ text: 'SAMPLE: invented, not a real result.' }] : [])];
      if (note.length) o.note = note;
      o.text = div('<p>' + esc(r.test) + ': ' + esc(r.value) + (usable(r.unit) ? ' ' + esc(r.unit) : '') + (usable(r.range) ? ' (printed range ' + esc(r.range) + ')' : '') + (usable(r.flag) ? ' ' + esc(r.flag) : '') + '</p>');
      add(o); results.push(o); targets.push({ reference: ref(o.id) });
    });
    (d.medicines || []).forEach((m, i) => {
      if (!usable(m.as_written)) { left++; return; }
      const dose = [m.dose, m.duration].filter(usable).join(', ');
      const notes = [...when];
      if (m.dda !== 'on_register') notes.push({ text: 'Not found on the DDA register of medicines. Shown as written on the paper.' });
      if (sample) notes.push({ text: 'SAMPLE: invented, not a real prescription.' });
      const s = { resourceType: 'MedicationStatement', id: id('med:' + d.id + ':' + i), meta: { profile: [IPS_PROFILE + 'MedicationStatement-uv-ips'], ...(meta || {}) },
        text: div('<p>' + esc(m.as_written) + (dose ? ' · ' + esc(dose) : '') + '</p>'),
        status: 'unknown', // the paper says what was written, not whether it is being taken
        medicationCodeableConcept: { text: m.as_written }, subject,
        _effectiveDateTime: absent('unknown'),
        informationSource: { display: usable(d.facility) ? d.facility : 'As written on the paper' },
        derivedFrom: [{ reference: ref(docRef.id) }],
        ...(dose ? { dosage: [{ text: dose }] } : {}), ...(notes.length ? { note: notes } : {}) };
      add(s); medicines.push(s); targets.push({ reference: ref(s.id) });
    });
    if (d.confirmedAt) {
      const accepted = !!(photo && photo.from); // a paper a clinic sent (R4.2), which the patient added
      provenance.push(add({ resourceType: 'Provenance', id: id('prov:' + d.id), target: targets, recorded: d.confirmedAt,
        activity: { text: accepted ? 'Sent by ' + (photo.from.clinic || 'a clinic') + ', added and checked against the original by the patient' : 'Checked against the original paper' },
        agent: [{ type: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/provenance-participant-type', code: 'verifier', display: 'Verifier' }] },
          who: { display: 'The patient, or the family member who keeps this record in Abhilekh' } }],
        entity: [{ role: 'source', what: { reference: ref(docRef.id) } }] }));
    }
  }

  const told = [];
  allergies.forEach((a, i) => {
    if (!usable(a.substance)) return;
    told.push(add({ resourceType: 'AllergyIntolerance', id: id('allergy:' + i), meta: { profile: [IPS_PROFILE + 'AllergyIntolerance-uv-ips'] },
      text: div('<p>' + esc(a.substance) + (usable(a.reaction) ? ': ' + esc(a.reaction) : '') + ' · ' + esc(TOLD) + '</p>'),
      clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical', code: 'active' }] },
      verificationStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-verification', code: 'unconfirmed' }] },
      code: { text: a.substance }, patient: subject, asserter: subject,
      ...(a.added ? { recordedDate: a.added } : {}),
      ...(usable(a.reaction) ? { reaction: [{ manifestation: [{ text: a.reaction }] }] } : {}),
      note: [{ text: TOLD }] }));
  });

  return { entries, patientId, subject, ref, id, results, medicines, papers, told, provenance, left };
}

// The whole choice as a FHIR R4 collection.
export function record(input) {
  const b = build(input);
  return { resourceType: 'Bundle', id: b.id('bundle:record'), meta: { lastUpdated: input.made },
    identifier: { system: NS + 'bundle', value: b.id('bundle:record') }, type: 'collection', timestamp: input.made,
    entry: b.entries };
}

// The same choice as an International Patient Summary (IPS) document.
export function summary(input) {
  const b = build(input);
  const items = list => list.map(r => ({ reference: b.ref(r.id) }));
  const li = list => '<ul>' + list.map(r => '<li>' + r.text.div.replace(/^<div[^>]*><p>|<\/p><\/div>$/g, '') + '</li>').join('') + '</ul>';
  const section = (title, code, display, list, none) => ({ title, code: { coding: [{ system: LOINC, code, display }] },
    ...(list.length ? { text: div(li(list)), entry: items(list) }
      : { text: div('<p>' + esc(none) + '</p>'), emptyReason: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/list-empty-reason', code: 'unavailable' }] } }) });
  const deviceId = b.id('device');
  const device = { resourceType: 'Device', id: deviceId, text: div('<p>Abhilekh</p>'), deviceName: [{ name: 'Abhilekh', type: 'user-friendly-name' }] };
  const comp = { resourceType: 'Composition', id: b.id('composition'), meta: { profile: [IPS_PROFILE + 'Composition-uv-ips'] },
    text: div('<p>Patient summary from the papers the patient checked in Abhilekh, shared by the patient on ' + esc(input.made) + '.</p>'),
    status: 'final', type: { coding: [{ system: LOINC, code: '60591-5', display: 'Patient summary Document' }] },
    subject: b.subject, date: input.made, author: [{ reference: 'urn:uuid:' + deviceId }],
    title: 'Patient summary · shared by the patient · ' + input.made,
    confidentiality: 'N',
    section: [
      section('Medicines, as written on the papers', '10160-0', 'History of Medication use Narrative', b.medicines, 'No medicine lines were chosen for this summary.'),
      section('Allergies, as told by the patient', '48765-2', 'Allergies and adverse reactions Document', b.told, 'No allergies were chosen for this summary.'),
      section('Problems', '11450-4', 'Problem list - Reported', [], 'Abhilekh keeps papers and what they print. It does not keep a list of problems.'),
      section('Results, as printed', '30954-2', 'Relevant diagnostic tests/laboratory data Narrative', b.results, 'No results were chosen for this summary.'),
    ] };
  // A document bundle: the Composition first, then everything it points to.
  return { resourceType: 'Bundle', id: b.id('bundle:ips'), meta: { lastUpdated: input.made, profile: [IPS_PROFILE + 'Bundle-uv-ips'] },
    identifier: { system: NS + 'bundle', value: b.id('bundle:ips') }, type: 'document', timestamp: input.made,
    entry: [{ fullUrl: 'urn:uuid:' + comp.id, resource: comp }, ...b.entries, { fullUrl: 'urn:uuid:' + deviceId, resource: device }] };
}

// Checks every bundle this server makes before it leaves: the FHIR R4 rules these bundles rely on (required elements,
// references that resolve inside the bundle, narrative, IPS sections). It is not the HL7 validator; it is the floor.
export function problems(bundle) {
  const out = [];
  const say = (where, what) => out.push(where + ': ' + what);
  if (bundle?.resourceType !== 'Bundle') return ['not a Bundle'];
  if (!['collection', 'document'].includes(bundle.type)) say('Bundle', 'type');
  if (!bundle.timestamp) say('Bundle', 'timestamp is required');
  if (bundle.type === 'document' && !bundle.identifier) say('Bundle', 'a document needs an identifier');
  const urls = new Set();
  for (const e of bundle.entry || []) {
    if (!/^urn:uuid:[0-9a-f-]{36}$/.test(e.fullUrl || '')) say('entry', 'fullUrl ' + e.fullUrl);
    if (urls.has(e.fullUrl)) say('entry', 'fullUrl twice ' + e.fullUrl);
    urls.add(e.fullUrl);
  }
  const refs = [];
  const walk = (x, where) => { if (Array.isArray(x)) x.forEach(y => walk(y, where)); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (k === 'reference') refs.push([where, v]); else walk(v, where); } };
  for (const { resource: r } of bundle.entry || []) {
    const w = r.resourceType + '/' + r.id;
    walk(r, w);
    if (r.resourceType !== 'Bundle' && r.resourceType !== 'Provenance' && !(r.text && r.text.status && /^<div xmlns="http:\/\/www\.w3\.org\/1999\/xhtml">[\s\S]*<\/div>$/.test(r.text.div))) say(w, 'narrative');
    const need = { Patient: [], Observation: ['status', 'code', 'subject'], DocumentReference: ['status', 'content', 'subject'],
      MedicationStatement: ['status', 'subject'], AllergyIntolerance: ['patient'], Provenance: ['target', 'recorded', 'agent'],
      Composition: ['status', 'type', 'date', 'author', 'title', 'subject'], Device: [] }[r.resourceType];
    if (!need) { say(w, 'unexpected resource'); continue; }
    for (const k of need) if (r[k] == null || (Array.isArray(r[k]) && !r[k].length)) say(w, k + ' is required');
    if (r.resourceType === 'Observation') {
      const vals = ['valueQuantity', 'valueString'].filter(k => k in r);
      if (vals.length !== 1) say(w, 'one value');
      if (!('effectiveDateTime' in r) && !r._effectiveDateTime) say(w, 'effective (IPS)');
      if (r.valueQuantity && typeof r.valueQuantity.value !== 'number') say(w, 'quantity value');
      for (const c of r.code.coding || []) if (!LOINC_EXACT.some(x => x.code === c.code)) say(w, 'code not from the exact list');
    }
    if (r.resourceType === 'MedicationStatement') {
      if (!r.medicationCodeableConcept && !r.medicationReference) say(w, 'medication[x]');
      if (!['active', 'completed', 'entered-in-error', 'intended', 'stopped', 'on-hold', 'unknown', 'not-taken'].includes(r.status)) say(w, 'status');
    }
    if (r.resourceType === 'AllergyIntolerance') {
      if (r.verificationStatus?.coding?.[0]?.code !== 'entered-in-error' && !r.clinicalStatus) say(w, 'ait-1');
      for (const x of r.reaction || []) if (!x.manifestation?.length) say(w, 'reaction.manifestation');
    }
    if (r.resourceType === 'DocumentReference') for (const c of r.content) if (!c.attachment) say(w, 'attachment');
    if (r.resourceType === 'Patient' && !r.birthDate && !r._birthDate) say(w, 'birthDate (IPS)');
    if (r.resourceType === 'Patient' && r.gender && !['male', 'female', 'other', 'unknown'].includes(r.gender)) say(w, 'gender');
  }
  for (const [w, v] of refs) if (!urls.has(v)) say(w, 'reference does not resolve ' + v);
  if (bundle.type === 'document') {
    const c = bundle.entry?.[0]?.resource;
    if (c?.resourceType !== 'Composition') say('Bundle', 'a document starts with its Composition');
    else {
      const codes = (c.section || []).map(s => s.code?.coding?.[0]?.code);
      for (const need of ['10160-0', '48765-2', '11450-4']) if (!codes.includes(need)) say('Composition', 'IPS section ' + need);
      for (const s of c.section || []) {
        if (!s.text) say('Composition', 'section narrative ' + s.title);
        if (!(s.entry || []).length && !s.emptyReason) say('Composition', 'empty section needs emptyReason ' + s.title);
      }
    }
  }
  return out;
}
