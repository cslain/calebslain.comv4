// Checks for fixes that were published without a test (docs/todo.md rows 8, 9, 11, 17), phone profile (iPhone 13, 390x844, touch),
// lab page at the plain address, nothing in storage. Headless Chromium with software drawing, not Safari on a phone.
//   row 8   a browser that never solved the lock sees the train's lock door closed and locked: the door reports closed, the
//           cell in its doorway cannot be stood on, and the room beyond cannot be walked to; opened, both can (the control)
//   row 9   ENTER is not offered before the page can answer it: some frames have been drawn first, no long block follows in the
//           seconds after it appears (against the page's own steady frame time), and a tap on it enters in under a second
//   row 11  the plain address shows neither the ?dbg=1 readout nor the Close test box
//   row 17  the pieces card line "N left to enter the locked door." takes one line at 390 px wide
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { lockDoorChecks, debugBoxesShown } from './lib/published.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let srv, env, page, log;
const T = (name, fn) => test(`published-phone: ${name}`, { timeout: 900_000 }, fn);
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html', mobile: true, hook: true, films: false, label: 'published-phone',
    onPage: p => p.addInitScript(() => {
      // what the page does around the moment ENTER is switched on: when, how long the main thread was blocked, when a tap took effect
      const E = window.__ent = { en: null, gone: null, down: null, ticks: [], frames: [] };
      const fr = t => { E.frames.push(t); if (E.frames.length > 5000) E.frames.splice(0, 2500); requestAnimationFrame(fr); }; requestAnimationFrame(fr);
      let last = performance.now();
      setInterval(() => { const t = performance.now(); E.ticks.push([t, t - last]); last = t; if (E.ticks.length > 20000) E.ticks.splice(0, 10000); }, 20);
      document.addEventListener('DOMContentLoaded', () => {
        const b = document.getElementById('enter'), intro = document.getElementById('intro');
        if (!b || !intro) return;   // this script also runs in frames inside the page
        const check = () => { if (E.en == null && !b.disabled) E.en = performance.now(); if (E.gone == null && intro.classList.contains('gone')) E.gone = performance.now(); };
        new MutationObserver(check).observe(b, { attributes: true });
        new MutationObserver(check).observe(intro, { attributes: true });
        b.addEventListener('pointerdown', () => { if (E.down == null) E.down = performance.now(); }, true);
        check();
      });
    }) });
  ({ page, log } = env);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

