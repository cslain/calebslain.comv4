// Four ways the lock pad (openLockPad, kind 'dial') can answer a correct code. 0 is today's, copied from doors.js; 1, 2 and 3 are the new ideas.
// Each is a function solveXxx(K) that returns {duration, frame(since)}. frame() redraws the whole pad canvas for `since` seconds after the
// correct code went in, and sets the overlay's opacity. It is a pure function of `since`, so it can be played, scrubbed or replayed.
// Nothing here flashes white, shakes, scatters particles or makes a sound. Per frame each one only draws on the pad's own 2D canvas,
// as openLockPad already does every frame (no WebGL texture uploads); anything static is drawn once into an offscreen canvas.
//
// HOW ONE HOOKS INTO lab/worx/doors.js (openLockPad)
//   1. Copy the chosen solveXxx function, makeKit() and the drawing helpers it uses.
//   2. In verdict(): replace `if(ok)setTimeout(()=>{close();onOpen?.()},3600)` with `if(ok)solve=solveXxx(K)` (K built once in openLockPad:
//      {x, Wc, Hc, dpr, ov, drawPad, drawGlyph, glowText, rings, CXd, CYd, codeA, codePos, t: ()=>t}, where drawPad is the dial branch of draw()
//      lifted into a function with the knobs in pad.js).
//   3. At the top of draw(), after `const t=...,since=...`:
//      `if(solve){solve.frame(since);if(since>=solve.duration){close();onOpen?.()}return}`
//      Every new solve ends with the overlay fully faded, so close() removes nothing visible and onOpen() starts the door as today.
//   4. prefers-reduced-motion: use solveReduced(K) in place of the chosen one.
import {TAU, G, CODE, sm, JFONT} from './pad.js';

