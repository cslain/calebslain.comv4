// LAB.1 entry (loaded by lab1/index.html, which tools/make-lab1.py makes from lab/index.html).
//
// ADD A FEATURE
//   1. Write lab1/features/<name>.js with `export default function (ctx) { ... }`. It runs once the gallery is ready.
//   2. Add one line to FEATURES below: <name>: { file, on }  (on: whether it starts on).
//   3. Switch it from the address: ?<name>=0 off, ?<name>=1 on (a feature may take other values, ctx.arg('<name>')).
//      ?lab1=0 turns every feature off: the page then behaves as the lab (only the "LAB.1" label stays).
// ctx = { THREE, G, scene, camera, renderer, eye(), inWhite(), arg(name), tick(fn), onRender(fn), audio(), bus(), soundOn(), log(...) }
//   THREE   the page's own three.js classes (no second copy), see lab1/three-bridge.js
//   G       window.__L1G, the bridge tools/make-lab1.py puts in the page
//   tick(fn)       fn(dt, seconds) about every frame while the page is drawing
//   onRender(fn)   fn(camera, scene, render, when) around each draw of the page's main view, when = 'before' | 'after' (render = the real renderer.render, for an extra pass)
// A feature's file is only fetched when its switch is on. Keep a feature's cost at zero until the visitor is near it.
import { makeTHREE } from './three-bridge.js';

const FEATURES = {
  gun: { file: './features/gun.js', on: true },
  camera: { file: './features/camera.js', on: true },   // item 1, the camera finish (?camera=0.5 half strength)
  reflect: { file: './features/reflect.js', on: true }, // item 8, reflections captured once (?reflect=0.5 half strength)
  bounce: { file: './features/bounce.js', on: true },   // item 7, bounced light computed ahead (?bounce=0.5 half strength)
};

const q = new URLSearchParams(location.search);
const arg = n => q.get(n);
const isOn = (n, d) => { const v = arg(n); return v === null ? d : !/^(0|off|false|no)$/i.test(v); };
const master = isOn('lab1', true);
const state = window.LAB1 = { master, features: {}, errors: [] };

for (const [n, f] of Object.entries(FEATURES)) state.features[n] = master && isOn(n, f.on) ? 'on' : 'off';

const log = (...a) => console.log('[LAB.1]', ...a);
const wait = (ok, ms = 250) => new Promise(res => { const t = setInterval(() => { if (ok()) { clearInterval(t); res(); } }, ms); });

(async () => {
  const names = Object.keys(FEATURES).filter(n => state.features[n] === 'on');
  if (!names.length) return;
  await wait(() => window.__L1G && window.__gallery && window.__gallery.ready);
  const G = window.__L1G, THREE = makeTHREE(G.C);
  let cbs = [], rcbs = [], last = performance.now();
  const loop = () => { const t = performance.now(), dt = Math.min(.1, (t - last) / 1e3); last = t; for (const f of cbs) f(dt, t / 1e3); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const ctx = {
    THREE, G, arg, log, scene: G.ft.scene, camera: G.ft.camera, renderer: G.rn,
    eye: G.eye, inWhite: G.inWhite, audio: G.audio, bus: G.bus, soundOn: G.on,
    tick: f => { cbs.push(f); return () => { cbs = cbs.filter(x => x !== f); }; },
    onRender: f => { wrapRender(); rcbs.push(f); return () => { rcbs = rcbs.filter(x => x !== f); }; },
  };
  // one wrapper on the renderer, installed only when a feature first asks for onRender; it acts on the page's main camera only
  // (fn(camera, scene, render) runs before the page's draw; `render(scene2, camera)` of the original is returned for after-draw passes)
  let wrapped = false;
  function wrapRender() {
    if (wrapped) return; wrapped = true;
    const rn = G.rn, orig = rn.render.bind(rn);
    rn.render = function (scene, camera) {
      if (camera === G.ft.camera && scene === G.ft.scene) {
        for (const f of rcbs) { try { f(camera, scene, orig, 'before'); } catch (e) { console.warn('[LAB.1]', e); } }
        const r = orig(scene, camera);
        for (const f of rcbs) { try { f(camera, scene, orig, 'after'); } catch (e) { console.warn('[LAB.1]', e); } }
        return r;
      }
      return orig(scene, camera);
    };
  }
  for (const n of names) {
    try { (await import(FEATURES[n].file)).default(ctx); log(n, 'on'); }
    catch (e) { state.features[n] = 'failed'; state.errors.push(n + ': ' + (e && e.message || e)); console.warn('[LAB.1]', n, e); }
  }
})();
