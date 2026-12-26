// A still of the green door (lab/worx/door-thumb.webp), shown in the door's place until the live door is ready.
// Why: on a phone the live door builds only when the visitor is within 16 m of it, so from the hall he sees 4.0's plain wooden door first and the green door
// snaps on as he walks in (Slain, Dec 17). The still is the real door at rest, drawn once ahead of time (tools/bake-door-thumb.md says how), 512 px tall.
// It is a flat picture on one quad, unlit, with mipmaps and anisotropic filtering, 1.5 mm in front of the wooden leaf. When the live door is shown
// (window.__WX.cur is set) the still fades out over 0.6 s and is removed, and freed on a computer; a phone keeps it for the next time the live door is let go. Nothing here touches the door module; it only reads window.__WXG,
// window.__WXD (4.0's door group) and window.__WX. It asks for the picture when the train is built, not before, and loads three.js only then.
// Skipped with ?worx=0 (that switch keeps the wooden door on purpose) and when the door was left open (the still is the closed door).
const W = .76, HT = 1.962 + .1693, FACE = .015, FILE = 'lab/worx/door-thumb.webp', GAIN = 1;   // GAIN: brightness of the still against the live door (1 = as baked)
const state = window.__wxThumb = { asked: false, shown: false, gone: false, loadedMs: null };
// the wooden stand-in door must fill the doorway to the top (Slain, Dec 17: "there's a gap at the top"). A strip of the leaf's own wood and material goes on top of it; it goes when the live door is shown.
function patchWood(D) {
  try {
    const leaf = D.children.find(o => o.isMesh && o.geometry && o.geometry.parameters && Math.abs(o.geometry.parameters.height - 1.962) < 1e-3 && Math.abs(o.geometry.parameters.width - .03) < 1e-3);
    if (!leaf) { state.woodPatch = 'no leaf found'; return; }
    const p = leaf.geometry.parameters, gap = HT - p.height, top = leaf.position.y + p.height / 2;
    const g = leaf.geometry.clone(); g.scale(1, gap / p.height, 1);   // the leaf's own geometry, squashed: the wood's grain and texture carry on
    const m = new leaf.constructor(g, leaf.material); m.position.set(leaf.position.x, top + gap / 2, leaf.position.z); m.name = 'door wood top'; D.add(m); state.woodPatch = m;
    const iv = setInterval(() => { if (window.__WX && window.__WX.cur) { clearInterval(iv); D.remove(m); m.geometry.dispose(); } }, 300);
  } catch (e) { state.woodPatch = 'failed: ' + e.message; }
}
(async () => {
  let skip = false;
  try { if (new URLSearchParams(location.search).get('worx') === '0') skip = true; if (localStorage.getItem('slain-galleries-door-open') === '1') skip = true; } catch {}
  while (!(window.__WXG && window.__WXD)) { if (window.__WX && window.__WX.cur) return; await new Promise(r => setTimeout(r, 200)); }
  patchWood(window.__WXD);   // 4.0's wooden leaf is 1.962 m high and the doorway 2.131 m (the tall build): a strip of the same wood fills the gap above it
  if (skip) return;
  const t0 = performance.now();   // the train is built: from here to the still standing in the door is what is timed
  if (window.__WX && window.__WX.cur) return;   // the live door got there first
  state.asked = true;
  const base = window.__wxURL ? window.__wxURL(FILE) : new URL(FILE, document.baseURI).href;
  const [THREE, img] = await Promise.all([import('three'), new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => rej(new Error('door still failed to load')); i.src = base; })]);
  if (window.__WX && window.__WX.cur) return;
  const G = window.__WXG, D = window.__WXD, tx = new THREE.Texture(img);
  tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = Math.min(8, G.rn?.capabilities?.getMaxAnisotropy?.() || 1); tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tx, toneMapped: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); mat.color.setScalar(GAIN);
  // the door's own frame (doors.js): the face is built facing +z, turned -90 degrees about y onto the door, centred 0.989 + DH/2 up and .38 along
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, HT), mat); m.rotation.y = -Math.PI / 2; m.position.set(-(FACE + .0015), .989 + .1693 / 2, .38); m.name = 'door still'; m.frustumCulled = false;
  state.loadedMs = Math.round(performance.now() - t0); state.mesh = m;
  for (;;) {
    D.add(m); mat.opacity = 1; state.shown = true; state.gone = false;
    while (!(window.__WX && window.__WX.cur)) await new Promise(r => setTimeout(r, 150));
    const f0 = performance.now(); await new Promise(res => { const step = () => { const k = (performance.now() - f0) / 600; mat.opacity = Math.max(0, 1 - k); if (k >= 1) res(); else requestAnimationFrame(step); }; requestAnimationFrame(step); });
    D.remove(m); state.gone = true;
    if (!(window.__wxLazy && window.__wxLazy.phone)) break;   // a computer keeps the live door for good
    // Phone memory diet (Dec 17): far from the door a phone lets the live door go (window.__WX.released) and builds it again on the way back.
    // The still stands in again for that time, unless the door has been opened. It is kept (about half a megabyte) instead of loaded again.
    while (!(window.__WX && window.__WX.released && !(G.ft && G.ft.doorOpen && G.ft.doorOpen()))) await new Promise(r => setTimeout(r, 300));
  }
  m.geometry.dispose(); mat.dispose(); tx.dispose();
})().catch(e => console.warn('door still', e));
