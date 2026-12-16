// node shoot.mjs <profile: phone|computer> <variant: asis|forcelake|nolake> <outdir> [extra js file to eval after ready]
// Pictures from inside the train and from the hall. forcelake: a phone profile made to run the computers' full lake (the reference). URLQ='?outside=phone' with nolake: a computer showing the phone version.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const root = process.env.ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const { startServer } = await import(root + '/tests/lib/server.mjs');
const { ARGS } = await import(root + '/tests/lib/page.mjs');
const { waitForMemory } = await import(root + '/tests/lib/mem.mjs');
const require = createRequire(root + '/tests/x.mjs');
const [profile, variant, outdir, extra] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const srv = await startServer({ root, port: 0 }); const base = `http://127.0.0.1:${srv.port}/`;
const { chromium } = require('playwright');
await waitForMemory({ label: 'shoot' });
const browser = await chromium.launch({ args: ARGS });
const ctx = await browser.newContext(profile === 'phone'
  ? { userAgent: UA, viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
  : { viewport: { width: 1280, height: 720 } });
if (profile !== 'phone') await ctx.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('refused')); });
if (process.env.GPUMEM) await ctx.addInitScript({ path: path.join(root, 'tests/lib/gpumem.js') });
const page = await ctx.newPage(); page.setDefaultTimeout(600_000);
const reqs = [];
page.on('request', r => { const u = r.url(); if (/media\/alpine\//.test(u)) reqs.push(u.replace(base, '')); });
page.on('pageerror', e => console.log('PAGEERROR', String(e && e.stack || e).slice(0, 500)));
page.on('console', m => { if (/BLOCKED_BY_CLIENT|ReadPixels/.test(m.text())) return; if (m.type() === 'error' || /lake|shader|WebGL/i.test(m.text())) console.log('CONSOLE', m.type(), m.text().slice(0, 600)); });
const three = path.join(root, 'node_modules/three');
await page.route(/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//, route => {
  const rel = new URL(route.request().url()).pathname.replace(/^\/npm\/three@[\d.]+\//, ''); const f = path.join(three, rel);
  if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'missing' });
  route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
});
await page.route(u => !u.href.startsWith(base) && !/cdn\.jsdelivr\.net\/npm\/three@/.test(u.href) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'), r => r.abort('blockedbyclient'));
await page.route(/\.mp4(\?|$)/, r => r.abort('blockedbyclient'));
await page.route(u => u.href.startsWith(base + 'lab/index.html'), async route => {
  const r = await route.fetch(); let body = await r.text();
  const k = 'window.__gallery={ready:!0,'; if (!body.includes(k)) throw new Error('no hook point');
  body = body.replace(k, 'window.__T=c=>eval(c);' + k);
  if (process.env.PATCH) { const [a, b] = JSON.parse(process.env.PATCH); if (!body.includes(a)) throw new Error('no patch point'); body = body.split(a).join(b); }
  if (variant === 'forcelake') { const a = '__PO=()=>Ma||'; if (!body.includes(a)) throw new Error('no force point'); body = body.replace(a, '__PO=()=>!1&&Ma||'); }   // the phone profile without the baked lake, so it runs the full lake: the reference picture
  await route.fulfill({ status: r.status(), headers: { ...r.headers(), 'content-length': String(Buffer.byteLength(body)) }, body });
});
const t0 = Date.now(); const el = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
await page.goto(base + 'lab/index.html' + (process.env.URLQ || ''), { waitUntil: 'commit', timeout: 120_000 });
await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
console.log('ready', el());
if (profile === 'phone') await page.tap('#enter'); else await page.click('#enter');
await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const pose = async (x, z, yaw, pitch = 0) => { await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, pitch]); await frames(3); };
console.log('train', JSON.stringify(await page.evaluate(() => { const v = __T('Ft.train'); return { z0: v.z0, z1: v.z1, Ma: __T('Ma'), half: __T('Ps.half'), len: __T('Ps.len') }; })));
await pose(0, -20, Math.PI / 2);
const wantLake = variant === 'forcelake' || (profile !== 'phone' && variant !== 'nolake');
if (wantLake) { await page.waitForFunction(() => !!__T('__WIN.alp'), null, { timeout: 600_000, polling: 1000 }); console.log('lake loaded', el()); }
if (process.env.WAITFN) { await page.waitForFunction(process.env.WAITFN, null, { timeout: 600_000, polling: 1000 }); console.log('waitfn ok', el()); }
await frames(8);
const bay = await page.evaluate(() => { const no = __T('no'), Zn = __T('Zn'), z0 = __T('Ft.train').z0; return k => 0, [no, Zn, z0]; });
const bz = k => bay[2] - (bay[0] + (k + .5) * bay[1]); console.log('bays', JSON.stringify(bay), [0,1,2,3,4,5,6,7].map(k => bz(k).toFixed(2)).join(' '));
const H = Math.PI / 2;
const POSES = JSON.parse(process.env.POSES || 'null') || [
  ['west', 0, bz(2), H, 0], ['east', 0, bz(6), -H, 0], ['west-close', -0.85, bz(2), H, 0], ['east-close', 0.85, bz(6), -H, 0],
  ['west-down', -0.95, bz(5), H, -0.45], ['east-diag', 0.5, bz(6) + 1.2, -H + 0.7, 0], ['west-diag', -0.5, bz(2) - 1.2, H + 0.7, 0],
  ['along', 0, -14.5, 0, 0], ['hall', 0, -6, 0, 0], ['hall-near', 0.9, -11, 0.25, 0]];
for (const [name, x, z, yaw, pitch] of POSES) { await pose(x, z, yaw, pitch); await frames(6); await page.screenshot({ path: path.join(outdir, name + '.png') }); console.log('shot', name, el()); }
if (extra) { const res = await page.evaluate(fs.readFileSync(extra, 'utf8')); fs.writeFileSync(path.join(outdir, 'extra.json'), JSON.stringify(res, null, 1)); console.log('extra done', el()); }
if (process.env.GPUMEM) { const r = await page.evaluate(() => { const r = window.__MEM.report(); return { totalB: r.totalB, texB: r.texB, rbB: r.rbB, top: r.groups.slice(0, 40).map(g => [(g.b / 1048576).toFixed(1), g.n, g.label]) }; }); fs.writeFileSync(path.join(outdir, 'mem.json'), JSON.stringify(r, null, 1)); }
console.log('requests', JSON.stringify([...new Set(reqs)]));
await browser.close(); await srv.close();
