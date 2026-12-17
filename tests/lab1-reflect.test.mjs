// LAB.1 item 8, reflections captured once (lab1/features/reflect.js). Runs with `node tests/run.mjs --only=lab1` (its own port).
// Five pages, one browser at a time (about 20 minutes in software rendering):
//   1. the lab                         frame facts at the hall spawn (the reference)
//   2. LAB.1 with ?reflect=0           the feature's file is never asked for, nothing of it exists, no cube picture is ever drawn, facts match the lab's
//   3. LAB.1 with the feature on       no errors; the capture finishes by itself and is drawn once (cube faces drawn do not grow over 200 frames);
//                                      what it holds; how long it takes and the worst frame while it runs; no shader is built because of it;
//                                      frame time on against off; on and off pictures (hall from spawn, a gilt frame at a raking angle, the red
//                                      curtain's brass rod and tie-back); the rest of the world is untouched (materials outside the hall keep the page's picture)
//                                      THE TRAIN (second capture, same page): nothing of it happens in the hall (state waiting, no face drawn, only the hall's six cube
//                                      faces since load); walking into the carriage, exactly six more faces are drawn once and none over the next 200 frames; one more
//                                      768x1024 picture is held and its 128 pixel cube freed; no train material carries the hall picture, no mesh outside the train
//                                      carries the train picture, no 3D WORX mesh carries it; on and off pictures from four or more poses in the train
//   3b. LAB.1 with ?at=train           the capture is taken with the door module not started (hidden for the six faces, put back) or started: either is said
//   4. LAB.1 on a phone profile        stays off and builds nothing
//   5. LAB.1 on a phone profile with ?reflect=1   on at the small layout: what it holds (the number that decides phones, under 5 MB)
// "Off" inside page 3 is LAB1.reflect.set('strength', 0): every material is handed back to the page's own reflection picture.
// LAB1_REFLECT_ONLY=on runs page 3 alone (with TEST_DPR=2 LAB1_NO_TIMING=1 for pictures Slain will look at). LAB1_SHOTS=<folder> says where pictures go.
// Headless Chromium with software rendering: times are relative only, and nothing here is Safari or an iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { settle } from './lib/settle.mjs';
import { difference } from './lib/pixels.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.LAB1_SHOTS || path.join(root, 'tests/.out/lab1-reflect');
const ONLY = process.env.LAB1_REFLECT_ONLY || '';
fs.mkdirSync(SHOTS, { recursive: true });
const SPAWN = [-1.6, 10.3, -.16, -.03];
// the train, x, z, yaw, pitch (the carriage is walkable along x 0 from z -13 to -31): Names say what the picture is of (found by picking pixels, see lab1/features/reflect.js)
const TRAIN_VIEWS = [['train-1-back-toward-hall', 0, -17, Math.PI, 0], ['train-2-down-the-carriage', 0, -17, 0, 0], ['train-3-left-wall', 0, -19, Math.PI / 2, 0], ['train-4-right-wall', 0, -17, 4.71, 0], ['train-5-rear-seat-trim', 0, -27, .79, 0], ['train-6-piano-and-brass', 0, -22, 3.93, 0]];
// x, z, yaw, pitch as setPose takes them
const ALL_VIEWS = [['hall-spawn', ...SPAWN], ['gilt-frame-raking', -4.8, 9.0, .2, .08], ['gilt-frame-front', -4.2, 1.0, .35, .05], ['brass-curtain-rod', 2, 3.1, -Math.PI / 2, .1]];
const VIEWS = process.env.LAB1_HALL_VIEWS_ONE ? ALL_VIEWS.slice(0, 1) : ALL_VIEWS;   // LAB1_HALL_VIEWS_ONE=1: only the spawn picture of the hall (a crowded machine, when the train's pictures are what is wanted)
const T = (name, fn) => test(`lab1 reflect: ${name}`, { timeout: +process.env.LAB1_TEST_TIMEOUT_MS || 1_800_000 }, fn);   // LAB1_TEST_TIMEOUT_MS: a longer limit on a crowded machine
const note = (...a) => console.log('NOTE [lab1-reflect]', ...a);
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const MB = b => +(b / 1048576).toFixed(2);

