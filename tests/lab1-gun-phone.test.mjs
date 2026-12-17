// LAB.1 gun on a phone (lab1/features/gun.js). Phone profile (iPhone 13, 390x844, touch), the fork as shipped, one browser. Run: node tests/run.mjs --only=lab1
// A short tap anywhere fires, a drag does not, no FIRE button, one small DROP button in the RUN row (left of RUN, same style), and the held gun sits in the lower right,
// clear of every button, in portrait and in landscape. Pictures in LAB1_SHOTS (default tests/.out/lab1-phone). Headless Chromium, not Safari on a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.LAB1_SHOTS || path.join(root, 'tests/.out/lab1-phone');
fs.mkdirSync(SHOTS, { recursive: true });
let srv, env, page, cdp;
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const ev = (f, a) => page.evaluate(f, a);
const T = (name, fn) => test(`lab1-phone: ${name}`, { timeout: 2_400_000 }, fn);
const shot = async n => { const b = await page.screenshot(); fs.writeFileSync(path.join(SHOTS, n + '.png'), b); return b; };
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
// a software-drawn frame takes seconds here: hold frames back while a touch is sent so its timing is a phone's
const heldFrames = async fn => {
  await page.evaluate(() => { window.__rafQ = []; window.__raf0 = window.requestAnimationFrame; window.requestAnimationFrame = cb => (window.__rafQ.push(cb), 0); });
  await page.waitForTimeout(6000);
  try { return await fn(); } finally { await page.evaluate(() => { window.requestAnimationFrame = window.__raf0; for (const cb of window.__rafQ.splice(0)) window.__raf0(cb); }); }
};
const shots = () => ev(() => window.LAB1.gun.shots);
const centre = sel => ev(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
const tapAt = (x, y) => heldFrames(async () => { await touch('touchStart', x, y); await page.waitForTimeout(60); await touch('touchEnd'); await page.waitForTimeout(150); });
// every control a visitor can press or must see on a phone that is shown right now, as rectangles
const controls = () => ev(() => {
  const out = [], add = (n, e) => { if (!e) return; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); if (cs.display !== 'none' && cs.visibility !== 'hidden' && !e.hidden && r.width && r.height) out.push({ n, l: r.left, t: r.top, r: r.right, b: r.bottom }); };
  document.querySelectorAll('#tgls button').forEach(b => add('tgls:' + b.textContent, b));
  add('stick', document.getElementById('stick')); add('pick', document.getElementById('lab1-pick'));
  document.querySelectorAll('#topr > *, #bar .chip').forEach(e => add('hud:' + e.id, e));
  const c = document.getElementById('clue'); if (c && c.classList.contains('show')) add('clue', c);
  return out;
});
async function noOverlap(label) {
  const g = await ev(() => window.LAB1.gunApi.heldRect()), W = await ev(() => [innerWidth, innerHeight]);
  assert.ok(g && g.w > 40, label + ': no gun rectangle ' + JSON.stringify(g));
  const hit = (await controls()).filter(c => c.l < g.r && c.r > g.l && c.t < g.b && c.b > g.t);
  console.log(`NOTE [lab1-phone] ${label}: gun ${g.l.toFixed(0)},${g.t.toFixed(0)} to ${g.r.toFixed(0)},${g.b.toFixed(0)} of ${W[0]}x${W[1]}; controls ${JSON.stringify((await controls()).map(c => c.n))}`);
  assert.deepEqual(hit.map(c => c.n), [], label + ': the gun is under or over a control');
  assert.ok(g.r <= W[0] + 1 && g.b <= W[1] + 1 && g.l >= 0, label + ': the gun runs off the screen ' + JSON.stringify(g));
  assert.ok(g.l > W[0] * 0.3 && g.t > W[1] * 0.3, label + ': the gun is not in the lower right ' + JSON.stringify(g));
  assert.ok(g.w >= W[0] * 0.25, label + ': the gun is too small to read: ' + g.w.toFixed(0) + ' px of ' + W[0]);
}

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab1/index.html?mute=1', mobile: true, hook: true, films: false, label: 'lab1-phone' });
  page = env.page; cdp = await page.context().newCDPSession(page);
});
test.after(async () => { await env?.browser.close().catch(() => {}); await srv?.close(); });

T('Enter, walk toward the desert door, the gun is there, tap PICK UP', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 1_800_000, polling: 1000 });
  await page.tap('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 300_000 });
  await frames(5);
  const spot = await ev(() => { for (let z = 3; z <= 10; z += 0.5) if (window.__gallery.canStand(4.9, z)) return [4.9, z]; return null; });
  await ev(([x, z]) => window.__gallery.setPose(x, z, -1.5, 0), spot);
  await page.waitForFunction(() => window.LAB1.gun.state === 'ready' || window.LAB1.gun.state === 'failed', null, { timeout: 1_200_000, polling: 1000 });
  assert.equal(await ev(() => window.LAB1.gun.state), 'ready', await ev(() => window.LAB1.gun.error));
  await ev(() => window.__gallery.setPose(9.3, 5.9, -1.2, 0));
  const a = await ev(() => window.LAB1.gunApi.at());
  await ev(([x, z, tx, ty, tz]) => window.__gallery.setPose(x, z, Math.atan2(-(tx - x), -(tz - z)), Math.atan2(ty - 1.65, Math.hypot(tx - x, tz - z))), [9.3, 5.9, a.x, a.y, a.z]);
  await page.waitForSelector('#lab1-pick', { state: 'visible', timeout: 60_000 });
  await page.tap('#lab1-pick');
  await page.waitForFunction(() => window.LAB1.gun.state === 'held', null, { timeout: 60_000, polling: 250 });
  await ev(() => window.__gallery.setPose(9.3, 5.9, -1.2, 0));
  await frames(10);
});

