// LAB.1 gun, the sound (lab1/features/gun.js, lab1/props/sfx/). No page of the lab: plain headless Chromium and an OfflineAudioContext, a few seconds.
// The real mix (hammer click, then the recording, then its two echoes) is rendered to a WAV with the gun's own functions, and measured.
// LAB1_SOUND_OUT=<folder> keeps the WAV files (default tests/.out/lab1-sound). Nobody listens here: a pass means the mix is what the code says it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.LAB1_SOUND_OUT || path.join(root, 'tests/.out/lab1-sound');
fs.mkdirSync(OUT, { recursive: true });

const SR = 48000;
function wav(L, R) {
  const n = L.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  const q = x => Math.max(-32768, Math.min(32767, Math.round(x * 32767)));
  for (let i = 0; i < n; i++) { b.writeInt16LE(q(L[i]), 44 + i * 4); b.writeInt16LE(q(R[i]), 46 + i * 4); }
  return b;
}
const peak = a => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const db = x => 20 * Math.log10(x);
const rms = (a, i0, i1) => { let s = 0; for (let i = i0; i < i1; i++) s += a[i] * a[i]; return Math.sqrt(s / (i1 - i0)); };

let srv, browser, page;
test.before(async () => {
  srv = await startServer({ root, port: +process.env.PORT || 0 });
  const { chromium } = require('playwright');
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  page = await browser.newPage();
  const origin = `http://127.0.0.1:${srv.port}/`;
  await page.route(origin + 'blank.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>sound</title>' }));
  await page.goto(origin + 'blank.html');                                       // an empty page on the server's origin
});
test.after(async () => { await browser?.close().catch(() => {}); await srv?.close(); });

// what one render returns: both channels as plain arrays
async function render(opts) {
  const r = await page.evaluate(async ({ file, opts, SR }) => {
    const g = await import('/lab1/features/gun.js');
    const bytes = await (await fetch('/lab1/props/sfx/' + file + '.mp3')).arrayBuffer();
    const oac = new OfflineAudioContext(2, SR * 5, SR);
    const buf = await oac.decodeAudioData(bytes.slice(0));
    const out = oac.createGain(); out.gain.value = g.SHOT_GAIN;
    let dest = oac.destination;
    if (opts.compressor) { const c = oac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; c.connect(oac.destination); dest = c; }   // the page's own bus settings
    out.connect(dest);
    if (opts.click) g.hammerClick(oac, out, g.noiseBuffer(oac), 0.1);
    g.recordedShot(oac, out, buf, opts.at, { rate: opts.rate || 1, echo: opts.echo });
    const done = await oac.startRendering();
    const f = a => Array.from(a);
    return { L: f(done.getChannelData(0)), R: f(done.getChannelData(1)), dry: [f(buf.getChannelData(0)), f(buf.getChannelData(1))], bufLen: buf.length, gain: g.SHOT_GAIN };
  }, { file: opts.file, opts, SR });
  return r;
}

