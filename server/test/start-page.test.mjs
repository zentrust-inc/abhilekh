import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.mjs';

// Start page (16 Dec 2026): Aangan's look, two ways in. The sign-in steps behind it are unchanged.
async function start() {
  const app = createApp({ storePath: join(mkdtempSync(join(tmpdir(), 'abh-start-')), 'store.json'), secureCookies: false });
  const srv = http.createServer(app.handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  return { base, close: () => { srv.closeAllConnections(); srv.close(); } };
}

test('the logo is served as a PNG and the page uses it as the browser icon', async () => {
  const s = await start();
  const r = await fetch(s.base + '/icon.png');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
  const b = Buffer.from(await r.arrayBuffer());
  assert.equal(b.subarray(1, 4).toString(), 'PNG');
  const html = await (await fetch(s.base + '/')).text();
  assert.match(html, /<link rel="icon" href="\/icon.png" type="image\/png">/);
  s.close();
});

test('the start page offers sign-in and the SAMPLE demo, and every sign-in step is still on the page', async () => {
  const s = await start();
  const html = await (await fetch(s.base + '/')).text();
  for (const id of ['start', 'startSignIn', 'startTry', 'authBack', 'auth', 'stepWelcome', 'stepPhone', 'stepCode', 'stepPin', 'tryFirst', 'app'])
    assert.ok(html.includes('id="' + id + '"'), id);
  assert.match(html, /<h1 class="brandname">Abhilekh <span lang="ne">अभिलेख<\/span><\/h1>/);
  assert.ok(html.includes('href="/api/auth/google/start"'), 'Continue with Google link is kept');
  const startHtml = html.slice(html.indexOf('<div id="start"'), html.indexOf('<div id="auth"'));
  assert.ok(startHtml.includes('data-lang="ne"') && startHtml.includes('data-lang="en"'), 'the start page has the नेपाली / English toggle');
  assert.ok(!html.includes('id="langPick"'), 'the toggle replaces the separate language screen');
  assert.ok(html.includes('href="/api/auth/google/start?intent=reset"'), 'Google PIN reset link is kept');
  s.close();
});

test('a signed-out visitor lands on the start page, and its buttons open the existing sign-in and SAMPLE preview', () => {
  const js = readFileSync(new URL('../public/patient.js', import.meta.url), 'utf8');
  assert.match(js, /catch\(e\)\{return e\.status===401\?showStart\(\):showDown\(\)\}/);
  assert.match(js, /\$\('startSignIn'\)\.onclick=\(\)=>\{OTHER=false;showAuth\(\)\}/);
  assert.match(js, /\$\('startTry'\)\.onclick=async\(\)=>\{[^}]*startGuest\(true\)/);
});
