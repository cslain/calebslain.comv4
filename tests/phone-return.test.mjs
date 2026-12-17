// Dec 17, Slain on his iPhone 17 Pro (Safari, perhaps Low Power Mode), LAB.1 c9fa64a:
//   1. he switched to another app and came back: the hall drew almost black (the skylight lit, walls and floor near black, pictures dim), no cover, no reload.
//      "That can never be allowed to happen. Even if we have to ask people to reload it and indicate we are reloading it."
//   2. "it loaded the page and then did an instant auto reload" and came up at Low, no cinematic look, blocky skylight. A reload the page starts itself must
//      never count as a crash and never drop the quality; Low Power Mode caps a phone at 30 frames a second, and that must not lower the quality either.
//   3. after the page's own reload he must come back where he was, with a line saying why, not at a start he does not understand.
// Phone profile (iPhone 13 shape, touch), lab page, one browser, films refused. Headless Chromium with software drawing, not Safari: what dropped on his phone
// (textures, baked light, render targets) cannot be reproduced here, so "the picture came back dark" is made by skipping every draw to the screen itself while
// window.__dark is set (switching lights or colours off changed the finished picture by under 15%: most of it comes from passes the scene does not reach).
// That is a stand-in for the symptom: what the page can see is a finished picture a great deal darker than the one it had before, at the same place.
// The page's frame-rate watch is off in cases 1 to 3 (document.hasFocus answers false); case 4 turns it on and feeds the page the frame times of a phone capped at 30.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let srv, env, page;
const T = (name, fn) => test(`phone-return: ${name}`, { timeout: 2_400_000 }, fn);
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const ready = () => page.waitForFunction(() => window.__gallery && window.__gallery.ready === true && !document.getElementById('enter').disabled, null, { timeout: 900_000, polling: 500 });
const origin = () => page.evaluate(() => performance.timeOrigin);
const quality = () => page.evaluate(() => window.__T('Rc[vs].name'));
const cover = () => page.evaluate(() => { const c = document.getElementById('hccover'); return c ? c.textContent : null; });
const lum = () => page.evaluate(() => window.__hc.lum());
const darken = () => page.evaluate(() => { window.__dark = true; });

async function open(url, focus) {
  if (env) await env.browser.close();
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url, mobile: true, hook: true, films: false, lock: false, label: 'phone-return',
    onPage: p => p.addInitScript(f => {
      document.hasFocus = () => f;
      let hid = false;
      Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true });
      Object.defineProperty(document, 'visibilityState', { get: () => (hid ? 'hidden' : 'visible'), configurable: true });
      window.__hide = h => { hid = h; document.dispatchEvent(new Event('visibilitychange')); };
      const g2 = WebGL2RenderingContext.prototype;
      for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const o = g2[f]; if (o) g2[f] = function (...a) { if (window.__dark && this.getParameter(this.FRAMEBUFFER_BINDING) === null) return; return o.apply(this, a); }; }
      // frame times: with window.__pat set the page is given the times of a phone capped at 30 a second ('A': 33, 50, 50, 33, 50 ms) or of one that really draws 20 a second ('B')
      // one step of the pattern per frame, however many callbacks the page and the test ask for in it
      const raf = window.requestAnimationFrame.bind(window); let ts = performance.now(), k = 0, q = [], pend = false;
      window.requestAnimationFrame = cb => { q.push(cb); if (!pend) { pend = true; raf(() => { pend = false; const run = q; q = []; if (window.__pat) { k++; ts += window.__pat === 'A' ? [33.3, 50, 50, 33.3, 50][k % 5] : 50; } else ts = performance.now(); for (const f of run) f(ts); }); } return q.length; };
    }, focus) });
  page = env.page;
  await ready();
}
async function enter() {
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(4);
}
async function waitRef() {   // the page keeps the picture's brightness once a second: hurry the counter
  await page.evaluate(() => window.__T('__hcN=29'));
  await page.waitForFunction(() => window.__hc.ref() !== null, null, { timeout: 300_000, polling: 500 });
}

test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0, overlay: labFromRef(root, process.env.TEST_LAB_REF) }); });
test.after(async () => { await env?.browser.close(); await srv?.close(); });

let pose0;
T('back from another app with a good picture: no cover, no reload, quality unchanged', async () => {
  await open('lab/index.html', false);
  await enter();
  await waitRef();
  pose0 = await page.evaluate(() => window.__gallery.where());
  const t0 = await origin();
  await page.evaluate(() => window.__hide(true));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__hide(false));
  await frames(70);
  assert.equal(await cover(), null, 'a good picture was covered');
  assert.equal(await origin(), t0, 'the page loaded itself again');
  assert.equal(await quality(), 'Medium');
  console.log(`NOTE [phone-return] good picture, kept brightness ${(await page.evaluate(() => window.__hc.ref().l)).toFixed(1)}`);
});

