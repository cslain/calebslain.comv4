// The lock pad, round two (Dec 17, Slain on his iPhone): (1) a tap or click outside the pad's picture closes it, Esc closes it on a computer, a drag that starts on a ring and ends
// outside does not; (2) the pad's guide (the four right symbols breathing inside a dashed ring and brackets, the rest dimmed) shows only when every piece is found; (3) the first
// beat after ENTER is the calm opening chosen by PAD_OPENING (default D until E lands), with no white flip and no dial rushing outward, and ?padopen= picks another in the lab.
// It runs the real pad: the code of openLockPad and padOpening is read out of lab/worx/doors.js as text (the way the cipher demo does), so it cannot drift from the door. The page
// does not load the gallery, so it takes seconds. The glue's side (the page un-hiding #codeis, the door's modal handing control back) is in tests/phone-pad-round2.test.mjs.
// Headless Chromium with software rendering: not Safari, not a real iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let srv;
test.before(async () => { srv = await startServer({ root }); });
test.after(async () => { await srv.close(); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const STUB = 'lab/pad-test-blank.html';   // answered by the test itself (no such file): the page is only a place to run the pad in

// Puts the real pad on a blank page: window.__openPad(kind) opens it; window.__closed and window.__opened count the close and the open callbacks.
async function load({ mobile, query = '' }) {
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: STUB + query, mobile, films: false, label: 'pad-round2',
    onPage: p => p.route(/pad-test-blank\.html/, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0;background:#020">' })) });
  const { page } = env;
  await page.evaluate(async () => {
    const b = document.createElement('base'); b.href = '../'; document.head.append(b);   // the lab's own mark; ?padopen= is read only where it is (the lab)
    const GMETA = (await import(new URL('/lab/worx/glyphs/glyphs.js', location.origin))).default;
    const lines = (await (await fetch('/lab/worx/doors.js')).text()).split('\n');
    const one = (re, what) => { const m = lines.filter(l => re.test(l)); if (m.length !== 1) throw new Error(`doors.js: expected one line for ${what}, found ${m.length}`); return m[0]; };
    const a = lines.findIndex(l => l.startsWith('export function openLockPad(')), z = lines.indexOf('}', a), p = lines.findIndex(l => l.startsWith('const PAD_OPENING='));
    if (a < 0 || z < 0 || p < 0 || p > a) throw new Error('doors.js: openLockPad or PAD_OPENING not found');
    const head = [one(/^const GCELL=\{\};function glyphCell\(/, 'glyphCell'), one(/^function drawGlyph\(/, 'drawGlyph'), one(/^const TAU=Math\.PI\*2,G=/, 'TAU and G'),
      one(/^const sm=\(/, 'sm'), one(/^const wrap=/, 'wrap'), one(/^const BR_LINES=.*JFONT=/, 'JFONT'), one(/^const KPW=.*CODE=\[/, 'CODE'), one(/^const PAD_CODE=/, 'PAD_CODE')];
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('glyph atlas failed')); i.src = new URL('/lab/worx/glyphs/atlas.webp', location.origin).href; });
    const real = new Function('GLY', head.join('\n') + '\n' + lines.slice(p, a).join('\n') + '\n' + lines.slice(a, z + 1).join('\n').replace(/^export /, '') + '\nreturn {openLockPad};')({ img, meta: GMETA, tints: {} });
    window.__closed = 0; window.__opened = 0;
    window.__openPad = () => real.openLockPad('dial', () => { window.__closed++; }, () => { window.__opened++; });
    const e = document.createElement('span'); e.id = 'codeis'; e.hidden = true; document.body.append(e);   // what the page un-hides once every piece is found
  });
  return env;
}
const geo = page => page.evaluate(() => { const r = document.querySelector('canvas[style*="object-fit"]').getBoundingClientRect(), k = Math.min(r.width / 460, r.height / 640);
  const ox = r.left + (r.width - 460 * k) / 2, oy = r.top + (r.height - 640 * k) / 2; return { box: [r.left, r.top, r.width, r.height], ox, oy, k, w: window.innerWidth, h: window.innerHeight }; });
const at = (g, px, py) => [g.ox + px * g.k, g.oy + py * g.k];   // a point of the pad's 460 x 640 picture, on the screen
const st = page => page.evaluate(() => window.__padState());
async function fresh(page) { await page.evaluate(() => { if (window.__padState && window.__padState().open) dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); window.__closed = 0; window.__opened = 0; window.__openPad(); }); await sleep(400); }
// a touch drag by hand (the touchscreen helper only taps)
async function touchDrag(page, from, to) {
  const c = await page.context().newCDPSession(page), pt = ([x, y]) => [{ x, y, id: 1 }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(from) });
  for (let i = 1; i <= 8; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt([from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8]) }); await sleep(30); }
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await c.detach(); await sleep(200);
}

