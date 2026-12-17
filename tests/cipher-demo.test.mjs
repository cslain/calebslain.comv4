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

// The opening demo (lab/demos/cipher-solve/opening.html): the real lock pad from lab/worx/doors.js with today's first beat and eight
// calmer ones (A to F2). The page throws if doors.js has changed so that its hooks no longer fit, so a load with no errors also says the demo
// still runs the real solve. Each opening is checked at its end state: the dial gone, the seal with the open character drawn.
const OPEN_PATH = 'lab/demos/cipher-solve/opening.html';
const waitOpen = (page) => page.waitForFunction(() => window.__padOpening && window.__padOpening.ready, null, { timeout: 90_000 });
// share of bright pixels in a box of the pad canvas, in the pad's own 460 x 640 units
const litBox = (page, box) => page.evaluate(([bx, by, bw, bh]) => { const c = document.querySelector('canvas[style*="object-fit"]'), k = c.width / 460, d = c.getContext('2d').getImageData(bx * k, by * k, bw * k, bh * k).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 60) n++; return n / (d.length / 4); }, box);
const DIAL = [40, 250, 110, 45], SEAL = [207, 513, 46, 46];   // a piece of the rings left of centre that the finished title leaves empty; the seal
const frames = (page) => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));

test('opening demo: page loads with no errors, the real pad is drawn set and waiting, nine openings, it opens on F, A to C start the fall within 450 ms', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: OPEN_PATH });
  try {
    await waitOpen(page);
    const info = await page.evaluate(() => ({ names: __padOpening.names, pre: __padOpening.pre, reduced: __padOpening.reduced, s: __padOpening.state() }));
    assert.deepEqual(info.names, ['Current', 'Held breath', 'Soft ripple', 'Key press', 'Slow ripple', 'Slow ripple, fade in place', 'Glowing ripple', 'Smooth', 'Smooth, quicker']);
    assert.equal(info.s.variant, 7, 'the page opens on F (Smooth)');
    assert.equal(info.reduced, false);
    assert.equal(info.pre[0], 0);
    for (const p of info.pre.slice(1, 4)) assert.ok(p > 0 && p <= .45, `the letters wait ${p} s, over the 450 ms limit`);
    // D and D2 (the ripple at half speed, Slain Dec 17) are allowed longer: the letters start as the slower ring reaches the top of the column
    for (const p of info.pre.slice(4)) assert.ok(p > .45 && p <= .7, `the slow ripple's letters wait ${p} s`);
    assert.equal(info.s.solved, false);
    await frames(page);
    assert.ok(await litBox(page, DIAL) > .02, 'the dial is drawn before ENTER');
    assert.ok(await litBox(page, SEAL) < .9, 'no seal before ENTER');
    assert.deepEqual(log.pageErrors, []);
    assert.deepEqual(real(log), []);
    assert.deepEqual(log.badStatus, []);
    assert.deepEqual(log.failed, [], 'the page asks for nothing it cannot get (no outside network)');
  } finally { await browser.close(); }
});

test('opening demo: each opening runs to its end state (dial gone, seal drawn); a tap on ENTER starts one', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: OPEN_PATH });
  try {
    await waitOpen(page);
    for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
      // one is played in real time from a real tap on the pad's ENTER; the others are scrubbed to keep the test short
      if (n === 1) {
        await page.evaluate(n => __padOpening.set(n), n); await frames(page);
        const r = await page.evaluate(() => { const b = document.querySelector('canvas[style*="object-fit"]').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 545 / 640 }; });
        await page.mouse.click(r.x, r.y);
        await page.waitForFunction(() => __padOpening.state().solved, null, { timeout: 30_000 });
        await page.waitForFunction(() => __padOpening.state().done, null, { timeout: 60_000 });
      } else {
        // halfway through the first beat the pad is still there
        const pre = await page.evaluate(n => __padOpening.pre[n], n);
        if (pre) { await page.evaluate(([n, t]) => __padOpening.seek(n, t), [n, pre * .4]); await frames(page); assert.ok(await litBox(page, DIAL) > .005, `opening ${n} still shows the dial early in its first beat`); }
        await page.evaluate(n => __padOpening.seek(n, __padOpening.durations[n]), n);
      }
      await frames(page);
      const s = await page.evaluate(() => __padOpening.state());
      assert.equal(s.variant, n); assert.ok(s.done, `opening ${n} reports done`);
      assert.ok(await litBox(page, DIAL) < .001, `opening ${n} ended with the dial gone`);
      assert.ok(await litBox(page, SEAL) > .03, `opening ${n} ended on the seal`);
      assert.ok(await litBox(page, [150, 575, 160, 40]) < .001, `opening ${n} ended with nothing of ENTER left under the seal`);
    }
    // E (Glowing ripple): ENTER holds its glow, then rides down after the letters on the fall's own clock and leaves through the bottom
    // of the pad still lit. BTN = where the pill sits, LOW = the strip between it and the card's inner frame.
    const pre = await page.evaluate(() => __padOpening.pre[6]), BTN = [150, 524, 160, 42], LOW = [150, 578, 160, 40];
    const at = async u => { await page.evaluate(t => __padOpening.seek(6, t), pre + u); await frames(page); return [await litBox(page, BTN), await litBox(page, LOW)]; };
    const [b0, l0] = await at(0), [b1, l1] = await at(.44), [b2, l2] = await at(.6);
    assert.ok(b0 > .9 && l0 < .1, `E: ENTER is still glowing in place when the letters let go (${b0}, ${l0})`);
    assert.ok(l1 > .6 && b1 < .5, `E: 0.44 s into the fall the lit ENTER is below where it sat, on its way out (${b1}, ${l1})`);
    assert.ok(b2 < .001 && l2 < .001, `E: ENTER has left the pad 0.6 s into the fall (${b2}, ${l2})`);
    // E draws the ring and the button from the solve clock on every frame: no two frames in a row share a ring radius
    const steps = await page.evaluate(() => new Promise(res => { const H = __padOpening.hook; __padOpening.set(6); H.probe = []; window.__padSolve(); setTimeout(() => { const pr = H.probe; H.probe = null; res({ n: pr.length, radii: new Set(pr.map(v => v.rad.toFixed(3))).size }); }, 700); }));
    assert.ok(steps.n >= 3 && steps.radii === steps.n, `E: ${steps.n} frames drew ${steps.radii} different ring radii`);
    assert.deepEqual(log.pageErrors, []);
    assert.deepEqual(real(log), []);
  } finally { await browser.close(); }
});

