// Dec 17, the recorder log from Slain's iPhone: about 150 "film starting" events in 190 s for about 20 films, the same film 15 times, in bursts
// whenever he changed room and also while standing in the hall. "film starting" is the page's `play` event: a film resumed after a pause. The hall's
// films were paused the moment they left the facing set and resumed when the head turned back; the white gallery's films were paused and resumed
// at every crossing of the far-train line. Now: hall films keep playing 5 s after they leave the facing set, the white films are paused after 4 s
// away, and the line has a gap (-22 to leave, -25 to enter).
// Phone profile, lab page, films allowed, one browser. After one warm-up round (hall, far train, white gallery, hall) the counters are cleared and
// the visitor walks hall > far train > white gallery > hall twice more with setPose, then turns round in the hall. Checks: no film is started more
// than once per visit to its room (two visits: at most 2 starts per film), no film file is requested again during the two rounds, turning round in the
// hall starts no film, and films still play where they should (the white gallery's wall films play in the white gallery). Headless Chromium, not Safari.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';   // TEST_LAB_REF=<commit> runs the check against the lab as it was then (the fix must fail there)

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let srv, env, page, log;
const reqs = [];
const T = (name, fn) => test(`phone-film-restarts: ${name}`, { timeout: 1_800_000 }, fn);
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const pose = async (x, z, yaw = 0) => { await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, 0]); await frames(3); };
const ready = () => page.waitForFunction(() => window.__gallery && window.__gallery.ready === true && !document.getElementById('enter').disabled, null, { timeout: 900_000, polling: 500 });
const starts = () => page.evaluate(() => ({ ...window.__starts }));
const diff = (a, b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v - (a[k] || 0)]).filter(([, v]) => v > 0));
const playingWhite = () => page.evaluate(() => window.__T('_n.videos').filter(v => v.dataset.zone !== 'octo' && !v.paused && v.videoWidth > 0).length);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0, overlay: labFromRef(root, process.env.TEST_LAB_REF) });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=hall', mobile: true, hook: true, films: true, lock: false, label: 'phone-film-restarts',
    onPage: p => {
      p.on('request', r => { const u = r.url(); if (/\.(mp4|webm)(\?|$)/.test(u) || /\/media\//.test(u) && /(mp4|webm)/.test(u)) reqs.push(u); });
      p.addInitScript(() => {
        document.hasFocus = () => false;
        window.__starts = {};
        window.__ev = []; document.addEventListener('pause', e => { if (e.target instanceof HTMLVideoElement) window.__ev.push(['pause', String(e.target.currentSrc).split('/').pop().slice(0, 8), Math.round(performance.now()), e.target.ended, +e.target.currentTime.toFixed(2), e.target.loop]); }, true);
        document.addEventListener('play', e => { if (e.target instanceof HTMLVideoElement) { window.__ev.push(['play', String(e.target.currentSrc).split('/').pop().slice(0, 8), Math.round(performance.now()), e.target.ended, +e.target.currentTime.toFixed(2), e.target.loop]); const k = String(e.target.currentSrc || e.target.src).split('/').pop().slice(0, 60); window.__starts[k] = (window.__starts[k] || 0) + 1; } }, true);
      });
    } });
  ({ page, log } = env);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

const round = async () => {
  await pose(0, 6, 0); await page.waitForTimeout(1500);        // hall
  await pose(0, -28, Math.PI); await page.waitForTimeout(1500); // far half of the train
  await pose(0, -50, 0); await page.waitForTimeout(2500);       // white gallery
  await pose(0, -28, 0); await page.waitForTimeout(1000);
  await pose(0, 6, 0); await page.waitForTimeout(1500);         // hall again
};

T('walking hall, train, white gallery and back twice starts no film more than once a visit and asks for no film file again', async () => {
  await ready();
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(4);
  await round();                                   // warm-up: every film is loaded once
  const s0 = await starts(), r0 = reqs.length;
  await round(); await round();
  const s1 = await starts(), d = diff(s0, s1);
  const rq = reqs.slice(r0).filter(u => !/\.js(\?|$)/.test(u));
  console.log(`NOTE [phone-film-restarts] starts in two rounds: ${JSON.stringify(d)}; film requests: ${rq.length}`);
  for (const [k, v] of Object.entries(d)) assert.ok(v <= 2, `film ${k} was started ${v} times in two rounds (two visits)`);
  assert.deepEqual(rq, [], 'a film file was requested again');
  assert.deepEqual(log.pageErrors, [], 'page errors');
});

T('glancing left and right in the hall: no film is started within 4.5 s of being paused (it is kept playing 5 s after leaving the view)', async () => {
  await pose(0, 6, 0); await page.waitForTimeout(6500);   // let the hall settle
  const n0 = (await page.evaluate(() => window.__ev)).length;
  for (let r = 0; r < 2; r++) for (const y of [0.5, 0, -0.5, 0]) { await pose(0, 6, y); await page.waitForTimeout(350); }
  const ev = await page.evaluate(() => window.__ev);
  // a play within 4.5 s of the same film's pause is a restart the grace should have prevented (the software renderer is slow, so the head turns take seconds of clock)
  const bad = []; const lastPause = {};
  for (const e of ev.slice(n0)) { if (e[0] === 'pause') lastPause[e[1]] = e[2]; else if (lastPause[e[1]] !== undefined && e[2] - lastPause[e[1]] < 4500 && !e[3]) bad.push(e); }
  console.log(`NOTE [phone-film-restarts] ${ev.length - n0} play/pause events while glancing; quick restarts: ${JSON.stringify(bad)}`);
  // a phone keeps at most three films playing outside the facing five, so a film pushed out by the cap may come back quickly; the old rule did this for every film at every turn
  assert.ok(bad.length <= 2, `${bad.length} films were paused and started again within 4.5 s`);
});

T('films still play where they should: the white gallery wall films play in the white gallery', async () => {
  await pose(0, -50, 0);
  const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < 60_000) { n = await playingWhite(); if (n >= 9) break; await page.waitForTimeout(1000); }
  assert.ok(n >= 9, `only ${n} white gallery films play`);
});
