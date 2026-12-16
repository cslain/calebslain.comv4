// Before/after numbers for the advertising film scheduler. Not part of npm test (each run is one browser, 5 to 15 minutes).
// node tests/stagger-measure.mjs <computer|phone> <new|old> [Mbit/s, default 5]   writes tests/.out/stagger-<mode>-<new|old>-<mbit>.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLab } from './lib/stagger.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [mode = 'computer', which = 'new', mb = '5'] = process.argv.slice(2);
const L = await runLab({ root, mode, baseline: which === 'old', mbit: +mb, hook: false });
const out = { mode, which, mbit: +mb };
try {
  await L.waitReady();
  out.readySeconds = +(L.readyAt / 1000).toFixed(1);
  out.mbAtReady = +L.mbAt(L.readyAt).toFixed(1);
  await L.page.waitForTimeout(30000);
  out.mbReadyPlus30s = +L.mbAt(L.readyAt + 30000).toFixed(1);
  const d = L.data(), a = L.adv(), h = L.hall();
  out.dataDoneSeconds = d && d.t1 ? +(d.t1 / 1000).toFixed(1) : null;
  out.firstAdvStartSeconds = a.length ? +(Math.min(...a.map(r => r.t0)) / 1000).toFixed(1) : null;
  out.advStartedBeforeReady = a.filter(r => r.t0 < L.readyAt).length;
  out.hallStartedBeforeReady = h.filter(r => r.t0 < L.readyAt).length;
  out.advDoneByPlus30s = a.filter(r => r.t1 && r.t1 <= L.readyAt + 30000).length;
  out.maxAdvInFlight = L.maxInFlight();
  out.pageErrors = L.log.pageErrors.length;
} catch (e) { out.error = String(e).slice(0, 300); }
await L.close();
fs.mkdirSync(path.join(root, 'tests/.out'), { recursive: true });
fs.writeFileSync(path.join(root, `tests/.out/stagger-${mode}-${which}-${mb}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
