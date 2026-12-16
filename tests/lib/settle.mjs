// The lab's door module starts in steps and loads things for minutes after Enter (measured Dec 16, the lab alone: scene children 294 to 308,
// textures 202 to 299, shader programs 398 to 447 between 100 s and 200 s). Counts compared between two pages mean something only once they stop
// moving. settle() waits for the door module (window.__WX), then for two samples 10 s apart that agree. sample() returns what to compare, as a string.
// Used by the LAB.1 "switch off equals the lab" checks (lab1-gun, lab1-camera, lab1-reflect).
import assert from 'node:assert/strict';

export async function settle(page, sample) {
  await page.waitForFunction(() => !!window.__WX, null, { timeout: 600_000, polling: 1000 });
  let last = '', same = false;
  for (let i = 0; i < 60 && !same; i++) {
    await page.waitForTimeout(10_000);
    const now = String(await sample());
    same = now === last; last = now;
  }
  assert.ok(same, 'the page never settled: ' + last);
  return last;
}
