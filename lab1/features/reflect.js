// LAB.1 item 8: reflections captured once. Switch: ?reflect=0 off, ?reflect=0.5 half, ?reflect=1 as designed, ?reflect=1.5 stronger.
//
// WHAT THE PAGE DOES ALREADY (found by picking pixels and reading the materials, Dec 16)
//   Every metal thing in the lab, in every room, reflects ONE picture: the page takes a 256-pixel cube picture from a point under the
//   main hall's skylight while it loads (twice, so the second has the first's bounce in it), blurs it into scene.environment and
//   hangs it on everything at one level (scene.environmentIntensity, 0.83). The "Reflection" number each material carries
//   (envMapIntensity: 0.75 on the gilt frames, 1 on the brass...) is never read, because no material has a picture of its own.
//   The picture is taken before the paintings and films are on the walls and from high up, so frames cannot catch them.
//
// WHAT THIS DOES
//   Once, a few seconds after Enter and after the page has stopped making pictures and shaders (it waits for 20 quiet frames), it takes a small cube picture (128 pixels a
//   side) from the middle of the main hall at frame height, one face a frame, blurs it into the form a shiny surface reads (one
//   frame) and hands it to the hall's gilt frames and brass fittings, one material a frame. Those then reflect the hall as it is by
//   then: the paintings, the films, the skylight, the lit walls. Nothing is drawn again after that; the cube's own buffers are
//   freed, only the blurred picture stays.
//   SIZE OF THE BLURRED PICTURE: it is laid out at 256 (6.3 MB), the same layout as the page's own reflection picture, on purpose.
//   three.js builds a shader per layout, so a smaller one (128: 1.5 MB, 64: 0.7 MB) makes every shiny material rebuild its
//   shaders (measured: 29 new shaders, 398 to 427, a stall of seconds on a real graphics card). At 256 none are built.
//   How much you will see: little, by design. The page's picture is already the same room, so frames and brass keep their look; what
//   changes is what they catch (paintings and films on the walls at that moment, the lit walls) and the brass rod and tie-back
//   change most. Measured Dec 16 (software rendering): picture change 1.1 to 1.2 of 255 on frames against 0.8 between two identical
//   pictures, 2.4 against 1.1 on the curtain's brass. It will matter more in rooms that today reflect the hall's picture
//   wrongly (the train, side rooms); only the hall is done in this pass. The piano reads as satin wood, not lacquer: left alone.
//   THE TRAIN (second capture, same switch, same strength): the train's metal trim, brass, glossy paint and window glass reflected the hall's
//   skylight, the wrong room. When the visitor first comes into the carriage (never at Enter, never in the hall; with ?at=train after the hall's
//   own capture), and the page is quiet (the door module started, 20 quiet frames, or 20 s at most), one more picture is taken from the middle
//   of the carriage at 1.6 m, one face a frame, blurred at the same 256 layout (+6.3 MB held, 6 more faces drawn once, none after) and given
//   only to the materials found in the carriage (ROOMS[1].pick). The windows show their moving lake as it is at that moment. The 3D WORX
//   door, stairs and vault are never touched: their meshes count as "outside", so a material they share is skipped; if the door module has not
//   started when the faces are taken, its pieces are hidden for those faces only (stats().train.doorHiddenFaces says so).
//   Not touched: the white gallery's live floor mirror, every other room, any material that other rooms use as well (listed in
//   LAB1.reflect.stats().sharedSkipped), the page's own reflection picture.
//
// STRENGTH (the one number to turn)
//   STRENGTH below, or the address (?reflect=0.5). 1 = the new picture lit at the level the page's own reflection is lit at
//   (scene.environmentIntensity, and it follows that dial). 0 = hand everything back. Above 1 turns the frames toward chrome.
//
// HOW IT PLUGS IN
//   No shader is edited here (no onBeforeCompile): a material that is given a reflection picture builds the same shader code as
//   before. Phones: OFF unless the address asks (?reflect=1): 256 is 6.3 MB there, over the 5 MB allowed; the small layouts (64 pixels,
//   0.7 MB) are used then and cost the shader builds above.