// A software-drawn frame here takes about 1.7 s on the main thread (a phone: 16 ms), so absolute limits on "blocked" and "answers a tap"
// cannot be met by any build in this browser. The checks are therefore relative to the page's own steady frame time, read from the
// seconds before the button came on, and the tap goes to a main thread with no frame in progress (frames held, as in phone-tap.test.mjs)
// so what is timed is the page's own handling of the tap (about a second of work in Enter would show up as a second).
T('row 9: ENTER is offered only when pictures have been drawn, nothing long blocks right after, and a tap enters in under a second', async () => {
  await page.waitForFunction(() => window.__ent && window.__ent.en != null, null, { timeout: 900_000, polling: 250 });
  await page.waitForTimeout(7000);   // what the page does in the seconds right after the button comes on
  const a = await page.evaluate(() => {
    const E = window.__ent, steady = E.ticks.filter(([t]) => t >= E.en - 12000 && t < E.en).map(x => x[1]).sort((x, y) => x - y);
    const after = E.ticks.filter(([t]) => t >= E.en && t <= E.en + 6000).map(x => x[1]);
    return { ready: !!(window.__gallery && window.__gallery.ready), disabled: document.getElementById('enter').disabled, framesBefore: E.frames.filter(t => t <= E.en).length,
      median: steady.length ? steady[steady.length >> 1] : 0, steadyN: steady.length, maxAfter: Math.max(0, ...after), nAfter: after.length };
  });
  console.log(`NOTE [published-phone] ENTER on after ${a.framesBefore} drawn frames; steady frame ${Math.round(a.median)} ms (${a.steadyN} ticks); longest blocked stretch in the 6 s after it came on: ${Math.round(a.maxAfter)} ms (${a.nAfter} ticks)`);
  assert.equal(a.disabled, false);
  assert.ok(a.ready, 'ENTER was enabled before the gallery was ready');
  assert.ok(a.framesBefore >= 5, `ENTER came on after only ${a.framesBefore} drawn frames`);
  assert.ok(a.steadyN >= 3, 'too few ticks before ENTER came on to know the steady frame time');
  assert.ok(a.maxAfter < Math.max(1000, 2.5 * a.median + 500), `the main thread was blocked for ${Math.round(a.maxAfter)} ms right after ENTER came on (steady frame ${Math.round(a.median)} ms)`);
  await page.evaluate(() => { window.__rafQ = []; window.__raf0 = window.requestAnimationFrame; window.requestAnimationFrame = cb => (window.__rafQ.push(cb), 0); });
  try {
    await page.waitForTimeout(Math.round(a.median) + 2500);   // the frame under way ends
    const box = await page.evaluate(() => { const r = document.getElementById('enter').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForFunction(() => window.__ent.gone != null, null, { timeout: 60_000, polling: 100 });
  } finally { await page.evaluate(() => { window.requestAnimationFrame = window.__raf0; for (const cb of window.__rafQ.splice(0)) window.__raf0(cb); }); }
  const r = await page.evaluate(() => ({ down: window.__ent.down, gone: window.__ent.gone }));
  console.log(`NOTE [published-phone] tap on ENTER entered after ${Math.round(r.gone - r.down)} ms`);
  assert.ok(r.down != null, 'the tap never reached the button');
  assert.ok(r.gone - r.down < 1000, `the tap took ${Math.round(r.gone - r.down)} ms to enter`);
  assert.deepEqual(log.pageErrors, [], 'page errors');
});

T('row 8: a fresh profile sees the lock door closed and locked, nothing behind it reachable', async () => {
  await frames(3);
  const r = await page.evaluate(lockDoorChecks);
  assert.equal(r.stored, null, 'storage was not empty');
  assert.equal(r.closed.reported, false, 'the door reports open');
  assert.equal(r.closed.doorCell, false, 'the doorway cell can be stood on');
  assert.equal(r.closed.reach, false, 'the room behind the door can be walked to');
  assert.equal(r.open.doorCell, true, 'control: with the door opened the doorway cell is not standable');
  assert.equal(r.open.reach, true, 'control: with the door opened the room is not reachable');
});

T('row 11: the plain address shows no ?dbg=1 readout and no Close test box', async () => {
  await page.waitForTimeout(6000);   // the readout, when on, is written once a second
  assert.deepEqual(await page.evaluate(debugBoxesShown), []);
});

T('row 17: "N left to enter the locked door." is one line at 390 px', async () => {
  assert.equal(await page.evaluate(() => innerWidth), 390);
  const r = await page.evaluate(async () => {
    const g = window.__gallery, id = g.clues().ids[0];
    g.clue(id);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const p = document.getElementById('cluetext'), cs = getComputedStyle(p);
    const text = p.textContent, h = p.getBoundingClientRect().height;
    const probe = p.cloneNode(false); probe.textContent = 'x'; p.parentNode.insertBefore(probe, p);
    const one = probe.getBoundingClientRect().height; probe.remove();
    return { text, h, one, shown: document.getElementById('clue').classList.contains('show'), lineHeight: cs.lineHeight, width: p.getBoundingClientRect().width };
  });
  console.log(`NOTE [published-phone] card text "${r.text}": height ${r.h}, one line ${r.one}, width ${r.width}`);
  assert.match(r.text, /^\d+ left to enter the locked door\.$/);
  assert.ok(r.shown);
  assert.ok(r.one > 0 && Math.abs(r.h - r.one) < 0.5, `the line is ${r.h} px high, one line is ${r.one}`);
});
