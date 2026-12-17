// Dec 17, Slain on his iPhone: "The regular lab loaded and reset to low quality within a couple of seconds", and a revisited tab that started Low.
// A phone starts at Low by two roads: the crash mark (sessionStorage "slain-galleries-running", set while the page is in front, cleared when it is
// hidden or left, so a mark found at load means the last page did not end cleanly), and the page's frame-rate watch (after Enter, 90 frames
// of grace, then 50 frames at a time; most of them slower than 25 a second lowers the quality one step).
// What must hold (phone profile, lab page, one browser; the page's frame-rate watch is switched off here, document.hasFocus answers false,
// because a software renderer is always slow, so these say that no OTHER road leads to Low):
//   1. a clean first load starts at Medium with the mark clear at load; the mark is set while the page is in front and its time is renewed
//      every few seconds (so "older than ten minutes" means ten minutes of silence, not ten minutes since load: a crash an hour into a visit
//      must still start the next load at Low);
//   2. hidden clears the mark, back in front sets it again with a fresh time and gives the frame-rate watch its 90 frames of grace again;
//   3. one interrupted load (a mark left two minutes ago) never lowers the quality by itself; a second in a row inside five minutes holds the loading and shows a card,
//      TRY AGAIN (Medium) or LIGHTER MODE (Low, kept for the tab); the count is cleared once the page has run a while; a mark with no time on it counts as interrupted;
//   4. the saved place of a graphics-reset reload is gone from storage when the browser restores the page from its back-forward cache (pageshow, persisted).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let srv, env, page;
const T = (name, fn) => test(`phone-low-start: ${name}`, { timeout: 1_800_000 }, fn);
const ready = () => page.waitForFunction(() => window.__gallery && window.__gallery.ready === true && !document.getElementById('enter').disabled, null, { timeout: 900_000, polling: 500 });
const quality = () => page.evaluate(() => window.__T('Rc[vs].name'));
const mark = () => page.evaluate(() => [sessionStorage.getItem('slain-galleries-running'), +sessionStorage.getItem('slain-galleries-running-t') || 0]);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0, overlay: labFromRef(root, process.env.TEST_LAB_REF) });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html', mobile: true, hook: true, films: false, lock: false, label: 'phone-low-start',
    onPage: p => p.addInitScript(() => {
      document.hasFocus = () => false;
      let hid = false;
      Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true });
      Object.defineProperty(document, 'visibilityState', { get: () => (hid ? 'hidden' : 'visible'), configurable: true });
      window.__hide = h => { hid = h; document.dispatchEvent(new Event('visibilitychange')); };
      // seeded once per tab (the page's own pagehide clears the mark, so a restored tab's mark is put back just before the load)
      try { const s = sessionStorage.getItem('__seed'); if (s && !sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); const [age] = JSON.parse(s); sessionStorage.setItem('slain-galleries-running', '1'); if (age != null) sessionStorage.setItem('slain-galleries-running-t', String(Date.now() - age)); } } catch {}
    }) });
  page = env.page;
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

T('a clean first load starts at Medium with the mark clear; the mark is set and its time renewed while the page is in front', async () => {
  await ready();
  assert.equal(await page.evaluate(() => window.__T('__LV0')), false, 'the crash mark was set at load');
  assert.equal(await quality(), 'Medium');
  const a = await mark();
  assert.equal(a[0], '1', 'the mark is not set while the page is in front');
  await page.waitForTimeout(13_000);
  const b = await mark();
  assert.ok(b[1] > a[1] + 4000, `the mark's time was not renewed in 13 s (${a[1]} then ${b[1]})`);
  assert.equal(await quality(), 'Medium');
});

