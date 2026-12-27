// Phone memory on the lab page (Slain, Dec 16: the lab crashed three times on his iPhone 17 Pro, near the lock door and once
// walking toward the train). An iPhone 17 Pro profile (402 x 874, 3x, touch, Safari's name), so the page takes its phone code.
// Walks from the spawn to the train and on to the lock door, and adds up what the page holds at each spot: textures, picture
// buffers, geometry and the canvas (from the WebGL calls, tests/lib/gpumem.js), 2D canvases, and each playing film as 8 frames.
// Headless Chromium with software rendering, not Safari: Safari keeps copies this cannot see, so the real figure is higher.
//
// Also the step at Enter, on the phone profile and on a computer profile (1280 x 720). Measured Dec 16: pressing Enter adds
// nothing to the estimate once the 3D WORX door module has started. What looked like a gigabyte "at Enter" was two other things:
// 1. The door module (lab/worx/doors.js) starts by itself some seconds after the gallery is ready, whenever its files arrive,
//    and holds about 320 MB on the phone profile and 400 MB on the computer one. A test that pressed Enter the moment the
//    gallery was ready saw that land just after the press. So each step is measured apart here: ready, door started, Enter.
//    Since Dec 16 (the iPhone ended the page within a second of Enter, in the hall) a phone does not start the door module at load:
//    it starts when the visitor comes within 16 m of the lock door (the glue script at the end of lab/index.html). So on the phone
//    profile the steps are ready, Enter (the door must not have started, and must hold nothing), and the door's share is read at
//    the lock door. The computer profile starts it at load, as before.
// 2. On a computer this headless browser, once the page holds the pointer (pointer lock), queues mouse events faster than a
//    slow software-drawn page can take them: 2 GB of process memory in half a minute (tests/README.md). With the lock
//    refused, Enter costs under 30 MB of process memory. It is the headless browser's doing, so the computer profile here
//    refuses the lock (the page then lets the visitor drag to look, as it does in any browser that refuses).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { ARGS } from './lib/page.mjs';
import { waitForMemory } from './lib/mem.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'tests/.out/phone-memory');
fs.mkdirSync(OUT, { recursive: true });

// The budget, in MB of the estimate above. Measured Dec 16 on dev 106d14c before the fix: 1,434 MB just after Enter (23 films
// decoding: Enter started the white gallery's along with the hall's), 1,274 facing the train, 1,205 at the lock door. After:
// 1,171, 1,139, 1,069 (5, 4 and 1 films). iOS gives a Safari tab very roughly 1.5 GB on a recent iPhone before it kills it, less
// on older ones, and this estimate misses Safari's own copies, so the aim is to stay well under that. 1,250 MB fails the old
// page at two of the four spots and leaves the fixed one about 80 MB of room to grow before someone has to look.
const BUDGET_MB = 1250;
// Steps, in MB of the same estimate. Enter: measured 0 and -17 on the phone profile, and 0 on the computer one once its
// far-room films have been paused again (126 for the moment they play), on dev 71bf623 with the door already started.
// 60 allows two films that had not arrived before the press. It fails the page as it was before the phone film fixes
// (106d14c: 126, nine more films started by the tap), and would fail if the door module's start moved into the press.
// Door module: what lab/worx/doors.js holds once started. Dec 16 on dev 5c590e2: 254 (phone) and 371 (computer); with the inner world
// at half size on phones and the painted canvases freed after upload: 149.5 and 251. The budgets are those plus 15%.
const ENTER_STEP_MB = 60;
const DOOR_STEP_MB = { phone: 172, computer: 289 };
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';

let srv, base, browser, page;
const errors = [];
const lakeFiles = { phone: new Set(), computer: new Set() }, lakeGot = new Set();   // the lake's files each profile asked for, and those that arrived
const spots = [];
const MB = b => +(b / 1048576).toFixed(1);

