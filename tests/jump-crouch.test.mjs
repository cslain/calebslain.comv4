// Dec 17 (docs/todo.md row 23): Space is a little hop, C crouches while held, Return or P open the portfolio view (Space and C no longer do),
// and the lab radio panel moved from P to Shift+P. Lab only (lab/index.html). One browser, computer profile, drag mode (the pointer lock is refused).
//   1. standing in the hall: Space raises the eye by about 0.35 m and it comes back to exactly the standing height; the position does not change;
//      a second Space in the air does nothing (no double jump)
//   2. holding C lowers the eye by about 0.5 m, releasing it restores the standing height exactly; walking while crouched is slower
//   3. Space and C do not open the portfolio view; Return opens it and closes it; P opens it and closes it; Shift+P opens the radio panel, not the portfolio
//   4. at the lock pad (the 3D WORX dial pad, and the older four-digit pad with its keys): Return does not open the portfolio view, the pad keeps working
//   5. next to the piano, standing: Space is the sustain pedal and does not hop; seated: Space (sustain), C (a note), Return and P leave the visitor seated at
//      the seat's eye height and open nothing
// Headless Chromium with software rendering, not Safari and not a trackpad: a pass means "works in headless Chrome".
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';

process.env.TEST_DPR ||= '0.5';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LAB_REF = labFromRef(root, process.env.TEST_LAB_REF);
const SEAT = { x: -.42, z: -22.35, yaw: Math.PI / 2, pitch: -.36 };
let srv, E;
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0, overlay: LAB_REF }); });
test.after(async () => { await E?.browser.close().catch(() => {}); await srv?.close(); });

const t = (name, fn) => test(`jump-crouch: ${name}`, { timeout: 900_000 }, fn);
const key = async (code, ms = 0) => { await E.page.keyboard.down(code); if (ms) await E.page.waitForTimeout(ms); await E.page.keyboard.up(code); };
const eye = () => E.page.evaluate(() => window.__gallery.eye());
const where = () => E.page.evaluate(() => { const w = window.__gallery.where(); return [w.x, w.z]; });
const portfolio = () => E.T('rr');   // the portfolio view is open
const radioShown = () => E.page.evaluate(() => { const p = document.getElementById('labradio'); return !!p && p.style.display !== 'none'; });
const wait = (code, ms = 120_000) => E.page.waitForFunction(c => window.__T(c), code, { timeout: ms, polling: 250 });
// the eye each frame while something runs: [{eye}] for n frames
const trace = n => E.page.evaluate(n => new Promise(r => { const a = []; const f = () => { a.push(window.__gallery.eye()); a.length >= n ? r(a) : requestAnimationFrame(f); }; requestAnimationFrame(f); }), n);

t('the lab loads, Enter works, and the keys are in this build', async () => {
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?mute=1', hook: true, films: false, lock: false, label: 'jump-crouch' });
  E = env;
  E.frames = n => env.page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
  E.T = c => env.page.evaluate(c => window.__T(c), c);
  await env.page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await env.page.click('#enter');
  await env.page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await E.frames(5);
  assert.equal(await E.T('typeof __hop==="function"&&typeof __jcTick==="function"'), true, 'the hop and crouch code is not in this lab build');
  const vp = env.page.viewportSize();
  await env.page.mouse.move(vp.width / 2, vp.height / 2);
});

let stand, pos;
t('Space: the eye rises about 0.35 m and returns to exactly the standing height; no double jump; the place does not change', async () => {
  await E.page.evaluate(() => window.__gallery.setPose(-1.6, 10.3, -.16, -.03));
  await E.frames(6);
  stand = await eye(); pos = await where();
  await key('Space');
  const a = await trace(40);
  const rise = Math.max(...a) - stand;
  assert.ok(rise > .30 && rise < .40, `the hop rose ${rise.toFixed(3)} m, expected about 0.35`);
  assert.equal(a[a.length - 1], stand, `the eye did not return to exactly ${stand} (is ${a[a.length - 1]})`);
  assert.deepEqual(await where(), pos, 'the hop moved the visitor');
  // no double jump: a second Space pressed in the air must not add height
  await key('Space'); await E.frames(2);
  assert.ok(await E.T('__jy') > 0, 'the second hop did not leave the floor');
  await key('Space');
  const b = await trace(40);
  assert.ok(Math.max(...b) - stand < .40, 'a second Space in the air went higher than one hop');
  assert.equal(b[b.length - 1], stand, 'the eye did not return after the second hop');
  assert.equal(await E.T('__jy+"/"+__jv+"/"+__ld'), '0/0/0');
});

