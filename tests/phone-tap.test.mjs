// Phone touch on the lab page. Phone profile (iPhone 13, 390x844, touch).
// Dec 16, first iPhone test: a quick tap on a painting in the left 45% of the screen (then the walk stick's side) opened nothing, and
// the lab got lab-only start positions (?at=...) and ?mute=1 for testing on a phone.
// Dec 16, later: the walk stick became a permanent green joystick in the bottom left corner. Only touches that start on it walk;
// everywhere else looks around (drag) and opens things (tap), the left side included.
//   1. the joystick is hidden on the intro, shown after Enter in the bottom left corner, hidden again under an open project page
//   2. a short touch at x = 20% on a painting opens its page and does not nudge the visitor
//   3. a held drag that starts on the joystick walks, turns nothing and opens nothing; the knob springs back on release
//   4. a quick tap on the joystick does nothing
//   5. a drag on the left side outside the joystick turns the view and does not walk
//   6. two fingers: the left thumb on the joystick walks while the right thumb turns the view
//   7. ?at=<spot> after Enter lands within 0.5 m of the spot, on ground the visitor can stand on, with no page errors
//   8. ?mute=1 starts with the sound off; with the lab flag off, ?at= does nothing (the same code is not in the live page, see static.test.mjs)
// The computer profile's "no joystick" check is in phone-memory.test.mjs (it already opens the lab on a computer profile).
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
// several fingers: every finger still down is listed each time, as the browser's touch input wants it
const fingers = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
const yawNow = () => page.evaluate(() => window.__T('et.yaw'));
// the joystick as the visitor sees it: where it is, how visible, whether it is held, where its knob is
const stick = () => page.evaluate(() => {
  const el = document.getElementById('stick'), r = el.getBoundingClientRect(), cs = getComputedStyle(el);
  return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: el.offsetWidth, h: el.offsetHeight, knobW: document.getElementById('knob').offsetWidth,
    display: cs.display, on: el.classList.contains('on'), held: el.classList.contains('held'), knob: document.getElementById('knob').style.transform, vw: innerWidth, vh: innerHeight };
});
// A software-drawn frame takes seconds here, and the page measures a tap with its own clock (under 350 ms between touch and lift),
// so a tap sent between two frames looks like a long press. Hold the frames back for the touch (as the hidden-tab test does), then
// let them go. A real phone draws a frame in 16 ms.
const heldFrames = async fn => {
  await page.evaluate(() => { window.__rafQ = []; window.__raf0 = window.requestAnimationFrame; window.requestAnimationFrame = cb => (window.__rafQ.push(cb), 0); });
  await page.waitForTimeout(6000);   // the frame already under way finishes
  try { return await fn(); } finally { await page.evaluate(() => { window.requestAnimationFrame = window.__raf0; for (const cb of window.__rafQ.splice(0)) window.__raf0(cb); }); }
};
const modalOpen = () => page.evaluate(() => !document.getElementById('modal').hidden);
const closeModal = async () => { await page.tap('#mclose'); await page.waitForFunction(() => document.getElementById('modal').hidden, null, { timeout: 30_000 }); };

T('the lab loads and Enter works on the phone profile', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await frames(2);
  assert.equal((await stick()).on, false, 'the joystick shows on the intro card');
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(5);
  assert.ok(await page.evaluate(() => 'ontouchstart' in window && !matchMedia('(pointer: fine)').matches), 'not a phone to the page');
});

