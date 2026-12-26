// Full tier. One page load per target, many checks against it, in order.
//   TARGET=live|lab|phone  (set by tests/run.mjs)
// Each step relies on the ones before it (enter first, then walk, then click), like a visitor.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage, VIEWPORT } from './lib/page.mjs';
import { labFromRef } from './lib/labref.mjs';
import { BUDGET_MB } from './lib/budget.mjs';
import { analyse, difference, looksDrawn } from './lib/pixels.mjs';
import { measureTiebacks } from './lib/curtain.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = process.env.TARGET || 'live';
const PHONE = TARGET === 'phone';
const LAB = TARGET === 'lab';
// The lab runs as two groups, each with its own browser: 'core' (films refused, so none is decoded: the memory-heavy part of
// the page is not what those checks are about) and 'films' (films play: hall films pause under a project page and in a hidden tab,
// advertising cards get a late film). Live and phone are core only.
const GROUP = process.env.GROUP === 'films' ? 'films' : 'core';
const CORE = GROUP === 'core', FILMS = GROUP === 'films';
const LABEL = TARGET + (FILMS ? ' films' : '');
// TEST_LAB_REF=<commit>: serve the lab as it was at that commit. Checks for lab features added since are then skipped (and said so).
const LAB_REF = LAB ? labFromRef(root, process.env.TEST_LAB_REF) : null;
const URL_PATH = (TARGET === 'lab' ? 'lab/index.html' : 'index.html') + (process.env.TEST_QUERY || '');   // TEST_QUERY='?prep=0': the lab without the warm-up, which needs about 2 GB less at Enter in software rendering
const OUT = path.join(root, 'tests/.out', TARGET + (FILMS ? '-films' : ''));
const SLOW = 300_000;          // lab frames are slow in software rendering
const READY_TIMEOUT = 600_000;
fs.mkdirSync(OUT, { recursive: true });

