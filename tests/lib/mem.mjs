// Memory for the test browser: how much it holds (read from /proc), how much the machine may still give,
// and a wait for room before a browser starts.
//
// The limit is not the RAM that `free` shows. Everything this shell and its children run is in one memory cgroup
// (see cgroupLimit below), and its limit (about 14.3 GB on the build machine) is shared with every other agent's
// browsers and builds, page cache and /dev/shm included. When the group goes over, the kernel kills the biggest
// process: the test's Chromium ("Memory cgroup out of memory: Killed process chrome-headless" in dmesg, "Target crashed" here).
import fs from 'node:fs';

const MB = b => Math.round(b / 1048576);
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

// The memory cgroup this process runs in (v1 or v2): { dir, v2 }, or null when there is none.
export function ownCgroup() {
  const c = read('/proc/self/cgroup');
  if (!c) return null;
  const v1 = /^\d+:[^:]*\bmemory\b[^:]*:(.*)$/m.exec(c);
  if (v1) { const dir = '/sys/fs/cgroup/memory' + v1[1]; if (fs.existsSync(dir + '/memory.limit_in_bytes')) return { dir, v2: false }; }
  const v2 = /^0::(.*)$/m.exec(c);
  if (v2) { const dir = '/sys/fs/cgroup' + v2[1]; if (fs.existsSync(dir + '/memory.max') || fs.existsSync(dir + '/memory.current')) return { dir, v2: true }; }
  return null;
}

// Memory the group may still use before the kernel kills something, in MB, and what the group holds now.
// Page cache that can be dropped counts as free. The group's own limit may be 'max'/huge; the smaller of the
// group's room and the machine's MemAvailable wins. Parent groups with a smaller limit are walked up to.
export function memoryRoom() {
  let room = Infinity, limitMB = null, usedMB = null;
  const cg = ownCgroup();
  if (cg) {
    let dir = cg.dir;
    const base = cg.v2 ? '/sys/fs/cgroup' : '/sys/fs/cgroup/memory';
    while (dir.length >= base.length) {
      const lim = +(read(dir + (cg.v2 ? '/memory.max' : '/memory.limit_in_bytes')) || 'max');
      const use = +(read(dir + (cg.v2 ? '/memory.current' : '/memory.usage_in_bytes')) || 0);
      if (Number.isFinite(lim) && lim < 2 ** 50) {
        const st = read(dir + '/memory.stat') || '';
        const inactive = +(new RegExp('^' + (cg.v2 ? '' : 'total_') + 'inactive_file (\\d+)', 'm').exec(st) || [, 0])[1];
        const r = (lim - use + inactive) / 1048576;
        if (r < room) { room = r; limitMB = MB(lim); usedMB = MB(use); }
      }
      const up = dir.replace(/\/[^/]+$/, '');
      if (up === dir) break;
      dir = up;
    }
  }
  const mi = read('/proc/meminfo') || '';
  const avail = +(/MemAvailable:\s+(\d+)/.exec(mi) || [, 0])[1] / 1024;
  if (avail && avail < room) room = avail;
  return { roomMB: Math.round(room), limitMB, usedMB, availableMB: Math.round(avail) };
}

// Waits until at least needMB can be had (default TEST_NEED_MB or 6500: one software-rendered page peaks near 4 to 5 GB
// and the machine needs some slack). Gives up after maxWaitMs and goes on (the run then may be killed; say so).
export async function waitForMemory({ needMB = +process.env.TEST_NEED_MB || 6500, maxWaitMs = +process.env.TEST_WAIT_MS || 45 * 60_000, label = '' } = {}) {
  const t0 = Date.now();
  let last = 0;
  for (;;) {
    const m = memoryRoom();
    if (m.roomMB >= needMB) { if (last) console.log(`NOTE [${label}] memory is free again (${m.roomMB} MB of room) after ${Math.round((Date.now() - t0) / 1000)} s`); return m; }
    if (Date.now() - t0 > maxWaitMs) { console.log(`NOTE [${label}] gave up waiting for memory after ${Math.round(maxWaitMs / 1000)} s: ${m.roomMB} MB of room, wanted ${needMB}. Starting anyway.`); return m; }
    if (Date.now() - last > 60_000) { last = Date.now(); console.log(`NOTE [${label}] waiting for memory: ${m.roomMB} MB of room (limit ${m.limitMB}, used ${m.usedMB}, available ${m.availableMB}), want ${needMB}`); }
    await new Promise(r => setTimeout(r, 5000));
  }
}

// Resident memory of a process and everything under it, in MB, by Chromium process type.
export function procTree(rootPid) {
  const kids = new Map();
  for (const d of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    const st = read(`/proc/${d}/stat`);
    if (!st) continue;
    const pp = +st.slice(st.lastIndexOf(')') + 2).split(' ')[1];
    if (!kids.has(pp)) kids.set(pp, []);
    kids.get(pp).push(+d);
  }
  const by = {}; let total = 0, anon = 0, pss = 0, n = 0;
  const walk = p => {
    for (const c of kids.get(p) || []) {
      const cmd = read(`/proc/${c}/cmdline`), status = read(`/proc/${c}/status`);
      if (cmd != null && status) {
        const type = (/--type=([a-z-]+)/.exec(cmd) || [, 'browser'])[1].replace('gpu-process', 'gpu');
        const rss = +(/VmRSS:\s+(\d+)/.exec(status) || [, 0])[1] / 1024;
        anon += +(/RssAnon:\s+(\d+)/.exec(status) || [, 0])[1] / 1024;
        const sm = read(`/proc/${c}/smaps_rollup`);   // proportional size: shared pages split between the processes that map them
        pss += sm ? +(/^Pss:\s+(\d+)/m.exec(sm) || [, 0])[1] / 1024 : rss;
        by[type] = (by[type] || 0) + rss; total += rss; n++;
      }
      walk(c);
    }
  };
  walk(rootPid);
  for (const k of Object.keys(by)) by[k] = Math.round(by[k]);
  return { total: Math.round(total), pss: Math.round(pss), anon: Math.round(anon), by, procs: n };
}

// Samples a browser's process tree twice a second. mark(step) closes a step and returns its peak and the value at its end.
export class Meter {
  constructor(pid, { every = 500 } = {}) {
    this.pid = pid; this.steps = []; this.cur = this.fresh(); this.last = null;
    this.timer = setInterval(() => this.sample(), every); this.timer.unref?.();
    this.sample();
  }
  fresh() { return { peak: 0, peakBy: {}, peakPss: 0 }; }
  sample() {
    try {
      const s = procTree(this.pid); this.last = s;
      if (s.pss > this.cur.peakPss) this.cur.peakPss = s.pss;
      if (s.total > this.cur.peak) { this.cur.peak = s.total; this.cur.peakBy = s.by; }
      if (s.total > (this.overall?.peak || 0)) this.overall = { peak: s.total, peakBy: s.by };
      if (s.pss > (this.overallPss || 0)) this.overallPss = s.pss;
    } catch { }
  }
  mark(name) {
    this.sample();
    const row = { name, peakMB: this.cur.peak, peakPssMB: this.cur.peakPss, endPssMB: this.last ? this.last.pss : 0, peakBy: this.cur.peakBy, endMB: this.last ? this.last.total : 0, endBy: this.last ? this.last.by : {} };
    this.steps.push(row); this.cur = this.fresh();
    return row;
  }
  // Peak since the last mark, without closing the step.
  peekPeak() { this.sample(); return this.cur.peak; }
  stop() { clearInterval(this.timer); }
}
