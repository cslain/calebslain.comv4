// Phone memory on the lab page (Slain, Dec 16: the lab crashed three times on his iPhone 17 Pro, near the lock door and once
// walking toward the train). An iPhone 17 Pro profile (402 x 874, 3x, touch, Safari's name), so the page takes its phone code.
// Walks from the spawn to the train and on to the lock door, and adds up what the page holds at each spot: textures, picture
// buffers, geometry and the canvas (from the WebGL calls, tests/lib/gpumem.js), 2D canvases, and each playing film as 8 frames.
// Headless Chromium with software rendering, not Safari: Safari keeps copies this cannot see, so the real figure is higher.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { ARGS } from './lib/page.mjs';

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
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';

let srv, browser, page;
const errors = [];
const spots = [];
const MB = b => +(b / 1048576).toFixed(1);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  const base = `http://127.0.0.1:${srv.port}/`;
  const { chromium } = require('playwright');
  browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ userAgent: UA, viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.addInitScript({ path: path.join(root, 'tests/lib/gpumem.js') });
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
    top: r.groups.slice(0, 15).map(g => `${MB(g.b)} MB  ${g.n}x ${g.label}`) };
  spots.push(s);
  console.log(`NOTE [phone-memory] ${name}: ${s.totalMB} MB (graphics ${s.gpuMB}, 2D canvases ${s.canvasMB}, ${s.films} films ${s.filmsMB})`);
  return s;
};

const T = (name, fn, timeout = 600_000) => test(`phone-memory: ${name}`, { timeout }, fn);

T('lab loads on an iPhone 17 Pro profile and takes the phone code', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  // the page's own phone test (Ma) reads touch and a coarse pointer: this profile must answer it as a phone does
  assert.ok(await page.evaluate(() => 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches), 'the profile does not look like a phone to the page');
}, 960_000);

T(`walking to the train and the lock door stays under ${BUDGET_MB} MB, no graphics reset, no page errors`, async () => {
  await frames(5);
  await measure('spawn');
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
