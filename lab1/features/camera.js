// LAB.1 item 1: one camera finish. Switch: ?camera=0 off, ?camera=0.5 half strength, ?camera=1 full.
//
// WHAT IT DOES
//   The lab finishes each frame with separate steps: a glow (the bloom: 13 draws into 11 buffers that grow with the screen), the
//   tone curve, and in the green gallery a grade (vignette, saturation, contrast, tints, grain). This file swaps those for ONE
//   full-picture draw that does all of it:
//     soft shoulder    the brightest parts ease into white instead of clipping
//     halation         the glow close round lamps, screens and the skylight turns warm (what film does when bright light
//                      bounces inside the stock); the wide, soft part of the glow keeps its colour and its strength, so a
//                      room stays as bright as it was dialled
//     edge fringe      a faint red/blue split toward the picture's corners, as a lens gives
//     vignette         the lab's, but as a lens darkens (less light arrives) instead of a grey veil laid on top: bright things
//                      near the edge stay bright
//     grain            heavier in the shadows, nearly gone in the highlights
//   The glow needs blurred copies of the bright parts: eleven small draws into ten small buffers of a fixed size (about 270
//   lines tall and down, about 2.8 MB in all whatever the screen), next to the one full-picture draw. Its reach in screen
//   pixels is kept the same as the lab's glow at every picture size.
//
// DIALS PER ROOM
//   The room's own dials in the tilde panel still drive it: Exposure, Glow, Glow threshold, Doorway glow, Vignette, Saturation,
//   Contrast and the two tints are read every frame from the lab's own (switched off) steps, so a look he has dialled keeps its
//   numbers. The white gallery has no grade dials; its share is in LOOK.white below.
//
// HOW IT PLUGS IN
//   The page's picture chains (one per world, rebuilt by the page when the quality changes) are left as they are. Just before a
//   chain draws, its glow, tone-curve and grade steps are switched off and this file's step is switched on in the tone curve's
//   place; straight after, the page's switches are put back. With LAB1.camera.set('strength', 0) nothing is touched at all.
//   Nothing here is built unless the switch is on. Phones: off unless the address says ?camera=1 (see the end of this file).

// ---- THE LOOK: every number is a multiplier, 1 = as designed, 0 = that part off. ----
const LOOK = {
  strength: 1,     // warmth, shoulder, fringe and grain all at once (the address: ?camera=0.5). 0 = the lab's own steps, untouched
  warmth: 1,       // how warm the glow is close to a lamp or a screen (0 = the lab's glow colour)
  glow: 1,         // the whole glow, on top of the room's Glow dial
  shoulder: 1,     // how gently the highlights ease into white
  fringe: 1,       // colour split at the corners: 1 = about one pixel each way at the very corner of a 1080-line picture
  grain: 1,        // 1 = a little over the lab's grain in the shadows, a quarter of it in the highlights
  vignette: 1,     // times the room's Vignette dial
  white: { vignette: .1, grain: .6 },   // the white gallery (it has no Vignette dial of its own)
};
// Each can be set from the address (?camera.warmth=1.5&camera.fringe=0) or live: LAB1.camera.set('warmth', 1.5)

// The glow is five blurred layers, tight to wide, weighted as the lab's glow weights its five (so its reach and strength match).
// WARM: the colour each layer is multiplied by at warmth 1, tight first; each keeps the layer's brightness (only its hue moves).
const WARM = [[1.45, .9, .5], [1.3, .94, .62], [1.12, .98, .85], [1, 1, 1], [1, 1, 1]];
const RADII = [3, 5, 7, 9, 11];                    // blur reach of each layer, the lab's glow's own numbers: in pixels of a layer that
                                                  // is 1/2, 1/4 ... 1/32 of the picture, so the reach is scaled to this file's fixed sizes