for (const file of ['pistol-45-1', 'pistol-45-2', 'revolver-38-2', 'rifle-winchester-1']) {
  test('the picker: weights about 40, 40, 20 percent, never one file three times running, a one-file pool always gives that file', async () => {
  const r = await page.evaluate(async () => {
    const g = await import('/lab1/features/gun.js'), pool = [['a', 0.4], ['b', 0.4], ['c', 0.2]], last = [], c = { a: 0, b: 0, c: 0 }; let run3 = 0;
    for (let i = 0; i < 6000; i++) { const n = g.pickShot(pool, last); c[n]++; last.push(n); if (last.length > 4) last.shift(); if (last.length >= 3 && last[last.length - 1] === last[last.length - 2] && last[last.length - 2] === last[last.length - 3]) run3++; }
    return { c, run3, one: g.pickShot([['x', 1]], ['x', 'x']) };
  });
  assert.equal(r.run3, 0); assert.equal(r.one, 'x');
  assert.ok(Math.abs(r.c.a / 6000 - 0.4) < 0.05 && Math.abs(r.c.b / 6000 - 0.4) < 0.05 && Math.abs(r.c.c / 6000 - 0.2) < 0.04, JSON.stringify(r.c));
});
test(`the mix for ${file}: the recording is played as it is, two quiet echoes follow, nothing clips`, { timeout: 120_000 }, async () => {
    const at = 0.135, i0 = Math.round(at * SR);
    const dry = await render({ file, at, echo: false, click: false });
    // the dry render is the file itself, sample for sample, at the start time (nothing synthesised on it)
    let maxDiff = 0;
    for (let i = 0; i < dry.bufLen; i++) maxDiff = Math.max(maxDiff, Math.abs(dry.L[i0 + i] - dry.dry[0][i] * dry.gain), Math.abs(dry.R[i0 + i] - dry.dry[1][i] * dry.gain));
    assert.ok(maxDiff < 1e-6, 'the recording is altered on playback (beyond its fixed gain): ' + maxDiff);
    assert.equal(peak(dry.L.slice(0, i0)), 0, 'something sounds before the recording starts');
    // with echo and the hammer click: the final mix
    const mix = await render({ file, at, echo: true, click: true });
    const pk = Math.max(peak(mix.L), peak(mix.R));
    assert.ok(pk < 1, 'the mix clips: peak ' + pk);
    assert.ok(pk > 0.5, 'the mix is quiet: peak ' + pk);
    // the first millisecond of the shot is untouched by the echoes, and the click comes before it
    const cl = Math.max(peak(mix.L.slice(Math.round(0.1 * SR), Math.round(0.115 * SR))), 0);
    assert.ok(cl > 0.01 && cl < 0.35, 'the hammer click is missing or too loud: ' + cl);
    let startDiff = 0; for (let i = 0; i < Math.round(0.2 * SR); i++) startDiff = Math.max(startDiff, Math.abs(mix.L[i0 + i] - dry.L[i0 + i]));
    assert.ok(startDiff < 1e-6, 'an echo or click touches the first 0.2 s of the shot: ' + startDiff);
    // the echoes: energy 0.42 s and 0.95 s after the shot, well under the shot's own
    const win = (a, t) => rms(a, Math.round((at + t) * SR), Math.round((at + t + 0.1) * SR));
    const echoOnly = mix.L.map((x, i) => x - dry.L[i] - (i >= Math.round(0.1 * SR) && i < Math.round(0.12 * SR) ? mix.L[i] - dry.L[i] : 0));
    const e1 = win(echoOnly, 0.42), e2 = win(echoOnly, 0.95), d0 = win(dry.L, 0.0);
    assert.ok(e1 > 0 && e1 < 0.3 * d0, `first echo ${e1} against the shot ${d0}`);
    assert.ok(e2 > 0 && e2 < e1 * 1.5, `second echo ${e2}`);
    // and with the page's compressor in the way (threshold -16, ratio 5) the same shot comes out this much quieter; why the shot skips it
    const comp = await render({ file, at, echo: false, click: false, compressor: true });
    const cpk = Math.max(peak(comp.L), peak(comp.R)), dpk = Math.max(peak(dry.L), peak(dry.R));
    // the shot's own onset (first sample above 0.05) and the level of three windows after it, with and without the compressor
    const on = dry.L.findIndex(x => Math.abs(x) > 0.05), W = [[0, 0.02], [0.02, 0.1], [0.1, 0.5]];
    const lev = a => W.map(([t0, t1]) => +db(rms(a, on + Math.round(t0 * SR), on + Math.round(t1 * SR))).toFixed(1));
    const info = { file, mixPeakDb: +db(pk).toFixed(2), mixSeconds: 5, fileSeconds: +(dry.bufLen / SR).toFixed(2), dryPeakDb: +db(dpk).toFixed(2), withCompressorPeakDb: +db(cpk).toFixed(2),
      onsetSeconds: +(on / SR).toFixed(4), windowsAfterOnset: ['0-20ms', '20-100ms', '100-500ms'], levelDb: lev(dry.L), levelDbWithCompressor: lev(comp.L) };
    console.log('# ' + JSON.stringify(info));
    fs.writeFileSync(path.join(OUT, `gun-${file}-with-echo.wav`), wav(mix.L, mix.R));
    const plain = await render({ file, at, echo: false, click: true });                      // what the page plays by default (echo off): hammer click, then the recording
    fs.writeFileSync(path.join(OUT, `gun-${file}-default.wav`), wav(plain.L, plain.R));
    info.defaultPeakDb = +db(Math.max(peak(plain.L), peak(plain.R))).toFixed(2);
    fs.writeFileSync(path.join(OUT, `gun-${file}-mix.json`), JSON.stringify(info, null, 1));
    // measured, not asserted: the compressor moves the .45s and the .38 by about 1 dB or less and the rifle by up to 5.7 dB; every shot skips it so each recording keeps its own shape
  });
}
