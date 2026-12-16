// LAB.1 item 1, the camera finish (lab1/features/camera.js). Runs with `node tests/run.mjs --only=lab1`.
// Four pages, one browser at a time (about 25 minutes in software rendering):
//   1. the lab                         frame facts at the hall spawn and in the white gallery: draws, triangles, textures held, the picture
//   2. LAB.1 with ?camera=0            the finish's file is never asked for, nothing of it exists, and the frame facts match the lab's
//   3. LAB.1 with the finish on        no errors, no shader fails to build; fewer full-picture steps and no more textures held than with it off; frame time
//                                      on against off at the hall spawn and in the white gallery; on and off pictures of every room
//   4. LAB.1 on a phone profile        the finish stays off and builds nothing (it is off on phones unless the address asks for it)
// "Off" inside page 3 is LAB1.camera.set('strength', 0): every frame then goes through the lab's own steps, untouched.
// LAB1_CAMERA_ONLY=on runs page 3 alone (with TEST_DPR=2 LAB1_NO_TIMING=1 for pictures Slain will look at). LAB1_SHOTS=<folder> says where the pictures go.
// Headless Chromium with software rendering: frame times are relative only, and nothing here is Safari or an iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { difference } from './lib/pixels.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.LAB1_SHOTS || path.join(root, 'tests/.out/lab1-camera');
const ONLY = process.env.LAB1_CAMERA_ONLY || '';
fs.mkdirSync(SHOTS, { recursive: true });
// x, z, yaw, pitch as setPose takes them
const SPAWN = [-1.6, 10.3, -.16, -.03], WHITE = [0, -50, 0, 0];
const ROOMS = [['hall-spawn', ...SPAWN], ['facing-the-train', 0, -4, 0, 0], ['inside-the-train', 0, -20, 0, 0], ['white-gallery', ...WHITE], ['waterfalls', 5, -62, 2.6, -.45], ['desert', 17, 7.2, -Math.PI / 2, .1]];
// The lake outside the train's windows takes about half a minute to come up to its full brightness after arriving, and the glow follows it:
// on and off pictures taken sooner differ because of the lake, not the finish.
const SETTLE_MS = { 'inside-the-train': 30_000 };
const T = (name, fn) => test(`lab1 camera: ${name}`, { timeout: 1_800_000 }, fn);
const note = (...a) => console.log('NOTE [lab1-camera]', ...a);
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];

let srv, live = [];
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); });
test.after(async () => { for (const b of live) await b.close().catch(() => {}); await srv?.close(); });

async function open(url, { mobile = false, enter = true } = {}) {
  const asked = [];
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url, mobile, films: false, lock: false, label: 'lab1-camera', onPage: p => p.on('request', r => asked.push(r.url())) });
  const { page } = env;
  live.push(env.browser);
  const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  if (enter) {
    if (mobile) await page.tap('#enter'); else await page.click('#enter');
    await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
    await page.evaluate(() => window.__gallery.setQuality(1));   // Medium, and the page stops changing the level by itself
    if (!mobile) await page.keyboard.press('KeyH');              // the on-screen help is hidden for the pictures
    await frames(4);
  }
  const pose = async p => { await page.evaluate(a => window.__gallery.setPose(...a), p); await frames(4); await page.waitForTimeout(1200); };
  // what one frame takes: draws and triangles of every step of the frame (a mean of six frames), textures and shader programs held
  const facts = () => page.evaluate(async () => {
    const i = window.__gallery.renderer.info, raf = () => new Promise(r => requestAnimationFrame(r));
    await raf(); i.autoReset = false; i.reset(); for (let k = 0; k < 6; k++) await raf();   // six frames: the doorway picture is drawn every second frame, the films' every third
    const o = { draws: Math.round(i.render.calls / 6), triangles: Math.round(i.render.triangles / 6), textures: i.memory.textures, programs: i.programs.length };
    i.autoReset = true; return o;
  });
  // full-picture steps per frame: every draw of a single flat sheet (glow, tone curve, grade, smoothing...), a mean of six frames
  const sheets = () => page.evaluate(async () => {
    const r = window.__gallery.renderer, own = Object.prototype.hasOwnProperty.call(r, 'render'), was = r.render, raf = () => new Promise(q => requestAnimationFrame(q));
    let n = 0; r.render = function (s, c) { if (s && s.isMesh) n++; return was.call(this, s, c); };
    await raf(); n = 0; for (let k = 0; k < 6; k++) await raf();
    if (own) r.render = was; else delete r.render;
    return +(n / 6).toFixed(1);
  });
  const frameMs = n => page.evaluate(n => new Promise(r => { const t = []; let l = 0; const f = x => { if (l) t.push(x - l); l = x; t.length >= n ? r(t) : requestAnimationFrame(f); }; requestAnimationFrame(f); }), n);
  // The lab's door module starts in steps and loads things for minutes after Enter (the lab alone goes from 202 to 299 textures and 398 to 447
  // shader programs between 100 s and 200 s), so counts compared with another page's are taken once they stop moving: the door module is
  // there and two samples 10 s apart agree on textures and programs.
  const settle = async () => {
    await page.waitForFunction(() => !!window.__WX, null, { timeout: 600_000, polling: 1000 });
    let last = '', same = false;
    for (let i = 0; i < 60 && !same; i++) { await page.waitForTimeout(10_000); const f = await facts(); const now = f.textures + '/' + f.programs; same = now === last; last = now; }
    assert.ok(same, 'the page never settled: ' + last);
  };
  const close = async () => { await env.browser.close().catch(() => {}); live = live.filter(b => b !== env.browser); };
  // a shader that fails to build is a console error, not a page error
  const shaderErrors = () => env.log.console.filter(c => /Shader Error|program not valid/.test(c));
  return { ...env, asked, frames, pose, settle, facts, sheets, frameMs, close, shaderErrors };
}
const near = (a, b, tol) => Math.abs(a - b) <= Math.max(2, tol * Math.max(a, b));

