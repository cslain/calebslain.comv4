// The lab's door module starts in steps and loads things for minutes after Enter (measured Dec 16, the lab alone: scene children 294 to 308,
// textures 202 to 299, shader programs 398 to 447 between 100 s and 200 s). Counts compared between two pages mean something only once they stop
// moving. Used by the LAB.1 "switch off equals the lab" checks (lab1-gun, lab1-camera, lab1-reflect). sample() returns what to compare, as a string.
//
// Dec 17 (lab1-reflect, "textures 277 with the switch off, 289 in the lab"): the lake outside the train window is not loaded after a number of
// seconds but after 200 drawn frames of the window's own update (`w.fr>200` in the lab's __wv). Headless software rendering draws about one
// frame a second here, so that is three minutes after Enter, and before it the texture count sat at 277 for 35 s, long enough for "two samples
// 10 s apart agree" to pass. The lake brings 12 textures (six pictures from media/alpine/, 7184x1200 and 1024x1024 and 2048x2048, and their
// small helpers) and about 5 shader programs. So settle() now waits for: the door module (window.__WX); the lake's pictures to have been fetched
// (named below; the page asks for them once, when it has drawn 200 frames with the train window on); then QUIET samples in a row that agree,
// each taken after 10 s and 8 more drawn frames, so a slow machine is measured in frames and not only in seconds.
import assert from 'node:assert/strict';

const LAKE = /media\/alpine\/(trees|peak1)\.webp/;
const QUIET = 3;

export async function settle(page, sample) {
  await page.waitForFunction(() => !!window.__WX, null, { timeout: 600_000, polling: 1000 });
  await page.waitForFunction(src => {
    const seen = new Set(performance.getEntriesByType('resource').map(e => e.name.match(new RegExp(src))).filter(Boolean).map(m => m[1]));
    return seen.size >= 2;
  }, LAKE.source, { timeout: 900_000, polling: 1000 });
  let last = '', same = 0;
  for (let i = 0; i < 90 && same < QUIET; i++) {
    await page.waitForTimeout(10_000);
    await page.evaluate(() => new Promise(r => { let n = 0; const f = () => ++n >= 8 ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }));
    const now = String(await sample());
    same = now === last ? same + 1 : 0; last = now;
  }
  assert.ok(same >= QUIET, 'the page never settled: ' + last);
  return last;
}
