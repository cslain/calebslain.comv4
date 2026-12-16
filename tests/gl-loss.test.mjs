// The browser takes the graphics away (docs/todo.md rows 6 and 7; docs/audit-dec16-findings.md S2). Slain, Dec 16, iPhone: he switched
// apps during the loading bar and the page started over while he was away; after a couple of minutes away from a loaded gallery the
// picture came back wrong (flat brown walls, a smeared floor mirror, a black train window).
// What the lab page must do (__glLost, __glTick, __glReload, __glResume in lab/index.html):
//   - loading, early (green gallery not started, under 68%): hidden or not, wait for the graphics, paint the white gallery's reflection
//     picture again and carry on. No reload;
//   - loading, later: wait until the page is in front and the graphics are back (or 6 s in front without them), then load again once;
//   - after loading: the same wait, then load again once, and put the visitor back at the same place and facing with no intro card
//     (phone and computer alike; a computer is then asked for a click to take the mouse);
//   - by itself only once in any three minutes: a second loss inside that time shows a line to tap and never loops;
//   - not a crash: the quality is the same afterwards (the phone's crash mark is cleared before the reload).
// The loss is forced with the WEBGL_lose_context extension (loseContext, then restoreContext), and "hidden" is simulated by answering
// document.hidden with true and sending visibilitychange. Headless Chromium with software drawing. A real iPhone going to the
// background, and Safari's own restore, cannot be tested here.
// Pictures before and after must match within a small mean difference (0 to 255, 160x90, see tests/lib/pixels.mjs); two different
// places must differ by much more, or the comparison says nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { analyse, difference, differenceBlocks, looksDrawn } from './lib/pixels.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'tests/.out/gl-loss');
fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.env.GL_GROUP;   // 'phone' or 'computer' runs one half
const MATCH = +process.env.GL_MATCH || 8;
const TRAIN_MATCH = 20;   // the window view moves, see below   // largest mean picture difference that still counts as the same picture
let srv, base, env, page, log, mobile, tag;
const T = (name, fn) => test(`gl-loss ${tag}: ${name}`, { timeout: 1_800_000 }, fn);
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const origin = () => page.evaluate(() => performance.timeOrigin);
const pct = n => page.waitForFunction(n => (parseInt(document.getElementById('loadpct').textContent, 10) || 0) >= n, n, { timeout: 600_000, polling: 100 });
const ready = () => page.waitForFunction(() => window.__gallery && window.__gallery.ready === true && !document.getElementById('enter').disabled, null, { timeout: 900_000, polling: 500 });
const reloaded = t0 => page.waitForFunction(t0 => performance.timeOrigin !== t0, t0, { timeout: 180_000, polling: 200 });
const quality = () => page.evaluate(() => window.__T('Rc[vs].name'));
const loadMsg = () => page.evaluate(() => document.getElementById('loadmsg').textContent);
const gone = () => page.evaluate(() => document.getElementById('intro').classList.contains('gone'));
const clearGuard = () => page.evaluate(() => sessionStorage.removeItem('cs_gl_reload'));   // "three minutes have passed"
const lose = () => page.evaluate(() => window.__lose());
const loseAndRestore = () => page.evaluate(() => { window.__lose(); setTimeout(() => window.__restore(), 400); });
const state = () => page.evaluate(() => { const s = window.__glS; return { lost: s.lost, n: s.n, rebuilt: s.rebuilt, reloads: s.reloads }; });

async function open(isMobile, hold = null) {
  if (env) await env.browser.close();
  mobile = isMobile; tag = isMobile ? 'phone' : 'computer';
  env = await openPage({ root, base, url: 'lab/index.html', mobile, hook: true, films: false, lock: false, hold, label: 'gl-loss ' + tag,
    onPage: p => p.addInitScript(() => {
      document.hasFocus = () => false;   // the page's own frame-rate watch lowers the quality on this slow software renderer; it only runs with focus
      let hid = false;
      Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true });
      Object.defineProperty(document, 'visibilityState', { get: () => (hid ? 'hidden' : 'visible'), configurable: true });
      window.__hide = h => { hid = h; document.dispatchEvent(new Event('visibilitychange')); };
      window.__lose = () => { window.__ext = document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__ext.loseContext(); };   // asked now: a lost context gives no extension
      window.__restore = () => window.__ext.restoreContext();
    }) });
  ({ page, log } = env);
}
const shot = async name => {
  await frames(8); await page.waitForTimeout(1500); await frames(4);
  return page.screenshot({ path: path.join(OUT, `${tag}-${name}.png`), scale: 'css' });
};
async function enter() {
  if (await gone()) return;
  if (mobile) await page.tap('#enter'); else await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(6);
}
async function startAt(x, z, yaw, pitch = 0) { await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, pitch]); }