let srv, env, page, log, shotNo = 0;
const shot = async name => {
  const buf = await page.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, '0')}-${name}.png`) });
  return buf;
};
const frames = n => page.evaluate(n => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const where = () => page.evaluate(() => window.__gallery.where());
const pose = async (x, z, yaw, pitch = 0) => {
  await page.evaluate(a => window.__gallery.setPose(...a), [x, z, yaw, pitch]);
  await frames(3); await page.waitForTimeout(800);
};
// Turn on the spot until the aim lands on something clickable; returns its title.
const aimAt = async pred => {
  for (let k = 0; k < 24; k++) {
    const w = await where();
    await page.evaluate(([x, z, yaw]) => window.__gallery.setPose(x, z, yaw, 0), [w.x, w.z, k / 24 * Math.PI * 2]);
    const f = await page.evaluate(() => window.__gallery.focus());
    if (f && pred(f)) return f;
  }
  return null;
};
const visible = sel => page.evaluate(s => { const e = document.querySelector(s); if (!e || e.hidden) return false; const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && e.getBoundingClientRect().width > 0; }, sel);
const errorsNow = () => log.pageErrors.length;

test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0, overlay: LAB_REF });
  if (LAB_REF) console.log(`NOTE [${LABEL}] lab folder served from commit ${LAB_REF.short} (TEST_LAB_REF)`);
  env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: URL_PATH, mobile: PHONE, hook: TARGET === 'lab', trackMedia: FILMS, label: LABEL,
    films: FILMS, lock: process.env.TEST_POINTER_LOCK !== '0',
    hold: FILMS ? /\/media\/adv\/[^?#]*\.mp4/ : null });   // films group: every video the page plays is noted; the advertising films wait for the portfolio test (a slow line)
  ({ page, log } = env);
});
test.after(async () => {
  const noise = [...new Set([...log.console, ...log.failed.map(f => 'request failed: ' + f)])];
  console.log(`NOTE [${TARGET}] console/network noise (not failures): ${noise.length}\n  ` + noise.slice(0, 12).join('\n  '));
  fs.writeFileSync(path.join(OUT, 'console.txt'), noise.join('\n'));
  env.mem.mark('end');
  const m = env.mem;
  fs.writeFileSync(path.join(root, 'tests/.out', `memory-${LABEL.replace(' ', '-')}.json`), JSON.stringify({ label: LABEL, labRef: LAB_REF && LAB_REF.short, budgetMB: BUDGET_MB[LABEL], peakPssMB: m.overallPss, peakRssMB: m.overall && m.overall.peak, peakBy: m.overall && m.overall.peakBy, steps: m.steps }, null, 1));
  console.log(`NOTE [${LABEL}] memory: peak ${m.overallPss} MB held (${m.overall && m.overall.peak} MB resident, by process ${JSON.stringify(m.overall && m.overall.peakBy)})`);
  m.stop(); await env.browser.close(); await srv.close();
});

// Each test closes a memory step: the peak held by the browser while it ran (tests/lib/mem.mjs).
const T = (name, fn, timeout = SLOW) => test(`${LABEL}: ${name}`, { timeout }, async () => { try { return await fn(); } finally { env && env.mem && env.mem.mark(name); } });
// Core-group checks only (films refused). The films group runs only what needs films.
const TC = (name, fn, timeout) => CORE && T(name, fn, timeout);
// Lab fixes not yet on the live page. With TEST_LAB_REF (an older lab), the ones whose fix is newer than that lab are left out.
const TF = (name, fn, timeout) => TL(name, fn, timeout, { needsNewLab: true, group: 'films' });   // films group, newer than the oldest lab we test against
const TLN = (name, fn, timeout) => TL(name, fn, timeout, { needsNewLab: true });                    // core group, same
const TL = (name, fn, timeout, { needsNewLab = false, group = 'core' } = {}) => {
  if (!LAB || (group === 'films') !== FILMS) return;
  if (needsNewLab && LAB_REF) return void test(`${LABEL}: ${name}`, { skip: `lab at ${LAB_REF.short} predates this feature` }, () => {});
  return T(name, fn, timeout);
};
// Videos playing now: the hall films, and every other video the page has played (the sphere film aside).
const playing = () => page.evaluate(() => {
  let sph = null; try { sph = window.__gallery.sphereVideo(); } catch {}
  const hall = window.__gallery.films().filter(f => !f.paused).length;
  const other = [...(window.__media || [])].filter(v => !v.paused && v !== sph && !v.closest?.('[aria-hidden]')).length;
  return { hall, other };
});

T('loads: data request answers 200 and the gallery becomes ready', async () => {
  await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: READY_TIMEOUT, polling: 1000 });
  assert.equal(log.dataStatus, 200, 'data/gallery2.json status');
  const msg = await page.evaluate(() => document.getElementById('loadmsg').textContent);
  assert.ok(!/could not be loaded/i.test(msg), 'loader shows: ' + msg);
  assert.equal(await visible('#loader'), false, 'loading screen is still up');
}, READY_TIMEOUT + 30_000);

T('loads: no uncaught page errors so far', () => assert.deepEqual(log.pageErrors, []));

T('loads: every local file the page asked for exists (no 404)', () => assert.deepEqual(log.badStatus, []));

T('intro card shows with its buttons ready', async () => {
  assert.ok(await visible('#intro'), 'intro card not visible');
  for (const id of ['enter', 'jump']) {
    assert.ok(await visible('#' + id), `#${id} not visible`);
    assert.equal(await page.evaluate(id => document.getElementById(id).disabled, id), false, `#${id} is still disabled`);
  }
  const txt = await page.evaluate(() => document.getElementById('enter').textContent);
  assert.match(txt, PHONE ? /TAP/i : /ENTER/i);
  await shot('intro');
});

