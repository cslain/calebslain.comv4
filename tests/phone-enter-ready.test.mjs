// ENTER only comes on when the page can answer, and pressing it does not freeze (Slain, Dec 17, iPhone 17 Pro: "it froze on the enter button").
// Phone profile (iPhone 13 shape, touch), lab page at the plain address, films allowed, CPU slowed 4x with Chrome's Emulation.setCPUThrottlingRate
// to stand in for a phone. Headless Chromium with software drawing, not Safari and not his iPhone.
// What it records (in the page, from the first script): long tasks (PerformanceObserver 'longtask'), the gaps between animation frames, and labels
// for what was running (graphics calls that take over 8 ms: shader compile and link, texture uploads, mipmaps; video play(); sound decoding;
// JSON.parse and atob on the gallery data; the loader's progress line with times). Then:
//   from the moment ENTER is shown until 10 s after a real touch on it, no gap between animation frames over GAP_LIMIT_MS;
//   the tap is answered (intro card gone) within TAP_LIMIT_MS of the click event the touch makes, counted from a main thread with no frame in progress (frames held, as
//     phone-tap.test.mjs does), plus nothing else; films play (not paused, clock moving) within a minute after the tap; no page errors.
// ENTER_READY_OUT=<file> writes the whole record as JSON, with a table of every stall over 100 ms and its cause, for the report.
// A software-drawn frame takes seconds here (a phone: 16 ms), so the frame-gap limit is stated as a multiple of the page's own steady frame time
// (read from the seconds before ENTER came on) plus a fixed part, see GAP_FACTOR and GAP_PLUS_MS.
// Run: NODE_PATH=<folder holding playwright> node --test tests/phone-enter-ready.test.mjs   (needs node_modules/three, r170)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THROTTLE = +process.env.CPU_THROTTLE || 4;
const GAP_FACTOR = +process.env.GAP_FACTOR || 2.5, GAP_PLUS_MS = +process.env.GAP_PLUS_MS || 500;
const TAP_LIMIT_MS = +process.env.TAP_LIMIT_MS || 300;
const AFTER_MS = 10_000, ONE_LIMIT_MS = +process.env.ONE_LIMIT_MS || 400;
let srv, env, page, log, cdp;
const T = (name, fn) => test(`phone-enter-ready: ${name}`, { timeout: 2_400_000 }, fn);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: process.env.ENTER_PAGE || 'lab/index.html', mobile: true, hook: true, films: true, label: 'phone-enter-ready', dpr: +process.env.ENTER_DPR || 1,
    onPage: p => p.addInitScript(() => {
      if (window.top !== window) return;
      const L = window.__L = { long: [], raf: [], lab: [], msg: [], cb: [], en: null, gone: null, down: null, up: null, playN: 0 };
      try { new PerformanceObserver(l => { for (const e of l.getEntries()) L.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch {}
      // a frame gap is the time between two animation frames of our own loop
      const fr = t => { L.raf.push(performance.now()); if (L.raf.length > 60000) L.raf.splice(0, 30000); window.__raf0(fr); };
      window.__raf0 = window.requestAnimationFrame.bind(window); window.__raf0(fr);
      // what was running: graphics calls that take over 8 ms
      const wrap = (proto, name, label) => {
        const f = proto && proto[name]; if (typeof f !== 'function') return;
        proto[name] = function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { const d = performance.now() - t; if (d >= 8) L.lab.push([t, d, label || name]); } };
      };
      for (const P of [window.WebGLRenderingContext && WebGLRenderingContext.prototype, window.WebGL2RenderingContext && WebGL2RenderingContext.prototype])
        for (const n of ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texStorage2D', 'generateMipmap', 'bufferData', 'readPixels', 'finish', 'flush', 'drawElements', 'drawArrays', 'clear', 'useProgram']) wrap(P, n);
      wrap(HTMLMediaElement.prototype, 'play', 'video play()'); wrap(HTMLMediaElement.prototype, 'load', 'video load()');
      wrap(window.AudioContext && AudioContext.prototype, 'decodeAudioData', 'sound decode'); wrap(window.AudioContext && AudioContext.prototype, 'resume', 'audio resume');
      wrap(JSON, 'parse', 'JSON.parse'); wrap(window, 'atob', 'atob');
      wrap(HTMLCanvasElement.prototype, 'getContext', 'canvas getContext'); wrap(CanvasRenderingContext2D.prototype, 'getImageData', 'canvas getImageData');
      wrap(CanvasRenderingContext2D.prototype, 'fillText', 'canvas text'); wrap(CanvasRenderingContext2D.prototype, 'drawImage', 'canvas drawImage');
      wrap(window, 'createImageBitmap', 'createImageBitmap');
      const playOrig = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { if (this instanceof HTMLVideoElement) L.playN++; return playOrig.apply(this, arguments); };
      // timers and animation-frame callbacks that took over 50 ms (the page's own work, apart from the graphics calls above)
      const wcb = (obj, name, label) => { const f = obj[name]; obj[name] = function (cb, ...r) { if (typeof cb !== 'function') return f.call(this, cb, ...r); return f.call(this, function () { const t = performance.now(); try { return cb.apply(this, arguments); } finally { const d = performance.now() - t; if (d >= 50) L.cb.push([t, d, label]); } }, ...r); }; };
      wcb(window, 'setTimeout', 'timer callback'); wcb(window, 'setInterval', 'interval callback');
      const raf = window.__raf0; window.requestAnimationFrame = cb => raf(function (ts) { const t = performance.now(); try { return cb.call(this, ts); } finally { const d = performance.now() - t; if (d >= 50) L.cb.push([t, d, 'frame callback']); } });
      const msg = () => { const m = document.getElementById('loadmsg'), p = document.getElementById('loadpct'); const s = ((m && m.textContent) || '') + ' ' + ((p && p.textContent) || ''); if (s !== (L.msg.length ? L.msg[L.msg.length - 1][1] : null)) L.msg.push([performance.now(), s]); };
      setInterval(msg, 100);
      // clock marks: each is a function with its own name (__m0, __m1, ...) that burns 12 ms, so the sampling profile can be lined up with the page's clock exactly
      L.marks = []; setInterval(() => { const i = L.marks.length, f = new Function('L', 'return function __m' + i + '(){ const t = performance.now(); L.marks.push(t); const e = t + 12; while (performance.now() < e); }')(L); f(); }, 1000);
      document.addEventListener('DOMContentLoaded', () => {
        const b = document.getElementById('enter'), intro = document.getElementById('intro');
        if (!b || !intro) return;
        const check = () => { if (L.en == null && !b.disabled) L.en = performance.now(); if (L.gone == null && intro.classList.contains('gone')) L.gone = performance.now(); };
        new MutationObserver(check).observe(b, { attributes: true }); new MutationObserver(check).observe(intro, { attributes: true });
        b.addEventListener('pointerdown', () => { if (L.down == null) L.down = performance.now(); }, true); b.addEventListener('click', () => { if (L.click == null) L.click = performance.now(); }, true);
        check();
      });
    }) });
  ({ page, log } = env);
  cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  // a sampling profile of the page's main thread for the whole run, so a stall with no labelled call can still be named
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 2000 });
  await cdp.send('Profiler.start');
});
let profT0 = 0;   // the page time (ms) of the profile's first sample, found from the clock marks
function alignProfile(prof, marks) {
  const nodes = new Map(prof.nodes.map(n => [n.id, n])); let t = 0; const first = new Map();
  for (let i = 0; i < prof.samples.length; i++) { t += prof.timeDeltas[i] / 1000; const f = nodes.get(prof.samples[i]).callFrame.functionName; if (/^__m\d+$/.test(f) && !first.has(f)) first.set(f, t); }
  const offs = [...first].map(([f, pt]) => marks[+f.slice(3)] - pt).filter(x => Number.isFinite(x)).sort((x, y) => x - y);
  assert.ok(offs.length >= 3, 'could not line the profile up with the page clock (' + offs.length + ' marks seen)');
  return offs[offs.length >> 1] - 0;   // a mark is seen within a sample or two (2 ms) of its start
}
test.after(async () => { await env?.browser.close(); await srv?.close(); });

