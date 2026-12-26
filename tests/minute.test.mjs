// The loading minute (lab/minute/, Dec 27): in the lab and LAB.1. No browser: what must stay true of the files. The browser targets walk through it by using __gallery.go().
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const page = read('lab/minute/index.html');
test('minute: every picture and font it names is in the folder', () => {
  for (const [, f] of page.matchAll(/url\(([^)'"]+)\)/g)) assert.ok(fs.existsSync(new URL('../lab/minute/' + f, import.meta.url)), f);
});
test('minute: it answers the gallery, and has no test controls left', () => {
  assert.match(page, /window\.__min=\{ready\(done,landed,open\)/);
  for (const k of ['TUNE', 'Copy settings', 'TAP TO START']) assert.ok(!page.includes(k), k);
});
for (const f of ['lab/index.html', 'lab1/index.html']) test(`minute: wired into ${f}`, () => {
  const s = read(f);
  assert.equal(s.split('f.id="minute"').length - 1, 1);
  assert.ok(s.includes('__minute.done(c)'), 'the card waits for the pupil');
  assert.ok(s.includes('go(){window.__minute&&__minute.off(),hp()}'), 'go() skips it');
  assert.match(s, /visibility:hidden";\ndocument\.body\.append\(f\)/, 'hidden until its script runs, so a failed fetch never shows a browser error page');
  assert.ok(!/suprise/i.test(s), 'spelling');
});
