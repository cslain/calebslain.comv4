// Three ways the cipher door could answer a correct code. Each is a function solveXxx(ctx) that returns {name, duration, update(t), end()}.
// update(t) is a pure function of t (seconds since the last correct glyph was pressed): it rewrites every value it touches, so it can be
// played, scrubbed or replayed from any point. No timers, no sound, no particles, nothing flashes white, nothing shakes.
//
// HOW EACH ONE WOULD BE HOOKED INTO THE REAL DOOR (lab/worx/doors.js, glue at the end of lab/index.html)
//   Today: openLockPad(...) -> verdict(true) turns the glyphs white, swells 開 and lists O P E N for 3.6 s, then close() and onOpen() ->
//   H.unlock() -> D.playOpening(): the cogs spin up for 2.8 s (UNLOCK.k) and at k >= .82 ft.setDoor() lifts the door on its hinge.
//   With one of these: keep the pad's input and its verdict, drop the white 3.6 s verdict screen, and on a correct code
//     const s = solveXxx(ctx); drive s.update(t) from the door's own update(t, cam, ren) clock for s.duration seconds.
//   ctx maps onto the real door like this:
//     ctx.pad    the wall pad (KP.g): slotWorld(i), set({typed, flash, lift[], open}) -> the pad's canvas texture
//     ctx.fx     one additive overlay plane in front of the door and pad (a CanvasTexture); in the real door use a second plane at z .014
//                of the leaf group, or the same canvas in the door's portal scene
//     ctx.door.rings[i].mesh   the real MAIN_RINGS planes (n.rings[i].mesh), rotation.z = angle, material.color.setScalar(glow)
//     ctx.door.setDepth(f)     the real `deep` list: o.position.z = FACE - dz*P.depth*f
//     ctx.door.release(k) / swing(k)   UNLOCK.k's second half and DOORPOSE(P) (the door's lift on its hinge). Call D.playOpening() at the release moment
//                              so 4.0's own door lift runs; these two are the stand-in for it here.
//     ctx.door.leak(k)         a strip of light along one edge; in the real door this is a thin additive plane on the doorway frame.
//   The only shared code is makeKit() below (about 25 lines of drawing helpers); copy it with the chosen solve.

const TAU = Math.PI * 2;

