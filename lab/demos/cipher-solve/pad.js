// The cipher door's lock pad, as openLockPad('dial') in lab/worx/doors.js draws it (read only; copied here because doors.js keeps it inside
// openLockPad). Same 460 x 640 canvas, same overlay CSS, same four glyph rings, slot wedge, 錠 centre, ENTER pill and solved screen.
// drawPad(o) with no options is the real pad before the solve; o.ok + o.since is today's solved screen, line for line.
// The extra options (alphas, ring angles and radii) only scale what is already drawn, so the three new solves start from the exact real look.
import GMETA from '../../worx/glyphs/glyphs.js';

export const TAU = Math.PI * 2;
export const G = '#1eea8c';
export const JFONT = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif';
export const CODE = [1, 9, 0, 7];
export const sm = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + src)); i.src = src; });

// the overlay exactly as openLockPad builds it
export function makeOverlay(parent = document.body) {
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(0,5,3,.74);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);font:12px ui-monospace,monospace;color:#8dffc6';
  const cv = document.createElement('canvas'), Wc = 460, Hc = 640, dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Wc * dpr; cv.height = Hc * dpr;
  cv.style.cssText = `width:${Wc}px;height:${Hc}px;max-width:94vw;max-height:88vh;object-fit:contain;touch-action:none;cursor:default`;
  ov.append(cv); parent.append(ov);
  return {ov, cv, x: cv.getContext('2d'), Wc, Hc, dpr};
}