const GLOW_ROWS = 270;                            // height in lines of the tightest layer's buffer; each next one is half
const SHOULDER_KNEE = .8, SHOULDER_WIDTH = 3;     // in exposed light: where the easing starts, and how long it takes
const VIG_POWER = 1.15;                           // turns the dial's "darken the picture by" into "let this much less light in"
const FRINGE_PX = 1.1, GRAIN = .011;

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
// bright parts only, shrunk: the same soft threshold as the lab's glow, and its "Doorway glow" dial (the other world's picture
// in the doorway is marked with alpha 0.5 and glows less)
const FRAG_BRIGHT = `uniform sampler2D tDiffuse; uniform vec2 uStep; uniform float uTh; uniform float uKnee; uniform float uPG; varying vec2 vUv;
vec3 bp(vec2 o){ vec4 t=texture2D(tDiffuse,vUv+o*uStep); vec3 c=clamp(t.rgb,0.0,64.0)*mix(1.0,uPG,step(abs(t.a-0.5),0.12));
  return c*smoothstep(uTh,uTh+uKnee,dot(c,vec3(0.2126,0.7152,0.0722))); }
void main(){ gl_FragColor=vec4(0.25*(bp(vec2(-1.0,-1.0))+bp(vec2(1.0,-1.0))+bp(vec2(-1.0,1.0))+bp(vec2(1.0,1.0))),1.0); }`;
// one direction of a layer's blur: the same wide, nearly flat kernel the lab's glow uses (up to 21 fetches, on tiny buffers)
const FRAG_BLUR = `uniform sampler2D tDiffuse; uniform vec2 uDir; uniform float uR; varying vec2 vUv;
void main(){ float ws=1.0; vec3 c=texture2D(tDiffuse,vUv).rgb;
  for(int i=1;i<11;i++){ float x=float(i); if(x>=uR) break; float w=exp(-0.5*x*x/(uR*uR));
    c+=(texture2D(tDiffuse,vUv+uDir*x).rgb+texture2D(tDiffuse,vUv-uDir*x).rgb)*w; ws+=2.0*w; }
  gl_FragColor=vec4(c/ws,1.0); }`;
// the finish. Tone curves are three.js r170's own (ACES filmic in the green gallery, Neutral in the white one).
const FRAG_FINISH = `uniform sampler2D tDiffuse; uniform sampler2D tG0; uniform sampler2D tG1; uniform sampler2D tG2; uniform sampler2D tG3; uniform sampler2D tG4;
uniform vec3 uG0; uniform vec3 uG1; uniform vec3 uG2; uniform vec3 uG3; uniform vec3 uG4;
uniform float uExp; uniform float uTM; uniform float uFringe; uniform float uShK; uniform float uShW; uniform float uVigP;
uniform float uVig; uniform float uSat; uniform float uCon; uniform float uAmt; uniform vec3 uSh; uniform vec3 uHi; uniform float uGrain; uniform float uTime;
varying vec2 vUv;
vec3 l1Fit(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return a/b; }
vec3 l1Aces(vec3 color){
  const mat3 ACESInputMat=mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777));
  const mat3 ACESOutputMat=mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602));
  color*=1.0/0.6; color=ACESInputMat*color; color=l1Fit(color); color=ACESOutputMat*color; return clamp(color,0.0,1.0); }
vec3 l1Neutral(vec3 color){
  const float StartCompression=0.8-0.04; const float Desaturation=0.15;
  float x=min(color.r,min(color.g,color.b)); float offset=x<0.08?x-6.25*x*x:0.04; color-=offset;
  float peak=max(color.r,max(color.g,color.b)); if(peak<StartCompression) return color;
  float d=1.0-StartCompression; float newPeak=1.0-d*d/(peak+d-StartCompression); color*=newPeak/peak;
  float g=1.0-1.0/(Desaturation*(peak-newPeak)+1.0); return mix(color,vec3(newPeak),g); }
float l1Hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453); }
void main(){
  vec2 q=vUv-0.5;
  // edge fringe: red and blue are read a little nearer to and further from the centre, growing toward the corners
  vec2 off=q*(uFringe*2.0*dot(q,q));
  vec3 c=vec3(texture2D(tDiffuse,vUv-off).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv+off).b);
  // the glow, tight to wide, added as light; the tight layers carry the warm halation
  c+=texture2D(tG0,vUv).rgb*uG0+texture2D(tG1,vUv).rgb*uG1+texture2D(tG2,vUv).rgb*uG2+texture2D(tG3,vUv).rgb*uG3+texture2D(tG4,vUv).rgb*uG4;
  // vignette as light falling off toward the corners (same shape and dial as the lab's, applied before the tone curve)
  float v=smoothstep(0.85,0.2,length(q*vec2(1.0,0.85)));
  c*=pow(mix(1.0-uVig,1.0,v),uVigP);
  c=max(c,0.0)*uExp;
  // soft shoulder: above the knee each colour is eased down, so the brightest parts arrive at white later and more gently
  if(uShW>0.0){ vec3 e=max(c-uShK,0.0); c=min(c,vec3(uShK))+e/(1.0+e/uShW); }
  if(uTM>5.5) c=l1Neutral(c); else if(uTM>3.5) c=l1Aces(c); else c=clamp(c,0.0,1.0);
  c=mix(pow(c,vec3(0.41666))*1.055-vec3(0.055),c*12.92,vec3(lessThanEqual(c,vec3(0.0031308))));
  // the room's grade dials, as the lab applies them
  float l=dot(c,vec3(0.299,0.587,0.114));
  vec3 g=mix(vec3(l),c,uSat);
  g=g*g*(3.0-2.0*g)*uCon+g*(1.0-uCon);
  g+=uSh*(1.0-smoothstep(0.0,0.5,l))+uHi*smoothstep(0.35,1.0,l);
  c=mix(c,g,uAmt);
  // grain: heavier in the shadows, easing off toward the highlights, and a little lighter again in pure black
  float l2=dot(c,vec3(0.299,0.587,0.114));
  float n=l1Hash(gl_FragCoord.xy)+l1Hash(gl_FragCoord.yx*1.37+11.0)-1.0;
  c+=n*uGrain*mix(1.5,0.35,smoothstep(0.04,0.7,l2))*(0.5+0.5*smoothstep(0.0,0.03,l2));
  gl_FragColor=vec4(c,1.0); }`;

