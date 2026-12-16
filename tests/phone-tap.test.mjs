// Dec 16 iPhone test: a quick tap on a painting in the left 45% of the screen (the walk stick's side) opened nothing, and the
// lab got lab-only start positions (?at=...) and ?mute=1 for testing on a phone. Phone profile (iPhone 13, 390x844, touch), lab page.
//   1. a short touch at x = 20% on a painting opens its page (fails on the lab before the fix, TEST_LAB_REF=<old commit>)
//   2. that tap does not nudge the visitor and does not show the stick
//   3. a 600 ms held drag at x = 20% still walks and opens nothing
//   4. ?at=<spot> after Enter lands within 0.5 m of the spot, on ground the visitor can stand on, with no page errors
//   5. ?mute=1 starts with the sound off; with the lab flag off, ?at= does nothing (the same code is not in the live page, see static.test.mjs)
// Headless Chromium with software rendering, touch events by the browser's own touch input. Not Safari on a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LAB_REF = labFromRef(root, process.env.TEST_LAB_REF);
// Where each ?at= value should land (x, z) and which way it faces (yaw). Written out again here on purpose: if the page's table
// moves, this fails.
const SPOTS = { hall: [0, 5, 0], train: [0, -20, 0], lockdoor: [0, -19.2, -.398], traindoor: [0, -29.6, 0], white: [0, -50, 0], falls: [0, -56, 0], sphere: [0, -72, 0] };
const START = 'lockdoor';
let srv, env, page, log, cdp;
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const where = () => page.evaluate(() => window.__gallery.where());
const T = (name, fn, timeout = 900_000) => test(`phone-tap: ${name}`, { timeout }, fn);
const TN = (name, fn) => LAB_REF ? test(`phone-tap: ${name}`, { skip: `lab at ${LAB_REF.short} predates this feature` }, () => {}) : T(name, fn);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0, overlay: LAB_REF });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: `lab/index.html${LAB_REF ? '' : `?at=${START}&mute=1`}`, mobile: true, hook: true, films: false, label: 'phone-tap' });
  ({ page, log } = env);
  cdp = await page.context().newCDPSession(page);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
// A software-drawn frame takes seconds here, and the page measures a tap with its own clock (under 350 ms between touch and lift),
// so a tap sent between two frames looks like a long press. Hold the frames back for the touch (as the hidden-tab test does), then
// let them go. A real phone draws a frame in 16 ms.
const heldFrames = async fn => {
  await page.evaluate(() => { window.__rafQ = []; window.__raf0 = window.requestAnimationFrame; window.requestAnimationFrame = cb => (window.__rafQ.push(cb), 0); });
  await page.waitForTimeout(6000);   // the frame already under way finishes
  try { return await fn(); } finally { await page.evaluate(() => { window.requestAnimationFrame = window.__raf0; for (const cb of window.__rafQ.splice(0)) window.__raf0(cb); }); }
};
const stickShown = () => page.evaluate(() => document.getElementById('stick').classList.contains('show'));
const modalOpen = () => page.evaluate(() => !document.getElementById('modal').hidden);
const closeModal = async () => { await page.tap('#mclose'); await page.waitForFunction(() => document.getElementById('modal').hidden, null, { timeout: 30_000 }); };

T('the lab loads and Enter works on the phone profile', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(5);
  assert.ok(await page.evaluate(() => 'ontouchstart' in window && !matchMedia('(pointer: fine)').matches), 'not a phone to the page');
});

// stand in the hall, turn until a painting is under the middle, then turn right until it sits at x = 20% of the width
async function paintingAt20() {
  for (const [x, z] of [[0, 5], [0, 2], [3, 8], [-3, 8]]) {
    for (let k = 0; k < 24; k++) {
      await page.evaluate(a => window.__gallery.setPose(...a), [x, z, k / 24 * Math.PI * 2, 0]);
      await frames(2);
      const f = await page.evaluate(() => window.__gallery.focus());
      if (!f) continue;
      const p0 = await page.evaluate(() => window.__T('Mn.projectionMatrix.elements[0]'));
      const yaw = k / 24 * Math.PI * 2 - Math.atan(0.6 / p0);   // turning right puts what was in the middle on the left
      await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, 0]);
      await frames(3);
      const ndc = await page.evaluate(() => window.__T('(()=>{const v=new W;pn&&pn.getWorldPosition(v);v.project(Mn);return [v.x,v.y]})()'));
      return { x, z, yaw, title: f, ndc };
    }
  }
  return null;
}

T('a quick tap at x = 20% on a painting opens its page, and does not show the stick or nudge the visitor', async () => {
  const s = await paintingAt20();
  assert.ok(s, 'no painting found to aim at');
  const { width, height } = page.viewportSize();
  const px = width * 0.2, py = (1 - (s.ndc[1] + 0) ) / 2 * height;
  console.log(`NOTE [phone-tap] painting "${s.title}" at screen x ${(px / width * 100).toFixed(0)}% y ${(py / height * 100).toFixed(0)}% from (${s.x}, ${s.z})`);
  const before = await where();
  let shownDuring;
  await heldFrames(async () => {
    await touch('touchStart', px, py);
    await page.waitForTimeout(60);
    shownDuring = await stickShown();
    await touch('touchMove', px + 3, py + 2);   // finger jitter, inside the 12 px tap allowance
    await page.waitForTimeout(60);
    await touch('touchEnd');
  });
  await page.waitForFunction(() => !document.getElementById('modal').hidden, null, { timeout: 15_000 }).catch(() => {});
  const after = await where();
  const opened = await modalOpen();
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  console.log(`NOTE [phone-tap] tap at 20%: page opened ${opened}, stick shown during ${shownDuring}, moved ${moved.toFixed(3)} m`);
  assert.ok(opened, 'a quick tap at x = 20% on a painting opened nothing');
  assert.ok(!shownDuring, 'the stick showed for a quick tap');
  assert.ok(moved < 0.02, `the tap moved the visitor ${moved.toFixed(3)} m`);
  await closeModal();
});

