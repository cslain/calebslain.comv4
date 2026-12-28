// The phone diet (Dec 17, docs/phone-memory-ledger.md): on a phone the lab lets go of what a visitor cannot see. Phone profile of
// tests/phone-memory.test.mjs (iPhone 17 Pro shape, 3x, touch, Safari's name), lab page, films on, one browser at a time.
//   1. the lab as shipped: what it holds (the estimate of tests/lib/gpumem.js: textures, picture buffers, geometry, the canvas, 2D canvases,
//      each playing film as 8 frames) at four moments, each under its own limit: ENTER shown, 30 s after Enter in the hall, at the lock
//      door with the door module started, in the white gallery; then back in the hall. The limits sit just above what was measured, and
//      well under what the lab held before the diet, so a cut that stops working fails here as a number;
//   2. the cuts did what they say: in the hall the white gallery's picture buffers are let go and its films have no file; they come back
//      on the way to the train; no emptied picture was asked for again; no graphics reset, no page error;
//   3. the hall looks the same: the picture at the spawn against the same build with ?diet=0 (films held on their first frame in both),
//      within a small margin. Both pictures are kept in tests/.out/phone-diet/ (PHONE_DIET_SHOTS=<folder> for another place).
// Headless Chromium with software rendering, not Safari and not his iPhone: Safari keeps copies this cannot see.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { ARGS } from './lib/page.mjs';
import { waitForMemory } from './lib/mem.mjs';
import { difference } from './lib/pixels.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.env.PHONE_DIET_SHOTS || path.join(root, 'tests/.out/phone-diet'));
fs.mkdirSync(OUT, { recursive: true });

// MB of the estimate. Before the diet (dev cdb9b1d, Dec 17, tests/phone-ledger.mjs): 821, 821, 893, 1,081, and 1,013 back in the hall.
// With it (Dec 17 late, on dev 339f75d, where the door module starts 4 s after Enter on a phone): see docs/phone-memory-ledger.md for the measured figures.
// 'hall 30 s after Enter' is the hall with the door built early and still held; 'hall after a minute' is the hall once a door nobody walked to is let go.
// Each limit is the measured figure plus about 7%.
// Dec 28: the door is built before Enter, behind the loading minute (767 MB at ENTER, the level the hall reached a few seconds after Enter before), so ENTER has the hall's limit and the lake picture is held from the start.
const LIMIT_MB = { 'ENTER shown': 820, 'hall 30 s after Enter': 775, 'hall after a minute': 710, 'at the lock door': 815, 'white gallery': 925, 'back in the hall': 720, 'at the lock door again': 830, 'hall after the second release': 720 };
// Mean difference (0 to 255) between the hall picture with and without the diet. Two pictures of the same build differ by the film grain alone.
// Measured Dec 17: 0.85 with against without, 0.83 between two pictures of the same page.
const SAME_PICTURE = 2;
// The lock door at its first start against the door built again after being let go (its rings turn and its film grain moves, so never 0).
// Measured Dec 17: 3.8 and 8.9 in two runs; 21.8 when the wooden door stood there instead.
const SAME_DOOR = 14;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';

let srv, base, browser, page;
const errors = [], spots = {}, shots = {};
const MB = b => +(b / 1048576).toFixed(1);

async function open(query = '') {
  if (browser) await browser.close();
  const { chromium } = require('playwright');
  await waitForMemory({ label: 'phone-diet' });
  browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ userAgent: UA, viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.addInitScript({ path: path.join(root, 'tests/lib/gpumem.js') });
  // the page's own frame-rate watch only runs with focus; a software renderer would always lower the quality, and this is about Medium
  await ctx.addInitScript(() => { document.hasFocus = () => false; window.__prLimit = 6e5; });   // __prLimit: software drawing is slow, so ENTER waits for the whole phone warm-up
  page = await ctx.newPage();
  page.setDefaultTimeout(300_000);
  page.on('pageerror', e => errors.push(String(e && e.stack || e).slice(0, 400)));
  const three = path.join(root, 'node_modules/three');
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//, route => {
    const rel = new URL(route.request().url()).pathname.replace(/^\/npm\/three@[\d.]+\//, '');
    const f = path.join(three, rel);
    if (!f.startsWith(three) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'missing' });
    route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
  });
  await page.route(u => !u.href.startsWith(base) && !/cdn\.jsdelivr\.net\/npm\/three@/.test(u.href) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'), r => r.abort('blockedbyclient'));
  // the page's inner names (the quality, the white gallery's films)
  await page.route(u => u.href.split('?')[0] === base + 'lab/index.html', async route => {
    const r = await route.fetch(); let body = await r.text();
    const k = 'window.__gallery={ready:!0,';
    if (body.includes(k)) body = body.replace(k, 'window.__T=c=>eval(c);' + k);
    await route.fulfill({ status: r.status(), headers: { ...r.headers(), 'content-length': String(Buffer.byteLength(body)) }, body });
  });
  await page.goto(base + 'lab/index.html' + (query ? query + '&' : '?') + 'minute=0&cdn=0', { waitUntil: 'commit', timeout: 120_000 });
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true && !document.getElementById('enter').disabled, null, { timeout: 1_500_000, polling: 1000 });
}

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  base = `http://127.0.0.1:${srv.port}/`;
});
test.after(async () => {
  fs.writeFileSync(path.join(OUT, 'spots.json'), JSON.stringify(spots, null, 1));
  await browser?.close(); await srv?.close();
});

