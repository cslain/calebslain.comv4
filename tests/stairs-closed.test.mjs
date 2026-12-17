// The stairs behind the train's lock door are a closed wooden stairwell: wooden walls, a wooden ceiling, the room with the table at the foot.
// Dec 17, Slain, Safari on his Mac (build af9bb21): "BIG GLITCH WALKING DOWN STAIRS". Standing on the stairs (x 3.9, z -21.2) looking down them,
// the walls were wood but everything over the stairs was a black star field with streaking glyphs and two bright green bars. That was the old
// black-space stairwell's ceiling: a window, nearly as wide as the stairwell, into the door's own depth picture, with a green border. The earlier
// test (phone-stair-walls) looked only at the two side walls and at the star walls' own switch, so it passed with the ceiling still black.
// Fixed in lab/worx/doors.js: with "stairWalls": "wood" none of the black-space pieces is in the scene at any time and the ceiling is panelling.
//
// One page load per profile (computer 1440 by 900, phone), fresh storage, in a visitor's order: load, Enter, to the door, solve the pad, the door
// plays its opening. Then:
//   1. none of the black-space pieces (star walls, stringer boards and green lines, ceiling window, its border, the strands) is in the scene:
//      before the door opens, after the pad opened it, after it is closed again, after unlock() opened it
//   2. from ten spots down the stairs and in the room, rays in every direction (1,152 a spot): none meets a black-space piece, none meets nothing,
//      none ends outside the stairwell, the room at its foot, or the train seen through the doorway
//   3. pictures from seven spots looking down, up, left, right and back: over the cells that are wall, ceiling or step (the door leaf, the train
//      through the doorway and the room are left out) nearly all are wood coloured (more red than green) and almost none neon green. Pictures in
//      which the open door leaf itself takes more than 2% are not judged by colour (its glow spills on the wood). The picture check is what
//      catches a hole that the rays cannot see (a surface the shader drops).
// Both ways of opening (the solved pad, and unlock()) are checked in the same visit. Progress is printed with the seconds since the start.
// Headless Chromium with software rendering, not Safari. STAIRS_PROFILES=computer|phone runs one; STAIRS_SHOTS=<folder> moves the pictures.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
import { SURVEY, VIEWGRID, CELLS, judge, judgeView, VOID_KEYS } from './lib/stairs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(root, process.env.STAIRS_SHOTS || 'tests/.out/stairs-closed');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [VW, VH] = (process.env.STAIRS_VIEWPORT || '1440x900').split('x').map(Number);
const COLD_MAX = +process.env.STAIRS_COLD_MAX || 0.08, NEON_MAX = +process.env.STAIRS_NEON_MAX || 0.01, DOOR_SKIP = 0.02;   // set against the pictures of Dec 17, see tests/README.md
const SPOTS = [1.3, 1.6, 1.9, 2.4, 2.9, 3.4, 3.9, 4.4, 4.9, 5.25, 5.8, 6.6];   // x down the stairs (they run from 1.65 to 5.29), then the room
const SHOT_X = [1.3, 1.9, 2.5, 3.1, 3.9, 4.6, 5.25];
const D = -Math.PI / 2, U = Math.PI / 2;
const LOOKS = { down: [D, -0.45], up: [D, 0.6], left: [0, 0], right: [Math.PI, 0], back: [U, 0.3] };
const COLS = 48, ROWS = 30;