const STRENGTH = 1;          // see above; the address overrides it
const FACE = 128;            // pixels a side of one cube face
const PMREM = 256;           // layout of the blurred picture, computers: the page's own, so no shader is built again
const FACE_PHONE = 64, PMREM_PHONE = 64;   // phones, only when the address asks
const SHINY = (m, o) => m.isMeshStandardMaterial && !m.transparent && m.metalness >= 0.5 && m.roughness <= 0.6 && !(o.parent && o.parent.name === 'ceil');
const ROOMS = [
  // at: where the cube picture is taken from. box: x0, x1, z0, z1, y0, y1 of the room (a mesh belongs to it when its middle is inside).
  // pick: which materials of the room get the picture. keep: a mesh the pass must not touch (its materials are skipped like shared ones).
  { name: 'hall', at: [0, 2.4, 0.5], box: [-6.4, 6.4, -12.2, 12.2, -0.3, 5.9], pick: SHINY },
  // the train carriage: metal trim and brass (as the hall), the glossy lacquer paint (not metal, but roughness 0.35 or less) and the window glass.
  // The 3D WORX door, stairs and vault (everything under window.__WXD) are never touched: their materials stay as the door module made them.
  { name: 'train', at: [0, 1.6, -22], box: [-3, 3, -31.8, -12.6, -0.3, 5], hideWorx: true,
    pick: (m, o) => m.isMeshStandardMaterial && !(o.parent && o.parent.name === 'ceil') &&
      (SHINY(m, o) || (!m.transparent && m.roughness <= 0.35) || (m.transparent && m.roughness <= 0.1 && m.metalness < 0.1 && m.opacity <= 0.5)),
    keep: o => isWorx(o) },
];
// the 3D WORX pieces: the door's leaf group (window.__WXD), the lock keypad (window.__KEYPAD.g, the pads it holds are theirs) and anything added straight to the scene after the page was ready (the door
// module's vault, stair lights and the like arrive that way, minutes after loading). Filled in by reflect(): the scene's children at the start.
let worxOf = () => false;
const isWorx = o => worxOf(o);
const SETTLE_AFTER_ENTER_MS = 3000;   // never sooner than this after Enter
const QUIET_MS = 1500;                // and the numbers of pictures and shaders held have not changed for this long
const QUIET_FRAMES = 20;              // ... for this many frames too
const GIVE_UP_MS = 25000;             // or this long after Enter, whatever is still arriving
const NEAR_GIVE_UP_MS = 20000;        // the train: waits for the door module (window.__WX) and quiet frames, or this long after the visitor came into the carriage, whatever is still arriving
const HALF_FLOAT = 1016, LINEAR = 1006;

