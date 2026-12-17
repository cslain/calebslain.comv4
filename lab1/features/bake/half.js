// Half-float numbers (16 bits), the form a small light picture is read back and stored in. Part of the bake tool (docs/bake-tool.md).
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function toHalf(v) {
  f32[0] = Math.max(-65000, Math.min(65000, v));
  const x = u32[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 0xff) - 112, m = x & 0x7fffff;
  if (e <= 0) return e < -10 ? s : s | (((m | 0x800000) >> (1 - e)) + 0x1000 >> 13);
  if (e >= 31) return s | 0x7c00;
  return s | (e << 10) | (m + 0x1000 >> 13);
}
export function fromHalf(h) {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  if (e === 0) return s * m * 5.960464477539063e-8;            // 2^-24
  if (e === 31) return m ? 0 : s * 65504;                        // not-a-number and infinity are not light
  return s * (1 + m / 1024) * Math.pow(2, e - 15);
}
