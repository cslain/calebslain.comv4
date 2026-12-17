// The lock pad's ENTER button (Dec 17, Slain on his iPhone: "the enter button on the door still doesn't work the first four taps"). The pad is a canvas drawn
// 460x640 inside a box with max-width 94vw and max-height 88vh, object-fit:contain. On a phone (390 wide) or a short window the box is a different shape from the
// picture, so the picture sits smaller in the middle of the box, and the pad turned a pointer into pad coordinates over the whole box, not over the picture. The button's hit
// area then sat below the drawn button: taps on the button did nothing, a tap lower down (on the empty frame under it) worked.
//   Phone profile (iPhone 13, 390x844, touch): the code is set on the rings, then ONE real touch tap (touchscreen) on the middle of the drawn ENTER button, 0.1 s, 0.5 s and 2 s later, must solve the pad.
//   Computer profile (960x540, mouse): ONE click on the drawn button must solve it, and the Return key must too.
// The rings are set by the test hook window.__padSet (turning four rings by dragging is not what is under test); the pad is opened by window.__wxPad, which is what the
// door tap calls. The door's unlock is stubbed so the solved pad can be closed again. Headless Chromium with software rendering, not Safari or a real iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = (name, fn, timeout = 1_200_000) => test(`pad-enter: ${name}`, { timeout }, fn);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let srv, env, page;

test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0 }); });
test.after(async () => { await env?.browser.close(); await srv?.close(); });

async function boot(mobile) {
  await env?.browser.close();
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=lockdoor&mute=1', mobile, hook: true, films: false, lock: false, label: 'pad-enter' });
  page = env.page;
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  if (mobile) await page.tap('#enter'); else await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await page.waitForFunction(() => typeof window.__wxPad === 'function' && !!window.__WXH, null, { timeout: 600_000, polling: 1000 });
  await sleep(5000);
  await page.evaluate(() => { window.__WXH.unlock = () => {}; });   // a solved pad closes without opening the door
}
// where the drawn ENTER button's middle is on the screen (the test's own object-fit:contain arithmetic: picture 460x640, button 522 to 568)
const buttonAt = () => page.evaluate(() => {
  const r = document.querySelector('canvas[style*="object-fit"]').getBoundingClientRect(), k = Math.min(r.width / 460, r.height / 640);
  return { x: r.left + (r.width - 460 * k) / 2 + 230 * k, y: r.top + (r.height - 640 * k) / 2 + 545 * k, box: [r.width, r.height].map(Math.round), k: +k.toFixed(3) };
});
const state = () => page.evaluate(() => window.__padState());
async function openSet() { await page.evaluate(() => { window.__wxPad(); window.__padSet(); }); await sleep(1500); }
async function solved(ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await state()).result === true) return true; await sleep(250); } return false; }
async function closePad() { await page.keyboard.press('Escape'); await page.waitForFunction(() => !window.__padState().open, null, { timeout: 30_000 }); }

T('phone: one tap on the drawn ENTER button solves the pad, 0.1 s, 0.5 s and 2 s after the code is in', async () => {
  await boot(true);
  const res = [];
  for (const delay of [100, 500, 2000]) {
    await openSet();
    const b = await buttonAt();
    await sleep(delay);
    await page.touchscreen.tap(b.x, b.y);
    const ok = await solved(10_000);
    console.log(`NOTE [pad-enter] phone, tap ${delay} ms after the code, button at ${b.x.toFixed(0)},${b.y.toFixed(0)} (box ${b.box}, scale ${b.k}): solved ${ok}`);
    res.push([delay, ok]);
    if (ok) await closePad(); else await closePad();
  }
  assert.deepEqual(res.filter(r => !r[1]), [], 'one tap on ENTER did nothing after: ' + JSON.stringify(res));
});

T('computer: one click on the drawn ENTER button solves the pad, and so does the Return key', async () => {
  await boot(false);
  await openSet();
  const b = await buttonAt();
  await page.mouse.click(b.x, b.y);
  const ok = await solved(10_000);
  console.log(`NOTE [pad-enter] computer, click at ${b.x.toFixed(0)},${b.y.toFixed(0)} (box ${b.box}, scale ${b.k}): solved ${ok}`);
  assert.ok(ok, 'one click on ENTER did nothing');
  await closePad();
  await openSet();
  await page.keyboard.press('Enter');
  const okKey = await solved(10_000);
  console.log(`NOTE [pad-enter] computer, Return key: solved ${okKey}`);
  assert.ok(okKey, 'the Return key did not solve the pad');
  await closePad();
  assert.deepEqual(env.log.pageErrors, []);
});