async function visit(profile) {
  const mobile = profile === 'phone', T0 = Date.now(), say = m => console.log(`  [stairs-closed ${profile} ${Math.round((Date.now() - T0) / 1000)} s] ${m}`);
  const srv = await startServer({ root, port: 0 });
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?mute=1', mobile, dpr: +process.env.STAIRS_DPR || 0, hook: true, films: false, lock: false, label: 'stairs-closed-' + profile });
  const { page, log } = env, res = { profile, parts: {}, surveys: {}, views: {}, pageErrors: log.pageErrors };
  const parts = async when => { const p = await page.evaluate(keys => { const S = window.__STAIRPARTS, sc = window.__WXG.ft.scene; if (!S) return null; const inS = o => { for (let p = o; p; p = p.parent) if (p === sc) return true; return false };
      return keys.flatMap(k => [].concat(S[k] || []).map((m, i) => m && inS(m) ? k + i : null)).filter(Boolean) }, VOID_KEYS); res.parts[when] = p; say(`${when}: black-space pieces in the scene: ${p ? JSON.stringify(p) : 'no __STAIRPARTS'}`); };
  const frames = n => page.evaluate(n => new Promise(r => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f) }), n);
  const survey = async name => { const sv = await page.evaluate(`(${SURVEY})(${JSON.stringify(SPOTS)})`); fs.writeFileSync(path.join(OUT, `${profile}-${name}-survey.json`), JSON.stringify(sv)); res.surveys[name] = judge(sv); say(`rays, ${name}: ${JSON.stringify(res.surveys[name])}`); };
  const helper = await env.ctx.newPage();
  const view = async (name, x, yaw, pitch) => { await page.evaluate(a => window.__gallery.setPose(...a), [x, -21.2, yaw, pitch]); await frames(4); await sleep(1500);
    const png = await page.screenshot({ path: path.join(OUT, `${profile}-${name}.png`) }); const grid = await page.evaluate(`(${VIEWGRID})([${COLS}, ${ROWS}])`);
    const cells = await helper.evaluate(`(${CELLS})(${JSON.stringify([png.toString('base64'), COLS, ROWS])})`); res.views[name] = judgeView(grid, cells); fs.writeFileSync(path.join(OUT, `${profile}-${name}.txt`), grid.join('\n')); say(`picture ${name}: ${JSON.stringify(res.views[name])}`); };
  const hideHud = () => page.evaluate(() => { for (const e of document.body.children) if (e.tagName !== 'CANVAS' && e.tagName !== 'SCRIPT' && !(e.querySelector && e.querySelector('canvas'))) e.style.visibility = 'hidden' });
  const atDoor = () => page.evaluate(() => window.__gallery.setPose(0, -19.2, -0.398, 0));
  const opened = async how => { await page.waitForFunction(() => window.__WXOPEN > 0.99, null, { timeout: 1200_000, polling: 1000 }); await sleep(4000); say('the door is open (' + how + ')'); };
  try {
    if (!mobile) await page.setViewportSize({ width: VW, height: VH });
    await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 2400_000, polling: 1000 }); say('gallery ready');
    if (mobile) await page.tap('#enter'); else await page.click('#enter');
    await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 300_000 }); say('entered');
    await atDoor();
    await page.waitForFunction(() => !!window.__WX && !!window.__WX.rt && !!window.__WXH && typeof window.__wxWarmMs === 'number', null, { timeout: 2400_000, polling: 1000 }); say('door module started and warmed');
    await sleep(4000);
    res.level = await page.evaluate(() => window.__WX.stairWalls); res.openAtStart = await page.evaluate(() => window.__WXOPEN || 0);
    await parts('closed, before opening');
    // the visitor's way: the pad, its rings set to the code, then its ENTER
    await page.evaluate(() => window.__wxPad()); await sleep(3500);
    await page.evaluate(() => window.__padSet()); await sleep(800);
    if (!mobile) { await page.keyboard.press('Enter'); await sleep(2500); }
    if (!(await page.evaluate(() => window.__padState().result))) { await page.evaluate(() => window.__padSolve()); say('pad: solved by the test hook'); } else say('pad: solved with the Return key');
    await sleep(4500);
    await page.evaluate(() => { const c = document.querySelector('canvas[style*="object-fit"]'); c && c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 5, clientY: 5, bubbles: true })); });
    await opened('pad'); await parts('open, by the pad'); res.walls = await page.evaluate(() => window.__STAIRWALLS && window.__STAIRWALLS());
    await survey('pad');
    await hideHud();
    for (const x of SHOT_X) for (const [k, [yaw, pitch]] of Object.entries(LOOKS)) await view(`pad-x${x}-${k}`, x, yaw, pitch);
    // closed again, then opened the other way
    await atDoor(); await page.evaluate(() => window.__WXG.ft.setDoor(false));
    await page.waitForFunction(() => (window.__WXOPEN || 0) < 0.01, null, { timeout: 600_000, polling: 1000 }).catch(() => say('the door did not report closed')); await sleep(3000);
    res.reclosed = await page.evaluate(() => window.__WXOPEN || 0); await parts('closed again');
    await page.evaluate(() => window.__WXH.unlock()); await opened('unlock'); await parts('open, by unlock()');
    await survey('unlock'); await hideHud();
    for (const [k, [yaw, pitch]] of Object.entries(LOOKS)) await view(`unlock-x3.9-${k}`, 3.9, yaw, pitch);
  } finally { fs.writeFileSync(path.join(OUT, profile + '.json'), JSON.stringify(res, null, 1)); await env.browser.close(); await srv.close(); say('browser closed'); }
  return res;
}

