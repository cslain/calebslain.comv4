// Phone toggle buttons on the lab page (Dec 17): a small row bottom right, RUN and LIGHT. Phone profile (iPhone 13, 390x844), real touch events.
//   1. not on the intro card; after Enter two buttons, >= 44 px tall, inside the screen, in portrait and in landscape (844x390)
//   2. nothing in the row overlaps PIECES FOUND, PORTFOLIO VIEW, the joystick or the full screen button
//   3. the joystick is bottom left and walks (its own checks are in phone-tap.test.mjs); RUN on doubles the speed over the same drag, off again returns it
//   4. LIGHT turns the page's own flashlight (night mode) on and off, and the button shows it
//   5. a tap on a button reaches nothing behind it (no touch or click on the picture, no page opens) and a drag that starts on one does not turn the view
//   6. the row hides under portfolio view, the old keypad and the lock pad
//   7. no button on a computer profile (checked by the "pointer fine" test of the page: body has no .touch class, the row stays display none)
//   8. no page errors
// TEST_MOBILE_DPR=2 and TOGGLES_SHOTS=<folder> save the pictures. Headless Chromium with software rendering, not Safari or an iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.TOGGLES_SHOTS || path.join(root, 'tests/.out/phone-toggles');
fs.mkdirSync(SHOTS, { recursive: true });
let srv, env, page, log, cdp;
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const T = (name, fn, timeout = 1_200_000) => test(`phone-toggles: ${name}`, { timeout }, fn);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const rects = () => page.evaluate(() => {
  const r = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const row = document.getElementById('tgls');
  const shown = e => e && getComputedStyle(e).display !== 'none' && !e.hidden && e.getClientRects().length > 0;
  return { vw: innerWidth, vh: innerHeight, rowShown: shown(row), row: r(row), buttons: [...row.children].map(r),
    others: Object.fromEntries(['cluebar', 'catalogue', 'stick', 'fsbtn'].map(id => { const e = document.getElementById(id); return [id, shown(e) ? r(e) : null]; })) };
});
const overlap = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
const state = () => page.evaluate(() => ({ run: window.__T('__runOn'), night: window.__T('lr'), light: window.__T('rs.intensity'), speed: window.__T('Math.hypot(et.vx,et.vz)'), pressed: [...document.querySelectorAll('#tgls button')].map(b => b.getAttribute('aria-pressed')) }));
const shot = name => page.screenshot({ path: path.join(SHOTS, name + '.png') });
const tapAt = async (x, y) => { await touch('touchStart', x, y); await page.waitForTimeout(70); await touch('touchEnd'); };
const centre = async i => page.evaluate(i => { const b = document.querySelectorAll('#tgls button')[i].getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, i);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=hall&mute=1', mobile: true, hook: true, films: false, label: 'phone-toggles' });
  ({ page, log } = env);
  cdp = await page.context().newCDPSession(page);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

T('no row on the intro card; Enter; the row appears', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await frames(2);
  assert.equal((await rects()).rowShown, false, 'the row shows on the intro card');
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(4);
  const r = await rects();
  assert.ok(r.rowShown, 'no row after Enter');
  assert.equal(r.buttons.length, 2, 'not two buttons');
});

