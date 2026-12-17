// Injected after tests/lib/gpumem.js by tests/phone-ledger.mjs: remembers where in the page each texture and picture buffer was made
// (the call stack as function@line:column), so the ledger can say what each one is. window.__SITE.get(glObject) gives the string.
(() => {
  const P = WebGL2RenderingContext.prototype;
  const S = window.__SITE = new WeakMap();
  const pos = () => (new Error().stack || '').split('\n').slice(3, 22).map(l => {
    l = l.trim().replace(/^at /, '');
    const m = /^(?:(.*?) \()?.*?([^/():]*):(\d+):(\d+)\)?$/.exec(l);
    return m ? `${m[1] || ''}@${m[2]}:${m[3]}:${m[4]}` : l;
  }).join(' < ');
  for (const n of ['createTexture', 'createRenderbuffer']) {
    const o = P[n];
    P[n] = function () { const r = o.apply(this, arguments); try { S.set(r, pos()); } catch (e) { } return r; };
  }
  // the estimate every quarter second from the first moment of the page, so the heaviest moment of loading is on record
  const L = window.__LEDGER_LINE = { peakB: 0, peakAt: 0, peakStep: '', line: [] };
  let k = 0;
  setInterval(() => {
    try {
      const b = window.__MEM.report().totalB, t = performance.now();
      if (b > L.peakB) { L.peakB = b; L.peakAt = t; const m = document.getElementById('loadmsg'); L.peakStep = m ? m.textContent : ''; }
      if (k++ % 8 === 0) L.line.push([Math.round(t / 1000), Math.round(b / 1048576)]);
    } catch (e) { }
  }, 250);
})();