test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); base = `http://127.0.0.1:${srv.port}/`; });
test.after(async () => { await env?.browser.close(); await srv?.close(); });

let q0, shotEarly, lastReload;
async function profile(isMobile) {
  tag = isMobile ? 'phone' : 'computer';
  T('loading, early, page hidden: waits, nothing starts over, back in front the white gallery picture is painted again and loading carries on', async () => {
    await open(isMobile, /data\/gallery2\.json/);
    await pct(6);
    const t0 = await origin();
    await page.evaluate(() => { window.__hide(true); window.__lose(); });
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__restore());
    await page.waitForTimeout(3000);
    assert.equal(await origin(), t0, 'the page loaded itself again while it was hidden');
    assert.equal((await state()).lost, true, 'the page does not know the graphics are gone');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('slain-galleries-running')), null, 'the crash mark is set while the page is hidden');
    await page.evaluate(() => window.__hide(false));
    await page.waitForFunction(() => window.__glS.rebuilt === 1, null, { timeout: 30_000 });
    assert.equal(await origin(), t0, 'the page loaded itself again although only the white gallery had been painted');
    assert.doesNotMatch(await loadMsg(), /graphics were reset/, 'the loading line still says the graphics were reset');
    await env.release();
    await ready();
    assert.equal(await origin(), t0, 'the page started over before it was ready');
    q0 = await quality();
    assert.equal(await page.evaluate(() => window.__T('__LV0')), false);
    await enter(); await startAt(0, 5, 0);
    shotEarly = await shot('hall-after-early-loss');
    const a = await analyse(page, shotEarly);
    assert.ok(looksDrawn(a), 'the hall is not drawn after an early loss ' + JSON.stringify(a));
    assert.deepEqual(log.pageErrors, [], 'page errors');
  });

  // after Enter: stand somewhere, take a picture, lose the graphics, and expect to be back there with the same picture
  const SPOTS = [['hall', 0, 5, 0, 0], ['train window', -0.85, -18.3, Math.PI / 2, 0], ['white gallery', 0, -50, 0, -0.45]];   // the white gallery one looks down at the mirror floor
  const shots = {};
  for (const [name, x, z, yaw, pitch] of SPOTS) T(`after Enter, ${name}: hidden, nothing starts over; in front, one reload, back at the same place and picture, no card, same quality`, async () => {
    await clearGuard();
    await enter();
    await startAt(x, z, yaw, pitch);
    if (name === 'train window') {   // face west, towards the window and the lake outside it
      const west = () => page.evaluate(() => window.__T('(()=>{let v=new W;Mn.getWorldDirection(v);return v.x})()'));
      await frames(2);
      if ((await west()) > 0) { await startAt(x, z, -yaw); await frames(2); }
      assert.ok((await west()) < -0.9, 'not facing west');
    }
    const before = await shot(name.replace(/ /g, '-') + '-before');
    const p0 = await page.evaluate(() => ({ w: window.__gallery.where(), yaw: window.__T('et.yaw'), pitch: window.__T('et.pitch') }));
    const t0 = await origin();
    await page.evaluate(() => { window.__hide(true); window.__lose(); });
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__restore());
    await page.waitForTimeout(3000);
    assert.equal(await origin(), t0, `${name}: the page loaded itself again while it was hidden`);
    await page.evaluate(() => window.__hide(false));
    await reloaded(t0);
    await ready();
    await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 }).catch(() => assert.fail(`${name}: the intro card was shown after the reload`));
    await frames(4);
    if (!isMobile) await page.waitForFunction(() => document.getElementById('resume').classList.contains('show') && !document.body.classList.contains('drag'), null, { timeout: 30_000 }).catch(() => assert.fail(`${name}: a computer was not shown the "click to resume" prompt (or was dropped into drag-to-look)`));
    const p1 = await page.evaluate(() => ({ w: window.__gallery.where(), yaw: window.__T('et.yaw'), pitch: window.__T('et.pitch') }));
    assert.ok(Math.hypot(p1.w.x - p0.w.x, p1.w.z - p0.w.z) < 0.1 && p1.w.adv === p0.w.adv, `${name}: back at ${JSON.stringify(p1.w)}, not at ${JSON.stringify(p0.w)}`);
    assert.ok(Math.abs(p1.yaw - p0.yaw) < 0.02 && Math.abs(p1.pitch - p0.pitch) < 0.02, `${name}: facing ${p1.yaw}, ${p1.pitch}, not ${p0.yaw}, ${p0.pitch}`);
    assert.equal(await quality(), q0, `${name}: the page came back at a different quality (a loss is not a crash)`);
    assert.equal(await page.evaluate(() => window.__T('__LV0')), false, `${name}: the crash mark was left set`);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('cs_gl_place')), null, `${name}: the saved place was not used up`);
    const after = await shot(name.replace(/ /g, '-') + '-after');
    const a = await analyse(page, after);
    // The scenery outside the train window scrolls with the train (and the sun moves on the curtains), so two pictures of it are never
    // alike in detail. There the pictures are compared in four big blocks (overall light and colour, limit TRAIN_MATCH, a black window
    // scores about 100) and the window must be drawn.
    const win = name === 'train window';
    const d = win ? await differenceBlocks(page, before, after, 2, 2) : await difference(page, before, after), limit = win ? TRAIN_MATCH : MATCH;
    shots[name] = after;
    console.log(`NOTE [gl-loss ${tag}] ${name}: picture difference before/after ${d} (limit ${limit}), after: ${a.colours} colours, contrast ${a.std}`);
    assert.ok(a.colours > (name === 'train window' ? 60 : 20) && a.std > 12, `${name}: the picture after the reload is flat (${JSON.stringify(a)})`);
    assert.ok(d < limit, `${name}: the picture after the reload differs from the one before the loss (mean difference ${d})`);
    if (name === 'hall') {
      const e = await difference(page, shotEarly, after);
      console.log(`NOTE [gl-loss ${tag}] hall after an early loss against hall after a late one: ${e}`);
      assert.ok(e < MATCH, `the hall after an early loss (carried on, not reloaded) differs from a fresh load's (mean difference ${e})`);
    }
    shots[name + ' before'] = before;
  });
  T('the places do look different from each other (the picture comparison means something)', async () => {
    const d1 = await difference(page, shots['hall'], shots['train window']), d2 = await difference(page, shots['hall'], shots['white gallery']);
    console.log(`NOTE [gl-loss ${tag}] hall against train window ${d1}, hall against white gallery ${d2}`);
    assert.ok(d1 > 2 * MATCH && d2 > 2 * MATCH, `different places differ by only ${d1} and ${d2}`);
  });
  T('after Enter, a second loss inside three minutes: a line, no reload by itself', async () => {
    await enter();
    const t0 = await origin();
    await page.evaluate(() => sessionStorage.setItem('cs_gl_reload', String(Date.now())));
    await loseAndRestore();
    await page.waitForTimeout(5000);
    assert.equal(await origin(), t0, 'the page loaded itself again a second time inside three minutes');
    assert.match(await page.evaluate(() => (document.getElementById('glnote') || {}).textContent || ''), /reset again.*Tap here/, 'no line to tap');
  });

  T('loading, late, a loss: one reload by itself, to the intro card, same quality; a second loss inside three minutes: a line to tap, no reload', async () => {
    await clearGuard();
    let t0 = await origin();
    await page.reload({ waitUntil: 'commit' });
    await reloaded(t0);
    await pct(72);
    t0 = await origin();
    await loseAndRestore();
    await reloaded(t0);
    await pct(72);
    assert.equal((await page.evaluate(() => window.__glS)).reloads, 0);
    t0 = await origin();
    await loseAndRestore();
    await page.waitForTimeout(8000);
    assert.equal(await origin(), t0, 'the page loaded itself again a second time inside three minutes');
    assert.match(await loadMsg(), /reset again.*Tap here/, 'no line to tap');
    await page.evaluate(() => document.getElementById('loader').click());
    await reloaded(t0);
    await ready();
    assert.equal(await gone(), false, 'a loss during loading skipped the intro card');
    assert.equal(await quality(), q0, 'the page came back at a different quality');
    assert.equal(await page.evaluate(() => window.__T('__LV0')), false, 'the crash mark was left set');
    await page.waitForTimeout(6000);
    assert.deepEqual(log.pageErrors, [], 'page errors');
  });
}
if (ONLY !== 'computer') await profile(true);
if (ONLY !== 'phone') await profile(false);
