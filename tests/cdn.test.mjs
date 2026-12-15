// Lab with its heavy files on the Cloudflare bucket (?cdn=1), and with the switch at its default (off).
// One page at a time. Needs the network to reach the bucket; every other test keeps outside hosts blocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { analyse, looksDrawn } from './lib/pixels.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUCKET = 'pub-edccac2d7c5b4bec9e3274722ef98c63.r2.dev';
const OUT = path.join(root, 'tests/.out/cdn');
const READY_TIMEOUT = 600_000;
fs.mkdirSync(OUT, { recursive: true });

const ASSET = /^\/(media|sphere)\//;
// Opens the lab with the given switch, records every request to the bucket and every local one for heavy files.
async function load(srv, qs) {
  const rec = { bucket: [], local: [] };
  const env = await openPage({
    root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html' + qs, allowHosts: [BUCKET],
    onPage: page => {
      page.on('response', r => {
        const u = new URL(r.url());
        if (u.host === BUCKET) rec.bucket.push({ path: u.pathname.slice(1), status: r.status() });
        else if (u.hostname === '127.0.0.1' && (ASSET.test(u.pathname) || u.pathname === '/data/gallery2.json')) rec.local.push({ path: u.pathname.slice(1), status: r.status() });
      });
    },
  });
  await env.page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: READY_TIMEOUT, polling: 1000 });
  return { ...env, rec };
}

test('lab with ?cdn=1: heavy files come from the bucket', { timeout: READY_TIMEOUT * 2 }, async t => {
  const srv = await startServer({ root, port: +process.env.PORT || 0 });
  let env;
  try {
    env = await load(srv, '?cdn=1');
    const { page, log, rec } = env;
    const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);

    await t.test('reaches ready with no page errors', () => {
      assert.deepEqual(log.pageErrors, []);
    });
    await t.test('gallery data came from the bucket with 200', () => {
      const g = rec.bucket.filter(r => r.path === 'data/gallery2.json');
      assert.ok(g.length && g[0].status === 200, 'bucket gallery data: ' + JSON.stringify(g));
      assert.deepEqual(rec.local.filter(r => r.path === 'data/gallery2.json'), [], 'gallery data was also asked of the local server');
    });
    await page.click('#enter');
    await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 60_000 });
    await frames(5);
    // films and pictures load after the build; give them time to be asked for
    const wanted = () => ({
      film: rec.bucket.some(r => /\.mp4$/.test(r.path) && (r.status === 200 || r.status === 206)),
      still: rec.bucket.some(r => /\.(jpg|webp|png)$/.test(r.path) && r.status === 200),
    });
    for (let i = 0; i < 90 && !(wanted().film && wanted().still); i++) await page.waitForTimeout(2000);
    await t.test('a film and a picture came from the bucket with 200 or 206', () => {
      const w = wanted();
      assert.ok(w.film, 'no film from the bucket: ' + JSON.stringify(rec.bucket.slice(0, 20)));
      assert.ok(w.still, 'no picture from the bucket');
      console.log('NOTE bucket requests: ' + rec.bucket.length + ', audio seen: ' + rec.bucket.some(r => /\.(mp3|wav)$/.test(r.path)));
    });
    await t.test('nothing from the bucket failed', () => {
      assert.deepEqual(rec.bucket.filter(r => r.status >= 400), []);
      assert.deepEqual(log.failed.filter(f => f.includes(BUCKET)), []);
    });
    await t.test('no request for media/ or sphere/ went to the local server', () => {
      assert.deepEqual(rec.local, []);
    });
    await t.test('no SecurityError, tainted-canvas or CORS errors', () => {
      const bad = [...log.pageErrors, ...log.console].filter(m => /SecurityError|tainted|CORS|cross-origin|Access-Control/i.test(m));
      assert.deepEqual(bad, []);
    });
    await t.test('the picture is drawn after entering (not flat)', async () => {
      const png = await page.screenshot({ path: path.join(OUT, 'cdn-entered.png') });
      const a = await analyse(page, png);
      assert.ok(looksDrawn(a), 'flat picture ' + JSON.stringify(a));
      assert.deepEqual(log.pageErrors, []);
    });
  } finally {
    if (env) await env.browser.close();
    await srv.close();
  }
});

test('lab with no ?cdn (the default is off): nothing is asked of the bucket', { timeout: READY_TIMEOUT * 2 }, async () => {
  const srv = await startServer({ root, port: (+process.env.PORT || 0) ? +process.env.PORT + 1 : 0 });
  let env;
  try {
    env = await load(srv, '');
    await env.page.waitForTimeout(5000);
    assert.deepEqual(env.rec.bucket, [], 'requests went to the bucket with the switch off');
    assert.ok(env.rec.local.some(r => r.path === 'data/gallery2.json' && r.status === 200), 'gallery data not served locally');
    assert.deepEqual(env.log.pageErrors, []);
  } finally {
    if (env) await env.browser.close();
    await srv.close();
  }
});
