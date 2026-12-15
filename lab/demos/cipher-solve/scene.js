// Stand-in for the lab's cipher door and its wall keypad, built to judge the solve animations on their own (no gallery).
// Look is copied from lab/worx/doors.js (read only): the same glyph atlas, the "Halos" door's main ring stack, reading slot and cog train,
// green neon frame (#1eea8c), the wall pad with four numeral dials, and the four lock glyphs O P E N. Nothing in lab/worx is edited.
// World units are metres. The wall is the plane z = 0, the visitor stands at +z. The door is 0.76 x 2.131 m, bottom on the floor.
import * as THREE from 'three';
import GMETA from '../../worx/glyphs/glyphs.js';

export const PAL = {G: '#1eea8c', PALE: '#b8ffd9', WHITE: '#eafff4', DARK: '#010302', ACC: '#b79cff'};   // accent: the violet of the door's own far nebula
const TAU = Math.PI * 2;
const sm = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const smoother = k => { k = Math.min(1, Math.max(0, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
// ease.sm(a, b, v): smoothstep between a and b. out(k), smoother(k), inOut(k): k is 0..1
export const ease = {sm, inOut: smoother, smoother, out: k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3)};

const W = .76, DH = .1693, H = 1.962, HT2 = H + DH, UPM = .76 / 256, FACE = .015;   // same numbers as doors.js
const MY = 162, CX = 128, HT = 3.4, PCH = 6.6, GAP = .22;
const DEPTH = .4;                 // doors.js uses 2.2 x its dz list; compressed here so the whole well fits inside a leaf that has to swing
const JFONT = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","IPAGothic",serif';
const KNUM = [...'〇一二三四五六七八九'];
export const CODE = [1, 9, 0, 7];                    // the dial positions that open the real lock (outer ring first)
export const LOCK_GLYPHS = [{set: 'lock', i: 30 + 7}, {set: 'lock', i: 20}, {set: 'lock', i: 10 + 9}, {set: 'lock', i: 1}];   // O P E N, the order the real solved screen reads them

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + src)); i.src = src; });