T('clicking the real Enter button enters the gallery', async () => {
  if (PHONE) await page.tap('#enter'); else await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 60_000 });
  assert.equal(await visible('#intro'), false, 'intro card is still showing');
  assert.equal(await visible('#hud'), true, 'on-screen controls did not appear');

  const lock = await page.evaluate(() => !!document.pointerLockElement);
  console.log(`NOTE [${TARGET}] pointer lock after Enter click: ${lock}`);
  await frames(5);
  await page.waitForTimeout(8000);   // the page keeps building things for a few seconds after Enter; the memory budget below counts them
  await shot('entered');
});

// The size of the browser at Enter, from /proc (tests/lib/mem.mjs). A jump here is the page getting heavier (the Dec 16 lab
// pages that crashed phones did this), and it is what used to show up as "Target crashed" when the machine ran out of memory.
const fmt = r => `${r.peakPssMB} MB held, ${r.peakMB} MB resident; at the peak ${Object.entries(r.peakBy).map(([k, v]) => `${k} ${v}`).join(', ')}`;
T('memory: the browser stays under its budget at Enter', () => {
  const row = env.mem.steps.find(r => /real Enter button/.test(r.name));
  assert.ok(row, 'no memory reading for the Enter step (did Enter fail?)');
  const b = BUDGET_MB[LABEL];
  console.log(`NOTE [${LABEL}] memory at Enter: ${fmt(row)}; budget ${b.enter} MB`);
  assert.ok(row.peakPssMB <= b.enter, `at Enter the browser held ${row.peakPssMB} MB, over the ${b.enter} MB budget for ${LABEL} (${fmt(row)}). The page got heavier at Enter: this is a page problem, not a test problem. Budgets: tests/lib/budget.mjs.`);
});

// Portfolio view opened before the advertising films have arrived used to leave those cards blank for the visit.
TF('portfolio: advertising cards get their film when it arrives after the card was shown', async () => {
  try { await portfolioCheck(); } finally { await env.release(); }   // never leave the films held back
});
async function portfolioCheck() {
  await page.evaluate(() => window.__gallery.cat('open'));
  await page.waitForFunction(() => !document.getElementById('cat').hidden, null, { timeout: 30_000 });
  await page.click('#catbody .cattabs button[data-g="Advertising"]');
  const sel = '#catbody .catgrid[data-g="Advertising"] video';
  const n = await page.evaluate(async sel => {
    const vs = [...document.querySelectorAll(sel)];
    for (const v of vs) { v.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 300)); }
    return vs.length;
  }, sel);
  const asked = await page.evaluate(sel => [...document.querySelectorAll(sel)].filter(v => v.dataset.asked).length, sel);
  console.log(`NOTE [${TARGET}] advertising cards: ${n}, shown while their films were held back: ${asked}, held requests: ${env.held.length}`);
  const heldN = env.held.length;
  await env.release();
  assert.ok(heldN > 0, 'no advertising film was held back, so this did not play a slow line');
  assert.ok(n > 0 && asked > 0, 'no advertising card was shown');
  const filled = async () => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(v => v.dataset.asked && v.src.startsWith('blob:')).length, sel);
  const t0 = Date.now();
  while (Date.now() - t0 < 60_000 && (await filled()) < asked) await page.waitForTimeout(1000);
  const got = await filled();
  console.log(`NOTE [${TARGET}] cards shown early that have their film after it arrived: ${got} of ${asked}`);
  await shot('portfolio-adv');
  await page.evaluate(() => window.__gallery.cat('close'));
  await page.waitForFunction(() => document.getElementById('cat').hidden, null, { timeout: 30_000 });
  assert.equal(got, asked, `${asked - got} advertising cards stayed blank`);
}

