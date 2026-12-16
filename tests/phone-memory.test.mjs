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
// Door module: what lab/worx/doors.js holds once started, 321 (phone) and 400 (computer). The budgets leave about 40 MB
// before someone has to look.
const ENTER_STEP_MB = 60;
const DOOR_STEP_MB = { phone: 360, computer: 440 };
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';

let srv, base, browser, page;
const errors = [];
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
  const three = path.join(root, 'node_modules/three');
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//, route => {
    const rel = new URL(route.request().url()).pathname.replace(/^\/npm\/three@[\d.]+\//, '');
    const f = path.join(three, rel);
    if (!f.startsWith(three) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'missing' });
    route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
  });
  await page.route(u => !u.href.startsWith(base) && !/cdn\.jsdelivr\.net\/npm\/three@/.test(u.href) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'), r => r.abort('blockedbyclient'));
  await page.goto(base + 'lab/index.html', { waitUntil: 'commit', timeout: 120_000 });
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
  const s = { name, totalMB: MB(r.totalB), gpuMB: MB(r.texB + r.rbB + r.bufB + r.fbB), canvasMB: MB(r.canB), filmsMB: MB(r.vidB), films: r.playing.length, lost: r.lost,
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
  // the door's own start-up ends with a dry run that sets __wxWarmMs (the glue script at the end of lab/index.html)
  await page.waitForFunction(() => window.__WX && window.__wxWarmMs != null, null, { timeout: 300_000, polling: 1000 });
  const door = await measure(`${profile}: door module started`);
  if (profile === 'phone') await page.tap('#enter'); else await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(5);
  let entered = await measure(profile === 'phone' ? 'spawn' : `${profile}: just after Enter`);
  const burst = +(entered.totalMB - door.totalMB).toFixed(1), burstFilms = entered.films - door.films;
  // On a computer the press also starts the white gallery's nine far-room films, and the page's own rule pauses them again
  // within 20 frames (a third of a second on a real screen, many seconds here). The budget is for what stays.
  if (profile !== 'phone') { await frames(25); entered = await measure(`${profile}: after Enter, settled`); }
  // The door's share is read from what it made, not from ready-to-started: its start can be under way before "ready".
  const doorStep = door.door, enterStep = +(entered.totalMB - door.totalMB).toFixed(1);
  console.log(`NOTE [phone-memory] ${profile}: ready ${ready.totalMB} MB, the door module holds ${doorStep} MB once started (budget ${DOOR_STEP_MB[profile]}), pressing Enter adds ${enterStep} MB (budget ${ENTER_STEP_MB})`
    + (profile !== 'phone' ? `; in the first moments after the press ${burst} MB, ${burstFilms} more films playing` : ''));
  return { doorStep, enterStep, entered };
}

T('lab loads on an iPhone 17 Pro profile and takes the phone code', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  // the page's own phone test (Ma) reads touch and a coarse pointer: this profile must answer it as a phone does
  assert.ok(await page.evaluate(() => 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches), 'the profile does not look like a phone to the page');
}, 960_000);

T(`phone: pressing Enter adds under ${ENTER_STEP_MB} MB, the door module holds under ${DOOR_STEP_MB.phone} MB`, async () => {
  const r = await steps('phone');
  assert.ok(r.enterStep <= ENTER_STEP_MB, `Enter added ${r.enterStep} MB on the phone profile, over the ${ENTER_STEP_MB} MB budget (${r.entered.films} films playing after it)`);
  assert.ok(r.doorStep <= DOOR_STEP_MB.phone, `the door module holds ${r.doorStep} MB on the phone profile, over the ${DOOR_STEP_MB.phone} MB budget`);
}, 960_000);

T(`walking to the train and the lock door stays under ${BUDGET_MB} MB, no graphics reset, no page errors`, async () => {
  for (let z = 9; z >= -6; z -= 1) await pose(0, z, 0);
  await measure('hall, facing the train');
  for (let z = -7; z >= -14; z -= 1) await pose(0, z, 0);
  await measure('at the train door');
  await page.waitForFunction(() => !!window.__WXD && !!window.__WX, null, { timeout: 240_000, polling: 1000 });
  const D = await page.evaluate(() => { const d = window.__WXD, p = d.getWorldPosition(d.position.clone()); return [p.x, p.z]; });
  const h = await page.evaluate(() => window.__gallery.where());
  for (let i = 1; i <= 16; i++) {
    const f = i / 16 * 0.92, x = h.x + (D[0] - h.x) * f, z = h.z + (D[1] - h.z) * f;
    await pose(x, z, Math.atan2(-(D[0] - x), -(D[1] - z)));
  }
  await frames(10);
  await measure('at the lock door');
  const worst = spots.reduce((a, b) => (b.totalMB > a.totalMB ? b : a));
  console.log(`NOTE [phone-memory] worst: ${worst.name}, ${worst.totalMB} MB of ${BUDGET_MB}. Largest holders there:\n  ` + worst.top.join('\n  '));
  assert.equal(Math.max(...spots.map(s => s.lost)), 0, 'the graphics were reset (WebGL context lost)');
  assert.deepEqual(errors, [], 'page errors');
  assert.ok(worst.totalMB <= BUDGET_MB, `${worst.name}: ${worst.totalMB} MB, over the ${BUDGET_MB} MB budget (${worst.films} films playing, ${worst.filmsMB} MB of them)`);
}, 900_000);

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
  assert.ok(r.enterStep <= ENTER_STEP_MB, `Enter added ${r.enterStep} MB on the computer profile, over the ${ENTER_STEP_MB} MB budget (${r.entered.films} films playing after it)`);
  assert.ok(r.doorStep <= DOOR_STEP_MB.computer, `the door module holds ${r.doorStep} MB on the computer profile, over the ${DOOR_STEP_MB.computer} MB budget`);
  // a computer near the piano has every recording ready before a key is pressed, as it always had
  await pose(0, -20, 0); await pianoFetched();
  await page.waitForFunction(() => window.__gallery.pianoVoice.n() >= 30, null, { timeout: 120_000, polling: 500 });
}, 1_500_000);