TN('the joystick is in the bottom left corner after Enter, the right size, on screen, clear of the bottom bar', async () => {
  const s = await stick();
  console.log(`NOTE [phone-tap] joystick ${s.w}x${s.h} px, knob ${s.knobW} px, centre ${s.cx.toFixed(0)}, ${s.cy.toFixed(0)} of ${s.vw}x${s.vh}`);
  assert.ok(s.on && s.display === 'block', 'the joystick is not shown after Enter');
  assert.ok(s.w >= 108 && s.w <= 124 && s.h === s.w, `the joystick is ${s.w}x${s.h} px`);
  assert.ok(s.knobW >= 44 && s.knobW <= 52, `the knob is ${s.knobW} px`);
  assert.ok(s.cx - s.w / 2 >= 8 && s.cx < s.vw * 0.3, `the joystick's centre is at x ${s.cx}`);
  assert.ok(s.cy + s.h / 2 <= s.vh - 8 && s.cy > s.vh * 0.7, `the joystick's centre is at y ${s.cy} of ${s.vh}`);
  // nothing of the bottom bar that is shown on a phone sits under it
  const hit = await page.evaluate(() => { const a = document.getElementById('stick').getBoundingClientRect();
    return [...document.querySelectorAll('#bar .chip, #topr > *')].filter(e => getComputedStyle(e).display !== 'none' && !e.hidden).map(e => e.getBoundingClientRect())
      .filter(b => b.width && b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top).length; });
  assert.equal(hit, 0, 'the joystick covers a HUD control');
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

T('a quick tap at x = 20% on a painting opens its page and does not nudge the visitor; the joystick hides under the page', async () => {
  const s = await paintingAt20();
  assert.ok(s, 'no painting found to aim at');
  const { width, height } = page.viewportSize();
  const px = width * 0.2, py = (1 - (s.ndc[1] + 0) ) / 2 * height;
  console.log(`NOTE [phone-tap] painting "${s.title}" at screen x ${(px / width * 100).toFixed(0)}% y ${(py / height * 100).toFixed(0)}% from (${s.x}, ${s.z})`);
  const before = await where();
  await heldFrames(async () => {
    await touch('touchStart', px, py);
    await page.waitForTimeout(60);
    await touch('touchMove', px + 3, py + 2);   // finger jitter, inside the 12 px tap allowance
    await page.waitForTimeout(60);
    await touch('touchEnd');
  });
  await page.waitForFunction(() => !document.getElementById('modal').hidden, null, { timeout: 15_000 }).catch(() => {});
  const after = await where();
  const opened = await modalOpen();
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  console.log(`NOTE [phone-tap] tap at 20%: page opened ${opened}, moved ${moved.toFixed(3)} m`);
  assert.ok(opened, 'a quick tap at x = 20% on a painting opened nothing');
  assert.ok(moved < 0.02, `the tap moved the visitor ${moved.toFixed(3)} m`);
  if (!LAB_REF) { await frames(2); assert.equal((await stick()).on, false, 'the joystick still shows under an open project page'); }
  await closeModal();
  if (!LAB_REF) { await frames(2); assert.equal((await stick()).on, true, 'the joystick did not come back after Close'); }
});

TN('a held drag that starts on the joystick walks forward, turns nothing and opens nothing; the knob springs back', async () => {
  await page.evaluate(() => window.__gallery.setPose(0, 5, 0, 0)); await frames(2);
  const s = await stick(), before = await where(), yaw0 = await yawNow();
  await touch('touchStart', s.cx + 6, s.cy + 8);   // the thumb lands a little off the middle
  await touch('touchMove', s.cx, s.cy - 20);
  await page.waitForTimeout(100);
  for (let i = 0; i < 4; i++) { await touch('touchMove', s.cx, s.cy - 60 - i); await page.waitForTimeout(125); }   // past the ring: the knob stops at it
  await frames(3);
  const during = await stick();
  const m = /translate3d\(([-\d.]+)px, ?([-\d.]+)px/.exec(during.knob) || [];
  // the thumb slides right off the joystick and far up the screen: it keeps the walk, and the view does not turn
  await touch('touchMove', s.cx + 150, s.cy - 300);
  await frames(2);
  const off = await stick();
  await touch('touchEnd');
  await frames(2);
  const after = await where(), end = await stick(), yaw1 = await yawNow();
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  console.log(`NOTE [phone-tap] joystick held: moved ${moved.toFixed(2)} m (z ${before.z} to ${after.z}), knob at ${m[1]}, ${m[2]} px, turned ${(yaw1 - yaw0).toFixed(3)} rad`);
  assert.ok(during.held, 'the joystick did not light up while held');
  assert.ok(Math.abs(+m[1]) < 1 && +m[2] <= -44 && +m[2] >= -48, `the knob is at ${during.knob}, not at the top of the ring`);
  assert.ok(off.held, 'sliding off the joystick let go of it');
  assert.ok(moved > 0.03 && after.z < before.z, `the joystick did not walk forward (moved ${moved.toFixed(3)} m)`);
  assert.equal(yaw1, yaw0, 'a touch that started on the joystick turned the view');
  assert.ok(!(await modalOpen()), 'the joystick opened a page');
  assert.ok(!end.held && end.knob === '', 'the knob did not go back to the middle when the thumb lifted');
});

TN('a quick tap on the joystick does nothing', async () => {
  await page.evaluate(() => window.__gallery.setPose(0, 5, 0, 0)); await frames(2);
  const s = await stick(), before = await where(), yaw0 = await yawNow();
  let walk;
  await heldFrames(async () => {
    await touch('touchStart', s.cx + 20, s.cy - 30);
    await page.waitForTimeout(60);
    await touch('touchMove', s.cx + 22, s.cy - 28);
    await page.waitForTimeout(40);
    walk = await page.evaluate(() => window.__T('[ms.id!==null,ms.x,ms.y]'));   // what the page would walk by, just before the lift
    await touch('touchEnd');
  });
  assert.ok(walk[0], 'the tap did not land on the joystick');
  assert.deepEqual(walk.slice(1), [0, 0], 'a quick tap on the joystick started a walk');
  await frames(3);
  const after = await where();
  assert.deepEqual([after.x, after.z], [before.x, before.z], 'a tap on the joystick moved the visitor');
  assert.equal(await yawNow(), yaw0, 'a tap on the joystick turned the view');
  assert.ok(!(await modalOpen()), 'a tap on the joystick opened a page');
});

TN('a drag on the left side outside the joystick turns the view and does not walk', async () => {
  await page.evaluate(() => window.__gallery.setPose(0, 5, 0, 0)); await frames(2);
  const { width, height } = page.viewportSize();
  const px = width * 0.2, py = height * 0.45;
  const before = await where(), yaw0 = await yawNow();
  await touch('touchStart', px, py);
  for (let i = 1; i <= 5; i++) { await touch('touchMove', px + i * 16, py); await page.waitForTimeout(125); }
  const held = (await stick()).held;
  await touch('touchEnd');
  await frames(3);
  const after = await where(), yaw1 = await yawNow();
  console.log(`NOTE [phone-tap] left-side drag: turned ${(yaw1 - yaw0).toFixed(3)} rad, moved ${Math.hypot(after.x - before.x, after.z - before.z).toFixed(3)} m`);
  assert.ok(Math.abs(yaw1 - yaw0) > 0.2, `a drag on the left side did not turn the view (${(yaw1 - yaw0).toFixed(3)} rad)`);
  assert.deepEqual([after.x, after.z], [before.x, before.z], 'a drag on the left side walked');
  assert.ok(!held, 'the joystick lit up for a touch that started outside it');
  assert.ok(!(await modalOpen()), 'a drag opened a page');
});

TN('two fingers: the left thumb on the joystick walks while the right thumb turns the view', async () => {
  await page.evaluate(() => window.__gallery.setPose(0, 5, 0, 0)); await frames(2);
  const { width, height } = page.viewportSize();
  const s = await stick(), rx = width * 0.75, ry = height * 0.45;
  const before = await where(), yaw0 = await yawNow();
  await fingers('touchStart', [[s.cx, s.cy]]);
  await fingers('touchMove', [[s.cx, s.cy - 50]]);
  await fingers('touchStart', [[s.cx, s.cy - 50], [rx, ry]]);
  for (let i = 1; i <= 5; i++) { await fingers('touchMove', [[s.cx, s.cy - 50], [rx - i * 14, ry]]); await page.waitForTimeout(125); }
  await frames(3);
  const mid = await where(), yawMid = await yawNow();
  await fingers('touchEnd', [[s.cx, s.cy - 50]]);   // the right thumb lifts, the left keeps walking
  await frames(3);
  const later = await where(), stillHeld = (await stick()).held;
  await fingers('touchEnd', []);
  await frames(2);
  const moved = Math.hypot(mid.x - before.x, mid.z - before.z), more = Math.hypot(later.x - mid.x, later.z - mid.z);
  console.log(`NOTE [phone-tap] two fingers: walked ${moved.toFixed(2)} m and turned ${(yawMid - yaw0).toFixed(3)} rad together, then ${more.toFixed(2)} m more on the left thumb alone`);
  assert.ok(moved > 0.03, `did not walk with two fingers down (${moved.toFixed(3)} m)`);
  assert.ok(Math.abs(yawMid - yaw0) > 0.15, `did not turn with two fingers down (${(yawMid - yaw0).toFixed(3)} rad)`);
  assert.ok(stillHeld && more > 0.03, 'lifting the right thumb stopped the walk');
  assert.ok(!(await stick()).held, 'the joystick stayed lit after both fingers lifted');
  assert.ok(!(await modalOpen()), 'opened a page');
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