// who was running between two page times (ms): self time by function and inclusive time by named function, from the sampling profile
function whoRan(prof, a, b) {
  const nodes = new Map(prof.nodes.map(n => [n.id, n])), parent = new Map();
  for (const n of prof.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const self = {}, incl = {}; let t = profT0;   // the page time (ms) at which the profile started; samples count on from there
  const nm = n => { const f = n.callFrame; const name = f.functionName || '(anon)'; return f.url ? `${name}@${f.lineNumber}:${f.columnNumber}` : name; };
  for (let i = 0; i < prof.samples.length; i++) {
    t += prof.timeDeltas[i] / 1000;
    if (t < a || t > b) continue;
    const dt = prof.timeDeltas[i + 1] ? prof.timeDeltas[i + 1] / 1000 : 2;
    const n = nodes.get(prof.samples[i]); if (!n) continue;
    const k = nm(n); self[k] = (self[k] || 0) + dt;
    const seen = new Set(); for (let id = n.id; id; id = parent.get(id)) { const m = nodes.get(id), kk = m.callFrame.functionName; if (kk && !seen.has(kk)) { seen.add(kk); incl[kk] = (incl[kk] || 0) + dt; } }
  }
  const top = (o, k) => Object.entries(o).filter(([n]) => !/^\((idle|root)\)$/.test(n)).sort((x, y) => y[1] - x[1]).slice(0, k).map(([n, v]) => `${n} ${Math.round(v)}`);
  return { self: top(self, 4), incl: top(incl, 8) };
}
// one-time work: named functions that ran in 3 stretches or fewer in the window (a builder, a start-up, a handler, not the per-frame code), with their longest stretch; a stretch over 3 s is the frame loop with no pause in it, which the frame-gap limit judges
function oneTime(prof, a, b) {
  const nodes = new Map(prof.nodes.map(n => [n.id, n])), parent = new Map(), names = new Map();
  for (const n of prof.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const stack = id => { let r = names.get(id); if (r) return r; r = new Set(); for (let k = id; k; k = parent.get(k)) { const f = nodes.get(k).callFrame.functionName; if (f && !/^\(/.test(f)) r.add(f); } names.set(id, r); return r; };
  const open = new Map(), runs = new Map(); let t = profT0, prevT = t;
  // native work the profiler files under "(program)" splits one call into pieces, so stretches of the same function less than 150 ms apart are one run
  const lastEnd = new Map();
  const close = (f, end) => { const o = open.get(f); open.delete(f); if (!runs.has(f)) runs.set(f, []); const r = runs.get(f); if (lastEnd.has(f) && o - lastEnd.get(f) < 150 && r.length) r[r.length - 1] += end - lastEnd.get(f); else r.push(end - o); lastEnd.set(f, end); };
  for (let i = 0; i < prof.samples.length; i++) {
    prevT = t; t += prof.timeDeltas[i] / 1000;
    if (t < a || t > b) continue;
    const cur = stack(prof.samples[i]);
    for (const f of [...open.keys()]) if (!cur.has(f)) close(f, prevT);
    for (const f of cur) if (!open.has(f)) open.set(f, prevT);
  }
  for (const f of [...open.keys()]) close(f, t);
  return [...runs.entries()].filter(([, r]) => r.length <= 3 && Math.max(...r) < 3000).map(([f, r]) => [f, Math.round(Math.max(...r)), r.length]).sort((x, y) => y[1] - x[1]).slice(0, 8);
}
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

T('ENTER is shown only when the page can answer; no long freeze from then until 10 s after a tap; tap answered; films play', async () => {
  await page.waitForFunction(() => window.__L && window.__L.en != null, null, { timeout: 2_300_000, polling: 500 });
  const enMark = await page.evaluate(() => window.__L.en);
  // the seconds before ENTER give the steady frame time
  const gapsBefore = await page.evaluate(() => { const L = window.__L, r = L.raf.filter(t => t >= L.en - 20000 && t <= L.en); return r.slice(1).map((t, i) => t - r[i]); });
  const steady = median(gapsBefore);
  // the tap: a real touch, with frames held so the main thread is idle and what is timed is the page's own handling (as phone-tap.test.mjs does)
  await page.waitForTimeout(3000);
  await page.evaluate(() => { window.__rafQ = []; window.__rafHold = window.requestAnimationFrame; window.requestAnimationFrame = cb => (window.__rafQ.push(cb), 0); window.__raf0 = cb => (window.__rafQ.push(cb), 0); });
  let tapMs, clickMs;
  try {
    await page.waitForTimeout(Math.round(steady) + 3000);   // a frame under way ends
    const box = await page.evaluate(() => { const r = document.getElementById('enter').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForFunction(() => window.__L.gone != null, null, { timeout: 120_000, polling: 50 });
    const r = await page.evaluate(() => ({ down: window.__L.down, click: window.__L.click, gone: window.__L.gone }));
    tapMs = r.gone - r.down; clickMs = r.gone - r.click;
  } finally {
    await page.evaluate(() => { window.requestAnimationFrame = window.__rafHold; const q = window.__rafQ.splice(0); window.__raf0 = window.__rafHold; for (const cb of q) window.__rafHold(cb); });
  }
  const tapAt = await page.evaluate(() => window.__L.down);
  await page.waitForTimeout(AFTER_MS);
  const prof = (await cdp.send('Profiler.stop')).profile;
  profT0 = alignProfile(prof, await page.evaluate(() => window.__L.marks));
  const rec = await page.evaluate(({ en, tapAt }) => {
    const L = window.__L, end = tapAt + 10000;
    const rafs = L.raf.filter(t => t >= en - 1 && t <= end + 20000);
    const gaps = []; for (let i = 1; i < rafs.length; i++) if (rafs[i - 1] <= end) gaps.push([rafs[i - 1], rafs[i] - rafs[i - 1]]);
    return { en, tapAt, end, gaps, long: L.long, lab: L.lab, cb: L.cb, msg: L.msg, playN: L.playN, nRaf: L.raf.length,
      films: (window.__gallery && window.__gallery.films) ? window.__gallery.films().map(f => ({ id: f.id, paused: f.paused, w: f.w })) : [] };
  }, { en: enMark, tapAt });
  // frames held during the tap: the gap there is ours, not the page's; leave out the held window from the frame-gap limit
  const held = [tapAt - Math.round(steady) - 3500, tapAt + tapMs + 200];
  const gaps = rec.gaps.filter(([t, g]) => !(t + g > held[0] && t < held[1]));
  const maxGap = Math.max(0, ...gaps.map(x => x[1]));
  const limit = GAP_FACTOR * steady + GAP_PLUS_MS;
  // table: every stall over 100 ms (long tasks and gaps) with what was running
  const overlap = (s, d, list) => list.filter(([t, dd]) => t < s + d && t + dd > s);
  const stalls = [];
  for (const [s, d] of rec.long) if (d >= 100 && s >= rec.en - 30000 && s <= rec.end) stalls.push({ at: s, ms: d, kind: 'long task' });
  for (const [s, g] of gaps) if (g >= 100 && s >= rec.en - 30000 && !stalls.some(x => x.at < s + g && x.at + x.ms > s)) stalls.push({ at: s, ms: g, kind: 'frame gap' });
  for (const x of stalls) {
    const agg = {};
    for (const [t, d, n] of [...overlap(x.at, x.ms, rec.lab), ...overlap(x.at, x.ms, rec.cb)]) { const k = n; agg[k] = (agg[k] || 0) + Math.min(d, x.at + x.ms - t, t + d - x.at); }
    x.cause = Object.entries(agg).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ') || 'page script (no labelled call)';
    x.rel = Math.round(x.at - rec.en);
    const w = whoRan(prof, x.at, x.at + x.ms); x.self = w.self; x.incl = w.incl;   // ms from ENTER shown (negative: before)
  }
  stalls.sort((a, b) => a.at - b.at);
  const tapWho = whoRan(prof, tapAt, tapAt + tapMs + 50);
  const once = oneTime(prof, rec.en, rec.end);
  const onceMax = once.length ? once[0][1] : 0;
  const summary = { throttle: THROTTLE, steadyFrameMs: Math.round(steady), maxGapMs: Math.round(maxGap), limitMs: Math.round(limit), tapMs: Math.round(tapMs), clickMs: Math.round(clickMs), enterShownAtS: +(rec.en / 1000).toFixed(1), playCalls: rec.playN,
    longestLongTaskAfterEnterMs: Math.round(Math.max(0, ...rec.long.filter(([s]) => s >= rec.en && s <= rec.end).map(x => x[1]))), tapWho, oneTimeWork: once, stalls: stalls.map(x => ({ ...x, at: Math.round(x.at), ms: Math.round(x.ms) })), loaderLines: rec.msg.map(([t, s]) => [Math.round(t), s]) };
  if (process.env.ENTER_READY_OUT) fs.writeFileSync(process.env.ENTER_READY_OUT, JSON.stringify({ summary, gaps: rec.gaps.map(([t, g]) => [Math.round(t), Math.round(g)]), lab: rec.lab.map(([t, d, n]) => [Math.round(t), Math.round(d), n]), cb: rec.cb.map(([t, d, n]) => [Math.round(t), Math.round(d), n]), long: rec.long.map(([t, d]) => [Math.round(t), Math.round(d)]) }));
  console.log(`NOTE [phone-enter-ready] ENTER on at ${summary.enterShownAtS}s; steady frame ${summary.steadyFrameMs} ms; longest frame gap from ENTER to 10 s after the tap ${summary.maxGapMs} ms (limit ${summary.limitMs}); tap answered in ${summary.clickMs} ms after the click event (${summary.tapMs} ms after the touch went down, including the test's own two touch calls)`);
  console.log(`NOTE [phone-enter-ready] the tap's own work: self ${tapWho.self.join(' | ')}; inside ${tapWho.incl.join(' | ')}`);
  console.log(`NOTE [phone-enter-ready] longest one-time work from ENTER to 10 s after the tap: ${once.map(x => `${x[0]} ${x[1]} ms`).join(' | ')}`);
  for (const x of summary.stalls) console.log(`NOTE [phone-enter-ready] stall ${x.ms} ms at ${x.rel} ms from ENTER (${x.kind}): ${x.cause}; self ${x.self.join(' | ')}; inside ${x.incl.slice(0, 5).join(' | ')}`);
  assert.ok(maxGap <= limit, `a frame gap of ${Math.round(maxGap)} ms between ENTER shown and 10 s after the tap (limit ${Math.round(limit)} ms, steady frame ${Math.round(steady)} ms)`);
  assert.ok(onceMax <= ONE_LIMIT_MS, `one-time work of ${onceMax} ms (${once[0][0]}) between ENTER shown and 10 s after the tap (limit ${ONE_LIMIT_MS} ms)`);
  assert.ok(clickMs <= TAP_LIMIT_MS, `the tap took ${Math.round(clickMs)} ms to answer after the click event (limit ${TAP_LIMIT_MS} ms)`);
  // films: those the page lets play in the hall must be playing a while after the tap
  const playing = await page.waitForFunction(() => { const g = window.__gallery; return g && g.films && g.films().some(f => !f.paused && f.w > 0); }, null, { timeout: 90_000, polling: 1000 }).then(() => true, () => false);
  assert.ok(playing, 'no film was playing 90 s after the tap');
  assert.deepEqual(log.pageErrors, [], 'page errors');
});