export const VIOLET = '#b79cff', PALE = '#c8ffe4', MINT = '#8dffc6';
const T0 = 2;   // the pad's breathing clock at the moment of the solve (fixed, so every frame is repeatable)
const clamp = v => Math.min(1, Math.max(0, v));
const smoother = k => { k = clamp(k); return k * k * k * (k * (k * 6 - 15) + 10); };
const easeOut = k => 1 - Math.pow(1 - clamp(k), 3);
const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${clamp(a)})`;
const mixHex = (h1, h2, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(h1), b = p(h2); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * clamp(k)).toString(16).padStart(2, '0')).join(''); };

// shared drawing helpers: soft glow sprites drawn once, a path sampler, and the opening's common first beat (the pad's markers settle)
function makeKit(K) {
  const sprites = {};
  const sprite = col => sprites[col] || (sprites[col] = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const y = c.getContext('2d'), g = y.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, rgba(col, 1)); g.addColorStop(.18, rgba(col, .45)); g.addColorStop(.5, rgba(col, .1)); g.addColorStop(1, rgba(col, 0)); y.fillStyle = g; y.fillRect(0, 0, 128, 128); return c; })());
  const glow = (px, py, r, a, col = G) => { if (a <= 0 || r <= 0) return; const x = K.x; x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = clamp(a); x.drawImage(sprite(col), px - r, py - r, 2 * r, 2 * r); x.restore(); };
  // a polyline sampled every ~1 canvas unit: {p:[[x,y]...], s:[arc length...], L, at(s) -> [x,y]}
  const sample = pts => { const p = [], s = []; let acc = 0; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d)); for (let k = 0; k < n; k++) { p.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); s.push(acc + d * k / n); } acc += d; } p.push(pts.at(-1)); s.push(acc);
    const at = v => { v = Math.max(0, Math.min(acc, v)); let lo = 0, hi = s.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= v) lo = m; else hi = m; } const u = (v - s[lo]) / ((s[hi] - s[lo]) || 1); return [p[lo][0] + (p[hi][0] - p[lo][0]) * u, p[lo][1] + (p[hi][1] - p[lo][1]) * u]; };
    return {p, s, L: acc, at}; };
  // the first beat all three share: the breathing markers, slot, 錠 and the ENTER pill settle away; k 0..1
  const settle = k => ({markA: 1 - smoother(k), enterA: 1 - smoother(k * 1.3), slotA: 1 - smoother(k)});
  return {sprite, glow, sample, settle};
}

// ============================================================================================================================
// 0. TODAY (doors.js, verdict(true)): rings, slot and 開 go white, 開 swells in, O P E N rises in four scripts, and at 3.6 s the overlay is removed.
export function solveToday(K) {
  return {duration: 3.6, frame(since) {
    if (since >= 3.6) { K.ov.style.opacity = 0; K.hint(0); return; }
    K.ov.style.opacity = 1; K.hint(0); K.drawPad({t: T0 + since, ok: true, since});
  }};
}

// ============================================================================================================================
// 1. ROUTE. The other glyphs sink and the four rings turn apart, each by its own amount, carrying the four code glyphs out of the slot into a
//    constellation. A point of light with a fading tail walks a labyrinth path between the rings from O to P to E to N, pausing at each, and
//    leaves a dashed trail behind it like a map route. It ends at the centre, where a violet destination mark draws itself round 開.
//    Release: the pad, its rings and glyphs dim away first; the route and the mark stay a moment longer, then the mark closes to a point.
export function solveRoute(K) {
  const {x, Wc, CXd, CYd, rings, codeA} = K, U = makeKit(K), D = 5.6;
  const phi = [-2.0, 2.45, .78, -.62];               // where each ring carries its code glyph, measured from the slot (ring 0 = N, inner)
  const off = [.42, .3, .18, .06];                   // stagger: the outer ring moves first
  const angAt = (ri, t) => codeA(ri) + phi[ri] * smoother((t - .35 - off[ri]) / 1.35);
  const finalPos = ri => K.codePos(ri, codeA(ri) + phi[ri]);
  // the route: from O clockwise along its own band, then a step inward to the next glyph, and so on round and in, then into the centre
  const P = (r, th) => [CXd + Math.sin(th) * r, CYd - Math.cos(th) * r];
  const arc = (r, a0, a1) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r / 2)), o = []; for (let k = 0; k <= n; k++) o.push(P(r, a0 + (a1 - a0) * k / n)); return o; };
  const band = ri => rings[ri].r + rings[ri].w / 2;   // the radius of a ring's glyph centres
  const th = [phi[0] + TAU, phi[1], phi[2], phi[3]];   // N continues clockwise past E
  const route = [P(band(3), th[3])]; const stopIdx = [0];
  const push = a => { for (const q of a) route.push(q); };
  push(arc(band(3), th[3], th[2])); route.push(P(band(2), th[2])); stopIdx.push(route.length - 1);
  push(arc(band(2), th[2], th[1])); route.push(P(band(1), th[1])); stopIdx.push(route.length - 1);
  push(arc(band(1), th[1], th[0])); route.push(P(band(0), th[0])); stopIdx.push(route.length - 1);
  push(arc(band(0), th[0], th[0] + 1.1)); route.push(P(31, th[0] + 1.1));
  const R = U.sample(route);
  // arc length at each stop
  const cum = [0]; for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
  const stopS = [...stopIdx.map(i => cum[i]), R.L];
  // the head's timing: each leg eased in and out, so it slows at each glyph and settles into the centre
  const legT = [1.75, 2.35, 2.95, 3.5, 3.95];
  const headS = t => { if (t <= legT[0]) return 0; for (let k = 0; k < 4; k++) if (t < legT[k + 1]) return stopS[k] + (stopS[k + 1] - stopS[k]) * smoother((t - legT[k]) / (legT[k + 1] - legT[k])); return R.L; };
  const arrive = k => legT[k];                        // when the head reaches stop k (0 = O at the start)
  const ringOrder = [3, 2, 1, 0];                     // stop k is ring ringOrder[k]
  return {duration: D, frame(t) {
    const st = U.settle(t / .7), rel = sm(4.25, 5.0, t), ovA = 1 - sm(4.9, 5.6, t);
    K.ov.style.opacity = ovA; K.hint(sm(4.6, 5.6, t));
    const sink = sm(.15, 1.1, t);
    K.drawPad({t: T0 + t, ...st, centreA: 1 - sm(.1, .7, t), ang: [0, 1, 2, 3].map(ri => angAt(ri, t)),
      glyphA: (1 - .88 * sink) * (1 - rel), ringLineA: (1 - .72 * sink) * (1 - rel), codeA: (1 - .3 * sm(.4, 1.2, t)) * (1 - rel), lineA: (1 - .7 * sink) * (1 - rel),
      frameA: 1 - sm(4.3, 5.2, t), face: 1 - .45 * sm(4.4, 5.3, t), codeBlur: .7});
    const hs = headS(t);
    // the code glyphs light when the head reaches them, and keep a quiet halo and a thin waypoint ring
    ringOrder.forEach((ri, k) => {
      const lit = sm(arrive(k) - .12, arrive(k) + .35, t), [px, py] = finalPos(ri);
      if (lit <= 0) return; const fade = 1 - rel;
      U.glow(px, py, 34, .32 * lit * fade + .25 * lit * Math.exp(-Math.max(0, t - arrive(k)) * 3) * fade);
      x.save(); x.globalAlpha = .55 * lit * fade; x.strokeStyle = PALE; x.lineWidth = .8; x.beginPath(); x.arc(px, py, 21, -Math.PI / 2, -Math.PI / 2 + TAU * easeOut((t - arrive(k)) / .6)); x.stroke(); x.restore();
      x.save(); x.globalAlpha = lit * fade; K.drawGlyph(x, rings[ri].set, rings[ri].base + CODE[ri], px, py, rings[ri].w * .72, PALE); x.restore();
    });
    // the route: dashed residue behind, a fading tail, a small bright head (pale green, never white)
    if (hs > 0) {
      const fadeAll = 1 - sm(5.0, 5.5, t);
      x.save(); x.lineCap = 'round'; x.globalCompositeOperation = 'lighter';
      const step = 3;
      for (let s = 0; s < hs; s += step) {
        const e = Math.min(hs, s + step), d = hs - e, tail = Math.exp(-d / 70), dash = (Math.floor(s / 6) % 2 === 0) ? 1 : .25,
          dry = 1 - sm(4.45 + (s / R.L) * .4, 4.85 + (s / R.L) * .45, t);   // the trail dries from its start toward the centre
        const a = (.5 * dash * (.6 + .4 * dry) + .8 * tail) * fadeAll * (.35 + .65 * dry);
        if (a < .01) continue; const [ax, ay] = R.at(s), [bx, by] = R.at(e);
        x.strokeStyle = tail > .2 ? mixHex(G, PALE, tail) : G; x.globalAlpha = clamp(a); x.lineWidth = .7 + 1.5 * tail; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      }
      x.restore();
      if (hs < R.L || t < 4.2) { const [hx, hy] = R.at(hs), on = 1 - sm(3.95, 4.3, t); U.glow(hx, hy, 22, .55 * on); U.glow(hx, hy, 7, .9 * on, PALE); }
    }
    // the chart's straight lines, faint, once the route is walked: O to P to E to N
    const cl = sm(3.9, 4.5, t) * (1 - rel);
    if (cl > 0) { x.save(); x.strokeStyle = PALE; x.lineWidth = .6; x.setLineDash([1, 4]); x.globalAlpha = .32 * cl; x.beginPath(); ringOrder.forEach((ri, k) => { const [px, py] = finalPos(ri); k ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke(); x.restore(); }
    // the itinerary under the chart, where ENTER was: O P E N and the mark, each lit as the light reaches it
    const lg = sm(.5, 1.3, t) * (1 - sm(4.2, 4.9, t));
    if (lg > 0) {
      const xs = k => Wc / 2 + (k - 2) * 74, yy = 548;
      x.save(); x.strokeStyle = G; x.lineWidth = .7; x.setLineDash([2, 4]);
      for (let k = 0; k < 4; k++) { const done = sm(arrive(k + 1) - .1, arrive(k + 1) + .2, t); x.globalAlpha = lg * (.22 + .4 * done); x.beginPath(); x.moveTo(xs(k) + 17, yy); x.lineTo(xs(k + 1) - 17, yy); x.stroke(); }
      x.setLineDash([]); x.restore();
      ringOrder.forEach((ri, k) => { const on = sm(arrive(k) - .1, arrive(k) + .3, t), g = rings[ri]; x.save(); x.globalAlpha = lg * (.28 + .72 * on);
        K.drawGlyph(x, g.set, g.base + CODE[ri], xs(k), yy, 22, on > .5 ? PALE : G); x.font = '600 9px ui-monospace,monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = MINT; x.letterSpacing = '1.5px'; x.globalAlpha = lg * (.2 + .5 * on); x.fillText(g.lat, xs(k), yy + 26); x.restore(); });
      const on = sm(legT[4] - .1, legT[4] + .4, t); x.save(); x.translate(xs(4), yy); x.globalAlpha = lg * (.25 + .7 * on); x.strokeStyle = VIOLET; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, 7, 0, TAU); x.stroke();
      for (let q = 0; q < 4; q++) { x.rotate(TAU / 4); x.beginPath(); x.moveTo(0, -10); x.lineTo(0, -14); x.stroke(); } x.restore();
    }
    // the destination: a violet mark draws round the centre and 開 surfaces inside it; at the release it closes to a point
    const m = sm(3.7, 4.5, t);
    if (m > 0) {
      const close = smoother((t - 5.0) / .5), r = 24 * (1 - .85 * close), a = (1 - sm(5.25, 5.6, t));
      x.save(); x.translate(CXd, CYd); x.globalAlpha = a; x.strokeStyle = VIOLET; x.lineWidth = 1;
      x.beginPath(); x.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + TAU * easeOut(m * 1.15)); x.stroke();
      x.globalAlpha = a * .55; x.beginPath(); x.arc(0, 0, r + 6, 0, TAU * easeOut((m - .2) * 1.3)); x.stroke();
      for (let q = 0; q < 4; q++) { const tk = easeOut((m - .3 - q * .08) * 2); if (tk <= 0) continue; x.save(); x.rotate(q * TAU / 4); x.globalAlpha = a * .8 * tk; x.beginPath(); x.moveTo(0, -r - 9); x.lineTo(-1.6, -r - 9 - 9 * tk); x.lineTo(0, -r - 9 - 13 * tk); x.lineTo(1.6, -r - 9 - 9 * tk); x.closePath(); x.fillStyle = VIOLET; x.fill(); x.restore(); }
      x.restore();
      U.glow(CXd, CYd, 46 * (1 - .6 * close), .22 * m * a, VIOLET);
      const k = sm(3.95, 4.6, t) * (1 - close);
      if (k > 0) { x.save(); x.globalAlpha = k * a; x.font = `600 ${22 + 2 * k}px ${JFONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = VIOLET; x.shadowBlur = 8; x.fillStyle = '#e2d8ff'; x.fillText('開', CXd, CYd + 1); x.restore(); }
      if (close > 0) U.glow(CXd, CYd, 10, close * a, PALE);
    }
  }};
}

