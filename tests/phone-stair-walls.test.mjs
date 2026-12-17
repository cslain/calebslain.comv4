// The stairway behind the train's lock door has the train's own wood panelling for side walls (levels file: "stairWalls": "wood"), not the older
// black walls with stars and green neon edge lines. Dec 17, Slain: "why is lab.1 loading the old stairway with the star walls".
// Cause (found with a log of every fitSpace call): the door's start-up warm-up (prime) put the walls in their open state, then closed them again,
// which turns the star walls (the "void") and the green neon lines back on; opening the door later found the walls already placed as wood
// (cached), so nothing turned them off again. Fixed in lab/worx/doors.js (fitSpace sets them every time; the walls are placed again when the
// panelling is found after the door opened).
// Three orders of events, each its own browser, on the phone profile (iPhone 13 shape, touch) and the computer profile, lab page, standing on the stairs after the door is open:
//   remembered: the door was left open on an earlier visit (localStorage) and the address has ?keepdoor=1, so it is open from the first frame
//   early:      the door is unlocked as soon as the module exists, before the staged start and warm-up have finished
//   locked:     the old remembered flag is in storage but there is no ?keepdoor=1: the door starts locked, the pad works, then as late
//   late:       the visitor waits for the staged start, then solves the pad (Enter, then the solved pad) and the door plays its opening
// Each checks: the stair walls' material is the panelling (not the void's), the void and the neon lines are hidden, and a picture of the wall
// is wood coloured (warm brown) rather than black and green. Headless Chromium with software rendering, not Safari or an iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, process.env.STAIR_SHOTS || 'tests/.out/phone-stair-walls');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SY = -21.15;
// facing each stair wall from the middle of the stairs, 0.4 m away (yaw 0 and pi look along z)
const VIEWS = { wallA: [3.2, SY, 0, -0.15], wallB: [3.2, SY, Math.PI, -0.15], doorface: [0, -19.2, -0.398, 0] };   // doorface: the opened door seen from the train

async function order(name, profile) {
  const mobile = profile === 'phone';
  const srv = await startServer({ root, port: 0 });
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?at=lockdoor&mute=1' + (name === 'remembered' ? '&keepdoor=1' : ''), mobile, dpr: +process.env.STAIR_DPR || 0, hook: true, films: false, label: `stair-walls-${profile}-${name}`,
    onPage: name === 'remembered' || name === 'locked' ? p => p.addInitScript(() => { try { localStorage.setItem('slain-galleries-door-open', '1'); } catch { } }) : null });
  const { page, log } = env;
  const res = { name, profile, shots: {}, pageErrors: log.pageErrors };
  try {
    await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
    if (mobile) await page.tap('#enter'); else await page.click('#enter');
    await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
    await page.evaluate(() => window.__gallery.setPose(0, -19.2, -0.398, 0));
    await page.waitForFunction(() => !!window.__WX && !!window.__WX.rt && !!window.__WXH, null, { timeout: 600_000, polling: 500 });
    if (name === 'early') { res.warmWhenUnlocked = await page.evaluate(() => typeof window.__wxWarmMs); await page.evaluate(() => window.__WXH.unlock()); }
    await page.waitForFunction(() => typeof window.__wxWarmMs === 'number', null, { timeout: 900_000, polling: 1000 });   // staged start finished
    await sleep(6000);
    if (name === 'locked') {   // the flag is in storage but no ?keepdoor=1: the door starts locked and the pad works
      res.openAtStart = await page.evaluate(() => window.__WXOPEN || 0);
      assert.ok(res.openAtStart < 0.01, 'the door started open although only the old remembered flag was set (?keepdoor=1 is the only way to keep it)');
    }
    if (name === 'late' || name === 'locked') {
      await page.evaluate(() => window.__wxPad()); await sleep(3500);
      await page.evaluate(() => window.__padSolve()); await sleep(4500);
      await page.evaluate(() => document.querySelector('canvas[style*="object-fit"]').dispatchEvent(new PointerEvent('pointerdown', { clientX: 5, clientY: 5, bubbles: true })));
    }
    await page.waitForFunction(() => window.__WXOPEN > 0.99, null, { timeout: 600_000, polling: 1000 });
    await sleep(4000);
    res.open = await page.evaluate(() => window.__WXOPEN);
    for (const [k, v] of Object.entries(VIEWS)) {
      await page.evaluate(a => window.__gallery.setPose(...a), v); await sleep(7000);
      res.walls = await page.evaluate(() => window.__STAIRWALLS && window.__STAIRWALLS());
      const png = await page.screenshot({ path: path.join(OUT, `${profile}-${name}-${k}.png`) });
      // sample: the middle 40% of the picture, in the page itself (decode the png in a canvas)
      const pg = await env.ctx.newPage();
      res.shots[k] = await pg.evaluate(async b64 => {
        const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
        const w = im.width, h = im.height, d = x.getImageData(Math.floor(w * .3), Math.floor(h * .3), Math.floor(w * .4), Math.floor(h * .4)).data;
        let n = 0, wood = 0, neon = 0, dark = 0, r = 0, g = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) { n++; r += d[i]; g += d[i + 1]; b += d[i + 2]; const R = d[i], G = d[i + 1], B = d[i + 2];
          if (R > 18 && R > G * 1.25 && G > B * 1.1) wood++; if (G > R * 1.3 && G > B * 1.05 && G > 90) neon++; if (R + G + B < 60) dark++; }
        return { n, wood: +(wood / n).toFixed(3), neon: +(neon / n).toFixed(3), dark: +(dark / n).toFixed(3), mean: [r / n, g / n, b / n].map(Math.round) };
      }, png.toString('base64'));
      await pg.close();
      res['walls_' + k] = res.walls;
    }
  } finally { fs.writeFileSync(path.join(OUT, profile + '-' + name + '.json'), JSON.stringify(res)); await env.browser.close(); await srv.close(); }
  return res;
}

for (const profile of (process.env.STAIR_PROFILES || 'phone,computer').split(',')) for (const name of (process.env.STAIR_ORDERS || 'remembered,early,late,locked').split(',')) {
  test(`phone-stair-walls: ${profile}, ${name}: the stairway walls are the train's wood panelling, not the star walls`, { timeout: 7_200_000 }, async () => {
    const r = await order(name, profile);
    assert.ok(r.walls, 'window.__STAIRWALLS is missing (the door module did not build the stair walls)');
    assert.equal(r.walls.mat, 'shell', `the stair walls use the ${r.walls.mat} material, not the panelling`);
    assert.equal(r.walls.void, false, 'the star walls (void) are still showing');
    assert.deepEqual(r.walls.neon.filter(Boolean), [], 'green neon edge lines are still showing (' + r.walls.neon.filter(Boolean).length + ' of ' + r.walls.neon.length + ')');
    for (const [k, s] of Object.entries(r.shots)) if (k === 'doorface') assert.ok(s.neon <= NEON_MAX, `${k}: green neon or star colours show on the open door: ${JSON.stringify(s)}`); else assert.ok(s.wood >= WOOD_MIN && s.neon <= NEON_MAX, `${k}: the picture of the wall is not wood coloured: ${JSON.stringify(s)}`);
    assert.deepEqual(r.pageErrors, []);
  });
}
const WOOD_MIN = +process.env.WOOD_MIN || 0.5, NEON_MAX = +process.env.NEON_MAX || 0.05;   // calibrated against the pictures, see tests/README.md
