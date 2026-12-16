// The lock door and its stairs on the phone profile (iPhone 13 shape, touch), lab page, one browser. Dec 17, from three reports off Slain's iPhone.
//   A. stairs freeze: past the lock door the stairwell ceiling shows the door's inner world (the door's own picture, drawn from the
//      visitor's eye). It was drawn only while the door's face was in the view, so walking down the stairs and looking ahead or down
//      it stopped at one spot (the face lies along the ceiling and is behind the visitor past x = 3.3). It must keep being drawn
//      wherever the stairwell ceiling is in the view, and still stop when neither is (the phone's memory and work saving).
//   B. pad Enter: tapping the lock pad's Enter, then the solved pad, then watching the door open, stalled on the phone. Headless, the Enter frame itself is quick (first solve frame at once,
//      longest 84 to 93 ms against 25 ms idle); the stall is the door's opening: four shaders built and 13 MB sent in the frame after the pad closes (stairwell walls, ceiling window and
//      frame take other materials the moment the door starts to open). doors.js prime() now does that ahead of time, while the door is still hidden. The test opens the door through
//      the pad and fails when the opening builds more than 2 shaders in a frame.
// Headless Chromium with software rendering, not Safari. The door's picture draw count is `window.__WX.rt.__n` (doors.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'tests/.out/phone-door');
fs.mkdirSync(OUT, { recursive: true });
let srv, env, page, log;
const T = (name, fn, timeout = 900_000) => test(`phone-door: ${name}`, { timeout }, fn);
const sleep = ms => new Promise(r => setTimeout(r, ms));

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=lockdoor&mute=1', mobile: true, hook: true, films: false, label: 'phone-door' });
  ({ page, log } = env);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

const draws = () => page.evaluate(() => (window.__WX && window.__WX.rt && window.__WX.rt.__n) | 0);
const pose = (x, z, yaw, pitch) => page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, pitch]);
// draws added within ms (polls, so a slow software frame is not mistaken for a freeze)
async function drawsWithin(ms, want) {
  const n0 = await draws(), t0 = Date.now();
  while (Date.now() - t0 < ms) { await sleep(400); if (want && (await draws()) - n0 >= want) break; }
  return (await draws()) - n0;
}

T('the lab loads on the phone profile, Enter works, the door module starts at the lock door and finishes its staged start', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await page.waitForFunction(() => !!window.__WX && !!window.__WX.rt, null, { timeout: 300_000, polling: 1000 });
  await page.waitForFunction(() => typeof window.__wxWarmMs === 'number', null, { timeout: 600_000, polling: 1000 });   // the staged start has finished
  await sleep(8000);
});

