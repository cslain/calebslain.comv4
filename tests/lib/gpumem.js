// Injected before any page script (page.addInitScript): counts what the page holds in graphics memory, from the WebGL calls
// themselves (textures, picture buffers, geometry, the canvas), plus 2D canvases and the films playing. window.__MEM.report().
// An estimate: sizes are width x height x bytes per pixel x samples, mip levels included; it does not see the browser's own copies.
(() => {
  const M = window.__MEM = { tex: new Map(), rb: new Map(), buf: new Map(), uploads: 0, frameUploads: 0, maxFrameUploads: 0, uploadBytesFrame: 0, maxUploadBytesFrame: 0,
    lost: 0, ctx: [], canvases: [], videos: [], allocLog: [], peak: 0 };
  const tag = () => { const s = new Error().stack || ''; if (/doors\.js/.test(s)) return 'door'; if (/vault\.js/.test(s)) return 'vault'; return 'page'; };
  const BPP = { 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8814: 16, 0x8051: 4, 0x8229: 1, 0x822B: 2, 0x822D: 2, 0x822F: 4, 0x822E: 4, 0x8230: 8,
    0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x81A5: 2, 0x8C3A: 4, 0x881B: 8, 0x8815: 12, 0x8CAD: 8, 0x8D62: 2, 0x8056: 2, 0x8057: 4 };
  const UNS = { 0x1908: 4, 0x1907: 4, 0x1902: 4, 0x84F9: 4, 0x1909: 1, 0x190A: 2, 0x1903: 1, 0x8227: 2 };
  const TYPEMUL = { 0x140B: 2, 0x8D61: 2, 0x1406: 4 };
  const bpp = (f, type) => BPP[f] || ((UNS[f] || 4) * (TYPEMUL[type] || 1));
  const P = WebGL2RenderingContext.prototype;
  const st = new WeakMap(); // per context: bound textures per unit, active unit, bound rb, bound buffers
  const S = gl => { let s = st.get(gl); if (!s) { s = { unit: 0, tex: {}, rb: null, buf: {} }; st.set(gl, s); } return s; };
  const wrap = (name, fn) => { const o = P[name]; P[name] = function (...a) { try { fn.call(this, a); } catch (e) { } return o.apply(this, a); }; };
  wrap('activeTexture', function (a) { S(this).unit = a[0]; });
  wrap('bindTexture', function (a) { S(this).tex[S(this).unit + ':' + a[0]] = a[1]; });
  const cur = (gl, target) => { const t = (target >= 0x8515 && target <= 0x851A) ? 0x8513 : target; return S(gl).tex[S(gl).unit + ':' + t]; };
  const rec = (gl, target, info) => { const t = cur(gl, target); if (!t) return null; let r = M.tex.get(t); if (!r) { r = { levels: {}, label: null, tag: tag(), w: 0, h: 0 }; M.tex.set(t, r); } return r; };
  wrap('texStorage2D', function ([target, levels, f, w, h]) { const r = rec(this, target); if (!r) return; let b = 0, ww = w, hh = h; for (let l = 0; l < levels; l++) { b += ww * hh * bpp(f); ww = Math.max(1, ww >> 1); hh = Math.max(1, hh >> 1); } r.levels = { s: b * (target === 0x8513 ? 6 : 1) }; r.w = w; r.h = h; r.f = f; r.tag = tag(); });
  wrap('texStorage3D', function ([target, levels, f, w, h, d]) { const r = rec(this, target); if (!r) return; let b = 0, ww = w, hh = h; for (let l = 0; l < levels; l++) { b += ww * hh * d * bpp(f); ww = Math.max(1, ww >> 1); hh = Math.max(1, hh >> 1); } r.levels = { s: b }; r.w = w; r.h = h; r.f = f; });
  const srcLabel = s => {
    if (!s) return null;
    if (s instanceof HTMLVideoElement) return { l: 'video ' + (s.currentSrc || s.src || '').split('/').pop(), w: s.videoWidth, h: s.videoHeight };
    if (s instanceof HTMLImageElement) return { l: 'image ' + (s.currentSrc || s.src || '').split('/').pop().slice(0, 40), w: s.naturalWidth, h: s.naturalHeight };
    if (typeof ImageBitmap !== 'undefined' && s instanceof ImageBitmap) return { l: 'bitmap', w: s.width, h: s.height };
    if (s instanceof HTMLCanvasElement || (typeof OffscreenCanvas !== 'undefined' && s instanceof OffscreenCanvas)) return { l: 'canvas ' + (s.__tag || '?') + ' ' + s.width + 'x' + s.height, w: s.width, h: s.height };
    return null;
  };
  const upload = (gl, w, h, b) => { M.uploads++; M.frameUploads++; M.uploadBytesFrame += b; };
  wrap('texImage2D', function (a) {
    const [target, level, f] = a; const r = rec(this, target); if (!r) return;
    let w, h, type, s = null;
    if (a.length >= 8) { w = a[3]; h = a[4]; type = a[7]; s = a[8]; if (s && typeof s === 'object' && !(ArrayBuffer.isView(s))) { const L = srcLabel(s); if (L) r.label = L.l; } }
    else { type = a[4]; s = a[5]; const L = srcLabel(s); if (!L) return; w = L.w; h = L.h; r.label = L.l; }
    const b = w * h * bpp(f, type) * (target >= 0x8515 && target <= 0x851A ? 1 : 1);
    r.levels[target + ':' + level] = b; if (level === 0) { r.w = w; r.h = h; r.f = f; }
    upload(this, w, h, b);
  });
  wrap('texSubImage2D', function (a) {
    const [target] = a; const r = rec(this, target); if (!r) return;
    let s = a.length >= 9 ? a[8] : a[6]; const L = s && typeof s === 'object' && !ArrayBuffer.isView(s) ? srcLabel(s) : null;
    if (L && (!r.label || r.label.startsWith('canvas') || r.label.startsWith('video'))) r.label = L.l;
    if (!r.label && !L) r.label = 'data texture';
    upload(this, r.w, r.h, r.w * r.h * 4);
  });
  wrap('texImage3D', function (a) { const r = rec(this, a[0]); if (!r) return; r.levels[a[1]] = a[3] * a[4] * a[5] * bpp(a[2], a[8]); r.label = r.label || '3d texture'; });
  wrap('compressedTexImage2D', function (a) { const r = rec(this, a[0]); if (!r) return; const d = a[a.length - 1]; r.levels[a[0] + ':' + a[1]] = d && d.byteLength || 0; r.label = 'compressed'; });
  wrap('generateMipmap', function ([target]) { const r = rec(this, target); if (!r) return; if (!r.levels.s) { const k0 = Object.keys(r.levels).find(k => k.endsWith(':0')); if (k0) r.levels.mip = Math.round(r.levels[k0] / 3); } });
  wrap('deleteTexture', function ([t]) { M.tex.delete(t); });
  wrap('bindRenderbuffer', function (a) { S(this).rb = a[1]; });
  wrap('renderbufferStorage', function ([, f, w, h]) { const rb = S(this).rb; if (rb) M.rb.set(rb, { b: w * h * bpp(f), label: `renderbuffer ${w}x${h} ${f.toString(16)} x1`, tag: tag() }); });
  wrap('renderbufferStorageMultisample', function ([, smp, f, w, h]) { const rb = S(this).rb; if (rb) M.rb.set(rb, { b: w * h * bpp(f) * Math.max(1, smp), label: `msaa renderbuffer ${w}x${h} fmt ${f.toString(16)} x${smp}`, tag: tag() }); });
  wrap('deleteRenderbuffer', function ([r]) { M.rb.delete(r); });
  wrap('bindBuffer', function (a) { S(this).buf[a[0]] = a[1]; });
  wrap('bufferData', function ([target, d]) { const b = S(this).buf[target]; if (!b) return; M.buf.set(b, { b: typeof d === 'number' ? d : (d && d.byteLength || 0), tag: tag() }); });
  wrap('deleteBuffer', function ([b]) { M.buf.delete(b); });
  // per-frame work: draw calls and uploads
  M.draws = 0; M.win = null;
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) wrap(n, function () { M.draws++; });
  M.blobs = new Map(); M.blobOf = new Map();
  const ob = Response.prototype.blob; Response.prototype.blob = function () { const u = this.url; return ob.call(this).then(b => { try { b.__url = u; } catch (e) { } return b; }); };
  const ocu = URL.createObjectURL; URL.createObjectURL = function (b) { const u = ocu.call(URL, b); if (b && b.size) M.blobs.set(u, { size: b.size, src: (b.__url || '').split('/').slice(-2).join('/') }); return u; };
  const oru = URL.revokeObjectURL; URL.revokeObjectURL = function (u) { M.blobs.delete(u); return oru.call(URL, u); };
  // canvases and videos
  const oce = Document.prototype.createElement;
  Document.prototype.createElement = function (n, ...r) {
    const e = oce.call(this, n, ...r);
    const t = String(n).toLowerCase();
    if (t === 'canvas') { e.__tag = tag(); M.canvases.push(new WeakRef(e)); }
    if (t === 'video') { e.__tag = tag(); M.videos.push(new WeakRef(e)); }
    return e;
  };
  const ogc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (k, ...r) {
    const c = ogc.call(this, k, ...r);
    if (c && /webgl/.test(k) && !this.__gl) { this.__gl = 1; M.ctx.push({ canvas: new WeakRef(this), attrs: r[0] || {} }); this.addEventListener('webglcontextlost', () => { M.lost++; M.lostAt = performance.now(); }); }
    if (c && k === '2d') this.__2d = 1;
    return c;
  };
  const fr = () => { if (M.win) { M.win.frames++; M.win.draws += M.draws; M.win.up += M.frameUploads; M.win.upB += M.uploadBytesFrame; M.win.maxUpB = Math.max(M.win.maxUpB, M.uploadBytesFrame); } M.draws = 0; M.maxFrameUploads = Math.max(M.maxFrameUploads, M.frameUploads); M.maxUploadBytesFrame = Math.max(M.maxUploadBytesFrame, M.uploadBytesFrame); M.frameUploads = 0; M.uploadBytesFrame = 0; requestAnimationFrame(fr); };
  requestAnimationFrame(fr);
  M.winStart = () => { M.win = { frames: 0, draws: 0, up: 0, upB: 0, maxUpB: 0 }; };
  M.winEnd = () => { const w = M.win; M.win = null; return w && { frames: w.frames, drawsPerFrame: Math.round(w.draws / Math.max(1, w.frames)), uploadsPerFrame: +(w.up / Math.max(1, w.frames)).toFixed(1), uploadMBPerFrame: +(w.upB / Math.max(1, w.frames) / 1048576).toFixed(2), maxUploadMBFrame: +(w.maxUpB / 1048576).toFixed(1) }; };
  M.report = () => {
    const groups = new Map(); const add = (label, b, kind) => { const g = groups.get(label) || { label, kind, b: 0, n: 0 }; g.b += b; g.n++; groups.set(label, g); };
    let texB = 0, rbB = 0, bufB = 0, canB = 0, fbB = 0;
    for (const [, r] of M.tex) { const b = Object.values(r.levels).reduce((a, x) => a + x, 0); texB += b; add((r.label ? r.label.replace(/\d+x\d+$/, '') + ` ${r.w}x${r.h}` : `render-target texture ${r.w}x${r.h} fmt ${(r.f || 0).toString(16)}`) + ` [${r.tag}]`, b, 'texture'); }
    for (const [, r] of M.rb) { rbB += r.b; add(r.label + ` [${r.tag}]`, r.b, 'renderbuffer'); }
    for (const [, r] of M.buf) { bufB += r.b; add(`geometry buffers [${r.tag}]`, r.b, 'buffer'); }
    for (const c of M.ctx) { const e = c.canvas.deref(); if (!e) continue; const b = e.width * e.height * (4 + 4) * (c.attrs.antialias ? 4 : 1); fbB += b; add(`page canvas drawing buffer ${e.width}x${e.height}`, b, 'framebuffer'); }
    for (const w of M.canvases) { const e = w.deref(); if (!e || !e.__2d) continue; const b = e.width * e.height * 4; if (b < 4096) continue; canB += b; add(`2D canvas ${e.width}x${e.height} [${e.__tag}]`, b, 'canvas'); }
    const vids = [];
    for (const w of [...M.videos, ...[...document.querySelectorAll('video')].map(v => ({ deref: () => v }))]) { const e = w.deref(); if (!e || vids.includes(e)) continue; vids.push(e); }
    const vinfo = vids.map(v => ({ src: (M.blobs.get(v.currentSrc || v.src) || {}).src || (v.currentSrc || v.src || '').split('/').pop(), paused: v.paused, rs: v.readyState, w: v.videoWidth, h: v.videoHeight, net: v.networkState, inDoc: v.isConnected }));
    const playing = vinfo.filter(v => v.src && !v.paused);
    const FILM_FRAMES = 8; // a playing film is counted as 8 RGBA frames (decoder frames plus the copy sent to the graphics card): a rough figure
    let vidB = 0; for (const v of vids) if (!v.paused && v.videoWidth) { const b = v.videoWidth * v.videoHeight * 4 * FILM_FRAMES; vidB += b; add(`film playing ${((M.blobs.get(v.currentSrc || v.src) || {}).src || '?')} ${v.videoWidth}x${v.videoHeight}`, b, 'film'); }
    let blobB = 0; for (const [, b] of M.blobs) blobB += b.size;
    let imgB = 0; for (const [, r] of M.tex) if (r.label && r.label.startsWith('image')) imgB += r.w * r.h * 4;
    return { vidB, totalB: texB + rbB + bufB + fbB + canB + vidB, blobB, imgB, nBlobs: M.blobs.size, texB, rbB, bufB, canB, fbB, nTex: M.tex.size, nRb: M.rb.size, nBuf: M.buf.size, lost: M.lost, uploads: M.uploads, maxFrameUploads: M.maxFrameUploads, maxUploadMBFrame: +(M.maxUploadBytesFrame / 1048576).toFixed(1),
      groups: [...groups.values()].sort((a, b) => b.b - a.b), videos: vinfo, playing };
  };
})();
