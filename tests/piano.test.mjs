// Dec 16 piano: "The key you play is the root. The card is the chord." Lab only (lab/index.html).
// Computer profile, seated on the stool:
//   1. the home row plays the right hand (KeyA = C4 ... Quote = F5, Shift +1), each key the root of the right hand's chord; the bottom row stays the left hand
//   2. W A S D no longer stand the visitor; Q, W, E, every arrow key, and aiming away from the piano for 0.5 s do; a glance of 0.3 s does not
//   3. not seated, the home row does not play (and the bottom row still does, next to the piano)
//   4. the sign shows two plain lines seated and the old instruction lines standing
// Phone profile: the sign switches to its keys text when the dot is on the keys and to its cards text when the dot is on a card.
//   (Before the fix a phone in drag mode aimed with the stale mouse position instead of the screen centre.)
// PIANO_GROUP=computer|phone runs one half. Headless Chromium with software rendering, not Safari.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';

process.env.TEST_DPR ||= '0.5';   // a quarter of the picture memory: this file sits, stands and plays many times in one browser
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LAB_REF = labFromRef(root, process.env.TEST_LAB_REF);
const GROUP = process.env.PIANO_GROUP || 'both';
const SHOTS = process.env.PIANO_SHOTS || '';   // a folder to write the two sign pictures to
const SEAT = { x: -.42, z: -22.35, yaw: Math.PI / 2, pitch: -.36 };
const KEYS = { KeyA: 60, KeyS: 62, KeyD: 64, KeyF: 65, KeyG: 67, KeyH: 69, KeyJ: 71, KeyK: 72, KeyL: 74, Semicolon: 76, Quote: 77 };
const TWO = ['A ROW · RIGHT HAND     Z ROW · LEFT HAND', '1–0 PICK A CHORD     Q TO STAND'];
let srv;
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0, overlay: LAB_REF }); });
let live = [];   // browsers still open, closed at the end even when a check failed
test.after(async () => { for (const b of live) await b.close().catch(() => {}); await srv?.close(); });

async function open(mobile) {
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=train&mute=1', mobile, hook: true, films: false, lock: false, label: mobile ? 'piano-phone' : 'piano' });   // lock refused: the page uses drag mode (no mouse-event pile-up, see README Memory)
  const { page } = env;
  live.push(env.browser);
  const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
  const T = c => page.evaluate(c => window.__T(c), c);
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  if (mobile) await page.tap('#enter'); else await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(5);
  return { ...env, frames, T };
}