test('pad: phone, a tap outside the picture closes it; a tap inside, a tap on a ring or a drag ending outside does not', async () => {
  const { browser, page, log } = await load({ mobile: true });
  try {
    await fresh(page);
    const g = await geo(page);
    // inside the picture: empty frame, then a ring, then the ENTER button's neighbour, none of which may close it
    for (const [px, py] of [[40, 600], [230 + 178, 268], [60, 330]]) { await page.touchscreen.tap(...at(g, px, py)); await sleep(250); assert.equal((await st(page)).open, true, `a tap inside the picture at ${px},${py} closed the pad`); }
    // a drag that starts on the outer ring and ends in the dark outside the picture
    await touchDrag(page, at(g, 230 + 178, 268), [4, g.h - 4]);
    assert.equal((await st(page)).open, true, 'a ring drag that ended outside closed the pad');
    assert.equal(await page.evaluate(() => window.__closed), 0);
    // outside: the far corner of the screen, then (reopened) the letterbox band inside the canvas box above the picture, then the small cross
    await page.touchscreen.tap(6, 6); await sleep(300);
    assert.equal((await st(page)).open, false, 'a tap in the dark outside did not close the pad');
    assert.equal(await page.evaluate(() => [window.__closed, window.__opened]).then(String), '1,0', 'closing should call onClose once and leave the door locked');
    await fresh(page);
    const g2 = await geo(page), band = g2.oy - g2.box[1];
    if (band > 6) { await page.touchscreen.tap(g2.ox + 40, g2.box[1] + band / 2); await sleep(300); assert.equal((await st(page)).open, false, `a tap in the box's empty band (${band.toFixed(0)} px) did not close the pad`); await fresh(page); }
    else console.log('NOTE [pad-round2] no letterbox band on this phone shape; band tap skipped');
    const g3 = await geo(page); await page.touchscreen.tap(...at(g3, 460 - 40, 40)); await sleep(300);
    assert.equal((await st(page)).open, false, 'the cross in the top right corner did not close the pad');
    assert.deepEqual(log.pageErrors, []);
  } finally { await browser.close(); }
});

test('pad: computer, Esc closes it, a click outside closes it, a ring drag ending outside does not', async () => {
  const { browser, page, log } = await load({ mobile: false });
  try {
    await fresh(page); await page.keyboard.press('Escape'); await sleep(250);
    assert.equal((await st(page)).open, false, 'Esc did not close the pad');
    await fresh(page); let g = await geo(page);
    await page.mouse.move(...at(g, 230 + 178, 268)); await page.mouse.down(); await page.mouse.move(g.w - 8, g.h - 8, { steps: 8 }); await page.mouse.up(); await sleep(250);
    assert.equal((await st(page)).open, true, 'a ring drag that ended outside closed the pad');
    await page.mouse.click(6, 6); await sleep(250);
    assert.equal((await st(page)).open, false, 'a click in the dark outside did not close the pad');
    await fresh(page); g = await geo(page);
    await page.mouse.click(...at(g, 40, 600)); await sleep(250);
    assert.equal((await st(page)).open, true, 'a click inside the picture closed the pad');
    await page.mouse.click(...at(g, 460 - 40, 40)); await sleep(250);
    assert.equal((await st(page)).open, false, 'the cross did not close the pad');
    assert.deepEqual(log.pageErrors, []);
  } finally { await browser.close(); }
});

// brightness around the outer ring's right glyph (the slot's top glyph) and a count of lit pixels in a box of the pad's own units
const litIn = (page, [bx, by, bw, bh]) => page.evaluate(([bx, by, bw, bh]) => { const c = document.querySelector('canvas[style*="object-fit"]'), k = c.width / 460, d = c.getContext('2d').getImageData(bx * k, by * k, bw * k, bh * k).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i + 1]; return s / (bw * k * bh * k); }, [bx, by, bw, bh]);