if (PHONE) {
  T('the picture is drawn after tapping in', async () => {
    const a = await analyse(page, await shot('phone-view'));
    assert.ok(looksDrawn(a), 'flat picture ' + JSON.stringify(a));
  });
  T('no uncaught page errors', () => assert.deepEqual(log.pageErrors, []));
} else {
  TC('the 3D picture is drawn at spawn (not one flat colour)', async () => {
    const a = await analyse(page, await shot('spawn'));
    assert.ok(looksDrawn(a), 'flat picture ' + JSON.stringify(a));
  });

  TC('keys move the visitor: W forward, S back, arrow keys too', async () => {
    await pose(0, 5, 0);
    const moved = async key => {
      const a = await where();
      await page.keyboard.down(key); await page.waitForTimeout(1500); await page.keyboard.up(key);
      await frames(2);
      const b = await where();
      return Math.hypot(b.x - a.x, b.z - a.z);
    };
    for (const k of ['KeyW', 'KeyS', 'ArrowUp', 'ArrowLeft']) {
      const d = await moved(k);
      assert.ok(d > 0.15, `${k} moved only ${d.toFixed(3)} m`);
    }
  });

  TC('turning changes the picture', async () => {
    await pose(0, 5, 0);
    const a = await page.screenshot();
    await pose(0, 5, Math.PI / 2);
    const b = await page.screenshot();
    const d = await difference(page, a, b);
    assert.ok(d > 8, `picture barely changed after a quarter turn (${d})`);
    const f = await analyse(page, b);
    assert.ok(looksDrawn(f), 'flat picture ' + JSON.stringify(f));
  });

  TC('clicking a film painting opens its page; Close closes it', async () => {
    await pose(0, 5, 0);
    const title = await aimAt(() => true);
    assert.ok(title, 'no painting could be aimed at from the middle of the hall');
    await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2);       // real click on the reticle
    await page.waitForFunction(() => !document.getElementById('modal').hidden, null, { timeout: 30_000 });
    const t = await page.evaluate(() => document.getElementById('mtitle').textContent.trim());
    assert.ok(t.length > 0, 'project page has an empty title');
    assert.equal(t.toLowerCase(), title.toLowerCase(), 'page opened is not the painting aimed at');
    await shot('project-open');
    await page.click('#mclose');
    await page.waitForFunction(() => document.getElementById('modal').hidden, null, { timeout: 30_000 });
    assert.equal(await visible('#modal'), false);
    // After Close the view hands back to the visitor (pointer lock or the resume card is not asked here: Safari is the weak spot, see README).
    await shot('project-closed');
  });

  // The 3D picture is not drawn while a page is open, so the hall films are paused under it and carry on after Close.
  TF('hall films pause while a project page is open and play again after Close', async () => {
    await pose(0, 5, 0);
    await page.waitForFunction(() => window.__gallery.films().some(f => !f.paused), null, { timeout: 60_000, polling: 500 });
    const before = (await playing()).hall;
    const title = await aimAt(() => true);
    assert.ok(title, 'no painting to aim at');
    await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.waitForFunction(() => !document.getElementById('modal').hidden, null, { timeout: 30_000 });
    await frames(3);
    const during = (await playing()).hall;
    await page.click('#mclose');
    await page.waitForFunction(() => document.getElementById('modal').hidden, null, { timeout: 30_000 });
    await frames(2);
    const after = (await playing()).hall;
    console.log(`NOTE [${TARGET}] hall films playing: before ${before}, page open ${during}, two frames after Close ${after}`);
    assert.equal(during, 0, `${during} hall films kept playing under the open page`);
    assert.ok(after > 0, 'no hall film playing again after Close');
  });

  // A hidden tab draws nothing (and runs no frames), so the films are paused and play again when it returns.
  TF('films pause in a hidden tab and play again when it comes back', async () => {
    for (const [name, x, z, yaw] of [['hall', 0, 5, 0], ['white gallery', 0, -50, 0]]) {
      await pose(x, z, yaw);
      await page.waitForFunction(() => window.__gallery.films().some(f => !f.paused) || [...(window.__media || [])].some(v => !v.paused),
        null, { timeout: 60_000, polling: 500 });
      await page.waitForTimeout(1500);
      const before = await playing();
      // A hidden page gets no animation frames: hold them back, let the frame already asked for run, then hide.
      await page.evaluate(() => { window.__rafQ = []; window.__raf0 = window.requestAnimationFrame; window.requestAnimationFrame = cb => (window.__rafQ.push(cb), 0); });
      await page.waitForTimeout(1500);
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.waitForTimeout(1500);
      const hidden = await playing();
      await page.evaluate(() => {
        delete document.hidden; delete document.visibilityState;
        document.dispatchEvent(new Event('visibilitychange'));
        window.requestAnimationFrame = window.__raf0;
        for (const cb of window.__rafQ.splice(0)) requestAnimationFrame(cb);
      });
      await frames(2);
      const back = await playing();
      console.log(`NOTE [${TARGET}] ${name}: films playing (hall + other) before ${before.hall}+${before.other}, hidden ${hidden.hall}+${hidden.other}, back ${back.hall}+${back.other}`);
      assert.equal(hidden.hall + hidden.other, 0, `${name}: films kept playing in the hidden tab`);
      assert.ok(back.hall + back.other >= before.hall + before.other, `${name}: fewer films playing after the tab came back`);
    }
  });

  TC('clicking the About portrait opens About; Close closes it', async () => {
    // Fixed spot: the portrait hangs on the west wall of the room at z -20.2 (found by raycast, Dec 2026).
    await pose(0.3, -20.2, 0);
    const f = await aimAt(s => /about/i.test(s));
    assert.ok(f, 'the About portrait is not under the reticle at its known spot');
    await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.waitForFunction(() => !document.getElementById('about').hidden, null, { timeout: 30_000 });
    await shot('about-open');
    await page.click('#aclose');
    await page.waitForFunction(() => document.getElementById('about').hidden, null, { timeout: 30_000 });
  });

  TC('both worlds: green hall, train and white gallery each draw a picture', async () => {
    const before = errorsNow();
    const spots = [
      ['green-hall', 0, 5, Math.PI, false],
      ['train', 0, -20, 0, false],
      ['white-gallery', 0, -50, Math.PI, true],
    ];
    for (const [name, x, z, yaw, adv] of spots) {
      assert.ok(await page.evaluate(a => window.__gallery.canStand(...a), [x, z]), `${name}: cannot stand at ${x},${z}`);
      await pose(x, z, yaw);
      assert.equal((await where()).adv, adv, `${name}: wrong world`);
      const a = await analyse(page, await shot(name));
      assert.ok(looksDrawn(a), `${name}: flat picture ${JSON.stringify(a)}`);
    }
    assert.deepEqual(log.pageErrors.slice(before), [], 'page errors while visiting the worlds');
  });

  // Slain, Dec 15 (lab): looking up into the train's arch from the hall, the wall above the train's
  // door (the train's outer end wall, z -12.6) was pure black while the arch beside it was lit.
  TLN('train doorway from the hall: the wall inside the arch is lit, not black', async () => {
    await pose(-0.2, -9.6, 0, 0.42);
    const png = await shot('train-doorway');
    const m = await page.evaluate(async b64 => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
      const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const sx = img.width / 1280, sy = img.height / 720;
      const mean = (x0, y0, x1, y1) => {
        const d = g.getImageData(x0 * sx | 0, y0 * sy | 0, (x1 - x0) * sx | 0, (y1 - y0) * sy | 0).data; let s = 0;
        for (let i = 0; i < d.length; i += 4) s += .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2];
        return +(s / (d.length / 4)).toFixed(1);
      };
      // inner wall: inside the arch, above the train's door (found by raycast); arch: the lit wood either side
      return { wall: mean(580, 260, 700, 440), arch: (mean(430, 380, 470, 420) + mean(880, 330, 920, 370)) / 2 };
    }, png.toString('base64'));
    console.log(`NOTE [${TARGET}] train doorway brightness ${JSON.stringify(m)}`);
    assert.ok(m.arch > 40, 'the arch itself is not lit, so the pose is wrong ' + JSON.stringify(m));
    assert.ok(m.wall > 12 && m.wall > 0.15 * m.arch, 'the wall inside the arch is near black ' + JSON.stringify(m));
  });

  TC('clicking a painting in the white gallery opens its page too', async () => {
    await pose(0, -50, 0);
    const title = await aimAt(() => true);
    assert.ok(title, 'nothing to aim at in the white gallery');
    await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.waitForFunction(() => !document.getElementById('modal').hidden, null, { timeout: 30_000 });
    assert.ok((await page.evaluate(() => document.getElementById('mtitle').textContent.trim())).length > 0);
    await shot('adv-project-open');
    await page.click('#mclose');
    await page.waitForFunction(() => document.getElementById('modal').hidden, null, { timeout: 30_000 });
  });

  // Changing the quality level rebuilds the picture chain; the old glow buffers used to stay in graphics memory.
  TLN('rebuilding the picture chain frees the old buffers (no texture count growth)', async () => {
    await pose(0, 5, 0);
    const q = async n => { await page.evaluate(n => window.__gallery.setQuality(n), n); await frames(2); };
    const tex = () => page.evaluate(() => window.__gallery.renderer.info.memory.textures);
    await q(2); await q(1);                       // one round first, so anything made once is counted
    const a = await tex();
    for (let k = 0; k < 5; k++) { await q(2); await q(1); }
    const b = await tex();
    console.log(`NOTE [${TARGET}] textures before 5 rebuild rounds ${a}, after ${b}`);
    assert.ok(b - a <= 2, `textures grew by ${b - a} over 5 rounds of quality changes`);
    assert.equal(await page.evaluate(() => 'hzl' in window), false, 'a frame variable leaked onto window (hzl)');
  });

  T('no uncaught page errors during the whole run', () => assert.deepEqual(log.pageErrors, []));
}

