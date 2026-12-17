// Shared by tests/stairs-closed.test.mjs: what a visitor on the stairs behind the train's lock door can see.
// SURVEY and VIEWGRID run in the page (they need window.__STAIRPARTS from lab/worx/doors.js and the test hook's scene); judge() and the picture
// helpers are plain functions, so they can also be run on saved data (the "before" data of Dec 17 is how the limits were set).

// The black-space stairwell's pieces: none of these may be in the scene, or under any ray, while the level says wood.
export const VOID_KEYS = ['void_', 'space', 'foot', 'rim', 'neon', 'ceilArt', 'back'];

// In the page: from each spot down the stairs (x along them, the eye where the page puts it), rays in every direction (24 by 48 over the whole sphere).
// For each ray the first three surfaces under it: [mesh id, distance, x, y, z]. tab names each mesh: k is its __STAIRPARTS name, 'door' for the door leaf.
export const SURVEY = `async (spots) => {
  const THREE = await import('three'); const G = window.__WXG, scene = G.ft.scene, cam = G.ft.camera, S = window.__STAIRPARTS || {}, ST = window.__STAIR;
  const sus = new Map(); for (const [k, v] of Object.entries(S)) for (const m of [].concat(v)) m && sus.set(m, k);
  const under = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false };
  const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true };
  const box = new THREE.Box3(new THREE.Vector3(-4, -4, ST.ut - 8), new THREE.Vector3(13, 4, ST.ut + 8)), sp = new THREE.Sphere(), list = [];
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine) || !o.geometry) return; o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (!o.geometry.boundingSphere) return;
    sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (o.isInstancedMesh || box.intersectsSphere(sp)) list.push(o) });
  const ids = new Map(), tab = [];
  const id = o => { if (!ids.has(o)) { const m = Array.isArray(o.material) ? o.material[0] : o.material; ids.set(o, tab.length);
    tab.push({ k: sus.get(o) || (under(o, window.__WXD) ? 'door' : ''), mt: m && m.type, tr: !!(m && m.transparent), col: m && m.color ? m.color.getHexString() : '', shell: m === window.__SHELLMAT }) } return ids.get(o) };
  const rc = new THREE.Raycaster(); rc.camera = cam; rc.far = 60;
  const cast = (o, d) => { rc.ray.origin.copy(o); rc.ray.direction.copy(d); const h = []; for (const m of list) { if (!vis(m)) continue; try { m.raycast(rc, h) } catch (e) { } } h.sort((a, b) => a.distance - b.distance);
    return h.slice(0, 3).map(q => [id(q.object), +q.distance.toFixed(2), +q.point.x.toFixed(2), +q.point.y.toFixed(2), +q.point.z.toFixed(2)]) };
  const raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const res = { ST, spots: [], parts: {} };
  for (const [k, v] of Object.entries(S)) res.parts[k] = [].concat(v).map(m => m ? { vis: vis(m), inScene: under(m, scene) } : null);
  for (const x of spots) { const ok = window.__gallery.canStand(x, ST.ut); window.__gallery.setPose(x, ST.ut, -Math.PI / 2, 0); await raf();
    cam.updateMatrixWorld(true); const o = cam.getWorldPosition(new THREE.Vector3()), rays = [];
    for (let i = 0; i < 24; i++) for (let j = 0; j < 48; j++) { const el = (i + .5) / 24 * Math.PI - Math.PI / 2, az = (j + .5) / 48 * Math.PI * 2;
      rays.push([+el.toFixed(3), +az.toFixed(3), cast(o, new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)))]) }
    res.spots.push({ x, ok, eye: o.toArray().map(v => +v.toFixed(3)), rays }) }
  res.tab = tab; return res }`;

// In the page: for the camera's current view, a cols by rows grid over the picture. Each cell: 'V' a piece of the black-space set is the first surface,
// 'D' the door leaf, 'T' the train seen through the doorway (first surface at x < 0.97), '.' nothing under the ray, 'r' the room past the foot of the stairs (it has the vault door's own green light), 'w' anything else (a wall, the ceiling, a step).
export const VIEWGRID = `async ([cols, rows]) => {
  const THREE = await import('three'); const G = window.__WXG, scene = G.ft.scene, cam = G.ft.camera, S = window.__STAIRPARTS || {}, ST = window.__STAIR;
  const sus = new Set(); for (const [k, v] of Object.entries(S)) if (${JSON.stringify(VOID_KEYS)}.includes(k)) for (const m of [].concat(v)) m && sus.add(m);
  const under = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false };
  const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true };
  const box = new THREE.Box3(new THREE.Vector3(-4, -4, ST.ut - 8), new THREE.Vector3(13, 4, ST.ut + 8)), sp = new THREE.Sphere(), list = [];
  scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isMesh || !o.geometry || !vis(o)) return; o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (!o.geometry.boundingSphere) return;
    sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (o.isInstancedMesh || box.intersectsSphere(sp)) list.push(o) });
  const rc = new THREE.Raycaster(); rc.camera = cam; rc.far = 60; const out = [];
  for (let j = 0; j < rows; j++) { let row = ''; for (let i = 0; i < cols; i++) { rc.setFromCamera(new THREE.Vector2((i + .5) / cols * 2 - 1, 1 - (j + .5) / rows * 2), cam); const h = [];
    for (const m of list) try { m.raycast(rc, h) } catch (e) { } h.sort((a, b) => a.distance - b.distance);
    const f = h[0]; row += !f ? '.' : sus.has(f.object) ? 'V' : under(f.object, window.__WXD) ? 'D' : f.point.x < .97 ? 'T' : f.point.x > ST.x0 + ST.going * ST.n + .1 ? 'r' : 'w' } out.push(row) }
  return out }`;