let srv, live = [];
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); });
test.after(async () => { for (const b of live) await b.close().catch(() => {}); await srv?.close(); });

async function open(url, { mobile = false, mem = false } = {}) {
  const asked = [];
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url, mobile, films: false, lock: false, label: 'lab1-reflect',
    onPage: p => { p.on('request', r => asked.push(r.url())); if (mem) p.addInitScript({ path: path.join(root, 'tests/lib/gpumem.js') }); } });
  const { page } = env;
  live.push(env.browser);
  const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  // count every draw (a scene rendered) into a cube picture, from before Enter on (the page's own reflection picture is taken during loading, earlier)
  await page.evaluate(() => {
    const r = window.__gallery.renderer, was = r.render, c = window.__cubeBinds = { n: 0, at: [] };
    r.render = function (s, cam) { const t = r.getRenderTarget(); if (t && t.isWebGLCubeRenderTarget) { c.n++; c.at.push(Math.round(performance.now())); } return was.call(this, s, cam); };
    // frame gaps, to see a hitch while the capture runs
    const g = window.__gaps = []; let last = 0; const f = t => { if (last) g.push([Math.round(t), +(t - last).toFixed(1)]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  const enter = async () => {
    if (mobile) await page.tap('#enter'); else await page.click('#enter');
    await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
    await page.evaluate(() => { window.__enterAt = performance.now(); window.__gallery.setQuality(1); });   // Medium, and the page stops changing the level by itself
    if (!mobile) await page.keyboard.press('KeyH');              // the on-screen help is hidden for the pictures
    await frames(4);
  };
  const pose = async p => { await page.evaluate(a => window.__gallery.setPose(...a), p); await frames(4); await page.waitForTimeout(1200); };
  const facts = () => page.evaluate(async () => {
    const i = window.__gallery.renderer.info, raf = () => new Promise(r => requestAnimationFrame(r));
    await raf(); i.autoReset = false; i.reset(); for (let k = 0; k < 6; k++) await raf();
    const o = { draws: Math.round(i.render.calls / 6), triangles: Math.round(i.render.triangles / 6), textures: i.memory.textures, programs: i.programs.length };
    i.autoReset = true; return o;
  });
  const settleFacts = () => settle(page, async () => { const f = await facts(); return f.textures + '/' + f.programs; });   // see tests/lib/settle.mjs
  const frameMs = n => page.evaluate(n => new Promise(r => { const t = []; let l = 0; const f = x => { if (l) t.push(x - l); l = x; t.length >= n ? r(t) : requestAnimationFrame(f); }; requestAnimationFrame(f); }), n);
  const close = async () => { await env.browser.close().catch(() => {}); live = live.filter(b => b !== env.browser); };
  const shaderErrors = () => env.log.console.filter(c => /Shader Error|program not valid/.test(c));
  // the worst frame and the typical one in the window from 3 s to 35 s after Enter (the same window with the feature on and off)
  const window35 = () => page.evaluate(() => { const a = window.__enterAt + 3000, b = a + 32000, g = window.__gaps.filter(x => x[0] >= a && x[0] <= b).map(x => x[1]), all = window.__gaps.map(x => x[1]).sort((p, q) => p - q); return { worst: Math.max(...g), frames: g.length, typical: all[all.length >> 1] }; });
  const held = () => page.evaluate(() => { const r = window.__MEM.report(); return { texB: r.texB, groups: r.groups.filter(g => /render-target texture/.test(g.label)).map(g => `${g.label} x${g.n} ${g.b}`) }; });
  return { ...env, asked, frames, enter, window35, pose, settle: settleFacts, facts, frameMs, close, shaderErrors, held };
}
const near = (a, b, tol) => Math.abs(a - b) <= Math.max(2, tol * Math.max(a, b));
// Full-size comparison of two screenshots (the 160x90 mean in lib/pixels.mjs hides a small patch): the largest channel step, the share of pixels
// that moved by 2 or more (of 255), the mean step over those, and a picture of the steps times 16 (returned as a PNG, black = no change).
async function diffStats(page, a, b) {
  const r = await page.evaluate(async ([x, y]) => {
    const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
    const [i, j] = await Promise.all([load(x), load(y)]);
    const get = im => { const c = new OffscreenCanvas(im.width, im.height); const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height); };
    const p = get(i), q = get(j), o = new ImageData(p.width, p.height); let max = 0, moved = 0, sum = 0;
    for (let k = 0; k < p.data.length; k += 4) {
      const d = Math.max(Math.abs(p.data[k] - q.data[k]), Math.abs(p.data[k + 1] - q.data[k + 1]), Math.abs(p.data[k + 2] - q.data[k + 2]));
      if (d > max) max = d; if (d >= 2) { moved++; sum += d; }
      o.data[k] = o.data[k + 1] = o.data[k + 2] = Math.min(255, d * 16); o.data[k + 3] = 255;
    }
    const c = new OffscreenCanvas(p.width, p.height); c.getContext('2d').putImageData(o, 0, 0);
    const blob = await c.convertToBlob({ type: 'image/png' }), buf = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let k = 0; k < buf.length; k += 8192) bin += String.fromCharCode(...buf.subarray(k, k + 8192));
    return { max, movedShare: +(moved / (p.width * p.height) * 100).toFixed(3), movedMean: moved ? +(sum / moved).toFixed(2) : 0, png: btoa(bin), w: p.width, h: p.height };
  }, [a.toString('base64'), b.toString('base64')]);
  const { png, ...rest } = r; return { ...rest, pngBuf: Buffer.from(png, 'base64') };
}

const LAB = {};
if (!ONLY) {
  T('the lab: frame facts at the hall spawn (the reference)', async () => {
    const E = await open('lab/index.html?mute=1');
    try {
      await E.enter(); await E.pose(SPAWN); await E.settle(); LAB.facts = await E.facts(); LAB.png = await E.page.screenshot(); note('lab', JSON.stringify(LAB.facts));
      assert.deepEqual(E.log.pageErrors, []);
    } finally { await E.close(); }
  });

  T('switch off (?reflect=0): its file is never asked for, nothing is built, no cube picture is drawn, and the frame facts match the lab', async () => {
    assert.ok(LAB.facts, 'the lab page did not give its facts');
    const E = await open('lab1/index.html?reflect=0&camera=0&gun=0&mute=1');
    try {
      await E.enter(); await E.pose(SPAWN);
      assert.equal(await E.page.evaluate(() => window.LAB1.features.reflect), 'off');
      assert.equal(await E.page.evaluate(() => 'reflect' in window.LAB1), false, 'LAB1.reflect exists with the switch off');
      await E.page.waitForTimeout(38000); await E.frames(10);   // longer than the capture's own wait (3 s) and its 25 s limit, so a capture that should not happen has happened
      LAB.window = await E.window35(); note('reflect=0: frames 3 s to 35 s after Enter', JSON.stringify(LAB.window));
      await E.settle();
      const f = await E.facts(), d = await difference(E.page, await E.page.screenshot(), LAB.png);
      note('reflect=0', JSON.stringify(f), 'picture differs from the lab by', d, 'of 255');
      for (const n of ['draws', 'triangles', 'textures', 'programs']) assert.ok(near(f[n], LAB.facts[n], .02), `${n} ${f[n]} with the switch off, ${LAB.facts[n]} in the lab`);
      assert.ok(d < 4, `the picture with the switch off differs from the lab's by ${d} of 255`);
      assert.equal(await E.page.evaluate(() => window.__cubeBinds.n), 0, 'a cube picture was drawn with the switch off');
      assert.deepEqual(E.asked.filter(u => /features\/reflect\.js/.test(u)), [], 'reflect.js was fetched with the switch off');
      assert.deepEqual(E.asked.filter(u => /three(\.module)?(\.min)?\.js|\/three@/.test(u) && !/lab\/worx|jsdelivr/.test(u)), [], 'a second three.js was asked for');
      // into the carriage: with the switch off nothing of the train capture is built either
      await E.page.evaluate(a => window.__gallery.setPose(...a), TRAIN_VIEWS[0].slice(1)); await E.frames(4);
      await E.page.waitForTimeout(26000); await E.frames(10);
      assert.equal(await E.page.evaluate(() => window.__cubeBinds.n), 0, 'a cube picture was drawn in the train with the switch off');
      assert.equal(await E.page.evaluate(() => 'reflect' in window.LAB1), false);
      assert.deepEqual(E.log.pageErrors, []);
    } finally { await E.close(); }
  });
}

if (!ONLY || ONLY === 'on') {
  T('switch on: no errors, captured once, nothing new built, cost and memory, frame time on against off, on and off pictures', async () => {
    const E = await open('lab1/index.html?reflect=1&camera=0&gun=0&mute=1', { mem: true });
    try {
      const before = await E.held();
      await E.enter();
      const t0 = Date.now();
      await E.page.waitForFunction(() => window.LAB1 && window.LAB1.reflect && window.LAB1.reflect.stats().state === 'done', null, { timeout: 300_000, polling: 500 });
      const secs = +((Date.now() - t0) / 1000).toFixed(1);
      await E.frames(6);
      const st = await E.page.evaluate(() => window.LAB1.reflect.stats());
      note('capture done', secs, 's after Enter was ready; stats', JSON.stringify(st));
      assert.equal(st.captures, 1); assert.equal(st.faceRenders, 6, 'six faces, one cube');
      assert.ok(st.materials >= 8 && st.given === st.materials, `materials handed the picture: ${st.given} of ${st.materials}`);
      assert.equal(st.layout, 256); assert.equal(st.bytes, 768 * 1024 * 8);
      // the worst frame while the capture ran (the frames that held one of its steps), and in the fixed window the off page is measured in
      await E.page.waitForTimeout(Math.max(0, 36000 - (Date.now() - t0)));   // the window runs to 35 s after Enter
      const gaps = await E.page.evaluate(([a, b]) => { const g = window.__gaps.filter(x => x[0] >= a - 100 && x[0] <= b + 300).map(x => x[1]), all = window.__gaps.map(x => x[1]).sort((p, q) => p - q); return { worst: Math.max(...g), frames: g.length, typical: all[all.length >> 1] }; }, [st.beganAt, st.doneAt]);
      // the frame after each step of the capture (a step's cost lands in the next frame's gap), against a typical frame
      const stepGaps = await E.page.evaluate(st => st.marks.map(([k, t]) => { const g = window.__gaps.find(x => x[0] > t); return [k, g ? g[1] : null]; }), st);
      note('frame gap after each capture step (ms)', JSON.stringify(stepGaps), 'typical frame', gaps.typical);
      const win = await E.window35();
      note('frames while the capture runs', JSON.stringify(gaps), 'frames 3 s to 35 s after Enter, on', JSON.stringify(win), 'off (page 2)', JSON.stringify(LAB.window || null));
      // drawn once: six cube faces between the start and the end of the capture, and none after, over 200 frames
      const mine = await E.page.evaluate(([a, b]) => window.__cubeBinds.at.filter(t => t >= a - 50 && t <= b + 50).length, [st.beganAt, st.doneAt]);
      const binds1 = await E.page.evaluate(() => window.__cubeBinds.n); await E.frames(200); const binds2 = await E.page.evaluate(() => window.__cubeBinds.n);
      note('cube faces drawn: in the capture', mine, 'since load', binds1, 'after 200 more frames', binds2);
      assert.equal(mine, 6, 'the capture drew ' + mine + ' cube faces, not 6'); assert.equal(binds2, binds1, 'cube faces are still being drawn');
      // nothing of the train capture happens while the visitor is in the hall: no face, no picture held, not started
      const trainInHall = await E.page.evaluate(() => { const t = window.LAB1.reflect.stats().train; return { state: t.state, faces: t.faceRenders, captures: t.captures, given: t.given }; });
      assert.deepEqual(trainInHall, { state: 'waiting', faces: 0, captures: 0, given: 0 }, 'the train capture started in the hall');
      assert.equal(binds1, 6, 'cube faces drawn since load in the hall: ' + binds1 + ' (the hall capture only, 6)');
      // what it holds: one blurred picture (768x1024 half float = 6.3 MB); the cube it was made from is freed
      const after = await E.held(), grp = a => a.groups.filter(g => /768x1024/.test(g)).length;
      note('held before', MB(before.texB), 'MB of textures; after', MB(after.texB), '; 768x1024 render-target groups', JSON.stringify(before.groups.filter(g => /768x1024/.test(g))), '->', JSON.stringify(after.groups.filter(g => /768x1024/.test(g))));
      assert.ok(!after.groups.some(g => /128x128/.test(g)), 'the 128 pixel cube picture is still held: ' + after.groups.filter(g => /128x128/.test(g)));
      assert.equal(after.groups.filter(g => /768x1024/.test(g)).reduce((n, g) => n + +/ x(\d+) /.exec(g)[1], 0) - before.groups.filter(g => /768x1024/.test(g)).reduce((n, g) => n + +/ x(\d+) /.exec(g)[1], 0), 1, 'exactly one more blurred picture is held');

      const set = v => E.page.evaluate(v => { window.LAB1.reflect.set('strength', v); }, v);
      const out = {};
      for (const [name, ...p] of VIEWS) {
        await E.pose(p);
        if (!await E.page.evaluate(a => window.__gallery.canStand(a[0], a[1]), p)) note(name, 'canStand says no at', p[0], p[1]);
        const r = out[name] = {};
        for (const [tag, v] of [['off', 0], ['on', 1], ['off2', 0], ['on2', 1]]) {   // off twice: how much two pictures of the same thing differ by (grain, jitter)
          await set(v); await E.frames(4);
          if (tag === 'off' || tag === 'on') { r[tag] = await E.facts(); r[tag + 'Png'] = await E.page.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); }
          else r[tag + 'Png'] = await E.page.screenshot();
        }
        r.diff = await difference(E.page, r.offPng, r.onPng); r.noise = await difference(E.page, r.offPng, r.off2Png);
        if (!process.env.LAB1_NO_TIMING && name === 'hall-spawn') {
          const t = { off: [], on: [] };
          for (let k = 0; k < 3; k++) for (const [tag, v] of [['off', 0], ['on', 1]]) { await set(v); await E.frames(3); t[tag].push(...await E.frameMs(8)); }
          r.ms = { off: Math.round(med(t.off)), on: Math.round(med(t.on)) };
        }
        note(name, 'off', JSON.stringify(r.off), 'on', JSON.stringify(r.on), 'on against off differs by', r.diff, 'two offs differ by', r.noise, r.ms ? 'frame ms off ' + r.ms.off + ' on ' + r.ms.on : '');
        // nothing new built by handing over the picture, and nothing more held (the first draw with a new picture shares the shader)
        assert.equal(r.on.programs, r.off.programs, `${name}: shaders built because of the picture: ${r.off.programs} off, ${r.on.programs} on`);
        assert.ok(r.on.textures <= r.off.textures, `${name}: textures held grew with it on: ${r.off.textures} to ${r.on.textures}`);
        assert.ok(near(r.on.draws, r.off.draws, .02) && near(r.on.triangles, r.off.triangles, .02), `${name}: draws or triangles changed`);
      }
      await set(1);
      // the rest of the world is untouched: only the hall's own materials carry a picture of their own; shared ones were skipped
      const touched = await E.page.evaluate(() => { const sc = window.__L1G.ft.scene; let n = 0, outside = 0; sc.traverse(o => { if (!o.isMesh) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && m.envMap && m.envMap.name === 'LAB1-reflect-hall') { n++; o.updateMatrixWorld(); if (Math.abs(o.matrixWorld.elements[12]) > 13 || o.matrixWorld.elements[14] < -13 || o.matrixWorld.elements[14] > 13) outside++; } }); return { n, outside }; });
      note('meshes that carry the hall picture', JSON.stringify(touched), 'skipped as shared:', JSON.stringify(st.sharedSkipped));
      assert.ok(touched.n > 20); assert.equal(touched.outside, 0, 'a mesh outside the hall has the hall picture');

      // ---- the train ----
      // the door module is let finish first, so the capture holds the finished door (the not-started case is the ?at=train page below)
      await E.page.waitForFunction(() => !!window.__WX, null, { timeout: 900_000, polling: 1000 });
      const tBefore = await E.held(), tFacts = {};
      await E.page.evaluate(a => window.__gallery.setPose(...a), TRAIN_VIEWS[0].slice(1)); await E.frames(4);
      await E.page.waitForFunction(() => window.LAB1.reflect.stats().train.state === 'done', null, { timeout: 300_000, polling: 500 });
      await E.frames(6);
      const ts = await E.page.evaluate(() => window.LAB1.reflect.stats().train);
      note('train capture: stats', JSON.stringify(ts), 'eye height (camera y)', await E.page.evaluate(() => +window.__L1G.ft.camera.position.y.toFixed(2)), 'capture height', 1.6);
      assert.equal(ts.captures, 1); assert.equal(ts.faceRenders, 6, 'six faces, one cube'); assert.equal(ts.layout, 256); assert.equal(ts.bytes, 768 * 1024 * 8);
      assert.ok(ts.materials >= 5 && ts.given === ts.materials, `train materials handed the picture: ${ts.given} of ${ts.materials}`);
      assert.equal(ts.doorModuleStarted, true, 'the door module had not started');
      const tMine = await E.page.evaluate(([a, b]) => window.__cubeBinds.at.filter(t => t >= a - 50 && t <= b + 50).length, [ts.beganAt, ts.doneAt]);
      const tb1 = await E.page.evaluate(() => window.__cubeBinds.n); await E.frames(200); const tb2 = await E.page.evaluate(() => window.__cubeBinds.n);
      note('train cube faces: in the capture', tMine, 'since load', tb1, 'after 200 more frames', tb2, 'ms per step', JSON.stringify({ faces: ts.ms.faces, blur: ts.ms.blur, apply: ts.ms.apply, find: ts.ms.find }));
      assert.equal(tMine, 6, 'the train capture drew ' + tMine + ' cube faces, not 6'); assert.equal(tb1, 12, 'cube faces since load: hall 6 + train 6'); assert.equal(tb2, tb1, 'cube faces are still being drawn');
      const tAfter = await E.held(), n768 = a => a.groups.filter(g => /768x1024/.test(g)).reduce((n, g) => n + +/ x(\d+) /.exec(g)[1], 0);
      note('held after the train capture', MB(tAfter.texB), 'MB of textures (before', MB(tBefore.texB) + ')');
      assert.equal(n768(tAfter) - n768(tBefore), 1, 'exactly one more blurred picture is held for the train'); assert.ok(!tAfter.groups.some(g => /128x128/.test(g)), 'a 128 pixel cube picture is still held');
      // who carries which picture
      const carriers = await E.page.evaluate(() => {
        const sc = window.__L1G.ft.scene; sc.updateMatrixWorld(true); const wxd = window.__WXD;
        const inTrain = o => { const g = o.geometry; if (!g) return false; if (!g.boundingBox) g.computeBoundingBox(); const c = g.boundingBox.getCenter(new (sc.position.constructor)()).applyMatrix4(o.matrixWorld); return c.x >= -3 && c.x <= 3 && c.z >= -31.8 && c.z <= -12.6 && c.y >= -.3 && c.y <= 5; };
        const r = { hallInTrain: 0, trainOutside: 0, trainInTrain: 0, trainOnWorxDoor: 0, hallOutsideHall: 0, hallN: 0 };
        sc.traverse(o => { if (!o.isMesh) return; const it = inTrain(o); let w = false; for (let q = o; q; q = q.parent) if (q === wxd) w = true;
          for (const m of (Array.isArray(o.material) ? o.material : [o.material])) { if (!m || !m.envMap) continue;
            if (m.envMap.name === 'LAB1-reflect-hall') { r.hallN++; if (it) r.hallInTrain++; }
            if (m.envMap.name === 'LAB1-reflect-train') { if (it) r.trainInTrain++; else r.trainOutside++; if (w) r.trainOnWorxDoor++; } } });
        return r; });
      note('who carries which picture', JSON.stringify(carriers), 'train skipped as shared:', JSON.stringify(ts.sharedSkipped));
      assert.equal(carriers.hallInTrain, 0, 'a train mesh carries the hall picture'); assert.equal(carriers.trainOutside, 0, 'a mesh outside the train carries the train picture');
      assert.equal(carriers.trainOnWorxDoor, 0, 'a 3D WORX door mesh carries the train picture'); assert.ok(carriers.trainInTrain >= 5, 'meshes with the train picture: ' + carriers.trainInTrain);
      // on and off pictures from poses inside the train
      const tOut = {};
      for (const [name, ...p] of TRAIN_VIEWS) {
        await E.pose(p);
        if (!await E.page.evaluate(a => window.__gallery.canStand(a[0], a[1]), p)) note(name, 'canStand says no at', p[0], p[1]);
        const r = tOut[name] = {};
        for (const [tag, v] of [['off', 0], ['on', 1], ['off2', 0], ['on2', 1]]) {
          await set(v); await E.frames(4);
          if (tag === 'off' || tag === 'on') { r[tag] = await E.facts(); r[tag + 'Png'] = await E.page.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); }
          else r[tag + 'Png'] = await E.page.screenshot();
        }
        r.diff = await difference(E.page, r.offPng, r.onPng); r.noise = await difference(E.page, r.offPng, r.off2Png);
        const full = await diffStats(E.page, r.offPng, r.onPng), fullNoise = await diffStats(E.page, r.offPng, r.off2Png);
        fs.writeFileSync(path.join(SHOTS, `${name}-difference-x16.png`), full.pngBuf); r.full = { ...full, pngBuf: undefined }; r.fullNoise = { ...fullNoise, pngBuf: undefined };
        note(name, 'full size', full.w + 'x' + full.h, 'largest step on against off', full.max, 'of 255; pixels moved by 2 or more:', full.movedShare + '%, mean step there', full.movedMean, '; two offs: largest', fullNoise.max, 'moved', fullNoise.movedShare + '%');
        note(name, 'off', JSON.stringify(r.off), 'on', JSON.stringify(r.on), 'on against off differs by', r.diff, 'two offs differ by', r.noise);
        assert.equal(r.on.programs, r.off.programs, `${name}: shaders built because of the picture: ${r.off.programs} off, ${r.on.programs} on`);
        assert.ok(r.on.textures <= r.off.textures, `${name}: textures held grew with it on`);
        assert.ok(near(r.on.draws, r.off.draws, .02) && near(r.on.triangles, r.off.triangles, .02), `${name}: draws or triangles changed`);
      }
      await set(1);
      fs.writeFileSync(path.join(SHOTS, 'train-facts.json'), JSON.stringify({ stats: ts, carriers, held: { before: tBefore.texB, after: tAfter.texB }, views: Object.fromEntries(Object.entries(tOut).map(([k, r]) => [k, { diff: r.diff, noise: r.noise, full: r.full, fullNoise: r.fullNoise, off: r.off, on: r.on }])) }, null, 1));
      if (out['hall-spawn'].ms) assert.ok(out['hall-spawn'].ms.on <= out['hall-spawn'].ms.off * 1.25, `frame time ${out['hall-spawn'].ms.on} on against ${out['hall-spawn'].ms.off} off`);
      fs.writeFileSync(path.join(SHOTS, 'facts.json'), JSON.stringify({ stats: st, gaps, window35: win, offWindow35: LAB.window, cubeFacesSinceLoad: binds1, before: before.texB, after: after.texB, views: Object.fromEntries(Object.entries(out).map(([k, r]) => [k, { off: r.off, on: r.on, diff: r.diff, noise: r.noise, ms: r.ms }])) }, null, 1));
      assert.deepEqual(await E.page.evaluate(() => window.LAB1.errors), []);
      assert.equal(await E.page.evaluate(() => window.LAB1.features.reflect), 'on');
      assert.deepEqual(E.log.pageErrors, [], 'page errors with the feature on');
      assert.deepEqual(E.shaderErrors(), [], 'a shader did not build');
    } finally { await E.close(); }
  });
}

