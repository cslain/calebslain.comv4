// LAB.1 item 7, bounced light computed ahead (lab1/features/bounce.js, the bake tool in lab1/features/bake/). Runs with
// `node tests/run.mjs --only=lab1` (its own port). Four pages, one browser at a time (about 25 minutes in software rendering):
//   1. the lab                         frame facts at the hall spawn (the reference)
//   2. LAB.1 with ?bounce=0            its files are never asked for, nothing of it exists, the room is never drawn for measuring, facts match the lab's
//   3. LAB.1 with the feature on       no errors; the light is measured once by itself (1,350 tiny drawings, none after, over 200 frames);
//                                      no step over its budget; what it holds; the hall's shaders are swapped, not added; nothing outside
//                                      the hall is patched; on and off pictures of four views with the mean brightness of each (on must stay
//                                      within BAND of off) and the draws (no more with it on); rebake() measures once more; a moved hall dial
//                                      measures once more by itself; frame time on against off (off = every material handed back)
//   4. LAB.1 on a phone profile        stays off and builds nothing
// "Off" for the pictures inside page 3 is LAB1.bounce.set('strength', 0): the shaders add nothing.
// A software-drawn frame takes a second or more here, so page 3 gives the measuring 300 ms a frame (?bounce.budget=300) where a visitor's
// browser gets 4; the budget check is relative to whatever was given.
// LAB1_BOUNCE_ONLY=on runs page 3 alone (with TEST_DPR=2 LAB1_NO_TIMING=1 for pictures Slain will look at). LAB1_SHOTS=<folder> says where pictures go.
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
const SHOTS = process.env.LAB1_SHOTS || path.join(root, 'tests/.out/lab1-bounce');
const ONLY = process.env.LAB1_BOUNCE_ONLY || '';
fs.mkdirSync(SHOTS, { recursive: true });
const SPAWN = [-1.6, 10.3, -.16, -.03];
const BAND = 0.04;      // mean brightness with it on stays within this share of off, at every view
const BUDGET = +process.env.LAB1_BOUNCE_BUDGET || 300;     // ms a frame given to the measuring on this machine
// name, x, z, yaw, pitch as setPose takes them, then the eye height (null = the visitor's own). The table's underside cannot be seen from
// standing or crouching height, so that view lowers the eye to 0.4 m.
const VIEWS = [['hall-spawn', ...SPAWN, null], ['under-table', -1.5, 8.5, -.62, .08, .4], ['wainscot-by-carpet', -3.2, 2.0, Math.PI / 2, -.3, null], ['cornice-under-skylight', 0, 6, 0, .55, null]];
const T = (name, fn) => test(`lab1 bounce: ${name}`, { timeout: 2_400_000 }, fn);
const note = (...a) => console.log('NOTE [lab1-bounce]', ...a);
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];

let srv, live = [];
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); });
test.after(async () => { for (const b of live) await b.close().catch(() => {}); await srv?.close(); });

async function open(url, { mobile = false, mem = false } = {}) {
  const asked = [];
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url, mobile, films: false, lock: false, label: 'lab1-bounce',
    onPage: p => { p.on('request', r => asked.push(r.url())); if (mem) p.addInitScript({ path: path.join(root, 'tests/lib/gpumem.js') });
      p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, l = P.linkProgram; window.__links = 0; P.linkProgram = function (x) { window.__links++; return l.call(this, x); }; }); } });
  const { page } = env;
  live.push(env.browser);
  const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  // count every drawing of the room made for measuring (a square 90 degree camera that is not the page's own), from before Enter on;
  // and let a test lower the eye (window.__eyeY) for the view under the table
  await page.evaluate(() => {
    const G = window.__L1G, r = window.__gallery.renderer, was = r.render, c = window.__probeDraws = { n: 0 };
    r.render = function (s, cam) {
      if (G && cam === G.ft.camera && window.__eyeY != null) { cam.position.y = window.__eyeY; cam.updateMatrixWorld(true); }
      if (cam && cam.isPerspectiveCamera && cam.fov === 90 && cam.aspect === 1 && !cam.parent) c.n++;
      return was.call(this, s, cam);
    };
  });
  const enter = async () => {
    if (mobile) await page.tap('#enter'); else await page.click('#enter');
    await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
    await page.evaluate(() => { window.__enterAt = performance.now(); window.__gallery.setQuality(1); });   // Medium, and the page stops changing the level by itself
    if (!mobile) await page.keyboard.press('KeyH');              // the on-screen help is hidden for the pictures
    await frames(4);
  };
  const pose = async p => { await page.evaluate(a => { window.__eyeY = a[4] == null ? null : a[4]; window.__gallery.setPose(a[0], a[1], a[2], a[3]); }, p); await frames(4); await page.waitForTimeout(1200); };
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
  const held = () => page.evaluate(() => { const r = window.__MEM.report(); return { texB: r.texB, groups: r.groups.map(g => `${g.label} x${g.n} ${g.b}`) }; });
  // mean brightness of a picture (0 to 255), and its mean red, green and blue
  const light = png => page.evaluate(async b64 => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(320, 180), g = c.getContext('2d');
    g.drawImage(img, 0, 0, 320, 180); const d = g.getImageData(0, 0, 320, 180).data; let s = 0, r = 0, gg = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { s += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; return { mean: +(s / n).toFixed(2), rgb: [+(r / n).toFixed(1), +(gg / n).toFixed(1), +(b / n).toFixed(1)] };
  }, png.toString('base64'));
  const stats = () => page.evaluate(() => { const s = window.LAB1.bounce.stats(); delete s.marks; return s; });
  const waitState = (want, ms = 900_000) => page.waitForFunction(w => window.LAB1 && window.LAB1.bounce && window.LAB1.bounce.stats().state === w, want, { timeout: ms, polling: 500 });
  return { ...env, asked, frames, enter, pose, settle: settleFacts, facts, frameMs, close, shaderErrors, held, light, stats, waitState };
}
const near = (a, b, tol) => Math.abs(a - b) <= Math.max(2, tol * Math.max(a, b));
const OTHERS = 'camera=0&gun=0&reflect=0&mute=1';

