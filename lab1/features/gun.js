// LAB.1 gun (batch E). A black revolver on a stone just outside the desert doorway. Walk up, aim at it and click (or tap PICK UP) to take it;
// it is held at the lower right; click (or the FIRE button on phones) fires; U puts it back. No hits, no damage.
// ?gun=0 off, ?gun=rifle the alternate design (only the chosen design is built). Nothing is fetched, built or compiled until the visitor is
// in the desert doorway (x > 7.3); the hall never pays for it.
const SPOT = { x: 10.3, z: 5.6 };           // the stone: east of the hall's door, left of the easel (13.4, 7.2), clear of the rocks
const NEAR_X = 7.3;                         // start building when the visitor is this far east (the doorway)
const REACH = 2.4;                          // metres to pick up
const KEY_PUT_BACK = 'KeyU';                // Space is jump, C crouch, Return and P portfolio, V photo; E and Q turn the view

export default function (ctx) {
  const { THREE: T, scene, camera, renderer: rn, G } = ctx;
  const design = ctx.arg('gun') === 'rifle' ? 'rifle' : 'revolver';
  const touch = 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
  const S = { state: 'idle', shots: 0, lastNodes: 0, design, held: false, stoneTop: 0.95 };
  const L = window.LAB1;
  L.gun = S; L.ctx = ctx;
  if (L.gunDispose) L.gunDispose();
  const offs = [];                          // everything to undo on dispose
  const on = (t, ev, f, o) => { t.addEventListener(ev, f, o); offs.push(() => t.removeEventListener(ev, f, o)); };

  let holder = null, gun = null, stone = null, flash = null, hammer, trig, cyl, muzzle, gunScene = null, built = false;
  const rec = { k: 0, hammer: 0, trig: 0, cyl: 0, cylTo: 0, flash: 0, last: -9 };

  // ---- the page's lock and overlays: do not act while a project page, the portfolio or a pad is open, or before Enter
  const uiOpen = () => {
    const intro = document.getElementById('intro');
    if (intro && !intro.classList.contains('gone')) return true;
    for (const id of ['modal', 'about', 'cat', 'script', 'radio', 'keypad', 'lockpad']) {
      const e = document.getElementById(id);
      if (e && e.hidden === false && getComputedStyle(e).display !== 'none') return true;
    }
    return false;
  };
  let lockRefused = false;
  on(document, 'pointerlockerror', () => { lockRefused = true; });
  const canFire = () => !!document.pointerLockElement || lockRefused || touch;

  // ---- on-screen words and phone buttons
  const css = 'position:fixed;z-index:60;font:12px Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#bfffe0;text-shadow:0 0 8px #1eea8c;pointer-events:none;transition:opacity .35s;opacity:0;';
  const tip = document.createElement('div');
  tip.style.cssText = css + 'left:50%;bottom:16%;transform:translateX(-50%);';
  document.body.append(tip); offs.push(() => tip.remove());
  let tipT = 0, tipTxt = '';
  const say = (t, ms = 2600) => { tip.textContent = t; tipTxt = t; tip.style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => { tip.style.opacity = 0; tipTxt = ''; }, ms); };
  const btn = (txt, st) => {
    const b = document.createElement('button');
    b.textContent = txt; b.type = 'button';
    b.style.cssText = 'position:fixed;z-index:61;display:none;font:600 12px Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#04130c;background:#1eea8c;border:0;border-radius:32px;padding:16px 20px;opacity:.9;touch-action:none;-webkit-tap-highlight-color:transparent;' + st;
    document.body.append(b); offs.push(() => b.remove()); return b;
  };
  const bPick = touch ? btn('Pick up', 'left:50%;bottom:22%;transform:translateX(-50%);') : null;
  const bFire = touch ? btn('Fire', 'right:22px;bottom:34%;padding:24px 22px;') : null;
  const bBack = touch ? btn('Put back', 'right:22px;bottom:26%;background:rgba(4,19,12,.7);color:#bfffe0;border:1px solid #1eea8c;padding:10px 14px;') : null;
  if (touch) {
    for (const b of [bPick, bFire, bBack]) b.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    bPick.addEventListener('click', e => { e.preventDefault(); pickUp(); });
    bFire.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fire(); });
    bBack.addEventListener('click', e => { e.preventDefault(); putBack(); });
  }

  // ---- building: the stone and the gun, spread over frames, only when the visitor is at the doorway
  const frame = () => new Promise(r => requestAnimationFrame(() => r()));
  async function build() {
    S.state = 'loading';
    const t0 = performance.now();
    const mod = await import('../props/LAB1-Desert.js');
    await frame();
    const t1 = performance.now();
    gun = mod.buildGun(T, { design });
    gun.name = 'LAB1-gun-model';
    S.buildMs = Math.round(performance.now() - t1);
    await frame();
    // the stone: a tapered seven-sided block, flat-shaded, in the desert rocks' colour
    const rock = new T.MeshStandardMaterial({ color: 0x4d3a2c, roughness: 0.95, metalness: 0, flatShading: true, name: 'LAB1-stone' });
    const w = design === 'rifle' ? 0.42 : 0.3;
    stone = new T.Group(); stone.name = 'LAB1-stone';
    const body = new T.Mesh(new T.CylinderGeometry(w, w * 1.3, S.stoneTop - 0.05, 7, 1), rock);
    body.position.y = (S.stoneTop - 0.05) / 2;
    const cap = new T.Mesh(new T.CylinderGeometry(w * 1.22, w * 1.1, 0.07, 7, 1), rock);
    cap.position.y = S.stoneTop - 0.035; cap.rotation.y = 0.3;
    stone.add(body, cap);
    // muzzle flash: a hot core and a cone, added on top, switched on for a few frames per shot
    const hot = new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, blending: 2, depthWrite: false, toneMapped: false, fog: false });
    flash = new T.Group(); flash.name = 'LAB1-flash';
    const cone = new T.Mesh(new T.CylinderGeometry(0.0, 0.032, 0.17, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.085), hot);
    const core = new T.Mesh(new T.SphereGeometry(0.03, 10, 6), hot);
    flash.add(cone, core); flash.visible = false;
    holder = new T.Group(); holder.name = 'LAB1-gun';
    holder.add(gun);
    hammer = gun.getObjectByName('hammer'); trig = gun.getObjectByName('trigger'); cyl = gun.getObjectByName('cylinder'); muzzle = gun.getObjectByName('muzzle');
    if (muzzle) flash.position.copy(muzzle.position);
    holder.add(flash);
    // resting on the stone: lowest point on the top, barrel pointing out into the desert (east)
    holder.updateMatrixWorld(true);
    const lo = lowest(gun);
    gun.position.set(0, S.stoneTop - lo + 0.004, 0);
    gun.rotation.y = -Math.PI / 2;
    gun.rotation.z = design === 'rifle' ? 0 : 0.0;
    stone.visible = holder.visible = false;
    scene.add(stone); scene.add(holder);
    stone.position.set(SPOT.x, 0, SPOT.z);
    holder.position.set(SPOT.x, 0, SPOT.z);
    await frame();
    // compile its three programs away from the visitor's first look
    try { if (rn.compileAsync) await rn.compileAsync(holder, camera, scene); else rn.compile(holder, camera, scene); } catch (e) { /* compiled on first draw instead */ }
    stone.visible = holder.visible = true;
    // the visitor cannot walk through the stone
    const B = G.blocks && G.blocks();
    if (B) { S.block = { x0: SPOT.x - w * 1.45, x1: SPOT.x + w * 1.45, z0: SPOT.z - w * 1.45, z1: SPOT.z + w * 1.45 }; B.push(S.block); }
    built = true; S.state = 'ready'; S.totalMs = Math.round(performance.now() - t0);
    // the held copy's own scene (drawn over the picture with a cleared depth, so it never sinks into walls)
    gunScene = new T.Scene();
    const hemi = new T.HemisphereLight(0x9fb2ff, 0x4a3524, 1.1); gunScene.add(hemi);
  }
  function lowest(o) {
    let lo = Infinity;
    const v = new T.Vector3();
    o.updateMatrixWorld(true);
    o.traverse(m => {
      if (!m.isMesh || m.visible === false) return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y < lo) lo = v.y; }
    });
    return lo;
  }

  // ---- aiming at it
  const fw = new T.Vector3(), to = new T.Vector3(), cp = new T.Vector3();
  function aimed() {
    if (S.state !== 'ready' || S.held) return false;
    camera.getWorldPosition(cp);
    to.set(SPOT.x - cp.x, S.stoneTop + 0.05 - cp.y, SPOT.z - cp.z);
    const d = to.length();
    if (d > REACH) return false;
    camera.getWorldDirection(fw);
    return to.normalize().dot(fw) > Math.cos(0.22 + 0.25 / Math.max(d, 0.5));   // a cone that widens when close
  }
  function near() {
    const e = ctx.eye();
    return Math.hypot(e.x - SPOT.x, e.z - SPOT.z) < REACH + 0.6;
  }

  // ---- pick up, put back
  function pickUp() {
    if (S.state !== 'ready' || S.held || !(touch ? near() : aimed())) return false;
    S.held = true; S.state = 'held';
    scene.remove(holder); gunScene.add(holder);
    holder.position.set(0, 0, 0);
    holder.scale.setScalar(1);
    gun.position.set(0, 0, 0); gun.rotation.set(0, 0, 0);
    rec.hammer = 1; rec.k = 0; rec.trig = 0;      // hammer cocked in hand
    say(touch ? 'Tap FIRE. Put back to return it' : 'Click to fire. U puts it back', 4200);
    return true;
  }
  function putBack() {
    if (!S.held) return;
    S.held = false; S.state = 'ready';
    gunScene.remove(holder); scene.add(holder);
    holder.position.set(SPOT.x, 0, SPOT.z); holder.quaternion.identity();
    gun.position.set(0, S.stoneTop - lowestRest() + 0.004, 0); gun.rotation.set(0, -Math.PI / 2, 0);
    rec.hammer = 0; rec.trig = 0;
    if (hammer) hammer.rotation.x = 0; if (trig) trig.rotation.x = 0;
    flash.visible = false;
    say('Put back');
  }
  let restLo = null;
  function lowestRest() {
    if (restLo === null) { gun.rotation.set(0, -Math.PI / 2, 0); gun.position.set(0, 0, 0); holder.updateMatrixWorld(true); restLo = lowest(gun); }
    return restLo;
  }

  // ---- holding it: follows the camera, drawn over the picture
  const hold = design === 'rifle'
    ? { x: 0.2, y: -0.2, z: -0.18, yaw: 0.05, pitch: 0.02, s: 1 }
    : { x: 0.15, y: -0.15, z: -0.52, yaw: 0.07, pitch: 0.06, s: 1 };
  const q = new T.Quaternion(), qa = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3();
  function follow(dt) {
    camera.updateMatrixWorld();
    // recoil: the gun kicks back and up, then settles; the hammer and trigger animate; the drum turns a sixth
    rec.k = Math.max(0, rec.k - dt * 4.2);
    rec.flash = Math.max(0, rec.flash - Math.min(dt, 0.03));   // a slow frame still shows it for two draws
    const k = rec.k * rec.k;
    eu.set(hold.pitch + 0.2 * k, hold.yaw + 0.03 * k, 0.04 * k);
    qa.setFromEuler(eu);
    v3.set(hold.x, hold.y - 0.01 * k, hold.z + 0.06 * k).applyMatrix4(camera.matrixWorld);
    holder.position.copy(v3);
    camera.getWorldQuaternion(q); holder.quaternion.copy(q).multiply(qa);
    if (hammer) hammer.rotation.x += ((rec.hammer * 0.65) - hammer.rotation.x) * Math.min(1, dt * 40);
    if (trig) trig.rotation.x += ((-rec.trig * 0.5) - trig.rotation.x) * Math.min(1, dt * 40);
    if (cyl) cyl.rotation.z += (rec.cylTo - cyl.rotation.z) * Math.min(1, dt * 14);
    flash.visible = rec.flash > 0;
    if (flash.visible) S.flashDraws = (S.flashDraws || 0) + 1;
    if (flash.visible) { const s = 0.7 + Math.random() * 0.7; flash.scale.set(s, s, s * (0.8 + Math.random() * 0.6)); flash.rotation.z = Math.random() * 6.28; }
    gunScene.environment = scene.environment;
    gunScene.environmentIntensity = scene.environmentIntensity;
  }

  // ---- firing
  function fire() {
    const now = performance.now();
    if (!S.held || now - rec.last < 280 || uiOpen()) return false;
    rec.last = now; S.shots++;
    rec.k = 1; rec.flash = 0.07; rec.hammer = 0; rec.trig = 1;
    rec.cylTo += Math.PI / 3;
    setTimeout(() => { rec.trig = 0; }, 90);
    setTimeout(() => { if (S.held) rec.hammer = 1; }, 230);     // cocked again for the next one
    shot();
    return true;
  }

  // ---- the report and the desert's answer, made in code and sent through the page's own sound path (its AudioContext, its compressor,
  // and the M key). Nothing is fetched.
  let noise = null, ir = null;
  function shot() {
    S.lastNodes = 0;
    if (!ctx.soundOn()) return;
    const ac = ctx.audio(), bus = ctx.bus();
    if (!ac || !bus) return;
    const n = x => { S.lastNodes++; return x; };
    const t = ac.currentTime + 0.005;
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (!ir) ir = makeEcho(ac);
    const out = n(ac.createGain()); out.gain.value = 0.9; out.connect(bus);
    // the crack: a hard burst of high noise
    const cs = n(ac.createBufferSource()); cs.buffer = noise;
    const hp = n(ac.createBiquadFilter()); hp.type = 'highpass'; hp.frequency.value = 1400;
    const cg = n(ac.createGain()); cg.gain.setValueAtTime(1.0, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    cs.connect(hp); hp.connect(cg); cg.connect(out); cs.start(t, Math.random() * 0.5, 0.12);
    // the blast: low noise that falls away
    const bs = n(ac.createBufferSource()); bs.buffer = noise;
    const lp = n(ac.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(260, t + 0.3);
    const bg = n(ac.createGain()); bg.gain.setValueAtTime(0.9, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    bs.connect(lp); lp.connect(bg); bg.connect(out); bs.start(t, Math.random() * 0.5, 0.4);
    // the thump: a sine that drops
    const o = n(ac.createOscillator()); o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    const og = n(ac.createGain()); og.gain.setValueAtTime(0.9, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.3);
    // the desert: the same sound through a made-up impulse of far slaps off cliffs and a dark tail
    const cv = n(ac.createConvolver()); cv.buffer = ir;
    const wet = n(ac.createGain()); wet.gain.value = 0.7;
    out.connect(cv); cv.connect(wet); wet.connect(bus);
  }
  function makeEcho(ac) {
    const sr = ac.sampleRate, len = Math.floor(sr * 3.4), b = ac.createBuffer(2, len, sr);
    const slaps = [[0.22, 0.55], [0.47, 0.38], [0.83, 0.3], [1.31, 0.2], [1.9, 0.12]];     // seconds, strength: cliffs at different distances
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lo = 0;
      for (let i = 0; i < len; i++) {
        const tt = i / sr; let a = 0;
        for (const [ts, g] of slaps) { const dt = tt - (ts + c * 0.013); if (dt >= 0) a += g * Math.exp(-dt * 22) * (Math.random() * 2 - 1); }
        a += 0.16 * Math.exp(-tt * 1.5) * (Math.random() * 2 - 1);
        lo += (a - lo) * (0.55 - 0.4 * Math.min(1, tt / 2));     // the tail gets darker as it goes
        d[i] = lo;
      }
    }
    return b;
  }

  // ---- input
  on(window, 'mousedown', e => {
    if (e.button !== 0 || uiOpen()) return;
    if (S.state === 'ready' && !S.held && (document.pointerLockElement || lockRefused) && pickUp()) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (S.held && canFire()) { fire(); e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  on(window, 'keydown', e => {
    if (e.code === KEY_PUT_BACK && !e.repeat && !uiOpen() && !(e.target && e.target.closest && e.target.closest('input,textarea'))) putBack();
  });

  // ---- every frame: wake up at the doorway, show the words, follow the camera
  let hintShown = false;
  ctx.tick(dt => {
    if (S.state === 'idle') { const e = ctx.eye(); if (e.x > NEAR_X && !ctx.inWhite()) build().catch(err => { S.state = 'failed'; S.error = String(err && err.message || err); console.warn('[LAB.1] gun', err); }); return; }
    if (!built) return;
    if (S.held) { if (bFire) { bFire.style.display = ctx.inWhite() ? 'none' : 'block'; bBack.style.display = bFire.style.display; } if (bPick) bPick.style.display = 'none'; return; }
    if (bFire) { bFire.style.display = 'none'; bBack.style.display = 'none'; }
    const a = !uiOpen() && (touch ? near() : aimed());
    if (bPick) bPick.style.display = a ? 'block' : 'none';
    else if (a && !hintShown) { hintShown = true; say('Click to pick up', 1800); }
    else if (!a && hintShown && tipTxt === 'Click to pick up') { hintShown = false; tip.style.opacity = 0; }
    else if (!a) hintShown = false;
  });
  ctx.onRender((camera2, sc, render, when) => {
    if (!S.held || ctx.inWhite()) return;
    if (when === 'before') { follow(Math.min(0.1, (performance.now() - (S.lastDraw || performance.now())) / 1e3)); S.lastDraw = performance.now(); return; }
    const ac = rn.autoClear;
    rn.autoClear = false; rn.clearDepth();
    try { render(gunScene, camera2); } finally { rn.autoClear = ac; }
  });

  L.gunDispose = () => {
    for (const f of offs.splice(0)) f();
    const B = G.blocks && G.blocks(); if (B && S.block) { const i = B.indexOf(S.block); if (i >= 0) B.splice(i, 1); }
    for (const o of [holder, stone]) o && o.parent && o.parent.remove(o);
    S.state = 'disposed';
  };
  L.gunApi = { pickUp, putBack, fire, aimed, near, parts: () => { const m = new Set(), mat = new Set(); gun && gun.traverse(o => { if (o.isMesh) { m.add(o); mat.add(o.material); } }); return { meshes: m.size, materials: mat.size }; }, SPOT, gun: () => gun, holder: () => holder, gunScene: () => gunScene };
}