T('a 600 ms held drag at x = 20% still walks, shows the stick, and opens nothing', async () => {
  const s = await paintingAt20();
  assert.ok(s, 'no painting found to aim at');
  const { width, height } = page.viewportSize();
  const px = width * 0.2, py = height * 0.6;
  const before = await where();
  await touch('touchStart', px, py);
  await touch('touchMove', px, py - 12);
  await page.waitForTimeout(100);
  for (let i = 0; i < 4; i++) { await touch('touchMove', px, py - 40 - i); await page.waitForTimeout(125); }
  const shownDuring = await stickShown();
  await touch('touchEnd');
  await frames(2);
  const after = await where();
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  console.log(`NOTE [phone-tap] 600 ms drag: moved ${moved.toFixed(2)} m, stick shown ${shownDuring}, page opened ${await modalOpen()}`);
  assert.ok(shownDuring, 'the stick did not show for a held drag');
  assert.ok(moved > 0.03, `a held drag did not walk (moved ${moved.toFixed(3)} m)`);
  assert.ok(!(await modalOpen()), 'a held drag opened a page');
  assert.ok(!(await stickShown()), 'the stick stayed after the finger lifted');
});

TN('?at= landed at the lock door after Enter and ?mute=1 started muted', async () => {
  // The page was opened with ?at=lockdoor&mute=1, then Enter was tapped (first test); the poses since then moved the visitor, so
  // ask the page to place us again as it does on Enter, and read the sound switch it set at the start.
  assert.equal(await page.evaluate(() => window.__T('pl')), false, '?mute=1 did not start with sound off');
  await page.evaluate(() => window.__T('__atGo()'));
  await frames(3);
  const w = await where();
  const [x, z] = SPOTS.lockdoor;
  assert.ok(Math.hypot(w.x - x, w.z - z) < 0.5, `landed at ${w.x}, ${w.z}`);
});

TN('every ?at= value lands within 0.5 m of its spot, on ground the visitor can stand on, facing it, with no page errors', async () => {
  const errs = log.pageErrors.length;
  for (const [name, [x, z, yaw]] of Object.entries(SPOTS)) {
    await page.evaluate(n => history.replaceState(null, '', location.pathname + '?at=' + n), name);
    await page.evaluate(() => window.__T('__atGo()'));
    await frames(3);
    const w = await where();
    const d = Math.hypot(w.x - x, w.z - z);
    const standOk = await page.evaluate(a => window.__gallery.canStand(...a), [w.x, w.z]);
    const yawNow = await page.evaluate(() => window.__T('et.yaw'));
    console.log(`NOTE [phone-tap] ?at=${name}: ${w.x}, ${w.z} (${d.toFixed(2)} m off), yaw ${yawNow.toFixed(2)}, world ${w.adv ? 'white' : 'green'}`);
    assert.ok(d < 0.5, `?at=${name} landed ${d.toFixed(2)} m from ${x}, ${z}`);
    assert.ok(standOk, `?at=${name}: cannot stand at ${w.x}, ${w.z}`);
    assert.ok(Math.abs(Math.atan2(Math.sin(yawNow - yaw), Math.cos(yawNow - yaw))) < 0.05, `?at=${name}: yaw ${yawNow}`);
  }
  // the lock door itself: about 2.5 m away and in front
  await page.waitForFunction(() => !!window.__WXD, null, { timeout: 240_000, polling: 1000 });
  await page.evaluate(() => history.replaceState(null, '', location.pathname + '?at=lockdoor')); await page.evaluate(() => window.__T('__atGo()')); await frames(3);
  const D = await page.evaluate(() => { const d = window.__WXD, p = d.getWorldPosition(d.position.clone()); return [p.x, p.z]; });
  const w = await where(), yawNow = await page.evaluate(() => window.__T('et.yaw'));
  const dist = Math.hypot(D[0] - w.x, D[1] - w.z), want = Math.atan2(-(D[0] - w.x), -(D[1] - w.z));
  console.log(`NOTE [phone-tap] lock door at ${D.map(v => v.toFixed(2))}: ${dist.toFixed(2)} m away, ${Math.abs(yawNow - want).toFixed(2)} rad off straight ahead`);
  assert.ok(dist > 2.2 && dist < 2.8, `the lock door is ${dist.toFixed(2)} m from the lockdoor spot`);
  assert.ok(Math.abs(yawNow - want) < 0.25, 'the lockdoor spot does not face the door');
  assert.deepEqual(log.pageErrors.slice(errs), [], 'page errors');
});

TN('with the lab flag off, ?at= does nothing; an unknown value does nothing', async () => {
  await page.evaluate(() => window.__gallery.setPose(0, 5, 0, 0)); await frames(2);
  const w0 = await where();
  await page.evaluate(() => { history.replaceState(null, '', location.pathname + '?at=sphere'); window.__T('__LAB=!1'); window.__T('__atGo()'); window.__T('__LAB=!0'); });
  await frames(2);
  const w1 = await where();
  assert.deepEqual([w1.x, w1.z], [w0.x, w0.z], '?at= moved the visitor with the lab flag off');
  for (const bad of ['constructor', 'nowhere', '']) {
    await page.evaluate(b => history.replaceState(null, '', location.pathname + '?at=' + b), bad);
    await page.evaluate(() => window.__T('__atGo()')); await frames(2);
    const w2 = await where();
    assert.deepEqual([w2.x, w2.z], [w0.x, w0.z], `?at=${bad} moved the visitor`);
  }
});