const LAB = {};
if (!ONLY) {
  T('the lab: frame facts at the hall spawn (the reference)', async () => {
    const E = await open('lab/index.html?mute=1');
    try {
      await E.enter(); await E.pose(SPAWN); await E.settle(); LAB.facts = await E.facts(); LAB.png = await E.page.screenshot(); note('lab', JSON.stringify(LAB.facts));
      assert.deepEqual(E.log.pageErrors, []);
    } finally { await E.close(); }
  });

  T('switch off (?bounce=0): its files are never asked for, nothing is built, the room is never drawn for measuring, and the frame facts match the lab', async () => {
    assert.ok(LAB.facts, 'the lab page did not give its facts');
    const E = await open('lab1/index.html?bounce=0&' + OTHERS);
    try {
      await E.enter(); await E.pose(SPAWN);
      assert.equal(await E.page.evaluate(() => window.LAB1.features.bounce), 'off');
      assert.equal(await E.page.evaluate(() => 'bounce' in window.LAB1), false, 'LAB1.bounce exists with the switch off');
      await E.page.waitForTimeout(38000); await E.frames(10);   // longer than the feature's own wait (3 s) and its 25 s limit
      await E.settle();
      const f = await E.facts(), d = await difference(E.page, await E.page.screenshot(), LAB.png);
      note('bounce=0', JSON.stringify(f), 'picture differs from the lab by', d, 'of 255');
      for (const n of ['draws', 'triangles', 'textures', 'programs']) assert.ok(near(f[n], LAB.facts[n], .02), `${n} ${f[n]} with the switch off, ${LAB.facts[n]} in the lab`);
      assert.ok(d < 4, `the picture with the switch off differs from the lab's by ${d} of 255`);
      assert.equal(await E.page.evaluate(() => window.__probeDraws.n), 0, 'the room was drawn for measuring with the switch off');
      assert.deepEqual(E.asked.filter(u => /features\/bounce\.js|features\/bake\//.test(u)), [], 'the bounce files were fetched with the switch off');
      assert.deepEqual(E.asked.filter(u => /three(\.module)?(\.min)?\.js|\/three@/.test(u) && !/lab\/worx|jsdelivr/.test(u)), [], 'a second three.js was asked for');
      assert.deepEqual(E.log.pageErrors, []);
    } finally { await E.close(); }
  });
}

if (!ONLY || ONLY === 'on' || ONLY === 'shots') {
  T('switch on: no errors, measured once, budget kept, memory, shaders swapped not added, pictures and brightness, rebake, dial, frame time', async () => {
    const E = await open(`lab1/index.html?bounce=1&bounce.budget=${BUDGET}&` + OTHERS, { mem: true });
    try {
      const before = await E.held();
      await E.enter(); await E.pose(SPAWN);
      const t0 = Date.now(), links0 = await E.page.evaluate(() => window.__links);
      await E.waitState('done');
      const secs = +((Date.now() - t0) / 1000).toFixed(1);
      await E.page.waitForTimeout(1500); await E.frames(6);
      const st = await E.stats(), links1 = await E.page.evaluate(() => window.__links);
      note('measured and applied', secs, 's after Enter; stats', JSON.stringify(st));
      const early = async () => {
      // measured once: 225 points, six drawings each, and it finished by itself
      assert.equal(st.bakes, 1); assert.equal(st.points, 225); assert.equal(st.capture.faces, 1350, 'drawings made: ' + st.capture.faces);
      assert.equal(await E.page.evaluate(() => window.__probeDraws.n), 1350, 'the room was drawn for measuring a different number of times than the feature says');
      // no step over its budget: a step stops starting drawings once the budget is used, so it can run over by one drawing at most
      note('worst measuring step', st.capture.worstStep, 'ms with a budget of', BUDGET, '; slowest single drawing', st.capture.worstFace, 'ms; steps', st.capture.steps, '; measuring time in all', st.capture.ms, 'ms over', st.capture.frames, 'frames');
      assert.ok(st.capture.worstStep <= BUDGET + st.capture.worstFace + 5, `a measuring step took ${st.capture.worstStep} ms (budget ${BUDGET}, slowest drawing ${st.capture.worstFace})`);
      assert.ok(st.capture.steps >= 2, 'the measuring was not spread over frames');
      // what it holds: one 3D picture of 30 x 5 x 9, half float (10.8 KB); the tiny picture it measured with is freed
      after = await E.held();
      note('textures held before', before.texB, 'bytes, after', after.texB, '(the page itself is still loading pictures); 3D pictures:', JSON.stringify(after.groups.filter(g => /3d/.test(g))), '; the feature says', st.bytes);
      assert.equal(st.bytes, 6 * 5 * 5 * 9 * 8);
      assert.ok(after.groups.some(g => /3d texture/.test(g) && / x1 10800$/.test(g)) || after.groups.some(g => /3d/.test(g)), '3D picture not seen by the memory counter: ' + JSON.stringify(after.groups.filter(g => /3d|16x16/.test(g))));
      assert.ok(!after.groups.some(g => /render-target texture 16x16/.test(g)), 'the 16 pixel measuring picture is still held');
      // shaders: built on copies, then the materials switch and let the old ones go. Not more held than before, and none built by the switch itself
      note('materials patched', st.patched, 'of', st.materials, '(left alone because other rooms use them:', st.sharedSkipped + ')', '; shaders held at start', st.programsAtStart, 'with the copies', st.programsCompiled, 'after the switch', st.programsDone, 'now', st.programsNow, '; shader builds while it ran', links1 - links0);
      assert.ok(st.materials >= 20 && st.patched === st.materials && st.swapped === st.materials, `materials: ${st.patched} patched, ${st.swapped} switched, of ${st.materials}`);
      assert.ok(st.programsNow <= st.programsAtStart + 2, `shaders held grew from ${st.programsAtStart} to ${st.programsNow}`);
      assert.ok(links1 - links0 <= (st.programsCompiled - st.programsAtStart) + 2, `shaders were built twice: ${links1 - links0} builds for ${st.programsCompiled - st.programsAtStart} new shaders`);
      // nothing outside the hall is patched
      outside = await E.page.evaluate(tag => { const sc = window.__L1G.ft.scene; let n = 0, inside = 0; sc.updateMatrixWorld(true); sc.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.boundingBox) return; const b = o.geometry.boundingBox, e = o.matrixWorld.elements, x = (b.min.x + b.max.x) / 2, y = (b.min.y + b.max.y) / 2, z = (b.min.z + b.max.z) / 2;
        const X = e[0] * x + e[4] * y + e[8] * z + e[12], Z = e[2] * x + e[6] * y + e[10] * z + e[14], out = Math.abs(X) > 6.35 || Z < -12.7 || Z > 12.25;
        for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && m.customProgramCacheKey && String(m.customProgramCacheKey()).includes(tag)) { if (out) n++; else inside++; } }); return { n, inside }; }, st.tag);
      note('meshes whose material reads the bounce: inside the hall', outside.inside, ', outside', outside.n);
      assert.equal(outside.n, 0, 'a mesh outside the hall has a patched material'); assert.ok(outside.inside > 30);
      // drawn once: nothing more over 200 frames
      await E.frames(200);
      assert.equal(await E.page.evaluate(() => window.__probeDraws.n), 1350, 'the room is still being drawn for measuring'); assert.equal((await E.stats()).bakes, 1);
      };
      let outside = null, after = null;
      if (ONLY === 'shots') await early().catch(e => note('CHECK FAILED (pictures mode carries on):', e.message)); else await early();

      // pictures, brightness, draws: on against off at the same pose
      const set = v => E.page.evaluate(v => { window.LAB1.bounce.set('strength', v); }, v);
      const out = {};
      for (const [name, ...p] of VIEWS) {
        await E.pose(p);
        const r = out[name] = {};
        for (const [tag, v] of [['off', 0], ['on', 1], ['off2', 0]]) {   // off twice: how much two pictures of the same thing differ by (grain, jitter)
          await set(v); await E.frames(4);
          if (tag !== 'off2') r[tag] = await E.facts();
          r[tag + 'Png'] = await E.page.screenshot(tag === 'off2' ? {} : { path: path.join(SHOTS, `${name}-${tag}.png`) });
        }
        r.diff = await difference(E.page, r.offPng, r.onPng); r.noise = await difference(E.page, r.offPng, r.off2Png);
        r.lOff = await E.light(r.offPng); r.lOn = await E.light(r.onPng); r.ratio = +(r.lOn.mean / r.lOff.mean).toFixed(4);
        note(name, 'off', JSON.stringify(r.off), 'on', JSON.stringify(r.on), '; picture differs on against off by', r.diff, 'of 255 (two offs differ by', r.noise + ')', '; mean brightness off', r.lOff.mean, 'on', r.lOn.mean, 'ratio', r.ratio, '; mean red green blue off', JSON.stringify(r.lOff.rgb), 'on', JSON.stringify(r.lOn.rgb));
        assert.ok(r.on.draws <= r.off.draws + 2 && near(r.on.triangles, r.off.triangles, .02), `${name}: draws ${r.off.draws} off, ${r.on.draws} on`);
        assert.equal(r.on.programs, r.off.programs, `${name}: shaders ${r.off.programs} off, ${r.on.programs} on`);
        assert.ok(r.on.textures <= r.off.textures, `${name}: textures held grew with it on`);
        if (ONLY !== 'shots') assert.ok(Math.abs(r.ratio - 1) <= BAND, `${name}: mean brightness changed by ${((r.ratio - 1) * 100).toFixed(1)}% (allowed ${BAND * 100}%)`);
      }
      assert.ok(Object.values(out).some(r => r.diff > r.noise + .15), 'no view shows a difference above the noise: ' + JSON.stringify(Object.entries(out).map(([k, r]) => [k, r.diff, r.noise])));
      await set(1); await E.pose(SPAWN);
      if (ONLY === 'shots') {   // pictures and their numbers only
        const low = await E.page.evaluate(() => { const sc = window.__L1G.ft.scene, out = []; sc.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry || !o.geometry.boundingBox) return; const b = o.geometry.boundingBox, e = o.matrixWorld.elements, P = (x, y, z) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
          const a = P(b.min.x, b.min.y, b.min.z), z = P(b.max.x, b.max.y, b.max.z), lo = a.map((v, i) => Math.min(v, z[i])), hi = a.map((v, i) => Math.max(v, z[i]));
          if (Math.abs(lo[0]) < 6.3 && lo[2] > -12.7 && hi[2] < 12.25 && lo[1] > .2 && lo[1] < 1.1 && (hi[0] - lo[0]) * (hi[2] - lo[2]) > .25) out.push([o.name || (o.parent && o.parent.name) || '', ...lo.map(v => +v.toFixed(2)), ...hi.map(v => +v.toFixed(2))]); }); return out.slice(0, 80); });
        fs.writeFileSync(path.join(SHOTS, 'facts.json'), JSON.stringify({ stats: st, secs, outside, band: BAND, low,
          views: Object.fromEntries(Object.entries(out).map(([k, r]) => [k, { off: r.off, on: r.on, diff: r.diff, noise: r.noise, meanOff: r.lOff, meanOn: r.lOn, ratio: r.ratio }])) }, null, 1));
        return;
      }

      // rebake(): measures once more, into the same picture, no shader built
      const links2 = await E.page.evaluate(() => window.__links), texBefore = (await E.facts()).textures;
      assert.equal(await E.page.evaluate(() => window.LAB1.bounce.rebake()), true);
      await E.page.waitForFunction(() => window.LAB1.bounce.stats().bakes === 2 && window.LAB1.bounce.stats().state === 'done', null, { timeout: 900_000, polling: 500 });
      await E.frames(20);
      const st2 = await E.stats();
      note('rebake: drawings', await E.page.evaluate(() => window.__probeDraws.n), 'bakes', st2.bakes, 'shader builds', await E.page.evaluate(() => window.__links) - links2, 'sides', JSON.stringify(st2.sides), 'first time', JSON.stringify(st.sides));
      assert.equal(await E.page.evaluate(() => window.__probeDraws.n), 2700); assert.equal(st2.bakes, 2);
      assert.equal(await E.page.evaluate(() => window.__links), links2, 'a shader was built by the rebake');
      assert.ok((await E.facts()).textures <= texBefore, 'the rebake holds more pictures');
      for (let d = 0; d < 6; d++) for (let c = 0; c < 3; c++) assert.ok(Math.abs(st2.sides[d][c] - st.sides[d][c]) <= .02 + .1 * st.sides[d][c], `the second measurement differs from the first (side ${d}, colour ${c}: ${st.sides[d][c]} then ${st2.sides[d][c]}): the bounce was not left out of its own measuring`);

      // a hall dial moves and rests: one more measurement by itself, and the numbers follow the dial (key light up by half: more light from every side)
      await E.page.evaluate(() => { const h = window.__WXH; window.__dial0 = h.TA.hallLights[0]; h.TA.hallLights[0] = window.__dial0 * 1.5; h.tune(); });
      await E.page.waitForFunction(() => window.LAB1.bounce.stats().bakes === 3 && window.LAB1.bounce.stats().state === 'done', null, { timeout: 900_000, polling: 500 });
      const st3 = await E.stats();
      note('after the Key light dial went from', await E.page.evaluate(() => window.__dial0), 'to half as much again: bakes', st3.bakes, 'by the dial', st3.dialRebakes, 'sides', JSON.stringify(st3.sides));
      assert.equal(st3.dialRebakes, 1); assert.ok(st3.sides[3][1] > st2.sides[3][1] * 1.05, `the light from below did not rise with the key light (${st2.sides[3][1]} to ${st3.sides[3][1]})`);
      await E.page.evaluate(() => { const h = window.__WXH; h.TA.hallLights[0] = window.__dial0; h.tune(); });
      await E.page.waitForFunction(() => window.LAB1.bounce.stats().bakes === 4 && window.LAB1.bounce.stats().state === 'done', null, { timeout: 900_000, polling: 500 });
      await E.frames(100);
      assert.equal((await E.stats()).bakes, 4, 'it keeps measuring after the dial has rested');

      // frame time: on, then every material handed back (the true off, shaders without the lookups)
      let ms = null;
      if (!process.env.LAB1_NO_TIMING) {
        await E.pose(SPAWN); await E.frames(6);
        const on = await E.frameMs(24);
        assert.equal(await E.page.evaluate(() => window.LAB1.bounce.remove()), true);
        await E.frames(12);
        const off = await E.frameMs(24);
        ms = { on: Math.round(med(on)), off: Math.round(med(off)) };
        note('frame ms at the hall spawn: on', ms.on, 'off (materials handed back)', ms.off, '; shaders held after handing back', (await E.facts()).programs);
        assert.ok(ms.on <= ms.off * 1.25, `frame time ${ms.on} on against ${ms.off} off`);
      }
      fs.writeFileSync(path.join(SHOTS, 'facts.json'), JSON.stringify({ stats: st, afterRebake: st2.sides, afterDial: st3.sides, secs, texturesBefore: before.texB, texturesAfter: after.texB, shaderBuilds: links1 - links0, outside, ms, band: BAND,
        views: Object.fromEntries(Object.entries(out).map(([k, r]) => [k, { off: r.off, on: r.on, diff: r.diff, noise: r.noise, meanOff: r.lOff, meanOn: r.lOn, ratio: r.ratio }])) }, null, 1));
      assert.deepEqual(await E.page.evaluate(() => window.LAB1.errors), []);
      assert.equal(await E.page.evaluate(() => window.LAB1.features.bounce), 'on');
      assert.deepEqual(E.log.pageErrors, [], 'page errors with the feature on');
      assert.deepEqual(E.shaderErrors(), [], 'a shader did not build');
    } finally { await E.close(); }
  });
}

if (!ONLY) {
  T('phone profile: the feature stays off and builds nothing', async () => {
    const E = await open('lab1/index.html?camera=0&gun=0&mute=1', { mobile: true });
    try {
      await E.enter(); await E.page.waitForTimeout(8000); await E.frames(10);
      assert.equal(await E.page.evaluate(() => window.LAB1.features.bounce), 'off (phone)');
      assert.equal(await E.page.evaluate(() => 'bounce' in window.LAB1), false);
      assert.equal(await E.page.evaluate(() => window.__probeDraws.n), 0, 'the room was drawn for measuring on the phone profile');
      assert.deepEqual(E.log.pageErrors, []);
    } finally { await E.close(); }
  });
}
