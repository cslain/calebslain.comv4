// The first beat of the lock pad's solve (the moment ENTER is pressed with the right code): today's, and calmer alternatives A to E.
// Demo only. Nothing in lab/worx or lab/index.html is changed.
//
// THE PAD AND THE FALL ARE THE REAL ONES. loadRealPad() fetches lab/worx/doors.js as text, lifts openLockPad out of it (with the few
// top-level lines it needs) and runs that. A few small text swaps add hooks; each must match exactly once or the page throws, so the
// demo cannot drift from the door without the test saying so:
//   1. the rings can start on the right code (HOOK.preset), so the pad is one tap of ENTER from the solve;
//   2. solvedFx asks padOpening(s, t, K) first (in the door, the opening picked by PAD_OPENING); the demo swaps that call for HOOK.opening(s, t, K).
//      null = the old white flash, untouched. {hold:true} = the opening drew the whole frame. {s} = the opening drew the dial's exit; the real fall then
//      draws on top with its clock set to s. (With an opening in charge the door skips the rushing dial and the zooming lock character.)
//   3. the solve clock can be scrubbed or slowed (HOOK.clock);
//   4. each frame's own time is kept (HOOK.ts), for F's clock and the page's frame readout;
//   5. the card's glowing frame can be left to the opening (HOOK.frame), which F draws from a picture. (The opening is also handed eSoft, the fall's second curve.)
// With an opening in charge, the real code still draws every frame of the fall: the four glyphs, the line of light, the labels, the seal.
//
// DONE (Dec 17): D, D2, E and A to C are now in lab/worx/doors.js (padOpening, chosen by PAD_OPENING at the top of that block, or ?padopen=D2 in the lab).
// The copy there is a hand-kept copy of the drawing code below, with one addition: K.hint, so the exit matches a pad that shows no code hint.
// HOW ONE GOES INTO lab/worx/doors.js LATER (after Slain picks): copy the chosen opening function and the helpers it uses into
// openLockPad next to solvedFx, call it at the top of solvedFx as swap 2 does, and apply swaps 3 and 4. No new canvas, nothing kept
// between frames (D, D2 and E keep one small picture, the button's halo; E also keeps a picture of the dial).
//
// PORT NOTES FOR E, "GLOWING RIPPLE" (to go on the real door behind a PAD_OPENING constant, with E the default).
// What it is. ENTER blooms over 0.18 s and stays lit. A band of light in the button's colours leaves ENTER at 750 pad units a second
//   (half of B) and lets the dial go behind it over 0.56 s. The four code glyphs turn white just ahead of the band. The fall starts at
//   PRE = 0.56 s. ENTER then goes down as a fifth glyph of the fall: same start (T0 .06), same stagger (.035 a glyph, so .14 after the
//   first), same length (D .72) and the fall's own eMove, 190 units, clipped by the card's inner frame. It is gone 0.6 s into the fall.
// What to copy into openLockPad: ripple() with its soft branches (or a copy with soft fixed true), glowBand, bandGradient, bandAt, BAND_*,
//   glowButton, HALO and prewarm, heldDial and HELD, dial(), slot, kanji, rule, pill, pillPath, code, and cl, ss, EY, PALE, MINT.
//   Inside openLockPad every name in K is already in scope (x, cv, Wc, Hc, rings, CXd, CYd, CG, CY0, cglyph, glowText, hk, eMove), and
//   drawGlyph, CODE, TAU, G are the file's own, so K and R can go.
// Where it hooks in: exactly as swaps 2, 3 and 4 in loadRealPad below. At the top of solvedFx:
//     const __v = PAD_OPENING === 'E' ? glowRipple(s, t) : null; if (__v) { if (__v.hold) return; s = __v.s }
//   and with __v set: hit = 0, no fRule / fPill / fSlot, fa = 0 (no rushing dial), no zooming lock character. Nothing else in the fall changes.
//   Reduced motion: use reducedOpening in place of E.
// Two pictures are kept. prewarm() makes the halo once (600 x 348 px): call it when the pad opens. heldDial makes the dial's picture on
//   the first frame after ENTER (about 900 x 900 px on a phone, 3.3 MB; it costs the same as one frame of the pad at rest, so it adds
//   no hitch). Set HELD = null in the pad's close() so it is not held after the pad has gone.
// Leave out: HOOK and the HOOK.probe line (the demo's measuring), HOOK.clock, HOOK.preset.
// WHY E IS BUILT THIS WAY (do not undo these when porting): D2 looked low in frame rate because its frames were slow, not because the ring
//   or the button moved in steps. Their positions come straight from the solve clock, in fractions of a pixel, on every animation frame.
//   The slow part was the dial: eight ring lines, each stroked with a blurred shadow and a radial gradient, on every frame until 1.39 s,
//   long after they had faded from view and right through the start of the fall. Measured in headless Chrome with software drawing on a
//   phone-sized page, on a busy machine (so read the ratios, not the figures). One frame of the pad, fastest of about 50 at each of four
//   moments in the first second: D2 29 to 66 ms, E 9 to 13 ms (26 once), the pad at rest 24 ms. Different ring positions drawn in the
//   first 1.5 s, real time: D2 14 to 37, E 16 to 54 (the quietest run: D2 37, E 54; 90 would be every frame of a 60 a second screen).
//   So in E:
//   1. the dial is drawn once into a picture (heldDial) and copied each frame; one gradient fill in the card's colour lets it go
//      behind the ring, and it stops being drawn once it has gone;
//   2. the band is one gradient fill with soft edges, wider than the distance it moves in a frame, so frames overlap (D2's ring was a
//      1 px line that jumped 12 units a frame);
//   3. the only blur left on each frame is what the pad at rest already has, less the ring lines: the four code glyphs until they
//      turn white, the slot, the lock character and ENTER.
//   The veil paints the card's colour, rgb(1,4,2) (the fill at the top of draw()). If the card's colour changes, change veil() too.
// Not checked: Safari, an iPhone, or any real graphics card.
//
// PORT NOTES FOR F, "SMOOTH" (Slain, Dec 17, on E on his iPhone 17 Pro: band a little thick, glow nice, still plays like a low frame rate).
// What was found. E copied the dial but still drew, on every frame from ENTER to the end of the fall, what Safari draws slowly: blurred
//   shadows (about 900 blurred draws and 60 gradients in one play, counted in headless Chrome). They were: the card's frame (a blurred
//   stroke round the whole card, every frame, in every option, because draw() calls frame() first); the slot; the lock character;
//   ENTER's outline and its text twice; for the first 0.4 s each of the four code glyphs three times at a blur of up to 34 px plus its
//   dashed ring and brackets at up to 40 px; then through the fall the four glyphs at 16 to 26 px, the line of light, the four letters,
//   the seal and its character, and they go on being drawn blurred while the finished title stands. Also three gradients a frame.
//   Nothing was stepped: positions already came from the clock on every frame. E read that clock when its script ran, not at the frame's time.
// What F does. Every glowing thing is drawn once, when the pad opens, into small pictures (bakeF: about 65 canvases, about 22 MB at pad
//   scale 2, most of it the card's frame, the dial and the band's ladder), and a frame only copies them: drawImage with a transform and globalAlpha, a few plain 1 px strokes (no shadow), two
//   rectangle clips. No shadowBlur, no filter, no gradient, no text, no pixel read-back from ENTER on, the fall and the held title
//   included (tests/cipher-demo.test.mjs counts them). Breathing and flaring glows are two pictures mixed. The band is half E's width
//   (lead 26, trail 60 pad units; core 3 and 6). The clock is the frame's own time (swap 4). The pad canvas was already capped at
//   devicePixelRatio 2 by openLockPad; F does not change that.
//   Two things differ a little from E by construction: the dial goes out under one veil picture that is scaled, so glyphs near ENTER
//   go quicker and far ones slower than E's even 0.56 s; and the seal's glow comes up as a whole while its line draws on.
// How it goes on the real door. The lock pad there is this same 2D canvas laid over the page (openLockPad appends it to the body); it
//   is not a three.js texture, so nothing is uploaded per frame and F ports as it is:
//   1. copy sprite, put, mix, bandAtF, BAND_DF, F_*, VEIL_*, bakeF and smooth into openLockPad (K and R go, as for E);
//   2. call bakeF when the pad opens (first frame of draw(), or in an idle callback: it is about three frames' work once). It bakes the
//      rings at the right code's angles, which is the only way the solve can start, so it does not wait for the player;
//   3. in draw(): when result===true, skip frame() and solvedFx and call smooth(since, t) instead (swaps 2 and 5); take `since` from the
//      frame time requestAnimationFrame passes in (swap 4). The door's own padOpening has K.hint for a pad that shows no code hint:
//      smooth() draws the four code glyphs breathing with their dashed rings, so give it the same branch (plain glyphs when hint is off);
//   4. drop SM (and HALO, HELD) in close().
//   If the pad is ever moved onto a surface in the 3D scene, do not re-upload the pad canvas every frame (920 x 1280 is 4.7 MB a frame).
//   Upload the pictures once as textures and move them as separate small quads (ENTER, each glyph), and draw the band in a shader on one
//   quad over the card: a ring at radius u_time * 750 with the profile in bandAtF, added to what is under it. The veil is the same shader
//   idea (card colour, alpha by distance over radius).
//   One more suspect on the real door that this page cannot show: the overlay's backdrop-filter blur(7px) sits over the moving gallery,
//   so the browser re-blurs the whole screen every frame the gallery draws while the pad is up. If the pad stutters there and not here,
//   try freezing the gallery's picture while the pad is open, or dropping the blur.
// Not checked: Safari, an iPhone, or any real graphics card. The page's fps switch reports frames, average and worst gap for each play.
import GMETA from '../../worx/glyphs/glyphs.js';

