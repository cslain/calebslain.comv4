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

process.env.TEST_DPR ||= '0.5';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.LAB1_SHOTS || path.join(root, 'tests/.out/lab1');
fs.mkdirSync(SHOTS, { recursive: true });
let srv;
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); });
let live = [];
test.after(async () => { for (const b of live) await b.close().catch(() => {}); await srv?.close(); });

const AUDIO_COUNT = () => {   // counts the sound nodes the page makes, so a shot can be seen without listening
  window.__aud = { n: 0 };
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

// The lab's door module now starts in steps over many frames and loads things for minutes after Enter (measured Dec 16: the lab alone
// goes from 294 to 308 scene children and 202 to 299 textures between 100 s and 200 s), so counts only mean something once they stop
// moving: wait for the door module, then for two samples 10 s apart that are equal.
async function settled(page) {
  await page.waitForFunction(() => !!window.__WX, null, { timeout: 600_000, polling: 1000 });
  let last = '', same = 0;
  for (let i = 0; i < 60 && same < 1; i++) {
    await page.waitForTimeout(10_000);
    const now = JSON.stringify(await facts(page));
    same = now === last ? same + 1 : 0; last = now;
  }
  assert.ok(same >= 1, 'the page never settled: ' + last);
  return JSON.parse(last);
}

let labFacts;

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
    assert.ok(Object.values(st.f).every(v => v === 'off'), JSON.stringify(st.f)); assert.equal(st.label, 'LAB.1');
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
    assert.deepEqual(E.requests.filter(r => /^lab1\/(features\/gun|props)\//.test(r)), [], 'the gun or its model was asked for with the switch off');
    assert.deepEqual(E.log.pageErrors, []);
  } finally { await E.close(); }
});

test('fork as shipped: the hall builds nothing; at the desert the revolver stands on its stone; pick up, fire, put back', { timeout: 2_400_000 }, async () => {
  const E = await open('lab1/index.html', { lock: true });
  const { page } = E, ev = f => page.evaluate(f);
  const shot = async n => fs.writeFileSync(path.join(SHOTS, n + '.png'), await page.screenshot());
  try {
    // the hall
    await ev(() => window.__gallery.setPose(0, 5, 0, 0));
    await E.frames(20);
    let s = await ev(() => ({ gun: window.LAB1.gun.state, objs: window.__T('Ft.scene.children.filter(c=>/LAB1/.test(c.name)).length') }));
    assert.deepEqual(s, { gun: 'idle', objs: 0 }, 'something of the gun exists in the hall');
    assert.deepEqual(E.requests.filter(r => /^lab1\/(features|props)\//.test(r)).filter(r => /props/.test(r)), [], 'the gun model was fetched in the hall');
    // the doorway wakes it
    await ev(() => window.__gallery.setPose(8.6, 7.2, -1.5, 0));
    await page.waitForFunction(() => window.LAB1.gun.state === 'ready' || window.LAB1.gun.state === 'failed', null, { timeout: 600_000, polling: 1000 });
    s = await ev(() => ({ st: window.LAB1.gun.state, err: window.LAB1.gun.error, parts: window.LAB1.gunApi.parts(), buildMs: window.LAB1.gun.buildMs, totalMs: window.LAB1.gun.totalMs }));
    assert.equal(s.st, 'ready', s.err);
    assert.deepEqual(s.parts, { meshes: 6, materials: 3 });
    assert.ok(s.buildMs < 250, `building the model took ${s.buildMs} ms in one step`);
    // on its stone
    await ev(() => window.__gallery.setPose(9.0, 6.4, -.95, -.42));
    await E.frames(8);
    assert.equal(await ev(() => window.LAB1.gunApi.aimed()), true, 'the gun is not under the reticle from the spot in front of it');
    await shot('gun-1-on-the-stone');
    // pick up with a real click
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
    await shot('gun-2-in-hand');
    // fire once
    const a0 = await ev(() => window.__aud.n);
    const open0 = await ev(() => document.getElementById('modal').hidden);
    await ev(() => window.LAB1.gunApi.fire());
    await E.frames(3);
    const f = await ev(() => ({ shots: window.LAB1.gun.shots, nodes: window.LAB1.gun.lastNodes, made: window.__aud.n, flash: window.LAB1.gun.flashDraws, state: window.LAB1.gun.state, modal: document.getElementById('modal').hidden }));
    assert.equal(f.shots, 1);
    assert.ok(f.nodes >= 8 && f.made - a0 >= 8, `the shot made ${f.nodes} sound nodes (${f.made - a0} seen on the context)`);
    assert.ok(f.flash >= 1, 'the muzzle flash was never drawn');
    assert.equal(f.state, 'held'); assert.equal(f.modal, open0, 'firing opened a page');
    await shot('gun-3-fired');
    // a real click fires too and does not open the painting under the reticle (the easel)
    await ev(() => window.__gallery.setPose(11.9, 7.2, -Math.PI / 2, 0));
    await E.frames(6);
    const title = await ev(() => window.__gallery.focus());
    await page.waitForTimeout(400);
    await page.mouse.click(480, 270);
    await E.frames(3);
    const c = await ev(() => ({ shots: window.LAB1.gun.shots, modal: document.getElementById('modal').hidden, locked: !!document.pointerLockElement }));
    assert.equal(c.shots, 2, 'a click while holding did not fire');
    assert.equal(c.modal, true, 'a click while holding opened the painting (title ' + title + ')');
    // put it back: U, and a click opens the painting again
    await page.keyboard.press('KeyU');
    await page.waitForFunction(() => window.LAB1.gun.state === 'ready', null, { timeout: 30_000, polling: 250 });
    if (title) {
      await page.mouse.click(480, 270);
      await page.waitForFunction(() => document.getElementById('modal').hidden === false, null, { timeout: 60_000, polling: 250 }).catch(() => {});
      assert.equal(await ev(() => document.getElementById('modal').hidden), false, 'with the gun put back, a click no longer opens the painting');
    }
    assert.deepEqual(E.log.pageErrors, [], 'page errors');
  } finally { await E.close(); }
});