// ============================================================================================================================
// 2. SURFACING MAP. A slow ripple leaves the inner glyph and crosses the pad. Behind it the dials sink, and a map rises through the pad's face:
//    contour lines, iridescent from green to violet with every fifth line heavier, and small glyphs of undeciphered scripts set among them like
//    place names. Then the land settles: the contours relax into rings and draw in, one after another, to a single point, which holds and glows.
//    Release: the pad's face thins away under the map, the contours close into the point, and the point is the last thing to go.
export function solveMap(K) {
  const {x, Wc, Hc, CXd, CYd} = K, U = makeKit(K), D = 5.6;
  const O = K.codePos(0), T = [318, 382];             // ripple origin (the inner code glyph, N) and the point the map converges on
  // the land: a field drawn once on a 5-unit grid. f = distance to T plus a few soft hills; contours are level lines of f
  const S = 5, gx0 = 20, gy0 = 20, NX = Math.ceil((Wc - 40) / S) + 1, NY = Math.ceil((Hc - 40) / S) + 1;
  const dist = new Float32Array(NX * NY), hill = new Float32Array(NX * NY);
  const hills = [[120, 150, 70, 1], [340, 170, 60, -.8], [150, 430, 80, .9], [260, 260, 55, -.6], [390, 520, 60, .7], [80, 300, 45, -.7], [240, 560, 70, .5]];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const px = gx0 + i * S, py = gy0 + j * S, k = j * NX + i; dist[k] = Math.hypot(px - T[0], py - T[1]);
    let h = 0; for (const [hx, hy, hr, ha] of hills) h += ha * Math.exp(-((px - hx) ** 2 + (py - hy) ** 2) / (hr * hr)); h += .25 * Math.sin(px * .021 + py * .013) * Math.cos(py * .017 - px * .006); hill[k] = h; }
  const F = new Float32Array(NX * NY);
  // marching squares, every level in one pass over the grid: segs[L] collects the segments of level L (value L*sp + base)
  const iso = (sp, base, Lmin, Lmax) => { const segs = []; for (let L = Lmin; L <= Lmax; L++) segs[L - Lmin] = [];
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i, a = F[k], b = F[k + 1], d = F[k + NX], e = F[k + NX + 1];
      const lo = Math.min(a, b, d, e), hi = Math.max(a, b, d, e), L0 = Math.max(Lmin, Math.ceil((lo - base) / sp)), L1 = Math.min(Lmax, Math.floor((hi - base) / sp)); if (L0 > L1) continue;
      const px = gx0 + i * S, py = gy0 + j * S;
      for (let L = L0; L <= L1; L++) { const c = L * sp + base; if (c >= hi) continue; const out = segs[L - Lmin]; let n = 0;
        const ed = (v0, v1, x0, y0, x1, y1) => { if ((v0 < c) !== (v1 < c)) { const u = (c - v0) / (v1 - v0); out.push(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u); n++; } };
        ed(a, b, px, py, px + S, py); ed(b, e, px + S, py, px + S, py + S); ed(e, d, px + S, py + S, px, py + S); ed(d, a, px, py + S, px, py);
        if (n === 1 || n === 3) out.length -= 2; } }   // a corner exactly on the level: drop the odd point
    return segs; };
  // place names: small glyphs from scripts nobody can read, set on the land
  const names = [['lineara', 5, 96, 132], ['phaistos', 11, 352, 118], ['khitan', 7, 126, 352], ['cyprominoan', 21, 392, 286], ['lineara', 30, 214, 470], ['phaistos', 3, 300, 214],
    ['khitan', 19, 84, 520], ['cyprominoan', 4, 380, 470], ['lineara', 17, 196, 188], ['phaistos', 27, 262, 590], ['khitan', 33, 60, 230], ['cyprominoan', 40, 260, 330]];
  const ripR = t => 640 * easeOut((t - .35) / 2.6);
  // the ripple's reach as a mask, drawn into an offscreen canvas with the map, then laid on the pad
  const off = document.createElement('canvas'); off.width = K.Wc * K.dpr; off.height = K.Hc * K.dpr; const y = off.getContext('2d');
  return {duration: D, frame(t) {
    const st = U.settle(t / .8), R = ripR(t), rel = sm(4.5, 5.3, t);
    K.ov.style.opacity = 1 - sm(5.0, 5.6, t); K.hint(sm(4.7, 5.6, t));
    // the dials sink where the ripple has passed: the pad keeps its frame, the dials dim to a trace
    const sink = sm(.6, 2.6, t);
    K.drawPad({t: T0 + t, ...st, centreA: 1 - sm(.4, 1.4, t), glyphA: (1 - .9 * sink) * (1 - sm(3.6, 4.6, t)), ringLineA: (1 - .82 * sink) * (1 - sm(3.6, 4.6, t)), codeA: (1 - .86 * sink) * (1 - sm(2.6, 3.6, t)), lineA: 1 - .8 * sink,
      frameA: 1 - sm(4.6, 5.4, t), face: 1 - .5 * rel, codeBlur: 1 - .7 * sink});
    x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip();   // everything new stays inside the pad's inner frame
    // the ripple itself: one thin ring with a fainter echo, low and slow
    if (R > 0 && R < 620) for (const [dr, a, w] of [[0, .7, 1.2], [0, .12, 7], [-18, .22, .8]]) { const rr = R + dr; if (rr <= 0) continue; x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = a * (1 - sm(400, 610, rr)) * sm(0, 40, rr); x.strokeStyle = mixHex(PALE, VIOLET, rr / 500); x.lineWidth = w; x.beginPath(); x.arc(O[0], O[1], rr, 0, TAU); x.stroke(); x.restore(); }
    // the land: hills flatten (amp) and the levels draw in toward T (phase) as the map settles
    const amp = 46 * (1 - smoother((t - 2.4) / 1.6)), phase = 26 * smoother((t - 2.3) / 2.6) + 160 * smoother((t - 4.0) / 1.3), spacing = 20;
    for (let k = 0; k < F.length; k++) F[k] = dist[k] + amp * hill[k];
    y.setTransform(K.dpr, 0, 0, K.dpr, 0, 0); y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, Wc, Hc);
    const vis = sm(.5, 1.6, t) * (1 - sm(5.1, 5.5, t)), Rc = 10 + 110 * (1 - smoother((t - 4.75) / .55)) + 600 * (1 - smoother((t - 3.3) / 1.05));   // Rc: the map folds in toward the point, holds a few rings round it, then closes
    if (vis > 0) {
      y.lineCap = 'round';
      const base = 6 - phase, segs = iso(spacing, base, -2, 33);
      for (let L = -2; L < 34; L++) {
        const c = L * spacing + base; if (c <= 2) continue;
        const idx = ((L % 5) + 5) % 5 === 0, near = 1 - sm(0, 260, c);
        y.strokeStyle = '#ffffff';   // drawn plain, coloured below in one pass
        y.globalAlpha = (idx ? .75 : .42) * (.6 + .4 * near) * vis * sm(2, 18, c) * (1 - sm(Rc - 60, Rc, c)); if (y.globalAlpha < .01) continue; y.lineWidth = idx ? 1.3 : .7;
        const q = segs[L + 2]; y.beginPath(); for (let m = 0; m < q.length; m += 4) { y.moveTo(q[m], q[m + 1]); y.lineTo(q[m + 2], q[m + 3]); } y.stroke();
      }
      // iridescence: one sheen across the whole map, green through sea-green to violet, turning slowly
      { const a = .6 + t * .35, cx = Wc / 2, cy = Hc / 2, dx = Math.cos(a) * 340, dy = Math.sin(a) * 340, g = y.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
        g.addColorStop(0, G); g.addColorStop(.3, '#4fd8c4'); g.addColorStop(.5, VIOLET); g.addColorStop(.72, '#4fd8c4'); g.addColorStop(1, G);
        y.globalAlpha = 1; y.globalCompositeOperation = 'source-atop'; y.fillStyle = g; y.fillRect(0, 0, Wc, Hc); y.globalCompositeOperation = 'source-over'; }
      // names surface with the land, drift a little toward the point as it settles, and go before it does
      names.forEach(([set, i, px, py], n) => { const drift = .22 * smoother((t - 2.6) / 2), qx = px + (T[0] - px) * drift, qy = py + (T[1] - py) * drift, a = .62 * sm(0, 90, R - Math.hypot(px - O[0], py - O[1])) * (1 - sm(Rc - 60, Rc, Math.hypot(qx - T[0], qy - T[1])));
        if (a > 0) { y.globalAlpha = a; K.drawGlyph(y, set, i, qx, qy, 17, n % 3 ? MINT : '#cdbdff'); y.globalAlpha = a * .5; y.fillStyle = PALE; y.beginPath(); y.arc(qx, qy + 12, 1, 0, TAU); y.fill(); } });
      // the ripple's reach: the map only exists where the wave has been
      y.globalAlpha = 1; y.globalCompositeOperation = 'destination-in'; const g = y.createRadialGradient(O[0], O[1], Math.max(0, R - 90), O[0], O[1], Math.max(1, R)); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = g; y.fillRect(0, 0, Wc, Hc);
      x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'lighter'; x.drawImage(off, 0, 0); x.restore();
    }
    // the point: it gathers as the contours arrive, holds with two thin rings, and is the last to go
    const p = sm(3.2, 4.4, t), end = 1 - sm(5.15, 5.6, t);
    if (p > 0) { U.glow(T[0], T[1], 40, .3 * p * end, VIOLET); U.glow(T[0], T[1], 9, .8 * p * end, PALE);
      x.save(); x.strokeStyle = PALE; x.lineWidth = .8; for (const [r0, d0] of [[9, 0], [17, .25]]) { const k = sm(3.6 + d0, 4.4 + d0, t); x.globalAlpha = .5 * k * end * (1 - rel * .5); x.beginPath(); x.arc(T[0], T[1], r0 * (1 - .5 * rel), 0, TAU); x.stroke(); } x.restore(); }
    x.restore();
  }};
}

