// "A paper is ready to check" notice and the reading limits from the settings (notice.mjs). SAMPLE content only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import jpeg from 'jpeg-js';
import { createApp } from '../server.mjs';
import { localOriginals } from '../originals.mjs';
import { memorySender } from '../sms.mjs';
import { memoryMail } from '../mail.mjs';
import { readingSettings, NOTICE_TEXT } from '../notice.mjs';

const sha = b => createHash('sha256').update(b).digest('hex');
const A = { kind: 'prescription', date_as_printed: '2083-08-09', facility: 'Namuna Clinic (SAMPLE)', clinician: 'Dr. Sample', results: [{ test: 'TSH', value: '6.8', unit: 'µIU/mL', range: '0.4-4.0', flag: 'H' }],
  medicines: [{ as_written: 'Tab Metformin 500 mg', dose: '1-0-1', duration: null }], notes: [] };
const V = { words: [], lines: ['Namuna Clinic (SAMPLE)', '2083-08-09', 'TSH 6.8 µIU/mL 0.4-4.0 H', 'Tab Metformin 500 mg 1-0-1'] };
const DAY = 24 * 3600 * 1000;

async function setup({ notice, kind = 'phone', limits = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'abk-notice-'));
  const keep = localOriginals(join(dir, 'o'));
  const sms = memorySender(), mail = memoryMail();
  let t = Date.parse('2026-12-15T06:00:00Z'), calls = 0;
  const app = createApp({ storePath: join(dir, 'store.json'), photos: true, originals: keep, sms, mail, now: () => t,
    readers: { claude: async () => { calls++; return { data: A, usd: 0.03 }; }, vision: async () => ({ data: V, usd: 0.0015 }) },
    readingLimits: { logger: { log() {}, error() {} }, ...limits }, ...(notice ? { readyNotice: notice } : {}) });
  const s = app.store();
  s.accounts.push(kind === 'phone' ? { id: 'acct', key: 'phone:9841000003', kind: 'phone', phone: '9841000003' } : { id: 'acct', key: 'email:sample@example.com', kind: 'email', email: 'sample@example.com' });
  s.records.acct = { people: [{ id: 'pa', name: '', docs: [], papers: [] }] };
  let n = 0;
  const add = async () => { const buf = Buffer.from(jpeg.encode({ data: Buffer.alloc(40 * 30 * 4, 100 + n), width: 40, height: 30 }, 90).data);
    const id = 'p' + String(++n).padStart(12, '0'); s.records.acct.people[0].papers.push({ id, sha256: sha(buf), mime: 'image/jpeg', bytes: buf.length, ref: await keep.put(sha(buf), 'image/jpeg', buf), added: '', status: 'waiting' }); return id; };
  const settle = async () => { for (let i = 0; i < 200 && !app.reading.idle(); i++) await new Promise(r => setTimeout(r, 5)); await new Promise(r => setTimeout(r, 20)); };
  return { app, s, sms, mail, add, settle, later: ms => { t += ms; }, calls: () => calls };
}

test('the limits come from the settings; nothing set or nonsense keeps US$20 a month and US$0.10 a page', () => {
  assert.deepEqual(readingSettings({}).limits, { monthCapUsd: 20, pageCapUsd: 0.10 });
  assert.deepEqual(readingSettings({ READING_MONTH_CAP_USD: '50' }).limits, { monthCapUsd: 50, pageCapUsd: 0.10 });
  assert.deepEqual(readingSettings({ READING_MONTH_CAP_USD: 'fifty', READING_PAGE_CAP_USD: '-1' }).limits, { monthCapUsd: 20, pageCapUsd: 0.10 });
  assert.deepEqual(readingSettings({}).notice, { sms: false, email: false });
  assert.deepEqual(readingSettings({ READY_NOTICE_SMS: 'on' }).notice, { sms: true, email: false });
  assert.deepEqual(readingSettings({ READY_NOTICE_SMS: '1', READY_NOTICE_EMAIL: 'yes' }).notice, { sms: false, email: false }); // only "on" switches it on
});

test('a monthly limit from the settings is the one the reader keeps to', async () => {
  const x = await setup({ limits: readingSettings({ READING_MONTH_CAP_USD: '0.05' }).limits });
  await x.add(); x.app.reading.resume(); await x.settle();
  assert.equal(x.s.records.acct.people[0].papers[0].status, 'paused');
  assert.equal(x.calls(), 0);
});

test('no notice unless it is switched on', async () => {
  const x = await setup();
  await x.add(); await x.add(); x.app.reading.resume(); await x.settle();
  assert.equal(x.s.records.acct.people[0].papers.filter(p => p.status === 'ready').length, 2);
  assert.equal(x.sms.sent.length, 0);
  assert.equal(x.mail.sent.length, 0);
});

test('switched on: one SMS for a batch, none more that day, one the next day; it says nothing about the paper', async () => {
  const x = await setup({ notice: { sms: true, email: false } });
  await x.add(); await x.add(); x.app.reading.resume(); await x.settle();
  assert.equal(x.sms.sent.length, 1);                                    // two papers read together: one notice
  assert.deepEqual(x.sms.sent[0], { to: '9841000003', text: NOTICE_TEXT });
  assert.doesNotMatch(x.sms.sent[0].text, /Metformin|TSH|6\.8|Namuna|Sample|2083/i);
  x.app.reading.enqueue(await x.add()); await x.settle();
  assert.equal(x.sms.sent.length, 1);                                    // same day: none more
  x.later(DAY);
  x.app.reading.enqueue(await x.add()); await x.settle();
  assert.equal(x.sms.sent.length, 2);                                    // next day: one
  assert.deepEqual(Object.keys(x.s.notices), ['acct']);                  // only the last day sent, per account
  assert.match(x.s.notices.acct, /^\d{4}-\d{2}-\d{2}$/);
});

test('an email account gets the notice by email when that is switched on, never by SMS', async () => {
  const x = await setup({ kind: 'email', notice: { sms: true, email: true } });
  await x.add(); x.app.reading.resume(); await x.settle();
  assert.equal(x.sms.sent.length, 0);
  assert.equal(x.mail.sent.length, 1);
  assert.equal(x.mail.sent[0].to, 'sample@example.com');
  assert.doesNotMatch(x.mail.sent[0].subject + x.mail.sent[0].text, /Metformin|TSH|6\.8|Namuna/i);
  const off = await setup({ kind: 'email', notice: { sms: true, email: false } });
  await off.add(); off.app.reading.resume(); await off.settle();
  assert.equal(off.mail.sent.length + off.sms.sent.length, 0);
});