test('pad: the guide (lit right symbols) shows only when every piece is found; the right code opens either way', async () => {
  const { browser, page, log } = await load({ mobile: true });
  try {
    await fresh(page); await page.evaluate(() => window.__padSet()); await sleep(600);
    const BOX = [190, 56, 80, 70];   // around the outer ring's glyph in the slot (centre 230, 268 - 178)
    assert.equal((await st(page)).hint, false, 'the pad shows its guide with the pieces not all found');
    const dim = await litIn(page, BOX);
    await page.evaluate(() => { document.getElementById('codeis').hidden = false; }); await sleep(700);
    assert.equal((await st(page)).hint, true, 'the pad does not show its guide when every piece is found');
    const lit = await litIn(page, BOX);
    console.log(`NOTE [pad-round2] slot glyph brightness, guide off ${dim.toFixed(1)}, on ${lit.toFixed(1)}`);
    assert.ok(lit > dim * 1.35, `the guide adds little round the right glyph (off ${dim.toFixed(1)}, on ${lit.toFixed(1)})`);
    // hide it again: back to no guide, and the right code still solves
    await page.evaluate(() => { document.getElementById('codeis').hidden = true; }); await sleep(500);
    assert.equal((await st(page)).hint, false);
    await page.evaluate(() => window.__padSolve()); await sleep(300);
    assert.equal((await st(page)).result, true, 'the right code did not open the pad without the guide');
    assert.deepEqual(log.pageErrors, []);
  } finally { await browser.close(); }
});

// What the first 300 ms after ENTER look like, sampled every frame: how much of the pad is near white, and where the outer ring's left edge sits on the row through the dial's centre
async function firstBeat(page) {
  await page.evaluate(() => window.__padSet()); await sleep(900);
  const pre = await page.evaluate(() => window.__padState().result);
  assert.notEqual(pre, true);
  return page.evaluate(() => new Promise(done => {
    const c = document.querySelector('canvas[style*="object-fit"]'), x = c.getContext('2d'), k = c.width / 460, out = [], t0 = performance.now();
    const sample = () => { const d = x.getImageData(0, 0, c.width, c.height).data; let w = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 205 && d[i + 1] > 205 && d[i + 2] > 205) w++;
      const row = x.getImageData(0, Math.round(268 * k), c.width, 1).data; let left = -1; for (let px = Math.round(24 * k); px < c.width / 2; px++) if (row[px * 4 + 1] > 70) { left = px / k; break; }
      out.push({ t: Math.round(performance.now() - t0), white: w / (c.width * c.height), left: +left.toFixed(1) }); };
    window.__padSolve(); const tick = () => { sample(); if (performance.now() - t0 < 300) requestAnimationFrame(tick); else done(out); }; requestAnimationFrame(tick);
  }));
}

test('pad: the default opening has no white flip and no dial rushing outward in its first 300 ms; ?padopen= picks another; "current" does flip', async () => {
  let env = await load({ mobile: false });
  try {
    await fresh(env.page);
    const s = await st(env.page);
    assert.equal(s.opening, 'D', 'the default opening is not D (it becomes E once E is in the door)');
    const beat = await firstBeat(env.page);
    console.log('NOTE [pad-round2] default opening, first 300 ms: ' + beat.map(b => `${b.t}ms white ${(b.white * 100).toFixed(2)}% edge ${b.left}`).join(' | '));
    const left0 = 33;   // the outer ring's left edge on the dial's centre row, in the pad's units, before the solve
    for (const b of beat) { assert.ok(b.white < .02, `a white flip: ${(b.white * 100).toFixed(1)}% of the pad near white at ${b.t} ms`); assert.ok(Math.abs(b.left - left0) <= 2, `the dial changed size: its edge moved from ${left0} to ${b.left} at ${b.t} ms`); }
    assert.deepEqual(env.log.pageErrors, []);
  } finally { await env.browser.close(); }
  env = await load({ mobile: false, query: '?padopen=D2' });
  try {
    await fresh(env.page);
    assert.equal((await st(env.page)).opening, 'D2', '?padopen=D2 did not select D2');
  } finally { await env.browser.close(); }
  env = await load({ mobile: false, query: '?padopen=current' });
  try {   // the same measuring must see the old flash, or the checks above prove nothing
    await fresh(env.page);
    assert.equal((await st(env.page)).opening, 'current');
    const beat = await firstBeat(env.page);
    console.log('NOTE [pad-round2] old opening, first 300 ms: ' + beat.map(b => `${b.t}ms white ${(b.white * 100).toFixed(2)}% edge ${b.left}`).join(' | '));
    assert.ok(beat.some(b => b.white >= .02 || Math.abs(b.left - 33) > 2), 'the measuring cannot see the old flash, so it proves nothing');
  } finally { await env.browser.close(); }
});

test('pad: ?padopen= is read only where the page has a <base> (the lab); an unknown name is ignored', async () => {
  const env = await load({ mobile: false, query: '?padopen=nonsense' });
  try { await fresh(env.page); assert.equal((await st(env.page)).opening, 'D'); } finally { await env.browser.close(); }
  const e2 = await load({ mobile: false, query: '?padopen=D2' });
  try { await e2.page.evaluate(() => document.querySelector('base').remove()); await fresh(e2.page); assert.equal((await st(e2.page)).opening, 'D', 'the switch worked on a page that is not the lab'); } finally { await e2.browser.close(); }
});
