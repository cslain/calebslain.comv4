// Opens the lab and records every request (start and end time, in order), bytes received over time and the moment the gallery is ready.
// Used by tests/stagger-ads.test.mjs and tests/stagger-measure.mjs. mode: 'computer' | 'phone'. baseline: serve lab/index.html as it is on origin/dev (before the scheduler).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startServer } from './server.mjs';
import { openPage } from './page.mjs';

export const ADV = /\/media\/adv\/[^/]+\.mp4$/;
export const HALL = /\/media\/wall2\/[^/]+\.mp4$/;

export async function runLab({ root, mode = 'computer', baseline = false, mbit = 0, hold = null, hook = !baseline, readyTimeout = 900_000, ref = 'origin/dev' }) {
  const srv = await startServer({ root, port: 0 });
  const base = `http://127.0.0.1:${srv.port}/`;
  const reqs = [], chunks = [];
  const T0 = { t: 0 };
  const rel = u => u.startsWith(base) ? u.slice(base.length - 1) : null;
  const env = await openPage({
    root, base, url: 'lab/index.html', mobile: mode === 'phone', hook, hold, label: `stagger ${mode}${baseline ? ' baseline' : ''}`,
    onPage: page => {
      page.on('request', r => { const p = rel(r.url()); if (p) reqs.push({ p, t0: Date.now() - T0.t }); });
      page.on('requestfinished', r => { const p = rel(r.url()); const q = p && reqs.find(x => x.p === p && x.t1 === undefined); if (q) q.t1 = Date.now() - T0.t; });
      page.on('requestfailed', r => { const p = rel(r.url()); const q = p && reqs.find(x => x.p === p && x.t1 === undefined); if (q) { q.t1 = Date.now() - T0.t; q.failed = true; } });
      if (baseline) {
        const body = execFileSync('git', ['show', `${ref}:lab/index.html`], { cwd: root, maxBuffer: 1 << 28 });
        page.route(base + 'lab/index.html', route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body }));
      }
    },
  });
  const { page, ctx } = env;
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  cdp.on('Network.dataReceived', e => chunks.push([Date.now() - T0.t, e.encodedDataLength || e.dataLength]));
  if (mbit) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: mbit * 125000, uploadThroughput: mbit * 125000 });
  T0.t = Date.now();
  const adv = () => reqs.filter(r => ADV.test(r.p));
  const hall = () => reqs.filter(r => HALL.test(r.p));
  const data = () => reqs.find(r => r.p === '/data/gallery2.json');
  const now = () => Date.now() - T0.t;
  const mbAt = t => chunks.filter(c => c[0] <= t).reduce((a, c) => a + c[1], 0) / 1e6;
  let readyAt = null;
  const waitReady = async () => {
    await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: readyTimeout, polling: 500 });
    readyAt = now(); return readyAt;
  };
  // most adv requests in flight at once, from the request log (start .. end)
  const maxInFlight = (from = 0) => {
    const ev = []; for (const r of adv()) { if (r.t0 < from) continue; ev.push([r.t0, 1]); ev.push([r.t1 ?? 1e12, -1]); }
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let n = 0, m = 0; for (const e of ev) { n += e[1]; m = Math.max(m, n); } return m;
  };
  const close = async () => { await env.browser.close().catch(() => {}); srv.server.close(); };
  return { ...env, srv, base, reqs, chunks, adv, hall, data, now, mbAt, waitReady, get readyAt() { return readyAt; }, maxInFlight, close };
}
