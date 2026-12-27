// Opens a page in headless Chromium (software rendering) and records what it says.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { Meter, waitForMemory } from './mem.mjs';
const require = createRequire(import.meta.url);

// Chromium flags. --in-process-gpu runs the graphics code inside the browser process, so the pictures it shares with the page
// are held once instead of showing up in two processes (measured: about 0.8 GB less on the lab). Flags tried that changed nothing:
// --disable-dev-shm-usage (the 16 GB /dev/shm is not the limit), --js-flags=--max-old-space-size (the page's script heap is not
// where the memory is). See tests/README.md, "Memory". TEST_CHROME_ARGS adds more (space separated) for trying a flag.
export const ARGS = ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required', '--in-process-gpu',
  ...(process.env.TEST_CHROME_ARGS || '').split(' ').filter(Boolean)];
export const FILM_URL = /\.mp4(\?|$)/;
// Desktop picture size. 960x540 draws a quarter fewer pixels than 1280x720; TEST_VIEWPORT=1280x720 puts it back.
export const VIEWPORT = (() => { const [w, h] = (process.env.TEST_VIEWPORT || '960x540').split('x').map(Number); return { width: w || 960, height: h || 540 }; })();

// hold: a RegExp of local requests to keep waiting until release() is called (to play a slow line).
// trackMedia: keeps every video the page calls play() on in window.__media (to count the ones playing).
// films: false answers every film request with a refusal, so no video is decoded (most checks are not about films).
export async function openPage({ root, base, url, mobile = false, out, allowHosts = [], onPage = null, hook = false, trackMedia = false, hold = null, films = true, label = '', dpr = 0, lock = process.env.TEST_POINTER_LOCK !== '0' ? true : false }) {
  const { chromium, devices } = require('playwright');
  if (/^lab1?\//.test(url) && !/[?&]minute=/.test(url)) url += (url.includes('?') ? '&' : '?') + 'minute=0';   // the plain bar: the loading minute holds for its last line and covers the card (tests/minute.test.mjs)
  if (/^lab1?\//.test(url) && !allowHosts.length && !/[?&]cdn=/.test(url)) url += (url.includes('?') ? '&' : '?') + 'cdn=0';   // the films come from this server, not from media.slainfilms.com
  await waitForMemory({ label: label || url });   // never start a browser while the machine's memory limit is nearly used up
  const browser = await chromium.launch({ args: ARGS });
  const mem = new Meter(process.pid);   // the browser's processes are children of this one
  const ctx = await browser.newContext(mobile
    ? { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, ...(dpr || process.env.TEST_MOBILE_DPR ? { deviceScaleFactor: dpr || +process.env.TEST_MOBILE_DPR } : {}) }
    : { viewport: VIEWPORT, ...(dpr || process.env.TEST_DPR ? { deviceScaleFactor: dpr || +process.env.TEST_DPR } : {}) });   // TEST_DPR=0.5: a quarter of the picture memory, for a crowded machine
  // lock: false answers requestPointerLock with a refusal, as a browser may; the page falls back to drag-to-look. Headless Chromium queues
  // mouse events faster than a software-drawn page takes them once the lock is held (+1.9 GB in 30 s measured Dec 16), see tests/README.md.
  if (!lock) await ctx.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('refused by the test harness')); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(180000); // frames are slow under software rendering
  const log = { pageErrors: [], console: [], failed: [], badStatus: [], dataStatus: null };
  page.on('pageerror', e => log.pageErrors.push(String(e && e.stack || e).slice(0, 600)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.console.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('requestfailed', r => log.failed.push(`${r.url().slice(0, 140)} ${r.failure() && r.failure().errorText}`));
  page.on('response', r => {
    const u = r.url();
    if (u.includes('data/gallery2.json') && log.dataStatus == null) log.dataStatus = r.status();
    if (u.startsWith(base) && r.status() >= 400) log.badStatus.push(`${r.status()} ${u.slice(base.length)}`);
  });
  // three.js comes from jsdelivr in the lab; the sandbox cannot reach it, so use the npm copy.
  const three = path.join(root, 'node_modules/three');
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//, route => {
    const u = new URL(route.request().url());
    const rel = u.pathname.replace(/^\/npm\/three@[\d.]+\//, '');
    const f = path.join(three, rel);
    if (!f.startsWith(three) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'missing ' + rel });
    route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
  });
  // Anything else off-site is blocked quickly so it cannot stall the page.
  // allowHosts lets one test (the Cloudflare bucket) through; every other test still blocks outside hosts.
  await page.route(u => !u.href.startsWith(base) && !allowHosts.includes(u.host) && !/cdn\.jsdelivr\.net\/npm\/three@/.test(u.href) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'),
    route => route.abort('blockedbyclient'));
  if (onPage) onPage(page);
  // hook: hand the tests the page's inner scope as window.__T(code) (one added statement next to
  // window.__gallery), for checks that need the real scene. Used by the lab's curtain test.
  if (hook) await page.route(u => u.href === base + url, async route => {
    const r = await route.fetch();
    const k = 'window.__gallery={ready:!0,';
    let body = await r.text();
    if (body.includes(k)) body = body.replace(k, 'window.__T=c=>eval(c);' + k);
    await route.fulfill({ status: r.status(), headers: { ...r.headers(), 'content-length': String(Buffer.byteLength(body)) }, body });
  });
  if (trackMedia) await ctx.addInitScript(() => {
    const seen = window.__media = new Set(), play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (this instanceof HTMLVideoElement) seen.add(this); return play.apply(this, arguments); };
  });
  if (!films) await page.route(FILM_URL, route => route.abort('blockedbyclient'));
  const held = [];
  let released = !hold;
  if (hold) await page.route(hold, route => (released ? route.continue() : held.push(route)));
  const release = async () => { released = true; for (const r of held.splice(0)) await r.continue().catch(() => {}); };
  await page.goto(base + url, { waitUntil: 'commit', timeout: 120000 });
  return { browser, ctx, page, log, held, release, mem };
}