t('C: holding it lowers the eye about 0.5 m, releasing restores it exactly; walking is slower', async () => {
  await E.page.keyboard.down('KeyC');
  await E.frames(30);
  const low = await eye();
  assert.ok(Math.abs((stand - low) - .5) < .01, `crouched eye is ${(stand - low).toFixed(3)} m down, expected 0.5`);
  assert.deepEqual(await where(), pos, 'crouching moved the visitor');
  assert.equal(await E.T('__cr'), .5);
  assert.ok(Math.abs(await E.T('1-.7*__cr') - .65) < 1e-9, 'walking while crouched is not 35% slower');
  await E.page.keyboard.up('KeyC');
  await E.frames(30);
  assert.equal(await eye(), stand, 'the eye did not return to exactly the standing height');
  assert.equal(await E.T('__cr'), 0);
  assert.equal(await portfolio(), false, 'C opened the portfolio view');
});

t('Space and C do not open the portfolio; Return and P open and close it; Shift+P opens the radio panel, not the portfolio', async () => {
  await key('Space'); await E.frames(2);
  assert.equal(await portfolio(), false, 'Space opened the portfolio view');
  await key('KeyC', 200); await E.frames(2);
  assert.equal(await portfolio(), false, 'C opened the portfolio view');
  await E.frames(40);
  for (const k of ['Enter', 'KeyP']) {
    await key(k); await E.frames(3);
    assert.equal(await portfolio(), true, `${k} did not open the portfolio view`);
    assert.equal(await E.T('mn'), true);
    await key(k); await E.frames(3);   // the same key closes it again
    assert.equal(await portfolio(), false, `${k} did not close the portfolio view`);
    assert.equal(await E.T('mn'), false);
  }
  await key('Enter'); await E.frames(3);
  assert.equal(await portfolio(), true);
  await key('Space'); await key('KeyC'); await E.frames(2);
  assert.equal(await portfolio(), true, 'Space or C closed the portfolio view');
  await key('Escape'); await E.frames(3);
  assert.equal(await portfolio(), false, 'Escape did not close the portfolio view');
  // the radio panel: Shift+P opens it, plain P does not
  await E.page.keyboard.down('Shift'); await E.page.keyboard.press('KeyP'); await E.page.keyboard.up('Shift'); await E.frames(3);
  assert.equal(await radioShown(), true, 'Shift+P did not open the radio panel');
  assert.equal(await portfolio(), false, 'Shift+P opened the portfolio view');
  await E.T('__radPanel()'); await E.frames(2);   // put the panel away
  assert.equal(await radioShown(), false);
});

t('the corner PORTFOLIO VIEW button still opens it', async () => {
  await E.page.click('#catalogue'); await E.frames(3);
  assert.equal(await portfolio(), true);
  await E.page.click('#catclose'); await E.frames(3);
  assert.equal(await portfolio(), false);
});

t('at the lock pad Return works the pad and does not open the portfolio', async () => {
  await E.T('Gh()');   // the 3D WORX dial pad when its module is up, else the four-digit pad
  await E.frames(3);
  assert.equal(await E.T('mn'), true, 'the pad did not open');
  await key('Enter'); await E.frames(3);
  assert.equal(await portfolio(), false, 'Return at the 3D WORX pad opened the portfolio view');
  assert.equal(await E.T('mn'), true, 'the pad closed on Return (a wrong dial setting should stay up)');
  await key('Escape'); await E.frames(3);
  assert.equal(await E.T('mn'), false, 'Escape did not close the pad');
  // the older four-digit pad: digits are keys, Return must be left alone
  const had = await E.T('typeof window.__wxPad');
  await E.T('(window.__wxPadKeep=window.__wxPad,window.__wxPad=null)');
  await E.T('Gh()'); await E.frames(3);
  assert.equal(await E.T('El'), true, 'the four-digit pad did not open');
  for (const d of ['Digit0', 'Digit0']) await key(d);
  await E.frames(2);
  assert.equal(await E.T('Os'), '00', 'the digits did not reach the pad');
  await key('Enter'); await E.frames(3);
  assert.equal(await portfolio(), false, 'Return at the four-digit pad opened the portfolio view');
  assert.equal(await E.T('El'), true);
  assert.equal(await E.T('Os'), '00', 'Return changed what was typed');
  await key('Escape'); await E.frames(3);
  assert.equal(await E.T('mn'), false);
  await E.T('(window.__wxPad=window.__wxPadKeep,delete window.__wxPadKeep)');
  console.log('NOTE [jump-crouch] 3D WORX pad hook was ' + had);
});

