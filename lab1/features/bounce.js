// LAB.1 item 7: bounced light, computed ahead of time. Switch: ?bounce=0 off, ?bounce=0.5 half, ?bounce=1 as designed, ?bounce=2 double.
//
// WHAT THE PAGE DOES ALREADY (read from the scene, Dec 17)
//   The main hall is lit by two directional lights with baked shadows (the sun and its fill), a few point lights, and one flat
//   "ambient" that stands in for all bounced light: a two-colour sky light plus the reflection picture, the same from every side
//   of the room. The hall's ambience dials scale it by height and by which way a face looks; as dialled today a face looking down
//   gets none of it and a face looking up 16%. So the underside of a table is black, and a wall by the green carpet is lit exactly
//   like a wall by the wood.
//
// WHAT THIS DOES
//   Once, after Enter and after the page has gone quiet, it measures the light that actually arrives at 225 points in the hall (a
//   5 x 5 x 9 lattice, about 2.9 m apart across the floor and 1.2 m apart in height): at each point six tiny drawings of the room
//   (16 pixels a side), added up into the colour arriving from each of the six sides. Lamps, screens and the skylight are cut down
//   to the brightness of a lit surface first (CLAMP), and playing films are left out: the page's lights already stand for those;
//   this is only what surfaces send back. The 225 x 6 colours go into one 3D picture of 10.8 KB. The hall's own matt materials
//   then read it: three small lookups a pixel, added to the light the surface already gets.
//   So that it adds colour and not brightness: where the page's ambient already reaches a surface (the walls), only the COLOUR of
//   the measured light is added, with its grey part taken out (greener by the carpet, warmer by the wood, brightness unchanged).
//   Where the ambient is dialled away (faces looking down, and the band under the cornice), the measured light itself is added.
//   The floor and other faces looking up get the colour only: Slain dialled the floor's ambient down and it stays that dark.
//   Above the cornice it fades out: the ceiling is black by Slain's choice and stays so.
//   Nothing is drawn again afterwards. LAB1.bounce.rebake() measures again (same picture, new numbers, no shader is built), and it
//   runs by itself 1.5 s after the hall's "Lights" or "Sun and ambience" dials stop moving.
//
// STRENGTH (the one number to turn)
//   STRENGTH below, or the address (?bounce=0.5). 1 = the measured light as it is. 0 = nothing added.
//
// COST
//   One time: 1,350 tiny drawings, spread over frames (BUDGET_MS of them a frame), then each of the hall's matt materials gets its
//   shader rebuilt once with the lookup in it. The new shaders are built on copies first, in the background where the browser
//   can, and the real materials switch over only when they are ready, a few a frame. Memory: the 10.8 KB picture.
//   Every frame after: the three lookups in the hall's shaders, and one multiply to follow the lights (the page's dark mode
//   dims the bounce with them). No extra draw, no extra picture.
//   Phones: OFF unless the address asks (?bounce=1). The memory is tiny, but the shader rebuilds have not been seen on a phone.
//
// HOW IT PLUGS IN
//   The measuring and the 3D picture are a small tool of their own, lab1/features/bake/ (docs/bake-tool.md), so the train can use
//   it next. Materials are patched by chaining onto the page's own onBeforeCompile wrappers; each gets its own
//   customProgramCacheKey (the page's key plus a tag). Materials other rooms use as well are left alone, so are metals, glass and
//   the ceiling.
import { createCapture } from './bake/capture.js';
import { createVolume, latticePoints, patch, unpatch, isPatched, TAG } from './bake/volume.js';