// One browser at a time: the phone profile first, then (after it is closed) the computer profile.
async function open(profile) {
  const { chromium } = require('playwright');
  await waitForMemory({ label: 'phone-memory' });   // the machine's memory limit is shared: wait for room first
  browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext(profile === 'phone'
    ? { userAgent: UA, viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 720 }, ...(process.env.TEST_DPR ? { deviceScaleFactor: +process.env.TEST_DPR } : {}) });
  await ctx.addInitScript({ path: path.join(root, 'tests/lib/gpumem.js') });
  // see point 2 at the top: the lock is refused, as a browser may, so the headless mouse-event pile-up cannot start
  if (profile !== 'phone') await ctx.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('refused by the memory test')); });
  page = await ctx.newPage();
  page.setDefaultTimeout(300_000);
  page.on('pageerror', e => errors.push(String(e && e.stack || e).slice(0, 400)));
  page.on('request', r => { const m = /media\/alpine\/([\w-]+\.webp)/.exec(r.url()); if (m) lakeFiles[profile].add(m[1]); });
  page.on('requestfinished', r => { const m = /media\/alpine\/([\w-]+\.webp)/.exec(r.url()); if (m) lakeGot.add(m[1]); });
  const three = path.join(root, 'node_modules/three');
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//, route => {
    const rel = new URL(route.request().url()).pathname.replace(/^\/npm\/three@[\d.]+\//, '');
    const f = path.join(three, rel);
    if (!f.startsWith(three) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'missing' });
    route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
  });
  await page.route(u => !u.href.startsWith(base) && !/cdn\.jsdelivr\.net\/npm\/three@/.test(u.href) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'), r => r.abort('blockedbyclient'));
  await page.goto(base + 'lab/index.html?minute=0&cdn=0', { waitUntil: 'commit', timeout: 120_000 });
}

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  base = `http://127.0.0.1:${srv.port}/`;
  await open('phone');
});
test.after(async () => {
  fs.writeFileSync(path.join(OUT, 'spots.json'), JSON.stringify(spots, null, 1));
  await browser?.close(); await srv?.close();
});

const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const pose = async (x, z, yaw) => { await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, 0]); await frames(2); };
const measure = async name => {
  await page.waitForTimeout(1500); await frames(6);
  const r = await page.evaluate(() => window.__MEM.report());
  const s = { name, totalMB: MB(r.totalB), gpuMB: MB(r.texB + r.rbB + r.bufB + r.fbB), canvasMB: MB(r.canB), filmsMB: MB(r.vidB), lakeMB: MB(r.groups.filter(g => /^bitmap /.test(g.label)).reduce((a, g) => a + g.b, 0)), films: r.playing.length, lost: r.lost,
    door: MB(r.groups.filter(g => /\[door\]|^canvas door/.test(g.label)).reduce((a, g) => a + g.b, 0)),   // made by lab/worx/doors.js, or a texture of one of its canvases
    top: r.groups.slice(0, 15).map(g => `${MB(g.b)} MB  ${g.n}x ${g.label}`) };
  spots.push(s);
  console.log(`NOTE [phone-memory] ${name}: ${s.totalMB} MB (graphics ${s.gpuMB}, 2D canvases ${s.canvasMB}, ${s.films} films ${s.filmsMB})`);
  return s;
};

const T = (name, fn, timeout = 600_000) => test(`phone-memory: ${name}`, { timeout }, fn);