test('opening demo: reduced motion gives a short fade to the finished title', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: OPEN_PATH + '?reduced=1' });
  try {
    await waitOpen(page);
    const info = await page.evaluate(() => ({ r: __padOpening.reduced, d: __padOpening.durations }));
    assert.equal(info.r, true);
    for (const d of info.d) assert.ok(d <= 1, `reduced version is ${d} s`);
    await page.evaluate(() => __padOpening.play(2, 0));
    await page.waitForFunction(() => __padOpening.state().done, null, { timeout: 30_000 });
    await page.waitForFunction(() => +getComputedStyle(document.querySelector('canvas[style*="object-fit"]')).opacity > .99, null, { timeout: 30_000 });
    assert.ok(await litBox(page, DIAL) < .001); assert.ok(await litBox(page, SEAL) > .03);
    assert.deepEqual(log.pageErrors, []);
  } finally { await browser.close(); }
});

// F (Smooth) and F2: E's design drawn only from pictures made before ENTER. WATCH counts, between the ENTER press and the end of the fall,
// every draw on any 2D canvas made with a blurred shadow or a filter, every gradient or pattern made, and every read-back of pixels.
// E is played first to show the counter sees what it should. Headless Chrome: none of this says how it plays in Safari or on a phone.
const WATCH = () => {
  const P = CanvasRenderingContext2D.prototype, W = window.__watch = { on: false, blur: 0, grad: 0, filt: 0, read: 0, draws: 0 };
  const hot = c => c.shadowBlur > 0 && !/^rgba\(0, 0, 0, 0\)$|^transparent$/.test(c.shadowColor);
  for (const m of ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage']) { const o = P[m]; P[m] = function () { if (W.on) { W.draws++; if (hot(this)) W.blur++; if (this.filter && this.filter !== 'none') W.filt++; } return o.apply(this, arguments); }; }
  for (const m of ['createRadialGradient', 'createLinearGradient', 'createConicGradient', 'createPattern']) { const o = P[m]; P[m] = function () { if (W.on) W.grad++; return o.apply(this, arguments); }; }
  const gi = P.getImageData; P.getImageData = function () { if (W.on) W.read++; return gi.apply(this, arguments); };
};
// plays opening n in real time from the ENTER press to the end of the fall, counting; returns the counts, the ring radius of every frame, and the page's own frame readout
const watched = (page, n) => page.evaluate(n => new Promise(res => { const W = __watch, O = __padOpening, H = O.hook; O.set(n);
  const after = (k, f) => k ? requestAnimationFrame(() => after(k - 1, f)) : f();   // the pad stands for a few frames first, as it does for a visitor
  after(4, () => { Object.assign(W, { blur: 0, grad: 0, filt: 0, read: 0, draws: 0 }); H.probe = []; W.on = true; window.__padSolve();
    const iv = setInterval(() => { if (!O.state().done) return; clearInterval(iv); W.on = false; const pr = H.probe; H.probe = null;
      res({ blur: W.blur, grad: W.grad, filt: W.filt, read: W.read, draws: W.draws, n: pr.length, radii: new Set(pr.map(v => v.rad.toFixed(3))).size, stats: O.stats() }); }, 40); }); }), n);

test('opening demo: F (Smooth) draws only from pictures after ENTER, ends as E does, reports its frames; the phone page fits', async () => {
  const { browser, page, log } = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: OPEN_PATH, onPage: p => p.addInitScript(WATCH) });
  try {
    await waitOpen(page);
    const info = await page.evaluate(() => ({ tags: __padOpening.tags, speeds: __padOpening.speeds, pre: __padOpening.pre }));
    assert.deepEqual(info.tags.slice(6), ['E', 'F', 'F2']);
    assert.deepEqual(info.speeds.slice(6), [1, 1, 1.25]);
    assert.equal(info.pre[7], info.pre[6], 'F lets the letters go when E does');
    await frames(page);   // the pad has stood for a few frames: F's pictures are made before ENTER
    const e = await watched(page, 6), f = await watched(page, 7), f2 = await watched(page, 8);
    assert.ok(e.blur > 0 && e.grad > 0, `the counter sees E's blurred draws and gradients (${e.blur}, ${e.grad})`);
    for (const [name, r] of [['F', f], ['F2', f2]]) {
      assert.ok(r.draws > 0 && r.n >= 3, `${name} drew ${r.n} frames`);
      assert.equal(r.blur, 0, `${name}: no draw with a blurred shadow from ENTER to the end of the fall`);
      assert.equal(r.grad, 0, `${name}: no gradient or pattern made from ENTER to the end of the fall`);
      assert.equal(r.filt, 0, `${name}: no filter`);
      assert.equal(r.read, 0, `${name}: no pixels read back`);
      assert.equal(r.radii, r.n, `${name}: ${r.n} frames drew ${r.radii} different ring radii`);
      // the page's own frame readout
      const s = r.stats; assert.ok(s && s.tag === name, `${name}: the readout is for this play`);
      assert.ok(s.frames >= 3 && s.avg > 0 && s.worst >= s.avg && s.seconds > 1, `${name}: the readout has numbers (${JSON.stringify(s)})`);
    }
    assert.ok(f2.stats.seconds < f.stats.seconds - .2, `F2 is quicker than F (${f2.stats.seconds} s against ${f.stats.seconds} s)`);
    // the readout is off until the fps switch is tapped
    assert.equal(await page.evaluate(() => document.getElementById('fpsout').textContent), '');
    await page.click('#fpsb');
    assert.match(await page.evaluate(() => document.getElementById('fpsout').textContent), /^F2: \d+ frames . avg [\d.]+ . worst \d+ ms . \d+ late$/);
    // F ends as E does: the dial gone, the seal drawn, nothing of ENTER left, and about as much of the card lit
    const CARD = [22, 22, 416, 596], end = {};
    for (const n of [6, 7]) { await page.evaluate(n => __padOpening.seek(n, __padOpening.durations[n]), n); await frames(page); end[n] = [await litBox(page, DIAL), await litBox(page, SEAL), await litBox(page, [150, 575, 160, 40]), await litBox(page, CARD)]; }
    assert.ok(end[7][0] < .001 && end[7][1] > .03 && end[7][2] < .001, `F's end state (${end[7]})`);
    assert.ok(Math.abs(end[7][1] - end[6][1]) < .05, `F's seal is E's (${end[7][1]} against ${end[6][1]})`);
    assert.ok(end[7][3] > end[6][3] * .8 && end[7][3] < end[6][3] * 1.25, `F's finished title is lit about as much as E's (${end[7][3]} against ${end[6][3]})`);
    // F at rest before ENTER is the pad as it always was; 0.2 s in, the dial and the lit ENTER are both there
    await page.evaluate(() => __padOpening.seek(7, .2)); await frames(page);
    assert.ok(await litBox(page, DIAL) > .02 && await litBox(page, [150, 524, 160, 42]) > .9, 'F: dial and glowing ENTER 0.2 s in');
    // a phone held upright, 390 by 700: every button in one row under the pad, the fps line under that, all on the screen
    await page.setViewportSize({ width: 390, height: 700 }); await page.evaluate(() => __padOpening.set(7)); await frames(page);
    const L = await page.evaluate(() => { const r = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }, c = document.querySelector('canvas[style*="object-fit"]').getBoundingClientRect(), h = Math.min(c.height, c.width * 640 / 460);
      return { pad: c.top + (c.height + h) / 2, btns: [...document.querySelectorAll('#row button')].map(r), fps: r(document.getElementById('fps')) }; });
    assert.equal(L.btns.length, 10);
    for (const b of L.btns) { assert.ok(b.l >= 0 && b.r <= 390, `a button runs off the side (${b.l} to ${b.r})`); assert.equal(b.t, L.btns[0].t, 'the buttons are in one row'); assert.ok(b.t >= L.pad, `a button sits on the pad (${b.t} above ${L.pad})`); assert.ok(b.r - b.l >= 30, 'a button is too narrow to tap'); }
    await page.click('#fpsb'); await page.click('#fpsb');   // off and on again: the line is showing its longest text
    const F = await page.evaluate(() => { const b = document.getElementById('fpsb').getBoundingClientRect(), o = document.getElementById('fpsout').getBoundingClientRect(); return [b.left, b.right, o.left, o.right]; });
    assert.ok(F[0] >= 0 && F[1] <= F[2] && F[3] <= 390, `the fps switch and its line sit side by side on the screen (${F})`);
    assert.ok(L.fps.t >= L.btns[0].b && L.fps.b <= 700, `the fps line is under the buttons and on the screen (${L.fps.t} to ${L.fps.b})`);
    assert.deepEqual(log.pageErrors, []);
    assert.deepEqual(real(log), []);
  } finally { await browser.close(); }
});