function makeKit(ctx) {
  const {fx, PAL} = ctx, x = fx.x;
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const col = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`; };
  const path = pts => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return {pts, cum, L: cum.at(-1)}; };
  // a thin line of light along path p from its start to fraction f, with a faint wider halo and a small bright head
  const line = (p, f, a = 1, w = 1, head = true, hot = PAL.PALE) => {
    if (f <= 0 || a <= 0) return; const L = p.L * Math.min(1, f);
    const trace = () => { x.beginPath(); x.moveTo(...fx.px(...p.pts[0])); for (let i = 1; i < p.pts.length; i++) { if (p.cum[i] <= L) x.lineTo(...fx.px(...p.pts[i])); else { const u = (L - p.cum[i - 1]) / (p.cum[i] - p.cum[i - 1]), q = p.pts[i - 1], r = p.pts[i]; x.lineTo(...fx.px(q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u)); break; } } };
    x.lineCap = x.lineJoin = 'round';
    trace(); x.strokeStyle = col(PAL.G, .1 * a); x.lineWidth = 4.5 * w; x.stroke();
    trace(); x.strokeStyle = col(PAL.PALE, .78 * a); x.lineWidth = 1.1 * w; x.stroke();
    if (head && f < 1) { let i = 1; while (i < p.pts.length - 1 && p.cum[i] < L) i++; const u = (L - p.cum[i - 1]) / ((p.cum[i] - p.cum[i - 1]) || 1), q = p.pts[i - 1], r = p.pts[i]; glow(q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u, .016, .9 * a, hot); }
  };
  // a soft round glow, radius in metres, drawn at a wall point
  const glow = (wx, wy, rm, a, c = PAL.PALE, c2 = PAL.G) => { const [px, py] = fx.px(wx, wy), r = rm * fx.ppm, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, col(c, a)); g.addColorStop(.35, col(c2, a * .3)); g.addColorStop(1, col(c2, 0)); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); };
  const dot = (wx, wy, rpx, a, c = PAL.PALE) => { const [px, py] = fx.px(wx, wy); x.fillStyle = col(c, a); x.beginPath(); x.arc(px, py, rpx, 0, TAU); x.fill(); };
  const circle = (wx, wy, rm, a, w = 1, c = PAL.PALE) => { const [px, py] = fx.px(wx, wy); x.strokeStyle = col(c, a); x.lineWidth = w; x.beginPath(); x.arc(px, py, rm * fx.ppm, 0, TAU); x.stroke(); };
  return {rgb, col, path, line, glow, dot, circle};
}

// shared by all three: the pad. The last correct glyph has just gone in: its slot flashes once, softly, and the pad reads "full".
const padPress = (ctx, t, lift = [0, 0, 0, 0]) => ctx.pad.set({typed: 4, flash: ctx.ease.sm(0, .12, t) * (1 - ctx.ease.sm(.12, .8, t)), lift, open: t > 3.6 ? 1 : 0});

// ============================================================================================================================
// 1. STAR CHART. The four entered glyphs lift a few mm off the pad and glow. Thin lines of light join them in order, like a constellation,
//    then run on from the last one as a route: across the wall, over the door, bending at 45 and 90 degrees through a few marked stars,
//    to the edge of the door. Light pools there, the seam opens with a soft leak, the latch lets go and the door lifts.
export function solveStarChart(ctx) {
  const {ease, door, pad, fx, PAL} = ctx, K = makeKit(ctx), D = 4.9, x = fx.x;
  const P = [0, 1, 2, 3].map(i => pad.slotWorld(i)).map(v => [v.x, v.y]);
  const chart = K.path(P);                                   // O -> P -> E -> N
  const w = door.W / 2, S = [w, door.seamY];
  const route = K.path([P[3], [-w - .02, P[3][1] - .09], [-w, P[3][1] - .1], [-.22, 1.31], [-.10, 1.19], [-.10, .93], [.06, .77], [.24, .77], S]);
  const stars = [[-.22, 1.31], [-.10, 1.19], [-.10, .93], [.06, .77], [.24, .77]];
  // each chart segment gets its own slice of the glyph-to-glyph line; the route is one long line
  const seg = i => K.path([P[i], P[i + 1]]);
  const segs = [seg(0), seg(1), seg(2)];
  return {name: 'Star chart', duration: D,
    update(t) {
      fx.clear();
      const gf = 1 - ease.sm(3.55, 4.3, t);                   // everything drawn on the wall and door fades as the door lifts
      const lift = [0, 1, 2, 3].map(i => ease.out((t - (.12 + i * .13)) / .9));
      padPress(ctx, t, lift);
      for (let i = 0; i < 4; i++) { const k = lift[i]; if (k > 0) K.glow(P[i][0], P[i][1], .035 * pad.scale, .42 * k * gf, PAL.PALE); }
      segs.forEach((s, i) => K.line(s, ease.smoother((t - (.62 + i * .3)) / .42), gf, .9, true));
      for (let i = 0; i < 4; i++) K.circle(P[i][0], P[i][1], .011 * pad.scale, .7 * gf * ease.sm(0, .3, t - (.3 + i * .3)), .9);
      const rp = ease.smoother((t - 1.5) / 1.5);
      K.line(route, rp, gf, 1);
      // the marked stars on the route light as the line reaches them, each with a small glyph beside it
      stars.forEach(([sx, sy], i) => {
        const at = route.cum[i + 3] / route.L, k = ease.sm(at - .01, at + .08, rp); if (k <= 0) return;
        K.glow(sx, sy, .05, .32 * k * gf, PAL.PALE, PAL.ACC); K.circle(sx, sy, .008 + .006 * k, .85 * k * gf, .9); K.dot(sx, sy, 1.6, k * gf);
        x.save(); x.globalAlpha = .55 * k * gf; ctx.drawGlyph(x, 'lineara', 7 + i * 9, ...fx.px(sx + .035, sy + .028), 10, PAL.PALE); x.restore();
      });
      // pool at the seam, then the seam opens
      const pool = ease.smoother((t - 2.75) / .8);
      if (pool > 0) { K.glow(S[0], S[1], .03 + .09 * pool, .55 * pool * gf, PAL.PALE, PAL.ACC); K.circle(S[0], S[1], .02 + .05 * pool, .4 * pool * gf, .9, PAL.ACC); }
      door.frame(1 + .3 * ease.sm(2.4, 3.2, t) * (1 - ease.sm(3.4, 4.6, t)));
      door.leak(ease.smoother((t - 3.15) / 1.1) * .9);
      door.release((t - 3.5) / .7);
      door.swing((t - 3.75) / 1.15);
      fx.flush();
    },
    end() { this.update(D); }};
}

// ============================================================================================================================
// 2. CONTOUR REVEAL. A slow ripple leaves the pad. Where it passes, fine contour lines and circuit-like traces, with a few faint glyphs,
//    surface in the door for a moment, iridescent and low. They drift in toward the lock at the centre of the ring stack, one quiet pulse
//    goes out from it, the latch lets go and the door lifts.
export function solveContour(ctx) {
  const {ease, door, pad, fx, PAL} = ctx, K = makeKit(ctx), D = 4.9, x = fx.x, ppm = fx.ppm;
  const dw = Math.round(door.W * ppm), dh = Math.round(door.H * ppm), y0 = .0087 + door.H;   // door rect on the effects canvas: left edge -W/2, top y0
  const [dx0, dy0] = fx.px(-door.W / 2, y0);
  const origin = [pad.group.position.x, pad.group.position.y], lock = [0, door.centre.y];
  // -- the map, drawn once: contour lines of a smooth field, circuit-like traces, a scatter of faint glyphs, iridescent along the door's height
  const map = fx.canvas(dw, dh)[0], mx = map.getContext('2d');
  { let sd = 11; const rnd = () => ((sd = Math.imul(sd, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    const NX = 78, NY = 216, cell = dw / (NX - 1), cellY = dh / (NY - 1), P = [];   // value noise, a few octaves, plus a basin around the lock
    const lat = [8, 17, 33].map(n => Array.from({length: (n + 2) * (Math.round(n * dh / dw) + 2)}, rnd));
    const vn = (o, u, v) => { const n = [8, 17, 33][o], m = Math.round(n * dh / dw), a = u * n, b = v * m, i = Math.floor(a), j = Math.floor(b), fa = a - i, fb = b - j, s = q => q * q * (3 - 2 * q), L = lat[o], W2 = n + 2, g = (p, q) => L[q * W2 + p];
      return (g(i, j) * (1 - s(fa)) + g(i + 1, j) * s(fa)) * (1 - s(fb)) + (g(i, j + 1) * (1 - s(fa)) + g(i + 1, j + 1) * s(fa)) * s(fb); };
    const lx = (lock[0] + door.W / 2) / door.W, ly = (y0 - lock[1]) / door.H;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const u = i / (NX - 1), v = j / (NY - 1), r = Math.hypot((u - lx) * door.W, (v - ly) * door.H); P.push(.5 * vn(0, u, v) + .3 * vn(1, u, v) + .2 * vn(2, u, v) + .35 * Math.exp(-r * r / .1)); }
    const grd = mx.createLinearGradient(0, 0, dw * .4, dh); [[0, '#1eea8c'], [.22, '#58e8e8'], [.45, PAL.ACC], [.62, '#e49cff'], [.8, '#7ad0ff'], [1, '#1eea8c']].forEach(([o, c]) => grd.addColorStop(o, c));
    mx.strokeStyle = grd; mx.lineWidth = 1.3; mx.globalAlpha = 1; mx.beginPath();
    for (let lv = .24; lv < 1.0; lv += .08) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {   // marching squares, one segment per crossed cell
      const a = P[j * NX + i], b = P[j * NX + i + 1], c = P[(j + 1) * NX + i + 1], d = P[(j + 1) * NX + i], m = (a > lv) | (b > lv) << 1 | (c > lv) << 2 | (d > lv) << 3; if (m === 0 || m === 15) continue;
      const X = i * cell, Y = j * cellY, e = [[X + cell * (lv - a) / (b - a), Y], [X + cell, Y + cellY * (lv - b) / (c - b)], [X + cell * (lv - d) / (c - d), Y + cellY], [X, Y + cellY * (lv - a) / (d - a)]];
      const T = {1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]]}[m];
      for (const [p, q] of T) { mx.moveTo(...e[p]); mx.lineTo(...e[q]); } }
    mx.stroke();
    // circuit-like traces: straight runs that turn at 45 or 90 degrees and end in small pads
    mx.globalAlpha = .55; mx.lineWidth = 1;
    for (let k = 0; k < 16; k++) { let px_ = rnd() * dw, py_ = rnd() * dh, dir = Math.floor(rnd() * 4) * Math.PI / 2; mx.beginPath(); mx.moveTo(px_, py_);
      for (let s = 0; s < 4; s++) { const len = (.04 + rnd() * .12) * ppm; px_ += Math.cos(dir) * len; py_ += Math.sin(dir) * len; mx.lineTo(px_, py_); dir += (rnd() < .5 ? 1 : -1) * (rnd() < .5 ? Math.PI / 4 : Math.PI / 2); }
      mx.stroke(); mx.beginPath(); mx.arc(px_, py_, 2.5, 0, TAU); mx.stroke(); }
    mx.globalAlpha = .6; const sets = ['lineara', 'phaistos', 'meroitic', 'szekely', 'cuneiform', 'brahmi'];
    for (let k = 0; k < 44; k++) ctx.drawGlyph(mx, sets[k % sets.length], k * 5 + 2, rnd() * (dw - 24) + 12, rnd() * (dh - 24) + 12, 13 + rnd() * 8, k % 3 ? PAL.PALE : PAL.ACC);
  }
  const tmp = fx.canvas(dw, dh)[0], tx = tmp.getContext('2d');
  const RMAX = 1.9;
  // brightness of the map at a distance d (m) behind the ripple's front: it surfaces quickly, then settles low and fades
  const prof = u => (1 - Math.exp(-u / .035)) * (.2 + .8 * Math.exp(-u / .35));
  return {name: 'Contour reveal', duration: D,
    update(t) {
      fx.clear();
      const gf = 1 - ease.sm(3.7, 4.4, t);
      padPress(ctx, t, [0, 0, 0, 0]);
      const R = RMAX * ease.inOut((t - .2) / 2.3), conv = ease.smoother((t - 2.5) / .9), pulse = (t - 3.35) / .55;
      K.glow(origin[0], origin[1], .09, .3 * ease.sm(0, .2, t) * (1 - ease.sm(.4, 1.2, t)), PAL.PALE);
      if (R > .01) {
        // the ripple's front: a thin pale ring, fading as it widens
        K.circle(origin[0], origin[1], R, .3 * (1 - R / RMAX) * (1 - conv) * gf, 1);
        // the map, masked by where the ripple has been, then by how far the converge has drawn in toward the lock
        tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1; tx.clearRect(0, 0, dw, dh); tx.drawImage(map, 0, 0);
        tx.globalCompositeOperation = 'destination-in';
        const [ox, oy] = [(origin[0] + door.W / 2) * ppm, (y0 - origin[1]) * ppm], g = tx.createRadialGradient(ox, oy, 0, ox, oy, RMAX * ppm);
        for (let s = 0; s <= 28; s++) { const d = s / 28 * RMAX; g.addColorStop(s / 28, `rgba(0,0,0,${d < R ? prof(R - d) : 0})`); }
        tx.fillStyle = g; tx.fillRect(0, 0, dw, dh);
        if (conv > 0) { const [lx, ly] = [(lock[0] + door.W / 2) * ppm, (y0 - lock[1]) * ppm], rc = Math.max(.03, 1.5 * (1 - conv)) * ppm, g2 = tx.createRadialGradient(lx, ly, 0, lx, ly, rc);
          g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(.6, 'rgba(0,0,0,.9)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); tx.fillStyle = g2; tx.fillRect(0, 0, dw, dh); }
        x.save(); x.globalAlpha = .75 * gf * (1 + .5 * conv * (1 - conv) * 2); x.drawImage(tmp, dx0, dy0); x.restore();
        // the field draws in: closed contours tighten round the lock like water finding a drain
        if (conv > 0 && conv < 1) { x.save(); x.beginPath(); x.rect(dx0, dy0, dw, dh); x.clip();
          for (let k = 0; k < 7; k++) { const rk = (.2 + .2 * k) * (1 - .92 * ease.smoother(conv)); K.circle(lock[0], lock[1], Math.max(.012, rk), .5 * Math.sin(Math.PI * conv) * gf * (1 - k / 10), 1.1, k % 2 ? PAL.ACC : PAL.PALE); }
          x.restore(); }
      }
      if (conv > 0) K.glow(lock[0], lock[1], .18, .28 * conv * (1 - ease.sm(0, 1, pulse)) * gf, PAL.PALE, PAL.ACC);
      // one quiet pulse out of the lock
      if (pulse > 0 && pulse < 1) { const e = ease.out(pulse); K.circle(lock[0], lock[1], .04 + .4 * e, .55 * (1 - pulse) * (1 - pulse) * gf, 1.4); K.glow(lock[0], lock[1], .12, .3 * (1 - pulse) * gf); }
      const pg = pulse > 0 ? Math.sin(Math.PI * Math.min(1, pulse)) : 0;
      door.rings.forEach((r, i) => door.ringGlow(i, 1 + .55 * pg + .15 * conv)); door.slot.material.color.setScalar(1 + .6 * pg);
      door.frame(1 + .2 * pg);
      door.leak(ease.smoother((t - 3.65) / 1.0) * .8);
      door.release((t - 3.6) / .7);
      door.swing((t - 3.75) / 1.15);
      fx.flush();
    },
    end() { this.update(D); }};
}

// ============================================================================================================================
// 3. ASTROLABE. The glyph rings of the stack, which wait at odd angles, turn at their own speeds and click into line one by one from the
//    outside in. Each click sends a short glint round its ring. When the last one has lined up the rings sink flush with the face,
//    the latch lets go and the door lifts.
export function solveAstrolabe(ctx) {
  const {ease, door, pad, fx, PAL} = ctx, K = makeKit(ctx), D = 4.9, x = fx.x;
  const order = [7, 6, 5, 4, 3, 2, 1, 0, 8];                       // outer to inner, the core last
  const t0 = .2, tClick = order.map((_, j) => 1.0 + j * .26);       // the last one clicks at 3.08
  const turns = [3, 2, 3, 2, 3, 2, 3, 2, 1];
  const tEnd = tClick.at(-1);
  const clickOf = i => tClick[order.indexOf(i)];
  const cx = door.centre.x, cy = door.centre.y;
  const glint = (i, s, a) => {                                      // two short arcs of light leave the slot at the top and meet at the bottom
    const r = door.rings[i], rr = r.r + r.w / 2, wz = door.leaf.position.z + r.mesh.position.z, span = .9, a0 = Math.PI / 2;
    for (const dir of [1, -1]) { const head = ease.smoother(s / .6) * Math.PI;
      x.lineCap = 'round'; for (let q = 0; q < 18; q++) { const ang = a0 + dir * Math.max(0, head - q * span / 18), p1 = fx.onPlane(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, wz), p2 = fx.onPlane(cx + Math.cos(ang - dir * .04) * rr, cy + Math.sin(ang - dir * .04) * rr, wz);
        const fade = (1 - q / 18) * (1 - ease.sm(.35, 1, s / .6)); x.strokeStyle = K.col(q ? PAL.PALE : '#d8ffec', .85 * a * fade); x.lineWidth = q < 3 ? 2.4 : 1.4; x.beginPath(); x.moveTo(...fx.px(...p1)); x.lineTo(...fx.px(...p2)); x.stroke(); } }
  };
  return {name: 'Astrolabe', duration: D,
    update(t) {
      fx.clear();
      const gf = 1 - ease.sm(3.6, 4.3, t);
      padPress(ctx, t, [0, 0, 0, 0]);
      K.glow(...[pad.slotWorld(3).x, pad.slotWorld(3).y], .05, .35 * ease.sm(0, .12, t) * (1 - ease.sm(.1, .9, t)), PAL.PALE);
      door.rings.forEach((r, i) => {
        const tc = clickOf(i), s = t - tc, tf = tc - t0, p = Math.min(1, Math.max(0, (t - t0) / tf)), E = 1 - Math.pow(1 - p, 3);
        const step = r.core ? TAU / 30 : TAU / r.n, travel = (r.rest + r.dir * TAU * turns[order.indexOf(i)]) * (1 - E);
        const click = s > 0 ? r.dir * step * .2 * Math.exp(-s / .07) * Math.cos(s * 38) * ease.sm(0, .03, s) : 0;
        r.mesh.rotation.z = (t <= t0 ? r.rest : travel) + click;
        const lit = s > 0 ? .15 + .7 * Math.exp(-s / .4) : 0; door.ringGlow(i, 1 + lit);
        if (s > 0 && s < .75 && !r.core) glint(i, s, gf);
        if (s > 0 && s < .5) door.slot.material.color.setScalar(1 + .5 * Math.exp(-s / .15));
      });
      if (t > tEnd + .02) door.slot.material.color.setScalar(1 + .25 * ease.sm(tEnd, tEnd + .6, t));
      // the stack sinks flush, the frame warms a little, the latch lets go, the door lifts
      door.swing((t - 3.8) / 1.1);
      door.setDepth(1 - ease.smoother((t - (tEnd + .05)) / .6));
      door.frame(1 + .25 * ease.sm(tEnd, tEnd + .5, t) * (1 - ease.sm(3.7, 4.6, t)));
      door.release((t - 3.55) / .6);
      door.leak(ease.smoother((t - 3.7) / 1.0) * .65);
      fx.flush();
    },
    end() { this.update(D); }};
}

// Reduced-motion version for all three: no travel, no turning, no swing. The pad lights, the frame warms, the door fades to the light behind it. 1.6 s.
export function solveReduced(ctx, label = 'Fade') {
  const {ease, door, pad, fx} = ctx, D = 1.6;
  return {name: label + ' (reduced motion)', duration: D,
    update(t) {
      fx.clear(); padPress(ctx, t);
      door.rings.forEach((r, i) => { r.mesh.rotation.z = r.rest * (1 - ease.smoother((t - .1) / 1.1)); door.ringGlow(i, 1 + .3 * ease.sm(.1, .6, t) * (1 - ease.sm(.8, 1.4, t))); });
      door.frame(1 + .25 * ease.sm(.1, .7, t) * (1 - ease.sm(1, 1.6, t)));
      door.leak(ease.smoother((t - .5) / .8) * .6); door.release(0); door.swing(ease.smoother((t - .6) / .9));
      fx.flush();
    },
    end() { this.update(D); }};
}

export const SOLVES = [
  {key: '1', fn: solveStarChart, label: 'Star chart', note: 'The four glyphs lift and are joined by lines of light. The line runs on across the door to its edge, pools, and the seam opens.'},
  {key: '2', fn: solveContour, label: 'Contour reveal', note: 'A slow ripple leaves the pad. Contours, traces and faint glyphs surface in the door, draw in to the lock, one quiet pulse, open.'},
  {key: '3', fn: solveAstrolabe, label: 'Astrolabe', note: 'The door\'s own rings turn at different speeds and click into line one by one, a glint round each. They sink flush and the door releases.'},
];