export const HOOK = {preset: true, opening: () => null, clock: null, frame: null, ts: 0};

export async function loadRealPad() {
  const src = await (await fetch(new URL('../../worx/doors.js', import.meta.url))).text(), lines = src.split('\n');
  const one = (re, what) => { const m = lines.filter(l => re.test(l)); if (m.length !== 1) throw new Error(`opening demo: expected one line of doors.js for ${what}, found ${m.length}`); return m[0]; };
  const a = lines.findIndex(l => l.startsWith('export function openLockPad(')), b = lines.indexOf('}', a);
  if (a < 0 || b < 0) throw new Error('opening demo: openLockPad not found in doors.js');
  let fn = lines.slice(a, b + 1).join('\n').replace(/^export /, '');
  const swap = (from, to, what) => { if (fn.split(from).length !== 2) throw new Error('opening demo: doors.js changed, hook not placed: ' + what); fn = fn.replace(from, () => to); };
  swap(`for(const g of rings)g.a=-Math.floor(Math.random()*g.n)*TAU/g.n;`,
       `for(const g of rings)g.a=-Math.floor(Math.random()*g.n)*TAU/g.n;if(HOOK.preset)rings.forEach((g,i)=>{g.a=-CODE[i]*TAU/g.n});`, 'preset');
  swap(`padOpening(s,t,{`, `HOOK.opening(s,t,{eSoft,`, 'opening');   // the door asks its own padOpening (PAD_OPENING); here the page's HOOK answers instead
  swap(`padOpening.warm();`, ``, 'warm');
  swap(`padOpening.release();`, ``, 'release');   // the demo keeps its own kept dial picture   // the demo builds its own halo (prewarm)
  if (!document.getElementById('codeis')) { const e = document.createElement('span'); e.id = 'codeis'; e.hidden = false; e.style.display = 'none'; document.body.append(e); }   // the pad shows its code hint only when the page says every piece is found; the demo says so
  swap(`since=(performance.now()-resT)/1000;`, `since=HOOK.clock?HOOK.clock((performance.now()-resT)/1000):(performance.now()-resT)/1000;`, 'clock');
  swap(`(function draw(){if(!open)return;`, `(function draw(__ts){HOOK.ts=__ts;if(!open)return;`, 'frame time');
  swap(`x.translate(Math.sin(t*70)*shake*9,0);frame();`, `x.translate(Math.sin(t*70)*shake*9,0);if(!(HOOK.frame&&HOOK.frame(result===true,{x,cv,Wc,Hc,rings,CXd,CYd,CG,CY0})))frame();`, 'card frame');
  const head = [one(/^const GCELL=\{\};function glyphCell\(/, 'glyphCell'), one(/^function drawGlyph\(/, 'drawGlyph'), one(/^const TAU=Math\.PI\*2,G=/, 'TAU and G'),
    one(/^const sm=\(/, 'sm'), one(/^const wrap=/, 'wrap'), one(/^const BR_LINES=.*JFONT=/, 'JFONT'), one(/^const KPW=.*CODE=\[/, 'CODE'), one(/^const PAD_CODE=/, 'PAD_CODE')];
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('opening demo: glyph atlas failed to load')); i.src = new URL('../../worx/glyphs/atlas.webp', import.meta.url).href; });
  const real = new Function('GLY', 'HOOK', head.join('\n') + '\n' + fn + '\nreturn {openLockPad,drawGlyph,CODE,TAU,G,JFONT};')({img, meta: GMETA, tints: {}}, HOOK);
  Object.assign(R, real); prewarm();
  return real;
}
const R = {};   // the real drawGlyph, CODE, TAU, G and JFONT, filled in by loadRealPad

// ---------------------------------------------------------------------------------------------------------------------------------
// Drawing the pad as it stands before the solve, piece by piece, each with its own strength, so an opening can let go of it gently.
// Copied look, line for line, from the dial branch of openLockPad's draw(). No canvas is made and nothing is kept between frames.
const PALE = '#c8ffe4', MINT = '#8dffc6', EY = 545;   // EY: the height of the ENTER pill's centre
const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ss = (a, b, v) => { const k = cl((v - a) / (b - a)); return k * k * (3 - 2 * k); };   // smoothstep
const out3 = v => 1 - Math.pow(1 - cl(v), 3);

// the ring lines and the 36 glyphs that are not the code. o.ringA(ri), o.glyphA(ri, q, px, py) and o.lift(...) (a pale pass over a glyph) give strengths
function dial(K, o) {
  const {x, rings, CXd, CYd} = K, {drawGlyph, CODE, TAU, G} = R, sc = o.scale ?? 1;
  x.save(); x.translate(CXd, CYd); if (sc !== 1) x.scale(sc, sc);
  rings.forEach((g, ri) => {
    const ra = o.ringA(ri);
    if (ra > 0) { x.save(); x.globalAlpha = ra; x.strokeStyle = o.ringStyle || G; x.lineWidth = 1.4; x.shadowColor = G; x.shadowBlur = 10; x.beginPath(); x.arc(0, 0, g.r, 0, TAU); x.stroke(); x.beginPath(); x.arc(0, 0, g.r + g.w, 0, TAU); x.stroke(); x.restore(); }
    for (let q = 0; q < g.n; q++) {
      if (q === CODE[ri]) continue;
      const th = g.a + q / g.n * TAU, rr = g.r + g.w / 2, px = CXd + Math.sin(th) * rr, py = CYd - Math.cos(th) * rr, a = o.glyphA(ri, q, px, py);
      const l = o.lift ? o.lift(ri, q, px, py) : 0; if (a <= 0 && l <= 0) continue;
      x.save(); x.rotate(th); if (a > 0) { x.globalAlpha = a; drawGlyph(x, g.set, g.base + q, 0, -rr, g.w * .66, G); }
      if (l > 0) { x.globalAlpha = l; drawGlyph(x, g.set, g.base + q, 0, -rr, g.w * .66, PALE); }
      x.restore();
    }
  });
  x.restore();
}
// E only. The dial as it stands (ring lines with their glow, and the 36 glyphs that are not the code), drawn once with the same calls as
// above into a picture of its own at the pad's pixel size, then copied to the pad each frame with one drawImage. `veil` is a gradient in
// the card's own colour, laid over the copy and kept to what is already painted (source-atop), which lets the dial go behind the ring.
// This is what makes E's frames cheap: the ring lines' eight large blurred strokes are paid for once instead of on every frame.
let HELD = null;
function heldDial(K, veil) {
  const {x, cv, Wc, Hc, rings, CXd, CYd} = K, {TAU} = R, k = cv.width / Wc, RO = Math.ceil(rings[3].r + rings[3].w) + 16, px = Math.round((CXd - RO) * k), py = Math.round((CYd - RO) * k), n = Math.ceil(2 * RO * k);
  const key = [k, n, ...rings.map(g => g.a.toFixed(4))].join();
  if (!HELD || HELD.key !== key) { const c = document.createElement('canvas'); c.width = c.height = n; const y = c.getContext('2d'); y.setTransform(k, 0, 0, k, -px, -py);
    dial({...K, x: y}, {ringA: () => 1, glyphA: () => .42}); HELD = {key, c}; }
  x.save(); x.beginPath(); x.rect(21, 21, Wc - 42, Hc - 42); x.clip();   // inside the card's inner frame, so the veil cannot dim the frame
  x.drawImage(HELD.c, px / k, py / k, n / k, n / k);
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = veil; x.beginPath(); x.arc(CXd, CYd, RO, 0, TAU); x.fill(); x.restore();
}
// the four code glyphs in the slot. k(i) 0 = as before the solve (green, breathing, dashed ring and brackets), 1 = exactly as the fall's first frame draws them (white, at rest)
function code(K, t, k) {
  const {x, CXd, CG, CY0, cglyph} = K, {drawGlyph, CODE, TAU, G} = R;
  for (let i = 0; i < 4; i++) {
    const g = CG(i), ri = 3 - i, py = CY0(i), kk = cl(k(i)), br = .5 + .5 * Math.sin(t * 4.2 + ri * 1.3), size = g.w * (.72 * (1.12 + .3 * br) * (1 - kk) + .74 * kk);
    if (kk < 1) {
      const a = 1 - kk;
      x.save(); x.globalAlpha = a * a; x.translate(CXd, py); x.shadowColor = G; x.shadowBlur = 18 + 22 * br; x.strokeStyle = G; x.lineWidth = 1.6;
      x.setLineDash([4, 3]); x.lineDashOffset = -t * 18; x.beginPath(); x.arc(0, 0, g.w * .62, 0, TAU); x.stroke(); x.setLineDash([]);
      x.lineWidth = 2; x.rotate(t * .9 * (ri % 2 ? 1 : -1)); for (let q = 0; q < 4; q++) { x.rotate(TAU / 4); x.beginPath(); x.arc(0, 0, g.w * .8, -.28, .28); x.stroke(); } x.restore();
      x.save(); x.globalAlpha = a; x.shadowColor = G; for (let n = 0; n < 3; n++) { x.shadowBlur = (14 + 20 * br) * (1 - n * .25); drawGlyph(x, g.set, g.base + CODE[ri], CXd, py, size, G); } x.restore();
    }
    cglyph(i, CXd, py, size, kk, '#ffffff', 16);
  }
}
function slot(K, a, style) {
  if (a <= 0) return; const {x, rings, CXd, CYd} = K, {TAU, G} = R, sw = TAU / 10, ro = rings[3].r + rings[3].w + 5, rin = rings[0].r - 3, a0 = -Math.PI / 2 - sw / 2, a1 = -Math.PI / 2 + sw / 2;
  x.save(); x.translate(CXd, CYd); x.beginPath(); x.arc(0, 0, ro, a0, a1); x.arc(0, 0, rin, a1, a0, true); x.closePath(); x.globalAlpha = .08 * a; x.fillStyle = G; x.fill(); x.globalAlpha = a;
  x.strokeStyle = style || PALE; x.lineWidth = 1.2; x.shadowColor = G; x.shadowBlur = 10; x.lineJoin = 'round'; x.stroke(); x.shadowBlur = 0;
  x.fillStyle = style || PALE; x.beginPath(); x.moveTo(0, -ro - 5); x.lineTo(-6, -ro - 15); x.lineTo(6, -ro - 15); x.closePath(); x.fill(); x.restore();
}
function kanji(K, a) { if (a <= 0) return; const {x, CXd, CYd, glowText} = K; x.save(); x.globalAlpha = a; glowText('錠', CXd, CYd + 1, 30, MINT, 14); x.restore(); }
function rule(K, a, style) { if (a <= 0) return; const {x, Wc} = K; x.save(); x.strokeStyle = style || R.G; x.globalAlpha = a; x.lineWidth = 1; x.beginPath(); x.moveTo(44, 496); x.lineTo(Wc - 44, 496); x.stroke(); x.restore(); }
const pillPath = (x, Wc, grow = 0) => { const bx0 = Wc / 2 - 86 - grow, by0 = 522 - grow, bw = 172 + 2 * grow, bh = 46 + 2 * grow, rr = 23 + grow; x.beginPath(); x.moveTo(bx0 + rr, by0); x.arcTo(bx0 + bw, by0, bx0 + bw, by0 + bh, rr); x.arcTo(bx0 + bw, by0 + bh, bx0, by0 + bh, rr); x.arcTo(bx0, by0 + bh, bx0, by0, rr); x.arcTo(bx0, by0, bx0 + bw, by0, rr); x.closePath(); };
// the ENTER pill. lit 0..1 is the look it has under the pointer; press 0..1 sinks it a little toward its own centre
function pill(K, a, lit = 0, press = 0) {
  if (a <= 0) return; const {x, Wc, glowText} = K, {G} = R, k = 1 - .035 * press;
  x.save(); x.translate(Wc / 2, EY); x.scale(k, k); x.translate(-Wc / 2, -EY);
  x.save(); pillPath(x, Wc); x.globalAlpha = (.08 + .16 * lit) * a; x.fillStyle = G; x.fill(); x.globalAlpha = a; x.strokeStyle = G; x.lineWidth = 1.4 + .6 * lit; x.shadowColor = G; x.shadowBlur = 10 + 12 * lit; x.stroke();
  if (lit > .01) { x.globalAlpha = lit * a; x.strokeStyle = PALE; x.stroke(); } x.restore();
  x.save(); x.globalAlpha = a; glowText('ENTER   入', Wc / 2, 546, 17, MINT, 14 + 6 * lit); if (lit > .01) { x.globalAlpha = lit * a; glowText('ENTER   入', Wc / 2, 546, 17, '#ffffff', 20); } x.restore();
  x.restore();
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The openings. Each is opening(s0, t, K): s0 = seconds since ENTER, t = the pad's own clock (drives the breathing).
// It draws the pad's exit and returns {hold:true} until the letters let go, then {s: s0 - pre} for the real fall.

// A. HELD BREATH. Everything answers together and quietly: the pad dims a little and draws in about two pixels, the dashed rings and
//    brackets round the four code glyphs fade as the glyphs settle from green to white, ENTER sinks and goes. Then it breathes out:
//    the letters start down, and the dial drifts open by a hair and fades in place.
function heldBreath(s0, t, K) {
  const PRE = .3, u = s0 - PRE, k = ss(0, PRE, s0), gone = ss(0, .55, u);
  dial(K, {scale: 1 - .012 * k + .03 * out3(u / 1.1), ringA: () => (1 - .25 * k) * (1 - gone), glyphA: () => (.42 - .14 * k) * (1 - ss(0, .5, u))});
  slot(K, (1 - .2 * k) * (1 - ss(0, .32, u))); kanji(K, (1 - .25 * k) * (1 - ss(0, .36, u))); rule(K, .35 * (1 - ss(.05, .45, u)));
  pill(K, 1 - ss(.1, .4, s0), Math.max(K.hk * (1 - ss(.05, .3, s0)), .8 * Math.sin(Math.PI * cl(s0 / .24))), Math.sin(Math.PI * cl(s0 / .3)));
  if (u < 0) { code(K, t, () => ss(0, PRE - .03, s0)); return {hold: true}; }
  return {s: u};
}
heldBreath.pre = .3;

// B. SOFT RIPPLE. One thin ring of light leaves the ENTER pill and crosses the pad in about a third of a second. Each glyph lifts a
//    little as the ring passes through it and lets go behind it, so the dial clears from the bottom up. When the ring reaches the slot
//    the four code glyphs turn white, and the fall starts as it leaves the top.
const ripple = ({PRE, V, FADE, white, button, soft = false}) => function (s0, t, K) {
  const {x, Wc, Hc, rings, CXd, CYd, CG, CY0} = K, {G, TAU} = R, u = s0 - PRE, rad = s0 * V;
  const tau = (px, py) => s0 - Math.hypot(px - CXd, py - EY) / V;                       // time since the ring passed this point
  const left = (px, py) => 1 - ss(0, FADE, tau(px, py));
  // a stroke style that is untouched ahead of the ring, pale on it, and fades out behind it; (ox, oy) = the pill's centre in the current drawing space
  const wash = (col, ox, oy) => { const r1 = rad + 1, r0 = Math.max(0, rad - FADE * V), g = x.createRadialGradient(ox, oy, r0, ox, oy, r1), span = r1 - r0, at = d => cl(1 - d / span);
    const rgb = col === PALE ? '200,255,228' : '30,234,140'; g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(at(120), `rgba(${rgb},.72)`); g.addColorStop(at(soft ? 70 : 14) , soft ? `rgba(${rgb},.9)` : 'rgba(200,255,228,1)'); if (soft) g.addColorStop(at(16), 'rgba(200,255,228,1)'); g.addColorStop(1, `rgba(${rgb},1)`); return g; };
  // E: the card's own colour, clear ahead of the ring and solid FADE behind it (the same curve as `left`), for heldDial to lay over the dial
  const veil = () => { const r0 = Math.max(0, rad - FADE * V), g = x.createRadialGradient(CXd, EY, r0, CXd, EY, rad + 1); for (const q of [0, .2, .4, .6, .8, 1]) g.addColorStop(cl((r0 ? q : 1 - (1 - q) * FADE * V / (rad + 1))), `rgba(1,4,2,${(1 - q * q * (3 - 2 * q)).toFixed(3)})`); return g; };
  // E stops drawing the dial as soon as the fade behind the ring has cleared its far edge (D and D2 kept drawing it, unseen, until 1.39 s)
  if (rad - FADE * V < (soft ? EY - CYd + rings[3].r + rings[3].w + 16 : 620)) {
    // E: the dial is one kept picture under a veil (heldDial); only the few glyphs the ring is passing are drawn live, pale, as their lift
    if (soft) { heldDial(K, veil()); dial(K, {ringA: () => 0, glyphA: () => 0, lift: (ri, q, px, py) => { const w = tau(px, py); return w > -.2 && w < .4 ? .55 * Math.exp(-((w * V / (w < 0 ? 34 : 80)) ** 2)) * left(px, py) : 0; }}); }
    else dial(K, {ringA: () => 1, ringStyle: wash(G, 0, EY - CYd), glyphA: (ri, q, px, py) => .42 * left(px, py), lift: (ri, q, px, py) => { const w = tau(px, py); return w > -.12 && w < .2 ? .5 * Math.exp(-((w / .055) ** 2)) * left(px, py) : 0; }});
    slot(K, left(CXd, 78), wash(PALE, 0, EY - CYd)); kanji(K, left(CXd, CYd)); rule(K, .35, wash(G, CXd, EY));
  }
  const dy = button(s0, K, u) || 0; if (HOOK.probe) HOOK.probe.push({s0, rad, dy});
  // the ring itself: one fine line and a faint wide band, kept inside the card's inner frame, thinning out as it travels
  if (soft) glowBand(K, rad);
  const ra = soft ? 0 : .5 * (1 - ss(120, 600, rad));
  if (ra > 0 && rad > 22) { x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.strokeStyle = PALE; x.beginPath(); x.arc(CXd, EY, rad, 0, TAU);
    x.globalAlpha = ra; x.lineWidth = 1; x.stroke(); x.globalAlpha = ra * .14; x.lineWidth = 12; x.stroke(); x.restore(); }
  if (u < 0) { code(K, t, i => ss(white[0], white[1], tau(CXd, CY0(i)))); return {hold: true}; }
  return {s: u};
};

// E's ring: a band of light in the button's own colours, a pale core inside a green glow, with a short lead and a longer trail.
// It is one radial gradient filled once a frame with 'lighter' (no blur). The core is about as wide as the distance the ring travels in
// one frame at 60 a second (12.5 units) and both its edges are soft, so one frame's ring overlaps the next and the eye reads one motion.
const BAND_LEAD = 52, BAND_TRAIL = 120;
const bandAt = d => { const core = .95 * Math.exp(-((d / (d < 0 ? 4 : 10)) ** 2)), e = d < 0 ? -d / BAND_LEAD : d / BAND_TRAIL, halo = .4 * Math.exp(-((e * 2.3) ** 2)) * (1 - e * e), a = core + halo * (1 - core), w = a > 0 ? core / (core + halo) : 0;
  return `rgba(${Math.round(30 + 170 * w)},${Math.round(234 + 21 * w)},${Math.round(140 + 88 * w)},${a.toFixed(3)})`; };
const BAND_D = [BAND_TRAIL, 84, 58, 38, 24, 15, 9, 4, 0, -3, -7, -13, -24, -38, -BAND_LEAD];
function bandGradient(y, cx, cy, rad, colour) {   // colour(d): d = how far behind the ring's front, in pad units (negative = ahead of it)
  const r0 = Math.max(0, rad - BAND_TRAIL), r1 = rad + BAND_LEAD, g = y.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const d of BAND_D) g.addColorStop(cl((rad - d - r0) / (r1 - r0)), colour(d));
  return g;
}
function glowBand(K, rad) {
  const {x, Wc, Hc, CXd} = K, a = 1 - ss(400, 640, rad); if (a <= 0 || rad < 2) return;
  const r0 = Math.max(0, rad - BAND_TRAIL), r1 = rad + BAND_LEAD;   // only the band itself is filled (the circle of r1 less the circle of r0), inside the card's inner frame
  x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = a; x.fillStyle = bandGradient(x, CXd, EY, rad, bandAt);
  x.beginPath(); x.arc(CXd, EY, r1, 0, R.TAU); if (r0 > 0) { x.moveTo(CXd + r0, EY); x.arc(CXd, EY, r0, 0, R.TAU, true); } x.fill(); x.restore();
}
const softRipple = ripple({PRE: .36, V: 1500, FADE: .28, white: [-.08, .05],
  button: (s0, K) => pill(K, 1 - ss(.06, .34, s0), Math.max(K.hk * (1 - ss(.05, .3, s0)), Math.exp(-(((s0 - .05) / .07) ** 2))), Math.sin(Math.PI * cl(s0 / .26)))});
softRipple.pre = .36;

// D and D2. SLOW RIPPLE (Slain, Dec 17: "soft ripple at half speed but make the enter button glow even more after correct press not cut
//    out, but it moves off"). The same ring at half the speed: it takes about 0.63 s to cross the pad and reaches the slot's four glyphs
//    between 0.45 and 0.61 s. Each code glyph turns white just ahead of the ring, and the fall starts at 0.56 s, as the ring arrives at
//    the top of the column (the fall releases all four on one clock, top first, so it cannot be timed glyph by glyph without changing it).
//    ENTER blooms: over the first 0.18 s it lights fully and a wide soft halo comes up round it, it holds that while the ring crosses,
//    and from 0.6 s it leaves over 0.85 s. D: it slides down and out as it fades. D2: it fades where it sits.
//    The halo is one picture made when the pad loads (prewarm) and drawn with one drawImage a frame: no extra blur per frame.
let HALO = null;
const HP = 64;
function prewarm() {
  if (HALO) return; const c = document.createElement('canvas'), w = 172 + 2 * HP, h = 46 + 2 * HP; c.width = w * 2; c.height = h * 2;
  const y = c.getContext('2d'); y.scale(2, 2); y.translate(HP - (230 - 86), HP - 522); pillPath(y, 460);
  y.shadowColor = '#1eea8c'; y.shadowBlur = 64; y.fillStyle = 'rgba(30,234,140,.5)'; y.fill(); y.shadowBlur = 26; y.shadowColor = PALE; y.fillStyle = 'rgba(200,255,228,.3)'; y.fill();
  HALO = {c, w, h};
}
const bloomButton = slide => (s0, K) => {
  const {x, Wc, Hc} = K, T1 = .6, g = ss(0, .18, s0), k = ss(T1, T1 + .85, s0), a = 1 - k; if (a <= 0) return;
  const dy = slide ? 46 * k * k : 0;
  x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.translate(0, dy);
  if (HALO) { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = g * a; x.drawImage(HALO.c, Wc / 2 - 86 - HP, 522 - HP, HALO.w, HALO.h); x.restore(); }
  pill(K, a, Math.max(K.hk, g), Math.sin(Math.PI * cl(s0 / .32)));
  x.restore(); return dy;
};
const slowRipple = ripple({PRE: .56, V: 750, FADE: .56, white: [-.2, -.05], button: bloomButton(true)}); slowRipple.pre = .56;
// E. GLOWING RIPPLE (Slain, Dec 17, on D2: "make the ripple that goes out also glowing like it matches the glowing button, and then make
//    the glowing button move down out of frame as the letter slide down. Also, it looks a little bit low frame"). See the port notes at the top.
const glowButton = (s0, K, u) => {
  const {x, Wc, Hc} = K, g = ss(0, .18, s0), m = K.eMove((u - .06 - .035 * 4) / .72); if (m >= 1) return 190;   // the fall's own start (T0 = .06), stagger (.035 a glyph: ENTER goes as a fifth, after N), length (D = .72) and easing
  const dy = 190 * m;
  x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.translate(0, dy);
  if (HALO) { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = g; x.drawImage(HALO.c, Wc / 2 - 86 - HP, 522 - HP, HALO.w, HALO.h); x.restore(); }
  pill(K, 1, Math.max(K.hk, g), Math.sin(Math.PI * cl(s0 / .32)));
  x.restore(); return dy;
};
const glowRipple = ripple({PRE: .56, V: 750, FADE: .56, white: [-.2, -.05], button: glowButton, soft: true}); glowRipple.pre = .56;
const slowRippleStay = ripple({PRE: .56, V: 750, FADE: .56, white: [-.2, -.05], button: bloomButton(false)}); slowRippleStay.pre = .56;

// ---------------------------------------------------------------------------------------------------------------------------------
// F. SMOOTH (Slain, Dec 17, on E on his iPhone: "the ripple band is a little thick, but the glow is nice ... the frame rate still plays
//    like a low stuttering frame rate. It should be able to play smoother or bake in the glow / animation somehow").
//    E's design with the band half as thick, and nothing on any frame from the ENTER press on but copies of pictures made beforehand.
//    See the port notes at the top. bakeF makes every picture once, when the pad opens; smooth() only places them.
const F_PRE = .56, F_V = 750, F_LEAD = 26, F_TRAIL = 60, F_Q = 1.35, F_R0 = 20, VEIL_R = 512, VEIL_W = .6, REST_END = 1.3, LINE_L = 48;
// a picture of one box of the pad (x0, y0, w, h in pad units) at `res` pixels a unit
function sprite(res, x0, y0, w, h, draw) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * res)); c.height = Math.max(1, Math.ceil(h * res));
  const y = c.getContext('2d'); y.setTransform(res, 0, 0, res, -x0 * res, -y0 * res); draw(y); return {c, x0, y0, w: c.width / res, h: c.height / res, res};
}
const put = (x, s, a = 1) => { if (a <= .002) return; x.globalAlpha = a > 1 ? 1 : a; x.drawImage(s.c, s.x0, s.y0, s.w, s.h); };
// the band's colour d pad units behind its front (negative = ahead): E's bandAt at half the width
const bandAtF = d => { const core = .95 * Math.exp(-((d / (d < 0 ? 3 : 6)) ** 2)), e = d < 0 ? -d / F_LEAD : d / F_TRAIL, halo = .4 * Math.exp(-((e * 2.3) ** 2)) * (1 - e * e), a = core + halo * (1 - core), w = a > 0 ? core / (core + halo) : 0;
  return `rgba(${Math.round(30 + 170 * w)},${Math.round(234 + 21 * w)},${Math.round(140 + 88 * w)},${a.toFixed(3)})`; };