const STRENGTH = 1;          // see above; the address overrides it
const NEUTRAL = 1;           // 1 = add colour only where the page's ambient already lights a surface; 0 = add the measured light everywhere
const CLAMP = 1.5;           // light sources are cut to this before adding up (a sunlit wall is about 0.3 to 1)
const FACE = 16;             // pixels a side of one tiny drawing
const BUDGET_MS = 4;         // time a frame the measuring may use (at least one drawing a frame)
const ROOMS = [
  // box: surfaces inside it read the light (and a mesh belongs to the room when its middle is inside). lattice: where it is measured.
  // fade: the light fades out between these heights. pick: which of the room's materials read it.
  { name: 'hall', box: { min: [-6.35, -0.3, -12.7], max: [6.35, 5.7, 12.25] },
    lattice: { grid: [5, 5, 9], min: [-5.7, 0.2, -11.5], max: [5.7, 5.0, 11.5] }, fade: [5.25, 5.6],
    pick: (m, o) => m.isMeshStandardMaterial && !m.transparent && m.metalness < 0.9 && !(o.parent && o.parent.name === 'ceil'),
    dials: ['hallLights', 'hallSun'] },
];
const SETTLE_AFTER_ENTER_MS = 3000;   // never sooner than this after Enter
const QUIET_MS = 1500;                // and the numbers of pictures and shaders held have not changed for this long
const QUIET_FRAMES = 20;              // ... for this many frames too
const GIVE_UP_MS = 25000;             // or this long after Enter, whatever is still arriving
const LINK_FRAMES = 20;               // frames to leave the new shaders before the materials switch to them
const SWAP_A_FRAME = 4;               // materials switched over in one frame
const DIAL_REST_MS = 1500;            // a dial must rest this long before the light is measured again