export async function buildStage(host, opts = {}) {
  const PAD_SCALE = opts.padScale ?? 1.5;           // 1 = the real 13 x 22 cm pad. 1.5 by default so the glyphs are big enough to judge
  const reduced = !!opts.reduced;
  const atlas = await loadImg(new URL('../../worx/glyphs/atlas.webp', import.meta.url).href);
  const tints = {};
  const tint = col => tints[col] || (tints[col] = (() => { const [c, x] = canvas(atlas.width, atlas.height); x.drawImage(atlas, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; })());
  const drawGlyph = (x, set, i, cx, cy, size, col = PAL.G) => {
    const s = GMETA.sets[set]; if (!s) return; const j = s.start + ((i % s.count) + s.count) % s.count, C = GMETA.cell;
    x.drawImage(tint(col), (j % GMETA.cols) * C, Math.floor(j / GMETA.cols) * C, C, C, cx - size / 2, cy - size / 2, size, size);
  };

  // ---------- renderer, camera, room ----------
  const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setClearColor(0x010302);
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x010302, .16);
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, .05, 40);
  const views = {visitor: {p: [-.08, 1.3, 2.7], l: [-.06, 1.02, 0]}, close: {p: [-.36, 1.38, .95], l: [-.44, 1.34, 0]}};
  let view = 'visitor', viewK = 0, mx = 0, my = 0;
  const camP = new THREE.Vector3(), camL = new THREE.Vector3();
  const placeCamera = () => {
    const a = views.visitor, b = views.close, k = ease.smoother(viewK);
    camP.set(a.p[0] + (b.p[0] - a.p[0]) * k + mx * .05, a.p[1] + (b.p[1] - a.p[1]) * k + my * .03, a.p[2] + (b.p[2] - a.p[2]) * k);
    camL.set(a.l[0] + (b.l[0] - a.l[0]) * k, a.l[1] + (b.l[1] - a.l[1]) * k, 0);
    camera.position.copy(camP); camera.lookAt(camL); camera.updateMatrixWorld();
  };
  const resize = () => { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 1.2 ? 70 : 50; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(host); resize();

  scene.add(new THREE.AmbientLight(0x7d9a8e, .9));
  const keyLight = new THREE.PointLight(0x2aff9a, 2.2, 6, 2); keyLight.position.set(0, 1.3, 1.0); scene.add(keyLight);
  const leakLight = new THREE.PointLight(0xc9ffe6, 0, 4, 2); leakLight.position.set(0, 1.0, -.6); scene.add(leakLight);

  // wall: dark train-wood panels with a quiet grain, cut by the doorway; behind it a deep recess that the open door shows
  const [wc, wx] = canvas(512, 512); wx.fillStyle = '#17120e'; wx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) { const x0 = i * 64; wx.fillStyle = `rgba(${28 + (i * 7) % 11},${21 + (i * 5) % 8},${15},1)`; wx.fillRect(x0 + 2, 0, 60, 512); wx.fillStyle = 'rgba(0,0,0,.55)'; wx.fillRect(x0, 0, 2, 512); }
  let sd = 5; const rnd = () => ((sd = Math.imul(sd, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 700; i++) { wx.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '70,50,32'},${.04 + .06 * rnd()})`; wx.fillRect(rnd() * 512, rnd() * 512, 1, 8 + rnd() * 60); }
  const wallTex = new THREE.CanvasTexture(wc); wallTex.colorSpace = THREE.SRGBColorSpace; wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(5, 3.4); wallTex.anisotropy = 8;
  const wallMat = new THREE.MeshStandardMaterial({map: wallTex, roughness: .8, metalness: .05});
  const OPW = W + .012, OPH = HT2 + .012, OPY = .0087 + HT2 / 2;   // opening in the wall
  const box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); scene.add(o); return o; };
  const WALLW = 8, WALLH = 3.4;
  box(WALLW / 2 - OPW / 2, WALLH, .5, -(OPW / 2 + (WALLW / 2 - OPW / 2) / 2), WALLH / 2, -.25, wallMat);
  box(WALLW / 2 - OPW / 2, WALLH, .5, (OPW / 2 + (WALLW / 2 - OPW / 2) / 2), WALLH / 2, -.25, wallMat);
  box(OPW, WALLH - (OPY + OPH / 2), .5, 0, (OPY + OPH / 2 + WALLH) / 2, -.25, wallMat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 12), new THREE.MeshStandardMaterial({color: 0x0b0d0c, roughness: .55, metalness: .3}));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 2); scene.add(floor);
  const darkMat = new THREE.MeshBasicMaterial({color: 0x010201, side: THREE.BackSide});
  const recess = new THREE.Mesh(new THREE.BoxGeometry(OPW, OPH + 1.2, 3), darkMat); recess.position.set(0, OPY + .6, -1.5); scene.add(recess);   // the stairwell, black
  const [rc, rx] = canvas(256, 512); { const g = rx.createRadialGradient(128, 380, 4, 128, 330, 250); g.addColorStop(0, 'rgba(230,255,240,.9)'); g.addColorStop(.35, 'rgba(70,240,170,.45)'); g.addColorStop(1, 'rgba(10,60,40,0)'); rx.fillStyle = g; rx.fillRect(0, 0, 256, 512); }
  const rTex = new THREE.CanvasTexture(rc); rTex.colorSpace = THREE.SRGBColorSpace;
  const recessGlow = new THREE.Mesh(new THREE.PlaneGeometry(OPW, OPH), new THREE.MeshBasicMaterial({map: rTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false}));
  recessGlow.position.set(0, OPY, -2.9); scene.add(recessGlow);
  // soft pool of green on the floor and a faint halo round the neon, standing in for the lab's low bloom
  const [fc, fx0] = canvas(256, 256); { const g = fx0.createRadialGradient(128, 128, 2, 128, 128, 128); g.addColorStop(0, 'rgba(30,234,140,.30)'); g.addColorStop(1, 'rgba(30,234,140,0)'); fx0.fillStyle = g; fx0.fillRect(0, 0, 256, 256); }
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(fc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55}));
  floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.set(0, .004, .8); scene.add(floorGlow);

  // ---------- the door ----------
  const hinge = new THREE.Group(); hinge.position.set(0, .0087 + HT2, 0); scene.add(hinge);
  const leaf = new THREE.Group(); leaf.position.set(0, -HT2 / 2, 0); hinge.add(leaf);
  const leafMats = [];                                   // every material that the reduced-motion fade has to dim: [material, base opacity]
  const reg = (m, base = 1) => { m.transparent = true; leafMats.push([m, base]); return m; };
  const barMat = reg(new THREE.MeshStandardMaterial({color: 0x040605, roughness: .55, metalness: .25}));
  for (const [w, h, px, py] of [[W, .035, 0, (HT2 - .035) / 2], [W, .035, 0, -(HT2 - .035) / 2], [.035, HT2, (W - .035) / 2, 0], [.035, HT2, -(W - .035) / 2, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), barMat); m.position.set(px, py, 0); leaf.add(m); }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W - .07, HT2 - .07), reg(new THREE.MeshBasicMaterial({color: 0x010302}))); back.position.z = -.24; leaf.add(back);
  const tubeMats = [];
  { const hw = W / 2 - .03, hh = HT2 / 2 - .03, e = .008, mk = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, e), reg(new THREE.MeshBasicMaterial({color: new THREE.Color(0x1eea8c).multiplyScalar(1.15), toneMapped: false}))); m.position.set(x, y, .02); leaf.add(m); tubeMats.push(m.material); };
    mk(2 * hw, e, 0, hh); mk(2 * hw, e, 0, -hh); mk(e, 2 * hh, hw, 0); mk(e, 2 * hh, -hw, 0); }
  const [hc, hx] = canvas(256, 512); hx.shadowColor = '#1eea8c'; hx.shadowBlur = 26; hx.strokeStyle = 'rgba(30,234,140,.9)'; hx.lineWidth = 3; hx.strokeRect(52, 52, 152, 408);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, HT2 * 1.28), reg(new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55, toneMapped: false}), .55)); halo.position.z = .012; leaf.add(halo);

  // rings: each is its own plane at its own depth, rotated each frame, as on the real door
  const ringSprite = sp => {
    const RS = sp.res || 3, R = sp.r + sp.w, size = Math.ceil((2 * R + 4) * RS), [c, x] = canvas(size, size); x.setTransform(RS, 0, 0, RS, size / 2, size / 2);
    x.strokeStyle = x.fillStyle = PAL.G; x.lineWidth = .8;
    const g0 = sp.gap ? Math.PI / 2 + sp.gap / 2 : 0, g1 = sp.gap ? Math.PI / 2 - sp.gap / 2 + TAU : TAU;
    x.beginPath(); x.arc(0, 0, sp.r, g0, g1); x.stroke(); x.beginPath(); x.arc(0, 0, R, g0, g1); x.stroke();
    const n = sp.n, mid = sp.r + sp.w / 2;
    for (let i = 0; i < n; i++) {
      if (sp.gap) { const a = i / n * TAU; if (Math.abs(a - Math.PI) < sp.gap / 2 + .6 / mid) continue; }
      x.save(); x.rotate(i / n * TAU); x.translate(0, -mid);
      if (sp.kind === 'glyph') drawGlyph(x, sp.set, i, 0, 0, sp.w * .86, PAL.G);
      else { const M = i % sp.major === 0; x.lineWidth = M ? 1 : .55; x.beginPath(); x.moveTo(0, sp.w / 2); x.lineTo(0, sp.w / 2 - (M ? sp.w : sp.w * .45)); x.stroke(); }
      x.restore();
    }
    return {c, u: size / RS};
  };
  const addMat = (map, a = 1) => reg(new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: a, toneMapped: false}), a);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const place = (o, ux, uy, dz) => { o.position.set((ux - 128) * UPM, (331 - uy) * UPM + DH / 2, FACE - dz * DEPTH * 2.2); o.userData.dz = dz; return o; };
  const planes = [];                                     // everything that sits in depth
  const putSprite = (sp, ux, uy, dz, a = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sp.u * UPM, sp.u * UPM), addMat(tex(sp.c), a)); place(m, ux, uy, dz); leaf.add(m); planes.push(m); return m; };
  const MAIN = [{r:16,w:11,kind:'glyph',set:'phaistos',n:8,dir:1,dz:.36},{r:28,w:13,kind:'glyph',set:'lineara',n:14,dir:-1,dz:.29},{r:42,w:8,kind:'ticks',n:60,major:5,dir:1,dz:.23},{r:51,w:13,kind:'glyph',set:'medefaidrin',n:22,dir:1,dz:.18},
    {r:65,w:12,kind:'glyph',set:'cyprominoan',n:26,dir:-1,dz:.13},{r:78,w:8,kind:'glyph',set:'pigpen',n:34,dir:1,dz:.085},{r:87.8,w:11.4,kind:'glyph',set:'lineara',n:34,dir:-1,dz:.045,gapK:.8},{r:101,w:9,kind:'ticks',n:120,major:10,dir:1,dz:.014}];
  const rings = [];
  for (const s of [...MAIN, {r:9.8,w:4,kind:'ticks',n:30,major:5,dir:-1,dz:.44,core:1}]) {
    const r0 = {...s, r: s.r * .9, w: s.w * .9, gap: s.core ? GAP : GAP * (s.gapK || 1)};
    const sp = ringSprite(r0), m = putSprite(sp, CX, MY, s.dz);
    rings.push({mesh: m, r: r0.r * UPM, w: r0.w * UPM, n: s.n, dir: s.dir, dz: s.dz, mat: m.material, core: !!s.core, set: s.set});
  }
  // the reading slot above the stack and the seed character at its centre
  { const [c, x] = canvas(660, 660); x.setTransform(3, 0, 0, 3, 330, 330); x.strokeStyle = x.fillStyle = PAL.PALE; x.lineWidth = 1.2; x.strokeRect(-5, -92, 10, 78); x.beginPath(); x.moveTo(0, -97); x.lineTo(-5, -105); x.lineTo(5, -105); x.closePath(); x.fill(); var slot = putSprite({c, u: 220}, CX, MY, .001, .9); }
  { const [c, x] = canvas(300, 300); x.setTransform(3, 0, 0, 3, 150, 150); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 17px ${JFONT}`; x.shadowColor = PAL.G; x.shadowBlur = 6; x.fillStyle = 'rgba(30,234,140,.9)'; x.fillText('苦', 0, .7); x.shadowBlur = 2; x.fillStyle = '#8dffc6'; x.fillText('苦', 0, .7);
    const [hcv, hcx] = canvas(210, 210); const g = hcx.createRadialGradient(105, 105, 6, 105, 105, 102); g.addColorStop(0, 'rgba(60,255,170,.5)'); g.addColorStop(1, 'rgba(30,234,140,0)'); hcx.fillStyle = g; hcx.fillRect(0, 0, 210, 210);
    putSprite({c: hcv, u: 70}, CX, MY, .014, .9); var seed = putSprite({c, u: 100}, CX, MY, .014); }
  // the cog train: one above the stack, a chain below, each with glyph rings, as in doors.js columnLayout
  const CHAKRA_SETS = ['siddham','tangut','grantha','egyptian','luwian','nushu','medefaidrin','orkhon','szekely','kikakui','bamum','ogham','signwriting','kanji','hentaigana','soyombo','albanian','glagolitic','brahmi','cuneiform','sharada','devanagari'];
  const gr = r => { const T = Math.max(9, Math.round(TAU * r / PCH)); return {T, r: T * PCH / TAU}; };
  const nodes = [{...gr(104), cx: CX, cy: MY, main: true}];
  const addNode = (p, rt, al) => { const q = gr(rt), d = p.r + q.r - HT, n = {...q, cx: p.cx + Math.cos(al) * d, cy: p.cy + Math.sin(al) * d}; if (n.cx - n.r < 13 || n.cx + n.r > 243 || n.cy + n.r > 650 || n.cy - n.r < 12) return null; nodes.push(n); return n; };
  addNode(nodes[0], 22, -Math.PI / 2); { let p = nodes[0]; for (const r of [32, 47, 26, 38, 26, 26]) { const n = addNode(p, r, Math.PI / 2); if (!n) break; p = n; } }
  const cogs = []; let si = 0;
  for (const n of nodes.slice(1)) {
    const grp = new THREE.Group(); grp.position.set((n.cx - 128) * UPM, (331 - n.cy) * UPM + DH / 2, FACE - .003 * DEPTH * 2.2); leaf.add(grp);
    { const S = 3, size = Math.ceil((2 * n.r + 6) * S), [c, x] = canvas(size, size); x.setTransform(S, 0, 0, S, size / 2, size / 2); x.strokeStyle = PAL.G; x.lineWidth = 1;
      const pth = new Path2D(); for (let i = 0; i <= n.T * 2; i++) { const a = i / (n.T * 2) * TAU, rr = i % 2 ? n.r : n.r - HT, a2 = a + TAU / (n.T * 4); pth[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); pth.lineTo(Math.cos(a2) * rr, Math.sin(a2) * rr); } pth.closePath(); x.globalAlpha = .8; x.stroke(pth);
      x.fillStyle = PAL.PALE; x.beginPath(); x.arc(0, 0, 1.2, 0, TAU); x.fill();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size / S * UPM, size / S * UPM), addMat(tex(c))); grp.add(m); }
    const R = n.r - (HT + 2.5), parts = [];
    if (R > 13) { const w1 = R * .3; parts.push([R - w1, w1]); if (R > 30) { const w2 = R * .26; parts.push([R - w1 - 1.5 - w2, w2]); } }
    const cog = {grp, dir: cogs.length % 2 ? 1 : -1, rings: []};
    parts.forEach(([r, w], k) => { const set = CHAKRA_SETS[si++ % CHAKRA_SETS.length], sp = ringSprite({r, w, kind: 'glyph', set, n: Math.max(6, Math.round(TAU * (r + w / 2) / (w * 1.15))), res: 3}); const m = new THREE.Mesh(new THREE.PlaneGeometry(sp.u * UPM, sp.u * UPM), addMat(tex(sp.c), .75)); m.position.z = .0005 * (k + 1); grp.add(m); cog.rings.push(m); });
    cogs.push(cog);
  }

  // ---------- door controls the solve animations use ----------
  const hingeY = .0087 + HT2;
  const door = {
    W, H: HT2, UPM, rings, cogs, slot, seed, leaf, hinge, leafMats, tubeMats, halo,
    centre: new THREE.Vector3(0, (331 - MY) * UPM + DH / 2 + .0087 + HT2 / 2, 0),   // the stack's centre on the wall, about 1.66 m up
    seamX: W / 2, seamY: .91,
    openK: 0, mode: reduced ? 'fade' : 'swing',
    // depth: 1 = every ring at its own depth, 0 = all flush with the face. The swing flattens the well so nothing pokes through the wall.
    _f: 1, _flat: 1,
    setDepth(f) { door._f = f; door._applyDepth(); },
    _applyDepth() { const f = door._f * door._flat; for (const p of planes) p.position.z = FACE - p.userData.dz * DEPTH * 2.2 * f; },
    // release: the latch lets go. The leaf eases a few mm out of its frame. 0..1
    release(k) { leaf.position.z = .008 * ease.smoother(k); },
    // swing: 0 closed .. 1 fully lifted on its top hinge (the real door lifts to lie under the ceiling). In reduced-motion mode this is a plain fade instead.
    swing(k) {
      k = Math.min(1, Math.max(0, k)); door.openK = k; const e = ease.smoother(k);
      if (door.mode === 'fade') { hinge.rotation.x = 0; door._flat = 1; for (const [m, b] of leafMats) m.opacity = b * (1 - e); recessGlow.material.opacity = .85 * e; leakLight.intensity = 1.2 * e; return; }
      for (const [m, b] of leafMats) m.opacity = b;
      hinge.rotation.x = e * 1.08; door._flat = 1 - ease.sm(0, .35, k); door._applyDepth();
      recessGlow.material.opacity = .85 * ease.sm(.05, .6, k); leakLight.intensity = 1.2 * ease.sm(.05, .6, k);
    },
    // leak: light spilling from the door's right edge (the seam) onto the wall and floor, 0..1. Drawn in the scene so it persists.
    leak(k) { seamMat.uniforms.uK.value = k; },
    // brightness of the neon frame and glow, 1 = as built
    frame(k) { for (const m of tubeMats) m.color.setRGB(.118 * 1.15 * k, .918 * 1.15 * k, .549 * 1.15 * k); halo.material.opacity = .55 * Math.min(1.6, k); },
    ringGlow(i, k) { const r = rings[i]; r.mat.color.setScalar(k); },
    reset() { door.swing(0); door.release(0); door.leak(0); door.frame(1); door.setDepth(1); for (const r of rings) { r.mat.color.setScalar(1); r.mesh.rotation.z = r.rest; r.mesh.scale.setScalar(1); } slot.material.color.setScalar(1); },
  };
  // fixed starting pose of each ring: the rings begin where someone left them, none of them on the code
  rings.forEach((r, i) => { r.rest = ((i * 2.399 + .7) % TAU) - Math.PI; r.mesh.rotation.z = r.rest; });
  // seam light: a vertical strip along the door's right edge (the side away from the pad), additive, brighter at the middle, widening with k
  const seamMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: {uK: {value: 0}, uA: {value: new THREE.Color(PAL.ACC)}},
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uK;uniform vec3 uA;varying vec2 vU;void main(){float x=(vU.x-.5)*2.;float y=vU.y;float core=exp(-x*x*90./(.2+uK*.8))*uK;float wash=exp(-abs(x)*3.2)*uK*.28;float ends=smoothstep(0.,.08,y)*smoothstep(1.,.92,y);vec3 c=mix(vec3(.55,1.,.82),uA,.18)*(core*.9+wash)*ends;gl_FragColor=vec4(c,1.);}'});
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(.34, HT2), seamMat); seam.position.set(W / 2 + .02, .0087 + HT2 / 2, .008); scene.add(seam);

  // ---------- the wall pad ----------
  const PW = .13, PH = .22, padPos = new THREE.Vector3(-(W / 2 + .075 + PW * PAD_SCALE / 2), 1.3, .005);
  const [pcv, px] = canvas(256, 434), padTex = tex(pcv);
  const padG = new THREE.Group(); padG.position.copy(padPos); padG.scale.setScalar(PAD_SCALE); scene.add(padG);
  const padBack = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, .01), new THREE.MeshStandardMaterial({color: 0x030504, roughness: .3, metalness: .3})); padG.add(padBack);
  const padFace = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({map: padTex, toneMapped: false})); padFace.position.z = .0052; padG.add(padFace);
  { const e = .0035, hw = PW / 2 - .005, hh = PH / 2 - .005, mt = new THREE.MeshBasicMaterial({color: new THREE.Color(0x1eea8c).multiplyScalar(1.2), toneMapped: false});
    for (const [w, h, x, y] of [[2 * hw, e, 0, hh], [2 * hw, e, 0, -hh], [e, 2 * hh, hw, 0], [e, 2 * hh, -hw, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, e), mt); m.position.set(x, y, .007); padG.add(m); } }
  // the four entered glyphs as their own planes so they can lift off the pad
  const padU = PW / 128;   // metres per pad canvas unit
  const slotLocal = i => new THREE.Vector3((28 + i * 24 - 64) * padU, (108.5 - 34) * padU, 0);   // centre of display slot i, pad-local
  const lifted = LOCK_GLYPHS.map((g, i) => {
    const [c, x] = canvas(128, 128); drawGlyph(x, g.set, g.i, 64, 64, 112, PAL.PALE);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.019, .019), new THREE.MeshBasicMaterial({map: tex(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false}));
    const p = slotLocal(i); m.position.set(p.x, p.y, .0058); padG.add(m); return m;
  });
  const padState = {typed: 3, flash: 0, lift: [0, 0, 0, 0], open: 0};
  let padKey = '';
  const drawPad = () => { const key = JSON.stringify([padState.typed, padState.flash, padState.lift, padState.open]); if (key === padKey) return; padKey = key; x_drawPad(padState); };
  const x_drawPad = st => {
    const x = px; x.setTransform(2, 0, 0, 2, 0, 0); x.save(); x.beginPath(); x.rect(5, 5, 118, 207); x.clip(); x.fillStyle = '#010302'; x.fillRect(0, 0, 128, 217); x.globalCompositeOperation = 'lighter'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const open = st.open > .5;
    x.globalAlpha = .8; x.fillStyle = open ? '#3dff9a' : (st.typed >= 4 ? '#3dff9a' : '#ff3a2a'); x.fillRect(44, 13, 40, 3);
    x.globalAlpha = .7; x.strokeStyle = PAL.G; x.lineWidth = .8; x.strokeRect(16, 24, 96, 20);
    for (let i = 0; i < 4; i++) {   // the display window: four slots. A slot that has been entered shows its lock glyph; the entered glyph dims in its socket while its copy lifts
      const on = i < st.typed, flash = i === 3 ? st.flash : 0, lift = st.lift[i];
      x.globalAlpha = .5; x.strokeStyle = PAL.G; x.lineWidth = .6; x.strokeRect(28 + i * 24 - 8, 26, 16, 16);
      if (on) { x.globalAlpha = (.55 + .45 * flash) * (1 - .7 * lift); x.save(); x.shadowColor = PAL.G; x.shadowBlur = 5; drawGlyph(x, LOCK_GLYPHS[i].set, LOCK_GLYPHS[i].i, 28 + i * 24, 34, 12.5, PAL.PALE); x.restore(); }
    }
    // four dials of numerals, turned to the code once the last glyph is in
    const cx = 64, cy = 124;
    for (let i = 0; i < 4; i++) {
      const r = 13 + i * 10, a = -(st.typed >= 4 ? CODE[i] : (i * 3 + 2) % 10) * TAU / 10;
      x.save(); x.translate(cx, cy); x.strokeStyle = PAL.G; x.lineWidth = .7; x.globalAlpha = .8; x.beginPath(); x.arc(0, 0, r + 9, 0, TAU); x.stroke(); x.rotate(a);
      x.font = `600 ${5 + i * .6}px ${JFONT}`; x.fillStyle = PAL.G;
      for (let k = 0; k < 10; k++) { x.save(); x.rotate(k / 10 * TAU); x.globalAlpha = (st.typed >= 4 && k === CODE[i]) ? 1 : .5; x.fillText(KNUM[k], 0, -(r + 4.5)); x.restore(); }
      x.restore();
    }
    x.globalAlpha = .85; x.strokeStyle = PAL.PALE; x.lineWidth = .8; x.strokeRect(cx - 4, cy - 53, 8, 40); x.fillStyle = PAL.PALE; x.beginPath(); x.moveTo(cx, cy - 55); x.lineTo(cx - 2.5, cy - 59); x.lineTo(cx + 2.5, cy - 59); x.fill();
    x.globalAlpha = .6; x.strokeStyle = PAL.G; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(40 + i * 24, 196, 5, 0, TAU); x.stroke(); if (open) { x.globalAlpha = .35; x.fillStyle = '#3dff9a'; x.fill(); x.globalAlpha = .6; } }
    x.restore(); padTex.needsUpdate = true;
  };
  const pad = {
    group: padG, state: padState, scale: PAD_SCALE,
    // world position of the centre of entered-glyph slot i on the wall
    slotWorld: i => { const p = slotLocal(i).multiplyScalar(PAD_SCALE); return new THREE.Vector3(padPos.x + p.x, padPos.y + p.y, padPos.z); },
    glyphSize: .019 * PAD_SCALE,
    // set(typed, flash 0..1, lift[i] 0..1, open 0..1): redraws the pad only when something changed
    set(o) { Object.assign(padState, o); for (let i = 0; i < 4; i++) { const k = padState.lift[i]; lifted[i].position.z = .0058 + .006 * k; lifted[i].scale.setScalar(1 + .22 * k); lifted[i].material.opacity = k > 0 ? Math.min(1, .55 + .9 * k) : 0; } drawPad(); },
    reset() { pad.set({typed: 3, flash: 0, lift: [0, 0, 0, 0], open: 0}); },
  };

  // ---------- the effects layer: one transparent canvas over the door and pad, redrawn by the solve each frame ----------
  const FX0 = {x0: -.98, x1: .62, y0: 0, y1: 2.2, ppm: 400};
  const [fcv, fxc] = canvas(Math.round((FX0.x1 - FX0.x0) * FX0.ppm), Math.round((FX0.y1 - FX0.y0) * FX0.ppm));
  const fxTex = tex(fcv);
  const fxMesh = new THREE.Mesh(new THREE.PlaneGeometry(FX0.x1 - FX0.x0, FX0.y1 - FX0.y0), new THREE.MeshBasicMaterial({map: fxTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}));
  fxMesh.position.set((FX0.x0 + FX0.x1) / 2, (FX0.y0 + FX0.y1) / 2, .014); scene.add(fxMesh);
  const FXZ = .014;
  const fx = {
    cv: fcv, x: fxc, ppm: FX0.ppm, rect: FX0, z: FXZ, canvas,
    // wall point (metres) to canvas pixels
    px: (wx, wy) => [(wx - FX0.x0) * FX0.ppm, (FX0.y1 - wy) * FX0.ppm],
    // where a point that lies at depth wz (behind the wall is negative) appears when seen from the camera, on the effects plane
    onPlane(wx, wy, wz = 0) { const C = camP, t = (FXZ - C.z) / (wz - C.z); return [C.x + (wx - C.x) * t, C.y + (wy - C.y) * t]; },
    clear() { fxc.setTransform(1, 0, 0, 1, 0, 0); fxc.globalCompositeOperation = 'source-over'; fxc.globalAlpha = 1; fxc.clearRect(0, 0, fcv.width, fcv.height); fxc.globalCompositeOperation = 'lighter'; },
    flush() { fxTex.needsUpdate = true; },
    drawGlyph, glyphTint: tint,
  };

  // ---------- the context a solve receives ----------
  const ctx = {THREE, PAL, ease, door, pad, fx, camera, scene, reduced, drawGlyph, JFONT, CODE, LOCK_GLYPHS,
    /** wall point (m) -> pixels on fx canvas */ px: fx.px};
  const api = {
    ctx, renderer, camera,
    setView(v, instant) { view = v; if (instant) viewK = v === 'close' ? 1 : 0; },
    toggleView() { view = view === 'visitor' ? 'close' : 'visitor'; return view; },
    get view() { return view; },
    parallax(x, y) { mx = x; my = y; },
    resetAll() { door.reset(); pad.reset(); fx.clear(); fx.flush(); },
    render(dt = .016) {
      viewK += ((view === 'close' ? 1 : 0) - viewK) * Math.min(1, dt * 4); if (Math.abs(viewK - (view === 'close' ? 1 : 0)) < .002) viewK = view === 'close' ? 1 : 0;
      placeCamera(); const t = performance.now() / 1000;
      cogs.forEach((c, i) => { c.grp.rotation.z = c.dir * t * .035 * (1 + i * .1); for (const m of c.rings) m.rotation.z = -c.dir * t * .02; });
      renderer.render(scene, camera);
    },
  };
  api.resetAll();
  placeCamera();
  return api;
}