const BAND_DF = [F_TRAIL, 42, 29, 19, 12, 7.5, 4.5, 2, 0, -1.5, -3.5, -6.5, -12, -19, -F_LEAD];
let SM = null;
function bakeF(K) {
  const {cv, Wc, Hc, rings, CXd, CG} = K, k = cv.width / Wc; if (SM && SM.k === k) return SM;
  const {drawGlyph, CODE, TAU, G, JFONT} = R, m = b => Math.ceil(1.6 * b / k) + 3;   // room for a blur of b pixels, in pad units
  const gt = y => (s, px, py, size, col = MINT, blur = 14) => { y.save(); y.font = `600 ${size}px ${JFONT}`; y.textAlign = 'center'; y.textBaseline = 'middle'; y.shadowColor = '#1eea8c'; y.shadowBlur = blur; y.fillStyle = col; y.fillText(s, px, py); y.restore(); };   // openLockPad's glowText
  const mono = (y, str, px, py, a, track, wt) => { y.save(); y.font = `${wt} 8.5px ui-monospace,monospace`; y.textAlign = 'right'; y.textBaseline = 'middle'; y.letterSpacing = track; y.fillStyle = '#8dffc6'; y.globalAlpha = a; y.fillText(str, px, py); y.restore(); };   // its fMono
  const at0 = (half, draw) => sprite(k, -half, -half, 2 * half, 2 * half, draw);   // a picture centred on its own origin
  const set = rings.map((g, i) => ({...g, a: -CODE[i] * TAU / g.n})), S = {k};   // the rings as they stand when the code is right
  // the card's frame, exactly as openLockPad's frame() draws it
  S.frame = sprite(k, 0, 0, Wc, Hc, y => { y.strokeStyle = '#1eea8c'; y.lineWidth = 2; y.shadowColor = '#1eea8c'; y.shadowBlur = 16; y.strokeRect(10, 10, Wc - 20, Hc - 20); y.shadowBlur = 0; y.globalAlpha = .4; y.lineWidth = 1; y.strokeRect(18, 18, Wc - 36, Hc - 36); });
  // the dial at rest: ring lines, the 36 glyphs that are not the code, the slot, the lock character, the rule
  S.rest = sprite(k, 21, 21, Wc - 42, 480, y => { const Q = {...K, x: y, rings: set, glowText: gt(y)}; dial(Q, {ringA: () => 1, glyphA: () => .42}); slot(Q, 1); kanji(Q, 1); rule(Q, .35); });
  // the veil: the card's colour as a disc with a soft rim, solid inside 1 - VEIL_W of its radius. Scaled up from ENTER it lets the dial go behind the ring
  S.veil = sprite(.5, CXd - VEIL_R, EY - VEIL_R, 2 * VEIL_R, VEIL_R, y => { const g = y.createRadialGradient(CXd, EY, VEIL_R * (1 - VEIL_W), CXd, EY, VEIL_R); for (const q of [0, .2, .4, .6, .8, 1]) g.addColorStop(q, `rgba(1,4,2,${(1 - q * q * (3 - 2 * q)).toFixed(3)})`); y.fillStyle = g; y.fillRect(CXd - VEIL_R, EY - VEIL_R, 2 * VEIL_R, VEIL_R); });
  // the band of light at a ladder of radii, each a step of F_Q from the last. Two neighbours, scaled to the radius wanted and mixed, give a
  // band of the same thickness at any radius (one picture scaled would grow thicker as it travels)
  S.ring = []; for (let Rj = F_R0; ; Rj *= F_Q) {
    const xe = Math.min(Rj + F_LEAD + 2, (CXd - 19) * F_Q + 2), yu = Math.min(Rj + F_LEAD + 2, (EY - 19) * F_Q + 2), yd = Math.min(Rj + F_LEAD + 2, (Hc - 19 - EY) * F_Q + 2);
    const s = sprite(1, CXd - xe, EY - yu, 2 * xe, yu + yd, y => { const r0 = Math.max(0, Rj - F_TRAIL), r1 = Rj + F_LEAD, g = y.createRadialGradient(CXd, EY, r0, CXd, EY, r1); for (const d of BAND_DF) g.addColorStop(cl((Rj - d - r0) / (r1 - r0)), bandAtF(d));
      y.fillStyle = g; y.beginPath(); y.arc(CXd, EY, r1, 0, TAU); if (r0 > 0) { y.moveTo(CXd + r0, EY); y.arc(CXd, EY, r0, 0, TAU, true); } y.fill(); });
    s.R = Rj; S.ring.push(s); if (Rj >= 640) break; }
  // ENTER, unlit and fully lit (the halo behind it is HALO, as in D and E)
  const pillAt = lit => sprite(k, Wc / 2 - 86 - m(22), 522 - m(22), 172 + 2 * m(22), 46 + 2 * m(22), y => pill({x: y, Wc, glowText: gt(y)}, 1, lit, 0));
  S.pill = [pillAt(0), pillAt(1)];
  // round a code glyph before the solve: the dashed ring and the four brackets, at the least and the most of their breathing glow
  const dashAt = b => at0(34 * .62 + m(b), y => { y.strokeStyle = G; y.shadowColor = G; y.shadowBlur = b; y.lineWidth = 1.6; y.setLineDash([4, 3]); y.beginPath(); y.arc(0, 0, 34 * .62, 0, TAU); y.stroke(); });
  const brkAt = b => at0(34 * .8 + m(b), y => { y.strokeStyle = G; y.shadowColor = G; y.shadowBlur = b; y.lineWidth = 2; for (let q = 0; q < 4; q++) { y.rotate(TAU / 4); y.beginPath(); y.arc(0, 0, 34 * .8, -.28, .28); y.stroke(); } });
  S.dash = [dashAt(18), dashAt(40)]; S.brk = [brkAt(18), brkAt(40)];
  // each code glyph: green at the least and most of its breathing (size and glow), white at rest, white at the title's size, and that with the landing flare
  const one = (i, size, col, blurs) => at0(size / 2 + m(blurs[0]), y => { const g = CG(i); y.shadowColor = G; for (const b of blurs) { y.shadowBlur = b; drawGlyph(y, g.set, g.base + CODE[3 - i], 0, 0, size, col); } });
  S.g = [0, 1, 2, 3].map(i => { const w = CG(i).w, lo = w * .72 * 1.12, hi = w * .72 * 1.42, z0 = w * .74;
    return {lo, hi, z0, grn: [one(i, lo, G, [14, 10.5, 7]), one(i, hi, G, [34, 25.5, 17])], wht: one(i, z0, '#ffffff', [16]), big: one(i, 46, '#ffffff', [16]), flare: one(i, 46, '#ffffff', [26]),
      lat: at0(16 + m(12), y => gt(y)(CG(i).lat, 0, 0, 24, '#ffffff', 12)),
      lbl: sprite(k, -134, -16, 138, 32, y => { mono(y, CG(i).script.toUpperCase(), 0, -6, 1, '1.5px', 600); mono(y, CG(i).when, 0, 7, .6, '.5px', 500); })}; });
  // the line of light: a length of it with its glow, cut in three when drawn (two ends and a middle that stretches)
  const lm = m(8); S.line = sprite(k, -lm, -lm, 2 * lm, LINE_L + 2 * lm, y => { y.strokeStyle = PALE; y.lineCap = 'round'; y.lineWidth = 1; y.shadowColor = G; y.shadowBlur = 8; y.beginPath(); y.moveTo(0, 0); y.lineTo(0, LINE_L); y.stroke(); }); S.lm = lm;
  // the seal: the glow of its square alone (the line itself is drawn live, so it can draw on), and the open character, each at the least and most of its glow
  const sqAt = b => at0(23 + m(b), y => { const p = () => { y.beginPath(); y.moveTo(-23, -23); y.lineTo(23, -23); y.lineTo(23, 23); y.moveTo(-23, -23); y.lineTo(-23, 23); y.lineTo(23, 23); }; y.strokeStyle = PALE; y.lineWidth = 1.2; y.shadowColor = G; y.shadowBlur = b; p(); y.stroke();
    y.shadowColor = 'transparent'; y.shadowBlur = 0; y.globalCompositeOperation = 'destination-out'; p(); y.stroke(); });
  const kaiAt = b => at0(20 + m(b), y => gt(y)('\u958b', 0, 1, 27, '#ffffff', b));
  S.sq = [sqAt(7), sqAt(27)]; S.kai = [kaiAt(7), kaiAt(21)];
  // make the tinted glyph cells the animation will ask for, and touch every picture once, so no frame of the animation is the first to use one
  const w = document.createElement('canvas'); w.width = w.height = 4; const wy = w.getContext('2d');
  set.forEach((g, ri) => { for (let q = 0; q < g.n; q++) drawGlyph(wy, g.set, g.base + q, 2, 2, 2, q === CODE[ri] ? '#ffffff' : PALE); });
  prewarm(); for (const s of [S.frame, S.rest, S.veil, ...S.ring, ...S.pill, ...S.dash, ...S.brk, S.line, ...S.sq, ...S.kai, HALO, ...S.g.flatMap(g => [...g.grn, g.wht, g.big, g.flare, g.lat, g.lbl])]) wy.drawImage(s.c, 0, 0, 4, 4);
  return SM = S;
}
// two pictures mixed: a share k of the second, the rest of the first. Drawn with 'lighter' the mix is exact, cores and glows alike
const mix = (x, pair, k, a = 1) => { put(x, pair[0], a * (1 - k)); put(x, pair[1], a * k); };
function smooth(s0, t, K) {
  const {x, Wc, Hc, CXd, CYd, CG, CY0, eMove, eSoft} = K, {G, TAU} = R, S = bakeF(K), u = s0 - F_PRE, rad = s0 * F_V;
  const tau = (px, py) => s0 - Math.hypot(px - CXd, py - EY) / F_V;   // time since the ring passed this point
  // the dial: its picture, and the veil over it, kept to what is already painted (the card), so it cannot dim anything else
  if (s0 < REST_END) {   // far glyphs would linger under a veil that only scales, so the whole picture also lets go between 0.9 and 1.3 s
    put(x, S.rest, 1 - ss(.9, REST_END, s0)); const s = (rad + 1) / VEIL_R;
    x.save(); x.globalCompositeOperation = 'source-atop'; x.translate(CXd, EY); x.scale(s, s); x.translate(-CXd, -EY); put(x, S.veil); x.restore();
    // the few glyphs the band is passing, pale, as their lift
    if (rad < 600) dial(K, {ringA: () => 0, glyphA: () => 0, lift: (ri, q, px, py) => { const w = tau(px, py); return w > -.1 && w < .25 ? .55 * Math.exp(-((w * F_V / (w < 0 ? 17 : 40)) ** 2)) * (1 - ss(0, .3, w)) : 0; }});
  }
  { // the card's frame: only the four edges of its picture are copied (the middle of it is empty)
    const c = S.frame.c, E = 46, e = E * S.k; x.globalAlpha = 1;
    x.drawImage(c, 0, 0, c.width, e, 0, 0, Wc, E); x.drawImage(c, 0, c.height - e, c.width, e, 0, Hc - E, Wc, E);
    x.drawImage(c, 0, e, e, c.height - 2 * e, 0, E, E, Hc - 2 * E); x.drawImage(c, c.width - e, e, e, c.height - 2 * e, Wc - E, E, E, Hc - 2 * E); }
  // ENTER and the band, inside the card's inner frame. ENTER goes down as a fifth glyph of the fall, as in E
  const g = ss(0, .18, s0), mv = eMove((u - .06 - .035 * 4) / .72), dy = mv >= 1 ? 190 : 190 * mv, ba = 1 - ss(400, 640, rad);
  if (HOOK.probe) HOOK.probe.push({s0, rad, dy});
  if (mv < 1 || ba > 0) {
    x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.globalCompositeOperation = 'lighter';
    if (mv < 1) { const lit = Math.max(K.hk || 0, g), pk = 1 - .035 * Math.sin(Math.PI * cl(s0 / .32));
      x.save(); x.translate(0, dy); x.globalAlpha = g; if (g > 0) x.drawImage(HALO.c, Wc / 2 - 86 - HP, 522 - HP, HALO.w, HALO.h);
      x.translate(Wc / 2, EY); x.scale(pk, pk); x.translate(-Wc / 2, -EY); mix(x, S.pill, lit); x.restore(); }
    if (ba > 0 && rad >= 2) { const L = S.ring; let j = 0; while (j < L.length - 2 && L[j + 1].R <= rad) j++;
      const A = L[j], B = L[j + 1], sA = rad / A.R, sB = rad / B.R, f = rad <= A.R ? 0 : (sA - 1) / (sA - sB);
      for (const [lv, sc, a] of [[A, sA, ba * (1 - f)], [B, sB, ba * f]]) if (a > .002) { x.save(); x.translate(CXd, EY); x.scale(sc, sc); x.translate(-CXd, -EY); put(x, lv, a); x.restore(); } }
    x.restore();
  }
  x.save(); x.globalCompositeOperation = 'lighter';
  if (u < 0) {
    // the four code glyphs in the slot: still breathing as before the solve, each turning white just ahead of the band
    for (let i = 0; i < 4; i++) {
      const g4 = S.g[i], w = CG(i).w, ri = 3 - i, py = CY0(i), kk = ss(-.2, -.05, tau(CXd, py)), br = .5 + .5 * Math.sin(t * 4.2 + ri * 1.3), size = w * (.72 * (1.12 + .3 * br) * (1 - kk) + .74 * kk), a = 1 - kk;
      x.save(); x.translate(CXd, py);
      if (a > 0) { x.save(); x.scale(w / 34, w / 34); x.save(); x.rotate(t * 18 / (w * .62)); mix(x, S.dash, br, a * a); x.restore(); x.rotate(t * .9 * (ri % 2 ? 1 : -1)); mix(x, S.brk, br, a * a); x.restore();
        x.save(); x.scale(size / g4.lo, size / g4.lo); put(x, g4.grn[0], a * (1 - br)); x.restore(); x.save(); x.scale(size / g4.hi, size / g4.hi); put(x, g4.grn[1], a * br); x.restore(); }
      if (kk > 0) { x.scale(size / g4.z0, size / g4.z0); put(x, g4.wht, kk); }
      x.restore();
    }
    x.restore(); return {hold: true};
  }
  // THE FALL, as solvedFx draws it (same numbers, same curves), from pictures
  const s = u, Y1 = [126, 224, 322, 420], T0 = .06, D = .72, br = Math.sin(t * 1.2);
  { // the line of light down the slot's axis
    const hy = 70 + (486 - 70) * eMove((s - .02) / .5), c2 = eSoft((s - .66) / .5), A = .7 - .15 * c2, lm = S.lm, ln = S.line, cap = lm + 8, pk = ln.res;
    const seg = (a, b, al) => { b = Math.min(b, hy); if (b <= a || al <= 0) return;
      if (c2 < 1) { x.globalAlpha = al * (1 - c2); const len = b - a, e = Math.min(8, len / 2), top = lm + e, sw = ln.c.width;   // two ends and a stretched middle
        x.drawImage(ln.c, 0, 0, sw, cap * pk, CXd - lm, a - lm, 2 * lm, top); x.drawImage(ln.c, 0, (ln.h - cap) * pk, sw, cap * pk, CXd - lm, b - e, 2 * lm, top);
        if (len > 16) x.drawImage(ln.c, 0, cap * pk, sw, (LINE_L - 16) * pk, CXd - lm, a + 8, 2 * lm, len - 16); }
      if (c2 > 0) { x.globalAlpha = al * c2; x.beginPath(); x.moveTo(CXd, a); x.lineTo(CXd, b); x.stroke(); } };
    x.strokeStyle = PALE; x.lineCap = 'round'; x.lineWidth = 1 + 1.1 * c2;
    if (c2 <= 0) seg(70, 486, A); else { seg(70 + (Y1[0] - 32 - 70) * c2, Y1[0] - 32, A * (1 - c2)); seg(Y1[3] + 32, 486 - (486 - Y1[3] - 32) * c2, A * (1 - c2)); for (let i = 0; i < 4; i++) seg(Y1[i] - 32, Y1[i] + 32, A * (1 - cl(c2 * 3)));
      for (let i = 0; i < 3; i++) { const a = Y1[i] + 32, b = Y1[i + 1] - 32, mid = (a + b) / 2, h = (b - a) / 2 * (1 - c2) + .6 * c2; seg(mid - h, mid + h, A); } }
    x.lineCap = 'butt'; x.lineWidth = 1;
  }
  for (let i = 0; i < 4; i++) {
    const g4 = S.g[i], e = eMove((s - T0 - .035 * i) / D), py = CY0(i) + (Y1[i] - CY0(i)) * e, uu = s - T0 - .035 * i - D, fl = uu < 0 ? 0 : Math.max(0, 1 - uu / .5), w = eSoft((uu + .14) / .5), size = g4.z0 + (46 - g4.z0) * e;
    x.save(); x.translate(CXd, py);
    if (e < 1) { x.save(); x.scale(size / g4.z0, size / g4.z0); put(x, g4.wht, 1 - e); x.restore(); }
    if (e > 0) { x.scale(size / 46, size / 46); put(x, g4.big, e * (1 - fl)); put(x, g4.flare, e * fl); }
    x.restore();
    if (w > 0) {   // the ticks, the letter it stands for, the script and its date
      x.strokeStyle = G; x.globalAlpha = .45; x.beginPath(); x.moveTo(CXd + 36, py); x.lineTo(CXd + 36 + 20 * w, py); x.moveTo(CXd - 36, py); x.lineTo(CXd - 36 - 20 * w, py); x.stroke();
      x.save(); if (w < 1) { x.beginPath(); x.rect(CXd + 58, py - 22, 52 * w, 44); x.clip(); } x.translate(CXd + 80 - (1 - w) * 10, py + 1); put(x, g4.lat, w); x.restore();
      x.save(); if (w < 1) { x.beginPath(); x.rect(CXd - 60 - 124 * w, py - 18, 124 * w, 36); x.clip(); } x.translate(CXd - 66 + (1 - w) * 10, py); put(x, g4.lbl, w); x.restore();
    }
  }
  const su = (s - 1.02) / .42;
  if (su > 0) {   // the seal: the square draws on, its glow comes up with it, the open character settles inside
    const e = eSoft(su), ka = eSoft((s - 1.14) / .45), pu = Math.exp(-(((s - 1.44) / .14) ** 2));
    x.save(); x.translate(CXd, 536); x.strokeStyle = PALE; x.lineWidth = 1.2; x.globalAlpha = 1; x.setLineDash([92 * e, 400]); x.beginPath(); x.moveTo(-23, -23); x.lineTo(23, -23); x.lineTo(23, 23); x.stroke(); x.beginPath(); x.moveTo(-23, -23); x.lineTo(-23, 23); x.lineTo(23, 23); x.stroke(); x.setLineDash([]);
    mix(x, S.sq, cl((3 + 14 * pu + 3 * br) / 20), e * e); const z = 1.08 - .08 * ka; x.scale(z, z); mix(x, S.kai, cl((3 + 8 * pu + 3 * br) / 14), ka); x.restore();
  }
  x.restore(); return {hold: true};
}
smooth.pre = F_PRE;
smooth.frame = (ok, K) => { bakeF(K); return ok; };   // before ENTER: make the pictures. After: the card's frame is F's to draw

