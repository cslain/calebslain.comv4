// Checks for fixes that were published without a test (docs/todo.md rows 8, 11, 16), computer profile, lab page at the plain
// address, nothing in storage. Headless Chromium with software drawing, not Safari.
//   row 8   a fresh browser sees the train's lock door closed and locked (the phone half is in published-phone.test.mjs)
//   row 11  the plain address shows neither the ?dbg=1 readout nor the Close test box, before or after Enter
//   row 16  the waterfall's muffle (the Ford room's through-the-wall sound) is off on the west side of the waterfall room and
//           on in the Ford room. Reads the real value the sound code stores each frame, Xo.fd, through the test hook window.__T.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { lockDoorChecks, debugBoxesShown } from './lib/published.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let srv, env, page, log;
const T = (name, fn) => test(`published-lab: ${name}`, { timeout: 900_000 }, fn);
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html', hook: true, films: false, lock: false, label: 'published-lab' });
  ({ page, log } = env);
});
test.after(async () => { await env?.browser.close(); await srv?.close(); });

T('the lab loads at the plain address and nothing is in storage', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
  assert.equal(await page.evaluate(() => location.search), '');
});

T('row 11: no ?dbg=1 readout and no Close test box on the intro card', async () => {
  assert.deepEqual(await page.evaluate(debugBoxesShown), []);
});

T('row 8: a fresh profile sees the lock door closed and locked, nothing behind it reachable', async () => {
  const r = await page.evaluate(lockDoorChecks);
  assert.equal(r.stored, null, 'storage was not empty');
  assert.equal(r.closed.reported, false, 'the door reports open');
  assert.equal(r.closed.doorCell, false, 'the doorway cell can be stood on');
  assert.equal(r.closed.reach, false, 'the room behind the door can be walked to');
  assert.equal(r.open.doorCell, true, 'control: with the door opened the doorway cell is not standable');
  assert.equal(r.open.reach, true, 'control: with the door opened the room is not reachable');
});

T('Enter works', async () => {
  await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
  await frames(3);
});

T('row 11: still no readout and no Close test box after Enter and a few seconds in the hall', async () => {
  await page.waitForTimeout(6000);
  assert.deepEqual(await page.evaluate(debugBoxesShown), []);
});

// The rule is `let fd=ys()&&oo.z>wn.zB?Bh(0,2.2,-wn.hx-oo.x):0`: in the white world, beside the main hall (z above wn.zB, -11.5 in the
// room's own coordinates) the falls grow muffled over the first 2.2 m west of the hall wall (x -7). The white gallery's world is
// shifted 43 m from the green one, so a spot is given in page coordinates (z -45 is z -2 in the room) and the room's own
// coordinates are read back from the page.
async function muffleAt(x, z) {
  await page.evaluate(a => window.__gallery.setPose(a[0], a[1], 0, 0), [x, z]);
  await page.waitForTimeout(300);
  await frames(4);
  return page.evaluate(() => ({ where: window.__gallery.where(), oo: window.__T('[oo.x,oo.z]'), zB: window.__T('wn.zB'), hx: window.__T('wn.hx'), fd: window.__T('Xo&&Xo.fd') }));
}
T('row 16: the falls are not muffled on the west side of the waterfall room, and are in the Ford room', async () => {
  const walkway = [await muffleAt(-8, -62), await muffleAt(-7.6, -60)];
  const ford = await muffleAt(-9, -45);
  console.log(`NOTE [published-lab] west walkway: ${walkway.map(w => `at ${w.where.x},${w.where.z} room z ${w.oo[1].toFixed(1)} muffle ${w.fd}`).join(' | ')}; Ford room: at ${ford.where.x},${ford.where.z} room z ${ford.oo[1].toFixed(1)} muffle ${ford.fd}`);
  for (const w of walkway) {
    assert.equal(w.where.adv, true, 'not in the white world');
    assert.ok(w.oo[0] < -wn(w) && w.oo[1] < w.zB, `not on the west side of the waterfall room (room x ${w.oo[0]}, z ${w.oo[1]})`);
    assert.equal(w.fd, 0, `the falls are muffled on the west walkway (${w.fd})`);
  }
  assert.equal(ford.where.adv, true);
  assert.ok(ford.oo[1] > ford.zB && ford.oo[0] < -ford.hx, `not in the Ford room (room x ${ford.oo[0]}, z ${ford.oo[1]})`);
  assert.ok(ford.fd > 0.5, `the falls are not muffled in the Ford room (${ford.fd})`);
  assert.deepEqual(log.pageErrors, [], 'page errors');
});
const wn = w => w.hx;
