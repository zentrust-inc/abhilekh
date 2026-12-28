// The menu must be visible (28 Dec 2026). The volunteer's printed sheet (R3.2) is hidden on screen with the class "sheet";
// the patient's menu uses the same class, so an unscoped rule left the menu open but empty. Rules for the printed sheet
// belong to the team page (body.admin) only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
const page = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');

test('only the team page hides .sheet; the patient menu stays visible', () => {
  assert.match(page('patient.html'), /class="sheet"/);
  assert.match(page('admin.html'), /<body[^>]*class="[^"]*\badmin\b/);
  const hiding = [...css.matchAll(/([^{}]*\.sheet)\s*\{[^}]*display:none/g)].map(m => m[1].trim());
  assert.deepEqual(hiding, ['body.admin .sheet']);
});

// 28 Dec 2026: "Stop sharing now", "Delete this paper" and "Delete my account" were red words on a red button.
test('the red buttons have words that can be read', () => {
  const rule = css.match(/\.go\.danger\{([^}]*)\}/)[1];
  assert.match(rule, /background:#a01212/);
  assert.match(rule, /(^|;)color:#fff/);
});