// C. KEY PRESS. Only ENTER answers: it sinks, lights, and a thin outline leaves it and fades. Everything else stays exactly as it was
//    for a moment. Then the four code glyphs settle to white and start down, and the rings go out one at a time, outermost first,
//    each as its own letter leaves it. Nothing changes size.
function keyPress(s0, t, K) {
  const {x, Wc} = K, PRE = .26, u = s0 - PRE, ring = ri => 1 - ss(0, .38, u - (3 - ri) * .065);
  dial(K, {ringA: ring, glyphA: ri => .42 * ring(ri)});
  slot(K, 1 - ss(0, .34, u)); kanji(K, 1 - ss(.02, .36, u)); rule(K, .35 * (1 - ss(.1, .6, u)));
  const p = Math.sin(Math.PI * cl(s0 / .2));
  pill(K, 1 - ss(.2, .58, s0), Math.max(K.hk * (1 - ss(.1, .4, s0)), ss(0, .05, s0) * (1 - ss(.12, .4, s0))), p);
  const e = out3(s0 / .5); if (s0 > 0 && e < 1) { x.save(); pillPath(x, Wc, 2 + 13 * e); x.strokeStyle = PALE; x.lineWidth = 1; x.globalAlpha = .6 * (1 - e) * ss(0, .04, s0); x.stroke(); x.restore(); }
  if (u < 0) { code(K, t, () => ss(.1, PRE - .02, s0)); return {hold: true}; }
  return {s: u};
}
keyPress.pre = .26;

