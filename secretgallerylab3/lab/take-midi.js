(() => {
  'use strict';

  // SMF format 0. At 120 BPM, 500 ticks per quarter gives one tick per ms.
  // Round each absolute time once so that fractional intervals never drift.
  function bytes(notes, startSeconds, endSeconds) {
    const tick = seconds => Math.round((seconds - startSeconds) * 1000);
    const length = endSeconds > startSeconds ? Math.max(1, tick(endSeconds)) : 0;
    const events = [];
    const nextStrike = new Map();

    // Work backwards so an older sustained note ends at the next attack
    // instead of sending its own late note-off to the newly struck key.
    const strikes = notes.filter(({ key, start, release }) =>
      Number.isInteger(key) && key >= 21 && key <= 108 &&
      start < endSeconds && release > startSeconds && release > start
    ).sort((a, b) => b.start - a.start);
    for (const { key, start, release, velocity } of strikes) {
      const on = Math.max(0, Math.min(length - 1, tick(start)));
      const limit = nextStrike.get(key) ?? length;
      if (on >= limit) continue; // One attack per key and tick, including at the cut.
      const off = Math.min(limit, Math.max(on + 1, tick(release)));
      nextStrike.set(key, on);
      events.push([on, 0x90, key, Math.max(1, Math.min(127, Math.round(velocity ?? 88)))]);
      events.push([off, 0x80, key, 32]);
    }
    // Note-offs precede note-ons on the same tick.
    events.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);

    const track = [
      0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, // 500,000 microseconds per quarter
      0, 0xc0, 0                           // Acoustic grand piano on channel 1
    ];
    let clock = 0;
    function advance(time) {
      const delta = time - clock;
      if (!Number.isInteger(delta) || delta < 0 || delta > 0x0fffffff)
        throw new RangeError('Invalid MIDI delta time');
      // Variable-length quantity, most significant group first.
      if (delta >= 1 << 21) track.push(0x80 | (delta >> 21));
      if (delta >= 1 << 14) track.push(0x80 | ((delta >> 14) & 127));
      if (delta >= 1 << 7) track.push(0x80 | ((delta >> 7) & 127));
      track.push(delta & 127);
      clock = time;
    }
    for (const [time, status, key, value] of events) {
      advance(time);
      track.push(status, key, value);
    }
    advance(length);
    track.push(0xff, 0x2f, 0);

    const file = new Uint8Array(22 + track.length);
    file.set([
      0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xf4,
      0x4d, 0x54, 0x72, 0x6b
    ]);
    new DataView(file.buffer).setUint32(18, track.length);
    file.set(track, 22);
    return file;
  }

  window.PianoMidi = { bytes };
})();