if (GROUP !== 'phone') {
  const T_ = (name, fn) => test(`piano: ${name}`, { timeout: 900_000 }, fn);
  let E;
  const wait = (code, ms = 120_000) => E.page.waitForFunction(c => window.__T(c), code, { timeout: ms, polling: 250 });
  const sit = async () => {
    await wait('__sit.k===0&&!__sit.on');
    await E.page.evaluate(a => window.__gallery.setPose(...a), [SEAT.x + .62, SEAT.z, SEAT.yaw, SEAT.pitch]);
    await E.T('__sitGo()');
    await wait('__sit.on&&__sit.t>=1');
    await E.page.mouse.move(E.page.viewportSize().width / 2, E.page.viewportSize().height / 2);
    // In one synchronous step (no frame between): turn to the pitch that puts the dot on the keys. A frame that sees the aim off the piano starts the half-second stand-up timer.
    const vp = E.page.viewportSize();
    SEAT.pitch = await E.page.evaluate(([x, z, yaw, ps, w, h]) => {
      // setPose resets the eye to standing height, so the seat's lowering is put back after each one
      window.__T(`(qo.x=${w / 2},qo.y=${h / 2})`);   // the mouse's last place, set here too: the real move may still be queued behind a slow frame
      for (const p of ps) { window.__gallery.setPose(x, z, yaw, p); window.__T('(_c=cp-.45*__sit.k*__sit.k*(3-2*__sit.k),Ft.update(Fh(0)))'); window.__T('Yo()'); if (window.__T('pn===IM')) { window.__T('__awayT=0'); return p; } }
      return ps[0];
    }, [SEAT.x, SEAT.z, SEAT.yaw, [SEAT.pitch, -.2, -.3, -.45, -.55, -.65, -.8], vp.width, vp.height]);
    await E.frames(2);
  };
  const press = async code => { await E.page.keyboard.down(code); };
  const lift = async code => { await E.page.keyboard.up(code); };
  const active = () => E.T('[...ar.entries()].map(([k,v])=>k+"="+v).join(",")');

  T_('the lab loads and Enter works (computer profile)', async () => {
    E = await open(false);
    assert.ok(await E.page.evaluate(() => !('ontouchstart' in window && !matchMedia('(pointer: fine)').matches)));
    assert.ok(await E.T('typeof __KR==="object"&&typeof __sitStand==="function"'), 'the seated piano keys are not in this lab build');
    const vp = E.page.viewportSize();
    // Drag mode (the lock is refused here): the aim is the mouse, so put the mouse at the screen centre, where a locked pointer's dot sits.
    await E.page.mouse.move(vp.width / 2, vp.height / 2);
    console.log('NOTE [piano] lock Ea=' + await E.T('Ea') + ' drag mode To=' + await E.T('To'));
  });

  T_('not seated, next to the piano: the home row does not play, the bottom row does', async () => {
    await E.page.evaluate(a => window.__gallery.setPose(...a), [.2, SEAT.z, SEAT.yaw, SEAT.pitch]);
    await E.frames(2);
    assert.ok(await E.T('Ft.pianoNear()'), 'not next to the piano');
    await press('KeyA'); await E.frames(1);
    assert.equal(await E.T('ar.has("kbKeyA")'), false, 'KeyA played while standing');
    await lift('KeyA');
    await press('KeyZ'); await E.frames(1);
    assert.equal(await E.T('ar.has("kbKeyZ")'), true, 'KeyZ (left hand) stopped playing while standing');
    await lift('KeyZ');
    await E.frames(1);
    assert.equal(await E.T('ar.size'), 0);
  });

  T_('seated: the sign shows the two plain lines; standing it shows the old instructions', async () => {
    const stand = await E.T('(__holoDraw(),__HO.lines.slice())');
    assert.ok(stand.some(l => l.startsWith('NUMERAL KEYS')), 'standing: ' + JSON.stringify(stand));
    await sit();
    assert.equal(await E.T('__sit.on'), true, 'stood at once after sitting: ' + await E.T('JSON.stringify({k:__sit.k,t:__sit.t,away:__awayT,qo:[qo.x,qo.y],pose:[et.x,et.z,et.yaw,et.pitch],pn:pn&&(pn===IM?"keys":pn.chord!=null?"card":pn.stool?"stool":"other"),held:[...xs]})'));
    const lines = await E.T('__HO.lines.slice()');
    console.log('NOTE [piano] seated sign lines: ' + JSON.stringify(lines));
    assert.deepEqual(lines, TWO);
  });

  T_('seated: the aim is on the keys, and the sign is up (picture 1)', async () => {
    await E.T('Yo()');
    assert.ok(await E.T('pn===IM'), 'cannot put the dot on the keys from the seat');
    await E.frames(25);
    assert.ok(await E.T('__HO.a>.8'), 'the sign did not come up');
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await E.page.screenshot({ path: path.join(SHOTS, 'sign-seated-computer.png') }); }
  });

  T_('seated: KeyA..Quote play the right hand from middle C, Shift raises a semitone, the card is the chord', async () => {
    await E.T('window.__pk=[];(()=>{const o=Ft.pianoKey;Ft.pianoKey=(a,b,c)=>{__pk.push([a,b,c]);return o(a,b,c)}})()');
    const ch = await E.T('__ch'), tones = await E.T('__CH[__ch][1].length');
    for (const [code, note] of Object.entries(KEYS)) {
      await press(code); await E.frames(1);
      const a = await active();
      assert.ok(a.includes(`kb${code}=${note}`), `${code} should be ${note}: ${a}`);
      assert.equal(await E.T('__rRoot'), note, `${code} did not set the root`);
      assert.equal(await E.T('[...ar.keys()].filter(k=>k.startsWith("kb' + code + '")).length'), tones, `${code}: the chord (${ch}) should have ${tones} notes`);
      assert.equal(await E.T('__sit.on'), true, `${code} stood the visitor up`);
      await lift(code); await E.frames(1);
      assert.equal(await E.T('ar.size'), 0, `${code} left notes sounding`);
    }
    const lit = await E.T('JSON.stringify(__pk.filter(p=>p[1]).map(p=>p[0]))');
    assert.ok(JSON.parse(lit).includes(60) && JSON.parse(lit).includes(77), 'the piano keys did not light: ' + lit);
    await E.page.keyboard.down('Shift'); await press('KeyA'); await E.frames(1);
    assert.ok((await active()).includes('kbKeyA=61'), 'Shift+KeyA should be C#4: ' + await active());
    await lift('KeyA'); await E.page.keyboard.up('Shift'); await E.frames(1);
    await press('KeyZ'); await E.frames(1);
    assert.ok(await E.T('ar.has("kbKeyZ")'), 'the bottom row stopped playing the left hand');
    assert.equal(await E.T('__sit.on'), true);
    await lift('KeyZ'); await E.frames(1);
    // the card changes the chord, the key stays the root
    await E.T('__ch=0,__chRedraw()');
    await press('KeyD'); await E.frames(1);
    assert.equal(await E.T('[...ar.entries()].filter(([k])=>k.startsWith("kbKeyD")).map(([,v])=>v).sort((a,b)=>a-b).join(",")'), '64,68,71', 'E major from KeyD with the Major card');
    await lift('KeyD');
  });

  T_('seated: A, S, D do not stand the visitor; a glance away of 0.3 s does not; 0.6 s does', async () => {
    for (const c of ['KeyA', 'KeyS', 'KeyD']) { await press(c); await E.frames(2); await lift(c); }
    await E.frames(2);
    assert.equal(await E.T('__sit.on'), true, 'A S D stood the visitor up');
    const glance = await E.page.evaluate(a => {
      const g = window.__gallery, w = ms => { const t = performance.now(); while (performance.now() - t < ms); };
      g.setPose(a.x, a.z, a.yaw + Math.PI, 0); window.__T('Yo()'); w(300);
      g.setPose(a.x, a.z, a.yaw, a.pitch); window.__T('Yo()');
      return window.__T('__sit.on');
    }, SEAT);
    assert.equal(glance, true, 'a 0.3 s glance away stood the visitor up');
    await E.page.evaluate(a => window.__gallery.setPose(a.x, a.z, a.yaw, a.pitch), SEAT);
    const away = await E.page.evaluate(a => {
      const g = window.__gallery, w = ms => { const t = performance.now(); while (performance.now() - t < ms); };
      g.setPose(a.x, a.z, a.yaw + Math.PI, 0); window.__T('Yo()'); w(300); window.__T('Yo()');
      const at300 = window.__T('__sit.on'); w(300); window.__T('Yo()');
      return [at300, window.__T('__sit.on')];
    }, SEAT);
    assert.deepEqual(away, [true, false], 'looking away: seated at 0.3 s, standing after 0.6 s');
  });

  for (const code of ['KeyQ', 'KeyW', 'KeyE', 'ArrowUp', 'ArrowRight']) {
    T_(`seated: ${code} stands the visitor up`, async () => {
      await sit();
      assert.equal(await E.T('__sit.on'), true);
      await press(code);
      await wait('!__sit.on', 60_000);
      await lift(code);
      assert.equal(await E.T('__sit.on'), false);
    });
  }

  T_('after standing, the home row does not play again', async () => {
    await wait('__sit.k===0&&!__sit.on');
    await E.page.evaluate(a => window.__gallery.setPose(...a), [.2, SEAT.z, SEAT.yaw, SEAT.pitch]);
    await E.frames(2);
    await press('KeyA'); await E.frames(1);
    assert.equal(await E.T('ar.has("kbKeyA")'), false);
    await lift('KeyA');
    assert.equal(await E.T('__sit.on'), false);
    await E.browser.close();
  });
}