if (!ONLY || ONLY === 'attrain') {
  T('?at=train: the visitor is in the carriage at Enter: the hall capture runs first, then the train once; the door module may not have started and is left out of that one picture', async () => {
    const E = await open('lab1/index.html?reflect=1&camera=0&gun=0&mute=1&at=train');
    try {
      await E.enter();
      await E.page.waitForFunction(() => window.LAB1 && window.LAB1.reflect && window.LAB1.reflect.stats().train.state === 'done', null, { timeout: 600_000, polling: 500 });
      await E.frames(6);
      const st = await E.page.evaluate(() => window.LAB1.reflect.stats());
      note('?at=train: hall', JSON.stringify({ state: st.state, faces: st.faceRenders }), 'train', JSON.stringify({ ...st.train, marks: undefined }));
      assert.equal(st.faceRenders, 6); assert.equal(st.train.faceRenders, 6); assert.equal(st.train.captures, 1);
      note('door module started when the train capture began:', st.train.doorModuleStarted, '; faces taken with the door pieces hidden:', st.train.doorHiddenFaces || 0);
      if (!st.train.doorModuleStarted) assert.equal(st.train.doorHiddenFaces, 6, 'the door module was not started and its pieces were in the picture');
      else assert.ok(!st.train.doorHiddenFaces);
      const n = await E.page.evaluate(() => window.__cubeBinds.n); await E.frames(200);
      assert.equal(await E.page.evaluate(() => window.__cubeBinds.n), n, 'cube faces are still being drawn'); assert.equal(n, 12);
      // everything the door module's pieces were left visible again
      assert.equal(await E.page.evaluate(() => window.__WXD ? window.__WXD.visible : true), true);
      assert.deepEqual(await E.page.evaluate(() => window.LAB1.errors), []); assert.deepEqual(E.log.pageErrors, []); assert.deepEqual(E.shaderErrors(), []);
    } finally { await E.close(); }
  });
}

