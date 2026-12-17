// Dec 17, Slain on his iPhone, plain lab link lab/?at=white: "none of the pictures in the white gallery loaded at all", and on LAB.1 the same.
// The white gallery's wall pictures are films with no still picture behind them. A phone cannot show a film that is not playing (Safari gives a
// paused film no frame), so a screen whose film never plays stays black. On a phone Enter does not start the white gallery's films while the
// visitor stands in the hall, and ?at=white moves him into the white gallery in the same tap; the films are started by a rule that only acts when
// its answer changes, and it had not changed, so none started (found Dec 17: 0 of 18 playing at 30, 60 and 120 s, in the lab before the Dec 16 and
// 17 changes (bc13fa0) just the same as after them).
// This file, phone profile (iPhone 13 shape, touch), lab page, films allowed, one browser, ?at=white and nothing else:
//   1. a clean load: after Enter, the nine wall films are playing (not paused, their clock moves) within 60 s, and the page is not at Low;
//   2. the browser takes the graphics away and gives them back (as tests/gl-loss.test.mjs does): the page loads itself again once, puts the visitor
//      back in the white gallery, the nine wall films play again within 60 s, the phone's crash mark was clear at load, and the quality is not Low.
// The page's own frame-rate watch only runs with the page in focus; it is switched off here (document.hasFocus answers false), because a software
// renderer draws every frame slowly and would always lower the quality. So "not Low" here says that no other path (the crash mark, the reload)
// put the page at Low. Headless Chromium, not Safari: a paused film still shows its first frame here, so the check is that the films play,
// which is what a phone needs.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';   // TEST_LAB_REF=<commit> runs the check against the lab as it was then

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const N = 9;             // the nine films along the white gallery's walls; the nine in the eight-sided room play only when the visitor is in that room (measured Dec 17)
const WITHIN_MS = 60_000;
let srv, env, page, log;
const T = (name, fn) => test(`phone-white-films: ${name}`, { timeout: 1_800_000 }, fn);
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const origin = () => page.evaluate(() => performance.timeOrigin);
const ready = () => page.waitForFunction(() => window.__gallery && window.__gallery.ready === true && !document.getElementById('enter').disabled, null, { timeout: 900_000, polling: 500 });
// films that are playing: not paused, its size known, and not paused at two looks (a looping film is at readyState 1 for a moment each time it wraps, more so on a busy machine, so the state is not asked for) since the last look
const clocks = () => page.evaluate(() => window.__T('_n.videos').filter(v => v.dataset.zone !== 'octo').map(v => [!v.paused && !v.ended && v.videoWidth > 0, v.currentTime]));
async function playingCount(ms) {
  const a = await clocks(); await page.waitForTimeout(ms); const b = await clocks();
  return b.filter((x, i) => x[0] && a[i] && a[i][0]).length;   // not paused at both looks, size known. The clock is not compared: a starved machine can show the same time twice
}
async function waitPlaying(label) {
  const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < WITHIN_MS) { n = await playingCount(1500); if (n >= N) return n; }
  assert.fail(`${label}: ${n} of 9 white-gallery wall films play after ${Math.round((Date.now() - t0) / 1000)} s, wanted ${N}`);
}
const quality = () => page.evaluate(() => window.__T('Rc[vs].name'));

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0, overlay: labFromRef(root, process.env.TEST_LAB_REF) });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=white', mobile: true, hook: true, films: true, lock: false, label: 'phone-white-films',
    onPage: p => p.addInitScript(() => {
      document.hasFocus = () => false;   // the frame-rate watch of the page only runs with focus
      let hid = false;
      Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true });
      Object.defineProperty(document, 'visibilityState', { get: () => (hid ? 'hidden' : 'visible'), configurable: true });
      window.__hide = h => { hid = h; document.dispatchEvent(new Event('visibilitychange')); };
      window.__lose = () => { window.__ext = document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__ext.loseContext(); };
      window.__restore = () => window.__ext.restoreContext();
    }) });
  ({ page, log } = env);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

T('clean load, Enter: the white gallery films play within a minute and the page is not at Low', async () => {
  await ready();
  assert.equal(await page.evaluate(() => window.__T('__LV0')), false, 'the crash mark was set at load');
  assert.equal(await quality(), 'Medium', 'a clean first load did not start at Medium');
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(4);
  const w = await page.evaluate(() => window.__gallery.where());
  assert.ok(w.adv && w.z < -31.6, `?at=white did not land in the white gallery: ${JSON.stringify(w)}`);
  const n = await waitPlaying('clean load');
  console.log(`NOTE [phone-white-films] clean load: ${n} of 9 wall films playing`);
  assert.notEqual(await quality(), 'Low', 'the page is at Low after a clean load');
  assert.deepEqual(log.pageErrors, [], 'page errors');
});

