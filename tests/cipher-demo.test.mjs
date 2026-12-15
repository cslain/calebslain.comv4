// Fast browser check for the cipher-door keypad solve demo (lab/demos/cipher-solve/). It does not load the gallery, so it takes a few seconds.
// The page loads with no errors and shows the keypad overlay; today's solve (0) and the three new ones (1, 2, 3) each reach their end state:
// the overlay gone, so the door can take over. One is played in real time, the others scrubbed. Reduced motion gives a short fade.
// Headless Chrome with software rendering only: this says nothing about Safari or real frame rate.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!fs.existsSync(path.join(root, 'node_modules/three/package.json'))) execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit' });
const URL_PATH = 'lab/demos/cipher-solve/index.html';
const wait = (page) => page.waitForFunction(() => window.__cipherDemo && window.__cipherDemo.ready, null, { timeout: 90_000 });
// GPU-stall warnings from software rendering are noise; anything else the page says at error level counts.
const real = log => log.console.filter(m => m.startsWith('error') && !/GPU stall|Failed to load resource/.test(m));
// share of the pad canvas that is not near-black: tells a drawn pad from an empty one
const lit = page => page.evaluate(() => { const c = document.querySelector('canvas[style*="object-fit"]'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 40) n++; return n / (d.length / 4); });

let srv;
test.before(async () => { srv = await startServer({ root }); });
test.after(async () => { await srv.close(); });

test('cipher demo: page loads with no errors, the pad is drawn, today plus three solves of 4 to 6 s', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: URL_PATH });
  try {
    await wait(page);
    const info = await page.evaluate(() => ({ names: __cipherDemo.names, d: __cipherDemo.durations, reduced: __cipherDemo.reduced, s: __cipherDemo.state() }));
    assert.equal(info.names.length, 4);
    assert.equal(info.reduced, false);
    assert.ok(Math.abs(info.d[0] - 3.6) < 1e-6, `today's solve should last 3.6 s like doors.js, not ${info.d[0]}`);
    for (const d of info.d.slice(1)) assert.ok(d >= 4 && d <= 6, `duration ${d} s is outside 4 to 6 s`);
    assert.equal(info.s.idle, true); assert.equal(info.s.overlay, 1);
    await page.waitForTimeout(300);
    assert.ok(await lit(page) > .02, 'the keypad overlay is drawn before the solve');
    assert.deepEqual(log.pageErrors, []);
    assert.deepEqual(real(log), []);
    assert.deepEqual(log.badStatus, []);
  } finally { await browser.close(); }
});

test('cipher demo: each solve runs to its end state (overlay gone) and scrubs back', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: URL_PATH });
  try {
    await wait(page);
    for (const n of [0, 1, 2, 3]) {
      await page.evaluate(n => __cipherDemo.play(n), n);
      let s = await page.evaluate(() => __cipherDemo.state());
      assert.equal(s.anim, n);
      assert.equal(s.overlay, 1, `solve ${n} starts with the pad showing`);
      // the first new one is played in real time as a visitor would see it; the others are scrubbed to their end to keep the test short
      if (n === 1) await page.waitForFunction(() => __cipherDemo.state().done, null, { timeout: 60_000 });
      else await page.evaluate(n => __cipherDemo.seek(n, __cipherDemo.durations[n]), n);
      s = await page.evaluate(() => __cipherDemo.state());
      assert.ok(s.done, `solve ${n} reports done`);
      assert.ok(s.overlay < .01, `solve ${n} ended with the overlay gone (opacity ${s.overlay})`);
      await page.evaluate(n => __cipherDemo.seek(n, __cipherDemo.durations[n] * .5), n);
      s = await page.evaluate(() => __cipherDemo.state());
      assert.ok(s.overlay > .99, `solve ${n} still shows the pad halfway through (${s.overlay})`);
      assert.ok(await lit(page) > .01, `solve ${n} draws something halfway through`);
    }
    assert.deepEqual(log.pageErrors, []);
    assert.deepEqual(real(log), []);
  } finally { await browser.close(); }
});

test('cipher demo: reduced motion gives a short fade that ends with the overlay gone', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: URL_PATH + '?reduced=1' });
  try {
    await wait(page);
    const info = await page.evaluate(() => ({ r: __cipherDemo.reduced, d: __cipherDemo.durations }));
    assert.equal(info.r, true);
    for (const d of info.d) assert.ok(d <= 1, `reduced version is ${d} s`);
    await page.evaluate(() => __cipherDemo.play(2));
    await page.waitForFunction(() => __cipherDemo.state().done, null, { timeout: 30_000 });
    assert.ok((await page.evaluate(() => __cipherDemo.state().overlay)) < .01);
    assert.deepEqual(log.pageErrors, []);
  } finally { await browser.close(); }
});