T('back from another app with the picture gone dark: a cover goes up and the page loads itself again, then he is where he was, with a line saying why, not at Low', async () => {
  await page.evaluate(() => sessionStorage.removeItem('cs_gl_reload'));
  const before = await page.evaluate(() => window.__hc.ref().l);
  const t0 = await origin();
  await page.evaluate(() => window.__hide(true));
  await darken();
  await page.evaluate(() => window.__hide(false));
  await page.waitForFunction(() => !!document.getElementById('hccover'), null, { timeout: 600_000, polling: 250 });
  const msg = await cover();
  console.log(`NOTE [phone-return] dark picture: brightness before ${before.toFixed(1)}; the cover says "${msg}"`);
  assert.match(msg, /Reloading the gallery/);
  await page.waitForFunction(t0 => performance.timeOrigin !== t0, t0, { timeout: 180_000, polling: 100 });
  // the new page: the line saying why is up while it loads
  await page.waitForFunction(() => !!document.getElementById('ownnote') || window.__gallery?.ready, null, { timeout: 120_000, polling: 50 });
  assert.ok(await page.evaluate(() => !!document.getElementById('ownnote') || document.getElementById('intro')?.classList.contains('gone')), 'no line saying why the page loaded again');
  await ready();
  assert.equal(await page.evaluate(() => window.__T('__LV0')), false, 'the page\'s own reload was taken for a crash');
  assert.equal(await page.evaluate(() => window.__T('__OWN')), true);
  assert.equal(await quality(), 'Medium', 'the page\'s own reload dropped the quality');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(4);
  const w = await page.evaluate(() => window.__gallery.where());
  assert.ok(Math.abs(w.x - pose0.x) < 0.5 && Math.abs(w.z - pose0.z) < 0.5, `not back where he was: ${JSON.stringify(w)} against ${JSON.stringify(pose0)}`);
  assert.equal(await page.evaluate(() => document.getElementById('ownnote')), null, 'the line is still up');
});

T('a second dark return within three minutes does not load the page again by itself: it asks, TRY AGAIN or LIGHTER MODE', async () => {
  await open('lab/index.html', false);
  await enter();
  await waitRef();
  // the page loaded itself again a few minutes ago on this slow machine (a load takes longer than the three minutes): say it was just now
  await page.evaluate(() => sessionStorage.setItem('cs_gl_reload', String(Date.now())));
  const t0 = await origin();
  await page.evaluate(() => window.__hide(true));
  await darken();
  await page.evaluate(() => window.__hide(false));
  await page.waitForFunction(() => !!document.getElementById('hccover'), null, { timeout: 600_000, polling: 250 });
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#hccover button')].map(b => b.textContent)), ['Try again', 'Lighter mode']);
  await page.waitForTimeout(15_000);
  assert.equal(await origin(), t0, 'the page loaded itself again a second time inside three minutes');
  await page.click('#hccover button:nth-of-type(2)');
  await page.waitForFunction(t0 => performance.timeOrigin !== t0, t0, { timeout: 180_000, polling: 100 });
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cs_lighter')), '1', 'LIGHTER MODE was not kept');
});

T('Low Power Mode (frames 33 ms apart, a missed one 50): the quality stays; a phone that really draws 20 a second is still lowered', async () => {
  await open('lab/index.html', true);
  assert.equal(await quality(), 'Medium');
  await enter();
  await page.evaluate(() => { window.__T('__warm=0'); window.__pat = 'A'; });
  await page.waitForFunction(() => window.__T('Th') >= 20, null, { timeout: 600_000, polling: 500 });   // a window almost full ...
  await page.waitForFunction(() => window.__T('Th') < 5, null, { timeout: 600_000, polling: 250 });                                  // ... and judged
  await frames(2);
  assert.equal(await quality(), 'Medium', 'a phone capped at 30 a second was lowered');
  assert.equal(await page.evaluate(() => window.__T('XM')), 0);
  // the page stops watching for good after one healthy window (rp): switch it on again for the control
  await page.evaluate(() => { window.__T('rp=!1'); window.__T('__warm=0'); window.__pat = 'B'; });
  await page.waitForFunction(() => window.__T('XM') >= 1, null, { timeout: 900_000, polling: 500 });
  assert.equal(await quality(), 'Low', 'a phone that really draws 20 a second was not lowered');
});