const LAB = {};   // the lab's facts and pictures, for page 2
if (!ONLY) {
  T('the lab: frame facts at the hall spawn and in the white gallery (the reference)', async () => {
    const E = await open('lab/index.html?mute=1');
    try {
      for (const [k, p] of [['hall', SPAWN], ['white', WHITE]]) { await E.pose(p); await E.settle(); LAB[k] = { facts: await E.facts(), png: await E.page.screenshot() }; note('lab', k, JSON.stringify(LAB[k].facts)); }
      assert.deepEqual(E.log.pageErrors, []);
    } finally { await E.close(); }
  });

  T('switch off (?camera=0): its file is never asked for, nothing is built, and the frame facts match the lab', async () => {
    assert.ok(LAB.hall && LAB.white, 'the lab page did not give its facts');
    const E = await open('lab1/index.html?camera=0&gun=0&mute=1');
    try {
      assert.equal(await E.page.evaluate(() => window.LAB1.features.camera), 'off');
      assert.equal(await E.page.evaluate(() => 'camera' in window.LAB1), false, 'LAB1.camera exists with the switch off');
      for (const [k, p] of [['hall', SPAWN], ['white', WHITE]]) {
        await E.pose(p); await E.settle();
        const f = await E.facts(), d = await difference(E.page, await E.page.screenshot(), LAB[k].png);
        note('camera=0', k, JSON.stringify(f), 'picture differs from the lab by', d, 'of 255');
        (LAB.table ||= {})[k] = { lab: LAB[k].facts, off: f, pictureDiff: d }; fs.writeFileSync(path.join(SHOTS, 'lab-against-off.json'), JSON.stringify(LAB.table, null, 1));
        for (const n of ['draws', 'triangles', 'textures', 'programs']) assert.ok(near(f[n], LAB[k].facts[n], .02), `${k}: ${n} ${f[n]} with the switch off, ${LAB[k].facts[n]} in the lab`);
        assert.ok(d < 4, `${k}: the picture with the switch off differs from the lab's by ${d} of 255`);
      }
      assert.deepEqual(E.asked.filter(u => /features\/camera\.js/.test(u)), [], 'camera.js was fetched with the switch off');
      assert.deepEqual(E.asked.filter(u => /three(\.module)?(\.min)?\.js|\/three@/.test(u) && !/lab\/worx|jsdelivr/.test(u)), [], 'a second three.js was asked for');
      assert.deepEqual(E.log.pageErrors, []);
    } finally { await E.close(); }
  });
}