t('next to the piano, standing: Space is the sustain pedal and does not hop', async () => {
  await E.page.evaluate(a => window.__gallery.setPose(...a), [.2, SEAT.z, SEAT.yaw, SEAT.pitch]);
  await E.frames(3);
  assert.equal(await E.T('Ft.pianoNear()'), true);
  const e0 = await eye();
  await E.page.keyboard.down('Space'); await E.frames(2);
  assert.equal(await E.T('__susK'), true, 'Space is no longer the sustain pedal at the piano');
  assert.equal(await E.T('__jy+"/"+__jv'), '0/0', 'Space hopped at the piano');
  await E.page.keyboard.up('Space'); await E.frames(2);
  assert.equal(await eye(), e0);
});

t('seated at the piano: Space is sustain, C a note, Return and P do nothing; still seated at the seat height', async () => {
  await wait('__sit.k===0&&!__sit.on');
  await E.page.evaluate(a => window.__gallery.setPose(...a), [SEAT.x + .62, SEAT.z, SEAT.yaw, SEAT.pitch]);
  await E.T('__sitGo()');
  // The seat's own aim (pitch -.36) is off the keys here, and a glance away stands the visitor up after 500 ms of the wall clock, which a slow
  // software-drawn frame can outlast. So the aim is put on the keys in the very frame the sitting finishes: polling 'raf' runs just after the page's own frame.
  const vp = E.page.viewportSize();
  const aim = (await E.page.waitForFunction(([x, z, yaw, ps, w, h]) => {
    if (!window.__T('__sit.on&&__sit.t>=1')) return false;
    window.__T(`(qo.x=${w / 2},qo.y=${h / 2})`);
    for (const p of ps) { window.__gallery.setPose(x, z, yaw, p); window.__T('(_c=cp-.45*__sit.k*__sit.k*(3-2*__sit.k),Ft.update(Fh(0)))'); window.__T('Yo()'); if (window.__T('pn===IM')) { window.__T('__awayT=0'); return { p }; } }
    return { p: ps[0] };
  }, [SEAT.x, SEAT.z, SEAT.yaw, [SEAT.pitch, -.2, -.3, -.45, -.55, -.65, -.8], vp.width, vp.height], { polling: 'raf', timeout: 120_000 })).jsonValue();
  await E.frames(2);
  assert.equal(await E.T('__sit.on'), true, 'stood at once after sitting: ' + await E.T('JSON.stringify({k:__sit.k,t:__sit.t,away:__awayT,qo:[qo.x,qo.y],pose:[et.x,et.z,et.yaw,et.pitch],pn:pn&&(pn===IM?"keys":pn.chord!=null?"card":pn.stool?"stool":"other"),held:[...xs]})'));
  const seatEye = await eye();
  await E.page.keyboard.down('Space'); await E.frames(2);
  assert.equal(await E.T('__susK'), true, 'Space is not the sustain pedal while seated');
  await E.page.keyboard.up('Space');
  await E.page.keyboard.down('KeyC'); await E.frames(2);
  assert.equal(await E.T('ar.has("kbKeyC")'), true, 'C is not a piano note while seated');
  await E.page.keyboard.up('KeyC');
  for (const k of ['Enter', 'KeyP']) { await key(k); await E.frames(3); }
  await E.page.keyboard.down('Space'); await E.page.keyboard.down('KeyC'); await E.frames(3);
  await E.page.keyboard.up('Space'); await E.page.keyboard.up('KeyC'); await E.frames(3);
  assert.equal(await portfolio(), false, 'Return or P opened the portfolio view while seated');
  assert.equal(await E.T('mn'), false);
  assert.equal(await E.T('__sit.on'), true, 'the visitor stood up');
  assert.equal(await E.T('__jy+"/"+__jv+"/"+__cr'), '0/0/0', 'a hop or crouch started while seated');
  assert.equal(await eye(), seatEye, 'the seated eye height changed');
  console.log('NOTE [jump-crouch] seated aim pitch ' + JSON.stringify(aim));
});
