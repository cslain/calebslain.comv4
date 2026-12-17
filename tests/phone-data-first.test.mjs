// Phone loading, fix 1 (docs/phone-load.md, Dec 17): the lab asks for the gallery data in its first script and holds every film until the data is in,
// so a phone on a slow line gets to ENTER sooner. Phone profile (iPhone 13 shape, touch), headless Chromium with software drawing, a local server that
// gzips text like GitHub Pages, and for the first page an emulated 1.5 Mbit/s line with 150 ms delay (Chrome's Network.emulateNetworkConditions, as
// tools/phone-load-measure.mjs does). No page.route here on purpose: Playwright's routes turn the cache off and can hide requests from the emulation.
//   1. 1.5 Mbit/s: the data is asked for at once, no film request starts before the data response has ended, the data is in within DATA_LIMIT_S
//      (the old page took 101 s, the first experiment 37 s), ENTER appears, Enter works, then every hall and white gallery film is asked for and
//      arrives, hall films are played (play() called), no page errors.
//   2. The first data request is answered 503 (a socket cut was tried first: Chrome silently asks again, so the page never saw it): the loader's
//      retry still gets the data, ENTER appears, films start only after the successful data response ends, no page errors. The page marks its early
//      request as handled so a hard network failure of it cannot trip the page's unhandledrejection stop; that path is not forced here.
//   3. ?films=0: no film is requested, ENTER appears, no page errors.
// Run: NODE_PATH=<folder holding playwright> node --test tests/phone-data-first.test.mjs   (needs node_modules/three, r170, like the other browser tests)
// Not Safari, not a phone, not the real host: a local server and an emulated line.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ARGS } from './lib/page.mjs';
import { waitForMemory } from './lib/mem.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_LIMIT_S = +process.env.DATA_LIMIT_S || 60;       // data in, seconds from navigation, at 1.5 Mbit/s
const ENTER_WAIT = 1_500_000, FILM_WAIT = 900_000;
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.txt': 'text/plain' };
const GZ = new Set(['.html', '.js', '.mjs', '.json', '.css', '.svg', '.txt']);
const isFilm = u => /\.mp4(\?|$)/.test(u);
const isData = u => /data\/gallery2\.json/.test(u);

// A small server: gzip on text, ranges for films, three.js under /__three/ (the page's CDN address is rewritten), and a hook to cut the first data request.
function serve({ cutFirstData = false }) {
  const gz = new Map(); const seen = { data: 0 };
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://x'); let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      if (isData(rel)) { seen.data++; if (cutFirstData && seen.data === 1) { res.writeHead(503).end('try again'); return; } }
      const file = rel.startsWith('/__three/') ? path.join(root, 'node_modules/three', rel.slice(9)) : path.join(root, path.normalize(rel));
      let st; try { st = fs.statSync(file); } catch { res.writeHead(404).end('not found'); return; }
      if (!st.isFile()) { res.writeHead(404).end(); return; }
      const ext = path.extname(file).toLowerCase();
      const h = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };
      if (GZ.has(ext) && /gzip/.test(req.headers['accept-encoding'] || '') && !req.headers.range) {
        let b = gz.get(file);
        if (!b) { let t = fs.readFileSync(file); if (ext === '.html') t = Buffer.from(t.toString('utf8').split(CDN).join('/__three/')); b = zlib.gzipSync(t, { level: 6 }); gz.set(file, b); }
        res.writeHead(200, { ...h, 'Content-Encoding': 'gzip', 'Content-Length': b.length, Vary: 'Accept-Encoding' }); res.end(b); return;
      }
      const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
      if (range && st.size) {
        const start = range[1] === '' ? Math.max(0, st.size - +range[2]) : +range[1];
        const end = range[1] === '' || range[2] === '' ? st.size - 1 : Math.min(+range[2], st.size - 1);
        if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end(); return; }
        res.writeHead(206, { ...h, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
        fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res); return;
      }
      res.writeHead(200, { ...h, 'Content-Length': st.size }); fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch (e) { res.writeHead(500).end(String(e)); }
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ port: server.address().port, seen, close: () => { server.closeAllConnections?.(); return new Promise(x => server.close(x)); } })));
}