for (const profile of (process.env.STAIRS_PROFILES || 'computer,phone').split(',')) {
  test(`stairs-closed: ${profile}: the stairwell is closed wood, with no star field, streaks or green bars, however the door was opened`, { timeout: 4 * 3600_000 }, async () => {
    const r = await visit(profile), bad = [];
    assert.equal(r.level, 'wood', 'the level in use is not wood (levels.json says "stairWalls": "wood")');
    assert.ok(r.openAtStart < 0.01, 'the door was open on a fresh load');
    for (const when of ['closed, before opening', 'open, by the pad', 'closed again', 'open, by unlock()']) {
      assert.ok(Array.isArray(r.parts[when]), `${when}: window.__STAIRPARTS is missing (not reached, or the door module did not build the stairwell)`);
      if (r.parts[when].length) bad.push(`${when}: black-space pieces are in the scene: ${r.parts[when].join(', ')}`);
    }
    assert.equal(r.walls && r.walls.mat, 'shell', 'the stair walls are not the panelling');
    for (const how of ['pad', 'unlock']) { const s = r.surveys[how]; assert.ok(s, `no ray survey after ${how}`);
      if (s.cannotStand.length) bad.push(`${how}: cannot stand at x ${s.cannotStand.join(', ')}`);
      if (s.voidRays) bad.push(`${how}: ${s.voidRays} of ${s.rays} rays meet a black-space piece`);
      if (s.open) bad.push(`${how}: ${s.open} rays meet nothing at all`);
      if (s.out) bad.push(`${how}: ${s.out} rays end outside the stairwell and its room`);
      if (s.voidRays || s.open || s.out) bad.push('  ' + s.examples.join('; ')); }
    const names = Object.keys(r.views); assert.ok(names.length >= 40, `only ${names.length} pictures were taken`);
    for (const n of names) { const v = r.views[n];
      if (v.V) bad.push(`${n}: a black-space piece is the first surface under ${v.V} cells of the picture`);
      if (v.open) bad.push(`${n}: nothing under ${v.open} cells of the picture`);
      if (v.doorShare > DOOR_SKIP) continue;   // the open door leaf is in the picture: its glow spills on the wood beside it
      if (v.cold > COLD_MAX) bad.push(`${n}: ${(v.cold * 100).toFixed(1)}% of the wall, ceiling and step cells are not wood coloured (limit ${COLD_MAX * 100}%)`);
      if (v.neon > NEON_MAX) bad.push(`${n}: ${(v.neon * 100).toFixed(1)}% of the wall, ceiling and step cells are neon green (limit ${NEON_MAX * 100}%)`); }
    assert.deepEqual(bad, [], 'the stairwell is not closed wood:\n' + bad.join('\n'));
    assert.deepEqual(r.pageErrors, []);
  });
}
