// The phone's view outside the train (lab/index.html, __lakeLite) is one picture baked from the lab's own lake. To bake it again
// (after the lake itself changes):
//   node tools/train-outside/bake.mjs tools/train-outside/params.json /tmp/bake      (headless Chromium, about 2 minutes)
//   python3 tools/train-outside/pack.py /tmp/bake media/alpine/noise.webp /tmp/out   then copy lake-phone.webp to media/alpine/phone.webp
//                                                                                    and lake-phone-noise.webp to media/alpine/phone-noise.webp
// It opens the lab on a computer profile, waits for the lake, and runs bake-inner.js inside the lake's code: the sky and mountains
// each side by direction, and each shore as a strip one stretch of track long (one narrow drawing per column, so near and far
// land line up as they do from a moving train), without mist (the phone's shader adds it). If params.json changes, the sizes
// and slopes written in __lakeLite's shader must change with it (pack.py prints them).
// shoot.mjs takes the comparison pictures: node tools/train-outside/shoot.mjs <phone|computer> <asis|forcelake> <out dir>
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const root = process.env.ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const { startServer } = await import(root + '/tests/lib/server.mjs');
const { ARGS } = await import(root + '/tests/lib/page.mjs');
const { waitForMemory } = await import(root + '/tests/lib/mem.mjs');
const require = createRequire(root + '/tests/x.mjs');
const [pfile, outdir] = process.argv.slice(2); fs.mkdirSync(outdir, { recursive: true });
const here = path.dirname(new URL(import.meta.url).pathname);
const srv = await startServer({ root, port: 0 }); const base = `http://127.0.0.1:${srv.port}/`;
const { chromium } = require('playwright');
await waitForMemory({ label: 'bake' });
const browser = await chromium.launch({ args: ARGS });
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
await ctx.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('refused')); });
const page = await ctx.newPage(); page.setDefaultTimeout(1_800_000);
page.on('pageerror', e => console.log('PAGEERROR', String(e && e.stack || e).slice(0, 800)));
page.on('console', m => { if (!/BLOCKED_BY_CLIENT|ReadPixels/.test(m.text()) && (m.type() === 'error' || /lake|shader|WebGL/i.test(m.text()))) console.log('CONSOLE', m.type(), m.text().slice(0, 1500)); });
const three = path.join(root, 'node_modules/three');
await page.route(/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//, route => {
  const rel = new URL(route.request().url()).pathname.replace(/^\/npm\/three@[\d.]+\//, ''); const f = path.join(three, rel);
  if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'missing' });
  route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
});
await page.route(u => !u.href.startsWith(base) && !/cdn\.jsdelivr\.net\/npm\/three@/.test(u.href) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'), r => r.abort('blockedbyclient'));
await page.route(/\.mp4(\?|$)/, r => r.abort('blockedbyclient'));
await page.route(base + 'lab/index.html', async route => {
  const r = await route.fetch(); let body = await r.text();
  const rep = (a, b) => { if (!body.includes(a)) throw new Error('missing: ' + a); body = body.replace(a, b); };
  rep('window.__gallery={ready:!0,', 'window.__T=c=>eval(c);window.__gallery={ready:!0,');
  rep('__TL[10]>.5&&w.fr>200&&', '__TL[10]>.5&&w.fr>2&&');
  rep('return api;\n', 'api.__ev=c=>eval(c);return api;\n');
  await route.fulfill({ status: r.status(), headers: { ...r.headers(), 'content-length': String(Buffer.byteLength(body)) }, body });
});
const t0 = Date.now(); const el = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
await page.goto(base + 'lab/index.html', { waitUntil: 'commit', timeout: 120_000 });
await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
await page.click('#enter');
await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
await page.evaluate(() => window.__gallery.setPose(0, -20, Math.PI / 2, 0));
await page.waitForFunction(() => !!__T('__WIN.alp'), null, { timeout: 900_000, polling: 1000 }); console.log('lake loaded', el());
const code = fs.readFileSync(path.join(here, 'bake-inner.js'), 'utf8').replace('__BAKE_PARAMS__', fs.readFileSync(pfile, 'utf8'));
const res = await page.evaluate(c => __T('__WIN.alp').__ev(c), code);
console.log('baked', el(), JSON.stringify(res.info));
for (const [kind, arr] of [['sky', res.sky], ['layer', res.layers]]) arr.forEach((s, i) => {
  fs.writeFileSync(path.join(outdir, `${kind}${i}.rgba`), Buffer.from(s.data, 'base64')); delete s.data; console.log(kind, i, JSON.stringify(s)); });
fs.writeFileSync(path.join(outdir, 'meta.json'), JSON.stringify(res, null, 1));
await browser.close(); await srv.close();