if (GROUP !== 'computer') {
  const P = (name, fn) => test(`piano phone: ${name}`, { timeout: 900_000 }, fn);
  let E, keyPitch = SEAT.pitch;
  const setAim = (x, z, yaw, pitch) => E.page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, pitch]);
  const signLines = () => E.T('(__HO.lines||[]).slice()');
  const signKeys = () => E.T('__HO.keys');

  P('the lab loads and Enter works (phone profile)', async () => {
    E = await open(true);
    assert.ok(await E.page.evaluate(() => 'ontouchstart' in window && !matchMedia('(pointer: fine)').matches), 'not a phone to the page');
    // An iPhone has no pointer lock: the page asks for it (after a page is closed, on Resume), the request fails and the page goes into drag mode,
    // where the computer aims with the mouse position. A phone has no mouse; the last compatibility mouse event (the Enter tap) is all it has.
    await E.T('(Element.prototype.requestPointerLock=void 0,kh())');
    assert.equal(await E.T('To'), true, 'drag mode did not start');
    console.log('NOTE [piano phone] drag mode To=' + await E.T('To') + ' lock Ea=' + await E.T('Ea') + ' stale mouse qo=' + await E.T('JSON.stringify([qo.x,qo.y])'));
    await E.T('__sitGo()');
    await E.page.waitForFunction(() => window.__T('__sit.on&&__sit.t>=1'), null, { timeout: 120_000, polling: 250 });
  });

  P('the dot on the keys gives the keys text', async () => {
    let ok = false;
    for (const p of [SEAT.pitch, -.2, -.3, -.45, -.55, -.65]) {
      await setAim(SEAT.x, SEAT.z, SEAT.yaw, p);
      await E.frames(2);
      if (await E.T('(Yo({x:0,y:0}),pn===IM)')) { ok = true; keyPitch = p; break; }   // the screen centre, found by hand; the sign below follows the page's own per-frame aim
    }
    assert.ok(ok, 'cannot put the dot on the keys');
    await E.frames(25);
    assert.equal(await E.T('pn===IM'), true, 'the dot is on the keys but the page aims somewhere else (it should aim at the screen centre on a phone)');
    assert.equal(await E.T('__HO.on'), true, 'the sign is not up over the keys');
    const lines = await signLines();
    console.log('NOTE [piano phone] over the keys: ' + JSON.stringify(lines) + ' keys flag ' + await signKeys() + ' aim ' + await E.T('JSON.stringify(pn===IM)'));
    assert.equal(await signKeys(), true, 'the dot is on the keys but the sign shows the cards text ' + JSON.stringify(lines));
    assert.ok(lines.some(l => l.startsWith('LEFT KEYS')), 'the sign says ' + JSON.stringify(lines));
    // The phone halves every big canvas picture before the first draw (iv); a redrawn canvas must be kept out of that, or the sign shows its first text for ever.
    assert.equal(await E.T('__HO.tx.image===__HO.cv'), true, 'the sign texture is a copy of its canvas (the phone picture-halving), so redraws never reach the screen');
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await E.page.screenshot({ path: path.join(SHOTS, 'sign-phone-keys.png') }); }
  });

  P('the dot on a chord card gives the cards text, and back on the keys gives the keys text again', async () => {
    let ok = false;
    for (const pitch of [0, -.2, .2]) {
      await setAim(SEAT.x, SEAT.z, SEAT.yaw, pitch);
      await E.frames(2);
      // sweep the screen for a chord card with the page's own picker, then turn so that spot is the middle
      const aim = await E.page.evaluate(() => window.__T(`(()=>{for(let ny=-.9;ny<=.9;ny+=.1)for(let nx=-.9;nx<=.9;nx+=.1){Yo({x:nx,y:ny});if(pn&&pn.chord!=null){let d=new W(nx,ny,.5).unproject(Ft.camera).sub(Ft.camera.position);return[Math.atan2(-d.x,-d.z),Math.atan2(d.y,Math.hypot(d.x,d.z))]}}return null})()`));
      console.log(`NOTE [piano phone] card sweep at pitch ${pitch}: ${JSON.stringify(aim)}`);
      if (!aim) continue;
      await setAim(SEAT.x, SEAT.z, aim[0], aim[1]);
      await E.frames(2);
      if (await E.T('(Yo({x:0,y:0}),!!(pn&&pn.chord!=null))')) { ok = true; break; }
    }
    assert.ok(ok, 'cannot put the dot on a chord card');
    await E.frames(25);
    const lines = await signLines();
    console.log('NOTE [piano phone] over a card: ' + JSON.stringify(lines));
    assert.equal(await signKeys(), false, 'the dot is on a card but the sign shows the keys text');
    assert.ok(lines.some(l => l.startsWith('SINGLE TAP')), 'the dot is on a card but the sign says ' + JSON.stringify(lines));
    await setAim(SEAT.x, SEAT.z, SEAT.yaw, keyPitch);
    await E.frames(25);
    assert.equal(await signKeys(), true, 'back over the keys the sign kept the cards text');
    await E.browser.close();
  });
}
