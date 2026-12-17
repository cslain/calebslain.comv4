// THE BAKE TOOL, part 1: measure the light arriving at a list of points (docs/bake-tool.md).
//
// At each point it draws the scene six times (up, down, and the four sides) into one tiny picture (FACE pixels a side, kept linear,
// before the tone curve), reads it back, and adds it up into six colours: the light arriving on a surface that faces +x, -x, +y, -y,
// +z, -z at that point (irradiance; a matt surface of colour c facing that way sends back c * E / pi). Eighteen numbers a point.
// Nothing here knows about rooms or materials: give it points, get numbers. It works in steps so a caller can spread it over frames:
//
//   const cap = createCapture({ THREE, renderer, scene, Camera, face: 16, clamp: 1.5, hide: mesh => false });
//   cap.start(points);                       // points: [[x, y, z], ...]
//   while (!cap.step(4)) await nextFrame();  // step(ms): draw faces until about that many ms are used (at least one). true when all are done
//   cap.result                               // Float32Array, 18 a point: (+x r g b) (-x) (+y) (-y) (+z) (-z)
//   cap.dispose();
//
// clamp: brightness above this is cut before adding up (see features/bounce.js: lamps, screens and the skylight are light sources
// the room's own lights already stand for; only what surfaces send back is wanted). hide(mesh): meshes left out of the drawings.
import { fromHalf } from './half.js';

const HALF_FLOAT = 1016, LINEAR = 1006, NEAREST = 1003;
// forward and up of the six drawings
const VIEWS = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]]];

export function createCapture({ THREE, renderer, scene, Camera, face = 16, near = 0.05, far = 80, clamp = 1.5, hide = null }) {
  const rn = renderer, N = face;
  let rt = null, cam = null, table = null, pts = null, res = null, at = 0, hidden = null;
  const buf = new Uint16Array(N * N * 4);
  const stats = { face: N, faces: 0, points: 0, ms: 0, worstStep: 0, worstFace: 0, steps: 0, clipped: 0, texels: 0, peak: 0 };
  const half = new Float32Array(65536); let halfMade = false;

  function build() {
    rt = new THREE.WebGLRenderTarget(N, N, { type: HALF_FLOAT, minFilter: NEAREST, magFilter: NEAREST, generateMipmaps: false, depthBuffer: true });
    cam = new Camera(90, 1, near, far);
    if (!halfMade) { for (let i = 0; i < 65536; i++) half[i] = fromHalf(i); halfMade = true; }
    // for each of the six drawings and each pixel: the direction it looks in and the patch of sky it covers, taken from the camera
    // itself (its own right, up and forward), so no cube-map convention is assumed
    table = new Float32Array(6 * N * N * 4);
    for (let f = 0; f < 6; f++) {
      aim(f, 0, 0, 0);
      const e = cam.matrixWorld.elements;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, l = Math.hypot(x, y, 1), k = (f * N * N + j * N + i) * 4;
        table[k] = (e[0] * x + e[4] * y - e[8]) / l; table[k + 1] = (e[1] * x + e[5] * y - e[9]) / l; table[k + 2] = (e[2] * x + e[6] * y - e[10]) / l;
        table[k + 3] = 4 / (N * N) / (l * l * l);
      }
    }
  }
  function aim(f, x, y, z) {
    const [d, u] = VIEWS[f];
    cam.position.set(x, y, z); cam.up.set(u[0], u[1], u[2]); cam.lookAt(x + d[0], y + d[1], z + d[2]); cam.updateMatrixWorld(true);
  }
  function oneFace() {
    const p = (at / 6) | 0, f = at % 6, P = pts[p], t0 = performance.now();
    aim(f, P[0], P[1], P[2]);
    const prev = rn.getRenderTarget(), pf = rn.getActiveCubeFace(), pm = rn.getActiveMipmapLevel(), xr = rn.xr.enabled, sh = rn.shadowMap.autoUpdate, mw = scene.matrixWorldAutoUpdate;
    rn.xr.enabled = false; rn.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false;   // the page's shadows and positions are as its last frame left them
    try { rn.setRenderTarget(rt); rn.render(scene, cam); rn.readRenderTargetPixels(rt, 0, 0, N, N, buf); }
    finally { rn.setRenderTarget(prev, pf, pm); rn.xr.enabled = xr; rn.shadowMap.autoUpdate = sh; scene.matrixWorldAutoUpdate = mw; }
    const o = p * 18, T = f * N * N * 4;
    for (let k = 0, n = N * N * 4; k < n; k += 4) {
      let r = half[buf[k]], g = half[buf[k + 1]], b = half[buf[k + 2]];
      if (!(r >= 0)) r = 0; if (!(g >= 0)) g = 0; if (!(b >= 0)) b = 0;
      const l = .2126 * r + .7152 * g + .0722 * b;
      if (l > stats.peak) stats.peak = l;
      if (l > clamp) { const s = clamp / l; r *= s; g *= s; b *= s; stats.clipped++; }
      const w = table[T + k + 3];
      for (let a = 0; a < 3; a++) {
        const c = table[T + k + a] * w, q = o + (c > 0 ? a * 6 : a * 6 + 3), m = c > 0 ? c : -c;
        res[q] += r * m; res[q + 1] += g * m; res[q + 2] += b * m;
      }
    }
    stats.texels += N * N; stats.faces++; at++;
    const ms = performance.now() - t0; if (ms > stats.worstFace) stats.worstFace = +ms.toFixed(1);
  }

  return {
    stats,
    get result() { return res; },
    get done() { return !!pts && at >= pts.length * 6; },
    start(points) {
      if (!rt) build();
      pts = points; res = new Float32Array(points.length * 18); at = 0;
      Object.assign(stats, { faces: 0, points: points.length, ms: 0, worstStep: 0, worstFace: 0, steps: 0, clipped: 0, texels: 0, peak: 0 });
    },
    // draws faces until about `budget` ms are used, at least one; true when every point is done
    step(budget = 4) {
      if (!pts || at >= pts.length * 6) return true;
      const t0 = performance.now();
      if (hide) { hidden = []; scene.traverse(o => { if (o.isMesh && o.visible && hide(o)) { o.visible = false; hidden.push(o); } }); }
      try { do oneFace(); while (at < pts.length * 6 && performance.now() - t0 < budget); }
      finally { if (hidden) { for (const o of hidden) o.visible = true; hidden = null; } }
      const ms = performance.now() - t0; stats.ms += ms; stats.steps++; if (ms > stats.worstStep) stats.worstStep = +ms.toFixed(1);
      return at >= pts.length * 6;
    },
    dispose() { if (rt) rt.dispose(); rt = null; cam = null; pts = null; },
    bytes: N * N * 8 + N * N * 4,   // the tiny picture and its depth, while a capture runs
  };
}