// ready -> the door module has started -> Enter pressed, each measured, and the two steps held to their budgets
async function steps(profile) {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  const ready = await measure(`${profile}: ready`);
  let door = ready;
  if (profile !== 'phone') {
    // the door's own start-up ends with a dry run that sets __wxWarmMs (the glue script at the end of lab/index.html)
    await page.waitForFunction(() => window.__WX && window.__wxWarmMs != null, null, { timeout: 900_000, polling: 1000 });
    door = await measure(`${profile}: door module started`);
  } else await page.waitForTimeout(6000);   // a phone must not start it here: give it the time it used to take
  if (profile === 'phone') await page.tap('#enter'); else await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(5);
  let entered = await measure(profile === 'phone' ? 'spawn' : `${profile}: just after Enter`);
  const burst = +(entered.totalMB - door.totalMB).toFixed(1), burstFilms = entered.films - door.films;
  // On a computer the press also starts the white gallery's nine far-room films, and the page's own rule pauses them again
  // within 20 frames (a third of a second on a real screen, many seconds here). The budget is for what stays.
  if (profile !== 'phone') { await frames(25); entered = await measure(`${profile}: after Enter, settled`); }
  // The door's share is read from what it made, not from ready-to-started: its start can be under way before "ready".
  const doorStep = profile === 'phone' ? entered.door : door.door, enterStep = +((entered.totalMB - entered.lakeMB) - (door.totalMB - door.lakeMB) - (profile === 'phone' ? entered.door - door.door : 0)).toFixed(1);   // Dec 17: a phone's door module now starts 4 s after Enter, in the hall (staged), so its share is not the press's
  // The full lake outside the train windows (two 7184 x 1200 pictures, 125 MB on a computer) loads by itself once the page has drawn 200 frames
  // (the glue in lab/index.html: w.fr>200), whenever that is. Since the door's start is spread over frames, those 200 frames can pass before this
  // measurement instead of after it (Dec 17: the old start passed them later, the lake then arrived after the press). It is not the press or the door's, so it is left out of both steps.
  console.log(`NOTE [phone-memory] ${profile}: ready ${ready.totalMB} MB, the door module holds ${doorStep} MB ${profile === 'phone' ? 'in the hall after Enter (it starts 4 s after Enter, in steps)' : `once started (budget ${DOOR_STEP_MB[profile]})`}, pressing Enter adds ${enterStep} MB (budget ${ENTER_STEP_MB})`
    + (profile !== 'phone' ? `; in the first moments after the press ${burst} MB, ${burstFilms} more films playing` : ''));
  return { doorStep, enterStep, entered };
}

T('lab loads on an iPhone 17 Pro profile and takes the phone code', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  // the page's own phone test (Ma) reads touch and a coarse pointer: this profile must answer it as a phone does
  assert.ok(await page.evaluate(() => 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches), 'the profile does not look like a phone to the page');
}, 960_000);

T(`phone: pressing Enter adds under ${ENTER_STEP_MB} MB (the door module's share left out), the door module's early start in the hall holds under ${DOOR_STEP_MB.phone} MB`, async () => {
  const r = await steps('phone');
  assert.ok(r.enterStep <= ENTER_STEP_MB, `Enter added ${r.enterStep} MB on the phone profile, over the ${ENTER_STEP_MB} MB budget (${r.entered.films} films playing after it)`);
  const st = await page.evaluate(() => ({ wx: !!window.__WX, lazy: window.__wxLazy || null, files: performance.getEntriesByType('resource').filter(e => /\/lab\/worx\/(doors|vault)\.js/.test(e.name)).length }));
  // Dec 17 (Slain: the door module started 15 s after Enter, a second before he reached the train): it now starts 4 s after Enter while the visitor is still in the hall. Either it has not yet started
  // (nothing held) or it has, and then it was the early start (window.__wxLazy.early) and holds under the door budget.
  assert.ok(st.lazy && st.lazy.phone === true, `the glue script does not take the phone path (${JSON.stringify(st.lazy)})`);
  if (st.wx || st.lazy.asked) assert.equal(st.lazy.early, true, `the door module started in the hall for a reason other than the early start (${JSON.stringify(st.lazy)})`);
  else assert.ok(r.doorStep < 1, `the door module holds ${r.doorStep} MB before it has started`);
  assert.ok(r.doorStep <= DOOR_STEP_MB.phone, `the door module holds ${r.doorStep} MB in the hall, over the ${DOOR_STEP_MB.phone} MB budget`);
}, 960_000);