T('pad: Enter solves at once, and the door then opens without building more than 2 shaders in a frame', async () => {
  await pose(0, -19.2, -0.398, 0); await sleep(3000);
  await page.evaluate(() => {
    window.__cum = 0; const P = WebGL2RenderingContext.prototype;
    for (const n of ['texImage2D', 'texSubImage2D', 'texStorage2D']) { const o = P[n]; P[n] = function (...a) { try { let w, h; if (n === 'texStorage2D') { w = a[3]; h = a[4]; } else if (a.length >= 8) { w = a[n === 'texImage2D' ? 3 : 4]; h = a[n === 'texImage2D' ? 4 : 5]; } else { const s = a[a.length - 1]; w = s && (s.width || s.videoWidth); h = s && (s.height || s.videoHeight); } if (w && h) window.__cum += w * h * 4; } catch { } return o.apply(this, a); }; }
    window.__rec = []; let last = performance.now(), nProg = window.__WXG.rn.info.programs.length;
    const loop = () => { const n = performance.now(), pr = window.__WXG.rn.info.programs; window.__rec.push([n, n - last, window.__cum, pr.length - nProg]); nProg = pr.length; last = n; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  const span = (a, b) => page.evaluate(([a, b]) => { const r = window.__rec.filter(f => f[0] >= a && f[0] < b); let mx = 0, mp = 0, mb = 0; for (let i = 1; i < r.length; i++) { mx = Math.max(mx, r[i][1]); mp = Math.max(mp, r[i][3]); mb = Math.max(mb, (r[i][2] - r[i - 1][2]) / 1048576); } return { frames: r.length, first: r.length ? Math.round(r[0][0] - a) : null, maxGap: Math.round(mx), maxShaders: mp, maxMB: +mb.toFixed(1) }; }, [a, b]);
  await page.evaluate(() => window.__wxPad()); await sleep(3500);
  const tE = await page.evaluate(() => { const t = performance.now(); window.__padSolve(); return t; });
  await sleep(4500);
  const enter = await span(tE, tE + 3000);
  const tC = await page.evaluate(() => { const t = performance.now(); document.querySelector('canvas[style*="object-fit"]').dispatchEvent(new PointerEvent('pointerdown', { clientX: 5, clientY: 5, bubbles: true })); return t; });
  await page.waitForFunction(() => window.__WXOPEN > 0.9, null, { timeout: 300_000, polling: 500 });
  await sleep(3000);
  const opening = await span(tC, tC + 30_000);
  fs.writeFileSync(path.join(OUT, 'pad.json'), JSON.stringify({ enter, opening }));
  assert.ok(enter.first !== null && enter.first <= 150, `the first solve frame came ${enter.first} ms after Enter`);
  assert.ok(opening.maxShaders <= 2, `the door's opening built ${opening.maxShaders} shaders in one frame (budget 2)`);
});

const SY = -21.15, DOWN = -Math.PI / 2;   // the stairs run along +x at z = -21.15 (window.__STAIR); yaw -90 degrees looks down them
// Is any point of the stairwell ceiling window (the stair's ceiling line, 0.3 m either side of the stair's middle) inside the view, with a margin
// of 10% of the picture (the test's own projection, not the page's)? Read after the pose was set and a frame drawn.
const ceilingInView = () => page.evaluate(() => {
  const S = window.__STAIR, cam = window.__WXG.ft.camera; cam.updateMatrixWorld();
  const V = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements;
  const ol = S.rise / S.going, end = S.x0 + S.going * S.n;
  for (let x = S.x0 - 0.5; x <= end; x += 0.2) for (const z of [-0.3, 0, 0.3]) {
    const y = S.ceil - (x - S.ceilX) * ol - 0.05, px = x, pz = S.ut + z;
    const vx = V[0] * px + V[4] * y + V[8] * pz + V[12], vy = V[1] * px + V[5] * y + V[9] * pz + V[13], vz = V[2] * px + V[6] * y + V[10] * pz + V[14];
    const cx = P[0] * vx + P[4] * vy + P[8] * vz + P[12], cy = P[1] * vx + P[5] * vy + P[9] * vz + P[13], cw = P[3] * vx + P[7] * vy + P[11] * vz + P[15];
    if (cw > 0.2 && Math.abs(cx / cw) < 0.9 && Math.abs(cy / cw) < 0.9) return true;
  }
  return false;
});
T('stairs freeze: wherever the stairwell ceiling is in the view the door picture keeps being drawn, at every step down the stairs, looking ahead, down and up', async () => {
  const st = await page.evaluate(() => window.__STAIR);
  assert.ok(st && Math.abs(st.ut - SY) < 0.1, 'the stairs moved: ' + JSON.stringify(st));
  const fails = [], checked = [];
  for (const pitch of [0, -0.5, 0.6]) for (const x of [1.2, 2.6, 3.3, 4.0, 4.7]) {
    await pose(x, SY, DOWN, pitch);
    await sleep(1000);
    if (!(await ceilingInView())) continue;
    checked.push(`${x}/${pitch}`);
    const n = await drawsWithin(40_000, 2);
    if (n < 2) fails.push(`x ${x} pitch ${pitch}: ${n} draws in 40 s with the ceiling in the view`);
  }
  await pose(4.0, SY, DOWN, 0.6); await sleep(3000);
  await page.screenshot({ path: path.join(OUT, 'stairs-x4.0-up.png') });
  assert.ok(checked.length >= 6 && checked.some(c => +c.split('/')[0] >= 3.3), 'too few poses had the ceiling in view to mean anything: ' + checked.join(' '));
  assert.deepEqual(fails, [], 'the stairwell picture stopped being drawn at:\n' + fails.join('\n'));
});

T('stairs: the picture still stops when the stairwell ceiling is not in the view (looking back down at the treads, and straight ahead at the end of the stairs)', async () => {
  for (const [x, yaw, pitch] of [[4.0, Math.PI / 2, -0.6], [5.2, DOWN, -0.5]]) {
    await pose(x, SY, yaw, pitch);
    await sleep(4000);
    assert.equal(await ceilingInView(), false, `the ceiling is in the view at x ${x}: pick another pose`);
    const n = await drawsWithin(8000);
    assert.ok(n <= 1, `${n} draws at x ${x} with neither the door nor the ceiling in view`);
  }
});

T('no page errors', async () => { assert.deepEqual(log.pageErrors, []); });
