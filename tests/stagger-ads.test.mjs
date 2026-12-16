// The advertising film scheduler in the lab (Dec 16): the white gallery's 18 loops wait for the gallery data and the hall films,
// then load one or two at a time (more once the visitor is in the train's far half), nearest first, and show a still until their film arrives.
// Each test opens its own browser (one at a time). Headless Chromium with software drawing is slow: the first loop can start two minutes after "ready".
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLab, ADV } from './lib/stagger.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SO = -31.6;   // where the white gallery starts (the train's far door)
const T = (L, code) => L.page.evaluate(c => window.__T(c), code);
const positions = L => T(L, `_n.artworks.filter(a=>a.userData.art&&a.userData.art.video&&a.userData.art.video.__film).map(a=>{let w=new W;a.getWorldPosition(w);return[a.userData.art.video.__film,w.x,w.z-Ac]})`);
const allArrived = L => L.page.waitForFunction(() => { const s = window.__ADV.state(); return s.queued === 0 && s.run === 0 && s.started >= 18; }, null, { timeout: 900_000, polling: 1000 });
const names = L => L.adv().map(r => r.p.slice(1));
const order = (L, pos) => names(L).map(n => pos.find(p => p[0] === n));

test('computer: loops wait for the data and the hall films, run two at a time, nearest the entrance first, all arrive', { timeout: 1_800_000 }, async () => {
  const L = await runLab({ root, mode: 'computer' });
  try {
    await L.waitReady();
    const pos = await positions(L);
    assert.equal(pos.length, 18, 'eighteen advertising screens know their film');
    await allArrived(L);
    const a = L.adv(), h = L.hall(), d = L.data();
    assert.equal(a.length, 18, 'eighteen loop requests');
    assert.ok(d && d.t1, 'gallery data finished');
    assert.ok(h.length >= 10, 'hall loops were asked for: ' + h.length);
    const first = Math.min(...a.map(r => r.t0));
    assert.ok(first >= d.t1, `no advertising loop before the gallery data finished (data ${d.t1} ms, first loop ${first} ms)`);
    assert.ok(first >= Math.min(...h.map(r => r.t0)), 'hall loops started first');
    assert.ok(first >= L.readyAt - 2000, `no advertising loop before ready (ready ${L.readyAt} ms, first loop ${first} ms)`);
    assert.ok(L.maxInFlight() <= 2, 'at most two at a time, saw ' + L.maxInFlight());
    const dist = order(L, pos).map(p => Math.hypot(p[1], p[2] - SO));
    assert.deepEqual(dist.slice(), dist.slice().sort((x, y) => x - y), 'nearest the entrance first');
    assert.deepEqual(L.log.pageErrors, []);
    assert.ok(a.every(r => !r.failed), 'every loop arrived');
  } finally { await L.close(); }
});

test('phone: one loop at a time', { timeout: 1_800_000 }, async () => {
  const L = await runLab({ root, mode: 'phone' });
  try {
    await L.waitReady();
    await allArrived(L);
    assert.equal(L.adv().length, 18);
    assert.equal(L.maxInFlight(), 1, 'one at a time on a phone');
    assert.ok(Math.min(...L.adv().map(r => r.t0)) >= L.data().t1, 'not before the gallery data');
    assert.deepEqual(L.log.pageErrors, []);
  } finally { await L.close(); }
});

test('train: the far half of the train raises the number at once; the screens nearest the visitor come first', { timeout: 1_800_000 }, async () => {
  const L = await runLab({ root, mode: 'computer' });
  try {
    await L.waitReady();
    const pos = await positions(L);
    assert.equal(L.adv().length, 0, 'nothing started before the visitor moves (test starts at ready)');
    await L.page.evaluate(() => window.__gallery.setPose(0, -27, 0, 0));
    assert.equal(await L.page.evaluate(() => window.__ADV.state().hot), true, 'the far half of the train counts as heading for the white gallery');
    await L.page.waitForFunction(() => window.__ADV.state().started >= 4, null, { timeout: 900_000, polling: 500 });
    const before = L.adv().length;
    // now walk to the farthest screen: the next loops asked for must include it
    const far = pos.slice().sort((p, q) => Math.hypot(q[1], q[2] - SO) - Math.hypot(p[1], p[2] - SO))[0];
    const asked = new Set(names(L));
    if (asked.has(far[0])) throw new Error('the farthest film was asked for already; the test cannot tell');
    await L.page.evaluate(([x, z]) => window.__gallery.setPose(x, z, 0, 0), [far[1], far[2]]);
    await allArrived(L);
    const seq = names(L), idx = seq.indexOf(far[0]);
    assert.ok(idx >= 0 && idx < before + 4, `the screen the visitor stands at came within four requests of arriving (index ${idx}, ${before} already asked)`);
    assert.ok(L.maxInFlight() <= 4, 'at most four at once, saw ' + L.maxInFlight());
    const beforeDist = order(L, pos).slice(0, before).map(p => Math.hypot(p[1], p[2] - SO));
    assert.deepEqual(beforeDist, beforeDist.slice().sort((x, y) => x - y), 'in the train: nearest the entrance first');
    assert.equal(L.adv().length, 18, 'all arrive');
    assert.deepEqual(L.log.pageErrors, []);
  } finally { await L.close(); }
});

test('still: a screen shows a lit still while its film is held back, and plays the film when it arrives', { timeout: 1_800_000 }, async () => {
  const L = await runLab({ root, mode: 'computer', hold: ADV });
  try {
    await L.waitReady();
    const pos = await positions(L), f = pos.find(p => p[0] === 'media/adv/ford.mp4');
    await L.page.evaluate(([x, z]) => window.__gallery.setPose(x, z, 0, 0), [f[1], f[2]]);   // in the white gallery, so films play
    await L.page.waitForFunction(() => window.__ADV.state().started >= 1, null, { timeout: 900_000, polling: 500 });
    const q = `(()=>{let a=_n.artworks.find(a=>a.userData.art&&a.userData.art.video&&a.userData.art.video.__film==="media/adv/ford.mp4"),m=a.material.map,v=a.userData.art.video,o={video:!!m.isVideoTexture,ready:v.readyState,paused:v.paused,t:v.currentTime,hasSrc:!!v.src,lum:null};if(!m.isVideoTexture&&m.image&&m.image.complete&&m.image.naturalWidth){let c=document.createElement('canvas');c.width=c.height=8;let x=c.getContext('2d');x.drawImage(m.image,0,0,8,8);let d=x.getImageData(0,0,8,8).data,s=0;for(let i=0;i<d.length;i+=4)s+=(d[i]+d[i+1]+d[i+2])/3;o.lum=s/64}return o})()`;
    await L.page.waitForFunction(c => { const o = window.__T(c); return o.lum !== null; }, q, { timeout: 120_000, polling: 500 });
    const still = await T(L, q);
    assert.equal(still.hasSrc, false, 'the film has not arrived');
    assert.equal(still.video, false, 'the screen shows its still, not the film');
    assert.ok(still.lum > 8, 'the still is not black (brightness ' + still.lum + ' of 255)');
    await L.release();
    await L.page.waitForFunction(c => { const o = window.__T(c); return o.video && o.ready >= 2 && !o.paused && o.t > 0; }, q, { timeout: 900_000, polling: 1000 });
    assert.deepEqual(L.log.pageErrors, []);
  } finally { await L.close(); }
});