const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const pose = async (x, z, yaw = 0) => { await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, 0]); await frames(2); };
const diet = () => page.evaluate(() => window.__dietState());
const whiteFilms = () => page.evaluate(() => { const v = window.__T('_n.videos'); return { n: v.length, withFile: v.filter(x => !!x.src).length, playing: v.filter(x => !x.paused && x.videoWidth > 0).length }; });
// the white gallery's own picture buffers: its composer's two targets (2 x 2 while the hall shows the still) and its sun shadow
const whiteBuffers = () => page.evaluate(() => { const g = window.__T('gs'), t = window.__T('Tn'); return { w: g.renderTarget1.width, h: g.renderTarget1.height, shadow: !!t.shadow.map }; });
async function measure(name) {
  await page.waitForTimeout(1500); await frames(6);
  const r = await page.evaluate(() => window.__MEM.report());
  const s = spots[name] = { totalMB: MB(r.totalB), graphicsMB: MB(r.texB + r.rbB + r.bufB + r.fbB), buffersMB: MB(r.rbB), texturesMB: MB(r.texB), canvasesMB: MB(r.canB), filmsMB: MB(r.vidB), films: r.playing.length, lost: r.lost,
    quality: await page.evaluate(() => window.__T('Rc[vs].name')), diet: await diet(), top: r.groups.slice(0, 12).map(g => `${MB(g.b)} MB  ${g.n}x ${g.label}`) };
  console.log(`NOTE [phone-diet] ${name}: ${s.totalMB} MB of ${LIMIT_MB[name]} (graphics ${s.graphicsMB}, 2D canvases ${s.canvasesMB}, ${s.films} films ${s.filmsMB}); quality ${s.quality}`);
  return s;
}
// the hall from the spawn, every film held on its first frame, so two pages can be set side by side
async function hallShot(name) {
  await page.evaluate(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); for (const v of document.querySelectorAll('video')) { v.pause(); try { v.currentTime = 0; } catch { } } });
  await pose(-1.6, 10.3, -0.16);
  if ((await diet()).cuts.far) await page.waitForFunction(() => window.__dietState().on, null, { timeout: 300_000, polling: 500 });   // the picture is of the still, not of a live doorway
  await page.waitForTimeout(4000); await frames(12);
  shots[name] = await page.screenshot({ path: path.join(OUT, name + '.png') });
}
const door = () => page.evaluate(() => { const l = window.__wxLazy || {}; return { released: !!l.released, releases: l.releases | 0, rebuilds: l.rebuilds | 0, rebuildMs: l.rebuildMs, cur: !!(window.__WX && window.__WX.cur), still: !!(window.__wxThumb && window.__wxThumb.shown && !window.__wxThumb.gone) }; });
const toDoor = async () => {
  const D = await page.evaluate(() => { const d = window.__WXD, p = d.getWorldPosition(d.position.clone()); return [p.x, p.z]; });
  const h = await page.evaluate(() => window.__gallery.where());
  for (let i = 1; i <= 16; i++) { const f = i / 16 * 0.92, x = h.x + (D[0] - h.x) * f, z = h.z + (D[1] - h.z) * f; await pose(x, z, Math.atan2(-(D[0] - x), -(D[1] - z))); }
};
const T = (name, fn, timeout = 2_400_000) => test(`phone-diet: ${name}`, { timeout }, fn);
const under = name => assert.ok(spots[name].totalMB <= LIMIT_MB[name], `${name}: the lab holds ${spots[name].totalMB} MB on the phone profile, over the ${LIMIT_MB[name]} MB limit. Largest holders:\n  ${spots[name].top.join('\n  ')}`);

