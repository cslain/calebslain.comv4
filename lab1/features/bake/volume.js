// THE BAKE TOOL, part 2: hold the measured light as one small 3D picture and let a room's materials read it (docs/bake-tool.md).
//
// The points are a box-shaped lattice (nx by ny by nz, evenly spaced between `min` and `max`). The picture is 6*nx wide: six
// blocks side by side, one for each way a surface can face (+x, -x, +y, -y, +z, -z). A surface reads the three blocks its normal
// leans toward, blended between the nearest lattice points by the graphics card, and weights them by how much it faces each.
// RGBA half float: 6 * nx * ny * nz * 8 bytes (a 5 x 5 x 9 lattice is 10.8 KB).
//
//   const vol = createVolume({ THREE, grid: [5, 5, 9], min: [x, y, z], max: [x, y, z] });
//   vol.set(values)             // Float32Array, 18 a point in lattice order (x fastest, then y, then z), as createCapture returns
//   patch(material, vol, opts)  // the material now adds that light to its matt part; unpatch(material) hands it back
//   vol.uniforms.uL1bK.value[0] // strength, live
//
// patch() chains onto whatever onBeforeCompile the material already has (the page wraps most of its materials) and gives the
// material its own customProgramCacheKey (the old key plus TAG), as every material with onBeforeCompile here must have.
import { toHalf } from './half.js';

export const TAG = '|l1bounce3';
const RGBA = 1023, HALF_FLOAT = 1016, LINEAR = 1006, CLAMP = 1001;

