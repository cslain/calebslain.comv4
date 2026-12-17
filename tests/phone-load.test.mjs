// Static checks for the phone-load measuring tools (Dec 17), no browser: tools/phone-load-measure.mjs, tools/phone-load-summary.py, and the
// page-side patch plan in docs/phone-load.md. Keeps the plan honest: every search string it relies on must still occur exactly once in lab/index.html,
// so when another builder changes the page the fast suite says the plan needs a look.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const measure = read('tools/phone-load-measure.mjs');

test('phone-load-measure: parses, writes only to --out, reads the page but never writes the repo', () => {
  const r = spawnSync(process.execPath, ['--check', path.join(root, 'tools/phone-load-measure.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const writes = [...measure.matchAll(/fs\.(writeFileSync|appendFileSync|mkdirSync|rmSync|unlinkSync|renameSync|copyFileSync)\(([^,)]*)/g)].map(m => m[2].trim());
  assert.deepEqual(writes, ['OUT'], 'the only file it may write is the --out file, got ' + writes.join(', '));
  assert.match(measure, /if \(!OUT\)/, 'refuses to run without --out');
  assert.match(measure, /emulateNetworkConditions/, 'uses the CDP network emulation');
  assert.match(measure, /devices\['iPhone 13'\]/, 'phone profile');
});

test('phone-load-measure: every experimental patch (--patch=NAME) still matches exactly one place in lab/index.html', () => {
  const lab = read('lab/index.html').split('https://cdn.jsdelivr.net/npm/three@0.170.0/').join('/__three/');
  const block = measure.slice(measure.indexOf('const PATCHES = {'), measure.indexOf('function applyPatches'));
  const strings = [...block.matchAll(/\[\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*\]/g)].map(m => m[1].replace(/\\'/g, "'"));
  assert.ok(strings.length >= 5, 'found the patch search strings: ' + strings.length);
  for (const s of strings) assert.equal(lab.split(s).length - 1, 1, 'search string no longer unique in lab/index.html: ' + s.slice(0, 70));
});

test('phone-load-summary.py: runs on a small fixture and reports the ENTER time and the megabytes before it', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-load-'));
  try {
    const req = (url, start, end, bytes) => ({ url, status: 200, bytes, start, end });
    const fx = { page: 'lab/index.html', profile: 'phone', mbit: 1.5, rtt: 150, gitHead: 'test', pageMarks: { enterReady: 50, paintData: 20 }, phases: [{ name: 'entered', t: 60, bytes: 0, requests: 0 }],
      requests: [req('lab/index.html', 0, 2, 600000), req('media/adv/a.mp4', 3, 30, 1000000), req('data/gallery2.json', 5, 20, 3700000), req('media/wall2/b.mp4', 21, 40, 500000), req('media/radio/x.mp3', 55, 58, 900000)] };
    const f = path.join(tmp, 'fx.json'); fs.writeFileSync(f, JSON.stringify(fx));
    const r = spawnSync('python3', ['-I', path.join(root, 'tools/phone-load-summary.py'), '--groups', '--stages', f], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /ENTER shown\s+50\.0/);
    assert.match(r.stdout, /MB arrived before ENTER\s+5\.8/);
    assert.match(r.stdout, /white films first \/ last\s+30\.0 \/ 30\.0/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('docs/phone-load.md exists, has no em dashes, and names the three top fixes', () => {
  const d = read('docs/phone-load.md');
  assert.ok(!d.includes('\u2014'), 'no em dashes');
  for (const w of ['Fix 1', 'Fix 2', 'Fix 3']) assert.ok(d.includes(w), 'doc names ' + w);
});

test('the new tools leave the lab page, live page and data alone (only tools, tests, docs changed in this job)', () => {
  const r = spawnSync('git', ['diff', '--name-only', 'origin/dev...HEAD'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) return;   // no origin/dev here (a bare copy): nothing to compare
  const bad = r.stdout.split('\n').filter(f => /^(lab\/index\.html|index\.html|data\/|media\/|sphere\/|lab1\/)/.test(f));
  assert.deepEqual(bad, [], 'forbidden files in this branch: ' + bad.join(', '));
});
