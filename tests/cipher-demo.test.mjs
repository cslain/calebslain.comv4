// Fast browser check for the cipher-door solve demo (lab/demos/cipher-solve/). It does not load the gallery, so it takes a few seconds.
// The page loads with no errors, and each of the three animations, played in real time and then scrubbed to its end, finishes with the door open.
// Also checks that the reduced-motion version is shorter and ends with the door faded out. Headless Chrome with software rendering only.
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

let srv;
test.before(async () => { srv = await startServer({ root }); });
test.after(async () => { await srv.close(); });

test('cipher demo: page loads with no errors, three animations of 3 to 5 s', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: URL_PATH });
  try {
    await wait(page);
    const info = await page.evaluate(() => ({ names: __cipherDemo.names, d: __cipherDemo.durations, reduced: __cipherDemo.reduced }));
    assert.equal(info.names.length, 3);
    assert.equal(info.reduced, false);
    for (const d of info.d) assert.ok(d >= 3 && d <= 5, `duration ${d} s is outside 3 to 5 s`);
    assert.deepEqual(log.pageErrors, []);
    assert.deepEqual(real(log), []);
    assert.deepEqual(log.badStatus, []);
  } finally { await browser.close(); }
});

test('cipher demo: each animation runs to its end state (door open) and replays from closed', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: URL_PATH });
  try {
    await wait(page);
    for (const n of [1, 2, 3]) {
      await page.evaluate(n => __cipherDemo.play(n), n);
      let s = await page.evaluate(() => __cipherDemo.state());
      assert.equal(s.anim, n);
      assert.equal(s.openK, 0, `animation ${n} starts with the door closed`);
      // the first is played in real time as a visitor would see it; the others are scrubbed to their end to keep the test short
      if (n === 1) await page.waitForFunction(() => __cipherDemo.state().done, null, { timeout: 60_000 });
      else await page.evaluate(n => __cipherDemo.seek(n, __cipherDemo.durations[n - 1]), n);
      s = await page.evaluate(() => __cipherDemo.state());
      assert.ok(s.done, `animation ${n} reports done`);
      assert.ok(s.openK > .99, `animation ${n} ended with the door open (openK ${s.openK})`);
      await page.evaluate(n => { __cipherDemo.seek(n, 0); }, n);
      assert.equal((await page.evaluate(() => __cipherDemo.state())).openK, 0, `animation ${n} can be scrubbed back to closed`);
      await page.evaluate(n => { __cipherDemo.seek(n, __cipherDemo.durations[n - 1] * .5); }, n);
      const mid = await page.evaluate(() => __cipherDemo.state().openK);
      assert.ok(mid < .5, `animation ${n} is not yet open halfway through (${mid})`);
    }
    assert.deepEqual(log.pageErrors, []);
    assert.deepEqual(real(log), []);
  } finally { await browser.close(); }
});

test('cipher demo: reduced motion gives a short fade that ends open', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: URL_PATH + '?reduced=1' });
  try {
    await wait(page);
    const info = await page.evaluate(() => ({ r: __cipherDemo.reduced, d: __cipherDemo.durations }));
    assert.equal(info.r, true);
    for (const d of info.d) assert.ok(d <= 2, `reduced version is ${d} s`);
    await page.evaluate(() => __cipherDemo.play(1));
    await page.waitForFunction(() => __cipherDemo.state().done, null, { timeout: 30_000 });
    assert.ok((await page.evaluate(() => __cipherDemo.state().openK)) > .99);
    assert.deepEqual(log.pageErrors, []);
  } finally { await browser.close(); }
});