if (!ONLY) {
  T('phone profile: the feature stays off and builds nothing', async () => {
    const E = await open('lab1/index.html?camera=0&gun=0&mute=1', { mobile: true });
    try {
      await E.enter(); await E.page.waitForTimeout(8000); await E.frames(10);
      assert.equal(await E.page.evaluate(() => window.LAB1.features.reflect), 'off (phone)');
      assert.equal(await E.page.evaluate(() => 'reflect' in window.LAB1), false);
      assert.equal(await E.page.evaluate(() => window.__cubeBinds.n), 0, 'a cube picture was drawn on the phone profile');
      assert.deepEqual(E.log.pageErrors, []);
    } finally { await E.close(); }
  });

  T('phone profile with ?reflect=1: on at the small layout; what it holds', async () => {
    const E = await open('lab1/index.html?reflect=1&camera=0&gun=0&mute=1', { mobile: true, mem: true });
    try {
      const before = await E.held();
      await E.enter();
      await E.page.waitForFunction(() => window.LAB1 && window.LAB1.reflect && window.LAB1.reflect.stats().state === 'done', null, { timeout: 300_000, polling: 500 });
      await E.frames(6);
      const st = await E.page.evaluate(() => window.LAB1.reflect.stats()), after = await E.held();
      note('phone profile, ?reflect=1: stats', JSON.stringify(st), 'held after', JSON.stringify(after.groups.filter(g => /336x256/.test(g))), '(before', JSON.stringify(before.groups.filter(g => /336x256/.test(g))) + ')');
      assert.equal(st.size, 64); assert.equal(st.layout, 64); assert.equal(st.captures, 1);
      assert.equal(st.bytes, 336 * 256 * 8); assert.ok(st.bytes < 5 * 1048576, 'holds ' + MB(st.bytes) + ' MB');
      assert.ok(!after.groups.some(g => /64x64/.test(g)), 'the 64 pixel cube picture is still held');
      assert.deepEqual(E.log.pageErrors, []); assert.deepEqual(E.shaderErrors(), []);
      assert.deepEqual(await E.page.evaluate(() => window.LAB1.errors), []);
    } finally { await E.close(); }
  });
}