for (const [label, size] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }]]) {
  T(`${label}: size, place, nothing overlaps`, async () => {
    await page.setViewportSize(size); await frames(3);
    await page.evaluate(() => window.__gallery.setPose(0, 5, 0, 0)); await frames(3);
    const r = await rects();
    console.log(`NOTE [phone-toggles] ${label} ${r.vw}x${r.vh}: row ${JSON.stringify(r.row)}, buttons ${r.buttons.map(b => `${b.w.toFixed(0)}x${b.h.toFixed(0)}`)}, chip ${JSON.stringify(r.others.cluebar)}`);
    for (const b of r.buttons) {
      assert.ok(b.h >= 44, `a button is ${b.h} px tall`);
      assert.ok(b.l >= 0 && b.r <= r.vw && b.t >= 0 && b.b <= r.vh, 'a button is partly off screen');
    }
    assert.ok(r.row.r > r.vw * .6 && r.row.b > r.vh * .5, 'the row is not at the bottom right');
    for (const [k, o] of Object.entries(r.others)) if (o) for (const b of r.buttons) assert.ok(!overlap({ l: b.l, t: b.t, r: b.r, b: b.b }, o), `a button overlaps ${k}`);
    assert.ok(r.others.cluebar, 'PIECES FOUND is not shown'); assert.ok(r.others.catalogue, 'PORTFOLIO VIEW is not shown'); assert.ok(r.others.stick, 'the joystick is not shown');
    assert.ok(r.others.stick.l < r.vw * .3 && r.others.stick.b > r.vh * .6, 'the joystick is not bottom left');
    await shot(`${label}-off`);
  });
}

T('the piece found card clears the row', async () => {
  await page.setViewportSize({ width: 390, height: 844 }); await frames(2);
  await page.evaluate(() => { document.getElementById('clue').classList.add('show'); });
  await frames(2);
  const o = await page.evaluate(() => { const a = document.getElementById('clue').getBoundingClientRect(), b = document.getElementById('tgls').getBoundingClientRect(); return { clueBottom: a.bottom, rowTop: b.top, rowBottom: b.bottom, clueTop: a.top }; });
  await page.evaluate(() => document.getElementById('clue').classList.remove('show'));
  assert.ok(o.clueBottom <= o.rowTop, `the piece found card (bottom ${o.clueBottom}) overlaps the row (top ${o.rowTop})`);
});

