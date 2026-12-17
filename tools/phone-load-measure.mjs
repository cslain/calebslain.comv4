// Records every request the lab page makes on the phone profile (iPhone 13 shape, touch), from navigation to ENTER, then Enter + 30 s,
// then a walk to the train and the white gallery, optionally on an emulated slow line. Read-only: it serves the repo from a local
// server (gzip on text files, as GitHub Pages does) and writes one JSON file. Nothing in the repo is changed.
//
//   node tools/phone-load-measure.mjs --out=/tmp/run.json [--mbit=1.5] [--rtt=150] [--page=lab/index.html] [--desktop] [--no-walk]
//
// Needs `playwright` (NODE_PATH or local) and three.js r170 (THREE_DIR=<folder holding node_modules/three>, default ./node_modules/three).
// The lab asks the jsdelivr CDN for three.js; this tool serves that file from the local server instead (gzip, as the CDN does) so it
// goes through the same emulated line and is counted. Headless Chromium with software drawing: frame times mean nothing here, only
// what is asked for, when, and how many bytes.
import { createRequire } from 'node:module';
import http from 'node:http';
import http2 from 'node:http2';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const arg0 = k => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const root = arg0('root') ? path.resolve(arg0('root')) : path.resolve(here, '..');   // --root=<folder> serves another copy of the site (a scratch checkout)
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = k => process.argv.includes(`--${k}`);
const OUT = arg('out', null), MBIT = +arg('mbit', 0), RTT = +arg('rtt', 150), PAGE = arg('page', 'lab/index.html');
const DESKTOP = flag('desktop'), WALK = !flag('no-walk'), PORT = +arg('port', 0), MAXWAIT = +arg('maxwait', 3000) * 1000;
const PATCH = arg('patch', '');   // 'A' tries the first fix in a scratch copy served from memory: data asked for at once, every film waits for it (the repo file is not touched)
const THREE_DIR = arg('three', process.env.THREE_DIR || path.join(root, 'node_modules/three'));
if (!OUT) { console.error('--out=<file.json> is required'); process.exit(2); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain', '.xml': 'application/xml' };
const GZ = new Set(['.html', '.js', '.mjs', '.json', '.css', '.svg', '.txt', '.xml']);   // what GitHub Pages compresses (text types)
const gzCache = new Map();
const mapPath = rel => {
  if (rel.startsWith('/__three/')) return path.join(THREE_DIR, rel.slice('/__three/'.length));
  return path.join(root, path.normalize(rel));
};
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
const htmlCache = new Map();
// Experimental page changes, applied to the served copy only. Each string must occur exactly once.
const PATCHES = {
  A: [
    ['window.__cfetch=function(p,o){var u=__cdn(p);', 'window.__filmGate=new Promise(function(r){window.__filmGateOpen=r;setTimeout(r,90000)});window.__dataP=fetch("data/gallery2.json");window.__cfetch=function(p,o){var u=__cdn(p);'],
    ['function yS(i){return yd.has(i)||yd.set(i,__cfetch(i).then(e=>{if(!e.ok)', 'function yS(i){return yd.has(i)||yd.set(i,window.__filmGate.then(()=>__cfetch(i)).then(e=>{if(!e.ok)'],
    ['e=await(rt?fetch("data/gallery2.json",{cache:"reload"}):__cfetch("data/gallery2.json"));', 'e=await(rt?fetch("data/gallery2.json",{cache:"reload"}):(window.__dataP?(x=>(window.__dataP=null,x))(window.__dataP):__cfetch("data/gallery2.json")));'],
    ['window.__PAINT=await KM();', 'window.__PAINT=await KM();window.__filmGateOpen();'],
  ],
  atlasLate: [
    ['__SW.worx||((new Image).src="lab/worx/glyphs/atlas.webp")', '0'],
  ],
};
function applyPatches(t) {
  for (const name of PATCH.split(',').filter(Boolean)) {
    const list = PATCHES[name]; if (!list) throw new Error('unknown patch ' + name);
    for (const [a, b] of list) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(`patch ${name}: "${a.slice(0, 50)}" found ${n} times`); t = t.replace(a, () => b); }
  }
  return t;
}