T('graphics lost and given back: one reload, back in the white gallery, the films play again, no crash mark, not at Low', async () => {
  await page.evaluate(() => sessionStorage.removeItem('cs_gl_reload'));
  const t0 = await origin();
  await page.evaluate(() => { window.__hide(true); window.__lose(); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__restore());
  await page.waitForTimeout(3000);
  assert.equal(await origin(), t0, 'the page loaded itself again while it was hidden');
  await page.evaluate(() => window.__hide(false));
  await page.waitForFunction(t0 => performance.timeOrigin !== t0, t0, { timeout: 180_000, polling: 200 });
  await ready();
  assert.equal(await page.evaluate(() => window.__T('__LV0')), false, 'the reload left the crash mark set, so the page started at Low');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(4);
  const w = await page.evaluate(() => window.__gallery.where());
  assert.ok(w.adv && w.z < -31.6, `after the reload the visitor is not in the white gallery: ${JSON.stringify(w)}`);
  const n = await waitPlaying('after the reload');
  console.log(`NOTE [phone-white-films] after a graphics loss and reload: ${n} of 9 wall films playing`);
  assert.notEqual(await quality(), 'Low', 'the page is at Low after the reload');
});

// The saved place belongs to the one automatic reload only (Slain Dec 17: closed the tab, came back later, "it put me back at the door when it
// should have started it over"). Each of these loads the page again and must stop at the intro card, at the spawn, with the place used up.
async function startsOver(why, how) {
  const t0 = await page.evaluate(() => performance.timeOrigin);
  await how();
  // the old page can still answer for a moment after the new one commits, so wait for a new document before looking
  await page.waitForFunction(t0 => performance.timeOrigin !== t0, t0, { timeout: 180_000, polling: 200 });
  await ready();
  await page.waitForFunction(() => typeof window.__T === 'function', null, { timeout: 120_000, polling: 200 });
  assert.equal(await page.evaluate(() => document.getElementById('intro').classList.contains('gone')), false, `${why}: the intro card was skipped`);
  assert.equal(await page.evaluate(() => window.__T('__glPlace')), null, `${why}: a saved place was taken up`);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cs_gl_place')), null, `${why}: the saved place was left in storage`);
  const w = await page.evaluate(() => window.__gallery.where());
  assert.equal(w.adv, false, `${why}: not at the spawn: ${JSON.stringify(w)}`);
}
const place = age => page.evaluate(age => sessionStorage.setItem('cs_gl_place', JSON.stringify({ x: 0, z: -50, yaw: 0, pitch: 0, t: Date.now() - age })), age);

T('a saved place 30 s old, then a reload: starts over at the intro card', async () => {
  await place(30_000);
  await startsOver('place 30 s old', () => page.reload({ waitUntil: 'commit' }));
});
T('a fresh saved place, then an ordinary visit (not a reload): starts over at the intro card', async () => {
  await place(0);
  await startsOver('ordinary visit', () => page.goto(page.url() + '&visit=2', { waitUntil: 'commit' }));
});
T('a plain reload with nothing saved: starts over at the intro card', async () => {
  await startsOver('plain reload', () => page.reload({ waitUntil: 'commit' }));
});
T('a crash mark ten minutes old is not a crash: the page starts at Medium', async () => {
  // the old page's pagehide clears the mark, so it is put back just before the load starts, as a restored tab would have it
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); sessionStorage.setItem('slain-galleries-running', '1'); sessionStorage.setItem('slain-galleries-running-t', String(Date.now() - 11 * 60_000)); } } catch {} });
  const t0 = await page.evaluate(() => performance.timeOrigin);
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(t0 => performance.timeOrigin !== t0, t0, { timeout: 180_000, polling: 200 });
  await ready();
  await page.waitForFunction(() => typeof window.__T === 'function', null, { timeout: 120_000, polling: 200 });
  assert.equal(await page.evaluate(() => window.__T('__LV0')), false, 'a ten minute old crash mark was taken for a crash');
  assert.equal(await quality(), 'Medium');
});
