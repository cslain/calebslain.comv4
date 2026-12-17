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
//   3. the solve clock can be scrubbed or slowed (HOOK.clock).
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
import GMETA from '../../worx/glyphs/glyphs.js';

export const HOOK = {preset: true, opening: () => null, clock: null};

export async function loadRealPad() {
  const src = await (await fetch(new URL('../../worx/doors.js', import.meta.url))).text(), lines = src.split('\n');
  const one = (re, what) => { const m = lines.filter(l => re.test(l)); if (m.length !== 1) throw new Error(`opening demo: expected one line of doors.js for ${what}, found ${m.length}`); return m[0]; };
  const a = lines.findIndex(l => l.startsWith('export function openLockPad(')), b = lines.indexOf('}', a);
  if (a < 0 || b < 0) throw new Error('opening demo: openLockPad not found in doors.js');
  let fn = lines.slice(a, b + 1).join('\n').replace(/^export /, '');
  const swap = (from, to, what) => { if (fn.split(from).length !== 2) throw new Error('opening demo: doors.js changed, hook not placed: ' + what); fn = fn.replace(from, () => to); };
  swap(`for(const g of rings)g.a=-Math.floor(Math.random()*g.n)*TAU/g.n;`,
       `for(const g of rings)g.a=-Math.floor(Math.random()*g.n)*TAU/g.n;if(HOOK.preset)rings.forEach((g,i)=>{g.a=-CODE[i]*TAU/g.n});`, 'preset');
  swap(`padOpening(s,t,{`, `HOOK.opening(s,t,{`, 'opening');   // the door asks its own padOpening (PAD_OPENING); here the page's HOOK answers instead
  swap(`padOpening.warm();`, ``, 'warm');
  swap(`padOpening.release();`, ``, 'release');   // the demo keeps its own kept dial picture   // the demo builds its own halo (prewarm)
  if (!document.getElementById('codeis')) { const e = document.createElement('span'); e.id = 'codeis'; e.hidden = false; e.style.display = 'none'; document.body.append(e); }   // the pad shows its code hint only when the page says every piece is found; the demo says so
  swap(`function solvedFx(s,t){const HW=Wc/2-44,br=Math.sin(t*1.2),hit=Math.exp(-(((s-.07)/.06)**2));\n  fRule(496,HW,.35*(1-sg(0,.22,s)));fPill(1-sg(0,.18,s));fSlot(1-sg(.02,.2,s));`,
       `function solvedFx(s,t){const __v=HOOK.opening(s,t,{x,cv,Wc,Hc,rings,CXd,CYd,CG,CY0,cglyph,glowText,hk,eMove});if(__v){if(__v.hold)return;s=__v.s}const HW=Wc/2-44,br=Math.sin(t*1.2),hit=__v?0:Math.exp(-(((s-.07)/.06)**2));\n  if(!__v){fRule(496,HW,.35*(1-sg(0,.22,s)));fPill(1-sg(0,.18,s));fSlot(1-sg(.02,.2,s))}`, 'opening');
  swap(`fa=1-sg(.04,.42,s);`, `fa=__v?0:1-sg(.04,.42,s);`, 'dial rush');
  swap(`fKanji('錠',1-sg(0,.18,s),zk,30,14);`, `if(!__v)fKanji('錠',1-sg(0,.18,s),zk,30,14);`, 'lock character');
  swap(`since=(performance.now()-resT)/1000;`, `since=HOOK.clock?HOOK.clock((performance.now()-resT)/1000):(performance.now()-resT)/1000;`, 'clock');
  const head = [one(/^const GCELL=\{\};function glyphCell\(/, 'glyphCell'), one(/^function drawGlyph\(/, 'drawGlyph'), one(/^const TAU=Math\.PI\*2,G=/, 'TAU and G'),
    one(/^const sm=\(/, 'sm'), one(/^const wrap=/, 'wrap'), one(/^const BR_LINES=.*JFONT=/, 'JFONT'), one(/^const KPW=.*CODE=\[/, 'CODE'), one(/^const PAD_CODE=/, 'PAD_CODE')];
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('opening demo: glyph atlas failed to load')); i.src = new URL('../../worx/glyphs/atlas.webp', import.meta.url).href; });
  const real = new Function('GLY', 'HOOK', head.join('\n') + '\n' + fn + '\nreturn {openLockPad,drawGlyph,CODE,TAU,G};')({img, meta: GMETA, tints: {}}, HOOK);
  Object.assign(R, real); prewarm();
  return real;
}
const R = {};   // the real drawGlyph, CODE, TAU and G, filled in by loadRealPad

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
];
export const openingFor = (n, reduced) => reduced ? reducedOpening : OPENINGS[n].fn;
export const durationFor = (n, reduced) => reduced ? .4 : OPENINGS[n].pre + FALL;