const handler = (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'); let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = mapPath(rel);
    let st; try { st = fs.statSync(file); } catch { res.writeHead(404).end('not found'); return; }
    if (!st.isFile()) { res.writeHead(404).end(); return; }
    const ext = path.extname(file).toLowerCase();
    if (ext === '.html' && !gzCache.has(file)) { const t = fs.readFileSync(file, 'utf8'); if (t.includes(CDN)) { gzCache.set(file, zlib.gzipSync(Buffer.from(applyPatches(t.split(CDN).join('/__three/'))), { level: 6 })); } }
    const h = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'max-age=600', 'Access-Control-Allow-Origin': '*' };
    if (GZ.has(ext) && /gzip/.test(req.headers['accept-encoding'] || '') && !req.headers.range) {
      let b = gzCache.get(file); if (!b) { b = zlib.gzipSync(fs.readFileSync(file), { level: 6 }); gzCache.set(file, b); }
      res.writeHead(200, { ...h, 'Content-Encoding': 'gzip', 'Content-Length': b.length, Vary: 'Accept-Encoding' }); res.end(b); return;
    }
    const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
    if (range && st.size) {
      let start = range[1] === '' ? Math.max(0, st.size - +range[2]) : +range[1];
      let end = range[1] === '' || range[2] === '' ? st.size - 1 : Math.min(+range[2], st.size - 1);
      if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end(); return; }
      res.writeHead(206, { ...h, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res); return;
    }
    res.writeHead(200, { ...h, 'Content-Length': st.size }); fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (e) { res.writeHead(500).end(String(e)); }
};
// HTTP/2 over TLS like GitHub Pages (many requests share one connection, none queue behind the six-connection limit). --http1 for the old way.
// Needs a self-signed certificate: CERT_DIR=<folder with key.pem and cert.pem> (openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1).
const H2 = !flag('http1');
const server = H2 ? http2.createSecureServer({ key: fs.readFileSync(path.join(process.env.CERT_DIR || '.', 'key.pem')), cert: fs.readFileSync(path.join(process.env.CERT_DIR || '.', 'cert.pem')), allowHTTP1: true }, handler) : http.createServer(handler);
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const BASE = `${H2 ? 'https' : 'http'}://127.0.0.1:${server.address().port}/`;

const { chromium, devices } = require('playwright');
const ARGS = ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
  '--autoplay-policy=no-user-gesture-required', '--in-process-gpu', '--ignore-certificate-errors'];
const browser = await chromium.launch({ args: ARGS });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, ...(DESKTOP ? { viewport: { width: 960, height: 540 } } : { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }) });
await ctx.addInitScript(() => {
  Element.prototype.requestPointerLock = () => Promise.reject(new Error('refused'));
  const M = window.__marks = {}; const mark = (k, v) => { if (!(k in M)) M[k] = v === undefined ? Date.now() : v; };
  window.__mark = mark;
  // gallery data parsed: the page assigns window.__PAINT once the data file has been read and decoded
  let pv; Object.defineProperty(window, '__PAINT', { configurable: true, get() { return pv; }, set(v) { pv = v; mark('paintData'); } });
  // ENTER enabled
  const chk = () => { const b = document.getElementById('enter'); if (b && !b.disabled) { mark('enterReady'); return true; } return false; };
  const mo = new MutationObserver(() => { if (chk()) mo.disconnect(); });
  const arm = () => { if (!document.documentElement) return setTimeout(arm, 5); mo.observe(document.documentElement, { subtree: true, attributes: true, childList: true, attributeFilter: ['disabled', 'class'] }); };
  arm();
  // each film element: time of its first picture (loadeddata)
  const V = window.__films = {};
  const oc = document.createElement;
  document.createElement = function (t) { const e = oc.apply(this, arguments); if (String(t).toLowerCase() === 'video') {
    e.addEventListener('loadeddata', () => { const s = (e.currentSrc || e.src || '').replace(/^.*\/(media\/[^?]*)$/, '$1'); if (!(s in V)) V[s] = Date.now(); }, true); } return e; };
});
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
if (MBIT > 0) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RTT, downloadThroughput: MBIT * 1e6 / 8, uploadThroughput: MBIT * 1e6 / 8 });

// three.js: the server rewrites the CDN address in the page to its own /__three/ path, so the file crosses the same emulated line
// No page.route here on purpose: Playwright turns the browser's cache off when a route exists, and repeat requests would be counted twice.
// Off-site hosts (fonts, vimeo) are not reachable from the test machine; they fail and are listed with 0 bytes.