// Reads a survey. A ray is fine when the first surface under it is the door leaf, or lies inside the stairwell or the room at its foot, or lies in the
// train and the ray leaves through the doorway. Counts: voidRays (a black-space piece is under the ray before anything solid), open (nothing under it),
// out (the first surface is outside the stairwell, the room and the doorway: the visitor sees out of the shell).
export function judge(sv) {
  const ST = sv.ST, Un = ST.x0 + ST.going * ST.n, tab = sv.tab, r = { spots: sv.spots.length, rays: 0, voidRays: 0, open: 0, out: 0, cannotStand: [], inScene: [], examples: [] };
  for (const [k, v] of Object.entries(sv.parts || {})) if (VOID_KEYS.includes(k)) v.forEach((p, i) => { if (p && p.inScene) r.inScene.push(k + (v.length > 1 ? i : '')); });
  for (const s of sv.spots) {
    if (!s.ok) r.cannotStand.push(s.x);
    for (const [el, az, hits] of s.rays) {
      r.rays++;
      let solid = null, bad = false;
      for (const h of hits) { const t = tab[h[0]]; if (VOID_KEYS.includes(t.k)) { bad = true; break; } if (t.tr) continue; solid = h; break; }
      if (bad) { r.voidRays++; if (r.examples.length < 6) r.examples.push(`x ${s.x}: a black-space piece (${tab[hits.find(h => VOID_KEYS.includes(tab[h[0]].k))[0]].k}) at elevation ${el}, turn ${az}`); continue; }
      if (!solid) { if (!hits.length) { r.open++; if (r.examples.length < 6) r.examples.push(`x ${s.x}: nothing at elevation ${el}, turn ${az}`); } continue; }   // only see-through surfaces within three: not judged
      const [i, , x, y, z] = solid, t = tab[i];
      if (t.k === 'door') continue;
      const inWell = x >= .9 && x <= Un + .15 && Math.abs(z - ST.ut) <= ST.hw + .15 && y >= -3.2 && y <= 2.95;
      const inRoom = x >= Un - .05 && x <= 11.6 && y >= -2.8 && y <= 0.1 && z >= -24.4 && z <= -17.9;
      let viaDoor = false;
      if (x < .97) { const e = s.eye, k = (0.97 - e[0]) / (x - e[0]), qy = e[1] + (y - e[1]) * k, qz = e[2] + (z - e[2]) * k; viaDoor = Math.abs(qz - ST.ut) <= .45 && qy >= -.1 && qy <= 2.25; }
      if (!(inWell || inRoom || viaDoor)) { r.out++; if (r.examples.length < 6) r.examples.push(`x ${s.x}: sees out to ${x}, ${y}, ${z} (elevation ${el}, turn ${az})`); }
    }
  }
  return r;
}

// In a helper page: the picture cut into the same grid; each cell's mean colour and the share of its pixels that are near black (no channel above 10
// of 255: the star field's background is 0 to 3, the darkest wood in the stairwell about 20) or neon green.
export const CELLS = `async ([b64, cols, rows]) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
  const c = document.createElement('canvas'); c.width = cols * 8; c.height = rows * 8; const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data, out = [];
  for (let j = 0; j < rows; j++) { const row = []; for (let i = 0; i < cols; i++) { let bl = 0, ne = 0, r = 0, g = 0, b = 0;
    for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { const o = ((j * 8 + v) * c.width + i * 8 + u) * 4, R = d[o], Gc = d[o + 1], B = d[o + 2]; r += R; g += Gc; b += B; if (Math.max(R, Gc, B) <= 10) bl++; if (Gc > 120 && Gc > R * 1.25 && Gc > B * 1.15) ne++; }
    row.push([bl / 64, ne / 64, Math.round(r / 64), Math.round(g / 64), Math.round(b / 64)]) } out.push(row) }
  return out }`;

// One picture against its grid. Brightness cannot tell the star field from the stairwell's dark wood (both are dark), colour can: the panelling
// is warm (more red than green) and the black space is green or grey. Over the cells that are wall, ceiling or step (not the door leaf, not the train
// through the doorway, not the room with its green walls and rug): the share that is not warm ("cold") and the share that is mostly neon green.
// doorShare is how much of the picture the open door leaf takes: its own glow spills on the wood around it, so the test skips the colour limits there.
// Also how many cells have a black-space piece or nothing at all under them.
export function judgeView(grid, cells) {
  let n = 0, cold = 0, neon = 0, V = 0, open = 0, door = 0, all = 0;
  grid.forEach((row, j) => [...row].forEach((ch, i) => { all++; if (ch === 'D') door++; if (ch === 'V') V++; if (ch === '.') open++; if (ch !== 'w' && ch !== 'V' && ch !== '.') return; n++; const c = cells[j][i]; if (c[3] >= c[2]) cold++; if (c[1] > .4) neon++; }));
  return { cells: n, cold: +(cold / Math.max(1, n)).toFixed(3), neon: +(neon / Math.max(1, n)).toFixed(3), doorShare: +(door / all).toFixed(3), V, open };
}
