// The phone memory ledger (docs/phone-memory-ledger.md). Not a test: a measuring run.
//   node tests/phone-ledger.mjs lab|live [out folder]
// Opens the page on the iPhone 17 Pro profile of tests/phone-memory.test.mjs (402 x 874, 3x, touch, Safari's name), headless Chromium
// with software rendering, and writes what holds graphics memory at each moment: ENTER shown, 30 s after Enter in the hall, at the
// train (the lab: at the lock door with the door module started), in the white gallery, and back in the hall. One JSON file per
// moment plus a screenshot. Each texture and picture buffer: size, format, mip levels, bytes, what it was uploaded from, where in the
// page it was made (tests/lib/ledgerhook.js) and which object in the scene wears it. Sizes are the same estimate as tests/lib/gpumem.js.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { ARGS } from './lib/page.mjs';
import { waitForMemory } from './lib/mem.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const which = process.argv[2] === 'live' ? 'live' : 'lab';
const OUT = path.resolve(process.argv[3] || path.join(root, 'tests/.out/phone-ledger', which));
fs.mkdirSync(OUT, { recursive: true });
const url = (which === 'live' ? 'index.html' : 'lab/index.html') + (process.env.LEDGER_QUERY || '');
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const log = (...a) => console.log(`[ledger ${which} ${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const T0 = Date.now();

const srv = await startServer({ root, port: +process.env.PORT || 0 });
const base = `http://127.0.0.1:${srv.port}/`;
const { chromium } = require('playwright');
await waitForMemory({ label: 'phone-ledger' });
const browser = await chromium.launch({ args: [...ARGS, '--enable-precise-memory-info'] });
const ctx = await browser.newContext({ userAgent: UA, viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await ctx.addInitScript({ path: path.join(root, 'tests/lib/gpumem.js') });
await ctx.addInitScript({ path: path.join(root, 'tests/lib/ledgerhook.js') });
// the page's own frame-rate watch only runs with focus; a software renderer would always lower the quality to Low
await ctx.addInitScript(() => { document.hasFocus = () => false; });
const page = await ctx.newPage();
page.setDefaultTimeout(300_000);
const errors = [];
page.on('pageerror', e => errors.push(String(e && e.stack || e).slice(0, 400)));
const three = path.join(root, 'node_modules/three');
await page.route(/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//, route => {
  const rel = new URL(route.request().url()).pathname.replace(/^\/npm\/three@[\d.]+\//, '');
  const f = path.join(three, rel);
  if (!f.startsWith(three) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'missing' });
  route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
});
await page.route(u => !u.href.startsWith(base) && !/cdn\.jsdelivr\.net\/npm\/three@/.test(u.href) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'), r => r.abort('blockedbyclient'));
// the page's inner names, for naming what wears each texture
await page.route(u => u.href.split('?')[0] === base + url.split('?')[0], async route => {
  const r = await route.fetch(); let body = await r.text();
  const k = 'window.__gallery={ready:!0,';
  if (body.includes(k)) body = body.replace(k, 'window.__T=c=>eval(c);' + k);
  await route.fulfill({ status: r.status(), headers: { ...r.headers(), 'content-length': String(Buffer.byteLength(body)) }, body });
});
await page.goto(base + url, { waitUntil: 'commit', timeout: 120_000 });

const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const pose = async (x, z, yaw = 0) => { await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, 0]); await frames(2); };

const moments = [];
async function snap(name) {
  await frames(6);
  const r = await page.evaluate(() => {
    const M = window.__MEM, T = window.__T, rep = M.report();
    const FMT = { 0x8058: 'RGBA8', 0x8C43: 'SRGB8_A8', 0x881A: 'RGBA16F', 0x8814: 'RGBA32F', 0x8051: 'RGB8', 0x8229: 'R8', 0x822B: 'RG8', 0x822D: 'R16F', 0x822F: 'RG16F', 0x822E: 'R32F', 0x8230: 'RG32F',
      0x81A6: 'DEPTH24', 0x8CAC: 'DEPTH32F', 0x88F0: 'DEPTH24_STENCIL8', 0x81A5: 'DEPTH16', 0x8C3A: 'R11F_G11F_B10F', 0x881B: 'RGB16F', 0x8815: 'RGB32F', 0x8CAD: 'DEPTH32F_STENCIL8', 0x1908: 'RGBA', 0x1907: 'RGB', 0x1909: 'LUMINANCE', 0x1903: 'RED', 0x8C41: 'SRGB8', 0x8C40: 'SRGB' };
    const BP = { RGBA8: 4, SRGB8_A8: 4, RGBA16F: 8, RGBA32F: 16, RGB8: 4, R8: 1, RG8: 2, R16F: 2, RG16F: 4, R32F: 4, RG32F: 8, R11F_G11F_B10F: 4, RGB16F: 8, DEPTH24: 4, DEPTH32F: 4, DEPTH24_STENCIL8: 4, DEPTH16: 2 };
    // who wears each texture: every scene the page's names reach, every material slot and uniform
    const wearer = new Map(), rtOf = new Map();
    const safe = c => { try { return T(c); } catch (e) { return undefined; } };
    const renderers = [safe('Rn'), ...(window.__WX && window.__WX.renderer ? [window.__WX.renderer] : [])].filter(x => x && x.properties);
    const glOf = t => { for (const R of renderers) { try { const p = R.properties.get(t); if (p && p.__webglTexture) return p.__webglTexture; } catch (e) { } } return null; };
    const note = (t, s) => { if (!t || !t.isTexture) return; const g = glOf(t); if (!g) return; const a = wearer.get(g) || []; if (a.length < 3 && !a.includes(s)) a.push(s); a.n = (a.n || 0) + 1; wearer.set(g, a); };
    const scenes = [['green', safe('Ft.scene')], ['white', safe('sn')], ['door', window.__WX && (window.__WX.scene || window.__WX.inner)], ['doorInner', window.__WX && window.__WX.innerScene]].filter(s => s[1] && s[1].traverse);
    for (const [sname, sc] of scenes) sc.traverse(o => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      let wp = ''; try { const e = o.matrixWorld.elements; wp = ` @${e[12].toFixed(1)},${e[13].toFixed(1)},${e[14].toFixed(1)}`; } catch (e) { }
      for (const m of mats) {
        const id = `${sname}: ${o.name || o.type}/${m.name || m.type}`;
        for (const k in m) { const v = m[k]; if (v && v.isTexture) note(v, `${id}.${k}${wp}`); }
        if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) note(v, `${id}.u:${k}${wp}`); }
      }
      if (o.isLight && o.shadow && o.shadow.map) { note(o.shadow.map.texture, `${sname}: shadow map of ${o.name || o.type}`); if (o.shadow.map.depthTexture) note(o.shadow.map.depthTexture, `${sname}: shadow depth of ${o.name || o.type}`); }
      if (o.isScene) { if (o.background && o.background.isTexture) note(o.background, `${sname}: scene background`); if (o.environment) note(o.environment, `${sname}: scene environment`); }
    });
    const tex = [];
    for (const [g, r] of M.tex) {
      const b = Object.values(r.levels).reduce((a, x) => a + x, 0);
      const keys = Object.keys(r.levels);
      let label = r.label || '';
      const bm = /blob:\S+/.exec(label); if (bm && M.blobs.get(bm[0])) label = label.replace(bm[0], M.blobs.get(bm[0]).src);
      tex.push({ kind: 'texture', w: r.w, h: r.h, fmt: FMT[r.f] || (r.f || 0).toString(16), b, mips: b > r.w * r.h * (BP[FMT[r.f]] || 4) * (keys.filter(k => k.endsWith(':0')).length === 6 ? 6 : 1) * 1.05, cube: keys.filter(k => k.endsWith(':0')).length === 6,
        label, tag: r.tag, site: window.__SITE.get(g) || '', wear: wearer.get(g) || null, wearN: (wearer.get(g) || {}).n || 0 });
    }
    const rbs = []; for (const [g, r] of M.rb) rbs.push({ kind: 'renderbuffer', b: r.b, label: r.label, tag: r.tag, site: window.__SITE.get(g) || '' });
    const c = document.querySelector('canvas');
    const R = safe('Rn');
    return { rep: { totalB: rep.totalB, texB: rep.texB, rbB: rep.rbB, bufB: rep.bufB, canB: rep.canB, fbB: rep.fbB, vidB: rep.vidB, blobB: rep.blobB, nBlobs: rep.nBlobs, nTex: rep.nTex, nRb: rep.nRb, nBuf: rep.nBuf, lost: rep.lost, groups: rep.groups.filter(g => g.kind !== 'texture' && g.kind !== 'renderbuffer') },
      tex, rbs, videos: rep.videos,
      canvases: [...document.querySelectorAll('canvas')].map(c => ({ w: c.width, h: c.height, css: c.clientWidth + 'x' + c.clientHeight, gl: !!c.__gl, id: c.id })),
      dpr: window.devicePixelRatio, pr: R && R.getPixelRatio ? R.getPixelRatio() : null, quality: safe('Rc[vs].name'), where: window.__gallery.where ? window.__gallery.where() : null,
      heap: performance.memory ? { used: performance.memory.usedJSHeapSize, total: performance.memory.totalJSHeapSize } : null,
      info: R ? { geometries: R.info.memory.geometries, textures: R.info.memory.textures, programs: R.info.programs ? R.info.programs.length : null } : null,
      diet: window.__dietState ? window.__dietState() : null, line: window.__LEDGER_LINE || null, door: { wx: !!window.__WX, warm: window.__wxWarmMs != null, lazy: window.__wxLazy || null }, t: performance.now() };
  });
  r.name = name; r.errors = errors.slice();
  const slug = String(moments.length + 1) + '-' + name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  fs.writeFileSync(path.join(OUT, slug + '.json'), JSON.stringify(r));
  await page.screenshot({ path: path.join(OUT, slug + '.png') }).catch(() => {});
  moments.push(r);
  const mb = b => (b / 1048576).toFixed(0);
  log(`${name}: total ${mb(r.rep.totalB)} MB (textures ${mb(r.rep.texB)}, picture buffers ${mb(r.rep.rbB)}, geometry ${mb(r.rep.bufB)}, canvas ${mb(r.rep.fbB)}, 2D canvases ${mb(r.rep.canB)}, films ${mb(r.rep.vidB)}), ${r.videos.length} video elements, ${r.videos.filter(v => !v.paused && v.src).length} playing, quality ${r.quality}, heap ${r.heap ? mb(r.heap.used) : '?'} MB, lost ${r.rep.lost}` + (r.line ? `, heaviest moment so far ${mb(r.line.peakB)} MB at ${(r.line.peakAt / 1000).toFixed(0)} s (${r.line.peakStep})` : ''));
}