export function latticePoints(grid, min, max) {
  const [nx, ny, nz] = grid, out = [], at = (n, i, a, b) => n === 1 ? (a + b) / 2 : a + (b - a) * i / (n - 1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push([at(nx, i, min[0], max[0]), at(ny, j, min[1], max[1]), at(nz, k, min[2], max[2])]);
  return out;
}

export function createVolume({ THREE, grid, min, max }) {
  const [nx, ny, nz] = grid, W = 6 * nx, data = new Uint16Array(W * ny * nz * 4);
  const tex = new THREE.Data3DTexture(data, W, ny, nz);
  tex.format = RGBA; tex.type = HALF_FLOAT; tex.minFilter = LINEAR; tex.magFilter = LINEAR; tex.wrapS = tex.wrapT = tex.wrapR = CLAMP;
  tex.generateMipmaps = false; tex.flipY = false; tex.unpackAlignment = 1; tex.name = 'LAB1-bake-volume';
  const V3 = THREE.Vector3, span = i => Math.max(1e-3, max[i] - min[i]);
  const uniforms = {
    uL1bV: { value: tex },
    uL1bMin: { value: new V3(min[0], min[1], min[2]) },
    uL1bInv: { value: new V3(1 / span(0), 1 / span(1), 1 / span(2)) },
    uL1bG: { value: new V3(nx, ny, nz) },
    uL1bB0: { value: new V3(-1e6, -1e6, -1e6) },   // the room's box: outside it nothing is added
    uL1bB1: { value: new V3(1e6, 1e6, 1e6) },
    uL1bK: { value: new Float32Array([0, 1, 1e6, 1e6]) },   // [0] strength, [1] how much of the grey part to leave out where ambient light already reaches, [2] and [3]: fade out between these heights
  };
  return {
    texture: tex, uniforms, grid, bytes: data.byteLength,
    set(values) {
      for (let p = 0, n = nx * ny * nz; p < n; p++) {
        const i = p % nx, j = ((p / nx) | 0) % ny, k = (p / (nx * ny)) | 0;
        for (let d = 0; d < 6; d++) {
          const o = ((k * ny + j) * W + d * nx + i) * 4, s = p * 18 + d * 3;
          data[o] = toHalf(values[s]); data[o + 1] = toHalf(values[s + 1]); data[o + 2] = toHalf(values[s + 2]); data[o + 3] = 15360;   // 1.0
        }
      }
      tex.needsUpdate = true;
    },
    dispose() { tex.dispose(); },
  };
}

const DECL = `
uniform highp sampler3D uL1bV; uniform vec3 uL1bMin; uniform vec3 uL1bInv; uniform vec3 uL1bG; uniform vec3 uL1bB0; uniform vec3 uL1bB1; uniform vec4 uL1bK;`;
// after the page's own lights are added up. hamb: the material carries the hall's ambience dials (uHmA, uHmB). Where those dials
// leave the page's ambient on (by height, and on faces looking down), only the colour of the measured light is added; where they
// take it away, the measured light itself. The floor dial (faces looking up) is not followed: a floor dialled dark stays as dark.
const body = hamb => `
{ vec3 bW = cameraPosition + ( vec4( -vViewPosition, 0.0 ) * viewMatrix ).xyz;
  vec3 bI = step( uL1bB0, bW ) * step( bW, uL1bB1 );
  float bS = uL1bK.x * bI.x * bI.y * bI.z * ( 1.0 - smoothstep( uL1bK.z, uL1bK.w, bW.y ) );
  if ( bS > 0.0 ) {
    vec3 bN = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
    vec3 bT = clamp( ( bW - uL1bMin ) * uL1bInv, 0.0, 1.0 );
    float bX = ( bT.x * ( uL1bG.x - 1.0 ) + 0.5 ) / ( 6.0 * uL1bG.x );
    vec2 bYZ = ( bT.yz * ( uL1bG.yz - 1.0 ) + 0.5 ) / uL1bG.yz;
    vec3 bQ = bN * bN;
    vec3 bC = bQ.x * texture( uL1bV, vec3( bX + ( bN.x < 0.0 ? 1.0 : 0.0 ) / 6.0, bYZ ) ).rgb
            + bQ.y * texture( uL1bV, vec3( bX + ( bN.y < 0.0 ? 3.0 : 2.0 ) / 6.0, bYZ ) ).rgb
            + bQ.z * texture( uL1bV, vec3( bX + ( bN.z < 0.0 ? 5.0 : 4.0 ) / 6.0, bYZ ) ).rgb;
    float bA = uL1bK.y;
${hamb ? `    bA *= clamp( mix( uHmA.x, uHmA.y, 1.0 - smoothstep( uHmB.x - 0.6, uHmB.x + 0.6, bW.y ) ) * ( 1.0 + ( uHmA.z - 1.0 ) * smoothstep( 0.5, 0.9, -bN.y ) ), 0.0, 1.0 );\n` : ''}    bC -= bA * dot( bC, vec3( 0.2126, 0.7152, 0.0722 ) );
    reflectedLight.indirectDiffuse = max( reflectedLight.indirectDiffuse + bC * bS * BRDF_Lambert( material.diffuseColor ), vec3( 0.0 ) );
  }
}`;
const ANCHOR = '#include <lights_fragment_end>';
const saved = new WeakMap();   // material -> what it had before

export const isPatched = m => saved.has(m);

// The functions are put on the material; the caller decides when the material is rebuilt (material.dispose() or needsUpdate).
export function patch(m, vol) {
  if (saved.has(m)) return false;
  const obc = m.onBeforeCompile, key = m.customProgramCacheKey;
  saved.set(m, { obc, key, own: [Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey')] });
  m.onBeforeCompile = function (s, r) {
    if (obc) obc.call(m, s, r);
    if (!s.fragmentShader.includes(ANCHOR) || s.fragmentShader.includes('uL1bV')) return;
    Object.assign(s.uniforms, vol.uniforms);
    const hamb = /uniform vec4 uHmA;/.test(s.fragmentShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + DECL).replace(ANCHOR, ANCHOR + body(hamb));
  };
  m.customProgramCacheKey = function () { return (key ? key.call(m) : '') + TAG; };
  return true;
}
export function unpatch(m) {
  const s = saved.get(m); if (!s) return false;
  if (s.own[0]) m.onBeforeCompile = s.obc; else delete m.onBeforeCompile;
  if (s.own[1]) m.customProgramCacheKey = s.key; else delete m.customProgramCacheKey;
  saved.delete(m);
  return true;
}