// The red curtains at the oak room's doorway (east wall of the green hall) are gathered by a gold ring
// that hangs from an arm fixed to the wall, with a tassel. Once the ring tilted the wrong way and the
// arm and tassel floated away from it. Looks at the real scene: every gold part must be within 8 cm
// of the rest (one piece), the arm must reach the wall, and the ring must be snug around the cloth.
TLN('curtain tie-backs: ring, wall arm and tassel are one piece, snug on the cloth', async () => {
  const r = await page.evaluate(`(${measureTiebacks.toString()})()`);
  assert.equal(r.sides.length, 2);
  for (const s of r.sides) {
    const at = `curtain side ${s.side}: ${JSON.stringify(s)}`;
    assert.ok(s.parts >= 4, 'gold parts missing. ' + at);
    assert.deepEqual(s.detached, [], 'part floats more than 8 cm from the others. ' + at);
    assert.ok(s.wallReach >= 6.15, 'wall arm does not reach the wall (x 6.2). ' + at);
    assert.ok(s.clothWidth > 0.3, 'no cloth found at the ring. ' + at);
    const ratio = s.ringWidth / s.clothWidth;
    assert.ok(ratio > 0.9 && ratio < 1.35, `ring is ${ratio.toFixed(2)}x the cloth's width. ` + at);
    assert.equal(s.ringSpansCloth, true, 'cloth does not pass through the ring. ' + at);
  }
});

T('memory: the browser stays under its budget over the whole run', () => {
  env.mem.mark('whole run');
  const b = BUDGET_MB[LABEL];
  console.log(`NOTE [${LABEL}] memory over the whole run: peak ${env.mem.overallPss} MB held (${env.mem.overall.peak} MB resident, ${JSON.stringify(env.mem.overall.peakBy)}); budget ${b.total} MB`);
  assert.ok(env.mem.overallPss <= b.total, `the browser held ${env.mem.overallPss} MB at its peak, over the ${b.total} MB budget for ${LABEL}. Per step: ` + env.mem.steps.map(r => `${r.name.slice(0, 40)} ${r.peakPssMB}`).join('; '));
});
