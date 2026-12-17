// LAB.1 gun (batch E, round 2). A black revolver lying on its side on the sandstone rock just outside the desert doorway, with a faint jade glow so it
// can be found. Walk up, aim at it and click (or tap PICK UP) to take it; it is held at the lower right; click (or the FIRE button on phones) fires and
// leaves a bullet hole where the shot lands; U drops it at your feet (it falls, bounces once, stays, and can be picked up again). No damage.
// ?gun=0 off, ?gun=rifle the alternate design (only the chosen design is built). Nothing is fetched, built or compiled until the visitor, three seconds after Enter, has walked
// east of x 4 toward the desert door, so the gun is lying on its rock by the time the spot can be seen; the first seconds in the hall never pay for it.
//
// The report is a real recording (CC0, lab1/props/sfx/SOURCE.md), played as it is: no synthesised layer on its start. It goes straight to the speakers, past the
// page's compressor (the compressor, threshold minus 16 dB, ratio 5, would flatten a shot recorded at minus 1 dB and change its attack). The visitor's M key is
// honoured: nothing is played while sound is off. Two quiet echoes follow (ECHO). If the file cannot be loaded, a synthesised report (below) is used instead.
// Fetched only at the desert, only the chosen design's files (revolver: three files, about 255 KB).
const SFX_DIR = 'lab1/props/sfx/';
// Slain's pick for the revolver (Dec 17): the two .45 takes about 40 percent each, the .38 second microphone about 20 percent, picked at random per shot, never the same file three times running.
// The rifle has one file. Other takes in the folder (revolver-38-1, rifle-winchester-2) are not used.
const SHOT_POOL = { revolver: [['pistol-45-1', 0.4], ['pistol-45-2', 0.4], ['revolver-38-2', 0.2]], rifle: [['rifle-winchester-1', 1]] };
const ECHO = false;                                                             // the same file again, later, quieter and darker; off by default, ?gunecho=1 turns it on
const ECHOES = [[0.42, 0.26, 2200], [0.95, 0.11, 1200]];                        // [seconds later, gain, low-pass Hz]
export const SHOT_GAIN = 0.9;                                                   // fixed level of the whole shot: the files decode to a peak of 1.05 (mp3 overshoot of a minus 1 dB cut), this keeps the mix under full scale
const VOICES = 6, FADE_OLD = 0.08;                                              // at most this many shots ringing at once; the oldest beyond that fades over 80 ms
const RATE_SPREAD = 0.02;                                                       // playback rate varies by plus or minus 2 percent from shot to shot
const ROCK = { x: 10.42, z: 4.32 };         // the sandstone boulder east of the doorway: its crown is the resting place (found again by raycast at build time)
const NEAR_X = 4.0, GRACE_MS = 3000;       // start building when the visitor, inside the hall, walks east of this (a few metres before the desert door), and not in the first seconds after Enter
const REACH = 2.4;                          // metres to pick up
const KEY_DROP = 'KeyU';                    // Space is jump, C crouch, Return and P portfolio, Shift+P radio, V photo; E and Q turn the view
const MAX_HOLES = 40, SLOTS = 44, HOLE_SIZE = 0.04;
const FADE_S = 0.5;

// ===================================================== THE REPORT (also used offline: see tests/ and docs) =====================================================
// Everything here takes the audio context as an argument, so an OfflineAudioContext can render the same sound to a file.
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };   // -1..1, repeatable
export function noiseBuffer(ac, secs = 1.5, seed = 7) {
  const b = ac.createBuffer(1, Math.floor(ac.sampleRate * secs), ac.sampleRate), d = b.getChannelData(0), r = rng(seed);
  for (let i = 0; i < d.length; i++) d[i] = r();
  return b;
}
// the long low tail of the desert: noise with a slow fall, a pre-delay, a low rumble underneath and a top that darkens as it goes
function tailImpulse(ac) {
  const sr = ac.sampleRate, len = Math.floor(sr * 3.8), b = ac.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), r = rng(101 + c * 17); let lo = 0, rum = 0, rum2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr, pre = t < 0.1 ? 0 : 1;
      const hi = r() * Math.exp(-t * 1.5);
      lo += (hi - lo) * (0.45 - 0.38 * Math.min(1, t / 2.2));                 // darker as it goes
      rum += (r() * 0.5 - rum) * 0.018; rum2 += (rum - rum2) * 0.06;            // low rumble (under 150 Hz)
      d[i] = pre * (lo * 0.7 + rum2 * 9 * Math.exp(-t * 1.0) * Math.min(1, (t - 0.1) * 6));
    }
  }
  return b;
}
function softCurve() {                                                       // soft clip: loud without tearing
  const n = 4097, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(2.6 * x) / Math.tanh(2.6); }
  return c;
}
function hardCurve() {                                                       // clipped crack
  const n = 1025, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.max(-1, Math.min(1, x * 7)); }
  return c;
}
// The chain every report goes through: soft clip, then the dry sound, three slap-back echoes off cliffs (each later, darker, quieter, and a little
// to one side), and the long tail through a convolver. Built once per audio context. `close` is for the mechanical clicks (no echo).
export function makeChain(ac, bus, n = x => x) {
  const input = n(ac.createGain()), pre = n(ac.createGain()); pre.gain.value = 0.62;
  const clip = n(ac.createWaveShaper()); clip.curve = softCurve(); clip.oversample = '2x';
  input.connect(pre); pre.connect(clip);
  const dry = n(ac.createGain()); dry.gain.value = 0.9; clip.connect(dry); dry.connect(bus);
  const close = n(ac.createGain()); close.gain.value = 0.8; close.connect(bus);
  const echoG = [], echoes = [[0.27, 3600, 0.5, -0.45], [0.61, 2200, 0.3, 0.4], [1.07, 1300, 0.17, -0.15]];       // seconds, low-pass Hz, gain, pan
  for (const [delay, lp, g, pan] of echoes) {
    const d = n(ac.createDelay(2)); d.delayTime.value = delay;
    const f = n(ac.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = lp;
    const gg = n(ac.createGain()); gg.gain.value = g; echoG.push([gg, g]);
    clip.connect(d); d.connect(f); f.connect(gg);
    if (ac.createStereoPanner) { const p = n(ac.createStereoPanner()); p.pan.value = pan; gg.connect(p); p.connect(bus); } else gg.connect(bus);
  }
  const cvIn = n(ac.createBiquadFilter()); cvIn.type = 'lowpass'; cvIn.frequency.value = 1900;
  const cv = n(ac.createConvolver()); cv.buffer = tailImpulse(ac);
  const wet = n(ac.createGain()); wet.gain.value = 0.62;
  clip.connect(cvIn); cvIn.connect(cv); cv.connect(wet); wet.connect(bus);
  // with a real recording the file already holds its own room: the slap-backs go off and the tail is kept low
  const mode = sample => { for (const [g, v] of echoG) g.gain.value = sample ? 0 : v; wet.gain.value = sample ? 0.22 : 0.62; };
  return { input, close, noise: noiseBuffer(ac), hard: hardCurve(), mode, out: bus };
}
// The shot, in layers, starting at time t (the hammer falls at t, the report is 35 ms later, the cylinder turns 0.3 s after that):
//   hammer click, then a sharp transient crack (a few ms of clipped noise and a fast high click), a low body thump (a sine falling 150 to 50 Hz),
//   a mid noise burst shaped by band-passes for the report, then the cylinder's two ticks. The sum goes into the chain's clip and echoes.
export function synthShot(ac, chain, t, n = x => x) {
  chain.mode(false);
  const { input, close, noise, hard } = chain, T0 = t + 0.035;
  const src = (dst, at, len, off = 0) => { const s = n(ac.createBufferSource()); s.buffer = noise; s.start(at, off, len); return s; };
  const env = (g, at, peak, dur, attack = 0.001) => { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); };
  const filt = (type, f, q) => { const b = n(ac.createBiquadFilter()); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
  const gain = (v = 1) => { const g = n(ac.createGain()); g.gain.value = v; return g; };
  // the hammer: a short dry tick and a small metal ping, close, no echo
  { const s = src(0, t, 0.012, 0.31), b = filt('bandpass', 2600, 2.5), g = gain(0); env(g, t, 0.34, 0.009, 0.0005); s.connect(b); b.connect(g); g.connect(close);
    const o = n(ac.createOscillator()); o.type = 'triangle'; o.frequency.value = 1750; const og = gain(0); env(og, t, 0.05, 0.03, 0.0005); o.connect(og); og.connect(close); o.start(t); o.stop(t + 0.04); }
  // the crack: noise, clipped hard, high-passed, over in a few ms; and a one-sample-wide click above it
  { const s = src(0, T0, 0.014, 0.12), sh = n(ac.createWaveShaper()); sh.curve = hard; const hp = filt('highpass', 1800, 0.7), g = gain(0);
    env(g, T0, 1.0, 0.013, 0.0004); s.connect(sh); sh.connect(hp); hp.connect(g); g.connect(input);
    const cb = ac.createBuffer(1, 64, ac.sampleRate), d = cb.getChannelData(0); d[0] = 1; d[1] = -0.8; d[2] = 0.5; d[3] = -0.3; d[4] = 0.15;
    const cs = n(ac.createBufferSource()); cs.buffer = cb; const ch = filt('highpass', 4500, 0.7), cg = gain(0.85); cs.connect(ch); ch.connect(cg); cg.connect(input); cs.start(T0); }
  // the body: a sine falling from 150 to 50 Hz over about 100 ms, with a rounder sub under it
  { const o = n(ac.createOscillator()); o.type = 'sine'; o.frequency.setValueAtTime(150, T0); o.frequency.exponentialRampToValueAtTime(50, T0 + 0.1);
    const g = gain(0); env(g, T0, 0.95, 0.12, 0.002); o.connect(g); g.connect(input); o.start(T0); o.stop(T0 + 0.14);
    const o2 = n(ac.createOscillator()); o2.type = 'triangle'; o2.frequency.setValueAtTime(95, T0); o2.frequency.exponentialRampToValueAtTime(38, T0 + 0.16);
    const g2 = gain(0); env(g2, T0, 0.45, 0.17, 0.003); o2.connect(g2); g2.connect(input); o2.start(T0); o2.stop(T0 + 0.2); }
  // the report: noise through band-passes that fall a little (the burst, 0.04 to 0.3 s) and a dull boom
  { const s = src(0, T0, 0.3, 0.5), b = filt('bandpass', 1500, 0.8); b.frequency.setValueAtTime(1500, T0); b.frequency.exponentialRampToValueAtTime(620, T0 + 0.25);
    const g = gain(0); env(g, T0, 0.7, 0.26, 0.002); s.connect(b); b.connect(g); g.connect(input);
    const s2 = src(0, T0, 0.12, 0.9), b2 = filt('bandpass', 3200, 1.3), g2 = gain(0); env(g2, T0, 0.5, 0.09, 0.001); s2.connect(b2); b2.connect(g2); g2.connect(input);
    const s3 = src(0, T0, 0.4, 0.2), l3 = filt('lowpass', 520, 0.7), g3 = gain(0); env(g3, T0, 0.55, 0.32, 0.004); s3.connect(l3); l3.connect(g3); g3.connect(input); }
  // the cylinder: two ticks, 0.30 and 0.33 s after the report
  for (const [dt, f, v] of [[0.3, 1500, 0.17], [0.33, 2100, 0.12]]) {
    const s = src(0, T0 + dt, 0.01, 0.6 + dt), b = filt('bandpass', f, 3), g = gain(0); env(g, T0 + dt, v, 0.012, 0.0005); s.connect(b); b.connect(g); g.connect(close);
  }
}
// which file: weighted at random, but never the same one three times running (`last` holds the previous names, newest last)
export function pickShot(pool, last, rnd = Math.random) {
  let list = pool;
  if (last.length >= 2 && last[last.length - 1] === last[last.length - 2]) { const l = pool.filter(p => p[0] !== last[last.length - 1]); if (l.length) list = l; }
  let r = rnd() * list.reduce((a, p) => a + p[1], 0);
  for (const p of list) { r -= p[1]; if (r < 0) return p[0]; }
  return list[list.length - 1][0];
}
// the recorded shot: the file at t, then (if ECHO) the same file again 0.42 s later at 26 percent through a 2.2 kHz low-pass and 0.95 s later at 11 percent through 1.2 kHz.
// `out` is where it goes (the speakers' gain). Exported so an OfflineAudioContext can render the same mix to a file.
export function recordedShot(ac, out, buf, t, { rate = 1, echo = ECHO, n = x => x } = {}) {
  const play = (at, g, lp) => {
    const s = n(ac.createBufferSource()); s.buffer = buf; s.playbackRate.value = rate;
    let tail = s;
    if (lp) { const f = n(ac.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = lp; tail.connect(f); tail = f; }
    if (g !== 1) { const gg = n(ac.createGain()); gg.gain.value = g; tail.connect(gg); tail = gg; }
    tail.connect(out); s.start(at);
  };
  play(t, 1, 0);
  if (echo) for (const [d, g, lp] of ECHOES) play(t + d, g, lp);
}
// the hammer falling, a moment before the shot: a dry tick, close
export function hammerClick(ac, out, noise, t, n = x => x) {
  const s = n(ac.createBufferSource()); s.buffer = noise; const b = n(ac.createBiquadFilter()); b.type = 'bandpass'; b.frequency.value = 2600; b.Q.value = 2.5;
  const g = n(ac.createGain()); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.0005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.009);
  s.connect(b); b.connect(g); g.connect(out); s.start(t, 0.31, 0.012);
}
export function thud(ac, bus, t, v = 1, n = x => x) {                       // the gun landing
  const o = n(ac.createOscillator()); o.type = 'sine'; o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
  const g = n(ac.createGain()); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.2);
  const nb = noiseBuffer(ac, 0.05, 3), s = n(ac.createBufferSource()); s.buffer = nb; const f = n(ac.createBiquadFilter()); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.9;
  const g2 = n(ac.createGain()); g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(0.22 * v, t + 0.002); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  s.connect(f); f.connect(g2); g2.connect(bus); s.start(t, 0, 0.05);
}