export default function camera(ctx) {
  const EC = ctx.G.EC, state = window.LAB1;
  if (!EC) { state.features.camera = 'failed'; state.errors.push('camera: the page did not hand over its picture chain'); return; }
  // Phones: off unless asked for (?camera=1). The lab gives a phone at Low no glow at all, so this finish would add its ten
  // small buffers there, and it has not been seen on an iPhone.
  const phone = 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
  if (phone && ctx.arg('camera') === null) { state.features.camera = 'off (phone)'; return; }

  const S = JSON.parse(JSON.stringify(LOOK));
  const num = (v, d) => (v === null || v === '' || !isFinite(+v) ? d : Math.max(0, +v));
  S.strength = num(ctx.arg('camera'), 1);
  for (const k of ['warmth', 'glow', 'shoulder', 'fringe', 'grain', 'vignette']) S[k] = num(ctx.arg('camera.' + k), S[k]);

  const rn = ctx.renderer, hooks = new WeakMap(), live = new Set();
  let SM = null, FSQ = null, epoch = 0;

  function makePass(composer) {
    const RT = composer.renderTarget1.constructor, type = composer.renderTarget1.texture.type;
    const U = v => ({ value: v });
    const mat = (frag, uniforms) => new SM({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false });
    const mBright = mat(FRAG_BRIGHT, { tDiffuse: U(null), uStep: U([0, 0]), uTh: U(1), uKnee: U(1), uPG: U(1) });
    const mBlur = mat(FRAG_BLUR, { tDiffuse: U(null), uDir: U([0, 0]), uR: U(3) });
    const u = { tDiffuse: U(null), uExp: U(1), uTM: U(4), uFringe: U(0), uShK: U(SHOULDER_KNEE), uShW: U(0), uVigP: U(VIG_POWER),
      uVig: U(0), uSat: U(1), uCon: U(0), uAmt: U(1), uSh: U([0, 0, 0]), uHi: U([0, 0, 0]), uGrain: U(0), uTime: U(0) };
    for (let i = 0; i < 5; i++) { u['tG' + i] = U(null); u['uG' + i] = U([0, 0, 0]); }
    const mFinish = mat(FRAG_FINISH, u);
    const qBright = new FSQ(mBright), qBlur = new FSQ(mBlur), qFinish = new FSQ(mFinish);
    let W = 2, H = 2, T = null;   // T: the glow's buffers, two per layer, made the first time a glow is asked for
    const sizes = () => { const d = Math.max(2, Math.round(H / GLOW_ROWS)), a = []; for (let i = 0, w = W / d, h = H / d; i < 5; i++, w /= 2, h /= 2) a.push([Math.max(2, Math.round(w)), Math.max(2, Math.round(h))]); return [a, d]; };
    const draw = (quad, target) => { rn.setRenderTarget(target); quad.render(rn); };
    const pass = {
      isLab1Camera: true, enabled: false, needsSwap: true, clear: false, renderToScreen: false, cfg: null,
      setSize(w, h) { W = w; H = h; if (T) { const [a] = sizes(); T.forEach((t, i) => t.setSize(...a[i >> 1])); } },
      bytes() { return T ? T.reduce((s, t) => s + t.width * t.height * 8, 0) : 0; },
      render(renderer, writeBuffer, readBuffer) {
        const c = this.cfg, src = readBuffer.texture;
        if (c.glow > 0) {
          const [a, d] = sizes();
          if (!T) T = a.flatMap(s => [0, 1].map(() => new RT(s[0], s[1], { type, depthBuffer: false })));
          const bu = mBright.uniforms;
          bu.tDiffuse.value = src; bu.uStep.value = [d / 4 / W, d / 4 / H]; bu.uTh.value = c.th; bu.uKnee.value = Math.max(1e-3, c.knee); bu.uPG.value = c.pg;
          draw(qBright, T[1]);
          // each layer: across into its first buffer, down into its second; the next layer starts from that, at half the size
          for (let i = 0, from = T[1]; i < 5; i++) {
            const x = T[2 * i], y = T[2 * i + 1];
            mBlur.uniforms.uR.value = RADII[i] * 2 / d;   // d: how much smaller than the picture the first layer is (the lab's is 2)
            mBlur.uniforms.tDiffuse.value = from.texture; mBlur.uniforms.uDir.value = [1 / a[i][0], 0]; draw(qBlur, x);
            mBlur.uniforms.tDiffuse.value = x.texture; mBlur.uniforms.uDir.value = [0, 1 / a[i][1]]; draw(qBlur, y);
            from = y;
          }
        }
        // the lab's glow weights its five layers by 1, .8, .6, .4, .2, turned toward the wide ones by its radius. Its last step
        // then adds the sum times its own alpha, which is the Glow dial times the five weights (3 in all): so the dial counts twice
        for (let i = 0; i < 5; i++) {
          const f = 1 - .2 * i, k = c.glow * c.gain * (f + (1.2 - 2 * f) * c.radius);
          u['tG' + i].value = c.glow > 0 ? T[2 * i + 1].texture : src;
          u['uG' + i].value = WARM[i].map(x => k * (1 + (x - 1) * c.warmth));
        }
        u.tDiffuse.value = src; u.uExp.value = renderer.toneMappingExposure; u.uTM.value = renderer.toneMapping;
        u.uFringe.value = c.fringe * FRINGE_PX * (H / 1080) / (.5 * Math.hypot(W, H));
        u.uShW.value = c.shoulder > 0 ? SHOULDER_WIDTH / c.shoulder : 0;
        u.uVig.value = c.vig; u.uSat.value = c.sat; u.uCon.value = c.con; u.uAmt.value = c.amt; u.uSh.value = c.sh; u.uHi.value = c.hi;
        u.uGrain.value = c.grain * GRAIN; u.uTime.value = performance.now() % 1e3 / 1e3;
        if (this.renderToScreen) rn.setRenderTarget(null); else { rn.setRenderTarget(writeBuffer); if (this.clear) rn.clear(); }
        qFinish.render(rn);
      },
      dispose() { live.delete(pass); if (T) T.forEach(t => t.dispose()); T = null; for (const q of [qBright, qBlur, qFinish]) { q.material.dispose(); q.dispose(); } },
    };
    live.add(pass);
    return pass;
  }

  // Find the lab's glow, tone-curve and grade steps in a chain and put this file's step where the tone curve is.
  function hook(composer) {
    const P = composer.passes, old = P.findIndex(p => p.isLab1Camera);
    if (old >= 0) P.splice(old, 1)[0].dispose();
    const out = P.find(p => p.uniforms && p.uniforms.toneMappingExposure && p.fsQuad);
    if (!out) return null;   // not one of the page's two picture chains: left alone
    const shaderPass = P.find(p => p.material && p.material.isShaderMaterial && !p.material.isRawShaderMaterial && p.fsQuad);
    if (!shaderPass && !SM) return null;
    SM = SM || shaderPass.material.constructor; FSQ = FSQ || out.fsQuad.constructor;
    const h = { out, bloom: P.find(p => p.highPassUniforms && 'strength' in p) || null, grade: P.find(p => p.uniforms && p.uniforms.uVig && p.uniforms.uSat) || null, fin: makePass(composer) };
    P.splice(P.indexOf(out), 0, h.fin);
    h.fin.setSize(composer.renderTarget1.width, composer.renderTarget1.height);
    h.n = P.length; h.epoch = -1;
    return h;
  }

  const proto = EC.prototype, orig = proto.render;
  proto.render = function (dt) {
    if (!(S.strength > 0)) return orig.call(this, dt);
    let h = hooks.get(this);
    if (h === undefined || (h && h.n !== this.passes.length)) { h = hook(this); hooks.set(this, h); }
    const b = h && h.bloom, o = h && h.out, g = h && h.grade;
    if (!h || o.enabled === false) return orig.call(this, dt);
    // the lab's glow is not drawn while this finish is on, so its eleven buffers are given back (three.js makes them again if it is ever drawn)
    if (h.epoch !== epoch) { h.epoch = epoch; if (b && b.dispose) b.dispose(); }
    const be = b && b.enabled, ge = g && g.enabled, s = S.strength, shown = this.renderToScreen;   // not shown: the picture of this world made for the doorway
    const w = g ? null : S.white, gu = g && ge !== false ? g.uniforms : null, pg = b && b.materialHighPassFilter && b.materialHighPassFilter.uniforms.uPG;
    h.fin.cfg = {
      glow: b && be !== false ? b.strength * S.glow : 0, gain: b ? 3 * b.strength : 0, radius: b ? b.radius : 0, warmth: S.warmth * s,
      th: b ? b.threshold : 1, knee: b ? b.highPassUniforms.smoothWidth.value : 1, pg: pg ? pg.value : 1,
      shoulder: S.shoulder * s,
      // the doorway picture is shown inside the other world's frame, which gets its own fringe, vignette and grain
      fringe: shown ? S.fringe * s : 0,
      grain: shown ? S.grain * s * (w ? w.grain : 1) : 0,
      vig: !shown ? 0 : w ? w.vignette * S.vignette * s : gu ? gu.uVig.value * gu.uAmt.value * S.vignette : 0,
      sat: gu ? gu.uSat.value : 1, con: gu ? gu.uCon.value : 0, amt: gu ? gu.uAmt.value : 0,
      sh: gu ? gu.uSh.value.toArray() : [0, 0, 0], hi: gu ? gu.uHi.value.toArray() : [0, 0, 0],
    };
    if (b) b.enabled = false; if (g) g.enabled = false; o.enabled = false; h.fin.enabled = true;
    try { return orig.call(this, dt); }
    finally { if (b) b.enabled = be; if (g) g.enabled = ge; o.enabled = true; h.fin.enabled = false; }
  };

  // LAB1.camera: the numbers, live. set('strength', 0) hands every frame back to the lab's own steps (for on/off pictures).
  state.camera = {
    look: S,
    set(k, v) { if (k in S && typeof S[k] === 'number') { S[k] = Math.max(0, +v) || 0; epoch++; } return S; },
    stats: () => ({ chains: live.size, bufferBytes: [...live].reduce((s, p) => s + p.bytes(), 0), last: [...live].map(p => p.cfg) }),   // last: what each chain's finish was last given
  };
}