T('ENTER shown: under the limit, the hall shows the still and the white gallery\'s buffers and films are let go', async () => {
  await open();
  assert.ok(await page.evaluate(() => 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches), 'the profile does not look like a phone to the page');
  // the still starts thirty pictures after loading, the first sweep of the canvases 60 frames after
  await page.waitForFunction(() => { const s = window.__dietState(); return s.on && s.sweeps >= 1; }, null, { timeout: 600_000, polling: 1000 });
  await page.waitForTimeout(8000);
  const s = await measure('ENTER shown');
  assert.deepEqual(s.diet.cuts, { canvas: true, far: true, films: true, door: true }, 'the diet is not on for this phone profile');
  const b = await whiteBuffers(), f = await whiteFilms();
  assert.ok(b.w <= 2 && !b.shadow, `in the hall the white gallery still holds its picture buffers (${b.w} x ${b.h}, sun shadow ${b.shadow})`);
  assert.equal(f.withFile, 0, `${f.withFile} of ${f.n} white gallery films were handed to their players in the hall`);
  assert.ok(s.diet.freed > 0, 'no painted canvas was emptied');
  assert.equal(s.quality, 'Medium');
  under('ENTER shown');
});

T('in the hall after Enter: under the limit with the door started early, and again once the door nobody walked to is let go', async () => {
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  // the door module starts 4 s after Enter on a phone (the door's builder, Dec 17: ready before a straight walk to the train)
  await page.waitForFunction(() => !!window.__WX && !!window.__WX.cur && window.__wxWarmMs != null, null, { timeout: 900_000, polling: 1000 });
  await page.waitForTimeout(5000);
  await measure('hall 30 s after Enter');
  under('hall 30 s after Enter');
  // three minutes after Enter (Dec 28; 45 s before), a visitor still in the hall has not walked to it: it is let go
  await page.waitForFunction(() => window.__wxLazy.released === true, null, { timeout: 600_000, polling: 1000 });
  await page.waitForTimeout(5000);
  await measure('hall after a minute');
  assert.ok((await door()).still, 'the still of the green door did not come back');
  under('hall after a minute');
});

T('at the lock door with the door module started: under the limit, and the white gallery is drawn again from the train\'s entrance on', async () => {
  for (let z = 9; z >= -14; z -= 1) await pose(0, z, 0);
  const b = await whiteBuffers();
  assert.ok(b.w > 2, 'past the train\'s entrance the white gallery\'s picture buffers did not come back');
  await toDoor();
  await page.waitForFunction(() => !!window.__WX.cur && !window.__wxLazy.rebuilding, null, { timeout: 900_000, polling: 1000 });
  const t = await page.evaluate(() => window.__wxLazy.t);
  console.log(`NOTE [phone-diet] the door's first start: ${JSON.stringify(t)}`);
  assert.ok((await door()).cur, 'the live door is not shown at the lock door');
  await page.waitForTimeout(10_000);
  await measure('at the lock door');
  shots.door1 = await page.screenshot({ path: path.join(OUT, 'door-first.png') });
  under('at the lock door');
});

T('in the white gallery: under the limit, its nine wall films play', async () => {
  for (let z = -15; z >= -30.4; z -= 1.5) { await pose(0, z); await page.waitForTimeout(150); }
  await pose(0, -31.2); await page.waitForTimeout(400);
  await pose(0, -32.4); await page.waitForTimeout(400);
  for (let z = -33; z >= -40; z -= 1.5) { await pose(0, z); await page.waitForTimeout(150); }
  const w = await page.evaluate(() => window.__gallery.where());
  assert.ok(w.adv, `did not cross into the white gallery: ${JSON.stringify(w)}`);
  await page.waitForFunction(() => window.__T('_n.videos').filter(v => v.dataset.zone !== 'octo' && !v.paused && v.videoWidth > 0).length >= 9, null, { timeout: 180_000, polling: 1000 });
  await page.waitForTimeout(20_000);
  const s = await measure('white gallery');
  const f = await whiteFilms();
  assert.ok(f.withFile >= 18, `only ${f.withFile} of ${f.n} white gallery films have their file`);
  const lz = await door();
  assert.ok(lz.released && lz.cur === false, `in the white gallery the lock door was not let go: ${JSON.stringify(lz)}`);
  assert.equal(s.quality, 'Medium');
  under('white gallery');
});