export default function bounce(ctx) {
  const state = window.LAB1;
  const phone = 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
  if (phone && ctx.arg('bounce') === null) { state.features.bounce = 'off (phone)'; return; }
  const num = (n, d) => { const v = ctx.arg(n); return v === null || v === '' || !isFinite(+v) ? d : Math.max(0, +v); };
  const S = { strength: num('bounce', STRENGTH), neutral: num('bounce.neutral', NEUTRAL), clamp: num('bounce.clamp', CLAMP), budget: num('bounce.budget', BUDGET_MS) };
  const THREE = ctx.THREE, rn = ctx.renderer, scene = ctx.scene, room = ROOMS[0];
  if (!THREE.WebGLCubeRenderTarget || !rn.capabilities.isWebGL2) { state.features.bounce = 'failed'; state.errors.push('bounce: needs the page\'s picture classes and WebGL 2'); return; }
  const pts = latticePoints(room.lattice.grid, room.lattice.min, room.lattice.max);
  const st = { state: 'waiting', room: room.name, phone, grid: room.lattice.grid, points: pts.length, face: FACE, bakes: 0, bytes: 0, materials: 0, sharedSkipped: 0, compiled: 0, swapped: 0,
    capture: null, sides: null, programsAtStart: 0, programsCompiled: 0, programsDone: 0, marks: [], lightScale: 1 };
  let cap = null, vol = null, queue = [], clones = new Map(), users = new Map(), all = null, crt = null, at = 0, linkAt = 0, linked = false;
  let enteredAt = 0, busyKey = '', busyAt = 0, quiet = 0, lights = [], lights0 = 0, again = false, looked = false, patchedOnce = false, dialSig = null, dialAt = 0, tickN = 0, capFrames = 0, capT0 = 0;

  const materialsOf = o => (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean);
  const inside = o => {   // the middle of the mesh, in world space, is inside the room's box
    const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return false;
    if (!g.boundingBox) g.computeBoundingBox();
    const a = g.boundingBox.min, z = g.boundingBox.max, e = o.matrixWorld.elements, b = room.box;
    const x = (a.x + z.x) / 2, y = (a.y + z.y) / 2, w = (a.z + z.z) / 2;
    const X = e[0] * x + e[4] * y + e[8] * w + e[12], Y = e[1] * x + e[5] * y + e[9] * w + e[13], Z = e[2] * x + e[6] * y + e[10] * w + e[14];
    return X >= b.min[0] && X <= b.max[0] && Y >= b.min[1] && Y <= b.max[1] && Z >= b.min[2] && Z <= b.max[2];
  };
  const isFilm = o => materialsOf(o).some(m => (m.map && m.map.isVideoTexture) || (m.emissiveMap && m.emissiveMap.isVideoTexture));
  // left out of the measuring: playing films (their light changes), and anything that draws another picture each time it is seen
  // (the lock door's stairwell, a mirror): one such thing in view would cost a whole second scene for every tiny drawing
  const own = Object.prototype.hasOwnProperty, leaveOut = o => own.call(o, 'onBeforeRender') || own.call(o, 'onAfterRender') || isFilm(o);
  const visitorInRoom = () => { const p = ctx.camera.position, b = room.box; return !(ctx.inWhite && ctx.inWhite()) && p.x >= b.min[0] && p.x <= b.max[0] && p.z >= b.min[2] && p.z <= b.max[2]; };
  const lightSum = () => { let s = 0; for (const l of lights) s += l.visible ? l.intensity : 0; return s; };

  function findMaterials() {
    scene.updateMatrixWorld(true);
    const use = new Map(); users = new Map(); lights = [];
    scene.traverse(o => {
      if (o.isDirectionalLight) lights.push(o);
      if (!o.isMesh) return;
      const ins = inside(o);
      for (const m of materialsOf(o)) {
        let u = use.get(m); if (!u) { use.set(m, u = { inRoom: 0, outside: 0, pick: false }); users.set(m, []); }
        users.get(m).push(o);
        if (ins) { u.inRoom++; if (room.pick(m, o)) u.pick = true; } else u.outside++;
      }
    });
    const out = []; st.sharedSkipped = 0;
    for (const [m, u] of use) { if (!u.pick) continue; if (u.outside) { st.sharedSkipped++; continue; } out.push(m); }
    return out;
  }

  // ---- measuring ----
  function beginCapture() {
    if (!looked) { findMaterials(); looked = true; }
    if (lights.length && lightSum() <= 1e-3) return false;      // the hall's lights are out (dark mode): wait for them
    if (!visitorInRoom()) return false;                          // the page hides a room the visitor is not in: wait for them
    cap = createCapture({ THREE, renderer: rn, scene, Camera: ctx.camera.constructor, face: FACE, clamp: S.clamp, hide: leaveOut });
    cap.start(pts); capFrames = 0; capT0 = performance.now(); lights0 = lightSum();
    st.state = 'capture'; return true;
  }
  function stepCapture() {
    const K = vol && vol.uniforms.uL1bK.value, k = K ? K[0] : 0;
    if (K) K[0] = 0;                                            // measure the room without the bounce already added
    let done; try { done = cap.step(S.budget); } finally { if (K) K[0] = k; }
    capFrames++;
    if (!done) return;
    const v = cap.result, sides = [0, 0, 0, 0, 0, 0].map(() => [0, 0, 0]);
    for (let p = 0; p < pts.length; p++) for (let d = 0; d < 6; d++) for (let c = 0; c < 3; c++) sides[d][c] += v[p * 18 + d * 3 + c] / pts.length;
    st.sides = sides.map(s => s.map(x => +x.toFixed(4)));       // the mean light from +x, -x, +y (above), -y (below), +z, -z
    st.capture = { ...cap.stats, ms: Math.round(cap.stats.ms), frames: capFrames, wallMs: Math.round(performance.now() - capT0), clippedShare: +(cap.stats.clipped / Math.max(1, cap.stats.texels)).toFixed(4), peak: +cap.stats.peak.toFixed(2), budget: S.budget };
    if (!vol) {
      vol = createVolume({ THREE, grid: room.lattice.grid, min: room.lattice.min, max: room.lattice.max });
      vol.uniforms.uL1bB0.value.set(...room.box.min); vol.uniforms.uL1bB1.value.set(...room.box.max);
      const K2 = vol.uniforms.uL1bK.value; K2[0] = 0; K2[1] = S.neutral; K2[2] = room.fade[0]; K2[3] = room.fade[1];
      st.bytes = vol.bytes;
    }
    vol.set(v); cap.dispose(); cap = null; st.bakes++;
    st.state = patchedOnce ? 'done' : 'patch';
  }

  // ---- the materials: new shaders are built on copies first; the real ones switch when the copies are ready ----
  function patchAll() {
    st.programsAtStart = rn.info.programs.length; patchedOnce = true;
    queue = findMaterials(); st.materials = queue.length;
    for (const m of queue) {
      patch(m, vol);                                            // the functions only; the material keeps drawing with its old shader
      let c = null;
      try { c = m.clone(); c.defines = m.defines ? { ...m.defines } : c.defines; c.onBeforeCompile = (s, r) => m.onBeforeCompile(s, r); c.customProgramCacheKey = () => m.customProgramCacheKey(); } catch (e) { c = null; }
      if (c) clones.set(m, c);
    }
    all = new THREE.Group(); at = 0;
    crt = new THREE.WebGLRenderTarget(1, 1);                    // the page draws the hall into a buffer, not the screen: shaders differ between the two
    st.state = 'compile';
  }
  function standIns(m) {   // the meshes that use m, as the renderer will see them, with the copy in m's place
    const g = new THREE.Group();
    for (const o of users.get(m) || []) {
      const s = Object.create(o);
      s.material = Array.isArray(o.material) ? o.material.map(x => clones.get(x) || x) : clones.get(m);
      s.children = [];
      g.children.push(s); all.children.push(s);
    }
    return g;
  }
  function withTarget(f) {
    const prev = rn.getRenderTarget(), pf = rn.getActiveCubeFace(), pm = rn.getActiveMipmapLevel();
    try { rn.setRenderTarget(crt); return f(); } finally { rn.setRenderTarget(prev, pf, pm); }
  }
  function compileSome() {
    const t0 = performance.now();
    do {
      const m = queue[at++];
      if (clones.has(m)) { try { withTarget(() => rn.compile(standIns(m), ctx.camera, scene)); st.compiled++; } catch (e) { clones.delete(m); } }
    } while (at < queue.length && performance.now() - t0 < S.budget);
    if (at < queue.length) return;
    st.programsCompiled = rn.info.programs.length; linkAt = 0; linked = false; at = 0;
    let p = null; try { p = withTarget(() => rn.compileAsync(all, ctx.camera, scene)); } catch (e) { p = null; }
    if (p && p.then) p.then(() => { linked = true; }, () => { linked = true; }); else linked = true;
    st.state = 'link';
  }
  function swapSome() {
    for (let n = 0; n < SWAP_A_FRAME && at < queue.length; n++, at++) queue[at].dispose();   // lets go of the old shader; the next draw takes the new one, already built
    st.swapped = at;
    if (at < queue.length) return;
    all = null; crt.dispose(); crt = null;
    st.programsDone = rn.info.programs.length;                  // the old shaders are let go at once; the new ones were counted with the copies
    st.state = 'done'; st.doneAt = performance.now();
  }

  ctx.tick(() => {
    if (st.state === 'failed') return;
    try { step(); } catch (e) {   // a fault here must not stop the other features' frames: say so once and stand down
      st.state = 'failed'; state.features.bounce = 'failed'; state.errors.push('bounce: ' + (e && e.message || e)); console.warn('[LAB.1] bounce', e);
      if (vol) vol.uniforms.uL1bK.value[0] = 0;
    }
  });
  function step() {
    const now = performance.now(); tickN++;
    if (st.state !== 'waiting' && st.state !== 'done' && st.state !== 'removed') st.marks.push([st.state, Math.round(now)]);
    switch (st.state) {
      case 'waiting': {
        const intro = document.getElementById('intro');
        if (!intro || !intro.classList.contains('gone')) return;
        const key = rn.info.memory.textures + '|' + rn.info.programs.length;   // pictures and shaders the page is still making after Enter
        if (!enteredAt) { enteredAt = now; busyKey = key; busyAt = now; quiet = 0; return; }
        if (key !== busyKey) { busyKey = key; busyAt = now; quiet = 0; } else quiet++;
        const r = state.reflect && state.reflect.stats && state.reflect.stats().state;   // item 8 goes first: frames and brass should be as they will stay
        if (state.features.reflect === 'on' && r !== 'done' && now - enteredAt < 2 * GIVE_UP_MS) return;
        if (now - enteredAt >= GIVE_UP_MS || (now - enteredAt >= SETTLE_AFTER_ENTER_MS && now - busyAt >= QUIET_MS && quiet >= QUIET_FRAMES)) { st.beganAt = now; beginCapture(); }
        return;
      }
      case 'capture': if (!visitorInRoom()) return; return stepCapture();   // the page hides a room the visitor has left: wait for them
      case 'patch': return patchAll();
      case 'compile': return compileSome();
      case 'link': if (++linkAt >= LINK_FRAMES && linked) st.state = 'swap'; return;
      case 'swap': return swapSome();
      case 'done': {
        // follow the hall's lights (dark mode fades them out; the bounce goes with them)
        const ls = lights0 > 0 ? Math.min(1.25, lightSum() / lights0) : 1; st.lightScale = +ls.toFixed(3);
        vol.uniforms.uL1bK.value[0] = S.strength * ls; vol.uniforms.uL1bK.value[1] = S.neutral;
        if (again) { if (beginCapture()) again = false; return; }
        // the hall's dials: when one has moved and then rested, measure again
        if (tickN % 30 === 0) {
          const TA = window.__WXH && window.__WXH.TA;
          if (TA) { const sig = JSON.stringify(room.dials.map(k => TA[k])); if (dialSig === null) dialSig = sig; else if (sig !== dialSig) { dialSig = sig; dialAt = now; } }
        }
        if (dialAt && now - dialAt >= DIAL_REST_MS) { dialAt = 0; st.dialRebakes = (st.dialRebakes || 0) + 1; if (!beginCapture()) again = true; }
      }
    }
  }

  // LAB1.bounce: rebake() measures the light again; set('strength', 0) adds nothing (for on/off pictures); remove() hands every
  // material back as it was (their shaders are rebuilt at once: for tests) and apply() patches them again.
  window.LAB1.bounce = {
    rebake() { if (st.state === 'done') { if (!beginCapture()) again = true; return true; } if (st.state === 'removed' || st.state === 'waiting') return false; again = true; return true; },
    set(k, v) {
      if (!(k in S)) return;
      S[k] = Math.max(0, +v);
      if (vol && st.state === 'done') { vol.uniforms.uL1bK.value[0] = S.strength * st.lightScale; vol.uniforms.uL1bK.value[1] = S.neutral; }
    },
    remove() {
      if (st.state !== 'done') return false;
      for (const m of queue) if (isPatched(m)) { unpatch(m); m.dispose(); }
      for (const c of clones.values()) c.dispose();
      clones.clear(); queue = []; st.swapped = st.compiled = 0; st.state = 'removed'; return true;
    },
    apply() { if (st.state !== 'removed') return false; st.state = 'patch'; return true; },   // after remove(): patch the materials again (the measured light is kept)
    now() { enteredAt = enteredAt || performance.now(); if (st.state === 'waiting') enteredAt -= 2 * GIVE_UP_MS; },   // test hook: skip the waiting
    stats() { return { ...st, drawn: cap ? cap.stats.faces : null, strength: S.strength, neutral: S.neutral, clamp: S.clamp, tag: TAG, programsNow: rn.info.programs ? rn.info.programs.length : 0, patched: queue.filter(isPatched).length }; },
  };
}
