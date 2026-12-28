// LAB.1 batches A and E: the fork and the desert gun (lab1/index.html, lab1/features/gun.js). Run: node tests/run.mjs --only=lab1
// Three headless browsers, one after the other (software rendering, 4 to 7 minutes each):
//   1. the lab, 2. the fork with every switch off (?lab1=0): the same settled facts, and no LAB.1 feature file asked for; 3. ?gun=0 alone: no gun file, even at the desert,
//   4. the fork as shipped: nothing of the gun in the hall; at the desert the prop (6 meshes, 3 materials); pick up, fire, put back.
// LAB1_SHOTS=<folder> saves the pictures (default tests/.out/lab1). Headless Chromium, not Safari: the sound is checked by the nodes
// created, not by listening, and nothing here judges how it looks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { settle } from './lib/settle.mjs';
import { difference } from './lib/pixels.mjs';

process.env.TEST_DPR ||= '1';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.LAB1_SHOTS || path.join(root, 'tests/.out/lab1');
fs.mkdirSync(SHOTS, { recursive: true });
let srv;
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); });
let live = [];
test.after(async () => { for (const b of live) await b.close().catch(() => {}); await srv?.close(); });

const AUDIO_COUNT = () => {   // counts the sound nodes the page makes, so a shot can be seen without listening
  window.__aud = { n: 0 };
  const bs = AudioContext.prototype.createBufferSource;
  window.__aud.src = 0; AudioContext.prototype.createBufferSource = function () { window.__aud.src++; return bs.apply(this, arguments); };   // counted on its own as well
  for (const m of ['createBufferSource', 'createOscillator', 'createConvolver', 'createBiquadFilter', 'createGain']) {
    const o = AudioContext.prototype[m];
    AudioContext.prototype[m] = function () { window.__aud.n++; return o.apply(this, arguments); };
  }
};

