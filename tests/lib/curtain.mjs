// Measures the two red curtains' tie-back hardware in the oak room's doorway (east wall of the green
// hall), from the lab's real scene. Runs inside the page (page.evaluate); needs the test hook
// window.__T (see openPage { hook: true }) because the scene is not reachable otherwise.
// The hardware is merged into one big mesh, so parts are told apart by joining triangles that share
// corners. Returns, per curtain side, the parts and the gaps between them, in metres.
export function measureTiebacks() {
  const sc = __T('Ft.scene'), V = __T('W');
  sc.updateMatrixWorld(true);
  const out = { hook: true, sides: [] };
  const box = sg => p => p.x > 5.2 && p.x < 6.25 && sg * p.z > 1.5 && sg * p.z < 3.1 && p.y > 0.9 && p.y < 2.3;
  for (const sg of [1, -1]) {
    const inBox = box(sg), cloth = [], brass = new Map();     // brass: vertex key -> {p, id}
    const parent = []; const find = a => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
    const pts = []; const keyOf = new Map();
    const idOf = p => { const k = Math.round(p.x * 1000) + ',' + Math.round(p.y * 1000) + ',' + Math.round(p.z * 1000); let i = keyOf.get(k); if (i === undefined) { i = pts.length; keyOf.set(k, i); pts.push(p.clone()); parent.push(i); } return i; };
    sc.traverse(o => {
      if (!o.isMesh || !o.geometry.attributes.position || !o.material) return;
      const m = o.material, red = m.color && m.color.r > 0.25 * 0 && m.color.r > m.color.g * 2 && m.color.r > m.color.b * 2 && m.type === 'MeshPhysicalMaterial';
      const gold = m.type === 'MeshStandardMaterial' && m.metalness === 1 && m.color && m.color.r > m.color.b * 1.5;
      if (!red && !gold) return;
      const pa = o.geometry.attributes.position, e = [new V(), new V(), new V()];
      for (let t = 0; t + 2 < pa.count; t += 3) {
        for (let k = 0; k < 3; k++) e[k].fromBufferAttribute(pa, t + k).applyMatrix4(o.matrixWorld);
        if (!(inBox(e[0]) && inBox(e[1]) && inBox(e[2]))) continue;
        if (red) { for (const q of e) cloth.push(q.clone()); continue; }
        const a = idOf(e[0]), b = idOf(e[1]), c = idOf(e[2]);
        parent[find(b)] = find(a); parent[find(c)] = find(a);
      }
    });
    const comps = new Map();
    pts.forEach((p, i) => { const r = find(i); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(p); });
    const parts = [...comps.values()].map(ps => {
      const bb = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
      for (const p of ps) { const a = [p.x, p.y, p.z]; for (let k = 0; k < 3; k++) { bb.min[k] = Math.min(bb.min[k], a[k]); bb.max[k] = Math.max(bb.max[k], a[k]); } }
      return { n: ps.length, ps, bb };
    }).filter(p => p.n >= 8);
    const dist = (A, B) => { let d = 1e9; for (const p of A.ps) for (const q of B.ps) d = Math.min(d, p.distanceTo(q)); return d; };
    parts.sort((a, b) => b.n - a.n);
    const ring = parts[0];                                  // the torus has by far the most corners
    let ringY = null, clothZ = null, clothX = null;
    if (ring) {
      ringY = (ring.bb.min[1] + ring.bb.max[1]) / 2;
      const band = cloth.filter(p => Math.abs(p.y - ringY) < 0.05);
      if (band.length) { clothZ = [Math.min(...band.map(p => p.z)), Math.max(...band.map(p => p.z))]; clothX = [Math.min(...band.map(p => p.x)), Math.max(...band.map(p => p.x))]; }
    }
    // Join parts that are within 8 cm of each other; everything should end up in one piece.
    const seen = new Set(), queue = parts.length ? [0] : [];
    while (queue.length) { const i = queue.pop(); if (seen.has(i)) continue; seen.add(i); parts.forEach((p, j) => { if (!seen.has(j) && dist(parts[i], p) <= 0.08) queue.push(j); }); }
    out.sides.push({
      side: sg, parts: parts.length, ringCorners: ring ? ring.n : 0,
      detached: parts.map((p, i) => i).filter(i => !seen.has(i)).map(i => ({ corners: parts[i].n, min: parts[i].bb.min.map(v => +v.toFixed(2)), max: parts[i].bb.max.map(v => +v.toFixed(2)), nearest: +Math.min(...parts.filter((_, j) => j !== i).map(p => dist(parts[i], p))).toFixed(3) })),
      wallReach: parts.length ? +Math.max(...parts.map(p => p.bb.max[0])).toFixed(3) : null,
      ringWidth: ring ? +(ring.bb.max[2] - ring.bb.min[2]).toFixed(3) : null,
      ringDepth: ring ? +(ring.bb.max[0] - ring.bb.min[0]).toFixed(3) : null,
      clothWidth: clothZ ? +(clothZ[1] - clothZ[0]).toFixed(3) : null,
      ringSpansCloth: ring && clothZ ? ring.bb.min[2] <= clothZ[0] + 0.01 && ring.bb.max[2] >= clothZ[1] - 0.01 && ring.bb.min[0] <= clothX[0] && ring.bb.max[0] >= clothX[1] : null,
    });
  }
  return out;
}
