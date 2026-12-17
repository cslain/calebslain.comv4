// The first beat of the lock pad's solve (the moment ENTER is pressed with the right code), today's and three calmer alternatives.
// Demo only. Nothing in lab/worx or lab/index.html is changed.
//
// THE PAD AND THE FALL ARE THE REAL ONES. loadRealPad() fetches lab/worx/doors.js as text, lifts openLockPad out of it (with the few
// top-level lines it needs) and runs that. Five small text swaps add hooks; each must match exactly once or the page throws, so the
// demo cannot drift from the door without the test saying so:
//   1. the rings can start on the right code (HOOK.preset), so the pad is one tap of ENTER from the solve;
//   2. solvedFx asks HOOK.opening(s, t, K) first. null = today's opening, untouched. {hold:true} = the opening drew the whole
//      frame. {s} = the opening drew the dial's exit; the real fall then draws on top with its clock set to s;
//   3. with an opening in charge, today's rushing dial is skipped (fa = 0);
//   4. and today's zooming lock character is skipped;
//   5. the solve clock can be scrubbed or slowed (HOOK.clock).
// With an opening in charge, the real code still draws every frame of the fall: the four glyphs, the line of light, the labels, the seal.
//
// HOW ONE GOES INTO lab/worx/doors.js LATER (after Slain picks): copy the chosen opening function and the helpers it uses into
// openLockPad next to solvedFx, call it at the top of solvedFx as swap 2 does, and apply swaps 3 and 4. No new canvas, nothing kept
// between frames.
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
      if (a <= 0) continue;
      x.save(); x.rotate(th); x.globalAlpha = a; drawGlyph(x, g.set, g.base + q, 0, -rr, g.w * .66, G);
      const l = o.lift ? o.lift(ri, q, px, py) : 0; if (l > 0) { x.globalAlpha = l; drawGlyph(x, g.set, g.base + q, 0, -rr, g.w * .66, PALE); }
      x.restore();
    }
  });
  x.restore();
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
  const {x, Wc, Hc, CXd, CYd, CG, CY0} = K, {G, TAU} = R, u = s0 - PRE, rad = s0 * V;
  const tau = (px, py) => s0 - Math.hypot(px - CXd, py - EY) / V;                       // time since the ring passed this point
  const left = (px, py) => 1 - ss(0, FADE, tau(px, py));
  // a stroke style that is untouched ahead of the ring, pale on it, and fades out behind it; (ox, oy) = the pill's centre in the current drawing space
  const wash = (col, ox, oy) => { const r1 = rad + 1, r0 = Math.max(0, rad - FADE * V), g = x.createRadialGradient(ox, oy, r0, ox, oy, r1), span = r1 - r0, at = d => cl(1 - d / span);
    const rgb = col === PALE ? '200,255,228' : '30,234,140'; g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(at(120), `rgba(${rgb},.72)`); g.addColorStop(at(soft ? 70 : 14) , soft ? `rgba(${rgb},.9)` : 'rgba(200,255,228,1)'); if (soft) g.addColorStop(at(16), 'rgba(200,255,228,1)'); g.addColorStop(1, `rgba(${rgb},1)`); return g; };
  if (rad - FADE * V < 620) {
    dial(K, {ringA: () => 1, ringStyle: wash(G, 0, EY - CYd), glyphA: (ri, q, px, py) => .42 * left(px, py), lift: (ri, q, px, py) => { const w = tau(px, py); return soft ? (w > -.2 && w < .4 ? .55 * Math.exp(-((w * V / (w < 0 ? 34 : 80)) ** 2)) * left(px, py) : 0) : w > -.12 && w < .2 ? .5 * Math.exp(-((w / .055) ** 2)) * left(px, py) : 0; }});
    slot(K, left(CXd, 78), wash(PALE, 0, EY - CYd)); kanji(K, left(CXd, CYd)); rule(K, .35, wash(G, CXd, EY));
  }
  const dy = button(s0, K, u) || 0; if (HOOK.probe) HOOK.probe.push({s0, rad, dy});
  // the ring itself: one fine line and a faint wide band, kept inside the card's inner frame, thinning out as it travels
  if (soft) {
    // E: the ring is a band of light in the button's own colours: a pale core, a green halo ahead of it and a longer one trailing behind.
    // One gradient stroke a frame, no blur. The band is wider than the distance the ring travels in a frame, so frames overlap and it reads as one motion
    const a = 1 - ss(400, 640, rad);
    if (a > 0 && rad > 4) { const T = 84, L = 28, r0 = Math.max(0, rad - T), r1 = rad + L, c = (rad - r0) / (r1 - r0), g = x.createRadialGradient(CXd, EY, r0, CXd, EY, r1);
      g.addColorStop(0, 'rgba(30,234,140,0)'); g.addColorStop(c * .5, 'rgba(30,234,140,.09)'); g.addColorStop(Math.max(0, c - .1), 'rgba(30,234,140,.4)'); g.addColorStop(c, 'rgba(200,255,228,.92)'); g.addColorStop(Math.min(1, c + .1), 'rgba(30,234,140,.4)'); g.addColorStop(1, 'rgba(30,234,140,0)');
      x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = a; x.strokeStyle = g; x.lineWidth = r1 - r0; x.beginPath(); x.arc(CXd, EY, (r0 + r1) / 2, Math.PI - .3, TAU + .3); x.stroke(); x.restore(); }
  }
  const ra = soft ? 0 : .5 * (1 - ss(120, 600, rad));
  if (ra > 0 && rad > 22) { x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.strokeStyle = PALE; x.beginPath(); x.arc(CXd, EY, rad, 0, TAU);
    x.globalAlpha = ra; x.lineWidth = 1; x.stroke(); x.globalAlpha = ra * .14; x.lineWidth = 12; x.stroke(); x.restore(); }
  if (u < 0) { code(K, t, i => ss(white[0], white[1], tau(CXd, CY0(i)))); return {hold: true}; }
  return {s: u};
};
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
  const {x, Wc, Hc} = K, g = ss(0, .18, s0), m = K.eMove((u - .06) / .72); if (m >= 1) return 190;   // the fall's own start (T0 = .06), length (D = .72) and easing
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