export async function makePad({x, Wc, Hc, dpr}) {
  const atlas = await loadImg(new URL('../../worx/glyphs/atlas.webp', import.meta.url).href);
  const tints = {};
  const glyphTint = col => { if (!tints[col]) { const c = document.createElement('canvas'); c.width = atlas.width; c.height = atlas.height; const y = c.getContext('2d'); y.drawImage(atlas, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = col; y.fillRect(0, 0, c.width, c.height); tints[col] = c; } return tints[col]; };
  const drawGlyph = (x, set, i, cx, cy, size, col = G) => { const s = GMETA.sets[set]; if (!s) return; const j = s.start + ((i % s.count) + s.count) % s.count, C = GMETA.cell, cols = GMETA.cols; x.drawImage(glyphTint(col), (j % cols) * C, Math.floor(j / cols) * C, C, C, cx - size / 2, cy - size / 2, size, size); };
  const glowText = (s, px, py, size, col = '#8dffc6', blur = 14) => { x.save(); x.font = `600 ${size}px ${JFONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#1eea8c'; x.shadowBlur = blur; x.fillStyle = col; x.fillText(s, px, py); x.restore(); };
  const frame = (a = 1) => { x.save(); x.globalAlpha = a; x.strokeStyle = '#1eea8c'; x.lineWidth = 2; x.shadowColor = '#1eea8c'; x.shadowBlur = 16; x.strokeRect(10, 10, Wc - 20, Hc - 20); x.shadowBlur = 0; x.globalAlpha = .4 * a; x.lineWidth = 1; x.strokeRect(18, 18, Wc - 36, Hc - 36); x.restore(); };
  const rings = [{r: 46, w: 34, set: 'lock', base: 0, n: 10, lat: 'N', script: 'Meroitic', when: '2nd c. BC'}, {r: 84, w: 34, set: 'lock', base: 10, n: 10, lat: 'E', script: 'Cypriot', when: 'c. 800 BC'}, {r: 122, w: 34, set: 'lock', base: 20, n: 10, lat: 'P', script: 'Old Sogdian', when: '4th c.'}, {r: 160, w: 36, set: 'lock', base: 30, n: 10, lat: 'O', script: 'Cherokee', when: '1821'}];
  const CXd = Wc / 2, CYd = 268;
  const codeA = i => -CODE[i] * TAU / rings[i].n;   // the ring angle that puts its code glyph under the slot (the state at the moment of the solve)

  // o: t (seconds, drives the breathing), ok/since (today's solved screen), hk (ENTER hover), and the demo's extra knobs, all 1 by default:
  //   face (the pad's dark fill), frameA, ringLineA, glyphA (other glyphs), codeA (code glyphs), markA (the dashed ring and brackets round each code glyph),
  //   clip (keep rings inside the inner frame), cy (centre height), slotA, centreA (錠), lineA (rule above ENTER), enterA, ang[i] (ring angles), geo[i] = {r, w} (ring radii), codeCol (code glyph colour)
  function drawPad(o = {}) {
    const cy = o.cy ?? CYd, t = o.t ?? 0, ok = !!o.ok, since = o.since ?? 0, bad = false, hk = o.hk ?? 0;
    const A = k => o[k] ?? 1;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, Wc, Hc);
    x.globalAlpha = A('face'); x.fillStyle = 'rgba(1,4,2,.94)'; x.fillRect(0, 0, Wc, Hc); x.globalAlpha = 1;
    x.save(); frame(A('frameA'));
    const hi = ok ? '#ffffff' : bad ? '#ff4a3a' : '#1eea8c';
    if (o.clip) { x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); }   // demo knob: keep widened rings inside the inner frame
    rings.forEach((g0, ri) => {
      const g = {...g0, ...(o.geo?.[ri] || {})}, a = o.ang?.[ri] ?? codeA(ri);
      x.save(); x.translate(CXd, cy);
      if (A('ringLineA') > 0) { x.globalAlpha = A('ringLineA'); x.strokeStyle = hi; x.lineWidth = 1.4; x.shadowColor = hi; x.shadowBlur = 10; x.beginPath(); x.arc(0, 0, g.r, 0, TAU); x.stroke(); x.beginPath(); x.arc(0, 0, g.r + g.w, 0, TAU); x.stroke(); x.shadowBlur = 0; x.globalAlpha = 1; }
      x.rotate(a);
      for (let i = 0; i < g.n; i++) {
        x.save(); x.rotate(i / g.n * TAU); const under = Math.abs(wrap(a + i / g.n * TAU)) < TAU / g.n / 2; x.globalCompositeOperation = 'lighter'; const isCode = i === CODE[ri];
        const cy0 = -(g.r + g.w / 2); x.save(); x.globalCompositeOperation = 'source-over';
        if (isCode && !ok) {
          const mk = A('markA'), br = (.5 + .5 * Math.sin(t * 4.2 + ri * 1.3)) * mk, sc = 1 + (.12 + .3 * br) * mk, ca = A('codeA');
          if (mk > 0 && ca > 0) {
            x.save(); x.globalAlpha = mk * ca; x.translate(0, cy0); x.shadowColor = '#1eea8c'; x.shadowBlur = 18 + 22 * br; x.strokeStyle = '#1eea8c'; x.lineWidth = 1.6;
            x.setLineDash([4, 3]); x.lineDashOffset = -t * 18; x.beginPath(); x.arc(0, 0, g.w * .62, 0, TAU); x.stroke(); x.setLineDash([]);
            x.lineWidth = 2; x.rotate(t * .9 * (ri % 2 ? 1 : -1)); for (let q = 0; q < 4; q++) { x.rotate(TAU / 4); x.beginPath(); x.arc(0, 0, g.w * .8, -.28, .28); x.stroke(); } x.restore();
          }
          if (ca > 0) { x.globalAlpha = ca; x.shadowColor = '#1eea8c'; for (let k = 0; k < 3; k++) { x.shadowBlur = (14 + 20 * br) * (1 - k * .25) * (o.codeBlur ?? 1); drawGlyph(x, g.set, g.base + i, 0, cy0, g.w * .72 * sc, o.codeCol || G); } }
        } else {
          const glow = ok ? 26 : under ? 7 : 0; if (glow) { x.shadowColor = '#1eea8c'; x.shadowBlur = glow; } x.globalAlpha = (ok || under ? 1 : .42) * A('glyphA');
          if (x.globalAlpha > 0) { drawGlyph(x, g.set, g.base + i, 0, cy0, g.w * .66, G); if (ok) { x.shadowBlur = 14; drawGlyph(x, g.set, g.base + i, 0, cy0, g.w * .66, G); } }
        }
        x.restore(); x.restore();
      }
      x.restore();
    });
    if (o.clip) x.restore();
    // the slot: a clean wedge, one glyph wide, through all four rings, with its marker on top
    if (A('slotA') > 0) {
      const sw = TAU / 10, ro = rings[3].r + rings[3].w + 5, rin = rings[0].r - 3, a0 = -Math.PI / 2 - sw / 2, a1 = -Math.PI / 2 + sw / 2, c2 = ok ? '#ffffff' : '#c8ffe4'; x.save(); x.translate(CXd, cy); const sa = A('slotA');
      x.beginPath(); x.arc(0, 0, ro, a0, a1); x.arc(0, 0, rin, a1, a0, true); x.closePath(); x.globalAlpha = .08 * sa; x.fillStyle = '#1eea8c'; x.fill(); x.globalAlpha = sa;
      x.strokeStyle = c2; x.lineWidth = 1.2; x.shadowColor = '#1eea8c'; x.shadowBlur = 10; x.lineJoin = 'round'; x.stroke(); x.shadowBlur = 0;
      x.fillStyle = c2; x.beginPath(); x.moveTo(0, -ro - 5); x.lineTo(-6, -ro - 15); x.lineTo(6, -ro - 15); x.closePath(); x.fill(); x.restore();
    }
    // the centre: 錠 (today's solve dissolves it into 開)
    if (ok) {
      const a0 = 1 - sm(0, .35, since), a1 = sm(.18, .75, since), e1 = a1 * a1 * (3 - 2 * a1);
      if (a0 > 0) { x.save(); x.globalAlpha = a0; x.translate(CXd, CYd + 1); x.scale(1 - .2 * (1 - a0), 1 - .2 * (1 - a0)); glowText('錠', 0, 0, 30, '#8dffc6', 14); x.restore(); }
      if (a1 > 0) { x.save(); x.globalAlpha = a1; x.translate(CXd, CYd + 2); const sc = .82 + .18 * e1; x.scale(sc, sc); glowText('開', 0, 0, 38, '#ffffff', 10 + 16 * e1); x.restore(); }
    } else if (A('centreA') > 0) { x.save(); x.globalAlpha = A('centreA'); glowText('錠', CXd, cy + 1, 30, '#8dffc6', 14); x.restore(); }
    // bottom: the rule, the four scripts once it opens, the ENTER pill before
    x.save(); x.strokeStyle = '#1eea8c'; x.globalAlpha = (.35 + (ok ? .45 * Math.sin(Math.PI * Math.min(1, since / 1.2)) : 0)) * A('lineA'); x.lineWidth = 1; x.beginPath(); x.moveTo(44, 496); x.lineTo(Wc - 44, 496); x.stroke(); x.restore();
    if (ok) {
      const cols = rings.slice().reverse();
      cols.forEach((g, i) => {
        const fi = sm(.3 + .13 * i, .95 + .13 * i, since); if (fi <= 0) return; const cx = Wc / 2 + (i - 1.5) * 96; x.save(); x.globalAlpha = fi; x.translate(0, (1 - fi) * 10); x.save(); x.shadowColor = '#1eea8c'; x.shadowBlur = 14; drawGlyph(x, g.set, g.base + CODE[rings.indexOf(g)], cx, 522, 30, G); x.restore();
        glowText(g.lat, cx, 566, 30, '#ffffff', 18); x.font = '600 9px ui-monospace,monospace'; x.fillStyle = '#8dffc6'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.save(); x.letterSpacing = '1.5px'; x.fillText(g.script.toUpperCase(), cx, 596); x.restore(); if (g.when) { x.save(); x.font = '500 9px ui-monospace,monospace'; x.globalAlpha = .6; x.letterSpacing = '.5px'; x.fillText(g.when, cx, 610); x.restore(); }
        if (i) { x.save(); x.strokeStyle = '#1eea8c'; x.globalAlpha = .25 * fi; x.beginPath(); x.moveTo(cx - 48, 512); x.lineTo(cx - 48, 614); x.stroke(); x.restore(); } x.restore();
      });
    }
    const pa = (ok ? 1 - sm(0, .32, since) : 1) * A('enterA');
    if (pa > 0) {
      const bx0 = Wc / 2 - 86, by0 = 522, bw = 172, bh = 46, rr = 23; x.save(); x.beginPath(); x.moveTo(bx0 + rr, by0); x.arcTo(bx0 + bw, by0, bx0 + bw, by0 + bh, rr); x.arcTo(bx0 + bw, by0 + bh, bx0, by0 + bh, rr); x.arcTo(bx0, by0 + bh, bx0, by0, rr); x.arcTo(bx0, by0, bx0 + bw, by0, rr); x.closePath();
      x.globalAlpha = (.08 + .16 * hk) * pa; x.fillStyle = hi; x.fill(); x.globalAlpha = pa; x.strokeStyle = hi; x.lineWidth = 1.4 + .6 * hk; x.shadowColor = hi; x.shadowBlur = 10 + 12 * hk; x.stroke(); x.restore();
      x.save(); x.globalAlpha = pa; glowText('ENTER   入', Wc / 2, by0 + bh / 2 + 1, 17, '#8dffc6', 14 + 6 * hk); x.restore();
    }
    x.restore();
  }
  // where ring ri's code glyph sits (canvas units) when the ring is at angle a and radius geo
  const codePos = (ri, a = codeA(ri), geo, cy = CYd) => { const g = {...rings[ri], ...(geo || {})}, th = a + CODE[ri] * TAU / g.n, rr = g.r + g.w / 2; return [CXd + Math.sin(th) * rr, cy - Math.cos(th) * rr]; };
  return {drawPad, drawGlyph, glowText, glyphTint, rings, CXd, CYd, codeA, codePos, x, Wc, Hc, dpr};
}
