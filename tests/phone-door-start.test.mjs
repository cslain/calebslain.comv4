// Dec 17, Slain: "we can't have that freeze frame every time someone walks to the train car". On a phone the 3D WORX door module starts when the
// visitor comes within 16 m of the lock door (the glue script at the end of lab/index.html). It used to start in one block: the door built in
// one 600 ms piece, then one frame that sent about 170 MB of textures to the graphics card and built every shader. It now builds in small steps
// (doorsSteps), sends textures a few a frame and starts the shaders building one object a frame (D.warm) while 4.0's own locked door stands there.
// Phone profile (iPhone 13 shape, touch), lab page, one browser: stand in the hall, walk to the lock door, and look at every frame from the moment
// the door module is asked for. Headless software rendering: a frame takes about a second here, so the budgets are on what a frame is made to do
// (bytes sent to the graphics card, shaders built, a piece of building work), which is what a phone's frame time is made of, not on the clock.
// A single shader that the graphics driver builds in one go is not split by this (headless has no background shader building:
// KHR_parallel_shader_compile is missing, so each takes whole seconds here); Safari's behaviour is not tested.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'tests/.out/phone-door-start');
fs.mkdirSync(OUT, { recursive: true });
// Budgets. Measured Dec 17 on the phone profile: before the change 170 MB sent in one frame, ~15 shaders built in one frame, a 358 ms piece of building work;
// after: at most 29 MB (the glyph sheet is one 2048 x 2048 texture here, one 3072 x 4032 texture, 66 MB with its mips, on a phone that allows it, and cannot be split), at most 3 shaders a frame, pieces under 120 ms.
const MAX_UPLOAD_MB = 40, MAX_PROGRAMS_PER_FRAME = 6, MAX_STEP_MS = 250;
let srv, env, page, log;
const T = (name, fn, timeout = 1_500_000) => test(`phone-door-start: ${name}`, { timeout }, fn);
const sleep = ms => new Promise(r => setTimeout(r, ms));

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?mute=1', mobile: true, hook: true, films: false, label: 'phone-door-start' });
  ({ page, log } = env);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

let rec;
T('in the hall the door module has not started; walking to the lock door starts it', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await sleep(8000);
  assert.equal(await page.evaluate(() => !!window.__WX), false, 'the door module started in the hall');
  // record every frame: time, gap, bytes sent to the graphics card so far, shaders built so far
  await page.evaluate(() => {
    window.__cum = 0; const P = WebGL2RenderingContext.prototype;
    for (const n of ['texImage2D', 'texSubImage2D', 'texStorage2D']) { const o = P[n]; P[n] = function (...a) { try { let w, h; if (n === 'texStorage2D') { w = a[3]; h = a[4]; } else if (a.length >= 8) { w = a[n === 'texImage2D' ? 3 : 4]; h = a[n === 'texImage2D' ? 4 : 5]; } else { const s = a[a.length - 1]; w = s && (s.width || s.videoWidth); h = s && (s.height || s.videoHeight); } if (w && h) window.__cum += w * h * 4; } catch { } return o.apply(this, a); }; }
    window.__rec = []; let last = performance.now(), nProg = window.__WXG.rn.info.programs.length;
    const loop = () => { const n = performance.now(); const pr = window.__WXG.rn.info.programs, d = pr.length - nProg; window.__rec.push([n, n - last, window.__cum, pr.length, typeof window.__wxWarmMs === 'number', d > 0 ? pr.slice(pr.length - d).map(p => p.name) : []]); nProg = pr.length; last = n; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  for (let z = 5; z >= -19.2; z -= 0.8) { await page.evaluate(z => window.__gallery.setPose(0, z, 0, 0), z); await sleep(500); }
  await page.waitForFunction(() => typeof window.__wxWarmMs === 'number', null, { timeout: 900_000, polling: 1000 });
  await sleep(4000);
  rec = await page.evaluate(() => ({ f: window.__rec, lz: window.__wxLazy, log: window.__wxWarmLog || null }));
  await page.screenshot({ path: path.join(OUT, 'lockdoor-after-start.png') });
  fs.writeFileSync(path.join(OUT, 'start.json'), JSON.stringify({ lz: rec.lz, warmLog: rec.log, frames: rec.f.length }));
});

T(`no frame sends more than ${MAX_UPLOAD_MB} MB to the graphics card or builds more than ${MAX_PROGRAMS_PER_FRAME} shaders while the door starts`, async () => {
  const askedAt = rec.lz.askedAt, f = rec.f.filter(x => x[0] >= askedAt - 1000);
  let maxMB = 0, maxProg = 0;
  // A frame that rebuilds the page's own picture chain (its OutputShader pass: the page lowered its quality because a software-drawn frame takes a second here) is not the door's.
  let chainFrames = 0;
  for (let i = 1; i < f.length; i++) { maxMB = Math.max(maxMB, (f[i][2] - f[i - 1][2]) / 1048576); if (f[i][5].includes('OutputShader')) { chainFrames++; continue; } maxProg = Math.max(maxProg, f[i][3] - f[i - 1][3]); }
  fs.appendFileSync(path.join(OUT, 'start.json'), '\n' + JSON.stringify({ maxMB: +maxMB.toFixed(1), maxProg, chainFrames, frames: f.length }));
  assert.ok(maxMB <= MAX_UPLOAD_MB, `one frame sent ${maxMB.toFixed(1)} MB to the graphics card (budget ${MAX_UPLOAD_MB})`);
  assert.ok(maxProg <= MAX_PROGRAMS_PER_FRAME, `one frame built ${maxProg} shaders (budget ${MAX_PROGRAMS_PER_FRAME})`);
});

// Dec 17: the page's watchdog restarted the start after 45 s of drawing while the staged start was still working, so the whole door was built twice
// (every texture and the inner world's buffers doubled: about +250 MB on the computer profile, tests/phone-memory.test.mjs). One start, one build.
T('the door module is built once, not restarted while its staged start is still running', async () => {
  assert.equal(rec.lz.boots, 1, `the door start ran ${rec.lz.boots} times (window.__wxLazy.boots), it must run once`);
});

T(`no single piece of the door's building work takes more than ${MAX_STEP_MS} ms`, async () => {
  assert.ok(rec.lz.t && typeof rec.lz.t.maxStepMs === 'number', 'window.__wxLazy.t.maxStepMs is missing: the door is not built in steps');
  assert.ok(rec.lz.t.maxStepMs <= MAX_STEP_MS, `a piece of building work took ${rec.lz.t.maxStepMs} ms (budget ${MAX_STEP_MS})`);
});

T('no page errors', async () => { assert.deepEqual(log.pageErrors, []); });
