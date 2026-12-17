// A computer profile gets no toggle row and no change to its page: body has no .touch class, #tgls stays display none, no button inside it.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/page.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
test('phone-toggles: no row on a computer profile', { timeout: 1_200_000 }, async () => {
  const srv = await startServer({ root, port: +process.env.PORT || 0 });
  const env = await openPage({ root, base: `http://127.0.0.1:${srv.port}/`, url: 'lab/index.html?mute=1', mobile: false, hook: true, films: false, label: 'phone-toggles-computer' });
  try {
    const { page, log } = env;
    await page.waitForFunction(() => window.__gallery && window.__gallery.ready === true, null, { timeout: 900_000, polling: 1000 });
    await page.click('#enter');
    await page.waitForFunction(() => document.getElementById('intro').classList.contains('gone'), null, { timeout: 120_000 });
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => { const e = document.getElementById('tgls'); return { touch: document.body.classList.contains('touch'), display: getComputedStyle(e).display, kids: e.children.length, run: window.__T('__runOn'), stick: getComputedStyle(document.getElementById('stick')).display }; });
    assert.deepEqual(r, { touch: false, display: 'none', kids: 0, run: false, stick: 'none' });
    assert.deepEqual(log.pageErrors, []);
  } finally { await env.browser.close(); await srv.close(); }
});
