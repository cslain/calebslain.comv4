// Dec 17: a normal visit starts in the hall looking diagonally (arch to the train on the left, the theatre curtains on the right),
// not straight down the train. Lab only (lab/index.html). One browser, computer profile, drag mode (the pointer lock is refused).
//   1. after Enter the player is at the new start pose (x -4.5, z 11.5, yaw -0.52, pitch 0.15, small margin) and can stand there
//   2. the view is not down the train: the train entrance (x 0, z -20) is well to the left of the screen centre (bearing 0.38 rad left)
//   3. ?at=hall uses the same pose (static check of the page's ?at= table, then the page's own setPose call)
// START_VIEW_SHOTS=<folder> saves a picture after Enter (a phone-shaped one with START_VIEW_PHONE=1).
// Headless Chromium with software rendering, not Safari: a pass means "works in headless Chrome".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';

process.env.TEST_DPR ||= '0.5';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LAB_REF = labFromRef(root, process.env.TEST_LAB_REF);
const START = { x: -4.5, z: 11.5, yaw: -.52, pitch: .15 };
const MARGIN = .05;
let srv, E;
test.before(async () => { srv = await startServer({ root, port: +process.env.PORT || 0, overlay: LAB_REF }); });
test.after(async () => { await E?.browser.close().catch(() => {}); await srv?.close(); });

const t = (name, fn) => test(`start-view: ${name}`, { timeout: 900_000 }, fn);

t('the page table: ?at=hall is the start pose, and the start pose is in the page', () => {
  const html = fs.readFileSync(path.join(root, 'lab/index.html'), 'utf8');
  const m = /var __AT=\{hall:\[([-\d.,]+)\]/.exec(html);
  assert.ok(m, 'the ?at= table has no hall entry');
  const [x, z, yaw, pitch] = m[1].split(',').map(Number);
  assert.deepEqual([x, z, yaw, pitch], [START.x, START.z, START.yaw, START.pitch]);
  assert.ok(html.includes(`sr={x:${START.x},z:${START.z},yaw:${String(START.yaw).replace('0.', '.')},pitch:${String(START.pitch).replace('0.', '.')}}`), 'the spawn pose in the page is not the start pose');
  assert.ok(html.includes('setPose(a[0],a[1],a[2],a[3]||0)'), '?at= does not pass the pitch on');
});

t('after Enter the visitor stands at the start pose and the train is off to the left', async () => {
  const phone = process.env.START_VIEW_PHONE === '1';
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?mute=1', hook: true, films: false, lock: false, label: 'start-view' });
  E = env;
  if (phone) await env.page.setViewportSize({ width: 390, height: 693 });
  await env.page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  await env.page.click('#enter');
  await env.page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await env.page.evaluate(() => new Promise(r => { let i = 0; const f = () => ++i >= 6 ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }));
  const p = await env.page.evaluate(() => window.__T('({x:et.x,z:et.z,yaw:et.yaw,pitch:et.pitch})'));
  for (const k of ['x', 'z', 'yaw', 'pitch']) assert.ok(Math.abs(p[k] - START[k]) <= MARGIN, `${k} is ${p[k]}, expected ${START[k]} within ${MARGIN}`);
  assert.equal(await env.page.evaluate(([x, z]) => window.__gallery.canStand(x, z), [START.x, START.z]), true, 'cannot stand at the start pose');
  // bearing of the train entrance from the visitor, relative to the way they face (yaw 0 faces -z, negative yaw turns right)
  const rel = Math.atan2(0 - p.x, -(-20 - p.z)) + p.yaw;
  assert.ok(rel < -.15, `the train entrance is ${rel.toFixed(2)} rad from the screen centre (left is negative); it must be well to the left`);
  if (process.env.START_VIEW_SHOTS) {
    fs.mkdirSync(process.env.START_VIEW_SHOTS, { recursive: true });
    await env.page.screenshot({ path: path.join(process.env.START_VIEW_SHOTS, phone ? 'start-phone.png' : 'start-wide.png') });
  }
});