export default function reflect(ctx) {
  const state = window.LAB1;
  const phone = 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
  if (phone && ctx.arg('reflect') === null) { state.features.reflect = 'off (phone)'; return; }
  const raw = ctx.arg('reflect'), S = { strength: raw === null || raw === '' || !isFinite(+raw) ? STRENGTH : Math.max(0, +raw) };
  const { CubeCamera, WebGLCubeRenderTarget, PMREMGenerator } = ctx.THREE;
  if (!CubeCamera || !WebGLCubeRenderTarget || !PMREMGenerator) { state.features.reflect = 'failed'; state.errors.push('reflect: the page did not hand over its cube classes'); return; }
  const rn = ctx.renderer, scene = ctx.scene, size = phone ? FACE_PHONE : FACE;
  const lay = +ctx.arg('reflect.layout'), layout = [64, 128, 256].includes(lay) ? lay : phone ? PMREM_PHONE : PMREM;   // ?reflect.layout=128 to try a smaller one

  const early = new Set(scene.children);   // the page's own top-level groups; whatever is added later is not ours to touch
  worxOf = o => { const d = window.__WXD, k = window.__KEYPAD && window.__KEYPAD.g; let top = o; for (let q = o; q; q = q.parent) { if (q === d || q === k) return true; top = q; if (q.parent === scene) break; } return top.parent === scene && !early.has(top); };
  const worxRoots = () => [window.__WXD, ...scene.children.filter(c => !early.has(c))].filter(Boolean);
  const materialsOf = o => (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean);
  const inside = (o, b) => {   // the middle of the mesh, in world space, is inside the room's box
    const g = o.geometry; if (!g) return false;
    if (!g.boundingBox) g.computeBoundingBox();
    const a = g.boundingBox.min, z = g.boundingBox.max, e = o.matrixWorld.elements;
    const x = (a.x + z.x) / 2, y = (a.y + z.y) / 2, w = (a.z + z.z) / 2;
    const X = e[0] * x + e[4] * y + e[8] * w + e[12], Y = e[1] * x + e[5] * y + e[9] * w + e[13], Z = e[2] * x + e[6] * y + e[10] * w + e[14];
    return X >= b[0] && X <= b[1] && Z >= b[2] && Z <= b[3] && Y >= b[4] && Y <= b[5];
  };

  // One job per room: its own statistics, its own cube picture (taken once, freed after the blur), its own blurred picture.
  function makeJob(room) {
    const st = { state: 'waiting', size, layout, phone, captures: 0, faceRenders: 0, bytes: 0, materials: 0, sharedSkipped: [], programsAtStart: 0, ms: { faces: [], blur: 0, apply: 0 }, room: room.name, marks: [] };
    const entries = [];           // { m, envMap0, int0 } one per material that was handed the picture
    let tex = null, applied = 0, cc = null, rt = null, face = 0, queue = null, lastEI = -1;

    function findMaterials() {
      scene.updateMatrixWorld(true);
      const use = new Map();   // material -> { inRoom, outside, pick }
      scene.traverse(o => {
        if (!o.isMesh) return;
        const ins = inside(o, room.box) && !(room.keep && room.keep(o));   // a kept mesh counts as "outside": a material it uses is never handed the picture
        for (const m of materialsOf(o)) {
          let u = use.get(m); if (!u) use.set(m, u = { inRoom: 0, outside: 0, pick: false });
          if (ins) { u.inRoom++; if (room.pick(m, o)) u.pick = true; } else u.outside++;
        }
      });
      const out = [];
      for (const [m, u] of use) {
        if (!u.pick) continue;
        if (u.outside) { st.sharedSkipped.push((m.color ? m.color.getHexString() : '?') + ' m' + m.metalness + ' r' + m.roughness + ' x' + (u.inRoom + u.outside)); continue; }
        out.push(m);
      }
      return out;
    }
    function give(m) {
      if (!entries.some(e => e.m === m)) entries.push({ m, envMap0: m.envMap, int0: m.envMapIntensity, rot0: m.envMapRotation.clone() });
      m.envMap = tex; m.envMapRotation.copy(scene.environmentRotation); m.envMapIntensity = scene.environmentIntensity * S.strength;
    }
    function takeBack() { for (const e of entries) { e.m.envMap = e.envMap0; e.m.envMapIntensity = e.int0; e.m.envMapRotation.copy(e.rot0); } entries.length = 0; }
    function begin() {
      const T = performance.now();
      st.beganAt = T; st.programsAtStart = rn.info.programs ? rn.info.programs.length : 0;
      st.doorModuleStarted = !!window.__WX;   // the 3D WORX door module: if it is not up yet the capture is taken without it (said in the report)
      rt = new WebGLCubeRenderTarget(size, { type: HALF_FLOAT, generateMipmaps: false, minFilter: LINEAR, magFilter: LINEAR });
      cc = new CubeCamera(0.1, 60, rt);
      cc.position.set(...room.at);
      cc.coordinateSystem = rn.coordinateSystem; cc.updateCoordinateSystem(); cc.updateMatrixWorld(true);
      face = 0; st.state = 'faces'; st.ms.faces = [];
      queue = findMaterials(); st.materials = queue.length;
      st.ms.find = +(performance.now() - T).toFixed(1);
    }
    function oneFace() {
      const T = performance.now(), gl = rn.getContext();
      const prev = rn.getRenderTarget(), pf = rn.getActiveCubeFace(), pm = rn.getActiveMipmapLevel(), xr = rn.xr.enabled;
      rn.xr.enabled = false;
      // the 3D WORX door module is still building: its pieces are left out of this one picture (put back at once), so no half-built door is in it
      const hide = room.hideWorx && !window.__WX ? worxRoots().filter(o => o.visible) : [];
      for (const o of hide) o.visible = false;
      try { rn.setRenderTarget(rt, face); rn.render(scene, cc.children[face]); }
      finally { for (const o of hide) o.visible = true; rn.setRenderTarget(prev, pf, pm); rn.xr.enabled = xr; }
      if (hide.length) st.doorHiddenFaces = (st.doorHiddenFaces || 0) + 1;
      gl.finish(); st.faceRenders++; st.ms.faces.push(+(performance.now() - T).toFixed(1));
      if (++face === 6) st.state = 'blur';
    }
    function blur() {
      const T = performance.now(), gen = new PMREMGenerator(rn), prev = rn.getRenderTarget();
      // the blurred picture takes its layout from the cube's size: say it is `layout`, the cube is sampled by direction, so nothing else changes
      const img = rt.texture.image[0], w0 = img.width; img.width = layout;
      const out = gen.fromCubemap(rt.texture);
      img.width = w0;
      gen.dispose(); rt.dispose(); rt = null; cc = null; rn.getContext().finish();
      if (rn.getRenderTarget() !== prev) rn.setRenderTarget(prev);
      tex = out.texture; tex.name = 'LAB1-reflect-' + room.name;
      st.bytes = out.width * out.height * 8;   // half-float RGBA
      st.ms.blur = +(performance.now() - T).toFixed(1); st.captures++;
      st.state = 'apply'; applied = 0;
    }
    function applyNext() {
      const T = performance.now();
      if (S.strength > 0) give(queue[applied]);
      applied++; st.ms.apply = +(st.ms.apply + performance.now() - T).toFixed(1);
      if (applied >= queue.length) { st.state = 'done'; st.doneAt = performance.now(); lastEI = scene.environmentIntensity; }
    }
    // the steps after 'waiting' are the same for every room; the caller says when 'waiting' ends by calling begin()
    function step(now) {
      if (st.state !== 'waiting' && st.state !== 'done') st.marks.push([st.state, Math.round(now), rn.info.programs.length, rn.info.memory.textures, rn.info.memory.geometries]);   // when each step ran (the tests look at the frame after each)
      switch (st.state) {
        case 'faces': return oneFace();
        case 'blur': return blur();
        case 'apply': return applyNext();
        case 'done': {
          if (!tex) return;
          const ei = scene.environmentIntensity;   // the hall's dials move it; the frames follow
          if (ei !== lastEI) { lastEI = ei; for (const e of entries) e.m.envMapIntensity = ei * S.strength; }
        }
      }
    }
    function setStrength() {
      if (st.state !== 'done') return;
      if (S.strength === 0) takeBack();
      else { for (const m of queue) give(m); }
    }
    return { st, room, begin, step, setStrength, count: () => entries.length };
  }

  const hall = makeJob(ROOMS[0]), train = makeJob(ROOMS[1]);
  const hs = hall.st, ts = train.st;
  let enteredAt = 0, busyKey = '', busyAt = 0, quiet = 0;
  let nearAt = 0, nBusyKey = '', nBusyAt = 0, nQuiet = 0;
  const key = () => rn.info.memory.textures + '|' + rn.info.programs.length;   // pictures and shaders the page is still making

  const inTrain = () => {
    const e = ctx.eye(), b = ROOMS[1].box;
    return !!e && e.x >= b[0] && e.x <= b[1] && e.z >= b[2] + 0.2 && e.z <= b[3] && !ctx.inWhite();
  };

  ctx.tick(() => {
    const now = performance.now();
    if (hs.state === 'waiting') {
      const intro = document.getElementById('intro');
      if (!intro || !intro.classList.contains('gone')) return;
      const k = key();   // pictures and shaders the page is still making after Enter
      if (!enteredAt) { enteredAt = now; busyKey = k; busyAt = now; quiet = 0; return; }
      if (k !== busyKey) { busyKey = k; busyAt = now; quiet = 0; } else quiet++;
      // quiet is counted in frames as well as time: one long frame (the page building shaders) must not count as a quiet second
      if (now - enteredAt >= GIVE_UP_MS || (now - enteredAt >= SETTLE_AFTER_ENTER_MS && now - busyAt >= QUIET_MS && quiet >= QUIET_FRAMES)) hall.begin();
      return;
    }
    if (hs.state !== 'done') return hall.step(now);   // the hall's capture runs alone; the train's never overlaps it
    hall.step(now);
    if (ts.state === 'waiting') {
      // the train: only once the visitor is inside the carriage (never at Enter in the hall), and then once its own pictures are drawn and the frames are quiet
      if (!inTrain()) { nearAt = 0; return; }
      const k = key();
      if (!nearAt) { nearAt = now; nBusyKey = k; nBusyAt = now; nQuiet = 0; return; }
      if (k !== nBusyKey) { nBusyKey = k; nBusyAt = now; nQuiet = 0; } else nQuiet++;
      // waits for the door module too (it is finished when window.__WX is set), but not longer than NEAR_GIVE_UP_MS: then it is taken without the door
      if (now - nearAt >= NEAR_GIVE_UP_MS || (window.__WX && now - nearAt >= QUIET_MS && now - nBusyAt >= QUIET_MS && nQuiet >= QUIET_FRAMES)) train.begin();
      return;
    }
    train.step(now);
  });

  // LAB1.reflect: the numbers, live. set('strength', 0) hands every material back to the page's own picture (for on/off pictures).
  window.LAB1.reflect = {
    set(k, v) {
      if (k !== 'strength') return;
      S.strength = Math.max(0, +v);
      hall.setStrength(); train.setStrength();
    },
    now() { enteredAt = enteredAt || performance.now(); if (hs.state === 'waiting') { enteredAt -= GIVE_UP_MS; } },   // test hook: skip the waiting
    stats() { return { ...hs, strength: S.strength, programsNow: rn.info.programs ? rn.info.programs.length : 0, given: hall.count(), train: { ...ts, given: train.count() } }; },
  };
}