T('back in the hall: the white gallery is let go again, nothing emptied was asked for again, no graphics reset, no page errors', async () => {
  for (let z = -39; z <= -32; z += 1.5) { await pose(0, z, Math.PI); await page.waitForTimeout(150); }
  await pose(0, -31.2, Math.PI); await page.waitForTimeout(400);
  for (let z = -30; z <= 9; z += 1.5) { await pose(0, z, Math.PI); await page.waitForTimeout(150); }
  await pose(-1.6, 10.3, -0.16);
  // passing the door on the way back started painting it again; that is called off once the visitor is far, and the painting has to end first
  await page.waitForFunction(() => window.__dietState().on && !window.__wxLazy.rebuilding, null, { timeout: 600_000, polling: 1000 });
  await page.waitForTimeout(15_000);
  const s = await measure('back in the hall');
  const b = await whiteBuffers(), f = await whiteFilms();
  assert.ok(b.w <= 2 && !b.shadow, `back in the hall the white gallery still holds its picture buffers (${b.w} x ${b.h}, sun shadow ${b.shadow})`);
  assert.equal(f.withFile, 0, `back in the hall ${f.withFile} white gallery films still have their file`);
  // a change of quality and back draws every picture again: an emptied canvas asked for again would show here
  await page.evaluate(() => window.__gallery.setQuality(2)); await frames(20);
  await page.evaluate(() => window.__gallery.setQuality(1)); await frames(40);
  const d = await diet();
  assert.equal(d.stale, 0, `${d.stale} pictures were emptied and then asked for again (they would draw black)`);
  assert.equal(Math.max(...Object.values(spots).map(x => x.lost)), 0, 'the graphics were reset (WebGL context lost)');
  assert.deepEqual(errors, [], 'page errors');
  under('back in the hall');
  const lz = await door();
  assert.ok(lz.released && !lz.cur, `back in the hall the lock door is still held: ${JSON.stringify(lz)}`);
  assert.ok(lz.still, `the still of the green door did not come back while the live door is let go: ${JSON.stringify(lz)}`);
});

T('back at the lock door: the door is built again and looks as it did; let go a second time, nothing is left behind', async () => {
  for (let z = 9; z >= -14; z -= 1) await pose(0, z, 0);
  await toDoor();
  await page.waitForFunction(() => window.__wxLazy.rebuilds >= 2 && !!window.__WX.cur && !window.__wxLazy.rebuilding, null, { timeout: 900_000, polling: 1000 });
  await page.waitForTimeout(10_000);
  const s = await measure('at the lock door again');
  const lz = await door();
  console.log(`NOTE [phone-diet] the door was built again in ${lz.rebuildMs} ms (software rendering)`);
  shots.door2 = await page.screenshot({ path: path.join(OUT, 'door-again.png') });
  const diff = await difference(page, shots.door1, shots.door2);
  console.log(`NOTE [phone-diet] the door, first start against built again: mean difference ${diff} of 255 (limit ${SAME_DOOR}; its rings turn, so the two are never equal)`);
  assert.ok(diff <= SAME_DOOR, `the door built again does not look like the first: mean difference ${diff} of 255, limit ${SAME_DOOR} (pictures in ${OUT})`);
  assert.ok(s.totalMB <= spots['at the lock door'].totalMB + 25, `at the door the second time the page holds ${s.totalMB} MB, the first time ${spots['at the lock door'].totalMB}: the rebuild leaves something behind`);
  under('at the lock door again');
  for (let z = -14; z <= 9; z += 1.5) { await pose(0, z, Math.PI); await page.waitForTimeout(150); }
  await pose(-1.6, 10.3, -0.16);
  await page.waitForFunction(() => window.__dietState().on && window.__wxLazy.releases >= 3, null, { timeout: 300_000, polling: 1000 });
  await page.waitForTimeout(15_000);
  const e = await measure('hall after the second release');
  assert.ok(e.totalMB <= spots['back in the hall'].totalMB + 15, `after the second release the hall holds ${e.totalMB} MB, after the first ${spots['back in the hall'].totalMB}`);
  assert.equal(Math.max(...Object.values(spots).map(x => x.lost)), 0, 'the graphics were reset (WebGL context lost)');
  assert.deepEqual(errors, [], 'page errors');
  await hallShot('hall-diet');
});

T('the hall looks the same with and without the diet (?diet=0)', async () => {
  await open('?diet=0');
  const d = await diet();
  assert.deepEqual(d.cuts, { canvas: false, far: false, films: false, door: false }, '?diet=0 did not turn the diet off');
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await page.waitForTimeout(20_000);
  const before = MB((await page.evaluate(() => window.__MEM.report())).totalB);
  await hallShot('hall-no-diet');
  const diff = await difference(page, shots['hall-diet'], shots['hall-no-diet']);
  await page.waitForTimeout(3000); await frames(6);
  const again = await page.screenshot();
  const noise = await difference(page, shots['hall-no-diet'], again);
  console.log(`NOTE [phone-diet] hall picture, diet against no diet: mean difference ${diff} of 255 (limit ${SAME_PICTURE}); two pictures of the same page differ by ${noise}. Without the diet this page holds ${before} MB in the hall, with it ${spots['hall after a minute'].totalMB}`);
  assert.ok(diff <= SAME_PICTURE, `the hall picture changed with the diet: mean difference ${diff} of 255, limit ${SAME_PICTURE} (pictures in ${OUT})`);
  assert.deepEqual(errors, [], 'page errors');
});