T(`walking to the train and the lock door stays under ${BUDGET_MB} MB, the door module starts on the way and holds under ${DOOR_STEP_MB.phone} MB, no graphics reset, no page errors`, async () => {
  for (let z = 9; z >= -6; z -= 1) await pose(0, z, 0);
  await measure('hall, facing the train');
  for (let z = -7; z >= -14; z -= 1) await pose(0, z, 0);
  await measure('at the train door');
  // by the train's entrance (7.5 m from the lock door) the phone has asked for the door module; its start-up ends with a dry run that sets __wxWarmMs
  await page.waitForFunction(() => !!window.__WXD && !!window.__WX && window.__wxWarmMs != null, null, { timeout: 240_000, polling: 1000 });
  const D = await page.evaluate(() => { const d = window.__WXD, p = d.getWorldPosition(d.position.clone()); return [p.x, p.z]; });
  const h = await page.evaluate(() => window.__gallery.where());
  for (let i = 1; i <= 16; i++) {
    const f = i / 16 * 0.92, x = h.x + (D[0] - h.x) * f, z = h.z + (D[1] - h.z) * f;
    await pose(x, z, Math.atan2(-(D[0] - x), -(D[1] - z)));
  }
  await frames(10);
  const lock = await measure('at the lock door');
  console.log(`NOTE [phone-memory] phone: the door module holds ${lock.door} MB at the lock door (budget ${DOOR_STEP_MB.phone})`);
  assert.ok(lock.door > 5, `the door module holds ${lock.door} MB at the lock door on the phone profile: it has not started`);
  assert.ok(lock.door <= DOOR_STEP_MB.phone, `the door module holds ${lock.door} MB on the phone profile, over the ${DOOR_STEP_MB.phone} MB budget`);
  const worst = spots.reduce((a, b) => (b.totalMB > a.totalMB ? b : a));
  console.log(`NOTE [phone-memory] worst: ${worst.name}, ${worst.totalMB} MB of ${BUDGET_MB}. Largest holders there:\n  ` + worst.top.join('\n  '));
  assert.equal(Math.max(...spots.map(s => s.lost)), 0, 'the graphics were reset (WebGL context lost)');
  assert.deepEqual(errors, [], 'page errors');
  assert.ok(worst.totalMB <= BUDGET_MB, `${worst.name}: ${worst.totalMB} MB, over the ${BUDGET_MB} MB budget (${worst.films} films playing, ${worst.filmsMB} MB of them)`);
}, 900_000);

// The view outside the train on a phone (Slain, Dec 16: on his iPhone the windows showed the old painted scenery, a strip of blurred trees
// over a flat striped band). Phones now get a baked picture of the lake (media/alpine/phone.webp, about 260 KB, asked for when the
// visitor nears the train) drawn by one shader, in place of the painted scenery; the full lake (6 MB, a second scene) stays computers-only.
// Checked from a seat by a west window: the picture arrived, the full lake's files were not asked for, the view through the glass is not
// flat, and its lower part is water (more blue than red; the painted scenery's meadow there is the other way round, 168 red to 108 blue).
T('phone: the train windows show the baked lake (its picture loads, the full lake does not, the view is not flat)', async () => {
  const t0 = Date.now();
  while (!(lakeGot.has('phone.webp') && lakeGot.has('phone-noise.webp')) && Date.now() - t0 < 120_000) await page.waitForTimeout(500);
  assert.ok(lakeGot.has('phone.webp') && lakeGot.has('phone-noise.webp'), `the baked lake's pictures did not arrive on the phone profile (asked for: ${[...lakeFiles.phone].join(', ') || 'none'})`);
  const full = [...lakeFiles.phone].filter(f => !/^phone/.test(f));
  assert.deepEqual(full, [], 'the phone profile asked for the full lake\'s files');
  await page.waitForTimeout(1500);
  await pose(-0.85, -18.3, Math.PI / 2); await frames(8);   // close to the third window on the west side, facing out
  const png = await page.screenshot({ path: path.join(OUT, 'train-window-west.png') });
  const a = await page.evaluate(async b64 => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const band = (y0, y1) => { const d = g.getImageData(img.width * .1 | 0, img.height * y0 | 0, img.width * .8 | 0, img.height * (y1 - y0) | 0).data; let r = 0, gg = 0, b = 0, s = 0, s2 = 0, n = 0;
      for (let i = 0; i < d.length; i += 4 * 5) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; s += l; s2 += l * l; n++; }
      return { r: r / n, g: gg / n, b: b / n, std: Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)) }; };
    return { view: band(.28, .75), water: band(.62, .75) };
  }, png.toString('base64'));
  console.log(`NOTE [phone-memory] train window, west: contrast ${a.view.std.toFixed(1)}, water red ${a.water.r.toFixed(0)} green ${a.water.g.toFixed(0)} blue ${a.water.b.toFixed(0)}`);
  assert.ok(a.view.std > 25, `the view through the train window is flat (contrast ${a.view.std.toFixed(1)}; the baked lake measures about 57)`);
  assert.ok(a.water.b > a.water.r, `the lower part of the window is not water (red ${a.water.r.toFixed(0)}, blue ${a.water.b.toFixed(0)}): the lake is not what is showing`);
  assert.deepEqual(errors, [], 'page errors');
}, 300_000);

