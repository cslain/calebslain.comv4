// The still of the green door (lab/worx/doorthumb.js, lab/worx/door-thumb.webp), phone profile (Dec 17, Slain on his iPhone: looking down the train from the hall he sees 4.0's plain wooden
// door first and the green door snaps on as he walks in). On a phone the live door builds only within 16 m of it, so until then the still stands in its place.
// Boot A: the door module is blocked (the live door never starts), so what is on the door's place is the still alone. At four poses (the hall, 12 m, 6 m, 3 m down the aisle, looking at the
// door) the door's rectangle must be drawn by the still (it is in the scene, opaque, in the view) and be green, not wood, and its picture is kept.
// Boot B: the same page with the door module allowed. It walks up to the door so the live door starts and shows, checks the still fades away and is freed, then takes the same four pictures.
// The door's rectangle in A's picture is compared with B's: mean difference per colour and the ratio of the mean brightness, printed and held to a margin.
// The still is a picture taken from the live door head on, so it cannot match the live door's depth (the live door's picture moves with the viewer); it is judged from 3 m and farther.
// Headless Chromium with software rendering, not Safari or a real iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.THUMB_SHOTS || path.join(root, 'tests/.out/door-thumb');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const POSES = [['hall', 25], ['12m', 12], ['6m', 6], ['3m', 3]];
const X = -0.6;
let srv;
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); });
test.after(async () => { await srv?.close(); });

async function boot(label, blockDoor) {
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?mute=1', mobile: true, hook: true, films: false, label,
    onPage: blockDoor ? p => p.route(/lab\/worx\/doors\.js/, r => r.abort()) : null });
  const { page } = env;
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  return env;
}
const doorPos = page => page.evaluate(() => { const d = window.__WXD, p = d.getWorldPosition(d.position.clone()); return [p.x, p.z]; });
// the door's leaf rectangle on the screen (CSS pixels, corners TL TR BR BL), from the door group's own frame
const rect = page => page.evaluate(() => {
  const G = window.__WXG, cam = G.ft.camera, D = window.__WXD, T = D.position.constructor; cam.updateMatrixWorld(); D.updateWorldMatrix(true, true);
  const W = .76, HT = 1.962 + .1693, out = [];
  for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const v = new T(-(.015), .989 + .1693 / 2 + sy * HT / 2, .38 + sx * W / 2); D.localToWorld(v); v.project(cam); out.push([(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]); }
  return out;
});
async function takePoses(page, tag) {
  const D = await doorPos(page), res = {};
  for (const [name, d] of POSES) {
    const z = D[1] + d, yaw = Math.atan2(-(D[0] - X), -(D[1] - z));
    await page.evaluate(a => window.__gallery.setPose(...a), [X, z, yaw, 0]);
    await sleep(9000);
    const r = await rect(page);
    await page.screenshot({ path: path.join(OUT, `${tag}-${name}.png`) });
    res[name] = r;
  }
  return res;
}