T('RUN doubles the speed over the same drag; a second tap turns it off', async () => {
  await page.setViewportSize({ width: 390, height: 844 }); await frames(2);
  const drag = async () => {
    await page.evaluate(() => window.__gallery.setPose(0, 5, 0, 0)); await frames(2);
    const s = await page.evaluate(() => { const r = document.getElementById('stick').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await touch('touchStart', s[0], s[1]); await touch('touchMove', s[0], s[1] - 20); await page.waitForTimeout(200);
    for (let i = 0; i < 3; i++) { await touch('touchMove', s[0], s[1] - 60 - i); await page.waitForTimeout(150); }
    await frames(5);
    const v = (await state()).speed;
    await touch('touchEnd'); await frames(3);
    return v;
  };
  const v0 = await drag();
  const [bx, by] = await centre(0);
  await tapAt(bx, by); await frames(2);
  let st = await state();
  assert.equal(st.run, true, 'the tap on RUN did not turn it on'); assert.equal(st.pressed[0], 'true', 'RUN does not show it is on');
  await shot('portrait-run-on-before-walk');
  const v1 = await drag();
  console.log(`NOTE [phone-toggles] speed over the same drag: ${v0.toFixed(2)} m/s off, ${v1.toFixed(2)} m/s on, ratio ${(v1 / v0).toFixed(2)}`);
  assert.ok(v0 > 1, `no walk (${v0})`);
  assert.ok(v1 / v0 > 1.8 && v1 / v0 < 2.2, `RUN gave ${(v1 / v0).toFixed(2)} times the speed, the Shift run is 2`);
  await tapAt(bx, by); await frames(2);
  st = await state(); assert.equal(st.run, false, 'a second tap did not turn RUN off');
  const v2 = await drag();
  assert.ok(Math.abs(v2 / v0 - 1) < .05, `speed after RUN off ${v2} against ${v0}`);
  await tapAt(bx, by); await frames(2);   // leave it on for the pictures
});

T('LIGHT turns the flashlight (night mode) on and off, and costs', async () => {
  const [bx, by] = await centre(1);
  const f0 = await page.evaluate(() => new Promise(r => { const t = performance.now(); let n = 0; const f = () => { if (++n >= 3) r((performance.now() - t) / 3); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  let st = await state(); assert.equal(st.night, false); assert.ok(st.light < .01);
  const t0 = Date.now(); await tapAt(bx, by);
  const f1 = await page.evaluate(() => new Promise(r => { const t = performance.now(); let n = 0; const f = () => { if (++n >= 3) r((performance.now() - t) / 3); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  await frames(6);
  st = await state();
  console.log(`NOTE [phone-toggles] LIGHT on: night ${st.night}, flashlight intensity ${st.light.toFixed(1)}; frame ms before ${f0.toFixed(0)}, three frames right after the tap ${f1.toFixed(0)} (software drawing)`);
  assert.equal(st.night, true, 'the tap did not turn night mode on'); assert.ok(st.light > 5, 'the flashlight is not lit'); assert.equal(st.pressed[1], 'true');
  const lights = await page.evaluate(() => window.__T('(()=>{let n=0;sn.traverse(o=>{o.isLight&&n++});return n})()')).catch(() => null);
  console.log(`NOTE [phone-toggles] lights in the scene while on: ${lights}`);
  await shot('portrait-on');
  await page.setViewportSize({ width: 844, height: 390 }); await frames(4); await shot('landscape-on');
  await page.setViewportSize({ width: 390, height: 844 }); await frames(3);
  await tapAt(bx, by); await frames(8);
  st = await state(); assert.equal(st.night, false, 'a second tap did not turn it off'); assert.ok(st.light < 1, 'the flashlight stayed lit'); assert.equal(st.pressed[1], 'false');
});

T('a tap on a button reaches nothing behind it; a drag from a button does not turn the view', async () => {
  await page.evaluate(() => { window.__hits = []; for (const t of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) document.getElementById('view').addEventListener(t, () => window.__hits.push(t), true); });
  const yaw0 = await page.evaluate(() => window.__T('et.yaw')), run0 = (await state()).run;
  const [bx, by] = await centre(0);
  await tapAt(bx, by); await frames(2); await tapAt(bx, by); await frames(2);   // flip, flip back
  await touch('touchStart', bx, by); for (let i = 1; i <= 5; i++) { await touch('touchMove', bx - i * 18, by - i * 4); await page.waitForTimeout(100); } await touch('touchEnd'); await frames(3);
  const hits = await page.evaluate(() => window.__hits.slice()), yaw1 = await page.evaluate(() => window.__T('et.yaw'));
  assert.deepEqual(hits, [], `the picture saw ${hits}`);
  assert.equal(yaw1, yaw0, 'a drag that started on a button turned the view');
  assert.equal(await page.evaluate(() => !document.getElementById('modal').hidden), false, 'a page opened');
  assert.equal((await state()).run, run0, 'a drag left RUN in a changed state');   // two taps flip it twice; the drag is not a click
});

T('the row hides under portfolio view, the old keypad and the lock pad, and comes back', async () => {
  const shown = async () => (await rects()).rowShown;
  await page.evaluate(() => window.__T('gp()')); await frames(3);
  assert.equal(await shown(), false, 'the row shows in portfolio view');
  await page.evaluate(() => window.__T('Xh()')); await frames(3);
  assert.equal(await shown(), true, 'the row did not come back after portfolio view');
  if (await page.evaluate(() => typeof window.__wxPad === 'function')) {
    await page.evaluate(() => window.__wxPad()); await frames(4);
    const open = await page.evaluate(() => window.__padState && window.__padState().open);
    console.log(`NOTE [phone-toggles] lock pad open: ${open}`);
    assert.equal(await shown(), false, 'the row shows with the lock pad up');
    await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); }); await frames(4);
  }
  await page.evaluate(() => { window.__wxPad = undefined; window.__T('Gh()'); }); await frames(3);
  assert.equal(await shown(), false, 'the row shows with the keypad up');
  await page.evaluate(() => window.__T('Pc()')); await frames(3);
  assert.equal(await shown(), true, 'the row did not come back after the keypad');
});

T('no page errors', async () => {
  assert.deepEqual(log.pageErrors, []);
});