// The piano (Dec 16, the iPhone ended the page 3 to 5 m into the carriage): its thirty recordings unpack to about 150 MB of sound,
// which none of the figures above count (they are graphics). Within 8 m of the piano the page fetches them. A phone must not
// unpack any until a note is played, and then only that note's; a computer unpacks all thirty, as before (checked further down).
const pianoFetched = () => page.waitForFunction(() => performance.getEntriesByType('resource').filter(e => /media\/piano\/[^/]+\.mp3/.test(e.name)).length >= 30, null, { timeout: 180_000, polling: 500 });
const unpacked = () => page.evaluate(() => window.__gallery.pianoVoice.n());
T('phone: near the piano no recording is unpacked until a note is played, then only that one', async () => {
  // the walk above ended at the lock door, inside the 8 m
  await pianoFetched();
  await page.waitForTimeout(4000); await frames(4);
  assert.equal(await unpacked(), 0, 'recordings were unpacked on the phone profile before any note was played (30 of them are about 150 MB)');
  await page.evaluate(() => window.__gallery.note(60, true));
  await page.waitForFunction(() => window.__gallery.pianoVoice.n() >= 1, null, { timeout: 60_000, polling: 250 });
  await page.waitForTimeout(2500);
  const n = await unpacked();
  await page.evaluate(() => window.__gallery.note(60, false));
  assert.equal(n, 1, `one note played, ${n} recordings unpacked`);
}, 300_000);

T(`computer: pressing Enter adds under ${ENTER_STEP_MB} MB, the door module holds under ${DOOR_STEP_MB.computer} MB`, async () => {
  await browser.close();
  const before = errors.length;
  await open('computer');
  const r = await steps('computer');
  assert.equal(r.entered.lost, 0, 'the graphics were reset (WebGL context lost)');
  assert.deepEqual(errors.slice(before), [], 'page errors');
  assert.deepEqual([...lakeFiles.computer].filter(f => /^phone/.test(f)), [], 'the computer profile asked for the phone\'s baked lake picture');
  assert.ok(r.enterStep <= ENTER_STEP_MB, `Enter added ${r.enterStep} MB on the computer profile, over the ${ENTER_STEP_MB} MB budget (${r.entered.films} films playing after it)`);
  assert.ok(r.doorStep <= DOOR_STEP_MB.computer, `the door module holds ${r.doorStep} MB on the computer profile, over the ${DOOR_STEP_MB.computer} MB budget`);
  // a computer near the piano has every recording ready before a key is pressed, as it always had
  await pose(0, -20, 0); await pianoFetched();
  await page.waitForFunction(() => window.__gallery.pianoVoice.n() >= 30, null, { timeout: 120_000, polling: 500 });
}, 1_500_000);

// Dec 16: phones got a permanent walk joystick in the bottom left corner. A computer must never show it. Runs on the computer page
// the test above left open, in the gallery (Enter pressed).
T('computer: no walk joystick is shown', async () => {
  const r = await page.evaluate(() => { const el = document.getElementById('stick'); return { has: !!el, display: el && getComputedStyle(el).display, touch: document.body.classList.contains('touch'), on: !!el && el.classList.contains('on') }; });
  assert.ok(r.has, 'the page has no #stick element at all (the phone joystick is gone?)');
  assert.ok(!r.touch && r.display === 'none' && !r.on, `a computer shows the phone joystick: ${JSON.stringify(r)}`);
});
