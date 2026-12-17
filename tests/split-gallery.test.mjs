// Static checks for tools/split-gallery.py (Dec 17): it splits data/gallery2.json into an index plus one file per picture, into a scratch
// folder, and its --check proves the split holds exactly the same pictures. No browser. Needs python3 (and Pillow for the re-encoded format).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tool = path.join(root, 'tools/split-gallery.py');
const py = (...a) => spawnSync('python3', ['-I', tool, ...a], { encoding: 'utf8', cwd: root });
const src = JSON.parse(fs.readFileSync(path.join(root, 'data/gallery2.json'), 'utf8'));
const nPics = src.filter(e => e.k.startsWith('img.')).length;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'split-gallery-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('split-gallery: refuses to write into data/', () => {
  const r = py('--out', path.join(root, 'data/split-test'));
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /refusing to write into data/);
  assert.equal(fs.existsSync(path.join(root, 'data/split-test')), false);
});

test('split-gallery: jpg split holds every picture byte for byte, index has no embedded pictures and is small', () => {
  const out = path.join(tmp, 'jpg');
  const r = py('--out', out, '--check');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /check passed/);
  const idx = JSON.parse(fs.readFileSync(path.join(out, 'gallery-index.json'), 'utf8'));
  const man = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
  assert.equal(idx.length, src.length, 'same number of entries');
  assert.deepEqual(idx.map(e => e.k), src.map(e => e.k), 'same keys in the same order');
  assert.equal(Object.keys(man.pictures).length, nPics);
  assert.equal(fs.readdirSync(path.join(out, 'pics')).length, nPics);
  assert.ok(!fs.readFileSync(path.join(out, 'gallery-index.json'), 'utf8').includes('data:image'), 'a picture is still embedded');
  assert.ok(fs.statSync(path.join(out, 'gallery-index.json')).size < 20_000, 'index should be small');
  for (const e of idx.filter(e => e.k.startsWith('img.'))) assert.match(e.v, /^data\/pics\/[a-z0-9_]+\.jpg$/);
  // the films and meta entries are untouched
  for (let i = 0; i < src.length; i++) if (!src[i].k.startsWith('img.')) assert.deepEqual(idx[i], src[i]);
  const tiers = {}; for (const m of Object.values(man.pictures)) tiers[m.tier] = (tiers[m.tier] || 0) + 1;
  assert.deepEqual(tiers, { hall: 18, train: 4, desert: 2 });
});

test('split-gallery: --check fails when a picture file is damaged, missing, or an extra file appears', () => {
  const out = path.join(tmp, 'jpg2');
  assert.equal(py('--out', out).status, 0);
  const f = path.join(out, 'pics/ship.jpg');
  const good = fs.readFileSync(f);
  const bad = Buffer.from(good); bad[bad.length >> 1] ^= 0xff; fs.writeFileSync(f, bad);
  let r = py('--out', out, '--check-only');
  assert.equal(r.status, 1); assert.match(r.stdout, /ship: file is not byte for byte/);
  fs.rmSync(f); r = py('--out', out, '--check-only');
  assert.equal(r.status, 1); assert.match(r.stdout, /ship: file .* is missing/);
  fs.writeFileSync(f, good); fs.writeFileSync(path.join(out, 'pics/stray.jpg'), 'x');
  r = py('--out', out, '--check-only');
  assert.equal(r.status, 1); assert.match(r.stdout, /stray files/);
});

test('split-gallery: webp phone copy passes its check, halves only the big pictures, and is much smaller', { skip: spawnSync('python3', ['-c', 'from PIL import features;assert features.check("webp")']).status !== 0 && 'no Pillow with WebP' }, () => {
  const out = path.join(tmp, 'webp');
  const r = py('--out', out, '--format', 'webp', '--quality', '80', '--phone', '--check');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const man = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
  const tot = Object.values(man.pictures).reduce((n, m) => n + m.bytes, 0), orig = Object.values(man.pictures).reduce((n, m) => n + m.sourceBytes, 0);
  assert.ok(tot < orig * 0.4, `webp phone copy is ${tot} bytes against ${orig}`);
  assert.equal(man.pictures.tree.w, 549, 'a small picture (under 1024 px) keeps its size');
  assert.equal(man.pictures.ship.w, 700, 'a big picture is halved');
});