T('hidden clears the mark; back in front sets it again with a fresh time and the frame-rate watch gets its grace again', async () => {
  await page.evaluate(() => { window.__T('__warm=0'); window.__hide(true); });
  assert.equal((await mark())[0], null, 'hidden did not clear the mark');
  await page.evaluate(() => window.__hide(false));
  const m = await mark();
  assert.equal(m[0], '1', 'back in front did not set the mark');
  assert.ok(Date.now() - m[1] < 5000, 'the mark has an old time');
  assert.ok(await page.evaluate(() => window.__T('__warm')) >= 90, 'the frame-rate watch got no grace after coming back');
  assert.equal(await quality(), 'Medium');
});

T('the saved place is dropped when the browser restores the page from its back-forward cache', async () => {
  await page.evaluate(() => sessionStorage.setItem('cs_gl_place', JSON.stringify({ x: 0, z: -50, yaw: 0, pitch: 0, t: Date.now() })));
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cs_gl_place')), null, 'the saved place survived a restore from the cache');
});

T('a first interrupted load (a mark left two minutes ago) does not lower the quality by itself; the count of interrupted loads is cleared once the page has run for a while', async () => {
  await page.evaluate(() => { sessionStorage.removeItem('cs_crashes'); sessionStorage.setItem('__seed', JSON.stringify([120_000])); });
  await page.reload({ waitUntil: 'commit' });
  await ready();
  assert.equal(await page.evaluate(() => window.__T('__LV0')), true, 'a two minute old mark was not seen');
  assert.equal(await quality(), 'Medium', 'one interrupted load lowered the quality');
  assert.equal(await page.evaluate(() => document.getElementById('crashcard')), null, 'a card was shown after one interrupted load');
  assert.equal(await page.evaluate(() => window.__CR), 1, 'the first interrupted load was not counted as one');
  await page.waitForTimeout(8000);   // the page has been up for minutes: the heartbeat clears the count
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cs_crashes')), null, 'the count of interrupted loads was not cleared');
});

T('a second interrupted load in a row inside five minutes holds the loading and asks; LIGHTER MODE starts at Low and keeps it for the tab', async () => {
  await page.evaluate(() => { sessionStorage.setItem('cs_crashes', JSON.stringify({ n: 1, t: Date.now() })); sessionStorage.setItem('__seed', JSON.stringify([120_000])); sessionStorage.removeItem('__seeded'); });
  await page.reload({ waitUntil: 'commit' });
  await page.waitForSelector('#crashcard', { timeout: 120_000 });
  const label = await page.evaluate(() => [...document.querySelectorAll('#crashcard button')].map(b => b.textContent));
  assert.deepEqual(label, ['Try again', 'Lighter mode']);
  await page.waitForTimeout(15_000);
  assert.equal(await page.evaluate(() => !!(window.__gallery && window.__gallery.ready)), false, 'the loading went on behind the card');
  await page.click('#crashcard button:nth-of-type(2)');
  await ready();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cs_lighter')), '1');
  assert.equal(await quality(), 'Low');
  assert.equal(await page.evaluate(() => document.getElementById('crashcard')), null);
});

T('TRY AGAIN starts at Medium and clears the count and the lighter mode', async () => {
  await page.evaluate(() => { sessionStorage.removeItem('cs_lighter'); sessionStorage.setItem('cs_crashes', JSON.stringify({ n: 1, t: Date.now() })); sessionStorage.setItem('__seed', JSON.stringify([120_000])); sessionStorage.removeItem('__seeded'); });
  await page.reload({ waitUntil: 'commit' });
  await page.waitForSelector('#crashcard', { timeout: 120_000 });
  await page.click('#crashcard button:nth-of-type(1)');
  await ready();
  assert.equal(await quality(), 'Medium');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cs_lighter')), null);
});

T('a mark with no time on it (written by an older page) is an interrupted load, not a stale one: counted once, Medium', async () => {
  await page.evaluate(() => { sessionStorage.removeItem('cs_crashes'); sessionStorage.setItem('__seed', JSON.stringify([null])); sessionStorage.removeItem('__seeded'); });
  await page.reload({ waitUntil: 'commit' });
  await ready();
  assert.equal(await page.evaluate(() => window.__T('__LV0')), true);
  assert.equal(await quality(), 'Medium');
});