// Reduced motion: no movement at all. The set pad fades out and the finished title fades in (0.4 s).
const FALL = 2;   // the fall's own length: the seal has closed and glowed by 1.75 s
function reducedOpening(s0, t, K) {
  const F = .2;
  if (s0 < F) { K.cv.style.opacity = 1 - s0 / F; dial(K, {ringA: () => 1, glyphA: () => .42}); slot(K, 1); kanji(K, 1); rule(K, .35); pill(K, 1, K.hk); code(K, t, () => 0); return {hold: true}; }
  K.cv.style.opacity = cl((s0 - F) / F); return {s: FALL + 1};
}
reducedOpening.pre = 0;

export const OPENINGS = [
  {key: '1', tag: '', name: 'Current', fn: null, pre: 0, note: 'Today. The whole dial turns white and rushes outward on the first frame.'},
  {key: '2', tag: 'A', name: 'Held breath', fn: heldBreath, pre: heldBreath.pre, note: 'The pad dims and draws in a touch, then lets the letters go and fades in place.'},
  {key: '3', tag: 'B', name: 'Soft ripple', fn: softRipple, pre: softRipple.pre, note: 'A ring of light leaves ENTER and clears the dial from the bottom up.'},
  {key: '4', tag: 'C', name: 'Key press', fn: keyPress, pre: keyPress.pre, note: 'Only ENTER answers. Then the rings go out one by one, outermost first.'},
  {key: '5', tag: 'D', name: 'Slow ripple', fn: slowRipple, pre: slowRipple.pre, note: 'The ripple at half speed. ENTER blooms, holds its glow, then slides down and away.'},
  {key: '6', tag: 'D2', name: 'Slow ripple, fade in place', fn: slowRippleStay, pre: slowRippleStay.pre, note: 'The same, but the glowing ENTER fades out where it sits.'},
  {key: '7', tag: 'E', name: 'Glowing ripple', fn: glowRipple, pre: glowRipple.pre, note: 'The ring glows like the button. ENTER holds its glow and rides down and out with the letters.'},
  {key: '8', tag: 'F', name: 'Smooth', fn: smooth, pre: smooth.pre, note: 'E with a thinner band, drawn from pictures made beforehand so each frame is light.'},
  {key: '9', tag: 'F2', name: 'Smooth, quicker', fn: smooth, pre: smooth.pre, speed: 1.25, note: 'F played a quarter faster.'},
];
export const openingFor = (n, reduced) => reduced ? reducedOpening : OPENINGS[n].fn;
export const durationFor = (n, reduced) => reduced ? .4 : OPENINGS[n].pre + FALL;
