// Runs the suites and prints one summary table.
//   node tests/run.mjs [--fast] [--only=live,lab,phone] [--serial]
// Each browser target is its own `node --test` process on its own port, in parallel.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'tests/.out');
const args = process.argv.slice(2);
const fast = args.includes('--fast');
const serial = args.includes('--serial') || process.env.TEST_SERIAL === '1';
const onlyArg = args.find(a => a.startsWith('--only='));
// lab-films is the lab's second browser (films play); naming `lab` runs both.
const targets = fast ? [] : (onlyArg ? onlyArg.slice(7).split(',').flatMap(t => (t === 'lab' ? ['lab', 'lab-films'] : [t])) : ['live', 'lab', 'lab-films', 'phone', 'cdn']);
for (const t of targets) if (!['live', 'lab', 'lab-films', 'phone', 'cdn', 'lab1'].includes(t)) { console.error('unknown target ' + t); process.exit(2); }

fs.mkdirSync(OUT, { recursive: true });
if (!fs.existsSync(path.join(root, 'node_modules/three/package.json')) && targets.length) {
  console.log('installing three.js (needed to answer the lab page\'s CDN request)...');
  execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit' });
}

const startedAt = Date.now();
const basePort = +process.env.TEST_PORT || 8791;
function runSuite(label, file, env) {
  return new Promise(resolve => {
    const res = path.join(OUT, `results-${label}.json`);
    fs.rmSync(res, { force: true });
    const p = spawn(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=' + path.join(root, 'tests/lib/reporter.mjs'), file],
      { cwd: root, env: { ...process.env, ...env, TEST_RESULTS: res }, stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '';
    const out = d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { console.log(`[${label}] ${buf.slice(0, i)}`); buf = buf.slice(i + 1); } };
    p.stdout.on('data', out); p.stderr.on('data', out);
    p.on('close', code => {
      let results = [];
      try { results = JSON.parse(fs.readFileSync(res, 'utf8')); } catch { results = [{ name: `${label}: suite produced no results (exit ${code})`, ok: false, secs: 0, error: 'crashed' }]; }
      resolve(results);
    });
  });
}

for (const f of fs.readdirSync(OUT)) if (/^memory-.*\.json$/.test(f)) fs.rmSync(path.join(OUT, f));
const jobs = [['static', 'tests/static.test.mjs', {}]];
jobs.push(['pad-round2', 'tests/pad-round2.test.mjs', {}]);   // the real pad on a blank page: tap off, guide, opening; seconds
jobs.push(['minute', 'tests/minute.test.mjs', {}]);   // the loading minute, no browser (Dec 27)
jobs.push(['cipher-demo', 'tests/cipher-demo.test.mjs', {}]);   // light page, a few seconds; part of the fast tier
jobs.push(['split-gallery', 'tests/split-gallery.test.mjs', {}]);   // tools/split-gallery.py, no browser (Dec 17)
jobs.push(['phone-load', 'tests/phone-load.test.mjs', {}]);   // phone-load measuring tools and their patch plan, no browser (Dec 17)
[...targets].filter(t => t !== 'lab1').sort().forEach((t, i) => jobs.push([t, t === 'cdn' ? 'tests/cdn.test.mjs' : 'tests/browser.test.mjs',
  { TARGET: t === 'lab-films' ? 'lab' : t, GROUP: t === 'lab-films' ? 'films' : 'core', PORT: String(basePort + i) }]));
// The phone target also walks the lab to the lock door and checks its memory (tests/phone-memory.test.mjs, Dec 16 iPhone crash).
if (targets.includes('phone')) jobs.push(['phone-memory', 'tests/phone-memory.test.mjs', { PORT: String(basePort + 5) }]);
// Phone touch (the permanent joystick walks, everywhere else looks and taps) and the lab's ?at= start positions (tests/phone-tap.test.mjs).
if (targets.includes('phone')) jobs.push(['phone-switches', 'tests/phone-switches.test.mjs', { PORT: String(basePort + 7) }]);
// The seated piano keys and the piano sign, computer and phone (tests/piano.test.mjs). Lab only; runs with the lab target, one browser at a time.
if (targets.includes('lab')) jobs.push(['piano', 'tests/piano.test.mjs', { PORT: String(basePort + 8) }]);
// Jump (Space), crouch (C), Return or P for the portfolio view, Shift+P for the lab radio (docs/todo.md row 23; tests/jump-crouch.test.mjs). Lab only.
if (targets.includes('lab')) jobs.push(['jump-crouch', 'tests/jump-crouch.test.mjs', { PORT: String(basePort + 17) }]);
// The starting view (tests/start-view.test.mjs): the hall's diagonal pose, not down the train. Lab only.
if (targets.includes('lab')) jobs.push(['start-view', 'tests/start-view.test.mjs', { PORT: String(basePort + 40) }]);
// The lock door and its stairs on a phone: the stairwell picture, the pad's Enter, the door's start (tests/phone-door.test.mjs, Dec 17 iPhone reports).
if (targets.includes('phone')) jobs.push(['phone-door', 'tests/phone-door.test.mjs', { PORT: String(basePort + 15) }]);
// The white gallery's films on a phone placed there by ?at=white, clean and after a graphics loss and reload (tests/phone-white-films.test.mjs, Dec 17 iPhone report).
if (targets.includes('phone')) jobs.push(['phone-white-films', 'tests/phone-white-films.test.mjs', { PORT: String(basePort + 18) }]);
// The other roads to the white gallery on a phone (the real walk through the train's far door, Low, quality lowered later, muted and inline) and the roads to Low (crash mark, its time, hidden and back, the saved place after a cache restore).
if (targets.includes('phone')) jobs.push(['phone-white-walk', 'tests/phone-white-walk.test.mjs', { PORT: String(basePort + 34) }]);
// Back from another app with a dark picture, the page's own reload (never a crash, back where he was, a line saying why), Low Power Mode's 30 a second (tests/phone-return.test.mjs).
if (targets.includes('phone')) jobs.push(['phone-return', 'tests/phone-return.test.mjs', { PORT: String(basePort + 36) }]);
// The phone diet: what the lab holds on a phone at four moments, each under its limit, and the hall picture unchanged (tests/phone-diet.test.mjs, docs/phone-memory-ledger.md).
if (targets.includes('phone')) jobs.push(['phone-diet', 'tests/phone-diet.test.mjs', { PORT: String(basePort + 37) }]);
if (targets.includes('phone')) jobs.push(['phone-low-start', 'tests/phone-low-start.test.mjs', { PORT: String(basePort + 35) }]);
if (targets.includes('phone')) jobs.push(['phone-door-start', 'tests/phone-door-start.test.mjs', { PORT: String(basePort + 16) }]);
if (targets.includes('phone')) jobs.push(['phone-stair-walls', 'tests/phone-stair-walls.test.mjs', { PORT: String(basePort + 32) }]);   // the stairway's side walls are the wood panelling (Dec 17)
// The stairwell behind the lock door is closed wood, with no star field or green bars, however the door was opened (tests/stairs-closed.test.mjs, Dec 17: "BIG GLITCH WALKING DOWN STAIRS"). One page load per profile; it starts its own server.
if (targets.includes('lab')) jobs.push(['stairs-closed', 'tests/stairs-closed.test.mjs', { STAIRS_PROFILES: 'computer' }]);
if (targets.includes('phone')) jobs.push(['stairs-closed-phone', 'tests/stairs-closed.test.mjs', { STAIRS_PROFILES: 'phone' }]);
if (targets.includes('phone')) jobs.push(['phone-pad-enter', 'tests/phone-pad-enter.test.mjs', { PORT: String(basePort + 31) }]);
if (targets.includes('phone')) jobs.push(['phone-door-thumb', 'tests/phone-door-thumb.test.mjs', { PORT: String(basePort + 35) }]);   // the still of the green door stands in until the live door is shown
if (targets.includes('phone')) jobs.push(['phone-pad-round2', 'tests/phone-pad-round2.test.mjs', { PORT: String(basePort + 34) }]);   // tap off the pad hands control back; no guide for a new visitor
// Checks for fixes published without a test (docs/todo.md rows 8, 9, 11, 16, 17): the lock door closed on a fresh profile, ENTER answering
// at once, no debug boxes on the plain address, the waterfall's muffle, the pieces card on one line (tests/published-*.test.mjs).
if (targets.includes('lab')) jobs.push(['published-lab', 'tests/published-lab.test.mjs', { PORT: String(basePort + 13) }]);
if (targets.includes('phone')) jobs.push(['published-phone', 'tests/published-phone.test.mjs', { PORT: String(basePort + 14) }]);
// The browser takes the graphics away (docs/todo.md rows 6 and 7): forced losses during loading and after Enter, hall, train window and
// white gallery; the page waits, then carries on or loads itself again once and puts the visitor back (tests/gl-loss.test.mjs).
if (targets.includes('lab')) jobs.push(['gl-loss-computer', 'tests/gl-loss.test.mjs', { PORT: String(basePort + 11), GL_GROUP: 'computer' }]);
if (targets.includes('phone')) jobs.push(['gl-loss-phone', 'tests/gl-loss.test.mjs', { PORT: String(basePort + 12), GL_GROUP: 'phone' }]);
// LAB.1 (fork and gun, tests/lab1-gun.test.mjs): only with --only=lab1, never in the default run. Three browsers, one at a time.
if (targets.includes('lab1')) jobs.push(['lab1', 'tests/lab1-gun.test.mjs', { PORT: String(basePort + 9) }]);
if (targets.includes('lab1')) jobs.push(['lab1-sound', 'tests/lab1-gun-sound.test.mjs', { PORT: String(basePort + 13) }]);   // the gun's recorded shot, rendered offline
if (targets.includes('lab1')) jobs.push(['lab1-phone', 'tests/lab1-gun-phone.test.mjs', { PORT: String(basePort + 14) }]);   // the gun on a phone: tap fires, DROP, held pose
if (targets.includes('lab1')) jobs.push(['lab1-camera', 'tests/lab1-camera.test.mjs', { PORT: String(basePort + 10) }]);   // item 1, the camera finish
if (targets.includes('lab1')) jobs.push(['lab1-reflect', 'tests/lab1-reflect.test.mjs', { PORT: String(basePort + 11) }]);   // item 8, reflections captured once
if (targets.includes('phone')) jobs.push(['phone-data-first', 'tests/phone-data-first.test.mjs', {}]);   // data asked for first, films held until it is in (docs/phone-load.md fix 1), own server
if (targets.includes('phone')) jobs.push(['phone-tap', 'tests/phone-tap.test.mjs', { PORT: String(basePort + 6) }]);
// The phone toggle row (RUN, LIGHT) bottom right, and none on a computer (Dec 17).
if (targets.includes('phone')) { jobs.push(['phone-toggles', 'tests/phone-toggles.test.mjs', { PORT: String(basePort + 21) }]); jobs.push(['phone-toggles-computer', 'tests/phone-toggles-computer.test.mjs', { PORT: String(basePort + 22) }]); }
// Software rendering is heavy (3 to 4 GB and a few cores per page). Two at once got a page killed
// by the memory limit on a 14 GB box, so one at a time is the default; TEST_PARALLEL=2 or 3 opts in.
const width = serial ? 1 : Math.max(1, +process.env.TEST_PARALLEL || 1);
const done = jobs.map(() => null), queue = jobs.map((j, i) => i);
await Promise.all(Array.from({ length: width }, async () => { for (let i; (i = queue.shift()) !== undefined;) done[i] = await runSuite(...jobs[i]); }));
const all = done.flat();

const total = +((Date.now() - startedAt) / 1000).toFixed(1);
const w = Math.max(...all.map(r => r.name.length), 10);
console.log('\n' + 'test'.padEnd(w) + '  result  seconds');
for (const r of all) console.log(r.name.padEnd(w) + '  ' + (r.skipped ? 'skip  ' : r.ok ? 'pass  ' : 'FAIL  ') + '  ' + r.secs);
const failed = all.filter(r => !r.ok).length;
// Memory: what each browser held (tests/lib/mem.mjs). MB, proportional size (shared pages counted once); resident in brackets.
const memRows = fs.readdirSync(OUT).filter(f => /^memory-.*\.json$/.test(f)).sort().map(f => { try { return JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')); } catch { return null; } }).filter(Boolean);
if (memRows.length) {
  console.log('\nmemory held by the test browser, MB (resident in brackets); the machine limit is shared by every job on it, see tests/README.md');
  console.log('target'.padEnd(12) + 'at Enter'.padStart(14) + 'peak'.padStart(14) + '  budget  at the peak, resident by process');
  for (const m of memRows) {
    const e = m.steps.find(r => /real Enter button/.test(r.name));
    console.log(m.label.padEnd(12) + (e ? `${e.peakPssMB} (${e.peakMB})` : '-').padStart(14) + `${m.peakPssMB} (${m.peakRssMB})`.padStart(14) + `  ${m.budgetMB ? m.budgetMB.enter + '/' + m.budgetMB.total : '-'}`.padEnd(9) + ' ' + Object.entries(m.peakBy || {}).map(([k, v]) => `${k} ${v}`).join(', '));
  }
}
console.log(`\n${all.length - failed - all.filter(r => r.skipped).length} passed, ${all.filter(r => r.skipped).length} skipped, ${failed} failed, ${total}s total`);
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ when: new Date().toISOString(), total_seconds: total, passed: all.length - failed, failed, memory: memRows, results: all }, null, 1));
process.exit(failed ? 1 : 0);