// ============================================================================================================================
// 3. SEAL. The four rings turn together, each its own way round, like tumblers, and settle back with the code in line. Then they draw in and nest
//    into one small astrolabe: a ruled limb closes round them, an eccentric ring of the sky slides into place and a violet rule swings up to point at
//    the code. One quiet pulse leaves the seal, 錠 becomes 開, and the seal opens like an iris: its rings widen and thin until they are gone.
export function solveSeal(K) {
  const {x, Wc, Hc, CXd, CYd, rings, codeA} = K, U = makeKit(K), D = 5.4;
  const spin = [2, -1, 1, -1].map(s => s * TAU);   // whole turns, so each ring lands where it started
  const nest = [{r: 40, w: 22}, {r: 66, w: 22}, {r: 92, w: 22}, {r: 118, w: 24}];   // the rings drawn in close, band against band
  const ang = (ri, t) => codeA(ri) + spin[ri] * smoother((t - .3 - (3 - ri) * .08) / 1.5);
  const geoAt = (ri, t) => { const k = smoother((t - 1.35) / 1.3), o = smoother((t - 4.05 - (3 - ri) * .06) / 1.1), g = rings[ri], n = nest[ri];
    const r = g.r + (n.r - g.r) * k, w = g.w + (n.w - g.w) * k; return {r: r + o * (70 + ri * 45), w: w * (1 + o * .5)}; };
  const LIMB = 150, CY1 = Hc / 2;   // the seal settles in the middle of the pad, where the ENTER row no longer needs room
  return {duration: D, frame(t) {
    const st = U.settle(t / .7), rel = sm(4.05, 5.0, t), nestK = smoother((t - 1.35) / 1.3), lock = sm(2.7, 3.3, t), pulse = clamp((t - 3.35) / 1.1);
    const cy = CYd + (CY1 - CYd) * nestK;
    K.ov.style.opacity = 1 - sm(4.6, 5.4, t); K.hint(sm(4.4, 5.4, t));
    const fadeRing = 1 - sm(4.15, 4.85, t);
    K.drawPad({t: T0 + t, ...st, cy, clip: true, centreA: (1 - sm(3.3, 3.75, t)) * (1 - .3 * sm(.2, 1, t)), ang: [0, 1, 2, 3].map(ri => ang(ri, t)), geo: [0, 1, 2, 3].map(ri => geoAt(ri, t)),
      glyphA: (1 - .4 * sm(.2, 1.4, t)) * fadeRing, ringLineA: (1 - .4 * nestK) * fadeRing, codeA: fadeRing, lineA: 1 - sm(.4, 1.6, t), frameA: 1 - sm(4.3, 5.1, t), face: 1 - .4 * rel, codeBlur: .8 - .4 * nestK});
    x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.translate(CXd, cy);
    // the limb: a thin outer ring with degree ticks, drawn round as the rings nest
    const lk = easeOut((t - 1.9) / 1.0), la = (1 - sm(4.1, 4.7, t)), lr = LIMB * (1 + .8 * smoother((t - 4.0) / 1.1));
    if (lk > 0 && la > 0) { x.globalAlpha = .7 * la; x.strokeStyle = PALE; x.lineWidth = .9; x.beginPath(); x.arc(0, 0, lr, -Math.PI / 2, -Math.PI / 2 + TAU * lk); x.stroke();
      x.lineWidth = .7; for (let d = 0; d < 180; d++) { const a = d / 180 * TAU; if (a > TAU * lk) break; const big = d % 15 === 0, mid = d % 5 === 0; x.globalAlpha = (big ? .8 : mid ? .5 : .28) * la; const r0 = lr + 2, r1 = lr + (big ? 10 : mid ? 6 : 3.5); x.beginPath(); x.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); x.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1); x.stroke(); }
      // twelve small glyphs round the limb, one per thirty degrees
      for (let d = 0; d < 12; d++) { const a = d / 12 * TAU + TAU / 24; if (a > TAU * lk) break; x.save(); x.rotate(a); x.globalAlpha = .5 * la; K.drawGlyph(x, 'khitan', d * 3, 0, -(lr + 20), 13, MINT); x.restore(); } }
    // the sky: an eccentric ring that slides into place across the nested rings, and a fainter equator
    const sk = smoother((t - 2.2) / 1.0), sa = sk * (1 - sm(3.9, 4.5, t));
    if (sa > 0) { x.globalAlpha = .42 * sa; x.strokeStyle = PALE; x.lineWidth = .8; x.beginPath(); x.arc(0, -24 - 40 * (1 - sk), 86, 0, TAU); x.stroke(); x.globalAlpha = .2 * sa; x.beginPath(); x.arc(0, 0, 142, 0, TAU); x.stroke(); }
    // the rule (violet): swings up from level to point through the code, with a small sight at each end
    const rk = smoother((t - 2.15) / 1.2), ra = sm(2.0, 2.6, t) * (1 - sm(3.9, 4.6, t));
    if (ra > 0) { x.save(); x.rotate(-Math.PI / 2 * (1 - rk)); x.globalAlpha = .9 * ra; x.strokeStyle = VIOLET; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, -LIMB + 2); x.lineTo(0, -44); x.moveTo(0, 44); x.lineTo(0, LIMB - 2); x.stroke();
      x.lineWidth = .9; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(-4, s * (LIMB - 16)); x.lineTo(4, s * (LIMB - 16)); x.moveTo(-4, s * (LIMB - 24)); x.lineTo(4, s * (LIMB - 24)); x.stroke(); }
      x.restore(); U.glow(CXd, cy - LIMB * .62, 30, .16 * lock * ra, VIOLET); }
    // the pulse: one soft ring leaves the seal, slowly
    if (pulse > 0 && pulse < 1) { const r = LIMB + 12 + 200 * easeOut(pulse), a = .45 * Math.sin(Math.PI * Math.min(1, pulse * 1.4)) * (1 - pulse);
      x.globalCompositeOperation = 'lighter'; x.strokeStyle = mixHex(PALE, VIOLET, pulse); x.lineWidth = 1.4 * (1 - pulse) + .4; x.globalAlpha = a; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); x.globalCompositeOperation = 'source-over'; }
    x.restore();
    if (pulse > 0 && pulse < 1) U.glow(CXd, cy, LIMB * 1.15, .16 * Math.sin(Math.PI * pulse), G);
    // 開 in the seal's heart, after the pulse
    const k = sm(3.35, 3.9, t) * (1 - sm(4.4, 5.0, t));
    if (k > 0) { x.save(); x.globalAlpha = k; x.font = `600 ${24 + 3 * k}px ${JFONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = G; x.shadowBlur = 10; x.fillStyle = PALE; x.fillText('開', CXd, cy + 1); x.restore(); }
  }};
}

// ============================================================================================================================
// Reduced motion (prefers-reduced-motion): 錠 becomes 開 in place and the overlay fades, 0.8 s.
export function solveReduced(K) {
  return {duration: .8, frame(t) {
    K.ov.style.opacity = 1 - sm(.25, .8, t); K.hint(0);
    K.drawPad({t: T0, markA: 0, enterA: 1 - sm(0, .3, t), centreA: 1 - sm(0, .25, t)});
    const x = K.x; x.save(); x.globalAlpha = sm(0, .25, t); x.font = `600 30px ${JFONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = G; x.shadowBlur = 12; x.fillStyle = PALE; x.fillText('開', K.CXd, K.CYd + 1); x.restore();
  }};
}

export const SOLVES = [
  {key: '0', label: 'Today', fn: solveToday, note: 'the real solve: everything turns white, 開 swells, O P E N rises, the pad vanishes at 3.6 s.'},
  {key: '1', label: 'Route', fn: solveRoute, note: 'the rings carry the four glyphs apart; a light walks a labyrinth route through them to a violet mark at the centre.'},
  {key: '2', label: 'Surfacing map', fn: solveMap, note: 'a ripple from the inner glyph raises a contour map through the pad, which settles and draws in to one point.'},
  {key: '3', label: 'Seal', fn: solveSeal, note: 'the rings turn like tumblers, nest into a small astrolabe, pulse once, and open like an iris.'},
];