try {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true && !document.getElementById('enter').disabled, null, { timeout: 1_500_000, polling: 1000 });
  // with the phone diet on, wait for it to take hold (60 frames after loading: a second on a phone, far longer in this slow browser)
  await page.waitForFunction(() => { const s = window.__dietState && window.__dietState(); return !s || !s.cuts.far || (s.on && s.sweeps >= 1); }, null, { timeout: 600_000, polling: 1000 }).catch(() => {});
  await page.waitForTimeout(8000);
  await snap('ENTER shown');
  if (process.env.LEDGER_UNTIL === 'enter') throw new Error('LEDGER_UNTIL=enter: stopping after the first moment');
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await page.waitForTimeout(30_000);
  // the lab starts the lock door 4 s after Enter on a phone: on a phone it is built by now, this slow browser needs minutes
  if (which === 'lab') await page.waitForFunction(() => !window.__wxLazy || !window.__wxLazy.asked || (!!window.__WX && !!window.__WX.cur && window.__wxWarmMs != null), null, { timeout: 900_000, polling: 1000 }).catch(() => {});
  await page.waitForTimeout(3000);
  await snap('hall 30 s after Enter');
  // the phone diet lets a door nobody walked to go 45 s after it is shown
  if (which === 'lab' && await page.evaluate(() => !!(window.__dietDoor && window.__dietDoor() && window.__WX))) {
    await page.waitForFunction(() => window.__wxLazy.released === true, null, { timeout: 600_000, polling: 1000 }).catch(() => {});
    await page.waitForTimeout(5000);
    await snap('hall after a minute');
  }
  for (let z = 9; z >= -14; z -= 1) await pose(0, z, 0);
  if (which === 'lab') {
    await page.waitForFunction(() => !!window.__WXD && !!window.__WX && window.__wxWarmMs != null, null, { timeout: 600_000, polling: 1000 }).catch(e => log('the door module did not start: ' + e.message.slice(0, 100)));
    const D = await page.evaluate(() => { const d = window.__WXD; if (!d) return null; const p = d.getWorldPosition(d.position.clone()); return [p.x, p.z]; });
    log('lock door at', JSON.stringify(D));
    if (D) { const h = await page.evaluate(() => window.__gallery.where());
      for (let i = 1; i <= 16; i++) { const f = i / 16 * 0.92, x = h.x + (D[0] - h.x) * f, z = h.z + (D[1] - h.z) * f; await pose(x, z, Math.atan2(-(D[0] - x), -(D[1] - z))); } }
    await page.waitForFunction(() => !!window.__WX && !!window.__WX.cur && !window.__wxLazy.rebuilding, null, { timeout: 900_000, polling: 1000 }).catch(() => {});   // a door let go is built again on the way
  } else { for (let z = -15; z >= -18; z -= 1) await pose(0, z, 0); await pose(0.6, -18.5, -Math.PI / 2); }
  await page.waitForTimeout(10_000);
  await snap('at the train');
  for (let z = -15; z >= -30.4; z -= 1.5) { await pose(0, z); await page.waitForTimeout(150); }
  await pose(0, -31.2); await page.waitForTimeout(400);
  await pose(0, -32.4); await page.waitForTimeout(400);
  for (let z = -33; z >= -40; z -= 1.5) { await pose(0, z); await page.waitForTimeout(150); }
  await page.waitForTimeout(60_000);
  await snap('white gallery');
  for (let z = -39; z <= -32; z += 1.5) { await pose(0, z, Math.PI); await page.waitForTimeout(150); }
  await pose(0, -31.2, Math.PI); await page.waitForTimeout(400);
  for (let z = -30; z <= 9; z += 1.5) { await pose(0, z, Math.PI); await page.waitForTimeout(150); }
  await pose(-1.6, 10.3, -0.16);
  await page.waitForTimeout(30_000);
  // the lab's phone diet lets the white gallery and the lock door go a moment after the hall is reached: the picture is of the settled state
  await page.waitForFunction(() => { const s = window.__dietState && window.__dietState(); return (!s || !s.cuts.far || s.on) && !(window.__wxLazy && window.__wxLazy.rebuilding); }, null, { timeout: 600_000, polling: 1000 }).catch(() => {});
  await page.waitForTimeout(5000);
  await snap('back in the hall');
} catch (e) { log('stopped: ' + String(e && e.stack || e).slice(0, 600)); }
finally {
  fs.writeFileSync(path.join(OUT, 'errors.json'), JSON.stringify(errors, null, 1));
  await browser.close(); await srv.close();
  log('done', errors.length ? `page errors: ${errors.length}` : '');
}