if (!ONLY || ONLY === 'on') {
  T('switch on: no errors, fewer full-picture steps and no more textures than off, frame time on against off, on and off pictures of every room', async () => {
    const E = await open('lab1/index.html?camera=1&gun=0&mute=1');
    try {
      await E.page.waitForFunction(() => window.LAB1 && window.LAB1.camera, null, { timeout: 120_000 });
      const set = v => E.page.evaluate(v => { window.LAB1.camera.set('strength', v); }, v);
      const out = {};
      for (const [name, ...p] of ROOMS) {
        await E.pose(p);
        assert.ok(await E.page.evaluate(a => window.__gallery.canStand(a[0], a[1]), p), `${name}: cannot stand at ${p[0]}, ${p[1]}`);
        if (SETTLE_MS[name]) await E.page.waitForTimeout(SETTLE_MS[name]);
        const r = out[name] = {};
        for (const [tag, v] of [['off', 0], ['on', 1]]) {
          await set(v); await E.frames(4);
          r[tag] = { ...await E.facts(), sheets: await E.sheets() };
          r[tag + 'Png'] = await E.page.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) });
        }
        r.diff = await difference(E.page, r.offPng, r.onPng);
        // frame time, three rounds of off then on at the same pose, the middle value of each
        if (!process.env.LAB1_NO_TIMING && (name === 'hall-spawn' || name === 'white-gallery')) {
          const t = { off: [], on: [] };
          for (let k = 0; k < 3; k++) for (const [tag, v] of [['off', 0], ['on', 1]]) { await set(v); await E.frames(3); t[tag].push(...await E.frameMs(8)); }
          r.ms = { off: Math.round(med(t.off)), on: Math.round(med(t.on)) };
          await set(1);
        }
        note(name, 'off', JSON.stringify(r.off), 'on', JSON.stringify(r.on), 'pictures differ by', r.diff, r.ms ? 'frame ms off ' + r.ms.off + ' on ' + r.ms.on : '');
      }
      const stats = await E.page.evaluate(() => window.LAB1.camera.stats());
      note('finish buffers', JSON.stringify(stats), 'viewport', JSON.stringify(E.page.viewportSize()), 'dpr', process.env.TEST_DPR || 1);
      fs.writeFileSync(path.join(SHOTS, 'facts.json'), JSON.stringify({ stats, rooms: Object.fromEntries(Object.entries(out).map(([k, r]) => [k, { off: r.off, on: r.on, diff: r.diff, ms: r.ms }])) }, null, 1));
      assert.deepEqual(await E.page.evaluate(() => window.LAB1.errors), []);
      assert.equal(await E.page.evaluate(() => window.LAB1.features.camera), 'on');
      assert.deepEqual(E.log.pageErrors, [], 'page errors with the finish on');
      assert.deepEqual(E.shaderErrors(), [], 'a shader did not build');
      assert.equal(stats.chains, 2, 'the finish is not in both worlds\' picture chains');
      assert.ok(stats.bufferBytes < 8e6, `the finish's own buffers hold ${stats.bufferBytes} bytes`);
      for (const [name, r] of Object.entries(out)) {
        assert.ok(r.diff > .15, `${name}: on and off pictures are the same (${r.diff})`);
        assert.ok(r.diff < 30, `${name}: on is a different picture altogether (${r.diff} of 255)`);
        assert.ok(r.on.sheets < r.off.sheets, `${name}: ${r.on.sheets} full-picture steps a frame with the finish on, ${r.off.sheets} off`);
        assert.ok(r.on.textures <= r.off.textures, `${name}: ${r.on.textures} textures held with the finish on, ${r.off.textures} off`);
      }
      // software rendering and a whole-frame clock: the finish must not be slower than the lab's steps beyond the clock's noise
      if (!process.env.LAB1_NO_TIMING) for (const k of ['hall-spawn', 'white-gallery']) assert.ok(out[k].ms.on <= out[k].ms.off * 1.1 + 20, `${k}: frame ${out[k].ms.on} ms with the finish on, ${out[k].ms.off} ms off`);
    } finally { await E.close(); }
  });
}

if (!ONLY) {
  T('phone profile: the finish stays off and builds nothing', async () => {
    const E = await open('lab1/index.html?gun=0&mute=1', { mobile: true, enter: false });
    try {
      await E.page.waitForFunction(() => window.LAB1 && window.LAB1.features.camera !== 'on', null, { timeout: 120_000 });
      assert.equal(await E.page.evaluate(() => window.LAB1.features.camera), 'off (phone)');
      assert.equal(await E.page.evaluate(() => 'camera' in window.LAB1), false);
      await E.frames(3);
      assert.deepEqual(E.log.pageErrors, []);
      assert.deepEqual(E.shaderErrors(), []);
    } finally { await E.close(); }
  });
}
