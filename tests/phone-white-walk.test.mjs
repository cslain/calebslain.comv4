// Dec 17, Slain on his iPhone: "none of the white gallery images loaded at all". tests/phone-white-films.test.mjs covers the lab link ?at=white and the
// reload after a graphics loss. This file covers the other ways a phone gets to the white gallery, and the states his phone was in.
// Phone profile (iPhone 13 shape, touch), lab page, films allowed, one browser at a time (each case opens its own):
//   1. the real walk: Enter in the hall with no ?at, then up the hall and through the train, step by step as a visitor does, across the train's far
//      door at z -31.6 (so the rule that starts the films when the world changes runs). The nine wall films must be playing within a minute of
//      crossing. Counts at 30, 60 and 120 s are printed (NOTE lines) so old and new can be set side by side (TEST_LAB_REF=<commit> for the old lab);
//   2. quality Low from the first frame (?q=low, what a phone gets after a crash mark): the films play just the same, and the main-thread long
//      tasks in the 10 s after Enter are printed;
//   3. the quality is lowered after the films started (setQuality, what the frame-rate watch does): they keep playing;
//   4. what a phone needs to start a film with no tap: every white gallery film is muted and inline, and no play() was refused.
// Headless Chromium, not Safari. This browser lets any film play, so "playing" here says the page asked for it and nothing stopped it; a phone
// that refuses a film (Low Power Mode, no tap) cannot be seen here.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const N = 9;   // the nine wall films of the white gallery (the eight-sided room's nine play only in that room)
let srv, env, page, log;
const T = (name, fn) => test(`phone-white-walk: ${name}`, { timeout: 1_800_000 }, fn);
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const ready = () => page.waitForFunction(() => window.__gallery && window.__gallery.ready === true && !document.getElementById('enter').disabled, null, { timeout: 900_000, polling: 500 });
const clocks = () => page.evaluate(() => window.__T('_n.videos').filter(v => v.dataset.zone !== 'octo').map(v => [!v.paused && !v.ended && v.videoWidth > 0, v.currentTime]));
async function playingCount(ms) {
  const a = await clocks(); await page.waitForTimeout(ms); const b = await clocks();
  return b.filter((x, i) => x[0] && a[i] && a[i][0]).length;   // not paused at both looks, size known. The clock is not compared: a starved machine can show the same time twice
}
async function waitPlaying(label, within = 60_000) {
  const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < within) { n = await playingCount(1500); if (n >= N) return n; }
  assert.fail(`${label}: ${n} of ${N} white gallery wall films play after ${Math.round((Date.now() - t0) / 1000)} s`);
}
const quality = () => page.evaluate(() => window.__T('Rc[vs].name'));
const pose = async (x, z, yaw = 0) => { await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, 0]); await frames(2); };

async function open(url) {
  if (env) await env.browser.close();
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url, mobile: true, hook: true, films: true, lock: false, label: 'phone-white-walk',
    onPage: p => p.addInitScript(() => {
      document.hasFocus = () => false;   // the page's own frame-rate watch only runs with focus; a software renderer would always lower the quality
      window.__refused = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        const r = play.apply(this, arguments), v = this;
        if (r && r.catch) r.catch(e => { if (v instanceof HTMLVideoElement && v.src) window.__refused.push((e && e.name) + ' muted=' + v.muted + ' inline=' + v.playsInline); });
        return r;
      };
      window.__long = [];
      try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {}
    }) });
  ({ page, log } = env);
  await ready();
}
async function enter() {
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(4);
  return page.evaluate(() => performance.now());
}
const longAfter = (t0, ms) => page.evaluate(([t0, ms]) => window.__long.filter(l => l[0] >= t0 && l[0] < t0 + ms).reduce((a, l) => a + l[1], 0), [t0, ms]);

test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0, overlay: labFromRef(root, process.env.TEST_LAB_REF) }); });
test.after(async () => { await env?.browser.close(); await srv?.close(); });

T('the real walk: Enter in the hall, up the train, through the far door: the nine films play within a minute, counts at 30, 60 and 120 s', async () => {
  await open('lab/index.html');
  assert.equal(await quality(), 'Medium');
  const tE = await enter();
  const w0 = await page.evaluate(() => window.__gallery.where());
  assert.equal(w0.adv, false, 'Enter did not leave the visitor in the hall');
  const hallPlaying = (await clocks()).filter(c => c[0]).length;
  console.log(`NOTE [phone-white-walk] in the hall after Enter: ${hallPlaying} white gallery films playing (a phone starts none there on purpose)`);
  for (let z = 5; z >= -30.4; z -= 1.5) { await pose(0, z); await page.waitForTimeout(150); }
  assert.equal((await page.evaluate(() => window.__gallery.where())).adv, false, 'still on the green side before the far door');
  await pose(0, -31.2); await page.waitForTimeout(400);
  await pose(0, -32.4); await page.waitForTimeout(400);
  for (let z = -33; z >= -40; z -= 1.5) { await pose(0, z); await page.waitForTimeout(150); }
  const w = await page.evaluate(() => window.__gallery.where());
  assert.ok(w.adv && w.z < -31.6, `did not cross into the white gallery: ${JSON.stringify(w)}`);
  const tC = Date.now(), at = {};
  for (const s of [30, 60, 120]) {
    await page.waitForTimeout(Math.max(0, tC + s * 1000 - Date.now()));
    at[s] = Math.max(await playingCount(1000), await playingCount(1000), await playingCount(1000));   // best of three looks
    console.log(`NOTE [phone-white-walk] ${s} s after crossing the far door: ${at[s]} of ${N} white gallery wall films playing`);
  }
  assert.ok(at[60] >= N, `after 60 s ${at[60]} of ${N} films play`);
  assert.ok(at[120] >= N, `after 120 s ${at[120]} of ${N} films play`);
  assert.notEqual(await quality(), 'Low');
  assert.deepEqual(log.pageErrors, [], 'page errors');
});

T('every white gallery film is muted and inline, and none was refused', async () => {
  const bad = await page.evaluate(() => window.__T('_n.videos').filter(v => !(v.muted && v.playsInline && v.hasAttribute('muted') && v.hasAttribute('playsinline'))).length);
  assert.equal(bad, 0, `${bad} films are not muted and inline (a phone refuses to start those without a tap)`);
  const refused = await page.evaluate(() => window.__refused);
  assert.deepEqual(refused, [], 'play() was refused');
});

T('quality Low from the first frame (?q=low, ?at=white): the films play just the same', async () => {
  await open('lab/index.html?at=white&q=low');
  assert.equal(await quality(), 'Low');
  const t0 = await enter();
  const w = await page.evaluate(() => window.__gallery.where());
  assert.ok(w.adv && w.z < -31.6, `?at=white did not land in the white gallery: ${JSON.stringify(w)}`);
  const n = await waitPlaying('Low');
  console.log(`NOTE [phone-white-walk] at Low: ${n} of ${N} films playing; main-thread long tasks in the first 10 s after Enter: ${await longAfter(t0, 10_000)} ms`);
  assert.equal(await quality(), 'Low');
});

T('the quality is lowered after the films started: they keep playing', async () => {
  await open('lab/index.html?at=white');
  await enter();
  await waitPlaying('before the change');
  await page.evaluate(() => window.__gallery.setQuality(2));
  await frames(10);
  assert.equal(await quality(), 'Low');
  const n = await playingCount(3000);
  assert.ok(n >= N, `after the quality went to Low only ${n} of ${N} films play`);
});