T('no FIRE button; one DROP button in the RUN row, to the left of RUN, in RUN\'s style; the hint is a toast that is gone after 3 s', async () => {
  const r = await ev(() => {
    const row = [...document.querySelectorAll('#tgls button')], names = row.map(b => b.textContent.trim().toLowerCase()), d = document.getElementById('lab1-drop'), run = row.find(b => /run/i.test(b.textContent));
    const st = e => { const c = getComputedStyle(e); return { h: c.height, b: c.borderTopColor, f: c.fontSize, ff: c.fontFamily, ls: c.letterSpacing, bg: c.backgroundColor, color: c.color }; };
    const fire = [...document.querySelectorAll('button')].filter(b => /^fire$/i.test(b.textContent.trim()) && getComputedStyle(b).display !== 'none').length;
    return { names, fire, drop: d && { shown: getComputedStyle(d).display !== 'none', st: st(d), left: d.getBoundingClientRect().right <= run.getBoundingClientRect().left }, run: st(run), toast: document.getElementById('toast').textContent, toastOn: document.getElementById('toast').classList.contains('show') };
  });
  assert.equal(r.fire, 0, 'a FIRE button is still shown'); assert.deepEqual(r.names, ['drop', 'run']);
  assert.ok(r.drop.shown && r.drop.left, 'DROP is not shown to the left of RUN: ' + JSON.stringify(r.drop));
  for (const k of ['h', 'b', 'f', 'ff', 'ls']) assert.equal(r.drop.st[k], r.run[k], 'DROP differs from RUN in ' + k);
  assert.equal(r.toast, 'Tap to fire'); 
  await page.waitForFunction(() => !document.getElementById('toast').classList.contains('show'), null, { timeout: 15_000, polling: 250 });
});

T('portrait: the held gun is in the lower right, clear of every control, large enough to read', async () => {
  await noOverlap('portrait'); await shot('phone-portrait-held');
  await ev(() => window.LAB1.gunApi.flashHold(true)); await ev(() => window.LAB1.gunApi.fire()); await frames(3);
  await shot('phone-portrait-firing'); await ev(() => window.LAB1.gunApi.flashHold(false)); await page.waitForTimeout(600);
});

T('a short tap fires once; a drag does not; a tap on RUN or the joystick does not', async () => {
  const s0 = await shots();
  await tapAt(200, 300);
  assert.equal(await shots() - s0, 1, 'a short tap did not fire exactly once');
  await page.waitForTimeout(400);
  const s1 = await shots();
  await heldFrames(async () => { await touch('touchStart', 200, 300); for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 300 + i * 8, id: 1 }] }); await touch('touchEnd'); await page.waitForTimeout(150); });
  assert.equal(await shots(), s1, 'a drag fired');
  const [rx, ry] = await centre('#tgls button:last-child'); const runBefore = await ev(() => window.__T('__runOn'));
  await tapAt(rx, ry); assert.equal(await shots(), s1, 'a tap on RUN fired: ' + await ev(() => window.LAB1.gun.lastTap) + ' at ' + rx + ',' + ry); 
  if (await ev(() => window.__T('__runOn')) !== runBefore) await tapAt(rx, ry);                       // put RUN back
  const [sx, sy] = await centre('#stick'); await tapAt(sx, sy); assert.equal(await shots(), s1, 'a tap on the joystick fired');
});

T('landscape: the held gun is in the lower right, clear of every control; firing', async () => {
  await page.setViewportSize({ width: 844, height: 390 }); await frames(14);
  await noOverlap('landscape'); await shot('phone-landscape-held');
  await ev(() => window.LAB1.gunApi.flashHold(true)); await ev(() => window.LAB1.gunApi.fire()); await frames(3);
  await shot('phone-landscape-firing'); await ev(() => window.LAB1.gunApi.flashHold(false)); await page.waitForTimeout(600);
  await page.setViewportSize({ width: 390, height: 844 }); await frames(10);
});

T('DROP puts the gun down and hides the button', async () => {
  const [dx, dy] = await centre('#lab1-drop');
  await tapAt(dx, dy);
  await page.waitForFunction(() => !window.LAB1.gun.dropping && window.LAB1.gun.state === 'ready', null, { timeout: 60_000, polling: 250 });
  const r = await ev(() => ({ where: window.LAB1.gun.where, shown: getComputedStyle(document.getElementById('lab1-drop')).display !== 'none' }));
  assert.ok(r.where === 'floor' || r.where === 'rest', JSON.stringify(r)); assert.equal(r.shown, false, 'DROP is still shown');
  assert.deepEqual(env.log.pageErrors, [], 'page errors');
});