// ===================================================== THE FEATURE =====================================================
export default function (ctx) {
  const { THREE: T, scene, camera, renderer: rn, G } = ctx;
  const design = ctx.arg('gun') === 'rifle' ? 'rifle' : 'revolver';
  const touch = 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
  const S = { state: 'idle', shots: 0, lastNodes: 0, design, held: false, where: 'rest', dropping: false, holes: 0 };
  const L = window.LAB1;
  L.gun = S; L.ctx = ctx;
  if (L.gunDispose) L.gunDispose();
  const offs = [];                          // everything to undo on dispose
  const on = (t, ev, f, o) => { t.addEventListener(ev, f, o); offs.push(() => t.removeEventListener(ev, f, o)); };

  let kit = null, kitScanT = 0;            // Willy's Revolver: the model with its jade light (L while held)
  let holder = null, gun = null, flash = null, hammer, trig, cyl, muzzle, gunScene = null, built = false, glow = null;
  const rec = { k: 0, hammer: 0, trig: 0, cyl: 0, cylTo: 0, flash: 0, last: -9 };
  const V3 = () => new T.Vector3(), Q = () => new T.Quaternion();
  const UP = new T.Vector3(0, 1, 0);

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
  let toastT = 0;
  const say = (t, ms = 2600) => {
    if (touch) { const el = document.getElementById('toast'); if (el) { el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 3000); return; } }
    tip.textContent = t; tipTxt = t; tip.style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => { tip.style.opacity = 0; tipTxt = ''; }, ms); };
  const btn = (txt, st) => {
    const b = document.createElement('button');
    b.textContent = txt; b.type = 'button';
    b.style.cssText = 'position:fixed;z-index:61;display:none;font:600 12px Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#04130c;background:#1eea8c;border:0;border-radius:32px;padding:16px 20px;opacity:.9;touch-action:none;-webkit-tap-highlight-color:transparent;' + st;
    document.body.append(b); offs.push(() => b.remove()); return b;
  };
  const bPick = touch ? btn('Pick up', 'left:50%;bottom:22%;transform:translateX(-50%);') : null;
  if (bPick) bPick.id = 'lab1-pick';
  // DROP: one small button in the page's own RUN row (#tgls, bottom right), to the left of RUN, in the same style, shown only while the gun is held
  let bBack = null, bLight = null;
  if (touch) {
    bPick.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    bPick.addEventListener('click', e => { e.preventDefault(); pickUp(); });
    const row = document.getElementById('tgls');
    if (row) {
      bBack = document.createElement('button'); bBack.type = 'button'; bBack.textContent = 'Drop'; bBack.setAttribute('aria-label', 'Drop the gun'); bBack.id = 'lab1-drop'; bBack.style.display = 'none';
      row.prepend(bBack); offs.push(() => bBack.remove());
      bBack.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
      bBack.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); drop(); });
      bLight = document.createElement('button'); bLight.type = 'button'; bLight.textContent = 'Light'; bLight.setAttribute('aria-label', 'The revolver\'s light'); bLight.id = 'lab1-light'; bLight.style.display = 'none';
      row.prepend(bLight); offs.push(() => bLight.remove());
      bLight.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
      bLight.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); kitLight(); });
    }
  }
  // phones: a short tap anywhere on the picture fires (under 10 px of travel, under half a second; not on a button or the joystick; a tap on a painting near enough to open
  // still opens it). A drag looks around as before. Seen from the window first (capture), so the page's own tap handling does not run when the tap fired.
  if (touch) {
    const tp = { id: null, x: 0, y: 0, t: 0 };
    const onUi = el => !!(el && el.closest && el.closest('button,#stick,#tgls,#modal,#about,#cat,#script,#radio,#keypad,#lockpad,#intro'));
    on(window, 'touchstart', e => {
      if (!S.held || uiOpen()) { tp.id = null; return; }
      if (tp.id !== null) return;                                              // already following one finger; another finger (the joystick thumb) may be down, that is fine: fire while walking
      const t = e.changedTouches[0], st = document.getElementById('stick');
      if (onUi(e.target)) return;
      if (st && st.classList.contains('on')) { const r = st.getBoundingClientRect(); if (Math.hypot(t.clientX - (r.left + r.width / 2), t.clientY - (r.top + r.height / 2)) < 80) return; }
      tp.id = t.identifier; tp.x = t.clientX; tp.y = t.clientY; tp.t = performance.now();
    }, { capture: true, passive: true });
    on(window, 'touchmove', e => { if (tp.id === null) return; for (const t of e.changedTouches) if (t.identifier === tp.id && Math.hypot(t.clientX - tp.x, t.clientY - tp.y) >= 10) tp.id = null; }, { capture: true, passive: true });
    on(window, 'touchcancel', () => { tp.id = null; }, { capture: true, passive: true });
    on(window, 'touchend', e => {
      if (tp.id === null) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== tp.id) continue;
        tp.id = null;
        if (!S.held || uiOpen() || performance.now() - tp.t > 500 || Math.hypot(t.clientX - tp.x, t.clientY - tp.y) >= 10) return;
        camera.updateMatrixWorld(); rc.setFromCamera(new T.Vector2(t.clientX / innerWidth * 2 - 1, -(t.clientY / innerHeight) * 2 + 1), camera);
        const r = firstSolid(rc.ray.origin.clone(), rc.ray.direction.clone(), 40);
        if (r && r.art && r.hit.distance < 6) return;                       // a painting within reach: the page opens it, as it always did
        S.tapShots = (S.tapShots || 0) + 1; S.lastTap = (e.target && (e.target.id || e.target.tagName)) + ' ' + Math.round(t.clientX) + ',' + Math.round(t.clientY);
        fire();                                                              // the page still gets this touchend: swallowing it left the page thinking the finger was down, and the look stopped working (Slain, Dec 17)
      }
    }, { capture: true, passive: true });
  }

  // ---- what a ray may land on: the real, visible, solid things. Not the gun's own objects, not the page's light and sky shaders, not additive glows.
  const rc = new T.Raycaster();
  const isMine = o => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.lab1) return true; return false; };
  const shown = o => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; };
  const matOf = h => { const m = h.object.material; return Array.isArray(m) ? (m[h.face && h.face.materialIndex] || m[0]) : m; };
  const solidMat = m => m && m.visible !== false && !m.isShaderMaterial && m.blending !== 2 && m.colorWrite !== false && !(m.transparent && m.opacity < 0.4 && !m.map);
  const art = o => !!(o.userData && o.userData.art);                       // paintings, films and screens carry userData.art in the page
  // glass the shot should mark: the train's windows are one of the page's shader materials (they carry a tG uniform), others are thin transparent standard materials
  const glassy = (m, o) => !!m && m.visible !== false && ((m.isShaderMaterial && m.uniforms && m.uniforms.tG) || m.transmission > 0 || /glass|window|vitrine|pane/i.test((m.name || '') + ' ' + (o.name || '') + ' ' + (o.parent && o.parent.name || '')));
  function firstSolid(origin, dir, far, wantUp = false, forHole = false) {
    rc.set(origin, dir); rc.far = far; rc.near = 0; rc.camera = camera;
    let hits; try { hits = rc.intersectObjects(scene.children, true); } catch (e) { return null; }
    for (const h of hits) {
      const o = h.object;
      if (!o.isMesh || !h.face || isMine(o) || !shown(o)) continue;
      if (art(o)) return { art: true, hit: h };
      const hm = matOf(h);
      if (forHole && glassy(hm, o)) return { hit: h, glass: true };
      if (!solidMat(hm) && !(wantUp && hm && hm.isShaderMaterial && !hm.transparent && hm.blending !== 2)) continue;   // a floor may be one of the page's shader planes (the desert's)
      if (wantUp) { const nn = h.face.normal.clone().transformDirection(o.matrixWorld); if (nn.y < 0.5) continue; }
      return { hit: h };
    }
    return null;
  }
  // meshes whose footprint overlaps a box on the ground, for the resting-place search
  function meshesNear(x0, x1, z0, z1, any = false) {
    const out = [];
    scene.traverse(o => {
      if (!o.isMesh || isMine(o) || !shown(o) || (!any && (art(o) || !solidMat(Array.isArray(o.material) ? o.material[0] : o.material)))) return;
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox, e = o.matrixWorld.elements;
      let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const X = e[0] * x + e[4] * y + e[8] * z + e[12], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (X < a0) a0 = X; if (X > a1) a1 = X; if (Z < c0) c0 = Z; if (Z > c1) c1 = Z;
      }
      if (a1 >= x0 && a0 <= x1 && c1 >= z0 && c0 <= z1) out.push(o);
    });
    return out;
  }
  // what the jade light may land on: the solid things and pictures within 8 m, and the glass (the beam ends on glass). Looked up again a few times a second while the light is on.
  function kitScan() {
    const e = ctx.eye(), surfaces = [], windows = [];
    for (const o of meshesNear(e.x - 8, e.x + 8, e.z - 8, e.z + 8, true)) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (glassy(m, o)) windows.push(o); else if (art(o) || solidMat(m)) surfaces.push(o);
    }
    kit.setScene({ surfaces, windows }); S.kitList = surfaces.length + windows.length;
  }
  function kitLight(v) { if (!kit || !S.held) return; kit.power(v === undefined ? !kit.state().on : v); kitScanT = 0; S.laser = kit.state().on; if (bLight) bLight.classList.toggle('on', S.laser); }
  const frame = () => new Promise(r => requestAnimationFrame(() => r()));

  // ---- building: the gun, its resting place, the bullet-hole pool and the glow, spread over frames, only when the visitor is at the doorway
  let pts = null, lieQ = Q(), lieMinY = 0, lieCom = V3();      // the gun's sampled points (its own frame), and the pose it lies in on a flat floor
  async function build() {
    S.state = 'loading';
    const t0 = performance.now();
    const t1 = performance.now();
    if (design === 'rifle') { const mod = await import('../props/LAB1-Desert.js'); await frame(); gun = mod.buildGun(T, { design }); }
    else {
      // Willy's Revolver (Dec 17): the model and its jade light come together. Held is "drawn": L shows the jade arc and its dot on what it points at.
      // Not held, L stays the page's own flashlight, which this module never touches.
      const mod = await import('../props/Willys-Lights.js'); await frame();
      kit = mod.createRevolver(T, { holstered: true, maxDistance: 8 });
      gun = kit.model; kit.marker.userData.lab1 = true; scene.add(kit.marker);
    }
    gun.name = 'LAB1-gun-model';
    S.buildMs = Math.round(performance.now() - t1);
    await frame();
    // muzzle flash: one painted-once sprite (a hot core, a short forward tongue, irregular spikes, a small sideways flare), three copies crossed around the barrel so it
    // reads from any side, additive; random roll and size per shot; on for 30 to 50 ms. Then a faint smoke wisp.
    flash = new T.Group(); flash.name = 'LAB1-flash';
    { const ft = new T.CanvasTexture(paintFlash()); ft.colorSpace = 'srgb';
      const W = 0.1, L = 0.2, g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([-W / 2, 0, 0, W / 2, 0, 0, W / 2, 0, -L, -W / 2, 0, -L], 3));
      g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new T.MeshBasicMaterial({ map: ft, transparent: true, blending: 2, depthWrite: false, toneMapped: false, fog: false, side: 2, name: 'LAB1-flash' });
      for (let i = 0; i < 3; i++) { const q = new T.Mesh(g, m); q.rotation.z = i * Math.PI / 3; q.renderOrder = 5; flash.add(q); }
      flash.visible = false; }
    makeSmoke();
    holder = new T.Group(); holder.name = 'LAB1-gun'; holder.userData.lab1 = true;
    holder.add(gun);
    hammer = gun.getObjectByName('hammer'); trig = gun.getObjectByName('trigger'); cyl = gun.getObjectByName('cylinder'); muzzle = gun.getObjectByName('muzzle');
    if (muzzle) flash.position.copy(muzzle.position);
    holder.add(flash);
    // the gun's own points (not the light sculpture), in its frame, for settling it on a surface
    holder.updateMatrixWorld(true);
    const all = [], v = V3();
    gun.traverse(m => {
      if (!m.isMesh || m.visible === false || (m.material && m.material.name === 'Jade') || (m.parent && m.parent.name === 'hologram')) return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 4) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); all.push(v.x, v.y, v.z); }
    });
    pts = new Float32Array(all);
    solveLie();
    await frame();
    // the glow: a soft jade light the gun carries, so it can be found from a few metres in the dark
    glow = makeGlow();
    // the holes' pool and the dust and sparks (nothing is drawn until a shot lands)
    makeHoles();
    scene.add(fx); scene.add(holder); holder.visible = false;
    await frame();
    const where = await findRest();
    S.rest = where; S.where = 'rest';
    holder.position.set(where.x, where.y, where.z); holder.quaternion.copy(where.q);
    S.restOnRock = where.onRock;
    holder.visible = true;
    // compile its programs away from the visitor's first look (the gun, the holes' material, the dust's)
    try {
      holes.mesh.visible = puffs.mesh.visible = true;
      if (rn.compileAsync) { await rn.compileAsync(holder, camera, scene); await rn.compileAsync(fx, camera, scene); } else { rn.compile(holder, camera, scene); rn.compile(fx, camera, scene); }
      for (const m of [holes.mesh, puffs.mesh]) { m.visible = false; }
    } catch (e) { /* compiled on first draw instead */ }
    holes.mesh.visible = false; puffs.mesh.visible = false;
    fetchFiles();
    built = true; S.state = 'ready'; S.totalMs = Math.round(performance.now() - t0);
    // the held copy's own scene (drawn over the picture with a cleared depth, so it never sinks into walls)
    gunScene = new T.Scene();
    const hemi = new T.HemisphereLight(0x9fb2ff, 0x4a3524, 1.1); gunScene.add(hemi);
    refreshAt();
  }
  // The flash picture, 128 wide across the barrel and 256 long (the muzzle at the bottom, the tongue up). Painted with 'lighter' so overlaps burn hotter.
  function paintFlash() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const x = c.getContext('2d'), r = rng(9), R = () => (r() + 1) / 2;
    x.globalCompositeOperation = 'lighter';
    const MY = 240;                                                           // the muzzle's row
    // the forward tongue: a teardrop, white-yellow at the muzzle, orange, then red and gone at the tip
    { const g = x.createLinearGradient(0, MY, 0, 24); g.addColorStop(0, 'rgba(255,248,215,0.95)'); g.addColorStop(0.25, 'rgba(255,205,110,0.8)'); g.addColorStop(0.6, 'rgba(255,128,30,0.45)'); g.addColorStop(1, 'rgba(200,40,0,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(64, MY + 6); x.bezierCurveTo(100, MY - 20, 84, 110, 64, 22); x.bezierCurveTo(44, 110, 28, MY - 20, 64, MY + 6); x.fill(); }
    // irregular spikes thrown forward and out: thin, uneven, orange at the base and red at the tip
    for (let i = 0; i < 9; i++) {
      const a = (-0.2 + R() * 0.4) * Math.PI + (i - 4) * 0.19 - Math.PI / 2, len = 55 + R() * 120, w = 2.5 + R() * 5, bx = 64, by = MY - 6;
      const tx = bx + Math.cos(a) * len, ty = by + Math.sin(a) * len, nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
      const g = x.createLinearGradient(bx, by, tx, ty); g.addColorStop(0, 'rgba(255,190,80,0.85)'); g.addColorStop(1, 'rgba(230,60,10,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(bx + nx, by + ny); x.lineTo(tx + (R() - 0.5) * 6, ty); x.lineTo(bx - nx, by - ny); x.fill();
    }
    // the small sideways flare of the cylinder gap: two short thin wedges
    for (const sg of [-1, 1]) { const g = x.createLinearGradient(64, MY, 64 + sg * 34, MY + 4); g.addColorStop(0, 'rgba(255,225,150,0.8)'); g.addColorStop(1, 'rgba(255,120,30,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(64, MY - 3); x.lineTo(64 + sg * 34, MY + 2); x.lineTo(64, MY + 4); x.fill(); }
    // the hot core
    { const g = x.createRadialGradient(64, MY - 4, 0, 64, MY - 4, 22); g.addColorStop(0, 'rgba(255,255,245,1)'); g.addColorStop(0.35, 'rgba(255,235,160,0.85)'); g.addColorStop(1, 'rgba(255,150,40,0)');
      x.fillStyle = g; x.beginPath(); x.arc(64, MY - 4, 22, 0, 6.3); x.fill(); }
    return c;
  }
  // a faint thin wisp of smoke after the shot, in the held view: one soft quad that faces the camera, rises and widens for 0.4 s
  const smoke = { mesh: null, t0: 0, on: false, p: null };
  function makeSmoke() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(190,190,190,0.55)'); g.addColorStop(0.5, 'rgba(160,160,160,0.2)'); g.addColorStop(1, 'rgba(150,150,150,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(c); tex.colorSpace = 'srgb';
    const g2 = new T.BufferGeometry();
    g2.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g2.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g2.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false, name: 'LAB1-smoke' });
    smoke.mesh = new T.Mesh(g2, m); smoke.mesh.visible = false; smoke.mesh.renderOrder = 4; smoke.p = V3();
  }
  function smokeStart() {
    if (!smoke.mesh || !muzzle) return;
    holder.updateMatrixWorld(true); muzzle.getWorldPosition(smoke.p); smoke.p.add(V3().set(0, 0, 0));
    smoke.t0 = performance.now(); smoke.on = true;
    if (smoke.mesh.parent !== gunScene) gunScene.add(smoke.mesh);
    smoke.mesh.visible = true;
  }
  function smokeTick(now) {
    if (!smoke.on) return;
    const u = (now - smoke.t0) / 400;
    if (u >= 1) { smoke.on = false; smoke.mesh.visible = false; return; }
    smoke.mesh.position.set(smoke.p.x, smoke.p.y + 0.07 * u, smoke.p.z); smoke.mesh.quaternion.copy(camera.quaternion);
    const sc = 0.05 + 0.09 * u; smoke.mesh.scale.set(sc, sc, 1); smoke.mesh.material.opacity = 0.5 * (1 - u) * Math.min(1, u * 8);
  }
  // lying on its side: turn the gun a quarter turn about its barrel, then let it roll and pitch a little to the pose with the centre of mass lowest
  // (the pose a real gun settles into), the same method as rolling a die: lowest (centre - lowest point).
  function solveLie() {
    const qa = Q(), qb = Q(), qr = Q(), v = V3(), c = V3();
    const n = pts.length / 3;
    let best = 1e9;
    for (const sgn of [1, -1]) for (let r = -0.45; r <= 0.451; r += 0.03) for (let p = -0.3; p <= 0.301; p += 0.03) {
      qa.setFromAxisAngle(new T.Vector3(0, 0, 1), sgn * Math.PI / 2 + r); qb.setFromAxisAngle(new T.Vector3(1, 0, 0), p); qr.copy(qb).multiply(qa);
      let mn = 1e9, sy = 0;
      for (let i = 0; i < n; i++) { v.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]).applyQuaternion(qr); sy += v.y; if (v.y < mn) mn = v.y; }
      const h = sy / n - mn;
      if (h < best) { best = h; lieQ.copy(qr); lieMinY = mn; }
    }
    lieCom.set(0, 0, 0);                                                          // the gun's centre in its own frame (for aiming at it)
    for (let i = 0; i < n; i++) lieCom.add(v.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]));
    lieCom.multiplyScalar(1 / n);
    // the points that can touch (within 6 cm of the lowest), for the fit
    const low = [];
    for (let i = 0; i < n; i++) { v.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]).applyQuaternion(lieQ); if (v.y < lieMinY + 0.04) low.push(v.x, v.y, v.z); }
    S.lieLow = new Float32Array(low);
  }
  // Find where it rests on the rock: sample the rock's top by raycast, then try positions and headings and keep the one where the gun's
  // underside meets the surface (it follows the slope of the rock under it). Falls back to the ground at the same spot.
  async function findRest() {
    const R = 0.42, step = 0.04;
    const cands = meshesNear(ROCK.x - R - 0.3, ROCK.x + R + 0.3, ROCK.z - R - 0.3, ROCK.z + R + 0.3);
    const hAt = (x, z) => { const r = firstSolidOf(cands, x, z); return r; };
    // crown: a coarse look for the highest point near the nominal spot
    let cx = ROCK.x, cz = ROCK.z, top = hAt(cx, cz);
    for (let dx = -0.2; dx <= 0.21; dx += 0.1) for (let dz = -0.2; dz <= 0.21; dz += 0.1) { const h = hAt(ROCK.x + dx, ROCK.z + dz); if (h > top) { top = h; cx = ROCK.x + dx; cz = ROCK.z + dz; } }
    await frame();
    const nx = Math.round(2 * R / step) + 1, grid = new Float32Array(nx * nx);
    for (let j = 0; j < nx; j++) {
      for (let i = 0; i < nx; i++) grid[j * nx + i] = hAt(cx - R + i * step, cz - R + j * step);
      if (j % 3 === 2) await frame();
    }
    const H = (x, z) => {                                                       // bilinear
      const fx = (x - (cx - R)) / step, fz = (z - (cz - R)) / step;
      const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(nx - 2, Math.floor(fz))), a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j));
      return (grid[j * nx + i] * (1 - a) + grid[j * nx + i + 1] * a) * (1 - b) + (grid[(j + 1) * nx + i] * (1 - a) + grid[(j + 1) * nx + i + 1] * a) * b;
    };
    const onRock = top > 0.25;
    const low = S.lieLow, nl = low.length / 3;
    const qy = Q(), qt = Q(), qe = Q(), qf = Q(), v = V3(), nrm = V3(), ex = V3(1, 0, 0), ez = V3(0, 0, 1), qx2 = Q(), qz2 = Q();
    // the way the visitor first sees it: from the doorway, so the gun is turned side-on to that view
    const view = { x: ROCK.x - 8.2, z: ROCK.z - 6.4 }; const vl = Math.hypot(view.x, view.z); view.x /= vl; view.z /= vl;
    const pxs = new Float32Array(nl), pys = new Float32Array(nl), pzs = new Float32Array(nl);
    let best = null;
    for (let ox = -0.18; ox <= 0.181; ox += 0.06) for (let oz = -0.18; oz <= 0.181; oz += 0.06) for (let k = 0; k < 12; k++) {
      const yaw = k * Math.PI / 6, px = cx + ox, pz = cz + oz;
      qy.setFromAxisAngle(UP, yaw);
      // the plane through the rock under the footprint (least squares of height on x, z): the gun is tilted to lie in it to begin with
      let sx = 0, sz = 0, sh = 0, sxx = 0, szz = 0, sxz = 0, sxh = 0, szh = 0, m = 0;
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      for (let i = 0; i < nl; i += 2) {
        const X = low[i * 3] * cos + low[i * 3 + 2] * sin + px, Z = -low[i * 3] * sin + low[i * 3 + 2] * cos + pz, h = H(X, Z);
        sx += X; sz += Z; sh += h; sxx += X * X; szz += Z * Z; sxz += X * Z; sxh += X * h; szh += Z * h; m++;
      }
      const det = (sxx * szz * m + 2 * sx * sxz * sz - sx * sx * szz - sxx * sz * sz - sxz * sxz * m) || 1;
      const ga = (sxh * (szz * m - sz * sz) - sxz * (szh * m - sz * sh) + sx * (szh * sz - szz * sh)) / det;
      const gb = (sxx * (szh * m - sz * sh) - sxh * (sxz * m - sz * sx) + sx * (sxz * sh - szh * sx)) / det;
      nrm.set(-ga, 1, -gb).normalize();
      if (nrm.y < 0.9) continue;                                               // too steep to rest on
      qt.setFromUnitVectors(UP, nrm);
      for (let a = -0.08; a <= 0.081; a += 0.04) for (let b = -0.08; b <= 0.081; b += 0.04) {
        qe.copy(qz2.setFromAxisAngle(ez, a)).multiply(qx2.setFromAxisAngle(ex, b)).multiply(qt);
        // the gun's low points, turned to this pose; rest height = no point below the surface
        let rest = -1e9, mn = 1e9;
        for (let i = 0; i < nl; i++) {
          v.set(low[i * 3], low[i * 3 + 1], low[i * 3 + 2]).applyQuaternion(qy).applyQuaternion(qe);
          pxs[i] = v.x + px; pys[i] = v.y; pzs[i] = v.z + pz;
          const r = H(pxs[i], pzs[i]) - v.y; if (r > rest) rest = r; if (v.y < mn) mn = v.y;
        }
        // how far the lowest points (within 6 mm of the lowest) hang above the rock: zero when the gun lies on it
        let gap = 0, g = 0, c = 0;
        for (let i = 0; i < nl; i++) if (pys[i] < mn + 0.006) { const d = rest + pys[i] - H(pxs[i], pzs[i]); gap += d; if (d > g) g = d; c++; }
        gap /= c || 1;
        const along = Math.abs(view.x * Math.sin(yaw) + view.z * Math.cos(yaw));       // |barrel direction . view direction|: 0 is side-on
        const score = gap + g * 0.4 + along * 0.004 + Math.hypot(ox, oz) * 0.01;
        if (!best || score < best.score) best = { score, px, pz, rest, qf: qy.clone().premultiply(qe).multiply(lieQ), gap, g };
      }
    }
    if (!best) { const y = Math.max(0, top); best = { px: cx, pz: cz, rest: y - lieMinY + 0.002, qf: lieQ.clone() }; }
    // the origin of the holder is the gun's own origin; the points were relative to it, so no extra offset
    return { x: best.px, y: best.rest + 0.001, z: best.pz, q: best.qf, onRock, score: best.score, gap: best.gap, worst: best.g };
  }
  function firstSolidOf(list, x, z) {
    rc.set(new T.Vector3(x, 3, z), new T.Vector3(0, -1, 0)); rc.far = 5; rc.camera = camera;
    const h = rc.intersectObjects(list, false);
    return h.length ? 3 - h[0].distance : 0;
  }

  // ---- the glow: a soft additive sprite that always faces the visitor, centred on the gun. Light for the eye only; the desert's lights are not touched.
  function makeGlow() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(120,255,190,0.9)'); gr.addColorStop(0.18, 'rgba(40,235,150,0.45)'); gr.addColorStop(0.5, 'rgba(30,200,130,0.12)'); gr.addColorStop(1, 'rgba(30,200,130,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const tex = new T.CanvasTexture(c); tex.colorSpace = 'srgb';
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, blending: 2, depthWrite: false, toneMapped: false, fog: false });
    const mesh = new T.Mesh(g, m); mesh.name = 'LAB1-glow'; mesh.userData.lab1 = true; mesh.frustumCulled = false; mesh.scale.set(0.7, 0.7, 1); mesh.renderOrder = 3;
    scene.add(mesh); return mesh;
  }

  // ---- the bullet holes. One dynamic geometry of 44 quads (40 live, the rest fading out) and one lit material with a tiny painted atlas: one draw call.
  // A cell of the atlas per kind of surface: 0 stone/plaster/sand, 1 wood, 2 metal, 3 glass.
  const fx = new T.Group(); fx.name = 'LAB1-fx'; fx.userData.lab1 = true;
  const holes = { mesh: null, list: [], free: [], pos: null, nor: null, uv: null, col: null, fading: [] };
  const puffs = { mesh: null, items: [], pos: null, col: null, uv: null, n: 14 };
  function paintAtlas() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d'), r = rng(42);
    const R = () => (r() + 1) / 2;
    const core = (cx, cy, rad) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, 'rgba(6,5,4,1)'); g.addColorStop(0.55, 'rgba(12,10,8,0.97)'); g.addColorStop(1, 'rgba(25,20,16,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, 6.3); x.fill(); };
    // 0: stone, plaster, sand. A dark core, a crater, and a ragged lighter chipped rim.
    { const cx = 32, cy = 32; x.save(); x.beginPath();
      for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, rad = 17 + R() * 9 + (i % 3 === 0 ? 3 : 0); x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); }
      x.closePath(); x.fillStyle = 'rgba(214,205,190,0.62)'; x.fill();
      const g = x.createRadialGradient(cx, cy, 2, cx, cy, 20); g.addColorStop(0, 'rgba(10,8,6,1)'); g.addColorStop(0.5, 'rgba(46,38,30,0.9)'); g.addColorStop(1, 'rgba(90,78,64,0.0)'); x.fillStyle = g; x.fill();
      for (let i = 0; i < 16; i++) { const a = R() * 6.283, d = 17 + R() * 10; x.fillStyle = 'rgba(235,228,214,' + (0.4 + R() * 0.4) + ')'; x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.8 + R() * 1.6, 0, 6.3); x.fill(); }
      core(cx, cy, 8); x.restore(); }
    // 1: wood. Dark core, a pale ring, and splinters thrown out along the grain.
    { const cx = 96, cy = 32; x.save(); x.translate(cx, cy);
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + R() * 0.3, l0 = 7, l1 = 15 + R() * 15; x.strokeStyle = 'rgba(232,196,138,' + (0.55 + R() * 0.4) + ')'; x.lineWidth = 1 + R() * 2; x.beginPath(); x.moveTo(Math.cos(a) * l0, Math.sin(a) * l0); x.lineTo(Math.cos(a) * l1, Math.sin(a) * l1); x.stroke(); }
      x.restore(); const g = x.createRadialGradient(cx, cy, 3, cx, cy, 13); g.addColorStop(0, 'rgba(70,46,28,0.95)'); g.addColorStop(1, 'rgba(120,84,50,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 13, 0, 6.3); x.fill(); core(cx, cy, 6.5); }
    // 2: metal. A dark pit, a bright burnished ring and a soft halo.
    { const cx = 160, cy = 32; const g = x.createRadialGradient(cx, cy, 6, cx, cy, 22); g.addColorStop(0, 'rgba(210,215,222,0.0)'); g.addColorStop(0.35, 'rgba(210,215,222,0.55)'); g.addColorStop(1, 'rgba(210,215,222,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 22, 0, 6.3); x.fill();
      x.strokeStyle = 'rgba(245,248,252,0.95)'; x.lineWidth = 2.4; x.beginPath(); x.arc(cx, cy, 9.5, 0, 6.3); x.stroke();
      for (let i = 0; i < 7; i++) { const a = R() * 6.283; x.strokeStyle = 'rgba(235,240,248,0.6)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11); x.lineTo(cx + Math.cos(a) * (16 + R() * 8), cy + Math.sin(a) * (16 + R() * 8)); x.stroke(); }
      core(cx, cy, 7); }
    // 3: glass. A small dark star at the centre, cracks running out and a partial ring.
    { const cx = 224, cy = 32; x.save(); x.translate(cx, cy); x.lineCap = 'round';
      for (let i = 0; i < 11; i++) {
        const a = i / 11 * 6.283 + R() * 0.25, l = 14 + R() * 17; x.strokeStyle = 'rgba(235,248,255,0.92)'; x.lineWidth = 1.1; x.beginPath(); x.moveTo(Math.cos(a) * 2, Math.sin(a) * 2); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.stroke();
        if (i % 2 === 0) { const b = a + (R() > 0.5 ? 0.35 : -0.35), m = l * (0.45 + R() * 0.2); x.lineWidth = 0.8; x.beginPath(); x.moveTo(Math.cos(a) * m, Math.sin(a) * m); x.lineTo(Math.cos(b) * (m + 8), Math.sin(b) * (m + 8)); x.stroke(); }
      }
      x.strokeStyle = 'rgba(220,240,250,0.5)'; x.lineWidth = 0.9; x.beginPath(); x.arc(0, 0, 11, 0.4, 3.2); x.stroke(); x.beginPath(); x.arc(0, 0, 17, 3.8, 5.9); x.stroke();
      x.restore(); core(cx, cy, 4.5); }
    return c;
  }
  function makeHoles() {
    const tex = new T.CanvasTexture(paintAtlas()); tex.colorSpace = 'srgb'; tex.anisotropy = 4;
    const g = new T.BufferGeometry(), n = SLOTS * 4;
    holes.pos = new T.Float32BufferAttribute(new Float32Array(n * 3), 3); holes.nor = new T.Float32BufferAttribute(new Float32Array(n * 3), 3);
    holes.uv = new T.Float32BufferAttribute(new Float32Array(n * 2), 2); holes.col = new T.Float32BufferAttribute(new Float32Array(n * 4).fill(0), 4);
    for (const a of [holes.pos, holes.nor, holes.uv, holes.col]) a.setUsage(35048);
    g.setAttribute('position', holes.pos); g.setAttribute('normal', holes.nor); g.setAttribute('uv', holes.uv); g.setAttribute('color', holes.col);
    const idx = []; for (let s = 0; s < SLOTS; s++) idx.push(s * 4, s * 4 + 1, s * 4 + 2, s * 4, s * 4 + 2, s * 4 + 3);
    g.setIndex(idx);
    const m = new T.MeshStandardMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'LAB1-holes' });
    holes.mesh = new T.Mesh(g, m); holes.mesh.name = 'LAB1-holes'; holes.mesh.userData.lab1 = true; holes.mesh.frustumCulled = false; holes.mesh.renderOrder = 2; holes.mesh.visible = false;
    holes.free = []; for (let s = SLOTS - 1; s >= 0; s--) holes.free.push(s);
    fx.add(holes.mesh);
    // dust, splinters, sparks: 14 soft quads that face the camera, drawn only while one is alive
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const pt = new T.CanvasTexture(c); pt.colorSpace = 'srgb';
    const pg = new T.BufferGeometry(), pn = puffs.n * 4;
    puffs.pos = new T.Float32BufferAttribute(new Float32Array(pn * 3), 3); puffs.col = new T.Float32BufferAttribute(new Float32Array(pn * 4), 4);
    const puv = []; for (let i = 0; i < puffs.n; i++) puv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (const a of [puffs.pos, puffs.col]) a.setUsage(35048);
    pg.setAttribute('position', puffs.pos); pg.setAttribute('color', puffs.col); pg.setAttribute('uv', new T.Float32BufferAttribute(puv, 2));
    const pi = []; for (let s = 0; s < puffs.n; s++) pi.push(s * 4, s * 4 + 1, s * 4 + 2, s * 4, s * 4 + 2, s * 4 + 3);
    pg.setIndex(pi);
    const pm = new T.MeshBasicMaterial({ map: pt, vertexColors: true, transparent: true, depthWrite: false, name: 'LAB1-puff' });
    puffs.mesh = new T.Mesh(pg, pm); puffs.mesh.name = 'LAB1-puff'; puffs.mesh.userData.lab1 = true; puffs.mesh.frustumCulled = false; puffs.mesh.renderOrder = 4; puffs.mesh.visible = false;
    fx.add(puffs.mesh);
  }
  // what did it hit? cheap guesses from the material, nothing more
  const WOOD = /wood|oak|walnut|plank|timber|parquet|door|frame|easel|log|beam|floor/i;
  function kindOf(h) {
    const m = matOf(h), o = h.object, nm = (m.name || '') + ' ' + (o.name || '') + ' ' + (o.parent && o.parent.name || '');
    if (m.transmission > 0 || (m.transparent && m.opacity < 0.9 && !m.map && m.metalness < 0.5) || /glass|window|vitrine/i.test(nm)) return 3;
    if (m.metalness >= 0.5) return 2;
    if (WOOD.test(nm) && m.metalness < 0.5) return 1;
    const c = m.color;
    if (c && !m.map && m.roughness < 0.97) {                           // brown and unpainted: wood
      const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b);
      if (c.r > c.g && c.g > c.b && mx - mn > 0.1 && mx < 0.5) return 1;
    }
    return 0;
  }
  const nv = V3(), rv = V3(), uv3 = V3(), tmpv = V3(), rdir = V3();
  const e4 = new Array(16);
  function mark(h, rayDir, kindAs) {
    const o = h.object, kind = kindAs === undefined ? kindOf(h) : kindAs;
    nv.copy(h.face.normal).transformDirection(o.matrixWorld);
    if (nv.dot(rayDir) > 0) nv.negate();
    // free a slot: past 40, the oldest starts to fade
    const live = holes.list.filter(r => !r.fade);
    if (live.length >= MAX_HOLES) beginFade(live[0]);
    if (!holes.free.length) { const f = holes.fading.shift(); if (f) release(f); else return null; }
    const slot = holes.free.pop();
    // a frame on the surface: right = up x n (or x axis if the wall is flat on the floor), up = n x right, turned a random amount
    uv3.copy(Math.abs(nv.y) > 0.95 ? new T.Vector3(1, 0, 0) : UP);
    rv.crossVectors(uv3, nv).normalize(); uv3.crossVectors(nv, rv).normalize();
    const ang = Math.random() * 6.283, ca = Math.cos(ang), sa = Math.sin(ang);
    const s = (HOLE_SIZE / 2) * (0.9 + Math.random() * 0.2) * (kind === 0 && o.geometry && Math.abs(nv.y) > 0.8 ? 1.15 : 1);
    const dist = h.distance, off = Math.min(0.03, 0.0015 + 0.0012 * dist);
    const P = h.point;
    const a = tmpv, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const pos = holes.pos.array, nor = holes.nor.array, uvA = holes.uv.array, col = holes.col.array;
    for (let k = 0; k < 4; k++) {
      const [cx, cy] = corners[k], u = cx * ca - cy * sa, w = cx * sa + cy * ca, i = slot * 4 + k;
      a.set(P.x + (rv.x * u + uv3.x * w) * s + nv.x * off, P.y + (rv.y * u + uv3.y * w) * s + nv.y * off, P.z + (rv.z * u + uv3.z * w) * s + nv.z * off);
      pos[i * 3] = a.x; pos[i * 3 + 1] = a.y; pos[i * 3 + 2] = a.z;
      nor[i * 3] = nv.x; nor[i * 3 + 1] = nv.y; nor[i * 3 + 2] = nv.z;
      uvA[i * 2] = kind * 0.25 + (cx < 0 ? 0.002 : 0.248); uvA[i * 2 + 1] = cy < 0 ? 0 : 1;
      col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1; col[i * 4 + 3] = 1;
    }
    for (const at of [holes.pos, holes.nor, holes.uv, holes.col]) at.needsUpdate = true;
    holes.mesh.visible = true;
    const rcd = { slot, kind, x: P.x, y: P.y, z: P.z, nx: nv.x, ny: nv.y, nz: nv.z, t: performance.now(), fade: 0, host: o, mw: Array.from(o.matrixWorld.elements) };
    holes.list.push(rcd); S.holes = holes.list.filter(r => !r.fade).length;
    return rcd;
  }
  function beginFade(r) { if (!r.fade) { r.fade = performance.now(); holes.fading.push(r); } S.holes = holes.list.filter(x => !x.fade).length; }
  function release(r) {
    const i = holes.list.indexOf(r); if (i >= 0) holes.list.splice(i, 1);
    const f = holes.fading.indexOf(r); if (f >= 0) holes.fading.splice(f, 1);
    const pos = holes.pos.array, col = holes.col.array;
    for (let k = 0; k < 4; k++) { const j = r.slot * 4 + k; pos[j * 3] = pos[j * 3 + 1] = pos[j * 3 + 2] = 0; col[j * 4 + 3] = 0; }
    holes.pos.needsUpdate = holes.col.needsUpdate = true;
    holes.free.push(r.slot);
    if (!holes.list.length) holes.mesh.visible = false;
  }
  function clearHoles() { for (const r of holes.list.slice()) release(r); S.holes = 0; }
  let syncT = 0;
  function holesTick(now) {
    if (holes.fading.length) {
      for (const r of holes.fading.slice()) {
        const a = 1 - (now - r.fade) / (FADE_S * 1000);
        if (a <= 0) { release(r); continue; }
        for (let k = 0; k < 4; k++) holes.col.array[(r.slot * 4 + k) * 4 + 3] = a;
        holes.col.needsUpdate = true;
      }
    }
    // a few times a second: a hole whose wall is hidden or has moved goes (a door that opened, a room that was put away, the train)
    if (holes.list.length && now - syncT > 250) {
      syncT = now;
      for (const r of holes.list.slice()) {
        if (r.fade) continue;
        let gone = !shown(r.host); const m = r.host.matrixWorld.elements;
        if (!gone) for (let i = 0; i < 16; i++) if (Math.abs(m[i] - r.mw[i]) > 1e-4) { gone = true; break; }
        if (gone) beginFade(r);
      }
    }
  }

  // ---- dust, splinters, sparks at the hit
  const PUFF = {
    0: [['dust', 5]], 1: [['dust', 2], ['chip', 5]], 2: [['spark', 6], ['flash', 1]], 3: [['glint', 4], ['dust', 1]],
  };
  function burst(r, big) {
    const kinds = PUFF[r.kind], now = performance.now();
    for (const [k, n] of kinds) for (let i = 0; i < n; i++) {
      let slot = puffs.items.length < puffs.n ? puffs.items.length : puffs.items.findIndex(p => !p.alive);
      if (slot < 0) return;
      const sp = k === 'spark' ? 1.6 : k === 'chip' ? 1.0 : k === 'glint' ? 0.7 : 0.35, rnd = () => Math.random() * 2 - 1;
      const p = { alive: true, t0: now, k, x: r.x + r.nx * 0.01, y: r.y + r.ny * 0.01, z: r.z + r.nz * 0.01,
        vx: (r.nx * 0.6 + rnd() * 0.5) * sp, vy: (r.ny * 0.6 + rnd() * 0.5) * sp + (k === 'dust' ? 0.12 : 0.2), vz: (r.nz * 0.6 + rnd() * 0.5) * sp };
      if (k === 'dust') { p.life = 0.7 + Math.random() * 0.3; p.s0 = 0.025; p.s1 = big ? 0.2 : 0.14; p.c = r.kind === 1 ? [0.5, 0.4, 0.28, 0.5] : [0.46, 0.4, 0.33, 0.5]; }
      else if (k === 'chip') { p.life = 0.35; p.s0 = 0.014; p.s1 = 0.008; p.c = [0.9, 0.72, 0.48, 0.95]; }
      else if (k === 'spark') { p.life = 0.16 + Math.random() * 0.1; p.s0 = 0.014; p.s1 = 0.004; p.c = [2.4, 1.6, 0.7, 1]; }
      else if (k === 'flash') { p.life = 0.07; p.s0 = 0.07; p.s1 = 0.03; p.c = [2.6, 2.2, 1.4, 1]; p.vx = p.vy = p.vz = 0; }
      else { p.life = 0.22; p.s0 = 0.012; p.s1 = 0.006; p.c = [1.6, 1.9, 2.0, 0.9]; }
      puffs.items[slot] = p;
    }
    puffs.mesh.visible = true;
  }
  const crt = V3(), cup = V3();
  function puffsTick(now, dt) {
    if (!puffs.mesh.visible) return;
    const e = camera.matrixWorld.elements; crt.set(e[0], e[1], e[2]); cup.set(e[4], e[5], e[6]);
    const pos = puffs.pos.array, col = puffs.col.array;
    let alive = 0;
    for (let i = 0; i < puffs.n; i++) {
      const p = puffs.items[i], j = i * 4;
      if (!p || !p.alive) { for (let k = 0; k < 4; k++) col[(j + k) * 4 + 3] = 0; continue; }
      const u = (now - p.t0) / 1000 / p.life;
      if (u >= 1) { p.alive = false; for (let k = 0; k < 4; k++) col[(j + k) * 4 + 3] = 0; continue; }
      alive++;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const damp = Math.max(0, 1 - 3 * dt); p.vx *= damp; p.vy *= damp; p.vz *= damp;
      const s = (p.s0 + (p.s1 - p.s0) * u) / 2, a = p.c[3] * (1 - u) * (1 - u * 0.3);
      for (let k = 0; k < 4; k++) {
        const cx = k === 0 || k === 3 ? -1 : 1, cy = k < 2 ? -1 : 1, q = (j + k) * 3;
        pos[q] = p.x + (crt.x * cx + cup.x * cy) * s; pos[q + 1] = p.y + (crt.y * cx + cup.y * cy) * s; pos[q + 2] = p.z + (crt.z * cx + cup.z * cy) * s;
        col[(j + k) * 4] = p.c[0]; col[(j + k) * 4 + 1] = p.c[1]; col[(j + k) * 4 + 2] = p.c[2]; col[(j + k) * 4 + 3] = a;
      }
    }
    puffs.pos.needsUpdate = puffs.col.needsUpdate = true;
    if (!alive) puffs.mesh.visible = false;
  }

  // ---- where it is (its centre, for aiming), and pick up
  const at = V3(), fw = new T.Vector3(), to = new T.Vector3(), cp = new T.Vector3();
  function refreshAt() { holder.updateMatrixWorld(true); at.copy(lieCom).applyMatrix4(holder.matrixWorld); }
  function aimed() {
    if (S.state !== 'ready' || S.held || S.dropping) return false;
    camera.getWorldPosition(cp);
    to.set(at.x - cp.x, at.y - cp.y, at.z - cp.z);
    const d = to.length();
    if (d > REACH) return false;
    camera.getWorldDirection(fw);
    return to.normalize().dot(fw) > Math.cos((touch ? 0.32 : 0.22) + 0.25 / Math.max(d, 0.5));   // a cone that widens when close
  }
  function near() {
    const e = ctx.eye();
    return !S.dropping && Math.hypot(e.x - at.x, e.z - at.z) < REACH + 0.6;
  }
  function pickUp() {
    if (S.state !== 'ready' || S.held || S.dropping || !aimed()) return false;
    S.held = true; S.state = 'held'; S.where = 'hand';
    scene.remove(holder); gunScene.add(holder);
    holder.position.set(0, 0, 0); holder.quaternion.identity(); holder.scale.setScalar(1);
    gun.position.set(0, 0, 0); gun.rotation.set(0, 0, 0);
    glow.visible = false;
    if (kit) kit.setHolstered(false);
    rec.hammer = 1; rec.k = 0; rec.trig = 0;      // hammer cocked in hand
    if (touch) { fit.x = 0.1; fit.y = -0.12; fit.z = -0.45; fit.snap = 10; }
    say(touch ? 'Tap to fire' : (kit ? 'Click to fire. L lights it. U drops it' : 'Click to fire. U drops it'), 3400);
    ensureAudio();
    return true;
  }

  // ---- drop: it leaves the hand, falls in an arc to the floor in front of the visitor, bounces once and stays. Where there is no floor, it goes back to the rock.
  const fall = { on: false };
  function endPose(floorY, barrelYaw) {
    // lying on its side across the view, a little off true; the height puts its lowest point on the floor
    const q = Q().setFromAxisAngle(UP, barrelYaw + (Math.random() - 0.5) * 0.7).multiply(lieQ);
    let mn = 1e9; const v = V3();
    for (let i = 0; i < pts.length; i += 3) { v.set(pts[i], pts[i + 1], pts[i + 2]).applyQuaternion(q); if (v.y < mn) mn = v.y; }
    return { q, y: floorY - mn + 0.001 };
  }
  function drop() {
    if (!S.held || S.dropping) return false;
    camera.getWorldPosition(cp); camera.getWorldDirection(fw);
    let hx = fw.x, hz = fw.z; const hl = Math.hypot(hx, hz);
    if (hl < 0.2) { const e = camera.matrixWorld.elements, l2 = Math.hypot(e[4], e[6]) || 1; hx = e[4] / l2; hz = e[6] / l2; } else { hx /= hl; hz /= hl; }   // looking straight down: use the way the head tips
    // a wall within a metre stops it nearer
    let reach = 0.9;
    const wall = firstSolid(new T.Vector3(cp.x, cp.y - 0.35, cp.z), new T.Vector3(hx, 0, hz), reach + 0.3);
    if (wall) reach = Math.max(0.2, Math.min(reach, wall.hit.distance - 0.3));
    const px = cp.x + hx * reach, pz = cp.z + hz * reach;
    const fl = firstSolid(new T.Vector3(px, cp.y, pz), new T.Vector3(0, -1, 0), 4, true);
    if (!fl || fl.art || fl.hit.distance > 3.2) { toRest(); return true; }
    const floorY = fl.hit.point.y;
    // the gun lies across the view: its barrel points along the visitor's right
    const rx = -hz, rz = hx, barrelYaw = Math.atan2(-rx, -rz);
    const end = endPose(floorY, barrelYaw);
    // leave the hand
    if (kit) { kitLight(false); kit.setHolstered(true); kit.setScene(); }
    gunScene.remove(holder); scene.add(holder); holder.scale.setScalar(1);
    gun.position.set(0, 0, 0); gun.quaternion.identity();
    holder.updateMatrixWorld(true);
    const p0 = holder.position.clone(), q0 = holder.quaternion.clone();
    const vy0 = 1.0, g = 9.8, dy = p0.y - end.y, T1 = Math.max(0.28, (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * dy)) / g);
    Object.assign(fall, { on: true, t0: performance.now(), p0, q0, p1: new T.Vector3(px, end.y, pz), q1: end.q, vy0, g, T1, phase: 0, bounceT: 0 });
    S.held = false; S.dropping = true; S.state = 'ready'; S.where = 'floor';
    rec.hammer = 0; rec.trig = 0; if (hammer) hammer.rotation.x = 0; if (trig) trig.rotation.x = 0; flash.visible = false;
    glow.visible = false;
    say('Dropped');
    return true;
  }
  function toRest() {
    if (kit) { kitLight(false); kit.setHolstered(true); kit.setScene(); }
    S.held = false; S.dropping = false; fall.on = false; S.state = 'ready'; S.where = 'rest';
    if (holder.parent === gunScene) gunScene.remove(holder);
    if (holder.parent !== scene) scene.add(holder);
    gun.position.set(0, 0, 0); gun.quaternion.identity(); holder.scale.setScalar(1);
    holder.position.set(S.rest.x, S.rest.y, S.rest.z); holder.quaternion.copy(S.rest.q);
    rec.hammer = 0; rec.trig = 0; if (hammer) hammer.rotation.x = 0; if (trig) trig.rotation.x = 0; flash.visible = false;
    refreshAt();
    say('Put back on the rock');
  }
  const qq = Q();
  function fallTick(now) {
    const t = (now - fall.t0) / 1000;
    if (fall.phase === 0) {
      const u = Math.min(1, t / fall.T1);
      holder.position.set(fall.p0.x + (fall.p1.x - fall.p0.x) * u, fall.p0.y + fall.vy0 * t - 0.5 * fall.g * t * t, fall.p0.z + (fall.p1.z - fall.p0.z) * u);
      if (holder.position.y < fall.p1.y) holder.position.y = fall.p1.y;
      const s = u * u * (3 - 2 * u); qq.copy(fall.q0).slerp(fall.q1, s); holder.quaternion.copy(qq);
      if (u >= 1) { holder.position.copy(fall.p1); holder.quaternion.copy(fall.q1); fall.phase = 1; fall.t1 = now; thudNow(1); }
    } else if (fall.phase === 1) {                                           // one small hop, then rest
      const u = Math.min(1, (now - fall.t1) / 230);
      holder.position.set(fall.p1.x, fall.p1.y + 0.07 * 4 * u * (1 - u), fall.p1.z);
      holder.quaternion.copy(fall.q1).multiply(qq.setFromAxisAngle(new T.Vector3(1, 0, 0), 0.05 * Math.sin(u * Math.PI)));
      if (u >= 1) { holder.position.copy(fall.p1); holder.quaternion.copy(fall.q1); fall.phase = 2; fall.t2 = now; thudNow(0.4); }
    } else if (now - fall.t2 > 60) {
      fall.on = false; S.dropping = false; S.restFloor = { x: fall.p1.x, y: fall.p1.y, z: fall.p1.z }; refreshAt();
    }
  }
  function thudNow(v) {
    if (!ctx.soundOn()) return;
    const ac = ctx.audio(), bus = ctx.bus(); if (!ac || !bus) return;
    thud(ac, bus, ac.currentTime + 0.005, v);
  }

  // ---- holding it: follows the camera, drawn over the picture
  const hold = design === 'rifle'
    ? { x: 0.2, y: -0.2, z: -0.18, yaw: 0.05, pitch: 0.02, s: 1 }
    : { x: 0.15, y: -0.15, z: -0.45, yaw: 0.10, pitch: 0.05, s: 1, fx: 0.62, fy: 0.60, xmax: 0.26 };   // fx, fy: where it sits as a share of the half picture (right, down), so it is in the lower right corner on any screen shape (Slain, Dec 17: like a first-person game, not floating)
  // Phones: the held gun is fitted to the screen, not to a fixed offset. Its projected rectangle is measured each frame and nudged until its right edge sits 12 px from the screen's
  // right edge, its bottom edge just above the RUN row (the page's #tgls, whatever shape the phone is), and its width is a fixed share of the screen. So on any phone, either way
  // up, it is in the lower right, clear of every button, large enough to read, with the barrel running up toward the crosshair.
  const fit = { x: 0.1, y: -0.12, z: -0.45 }, fitRect = { l: 0, t: 0, r: 0, b: 0, w: 0, h: 0, ok: false };
  const fv = new T.Vector3();
  function measureRect() {
    if (!pts) return false;
    if (!fit.box) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < pts.length; i += 3) for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], pts[i + a]); b[a + 3] = Math.max(b[a + 3], pts[i + a]); } fit.box = b; }
    holder.updateMatrixWorld(true);
    const W = innerWidth, H = innerHeight, b = fit.box; let l = 1e9, t = 1e9, r = -1e9, bt = -1e9;
    for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) {
      fv.set(x, y, z).applyMatrix4(holder.matrixWorld).project(camera);
      const px = (fv.x + 1) / 2 * W, py = (1 - fv.y) / 2 * H; l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); bt = Math.max(bt, py);
    }
    Object.assign(fitRect, { l, t, r, b: bt, w: r - l, h: bt - t, ok: true });
    return true;
  }
  function clearBottom() {                                                  // how many px from the screen's bottom the gun must stay above (the RUN row, or a share of the screen if it is not shown)
    const row = document.getElementById('tgls'), H = innerHeight;
    if (row) { const r = row.getBoundingClientRect(); if (r.height > 0) return H - r.top + 10; }
    return H * 0.16;
  }
  function fitStep(gain) {
    if (!measureRect()) return;
    const W = innerWidth, H = innerHeight, tw = Math.min(0.36 * W, 0.55 * H), d = -fit.z, mpp = 2 * Math.tan((camera.fov || 60) * Math.PI / 360) * d / H;   // metres per pixel at the gun's depth
    fit.x += ((W - 12) - fitRect.r) * mpp * gain;
    fit.y -= ((H - clearBottom()) - fitRect.b) * mpp * gain;
    const nz = Math.max(0.22, Math.min(1.2, d * Math.pow(fitRect.w / tw, gain))); fit.z = -nz;
  }
  const q = new T.Quaternion(), qa = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3();
  function follow(dt) {
    camera.updateMatrixWorld();
    // recoil: the gun kicks back and up, then settles; the hammer and trigger animate; the drum turns a sixth
    rec.k = Math.max(0, rec.k - dt * 4.2);
    if (!S.flashHold) rec.flash = Math.max(0, rec.flash - Math.min(dt, 0.025));   // on for about 40 ms; a slow frame still shows it for two draws (S.flashHold keeps it on, for pictures)
    const k = rec.k * rec.k;
    eu.set(hold.pitch + 0.2 * k, hold.yaw + 0.03 * k, 0.04 * k);
    qa.setFromEuler(eu);
    let hx = hold.x, hy = hold.y, hz = hold.z;
    if (touch) { hx = fit.x; hy = fit.y; hz = fit.z; }
    else if (hold.fx) { const hh = Math.tan((camera.fov || 60) * Math.PI / 360) * -hold.z, hw = hh * (camera.aspect || 1); hx = Math.min(hw * hold.fx, hold.xmax); hy = -hh * hold.fy; }
    v3.set(hx, hy - 0.01 * k, hz + 0.06 * k).applyMatrix4(camera.matrixWorld);
    holder.position.copy(v3);
    camera.getWorldQuaternion(q); holder.quaternion.copy(q).multiply(qa);
    if (touch && k < 0.01) { fitStep(0.4); for (; fit.snap > 0; fit.snap--) { camera.getWorldQuaternion(q); v3.set(fit.x, fit.y, fit.z).applyMatrix4(camera.matrixWorld); holder.position.copy(v3); holder.quaternion.copy(q).multiply(qa); fitStep(0.8); } }
    if (hammer) hammer.rotation.x += ((rec.hammer * 0.65) - hammer.rotation.x) * Math.min(1, dt * 40);
    if (trig) trig.rotation.x += ((-rec.trig * 0.5) - trig.rotation.x) * Math.min(1, dt * 40);
    if (cyl) cyl.rotation.z += (rec.cylTo - cyl.rotation.z) * Math.min(1, dt * 14);
    flash.visible = rec.flash > 0;
    if (flash.visible) { S.flashDraws = (S.flashDraws || 0) + 1; if (!rec.flashRolled) { rec.flashRolled = true; const sc = 0.75 + Math.random() * 0.6; flash.scale.set(sc * (0.85 + Math.random() * 0.3), sc, sc * (0.85 + Math.random() * 0.4)); flash.rotation.z = Math.random() * 6.28; } }
    else rec.flashRolled = false;
    smokeTick(performance.now());
    gunScene.environment = scene.environment;
    gunScene.environmentIntensity = scene.environmentIntensity;
  }

  // ---- firing: a ray from the middle of the screen through the scene; a hole where it lands (not on paintings, films or screens: those stop the shot with no mark)
  const ZERO = new T.Vector2(0, 0);
  function fire() {
    const now = performance.now();
    if (!S.held || now - rec.last < 280 || uiOpen()) return false;
    rec.last = now; S.shots++;
    rec.k = 1; rec.flash = 0.04; rec.flashRolled = false; rec.hammer = 0; rec.trig = 1;
    setTimeout(smokeStart, S.flashHold ? 0 : 40);
    rec.cylTo += Math.PI / 3;
    setTimeout(() => { rec.trig = 0; }, 90);
    setTimeout(() => { if (S.held) rec.hammer = 1; }, 230);     // cocked again for the next one
    shot();
    impact();
    return true;
  }
  function impact() {
    S.lastHit = null;
    if (ctx.inWhite()) { S.lastHit = 'white world: no marks'; return; }       // the white gallery is a separate picture; nothing is marked there
    camera.updateMatrixWorld();
    rc.setFromCamera(ZERO, camera);
    const origin = rc.ray.origin.clone(), dir = rc.ray.direction.clone();
    const r = firstSolid(origin, dir, 90, false, true);
    if (!r) { S.lastHit = 'nothing'; return; }
    const rcd = mark(r.hit, dir, r.glass ? 3 : undefined);                   // Slain, Dec 17: paintings, films and glass take holes too
    if (rcd) { S.lastHit = r.art ? 'hole on art' : 'hole'; burst(rcd, rcd.kind === 0 && r.hit.point.y < 1.2 && Math.abs(rcd.ny) > 0.8); }
  }

  // ---- sound. The recording goes to the speakers by its own gain (past the page's compressor); the synthesised fallback goes through the page's compressor as before.
  let chain = null, chainAc = null, raw = null, bufs = null, outG = null, decoding = false;
  const echoOn = ctx.arg('gunecho') === null ? ECHO : !/^(0|off|false|no)$/i.test(ctx.arg('gunecho'));
  const recent = [], voices = []; S.files = {}; S.sfxFiles = [];
  function fetchFiles() {                                    // only when the gun is built (at the desert), only this design's files, no audio context needed yet
    S.sfxFiles = SHOT_POOL[design].map(p => SFX_DIR + p[0] + '.mp3');
    raw = Promise.all(S.sfxFiles.map(u => fetch(u).then(r => r.ok ? r.arrayBuffer() : Promise.reject(u + ' ' + r.status))));
    raw.catch(e => { S.sfxError = String(e); console.warn('[LAB.1] gun sound files not used, synthesised report instead', e); });
  }
  function ensureAudio() {
    if (!ctx.soundOn()) return null;
    const ac = ctx.audio(); if (!ac) return null;
    if (chainAc !== ac) { chainAc = ac; chain = null; bufs = null; outG = null; decoding = false; }
    if (!outG) { outG = ac.createGain(); outG.gain.value = SHOT_GAIN; outG.connect(ac.destination); }
    if (raw && !bufs && !decoding) {                         // decode once
      decoding = true;
      raw.then(a => Promise.all(a.map(b => new Promise((res, rej) => ac.decodeAudioData(b.slice(0), res, rej))))).then(b => { bufs = {}; SHOT_POOL[design].forEach((p, i) => { bufs[p[0]] = b[i]; }); S.sfxDecoded = b.length; }).catch(e => { S.sfxError = String(e && e.message || e); console.warn('[LAB.1] gun sound decode failed, synthesised report instead', e); });
    }
    return ac;
  }
  function shot() {
    S.lastNodes = 0;
    if (!ctx.soundOn()) return;
    const ac = ensureAudio(); if (!ac) return;
    const n = x => { S.lastNodes++; return x; };
    const t = ac.currentTime + 0.005;
    if (bufs) {
      const name = pickShot(SHOT_POOL[design], recent); recent.push(name); if (recent.length > 4) recent.shift();
      S.lastFile = name; S.files[name] = (S.files[name] || 0) + 1;
      if (!chain) chain = { noise: noiseBuffer(ac) };
      hammerClick(ac, outG, chain.noise, t, n);
      // each shot is its own voice (its own gain), left to ring to its end. Past VOICES overlapping, the oldest is faded over 80 ms, never stopped dead.
      const rate = 1 + (Math.random() * 2 - 1) * RATE_SPREAD, vg = n(ac.createGain()); vg.connect(outG);
      recordedShot(ac, vg, bufs[name], t + 0.035, { rate, echo: echoOn, n });
      for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < ac.currentTime) voices.splice(i, 1);
      voices.push({ g: vg, end: t + 0.035 + bufs[name].duration / rate + (echoOn ? ECHOES[ECHOES.length - 1][0] : 0) });
      while (voices.length > VOICES) { const o = voices.shift(), now = ac.currentTime; o.g.gain.setValueAtTime(1, now); o.g.gain.linearRampToValueAtTime(0, now + FADE_OLD); S.faded = (S.faded || 0) + 1; }
      S.voices = voices.length; S.lastSound = 'recording';
    } else {
      const bus = ctx.bus(); if (!bus) return;
      if (!chain || !chain.out) chain = makeChain(ac, bus);
      synthShot(ac, chain, t, n); S.lastSound = 'synth';
    }
  }

  // ---- input
  on(window, 'mousedown', e => {
    if (e.button !== 0 || uiOpen()) return;
    if (S.state === 'ready' && !S.held && (document.pointerLockElement || lockRefused) && pickUp()) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (S.held && canFire()) { fire(); e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  on(window, 'keydown', e => {                                            // L while the revolver is held is its jade light, not the page's flashlight
    if (!kit || !S.held || e.code !== 'KeyL' || uiOpen() || ctx.inWhite()) return;
    if (kit.handleKey(e)) { e.stopImmediatePropagation(); kitScanT = 0; S.laser = kit.state().on; }
  }, true);
  on(window, 'keydown', e => {
    if (e.code === KEY_DROP && !e.repeat && !uiOpen() && !(e.target && e.target.closest && e.target.closest('input,textarea'))) drop();
  });

  // ---- every frame: wake up at the doorway, show the words, follow the camera, move what is moving. Nothing at all runs when it is idle.
  let hintShown = false;
  ctx.tick(dt => {
    if (S.state === 'idle') { const e = ctx.eye(); if (uiOpen()) { S.t0 = 0; return; } const nw = performance.now(); if (!S.t0) S.t0 = nw; if (nw - S.t0 > GRACE_MS && e.x > NEAR_X && !ctx.inWhite()) build().catch(err => { S.state = 'failed'; S.error = String(err && err.message || err); console.warn('[LAB.1] gun', err); }); return; }
    if (!built) return;
    if (!S.audioTried && ctx.soundOn()) { S.audioTried = true; ensureAudio(); }      // decode the recording before the first shot can be fired
    const now = performance.now();
    if (fall.on) fallTick(now);
    if (holes.fading.length || holes.list.length) holesTick(now);
    if (puffs.mesh.visible) puffsTick(now, dt);
    // the glow follows the gun, faces the visitor, and is there only while the gun lies somewhere
    if (!S.held) {
      if (fall.on) { holder.updateMatrixWorld(true); at.copy(lieCom).applyMatrix4(holder.matrixWorld); }
      camera.getWorldPosition(cp);
      const d = Math.hypot(at.x - cp.x, at.z - cp.z);
      glow.visible = d < 22 && !ctx.inWhite() && !fall.on;
      if (glow.visible) {
        // the halo sits a little behind the gun (seen from the visitor), so the gun is a dark shape against it, never washed out by it; wider and a little brighter the farther away
        const dx = at.x - cp.x, dz = at.z - cp.z, dl = Math.hypot(dx, dz) || 1, dd = Math.hypot(dl, at.y - cp.y);
        glow.position.set(at.x + dx / dl * 0.1, at.y + 0.025, at.z + dz / dl * 0.1); glow.quaternion.copy(camera.quaternion);
        const sc = Math.min(1.5, 0.5 + 0.11 * dd); glow.scale.set(sc, sc, 1); glow.material.opacity = Math.min(0.75, 0.28 + 0.14 * dd);
      }
    }
    if (S.held && kit && ctx.inWhite() && kit.state().on) kitLight(false);
    if (S.held) { if (bBack) bBack.style.display = ctx.inWhite() ? 'none' : ''; if (bLight) bLight.style.display = ctx.inWhite() || !kit ? 'none' : ''; if (bPick) bPick.style.display = 'none'; return; }
    if (bBack) bBack.style.display = 'none'; if (bLight) bLight.style.display = 'none';
    const a = !uiOpen() && aimed();
    if (bPick) bPick.style.display = a ? 'block' : 'none';
    else if (a && !hintShown) { hintShown = true; say('Click to pick up', 1800); }
    else if (!a && hintShown && tipTxt === 'Click to pick up') { hintShown = false; tip.style.opacity = 0; }
    else if (!a) hintShown = false;
  });
  ctx.onRender((camera2, sc, render, when) => {
    if (!S.held || ctx.inWhite()) return;
    if (when === 'before' && kit && kit.state().on) { const nw = performance.now(); if (nw - kitScanT > 400) { kitScanT = nw; kitScan(); } }
    if (when === 'before') { follow(Math.min(0.1, (performance.now() - (S.lastDraw || performance.now())) / 1e3)); S.lastDraw = performance.now(); if (kit) { holder.updateMatrixWorld(true); kit.update(); } return; }
    const ac = rn.autoClear;
    rn.autoClear = false; rn.clearDepth();
    try { render(gunScene, camera2); } finally { rn.autoClear = ac; }
  });

  L.gunDispose = () => {
    for (const f of offs.splice(0)) f();
    for (const o of [holder, glow, fx, kit && kit.marker]) o && o.parent && o.parent.remove(o);
    S.state = 'disposed';
  };
  // for the tests and for looking: where it rests, how well it touches, the holes, and the same actions the keys make
  function contactGap() {                                   // distance from the gun's lowest point to the surface straight under it (metres)
    holder.updateMatrixWorld(true);
    let lo = 1e9; const v = V3(), pv = V3();
    for (let i = 0; i < pts.length; i += 3) { v.set(pts[i], pts[i + 1], pts[i + 2]).applyMatrix4(holder.matrixWorld); if (v.y < lo) { lo = v.y; pv.copy(v); } }
    const r = firstSolid(new T.Vector3(pv.x, pv.y + 0.6, pv.z), new T.Vector3(0, -1, 0), 3, true);
    return r && r.hit ? { gap: pv.y - r.hit.point.y, lowest: { x: pv.x, y: pv.y, z: pv.z }, surface: { x: r.hit.point.x, y: r.hit.point.y, z: r.hit.point.z }, object: r.hit.object.name || (r.hit.object.parent && r.hit.object.parent.name) || '' } : null;
  }
  L.gunApi = {
    pickUp, drop, putBack: drop, fire, light: kitLight, kit: () => kit, heldRect: () => { if (!measureRect()) return null; return { ...fitRect }; }, fit: () => ({ ...fit }), playShot: shot, flashHold: v => { S.flashHold = !!v; if (v) rec.flash = 1; else rec.flash = 0; }, aimed, near, clearHoles, contactGap, toRest,
    parts: () => { const m = new Set(), mat = new Set(); gun && gun.traverse(o => { if (o.isMesh) { m.add(o); mat.add(o.material); } }); return { meshes: m.size, materials: mat.size }; },
    rest: () => S.rest, at: () => at.clone(), gun: () => gun, holder: () => holder, gunScene: () => gunScene,
    holes: () => holes.list.filter(r => !r.fade).map(r => ({ x: r.x, y: r.y, z: r.z, nx: r.nx, ny: r.ny, nz: r.nz, kind: r.kind })),
    allHoles: () => holes.list.length,
    holeQuad: i => { const r = holes.list.filter(x => !x.fade)[i]; if (!r) return null; const p = holes.pos.array, o = []; for (let k = 0; k < 4; k++) o.push([p[(r.slot * 4 + k) * 3], p[(r.slot * 4 + k) * 3 + 1], p[(r.slot * 4 + k) * 3 + 2]]); return o; },
    pick: () => { camera.updateMatrixWorld(); rc.setFromCamera(ZERO, camera); const r = firstSolid(rc.ray.origin.clone(), rc.ray.direction.clone(), 90); return r ? (r.art ? { art: true } : { x: r.hit.point.x, y: r.hit.point.y, z: r.hit.point.z, n: h2n(r.hit) }) : null; },
    meshes: () => ({ holes: holes.mesh, puffs: puffs.mesh, glow }),
    sampleLoaded: () => !!bufs,
  };
  function h2n(h) { const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); return { x: n.x, y: n.y, z: n.z }; }
}
