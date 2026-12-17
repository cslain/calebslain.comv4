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
const requests = [], posts = [];
const HOST = 'calebslain-dbg.calebslain.workers.dev';
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const T = (name, fn) => test(`phone-switches: ${name}`, { timeout: 900_000 }, fn);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?worx=0&fardoor=0&films=0&q=low&dbg=1&at=traindoor&run=t-a', mobile: true, hook: true, films: true, label: 'phone-switches',
    onPage: p => {
      p.on('request', r => requests.push(r.url()));
      // the collector is not reachable from here: answer it and keep what was posted
      p.route(u => u.host === HOST, async route => { const r = route.request(); posts.push({ url: r.url(), body: r.postData() || '' }); await route.fulfill({ status: 200, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: 'ok' }); });
      // a session that did not end cleanly: the page should show where it ended
      p.addInitScript(() => { try { localStorage.setItem('lab-dbg', JSON.stringify({ line: '10:00:00Z m=4.1 x=0.0 z=-17.2 q=Medium', clean: 0, sid: 'old-abc-1234', log: 'HEADER old\\nS 90s m=4.1' })); } catch {} });
    } });
  ({ page, log } = env);
});
let srvBase;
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
  assert.ok(t && /m=\d/.test(t) && /f=\d+ slow=\d+ms over50=\d+ calls=\d+ tex=\d+ films=\d+\/\d+ door=0/.test(t), `readout: ${t}`);
  const b = await page.evaluate(() => JSON.parse(localStorage.getItem('lab-dbg')));
  assert.equal(b.clean, 0); assert.match(b.line, /m=\d/);
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  const c = await page.evaluate(() => JSON.parse(localStorage.getItem('lab-dbg')));
  assert.equal(c.clean, 1, 'pagehide did not mark the end clean');
});

T('?dbg=1 reports to the collector: whole log under one session id, header, samples, Enter event, the old crashed session marked', async () => {
  await page.waitForTimeout(5000);   // one more send
  const mine = posts.filter(p => /[?&]s=t-a-[a-z0-9]+-[a-z0-9]{4}$/.test(p.url));
  assert.ok(mine.length >= 2, `${mine.length} posts under the run id; urls ${[...new Set(posts.map(p => p.url))]}`);
  const last = mine[mine.length - 1].body;
  console.log(`NOTE [phone-switches] ${mine.length} posts, last ${last.length} chars:\n${last.split('\n').slice(0, 4).join('\n')}\n...\n${last.split('\n').slice(-3).join('\n')}`);
  assert.ok(last.length < 16000);
  assert.match(last.split('\n')[0], /^HEADER t-a-\S+ \?worx=0&fardoor=0.*iPhone.*screen \d+x\d+ dpr [\d.]+ \| switches: .*worx.*fardoor.*films.*low.*dbg.*at/, 'header line');
  assert.match(last, /\nS \d+ \S+ -?[\d.]+ -?[\d.]+ -?[\d.]+ Low f\d+ slow\d+ o\d+ c\d+ t\d+ v\d+\/\d+ d0/, 'sample line: seconds room x z yaw quality frames slowest over50 calls textures films door');
  assert.ok((last.match(/\nS \d+ /g) || []).length >= 3, 'fewer than three sample lines');
  assert.match(last, /EVENT \d+s Enter pressed/, 'no Enter event');
  assert.match(last, /EVENT \d+s page loaded/);
  const old = posts.filter(p => /[?&]s=old-abc-1234$/.test(p.url));
  assert.ok(old.length >= 1 && /RELOADED AFTER UNCLEAN END$/.test(old[0].body) && /^HEADER old/.test(old[0].body), 'the crashed session was not marked');
});

T('a flood of film starts and a long walk cannot push the sample lines out of the log', async () => {
  await page.evaluate(() => { const v = document.createElement('video'); for (let i = 0; i < 400; i++) v.dispatchEvent(new Event('play')); });
  await page.waitForTimeout(6000);
  const last = posts.filter(p => /[?&]s=t-a-[a-z0-9]+-[a-z0-9]{4}$/.test(p.url)).pop().body;
  assert.ok(last.length < 16000, `log ${last.length} chars`);
  assert.ok((last.match(/\nEVENT \d+s film starting/g) || []).length <= 40, 'film events not capped');
  assert.ok((last.match(/\nS \d+ /g) || []).length >= 3, 'the samples were pushed out by the film events');
});

T('without ?dbg=1 nothing is sent to the collector', async () => {
  await env.browser.close();
  const seen = [];
  const e2 = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=hall', mobile: true, films: false, label: 'phone-switches plain',
    onPage: p => p.on('request', r => seen.push(r.url())) });
  env = e2;
  await e2.page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await e2.page.tap('#enter');
  await e2.page.waitForTimeout(9000);
  assert.deepEqual(seen.filter(u => u.includes(HOST)), [], 'a request went to the collector without ?dbg=1');
});

// After a crash the page starts at Low (its own crash flag in sessionStorage). ?q=medium / ?q=high start at that level and ignore the flag.
async function startQuality(query) {
  await env.browser.close();
  const got = [];
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: `lab/index.html?dbg=1&run=t-q&${query}`, mobile: true, hook: true, films: false, label: 'phone-switches quality',
    onPage: p => {
      p.addInitScript(() => { try { sessionStorage.setItem('slain-galleries-running', '1'); } catch {} });   // the last session did not end cleanly
      p.route(u => u.host === HOST, async route => { got.push(route.request().postData() || ''); await route.fulfill({ status: 200, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: 'ok' }); });
    } });
  await env.page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await env.page.waitForTimeout(5500);
  return { vs: await env.page.evaluate(() => window.__T('vs')), body: got[got.length - 1] || '' };
}
T('crash flag set: ?q=medium starts at Medium and says so; ?q=high starts at High', async () => {
  const m = await startQuality('q=medium');
  console.log(`NOTE [phone-switches] ?q=medium: ${m.body.split('\n').filter(l => /HEADER|crash flag/.test(l)).join(' / ').slice(0, 400)}`);
  assert.equal(m.vs, 1, 'did not start at Medium');
  assert.match(m.body, /start quality Medium \| crash flag set at load: yes \(ignored, \?q= given\)/);
  assert.match(m.body, /EVENT \d+s crash flag SET at load, ignored/);
  const h = await startQuality('q=high');
  assert.equal(h.vs, 0, 'did not start at High');
  assert.match(h.body, /start quality High/);
});
T('crash flag set and no ?q=: the page still starts at Low, and the header says so', async () => {
  const d = await startQuality('at=hall');
  assert.equal(d.vs, 2, 'did not start at Low after a crash');
  assert.match(d.body, /start quality Low \| crash flag set at load: yes \(so Low\)/);
  assert.match(d.body, /EVENT \d+s crash flag SET at load, so the page starts at Low/);
});