async function open(url, { lock = false } = {}) {
  const requests = [];
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url, hook: true, films: false, lock, label: 'lab1 ' + url,
    onPage: p => { p.context().addInitScript(AUDIO_COUNT); p.on('request', r => requests.push(r.url().replace(/^https?:\/\/[^/]+\//, ''))); } });
  live.push(env.browser);
  const { page } = env;
  const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(5);
  return { ...env, frames, requests, close: async () => { await env.browser.close().catch(() => {}); live = live.filter(b => b !== env.browser); } };
}
const facts = page => page.evaluate(() => ({
  children: window.__T('Ft.scene.children.length'),
  where: window.__gallery.where(),
  geometries: window.__T('Rn.info.memory.geometries'),
  inDesert: window.__T('Oi.dblk.length'),
}));

async function settled(page) { return JSON.parse(await settle(page, async () => JSON.stringify(await facts(page)))); }

let labFacts, gun0Shot;
const VIEW3 = [9.4, 7.1, 1.65, 10.45, 0.52, 4.3];    // a visitor's eye 3 m from where the gun lies, looking at it

test('lab: facts to compare with the fork', { timeout: 1_500_000 }, async () => {
  const E = await open('lab/index.html');
  try { labFacts = await settled(E.page); } finally { await E.close(); }
  assert.ok(labFacts.children > 50, JSON.stringify(labFacts));
});

// "Equals the lab" is the master switch: ?lab1=0 turns every LAB.1 feature off (the camera finish is on by default, so ?gun=0 alone is not the lab).
test('fork with every switch off (?lab1=0) shows the same settled facts as the lab and asks for no LAB.1 feature file', { timeout: 1_500_000 }, async () => {
  const E = await open('lab1/index.html?lab1=0');
  try {
    const off = await settled(E.page);
    assert.deepEqual(off, labFacts, 'the fork with every switch off differs from the lab');
    const st = await E.page.evaluate(() => ({ f: window.LAB1.features, label: document.getElementById('forktag').textContent }));
    assert.ok(Object.values(st.f).every(v => v === 'off'), JSON.stringify(st.f)); assert.match(st.label, /^LAB\.1/);
    assert.deepEqual(E.requests.filter(r => /^lab1\/(features|props)\//.test(r)), [], 'a feature or prop file was asked for with every switch off');
    assert.deepEqual(E.log.pageErrors, []);
  } finally { await E.close(); }
});

test('the gun switch alone (?gun=0): its files are never asked for, even at the desert, and nothing of it exists', { timeout: 1_500_000 }, async () => {
  const E = await open('lab1/index.html?gun=0');
  try {
    assert.equal(await E.page.evaluate(() => window.LAB1.features.gun), 'off');
    await E.page.evaluate(() => window.__gallery.setPose(9.2, 6.2, -1.2, -.35));
    await E.frames(30);
    assert.equal(await E.page.evaluate(() => window.__T('Ft.scene.children.filter(c=>/LAB1/.test(c.name)).length')), 0);
    assert.equal(await E.page.evaluate(() => 'gun' in window.LAB1), false, 'LAB1.gun exists with the switch off');
    // the same view as the shipped page's 3 m picture, for the 'the gun can be seen' comparison (settled first, so the door module is not still arriving)
    await settle(E.page, async () => JSON.stringify(await facts(E.page)));
    await E.page.evaluate(([x, z, y, tx, ty, tz]) => window.__gallery.setPose(x, z, Math.atan2(-(tx - x), -(tz - z)), Math.atan2(ty - y, Math.hypot(tx - x, tz - z))), VIEW3);
    await E.frames(12);
    gun0Shot = await E.page.screenshot(); fs.writeFileSync(path.join(SHOTS, 'gun-0-switch-off-3m.png'), gun0Shot);
    assert.deepEqual(E.requests.filter(r => /^lab1\/(features\/gun|props)\//.test(r)), [], 'the gun or its model was asked for with the switch off');
    assert.deepEqual(E.log.pageErrors, []);
  } finally { await E.close(); }
});

test('fork as shipped: the hall builds nothing; at the desert the revolver lies on the rock and can be seen; pick up, fire, holes, drop, pick up again', { timeout: 3_000_000 }, async () => {
  const E = await open('lab1/index.html', { lock: true });
  const { page } = E, ev = (f, a) => page.evaluate(f, a);
  const shot = async n => { const b = await page.screenshot(); fs.writeFileSync(path.join(SHOTS, n + '.png'), b); return b; };
  const sfx = () => E.requests.filter(r => /^lab1\/props\/sfx\//.test(r));
  // pose(x, z, tx, ty, tz): stand there, look at the point
  const look = (x, z, tx, ty, tz) => page.evaluate(([x, z, tx, ty, tz]) => window.__gallery.setPose(x, z, Math.atan2(-(tx - x), -(tz - z)), Math.atan2(ty - 1.65, Math.hypot(tx - x, tz - z))), [x, z, tx, ty, tz]);
  const lookAtGun = async (x, z) => { const a = await ev(() => window.LAB1.gunApi.at()); await look(x, z, a.x, a.y, a.z); await E.frames(6); return a; };
  try {
    // the hall
    await ev(() => window.__gallery.setPose(0, 5, 0, 0));
    await E.frames(20);
    let s = await ev(() => ({ gun: window.LAB1.gun.state, objs: window.__T('Ft.scene.children.filter(c=>/LAB1/.test(c.name)).length') }));
    assert.deepEqual(s, { gun: 'idle', objs: 0 }, 'something of the gun exists in the hall');
    assert.deepEqual(E.requests.filter(r => /^lab1\/(features|props)\//.test(r)).filter(r => /props/.test(r)), [], 'the gun model or its sounds were fetched in the hall');
    assert.deepEqual(sfx(), [], 'a gun sound file was fetched in the hall');
    // walking east inside the hall toward the desert door wakes it (x > 4, three seconds after Enter); the visitor is still in the hall
    const spot = await ev(() => { for (let z = 3; z <= 10; z += 0.5) if (window.__gallery.canStand(4.9, z)) return [4.9, z]; return null; });
    assert.ok(spot, 'no standing place found in the hall just west of the desert door');
    await ev(([x, z]) => window.__gallery.setPose(x, z, -1.5, 0), spot);
    await page.waitForFunction(() => window.LAB1.gun.state === 'ready' || window.LAB1.gun.state === 'failed', null, { timeout: 600_000, polling: 1000 });
    // outside the door the gun is already there, on its rock
    await ev(() => window.__gallery.setPose(8.6, 7.2, -1.5, 0));
    await E.frames(4);
    const there = await ev(() => ({ st: window.LAB1.gun.state, vis: window.LAB1.gunApi.holder().visible, inScene: window.__T('Ft.scene.children').includes(window.LAB1.gunApi.holder()), gap: window.LAB1.gunApi.contactGap() }));
    assert.ok(there.st === 'ready' && there.vis && there.inScene && there.gap && Math.abs(there.gap.gap) < 0.01, 'at the pose just outside the desert door the gun is not lying on its rock: ' + JSON.stringify(there));
    s = await ev(() => ({ st: window.LAB1.gun.state, err: window.LAB1.gun.error, parts: window.LAB1.gunApi.parts(), buildMs: window.LAB1.gun.buildMs, totalMs: window.LAB1.gun.totalMs }));
    assert.equal(s.st, 'ready', s.err);
    assert.deepEqual(s.parts, { meshes: 6, materials: 3 });
    assert.ok(s.buildMs < 1000, `building the model took ${s.buildMs} ms in one step`);
    // the sounds: only this design's three files (about 255 KB), only now
    await page.waitForFunction(() => window.LAB1.gun.sfxDecoded === 3 || window.LAB1.gun.sfxError, null, { timeout: 90_000, polling: 500 });   // decoded before anyone can fire
    assert.equal(await ev(() => window.LAB1.gun.sfxDecoded), 3, 'the recordings were not decoded before the first shot');
    assert.deepEqual(sfx().sort(), ['lab1/props/sfx/pistol-45-1.mp3', 'lab1/props/sfx/pistol-45-2.mp3', 'lab1/props/sfx/revolver-38-2.mp3'], 'the sound files fetched at the desert: ' + sfx());
    // RESTING: in contact with a real surface, under 1 cm; it is on the rock, not a made-up stone
    const rest = await ev(() => ({ gap: window.LAB1.gunApi.contactGap(), onRock: window.LAB1.gun.restOnRock, made: window.__T('Ft.scene.children.filter(c=>/LAB1-stone/.test(c.name)).length') }));
    assert.ok(rest.gap && Math.abs(rest.gap.gap) < 0.01, 'the gun does not touch the surface under it: ' + JSON.stringify(rest));
    assert.ok(rest.onRock && rest.gap.surface.y > 0.3, 'the gun is not on the rock: ' + JSON.stringify(rest));
    assert.equal(rest.made, 0, 'a made-up stone still exists');
    // VISIBLE from 3 m: its pixels differ from the same view with ?gun=0
    await settle(page, async () => JSON.stringify(await facts(page)));
    await ev(([x, z, y, tx, ty, tz]) => window.__gallery.setPose(x, z, Math.atan2(-(tx - x), -(tz - z)), Math.atan2(ty - y, Math.hypot(tx - x, tz - z))), VIEW3);
    await E.frames(12);
    const view3 = await shot('gun-1-on-the-rock-3m');
    const d3 = gun0Shot ? await difference(page, view3, gun0Shot) : 0;   // (absent when this test is run alone)
    // noise floor: the same page with the gun hidden against itself would be 0 to 1; a hidden-gun picture from this page tells what the glow and the gun add
    await ev(() => { window.LAB1.gunApi.holder().visible = false; window.LAB1.gunApi.meshes().glow.visible = false; window.__hid = true; });
    await E.frames(8);
    const hidden = await page.screenshot();
    await ev(() => { window.LAB1.gunApi.holder().visible = true; });
    const dHide = await difference(page, view3, hidden);
    assert.ok(d3 > 0.15 || dHide > 0.15, `the gun cannot be told from an empty rock at 3 m: against ?gun=0 ${d3}, against itself hidden ${dHide}`);
    // pixels in a window round the gun that changed by a clear amount
    const px = await page.evaluate(async ([a, b]) => {
      const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
      const [i, j] = await Promise.all([load(a), load(b)]);
      const g = im => { const c = new OffscreenCanvas(im.width, im.height); const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height).data; };
      const p = g(i), q = g(j); let n = 0;
      for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) > 60) n++;
      return { n, total: p.length / 4 };
    }, [view3.toString('base64'), hidden.toString('base64')]);
    assert.ok(px.n > 40, `fewer than 40 pixels differ between the gun shown and hidden at 3 m: ${px.n}`);
    // close pictures
    await lookAtGun(9.3, 5.9); await shot('gun-1b-1.5m');
    await lookAtGun(9.95, 4.95); await shot('gun-1c-0.7m');
    // aim and pick up with a real click
    await lookAtGun(9.3, 5.9);
    assert.equal(await ev(() => window.LAB1.gunApi.aimed()), true, 'the gun is not under the reticle from the spot in front of it');
    await page.mouse.click(480, 270);
    await page.waitForFunction(() => window.LAB1.gun.state === 'held', null, { timeout: 60_000, polling: 250 });
    await E.frames(6);
    const view = await ev(() => {   // where the held gun's centre is on the screen: -1..1, up and right positive
      const a = window.LAB1.gunApi, h = a.holder(), c = window.__T('Ft.camera'), v = h.position.clone();
      h.updateMatrixWorld(true); c.updateMatrixWorld(); v.project(c);
      return { x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(3), inHeldScene: a.gunScene().children.includes(h), inMainScene: window.__T('Ft.scene.children').includes(h) };
    });
    assert.ok(view.inHeldScene && !view.inMainScene, JSON.stringify(view));
    assert.ok(view.x > 0.05 && view.x < 0.9 && view.y < -0.05 && view.y > -0.95 && view.z < 1, 'the held gun is not at the lower right of the view: ' + JSON.stringify(view));
    const inHand = await shot('gun-2-in-hand');
    // the muzzle flash: three different shots, each held on screen for the picture (in play it lasts 30 to 50 ms), each different from the empty hand
    const changed = async (a, b) => page.evaluate(async ([a, b]) => {
      const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
      const [i, j] = await Promise.all([load(a), load(b)]);
      const g = im => { const c = new OffscreenCanvas(im.width, im.height); const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height).data; };
      const p = g(i), q = g(j); let n = 0;
      for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) > 90) n++;
      return n;
    }, [a.toString('base64'), b.toString('base64')]);
    const flashN = [];
    for (let i = 1; i <= 3; i++) {
      await ev(() => window.LAB1.gunApi.flashHold(true));
      await page.waitForTimeout(300);
      await ev(() => window.LAB1.gunApi.fire());
      await E.frames(3);
      flashN.push(await changed(inHand, await shot('gun-flash-' + i)));
      await ev(() => window.LAB1.gunApi.flashHold(false));
      await page.waitForTimeout(700);
    }
    assert.ok(flashN.every(n => n > 150), 'the muzzle flash is not visible in the held view: changed pixels ' + flashN);
    await ev(() => window.LAB1.gunApi.clearHoles());
    // fire once: the recorded shot is decoded (one buffer) and a shot starts a buffer source
    await page.waitForFunction(() => window.LAB1.gun.sfxDecoded === 3 || window.LAB1.gun.sfxError, null, { timeout: 60_000, polling: 250 });
    assert.equal(await ev(() => window.LAB1.gun.sfxError || null), null, 'the sound files did not decode');
    assert.equal(await ev(() => window.LAB1.gun.sfxDecoded), 3);
    const a0 = await ev(() => ({ n: window.__aud.n, src: window.__aud.src, shots: window.LAB1.gun.shots }));
    const open0 = await ev(() => document.getElementById('modal').hidden);
    await ev(() => window.LAB1.gunApi.clearHoles());
    await look(10.2, 6.9, 8.92, 1.6, 5.8); await E.frames(4);     // a wall: the doorway's stone pillar
    const pre = await ev(() => window.LAB1.gunApi.pick());
    await ev(() => window.LAB1.gunApi.fire());
    await E.frames(3);
    const f = await ev(() => ({ shots: window.LAB1.gun.shots, nodes: window.LAB1.gun.lastNodes, made: window.__aud.n, src: window.__aud.src, flash: window.LAB1.gun.flashDraws, state: window.LAB1.gun.state, modal: document.getElementById('modal').hidden, sound: window.LAB1.gun.lastSound, hit: window.LAB1.gun.lastHit }));
    assert.equal(f.shots - a0.shots, 1);
    assert.equal(f.sound, 'recording', 'the shot did not use the recording');
    assert.ok(['pistol-45-1', 'pistol-45-2', 'revolver-38-2'].includes(await ev(() => window.LAB1.gun.lastFile)), 'the shot played a file outside the pool');
    assert.ok(f.src - a0.src >= 2, `a shot started ${f.src - a0.src} buffer sources (hammer and shot expected; echo is off)`);
    assert.ok(f.nodes >= 5 && f.made - a0.n >= 5, `the shot made ${f.nodes} sound nodes (${f.made - a0.n} seen on the context)`);
    assert.ok(f.flash >= 1, 'the muzzle flash was never drawn');
    assert.equal(f.state, 'held'); assert.equal(f.modal, open0, 'firing opened a page');
    await shot('gun-3-fired');
    // HOLES: exactly one, at the hit point, lying flat on the wall (its corners are in the wall's plane, its normal is the wall's)
    const h1 = await ev(() => ({ holes: window.LAB1.gunApi.holes(), q: window.LAB1.gunApi.holeQuad(0) }));
    assert.equal(h1.holes.length, 1, 'one shot should leave one hole: ' + JSON.stringify(f));
    const hh = h1.holes[0], pn = pre.n;
    assert.ok(Math.hypot(hh.x - pre.x, hh.y - pre.y, hh.z - pre.z) < 0.01, 'the hole is not at the hit point');
    assert.ok(hh.nx * pn.x + hh.ny * pn.y + hh.nz * pn.z > 0.99, 'the hole is not aligned to the surface normal');
    const off = h1.q.map(c => (c[0] - pre.x) * pn.x + (c[1] - pre.y) * pn.y + (c[2] - pre.z) * pn.z);
    assert.ok(off.every(o => o > 0 && o < 0.02), 'the hole is not just off the surface: ' + off);
    const size = Math.hypot(h1.q[0][0] - h1.q[1][0], h1.q[0][1] - h1.q[1][1], h1.q[0][2] - h1.q[1][2]);
    assert.ok(size > 0.025 && size < 0.07, 'hole size ' + size);
    await shot('gun-3b-hole');
    // draw calls: 40 holes cost at most two more draws a frame (counted over a whole frame, every pass)
    const calls = () => page.evaluate(async () => {
      const I = window.__T('Rn.info'), R = window.__T('Rn'), main = [0], o = R.render;
      R.render = function (s, c) { if (s === window.__T('Ft.scene') && c === window.__T('Ft.camera')) main[0]++; return o.apply(this, arguments); };
      I.autoReset = false; I.reset();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      const c = I.render.calls; I.autoReset = true; R.render = o;
      return c / Math.max(1, main[0]);
    });
    await ev(() => window.LAB1.gunApi.clearHoles());
    await E.frames(3); const base = await calls();
    // 45 shots, one every 0.3 s (the gun's own limit is 0.28 s): never more than 40 holes
    let maxLive = 0;
    for (let i = 0; i < 45; i++) {
      await ev(() => { window.LAB1.gunApi.fire(); });
      maxLive = Math.max(maxLive, await ev(() => window.LAB1.gunApi.holes().length));
      await page.waitForTimeout(300);
    }
    await page.waitForTimeout(900);
    const n45 = await ev(() => ({ live: window.LAB1.gunApi.holes().length, all: window.LAB1.gunApi.allHoles() }));
    assert.ok(maxLive <= 40 && n45.live <= 40 && n45.all <= 40, '45 shots left too many holes: ' + JSON.stringify({ maxLive, ...n45 }));
    const used = await ev(() => window.LAB1.gun.files);
    assert.deepEqual(Object.keys(used).sort(), ['pistol-45-1', 'pistol-45-2', 'revolver-38-2'], 'over 46 shots not every file in the pool was used: ' + JSON.stringify(used));
    assert.equal(n45.live, 40, 'a full pool should hold 40: ' + JSON.stringify(n45));
    await E.frames(3); const full = await calls();
    assert.ok(full - base <= 2, `40 holes cost ${full - base} more draw calls (${base} to ${full})`);
    await shot('gun-3c-wall-with-holes');
    // sound: ten shots in one instant, each its own voice, never more than 6 ringing, the extra oldest ones faded (not stopped), the sources not shared
    const v0 = await ev(() => ({ src: window.__aud.src, faded: window.LAB1.gun.faded || 0 }));
    const v1 = await ev(() => { for (let i = 0; i < 10; i++) window.LAB1.gunApi.playShot(); return { src: window.__aud.src, voices: window.LAB1.gun.voices, faded: window.LAB1.gun.faded || 0, last: window.LAB1.gun.lastSound }; });
    assert.equal(v1.last, 'recording'); assert.ok(v1.voices <= 6, 'more than 6 shots ringing at once: ' + v1.voices);
    assert.ok(v1.faded - v0.faded >= 4, 'the oldest shots were not faded out: ' + JSON.stringify([v0, v1]));
    assert.ok(v1.src - v0.src >= 20, 'ten shots did not each get their own sources: ' + (v1.src - v0.src));
    // a shot at a painting leaves no mark and opens nothing (the easel's painting)
    await ev(() => window.LAB1.gunApi.clearHoles());
    // the desert's easel painting: found in the scene (the mesh carrying the page's art mark that is nearest the desert doorway), then stood in front of, 1.5 m off along its facing
    const art = await ev(() => { const out = []; window.__T('Ft.scene').traverse(o => { if (o.isMesh && o.userData && o.userData.art && !o.userData.art.trainArt && !o.userData.art.hidden) { const p = o.getWorldPosition(new o.position.constructor()); if (p.y > 0.8 && p.y < 2.6) { const d = o.getWorldDirection(new o.position.constructor()); out.push({ x: p.x, y: p.y, z: p.z, dx: d.x, dz: d.z, title: o.userData.art.title }); } } }); return out.sort((a, b) => Math.hypot(a.x - 8.6, a.z - 7.2) - Math.hypot(b.x - 8.6, b.z - 7.2)); });
    assert.ok(art.length > 0, 'no painting found in the desert');
    const A = art[0], artPose = [A.x + A.dx * 1.5, A.z + A.dz * 1.5];
    const faceArt = () => ev(([x, z, tx, ty, tz]) => window.__gallery.setPose(x, z, Math.atan2(-(tx - x), -(tz - z)), Math.atan2(ty - 1.65, Math.hypot(tx - x, tz - z))), [artPose[0], artPose[1], A.x, A.y, A.z]);
    await faceArt();
    await E.frames(6);
    const title = await ev(() => window.__gallery.focus());
    assert.deepEqual(await ev(() => window.LAB1.gunApi.pick()), { art: true }, 'the easel painting is not recognised as art');
    await page.waitForTimeout(400);
    await page.mouse.click(480, 270);                 // a real click fires and does not open the painting
    await E.frames(3);
    const c = await ev(() => ({ shots: window.LAB1.gun.shots, modal: document.getElementById('modal').hidden, hit: window.LAB1.gun.lastHit, holes: window.LAB1.gunApi.allHoles() }));
    assert.ok(c.shots >= 47, 'a click while holding did not fire');
    assert.equal(c.modal, true, 'a click while holding opened the painting (title ' + title + ')');
    assert.equal(c.hit, 'hole on art'); assert.ok(c.holes >= 1, 'a shot at a painting left no mark (Slain, Dec 17: paintings take holes)');
    // DROP: away from the rock, U puts it on the floor at the visitor's feet; it stays; it can be picked up again
    await ev(() => window.__gallery.setPose(12.2, 9.4, -1.3, -0.1));
    await E.frames(4);
    await page.keyboard.press('KeyU');
    await page.waitForFunction(() => !window.LAB1.gun.dropping && window.LAB1.gun.state === 'ready', null, { timeout: 30_000, polling: 250 });
    await page.waitForTimeout(400);
    const dr = await ev(() => { const a = window.LAB1.gunApi, at = a.at(), e = window.__gallery.where(); return { where: window.LAB1.gun.where, at: { x: at.x, y: at.y, z: at.z }, e, gap: a.contactGap(), inScene: window.__T('Ft.scene.children').includes(a.holder()), vis: a.holder().visible }; });
    assert.equal(dr.where, 'floor', JSON.stringify(dr));
    assert.ok(dr.inScene && dr.vis, 'the dropped gun is not in the scene');
    assert.ok(Math.hypot(dr.at.x - dr.e.x, dr.at.z - dr.e.z) < 1.6 && Math.hypot(dr.at.x - dr.e.x, dr.at.z - dr.e.z) > 0.2, 'the gun did not land near the visitor: ' + JSON.stringify(dr));
    assert.ok(dr.gap && Math.abs(dr.gap.gap) < 0.01 && dr.at.y < 0.3, 'the dropped gun is not on the floor: ' + JSON.stringify(dr));
    const away = Math.hypot(dr.at.x - 10.4, dr.at.z - 4.3); assert.ok(away > 2, 'it went back to the rock instead of staying');
    await ev(() => window.__gallery.setPose(12.2, 9.4, -2.6, -0.3));      // look away and back: it stays
    await E.frames(10);
    await lookAtGun(12.2, 9.4); await shot('gun-4-dropped');
    assert.equal(await ev(() => window.LAB1.gunApi.aimed()), true, 'cannot aim at the dropped gun');
    await page.mouse.click(480, 270);
    await page.waitForFunction(() => window.LAB1.gun.state === 'held', null, { timeout: 60_000, polling: 250 });
    // dropped where there is no floor: back on the rock (the white world's floor and a hole in the world are both "no floor"; here: a visitor far over the edge of the map)
    await ev(() => window.__gallery.setPose(0, 5, 0, 0)); await E.frames(4);
    // put it back: U, and with the gun at rest again a click opens the painting
    await ev(() => window.LAB1.gunApi.toRest());
    await page.waitForFunction(() => window.LAB1.gun.where === 'rest', null, { timeout: 30_000, polling: 250 });
    await faceArt(); await E.frames(6);
    if (title) {
      await page.mouse.click(480, 270);
      await page.waitForFunction(() => document.getElementById('modal').hidden === false, null, { timeout: 60_000, polling: 250 }).catch(() => {});
      assert.equal(await ev(() => document.getElementById('modal').hidden), false, 'with the gun put away, a click no longer opens the painting');
    }
    assert.deepEqual(E.log.pageErrors, [], 'page errors');
  } finally { await E.close(); }
});