// One phone page: records every request with Chrome's own clock (seconds from the first request), page errors, and calls to play() on a video.
async function runPage({ query = '', mbit = 0, cutFirstData = false, label }) {
  await waitForMemory({ label });
  const { chromium, devices } = require('playwright');
  const srv = await serve({ cutFirstData });
  const browser = await chromium.launch({ args: [...ARGS, '--ignore-certificate-errors'] });
  try {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => {
      Element.prototype.requestPointerLock = () => Promise.reject(new Error('refused'));
      const played = window.__played = new Set(), p = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { if (this instanceof HTMLVideoElement) played.add(this.currentSrc || this.src || '?'); return p.apply(this, arguments); };
    });
    const page = await ctx.newPage(); page.setDefaultTimeout(180000);
    const errors = []; page.on('pageerror', e => errors.push(String(e && e.stack || e).slice(0, 400)));
    const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
    if (mbit) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: mbit * 1e6 / 8, uploadThroughput: mbit * 1e6 / 8 });
    const R = new Map(); let t0 = null; const base = `http://127.0.0.1:${srv.port}/`;
    cdp.on('Network.requestWillBeSent', e => { if (/^(data|blob):/.test(e.request.url)) return; if (t0 == null) t0 = e.timestamp; R.set(e.requestId, { url: e.request.url.replace(base, ''), start: e.timestamp - t0, status: null, end: null, failed: null }); });
    cdp.on('Network.responseReceived', e => { const r = R.get(e.requestId); if (r) r.status = e.response.status; });
    cdp.on('Network.loadingFinished', e => { const r = R.get(e.requestId); if (r) r.end = e.timestamp - t0; });
    cdp.on('Network.loadingFailed', e => { const r = R.get(e.requestId); if (r) { r.failed = e.errorText; r.end = e.timestamp - t0; } });
    await page.goto(base + 'lab/index.html' + query, { waitUntil: 'commit', timeout: 120000 });
    await page.waitForFunction(() => { const b = document.getElementById('enter'); return !!(b && !b.disabled && window.__gallery && window.__gallery.ready); }, null, { timeout: ENTER_WAIT, polling: 1000 });
    const all = () => [...R.values()];
    return { page, cdp, R, all, errors, srv, close: async () => { await browser.close(); await srv.close(); } };
  } catch (e) { await browser.close(); await srv.close(); throw e; }
}
const filmReqs = h => h.all().filter(r => isFilm(r.url));
const okData = h => h.all().filter(r => isData(r.url) && r.status === 200 && r.end != null && !r.failed);
async function enterAndWait(h, wantFilms) {
  await h.page.tap('#enter');
  await h.page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 180000 });
  const deadline = Date.now() + FILM_WAIT;
  while (Date.now() < deadline) {
    const f = filmReqs(h).filter(r => r.status === 200 && r.end != null && !r.failed);
    if (f.length >= wantFilms) break;
    await new Promise(r => setTimeout(r, 2000));
  }
}

test('phone-data-first: 1.5 Mbit/s, the data is asked for first and arrives before any film is asked for; films still all play after Enter', { timeout: 3_600_000 }, async () => {
  const h = await runPage({ mbit: 1.5, label: 'phone-data-first 1.5' });
  try {
    const d = okData(h); assert.equal(d.length >= 1, true, 'the data answered');
    const data = d[0], films = filmReqs(h);
    console.log(`data asked ${data.start.toFixed(1)} s, in ${data.end.toFixed(1)} s; film requests so far ${films.length}, first at ${films.length ? Math.min(...films.map(f => f.start)).toFixed(1) : '-'} s`);
    assert.ok(data.start < 5, `the data is asked for in the first seconds, was ${data.start.toFixed(1)} s`);
    assert.ok(data.end < DATA_LIMIT_S, `the data is in within ${DATA_LIMIT_S} s at 1.5 Mbit/s, was ${data.end.toFixed(1)} s (the old page: 101 s)`);
    const before = films.filter(f => f.start < data.end);
    assert.deepEqual(before.map(f => f.url), [], 'no film request starts before the data response ends');
    await enterAndWait(h, 31);
    const f = filmReqs(h), ok = f.filter(r => r.status === 200 && r.end != null && !r.failed);
    const hall = new Set(ok.filter(r => !/media\/adv\//.test(r.url)).map(r => r.url.replace(/\?.*/, ''))), white = new Set(ok.filter(r => /media\/adv\//.test(r.url)).map(r => r.url.replace(/\?.*/, '')));
    console.log(`films arrived: ${hall.size} hall (non-adv), ${white.size} white gallery (media/adv)`);
    assert.ok(white.size >= 18, `all 18 white gallery films arrive, got ${white.size}`);
    assert.ok(hall.size >= 13, `all 13 hall films arrive, got ${hall.size}`);
    assert.equal(f.filter(r => r.start < data.end).length, 0, 'still no film asked for before the data ended');
    const played = await h.page.evaluate(() => [...window.__played]);
    console.log(`play() called on ${played.length} videos`);
    assert.ok(played.length >= 1, 'hall films are played after the data is in');
    assert.deepEqual(h.errors, [], 'no page errors');
  } finally { await h.close(); }
});

test('phone-data-first: the first data request fails (503): the loader retries, ENTER appears, films start after the data that did arrive, no page errors', { timeout: 3_600_000 }, async () => {
  const h = await runPage({ cutFirstData: true, label: 'phone-data-first retry' });
  try {
    const all = h.all().filter(r => isData(r.url));
    console.log('data requests: ' + all.map(r => `${r.status ?? 'none'}${r.failed ? ' failed' : ''}@${r.start.toFixed(1)}`).join(', '));
    assert.ok(all.length >= 2, `the data was asked for again after the cut, requests: ${all.length}`);
    assert.ok(all[0].failed || all[0].status !== 200, 'the first request failed (the test answered 503)');
    const good = okData(h); assert.ok(good.length >= 1, 'a later data request succeeded');
    await enterAndWait(h, 31);
    const films = filmReqs(h);
    console.log(`film requests: ${films.length}`);
    assert.ok(films.length >= 31, `films still start (hall and white gallery), got ${films.length}`);
    assert.equal(films.filter(r => r.start < good[0].end).length, 0, 'no film asked for before the data response that worked ended');
    assert.deepEqual(h.errors, [], 'no page errors (an early failed request must not stop the load)');
  } finally { await h.close(); }
});

test('phone-data-first: ?films=0 still loads with no film request and no page errors', { timeout: 3_600_000 }, async () => {
  const h = await runPage({ query: '?films=0', label: 'phone-data-first films0' });
  try {
    await h.page.waitForTimeout(5000);
    assert.equal(filmReqs(h).filter(r => r.status === 200).length, 0, 'no film is loaded');
    assert.ok(okData(h).length >= 1, 'the data answered');
    assert.deepEqual(h.errors, [], 'no page errors');
  } finally { await h.close(); }
});