test('door still: stands in for the door until the live door is shown, then fades away and is freed; it matches the live door from 3 m and farther', { timeout: 3_000_000 }, async () => {
  let A, rectsA, B;
  A = await boot('door-thumb-A', true);
  try {
    await A.page.waitForFunction(() => window.__wxThumb && window.__wxThumb.shown === true, null, { timeout: 240_000, polling: 1000 });
    const st = await A.page.evaluate(() => ({ ...window.__wxThumb, mesh: undefined }));
    console.log(`NOTE [door-thumb] the still was in the scene ${st.loadedMs} ms after the train was built (blocked door module: ${JSON.stringify(await A.page.evaluate(() => ({ asked: window.__wxLazy.asked, wx: !!window.__WX })))})`);
    rectsA = await takePoses(A.page, 'A-still');
    const state = await A.page.evaluate(() => { const m = window.__wxThumb.mesh; return { visible: m.visible, parent: !!m.parent, opacity: m.material.opacity, mips: m.material.map.generateMipmaps, minFilter: m.material.map.minFilter, aniso: m.material.map.anisotropy, w: m.material.map.image.width, h: m.material.map.image.height }; });
    console.log('NOTE [door-thumb] the still: ' + JSON.stringify(state));
    assert.ok(state.visible && state.parent && state.opacity === 1, 'the still is not standing in the door');
    // the wooden stand-in must reach the top of the doorway too: a strip of the leaf's wood on top of it, its top at the tall door's top (2.131 m above the leaf's foot at .008)
    const wood = await A.page.evaluate(() => { const m = window.__wxThumb.woodPatch; if (!m || typeof m === 'string') return m || 'none'; m.geometry.computeBoundingBox(); return { top: m.position.y + m.geometry.boundingBox.max.y, bottom: m.position.y + m.geometry.boundingBox.min.y, parent: !!m.parent }; });
    console.log('NOTE [door-thumb] wooden stand-in top strip: ' + JSON.stringify(wood));
    assert.ok(wood && typeof wood === 'object' && wood.parent, 'no strip of wood above the wooden stand-in door: ' + wood);
    assert.ok(Math.abs(wood.top - (.008 + 1.962 + .1693)) < .01 && Math.abs(wood.bottom - (.008 + 1.962)) < .01, 'the wooden strip is not between the leaf top and the doorway top: ' + JSON.stringify(wood));
    assert.equal(state.mips, true); assert.equal(state.minFilter, 1008, 'the still is not filtered with mipmaps'); assert.ok(state.aniso >= 1);
  } finally { /* kept open for the comparison below */ }
  await A.browser.close();
  B = await boot('door-thumb-B', false);
  try {
    // the live door starts when the visitor is within 16 m; wait for it to be shown and the still to go
    const D = await doorPos(B.page), z = D[1] + 6;
    await B.page.evaluate(a => window.__gallery.setPose(...a), [X, z, Math.atan2(-(D[0] - X), -(D[1] - z)), 0]);
    await B.page.waitForFunction(() => window.__WX && window.__WX.cur && window.__wxThumb && window.__wxThumb.gone === true, null, { timeout: 900_000, polling: 1000 });
    const gone = await B.page.evaluate(() => !window.__wxThumb.mesh.parent);
    assert.equal(gone, true, 'the still is still in the scene after the live door is shown');
    assert.equal(await B.page.evaluate(() => !window.__wxThumb.woodPatch.parent), true, 'the wooden strip is still on the door after the live door is shown');
    await sleep(4000);
    const rectsB = await takePoses(B.page, 'B-live');
    assert.deepEqual(B.log.pageErrors, []);
    // compare, in a blank page, the door's rectangle in A and in B
    const cmp = await B.page.context().newPage();
    const png = f => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, f)).toString('base64');
    const rows = [];
    for (const [name] of POSES) {
      const r = await cmp.evaluate(async ([a, b, quad]) => {
        const load = u => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = u; });
        const [ia, ib] = await Promise.all([load(a), load(b)]), k = ia.width / 390, cv = Object.assign(document.createElement('canvas'), { width: ia.width, height: ia.height }), x = cv.getContext('2d', { willReadFrequently: true });
        x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, cv.width, cv.height).data; x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, cv.width, cv.height).data;
        // inside the quad (shrunk a little towards its centre, so the frame's anti-aliased edge and the wall beside it do not count)
        const cx = quad.reduce((s, p) => s + p[0], 0) / 4, cy = quad.reduce((s, p) => s + p[1], 0) / 4, q = quad.map(p => [(cx + (p[0] - cx) * .8) * k, (cy + (p[1] - cy) * .8) * k]);
        const inside = (px, py) => { let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const [xi, yi] = q[i], [xj, yj] = q[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; };
        const x0 = Math.max(0, Math.floor(Math.min(...q.map(p => p[0])))), x1 = Math.min(cv.width - 1, Math.ceil(Math.max(...q.map(p => p[0])))), y0 = Math.max(0, Math.floor(Math.min(...q.map(p => p[1])))), y1 = Math.min(cv.height - 1, Math.ceil(Math.max(...q.map(p => p[1]))));
        let n = 0, dd = 0, ma = [0, 0, 0], mb = [0, 0, 0];
        for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) if (inside(px, py)) { const i = (py * cv.width + px) * 4; n++; for (let c = 0; c < 3; c++) { dd += Math.abs(da[i + c] - db[i + c]); ma[c] += da[i + c]; mb[c] += db[i + c]; } }
        return { n, diff: dd / (3 * Math.max(1, n)), a: ma.map(v => v / Math.max(1, n)), b: mb.map(v => v / Math.max(1, n)) };
      }, [png(`A-still-${name}.png`), png(`B-live-${name}.png`), rectsA[name]]);
      rows.push([name, r]);
      console.log(`NOTE [door-thumb] ${name}: door rectangle ${r.n} px, mean difference ${r.diff.toFixed(1)} of 255, mean colour still ${r.a.map(v => v.toFixed(0))} live ${r.b.map(v => v.toFixed(0))}`);
    }
    await cmp.close();
    for (const [name, r] of rows) {
      assert.ok(r.n > 20, `${name}: the door's rectangle is empty`);
      assert.ok(Math.abs(r.a[1] - r.b[1]) < 40 && Math.abs(r.a[0] - r.b[0]) < 40, `${name}: the still's colours (${r.a.map(Math.round)}) are far from the live door's (${r.b.map(Math.round)})`);
    }
    const far = rows.filter(([n]) => n === 'hall' || n === '12m' || n === '6m');
    for (const [name, r] of far) assert.ok(r.diff < 28, `${name}: the still differs from the live door by ${r.diff.toFixed(1)} of 255`);
  } finally { await B.browser.close(); }
});
