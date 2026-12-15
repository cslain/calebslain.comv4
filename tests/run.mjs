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
const targets = fast ? [] : (onlyArg ? onlyArg.slice(7).split(',') : ['live', 'lab', 'phone', 'cdn']);
for (const t of targets) if (!['live', 'lab', 'phone', 'cdn'].includes(t)) { console.error('unknown target ' + t); process.exit(2); }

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

const jobs = [['static', 'tests/static.test.mjs', {}]];
jobs.push(['cipher-demo', 'tests/cipher-demo.test.mjs', {}]);   // light page, a few seconds; part of the fast tier
[...targets].sort().forEach((t, i) => jobs.push([t, t === 'cdn' ? 'tests/cdn.test.mjs' : 'tests/browser.test.mjs', { TARGET: t, PORT: String(basePort + i) }]));
// The phone target also walks the lab to the lock door and checks its memory (tests/phone-memory.test.mjs, Dec 16 iPhone crash).
if (targets.includes('phone')) jobs.push(['phone-memory', 'tests/phone-memory.test.mjs', { PORT: String(basePort + 5) }]);
// Software rendering is heavy (3 to 4 GB and a few cores per page). Two at once got a page killed
// by the memory limit on a 14 GB box, so one at a time is the default; TEST_PARALLEL=2 or 3 opts in.
const width = serial ? 1 : Math.max(1, +process.env.TEST_PARALLEL || 1);
const done = jobs.map(() => null), queue = jobs.map((j, i) => i);
await Promise.all(Array.from({ length: width }, async () => { for (let i; (i = queue.shift()) !== undefined;) done[i] = await runSuite(...jobs[i]); }));
const all = done.flat();

const total = +((Date.now() - startedAt) / 1000).toFixed(1);
const w = Math.max(...all.map(r => r.name.length), 10);
console.log('\n' + 'test'.padEnd(w) + '  result  seconds');
for (const r of all) console.log(r.name.padEnd(w) + '  ' + (r.ok ? 'pass  ' : 'FAIL  ') + '  ' + r.secs);
const failed = all.filter(r => !r.ok).length;
console.log(`\n${all.length - failed} passed, ${failed} failed, ${total}s total`);
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ when: new Date().toISOString(), total_seconds: total, passed: all.length - failed, failed, results: all }, null, 1));
process.exit(failed ? 1 : 0);