const R = new Map(); let wall0 = null;   // requestId -> record; times are seconds since navigation start (wall clock)
const rec = id => R.get(id);
cdp.on('Network.requestWillBeSent', e => {
  if (e.request.url.startsWith('data:') || e.request.url.startsWith('blob:')) return;
  if (wall0 == null) wall0 = e.wallTime - 0;   // first request is the page itself
  const base = wall0, mono0 = e.timestamp - (e.wallTime - base);
  const r = { url: e.request.url.replace(BASE, '').replace(/^__three\//, 'three:'), type: e.type, prio: e.request.initialPriority, initiator: e.initiator.type, from: (e.initiator.url || '').replace(BASE, '').slice(0, 60),
    start: e.wallTime - base, range: e.request.headers.Range || e.request.headers.range || null, wall: e.wallTime, mono: e.timestamp, redirect: !!e.redirectResponse };
  if (e.redirectResponse) { const prev = rec(e.requestId); if (prev) prev.end = e.wallTime - base; }
  R.set(e.requestId, r);
});
cdp.on('Network.responseReceived', e => { const r = rec(e.requestId); if (r) { r.status = e.response.status; r.mime = e.response.mimeType; r.enc = e.response.headers['content-encoding'] || e.response.headers['Content-Encoding'] || ''; r.firstByte = e.response.timing ? r.start + (e.response.timing.receiveHeadersEnd) / 1000 : null; r.cache = !!e.response.fromDiskCache; r.len = +(e.response.headers['content-length'] || e.response.headers['Content-Length'] || 0); } });
cdp.on('Network.dataReceived', e => { const r = rec(e.requestId); if (r) { r.dataRaw = (r.dataRaw || 0) + e.dataLength; r.lastData = e.timestamp; } });
cdp.on('Network.loadingFinished', e => { const r = rec(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.end = r.start + (e.timestamp - r.mono); } });
cdp.on('Network.loadingFailed', e => { const r = rec(e.requestId); if (r) { r.failed = e.errorText; r.end = r.start + (e.timestamp - r.mono); } });

const marks = {}; const T0 = Date.now(); let navWall = null;
const phase = name => { marks[name] = Date.now(); console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${name}`); };
const snapshotBytes = () => { let n = 0; for (const r of R.values()) n += r.bytes || r.dataRaw || 0; return n; };
phase('navigate');
const navStart = Date.now();
await page.goto(BASE + PAGE, { waitUntil: 'commit', timeout: 120000 });
const tick = setInterval(() => console.log(`  ... ${((Date.now() - T0) / 1000).toFixed(0)}s, ${(snapshotBytes() / 1e6).toFixed(1)} MB, ${R.size} requests`), 30000);
let enterWall = null;
const gone = async () => page.evaluate(() => window.__marks && window.__marks.enterReady || null).catch(() => null);
const deadline = Date.now() + MAXWAIT;
while (Date.now() < deadline) {
  enterWall = await gone();
  const ready = await page.evaluate(() => !!(window.__gallery && window.__gallery.ready)).catch(() => false);
  if (enterWall && ready) break;
  await new Promise(r => setTimeout(r, 1000));
}
if (!enterWall) { console.log('ENTER never appeared within the wait'); }
phase('enterReady');
const pageMarks = async () => page.evaluate(() => ({ marks: window.__marks, films: window.__films })).catch(() => ({ marks: {}, films: {} }));
const result = { page: PAGE, profile: DESKTOP ? 'desktop' : 'phone', mbit: MBIT, rtt: MBIT ? RTT : 0, base: BASE, gitHead: process.env.GIT_HEAD || '', phases: [] };
const mk = async (name, extra) => { result.phases.push({ name, t: (Date.now() - navStart) / 1000, bytes: snapshotBytes(), requests: R.size, ...(extra || {}) }); };
await mk('enterReady');
// let the line go quiet a little before Enter so the phases split cleanly
if (WALK && enterWall) {
  await page.waitForTimeout(3000);
  await mk('before-enter');
  if (DESKTOP) await page.click('#enter'); else await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 180000 }).catch(() => {});
  await mk('entered');
  await page.waitForTimeout(30000); await mk('enter+30s');
  const pose = async (name, x, z, yaw, secs) => { await page.evaluate(([x, z, yaw]) => window.__gallery.setPose(x, z, yaw, 0), [x, z, yaw]).catch(e => console.log('setPose', e.message.slice(0, 80))); await page.waitForTimeout(secs * 1000); await mk(name); };
  await pose('walk-train(0,-20)+20s', 0, -20, Math.PI, 20);
  await pose('walk-trainfar(0,-29)+15s', 0, -29, Math.PI, 15);
  await pose('walk-white(0,-50)+20s', 0, -50, Math.PI, 20);
  // let the line go quiet: stop when nothing new has arrived for 20 s (or after 5 minutes)
  let last = snapshotBytes(), still = 0;
  for (let i = 0; i < 60 && still < 4; i++) { await page.waitForTimeout(5000); const b = snapshotBytes(); still = b === last ? still + 1 : 0; last = b; }
  await mk('settled');
}
clearInterval(tick);
const pm = await pageMarks();
result.navWall = wall0;
result.pageMarks = Object.fromEntries(Object.entries(pm.marks || {}).map(([k, v]) => [k, +((v - wall0 * 1000) / 1000).toFixed(2)]));
result.filmPictureTimes = Object.values(pm.films || {}).map(v => +((v - wall0 * 1000) / 1000).toFixed(2)).sort((a, b) => a - b);   // loadeddata of each film element, in order
result.requests = [...R.values()].map(r => ({ url: r.url, type: r.type, status: r.status, enc: r.enc, bytes: r.bytes ?? r.dataRaw ?? 0, start: +r.start.toFixed(2), end: r.end != null ? +r.end.toFixed(2) : null,
  firstByte: r.firstByte != null ? +r.firstByte.toFixed(2) : null, prio: r.prio, initiator: r.initiator, from: r.from, range: r.range, failed: r.failed, cache: r.cache }));
fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
console.log(`wrote ${OUT}: ${result.requests.length} requests, ${(snapshotBytes() / 1e6).toFixed(1)} MB`);
await browser.close(); server.close();
