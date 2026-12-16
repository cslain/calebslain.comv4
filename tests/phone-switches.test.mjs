// Lab-only address switches for finding a crash on a phone (Dec 16): ?worx=0 ?fardoor=0 ?films=0 ?q=low ?dbg=1, together with ?at=.
// One phone-profile load with all of them on (they must combine): the page reaches ready, Enter works, no page errors, no request
// for lab/worx files or films, the readout is there and the breadcrumb is written, a breadcrumb from a session that did not end
// cleanly is shown on the intro card, and pagehide marks the end clean. Headless Chromium, not Safari.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let srv, env, page, log;
const requests = [];
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const T = (name, fn) => test(`phone-switches: ${name}`, { timeout: 900_000 }, fn);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?worx=0&fardoor=0&films=0&q=low&dbg=1&at=traindoor', mobile: true, hook: true, films: true, label: 'phone-switches',
    onPage: p => {
      p.on('request', r => requests.push(r.url()));
      // a session that did not end cleanly: the page should show where it ended
      p.addInitScript(() => { try { localStorage.setItem('lab-dbg', JSON.stringify({ line: '10:00:00Z m=4.1 x=0.0 z=-17.2 q=Medium', clean: 0 })); } catch {} });
    } });
  ({ page, log } = env);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

T('all switches on: ready, no page errors, no lab/worx or film requests, intro shows the last session', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  assert.equal(await page.evaluate(() => /Last session ended at: 10:00:00Z m=4.1/.test(document.getElementById('intro').textContent)), true, 'the intro card does not show the last session');
  assert.ok(await page.evaluate(() => window.__T('__SW.worx&&__SW.fardoor&&__SW.films&&__SW.low&&__SW.dbg')), 'a switch was not read');
  assert.deepEqual(log.pageErrors, [], 'page errors');
  assert.deepEqual(requests.filter(u => /\/lab\/worx\//.test(u)), [], 'the door module was asked for');
  assert.deepEqual(requests.filter(u => /\.mp4(\?|$)/.test(u)), [], 'a film was asked for');
});

T('Enter works, lands at the train door, stays at Low, door module not started, far doorway does not draw the other world', async () => {
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(5);
  const w = await page.evaluate(() => window.__gallery.where());
  assert.ok(Math.hypot(w.x, w.z + 29.6) < 0.5, `?at=traindoor landed at ${w.x}, ${w.z}`);
  assert.equal(await page.evaluate(() => window.__T('vs')), 2, 'not at Low');
  await page.keyboard.press('KeyG');   // the quality key must not raise it
  assert.equal(await page.evaluate(() => window.__T('vs')), 2, 'the quality key raised Low');
  assert.equal(await page.evaluate(() => !!window.__WX), false, 'the door module started');
  assert.equal(await page.evaluate(() => window.__T('__wpD()')), false, 'the far doorway still draws the other world');
  await page.waitForTimeout(8000);
  assert.deepEqual(log.pageErrors, [], 'page errors after Enter');
  assert.deepEqual(requests.filter(u => /\/lab\/worx\//.test(u)), [], 'the door module was asked for');
  assert.deepEqual(requests.filter(u => /\.mp4(\?|$)/.test(u)), [], 'a film was asked for');
});

T('?dbg=1: readout shows, breadcrumb is written once a second, pagehide marks it clean', async () => {
  const t = await page.evaluate(() => [...document.querySelectorAll('div')].map(d => d.textContent).find(x => /^m=\d/.test(x)));
  console.log(`NOTE [phone-switches] readout: ${t}`);
  assert.ok(t && /m=\d/.test(t) && /tex=\d+ geo=\d+ calls=\d+ films=\d+\/\d+ cv=\d+x\d+ door=0/.test(t), `readout: ${t}`);
  const b = await page.evaluate(() => JSON.parse(localStorage.getItem('lab-dbg')));
  assert.equal(b.clean, 0); assert.match(b.line, /m=\d/);
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  const c = await page.evaluate(() => JSON.parse(localStorage.getItem('lab-dbg')));
  assert.equal(c.clean, 1, 'pagehide did not mark the end clean');
});
