// The QR check-in button, clicked in a page model (jsdom) against the real server, with SAMPLE data only.
// jsdom is not a dependency of the server, so this test is skipped unless it is installed: npm i --no-save jsdom@26
// The click-through runs in its own process, so a closed page's timers cannot reach the other tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
let jsdom = true; try { await import('jsdom'); } catch (e) { jsdom = false; }
test('check-in: the Share button works with a paper to share and stays off with nothing to share', { skip: !jsdom && 'jsdom is not installed' }, () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./click/checkin-button.mjs', import.meta.url))], { encoding: 'utf8', timeout: 120000 });
  const lines = r.stdout.split('\n').filter(l => /^(PASS|FAIL|ERROR) /.test(l));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(lines.length >= 13 && lines.every(l => l.startsWith('PASS')), r.stdout);
  assert.match(r.stdout, /page errors: none/);
});
