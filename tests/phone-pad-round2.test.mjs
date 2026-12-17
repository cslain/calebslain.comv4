// The lock pad on the real lab page, phone profile (Dec 17, Slain's notes from his iPhone: "once I click on the lockpad, it doesn't let me click off of it to exit"; "the symbols
// shouldn't be highlighted until all of the clues are found"). The pad's own behaviour is checked fast in tests/pad-round2.test.mjs; this checks the glue: a real touch tap off the
// pad closes it AND hands control back (the door's modal is released), leaving the door locked, a tap on the picture does not, and with the pieces not all found (a fresh visitor) the pad
// shows no guide. Opened through window.__wxPad, which is what the door tap calls. Headless Chromium with software rendering, not Safari or a real iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let srv, env, page;
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); });
test.after(async () => { await env?.browser.close(); await srv?.close(); });

test('pad-round2 (lab, phone): a touch tap off the pad closes it and releases the door modal; a tap on it does not; a new visitor sees no guide', { timeout: 1_500_000 }, async () => {
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=lockdoor&mute=1', mobile: true, hook: true, films: false, lock: false, label: 'pad-round2' });
  page = env.page;
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await page.waitForFunction(() => typeof window.__wxPad === 'function' && !!window.__WXH, null, { timeout: 600_000, polling: 1000 });
  await sleep(5000);
  await page.evaluate(() => { const H = window.__WXH; window.__modal = []; const m = H.modal; H.modal = on => { window.__modal.push(!!on); return m.call(H, on); }; window.__unlocked = 0; H.unlock = () => { window.__unlocked++; }; });
  const geo = () => page.evaluate(() => { const r = document.querySelector('canvas[style*="object-fit"]').getBoundingClientRect(), k = Math.min(r.width / 460, r.height / 640); return { ox: r.left + (r.width - 460 * k) / 2, oy: r.top + (r.height - 640 * k) / 2, k }; });
  const st = () => page.evaluate(() => window.__padState());
  // a fresh visitor: no pieces found, so #codeis is hidden and the pad shows no guide
  assert.equal(await page.evaluate(() => document.getElementById('codeis').hidden), true, 'a fresh visitor already has every piece');
  await page.evaluate(() => window.__wxPad()); await sleep(1500);
  let s = await st(); assert.equal(s.open, true); assert.equal(s.hint, false, 'the pad shows its guide to a visitor who has not found every piece');
  assert.equal(s.opening, 'D', 'the default opening is not D (E once it has landed)');
  let g = await geo();
  await page.touchscreen.tap(g.ox + 40 * g.k, g.oy + 600 * g.k); await sleep(600);   // on the picture, on an empty part of the frame
  assert.equal((await st()).open, true, 'a tap on the picture closed the pad');
  await page.touchscreen.tap(6, 6); await sleep(800);   // the dark outside the pad
  s = await st(); assert.equal(s.open, false, 'a tap outside the pad did not close it');
  const modal = await page.evaluate(() => window.__modal), unlocked = await page.evaluate(() => window.__unlocked);
  console.log(`NOTE [pad-round2] door modal calls ${JSON.stringify(modal)}, door unlocked ${unlocked} times`);
  assert.deepEqual(modal, [true, false], 'closing the pad did not hand control back');
  assert.equal(unlocked, 0, 'closing the pad opened the door');
  // and it opens again, with the door still locked
  await page.evaluate(() => window.__wxPad()); await sleep(1500);
  assert.equal((await st()).open, true, 'the pad would not open again');
  await page.keyboard.press('Escape'); await sleep(500);
  assert.equal((await st()).open, false);
  assert.deepEqual(env.log.pageErrors, []);
});
