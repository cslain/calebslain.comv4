// Fast tier: no browser. Run with `npm run test:fast`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const exists = f => fs.existsSync(path.join(root, f));

function walk(dir, out = []) {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) return out;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) walk(rel, out); else out.push(rel);
  }
  return out;
}

test('both pages exist and are a sane size', () => {
  for (const [f, min] of [['index.html', 1_000_000], ['lab/index.html', 1_000_000]]) {
    assert.ok(exists(f), `${f} is missing`);
    const n = fs.statSync(path.join(root, f)).size;
    assert.ok(n > min && n < 6_000_000, `${f} is ${n} bytes, expected between ${min} and 6 MB`);
    const s = read(f);
    assert.match(s, /<title>/i, `${f} has no title`);
    assert.ok(s.includes('id="intro"') && s.includes('id="enter"'), `${f} has no intro card or Enter button`);
    assert.ok(s.includes('</html>'), `${f} looks cut off`);
  }
});

test('the lab page has <base href="../">', () => {
  assert.match(read('lab/index.html'), /<base href="\.\.\/">/);
});

test('the lab intro card is the old design: CALEB SLAIN title, both buttons, hall blurred at least 4 px', () => {
  const s = read('lab/index.html');
  const card = s.slice(s.indexOf('<div id="intro"'), s.indexOf('<div id="keypad"'));
  assert.match(card, /<h1>CALEB SLAIN<\/h1>/, 'intro title is not CALEB SLAIN');
  assert.match(card, /id="enter"[^>]*>.*to explore the gallery/, 'intro has no "to explore the gallery" button');
  assert.match(card, /id="jump"[^>]*>.*to portfolio view/, 'intro has no "to portfolio view" button');
  const blur = [...s.matchAll(/#intro\s*\{[^}]*backdrop-filter:\s*blur\((\d+(?:\.\d+)?)px/g)].map(m => +m[1]);
  assert.ok(blur.length && Math.max(...blur) >= 4, 'intro backdrop blur is under 4 px');
});

const gallery = () => JSON.parse(read('data/gallery2.json'));

test('gallery data parses and has films, pictures and sizes', () => {
  const g = gallery();
  assert.ok(Array.isArray(g) && g.length > 20, 'gallery2.json should be a list of {k, v}');
  for (const e of g) assert.ok(typeof e.k === 'string' && 'v' in e, `bad entry ${JSON.stringify(e).slice(0, 80)}`);
  const groups = new Set(g.map(e => e.k.split('.')[0]));
  for (const k of ['meta', 'img', 'films']) assert.ok(groups.has(k), `no "${k}." entries`);
  for (const e of g.filter(e => e.k.startsWith('films.'))) {
    assert.ok(e.v.title && e.v.file, `${e.k} has no title or file`);
  }
});

test('every film in the gallery data has its clip on disk', () => {
  // The page turns media/x.gif into media/films/x.mp4 (see "replace(/^media\\//" in index.html).
  const missing = [];
  for (const e of gallery().filter(e => e.k.startsWith('films.'))) {
    const clip = e.v.file.replace(/^media\//, 'media/films/').replace(/\.gif$/, '.mp4');
    if (!exists(clip)) missing.push(`${e.k} -> ${clip}`);
  }
  assert.deepEqual(missing, []);
});

for (const page of ['index.html', 'lab/index.html']) {
  test(`files named inside ${page} exist (media/, images/, lab/worx/, sphere/)`, () => {
    const s = read(page);
    const found = new Set(s.match(/(?:media|images|lab\/worx|sphere)\/[A-Za-z0-9_./-]+\.(?:mp4|jpg|jpeg|png|webp|gif|json|js|mp3|ogg|wav|glb|webm|svg|bin)/g) || []);
    const missing = [...found].filter(f => !exists(f) && !exists(f.replace(/^media\//, 'media/films/').replace(/\.gif$/, '.mp4')));
    assert.deepEqual(missing, [], `${found.size} paths checked`);
  });
}

test('no git conflict markers in pages, states/ or lab/worx/', () => {
  const files = ['index.html', 'lab/index.html', ...walk('states'), ...walk('lab/worx')]
    .filter(f => !/\.(png|jpe?g|webp|gif|mp4|glb|bin|woff2?)$/i.test(f));
  const bad = [];
  for (const f of files) {
    const lines = fs.readFileSync(path.join(root, f), 'utf8').split('\n');
    lines.forEach((l, i) => { if (/^(<<<<<<<|>>>>>>>)( |$)/.test(l) || /^=======$/.test(l)) bad.push(`${f}:${i + 1}`); });
  }
  assert.deepEqual(bad.slice(0, 20), [], `${files.length} files scanned`);
});

test('lab/worx/levels.json parses', () => {
  const j = JSON.parse(read('lab/worx/levels.json'));
  assert.ok(j && typeof j === 'object' && Object.keys(j).length > 0);
});

// Safari slides a 49 px banner over the top of the page when the look is handed back. A pointer left in
// that strip freezes the look, so the page refuses the look above a guard line and Close must sit on or
// below that line: a click on a Close button above it would only ever get "Click to look around".
test('lab: Safari Close buttons sit below the banner and on or below the look guard', () => {
  const s = read('lab/index.html');
  const top = s.match(/body\.saf #aclose, body\.saf #rclose, body\.saf #mclose \{ top: (\d+)px/);
  const guard = s.match(/&&__my<(\d+)\)\{/);
  assert.ok(top, 'the Safari Close rule (body.saf ... top) was not found');
  assert.ok(guard, 'the look guard (__my<N) was not found');
  assert.ok(+guard[1] >= 50, `look guard is ${guard[1]} px, inside the 49 px banner`);
  assert.ok(+top[1] >= +guard[1], `Close is at ${top[1]} px, above the ${guard[1]} px guard line`);
});

// The loading bar counts the gallery data's bytes against this figure. When it was too small (3.25 MB against
// 5.0 MB) the bar reached its mark with a third of the data still to come and sat still.
test('lab: the loading bar\'s data size (__PAINT_BYTES) matches data/gallery2.json within 2%', () => {
  const m = read('lab/index.html').match(/window\.__PAINT_BYTES=(\d+)/);
  assert.ok(m, '__PAINT_BYTES not found');
  const size = fs.statSync(path.join(root, 'data/gallery2.json')).size;
  assert.ok(Math.abs(+m[1] - size) / size <= 0.02, `__PAINT_BYTES is ${m[1]}, the file is ${size} bytes`);
});

// Lab-only start positions and mute (Dec 16): ?at=... and ?mute=1 must not exist on the live page, and must test __LAB in the lab.
test('?at= and ?mute= are lab only', () => {
  assert.ok(!/__atGo|__SW|[?&]mute=1/.test(read('index.html')), 'the live page has the lab start-position or mute code');
  const s = read('lab/index.html');
  assert.match(s, /function __atGo\(\)\{__enterT=performance\.now\(\);__dbgEv\(\"Enter pressed\"\);if\(!__LAB\)return;/, 'the start positions do not test __LAB first');
  assert.match(s, /var pl=!\(__LAB&&\/\[\?&\]mute=1/, 'the mute switch does not test __LAB');
});

// LAB.1 fork (Dec 16): lab1/index.html is made from lab/index.html by tools/make-lab1.py, and nothing else is touched.
import { execFileSync } from 'node:child_process';
test('lab1/index.html is exactly what tools/make-lab1.py makes from the lab', () => {
  execFileSync('python3', ['tools/make-lab1.py', '--check'], { cwd: root, stdio: 'pipe' });
});
test('lab1: <base href="../">, a LAB.1 label, one loader script, the bridge', () => {
  const s = read('lab1/index.html');
  assert.match(s, /<base href="\.\.\/">/);
  assert.ok(s.includes('t.textContent="LAB.1"'), 'no LAB.1 label');
  assert.equal(s.split('src="lab1/lab1.js"').length - 1, 1);
  assert.equal(s.split('window.__L1G={').length - 1, 1);
  assert.ok(exists('lab1/lab1.js') && exists('lab1/three-bridge.js'));
});
test('lab1: the live page and the lab know nothing of LAB.1', () => {
  for (const f of ['index.html', 'lab/index.html']) assert.ok(!/__L1G|lab1\/lab1\.js/.test(read(f)), f + ' mentions LAB.1');
});
test('lab1: only the fork, its files and the tools/tests change (live page, data, media, sphere, lab untouched)', () => {
  let diff = '';
  try { diff = execFileSync('git', ['diff', '--name-only', 'origin/dev...HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return; }
  const bad = diff.split('\n').filter(f => /^(index\.html|data\/|media\/|sphere\/|lab\/)/.test(f));
  assert.deepEqual(bad, []);
});

// LAB.1 item 1, the camera finish (lab1/features/camera.js). The rendering checks are in tests/lab1-camera.test.mjs.
test('lab1 camera: has a switch, and with the switch off nothing of it is loaded', () => {
  const l = read('lab1/lab1.js'), page = read('lab1/index.html');
  assert.match(l, /camera: \{ file: '\.\/features\/camera\.js', on: false \}/, 'no camera line in FEATURES');
  assert.ok(exists('lab1/features/camera.js'));
  // a feature file is reached only through the dynamic import in lab1.js, which runs for switched-on features only
  assert.equal(l.split('import(').length - 1, 1, 'lab1.js has more than its one dynamic import');
  assert.match(l, /const names = Object\.keys\(FEATURES\)\.filter\(n => state\.features\[n\] === 'on'\)/);
  assert.match(l, /await import\(FEATURES\[n\]\.file\)/);
  for (const [f, s] of [['lab1/index.html', page], ['lab1/three-bridge.js', read('lab1/three-bridge.js')]]) assert.ok(!/camera\.js/.test(s), f + ' names camera.js');
  assert.ok(!/from\s+['"][^'"]*features\//.test(l), 'lab1.js imports a feature statically');
});
test('lab1 camera: no second three.js, no keys, no onBeforeCompile, off on phones unless asked', () => {
  const s = read('lab1/features/camera.js');
  assert.ok(!/^\s*import\s|\bimport\(|\bfrom\s+['"]|jsdelivr|unpkg|three\.module/m.test(s), 'camera.js loads something (it must use the page\'s own three.js through ctx)');
  assert.ok(!/addEventListener\(\s*['"]key/.test(s), 'camera.js listens for keys');
  assert.ok(!/onBeforeCompile/.test(s), 'camera.js uses onBeforeCompile (then it needs its own customProgramCacheKey)');
  const guard = s.indexOf("if (phone && ctx.arg('camera') === null)"), firstBuild = s.search(/proto\.render = function|new WeakMap/);
  assert.ok(guard > 0 && guard < firstBuild, 'the phone check does not come before anything is built');
  assert.match(read('lab1/index.html'), /window\.__L1G=\{[^;]*,EC:[\w$]+\}/, 'the page does not hand over its picture-chain class');
});
// LAB.1 item 8, reflections captured once (lab1/features/reflect.js). The rendering checks are in tests/lab1-reflect.test.mjs.
test('lab1 reflect: has a switch, and with the switch off nothing of it is loaded', () => {
  const l = read('lab1/lab1.js'), page = read('lab1/index.html');
  assert.match(l, /reflect: \{ file: '\.\/features\/reflect\.js', on: false \}/, 'no reflect line in FEATURES');
  assert.ok(exists('lab1/features/reflect.js'));
  for (const [f, s] of [['lab1/index.html', page], ['lab1/three-bridge.js', read('lab1/three-bridge.js')]]) assert.ok(!/reflect\.js/.test(s), f + ' names reflect.js');
  assert.ok(!/features\/reflect/.test(read('lab1/features/camera.js') + read('lab1/features/gun.js')), 'another feature loads reflect.js');
});
test('lab1 reflect: no second three.js, no keys, no onBeforeCompile, one strength number, off on phones unless asked, builds nothing before the checks', () => {
  const s = read('lab1/features/reflect.js');
  assert.ok(!/^\s*import\s|\bimport\(|\bfrom\s+['"]|jsdelivr|unpkg|three\.module/m.test(s), 'reflect.js loads something (it must use the page\'s own three.js through ctx)');
  assert.ok(!/addEventListener\(\s*['"]key/.test(s), 'reflect.js listens for keys');
  assert.ok(!/onBeforeCompile/.test(s.replace(/^\/\/.*$/gm, '')), 'reflect.js uses onBeforeCompile in code (then each material needs its own customProgramCacheKey)');
  assert.match(s.split('\n').slice(0, 60).join('\n'), /^const STRENGTH = [\d.]+;/m, 'the strength number is not at the top of the file');
  assert.match(s, /ctx\.arg\('reflect'\)/, 'no address override');
  const guard = s.indexOf("if (phone && ctx.arg('reflect') === null)"), firstBuild = s.search(/new WebGLCubeRenderTarget|new CubeCamera|new PMREMGenerator|ctx\.tick\(/);
  assert.ok(guard > 0 && guard < firstBuild, 'the phone check does not come before anything is built');
  assert.ok(!/ctx\.onRender\(/.test(s), 'reflect.js hooks every draw of the page');
  assert.equal(s.split('rn.render(').length - 1, 1, 'the cube picture is drawn in one place only');
  assert.match(read('lab1/index.html'), /CubeCamera:[\w$]+,WebGLCubeRenderTarget:[\w$]+,PMREMGenerator:[\w$]+/, 'the page does not hand over its cube classes');
});
// LAB.1 gun (batch E)
test('lab1 gun module: every material with onBeforeCompile has its own customProgramCacheKey; edit noted at the top', () => {
  const s = read('lab1/props/LAB1-Desert.js');
  assert.ok(/onBeforeCompile/.test(s));
  assert.match(s, /for \(const mat of \[alloy,satin\]\) mat\.customProgramCacheKey = \(\) => 'lab1-desert-' \+ mat\.name;/);
  assert.match(s.split('\n').slice(0, 4).join('\n'), /customProgramCacheKey/, 'the edit is not noted at the top of the file');
  assert.ok(!/^import /m.test(s) && !/from ['"]three['"]/.test(s), 'the module must take THREE as an argument, not import a second copy');
});
test('lab1: the gun code loads only when its switch is on; the live page and lab carry none of it', () => {
  const l = read('lab1/lab1.js');
  assert.match(l, /state\.features\[n\] = master && isOn\(n, f\.on\)/);
  assert.match(l, /filter\(n => state\.features\[n\] === 'on'\)/, 'features are loaded without checking their switch');
  assert.ok(!/features\/gun|LAB1-Desert/.test(read('lab1/index.html')), 'the fork page itself names the gun files');
  const g = read('lab1/features/gun.js');
  assert.ok(/import\('\.\.\/props\/LAB1-Desert\.js'\)/.test(g) && !/^import /m.test(g), 'the model must be a dynamic import inside the build');
  assert.match(g, /ctx\.arg\('gun'\) === 'rifle'/);
});

test('lab1 gun sound: the recordings and their source note are in lab1/props/sfx, SHOT_POOL names files that exist, echo off by default with ?gunecho, nothing from the old files is left', () => {
  const g = read('lab1/features/gun.js'), src = read('lab1/props/sfx/SOURCE.md');
  for (const f of ['pistol-45-1', 'pistol-45-2', 'revolver-38-1', 'revolver-38-2', 'rifle-winchester-1', 'rifle-winchester-2']) assert.ok(exists('lab1/props/sfx/' + f + '.mp3'), f + ' is missing');
  assert.ok(!/(near|far)\.mp3/.test(g + src) && !exists('lab1/props/sfx/revolver-near.mp3'), 'the old near and far files are still named or present');
  assert.match(src, /The Free Firearm Sound Library/); assert.match(src, /CC0/); assert.match(src, /V_22P/); assert.match(src, /L_17P/);
  assert.match(src, /Cut to one shot, fixed gain, no other processing/);
  assert.match(g, /const SHOT_POOL = \{ revolver: \[\['pistol-45-1', 0\.4\], \['pistol-45-2', 0\.4\], \['revolver-38-2', 0\.2\]\], rifle: \[\['rifle-winchester-1', 1\]\] \}/);
  assert.match(src, /A_34P/); assert.match(src, /A_42P/); assert.ok(/ctx\.arg\('gunecho'\)/.test(g));
  assert.match(g, /const ECHO = false/); assert.match(g, /const ECHOES = \[\[0\.42, 0\.26, 2200\], \[0\.95, 0\.11, 1200\]\]/);
  assert.match(g, /RATE_SPREAD = 0\.02/);
});
// docs/todo.md row 23: Space hops, C crouches, Return or P open the portfolio view, Shift+P is the lab radio. Rendering check: tests/jump-crouch.test.mjs.
test('lab keys: Space hops, C crouches, Return or P open the portfolio view, the radio is Shift+P, the hint bar says so', () => {
  const s = read('lab/index.html');
  assert.ok(!s.includes('(i.code==="KeyC"||i.code==="Space")&&gp()'), 'C or Space still open the portfolio view');
  assert.ok(s.includes('i.code==="Space"&&!i.repeat&&__hop()'), 'Space does not start the hop');
  assert.ok(s.includes('xs.has("KeyC")&&!mn?.5:0'), 'C does not drive the crouch');
  assert.ok(/i\.code==="Enter"&&!__jcGuard\(i,1\)\|\|i\.code==="KeyP"&&!i\.shiftKey/.test(s), 'Return and P (without Shift) do not open the portfolio view');
  assert.ok(s.includes('i.code==="Enter"&&!__jcGuard(i,1)&&i.preventDefault()'), 'Return is not kept from clicking the button the portfolio view focuses (it opened and closed at once)');
  assert.ok(s.includes('i.code==="KeyP"&&i.shiftKey&&__LAB&&__radPanel()'), 'the lab radio panel is not on Shift+P');
  assert.ok(s.includes('e.code==="KeyP"&&e.shiftKey&&__radPanel()'), 'the radio panel\'s own P key is not Shift+P');
  assert.ok(!/KeyC"\|\|i\.code==="Space"\)&&Xh\(\)/.test(s), 'C or Space still close the portfolio view');
  assert.ok(s.includes('+__jy-__ld-__cr}'), 'the eye height does not take the hop and crouch');
  const bar = s.slice(s.indexOf('<div id="bar">'), s.indexOf('<button id="resume"'));
  assert.ok(/<b>Space<\/b>(?: |&nbsp;)hop/.test(bar) && /<b>C<\/b>(?: |&nbsp;)crouch/.test(bar) && /<b>P<\/b>(?: |&nbsp;)portfolio/.test(bar), 'the hint bar does not list Space, C and P');
  assert.ok(!/id="catalogue"[^>]*\(Space\)/.test(s), 'the Portfolio view button still says Space');
  assert.ok(read('lab1/features/gun.js').includes("'KeyU'"), 'the gun\'s put-down key moved off U');
});

// The lock pad's guide and opening (Dec 17): the page un-hides #codeis only when every piece is found and the pad reads it; PAD_OPENING and the lab-only ?padopen= are in the door.
test('pad: the guide follows #codeis (hidden until every piece is found); PAD_OPENING is a known opening; ?padopen= is lab only', () => {
  assert.match(read('lab/index.html'), /getElementById\("codeis"\)\.hidden=!\w+\(\)|\w+\("codeis"\)\.hidden=!\w+\(\)/, 'the page no longer hides #codeis until every piece is found');
  const d = read('lab/worx/doors.js'), m = d.match(/^const PAD_OPENING='(\w+)'/m);
  assert.ok(m, 'no PAD_OPENING constant in doors.js');
  assert.match(d, /const TABLE=\{[^}]*\b(D2|E)\b/, 'the opening table is missing');
  assert.ok(new RegExp(`\\b${m[1]}:`).test(d.match(/const TABLE=\{[^}]*\}/)[0]), `PAD_OPENING '${m[1]}' is not in the table`);
  assert.match(d, /querySelector\('base\[href\]'\)\)\{const q=new URLSearchParams\(location\.search\)\.get\('padopen'\)/, '?padopen= is not guarded by the lab-only <base> check');
  assert.ok(!/padopen/.test(read('index.html')), 'the live page knows ?padopen=');
});

// Dec 17: the stairwell behind the lock door. With wooden walls none of the black-space pieces may be in the scene (tests/stairs-closed.test.mjs is the
// browser check). Here: the pieces are never added to the scene where they are made, only by voidSet, and voidSet is driven by the level alone.
test('doors.js: the black-space stairwell pieces enter the scene only through voidSet, and only when the level says void', () => {
  const d = read('lab/worx/doors.js');
  for (const n of ['void_', 'space', 'foot', 'rim', 'ceilArt', 'b', 'l']) assert.ok(!new RegExp('D\\.parent\\.add\\(' + n + '\\)').test(d), `doors.js adds ${n} to the scene directly`);
  assert.match(d, /const VOID=\[void_,space,foot,rim,ceilArt,\.\.\.stNeon\]/, 'the black-space set is not the six kinds of piece');
  assert.match(d, /fitSpace=P=>\{const wd=window\.__STWOOD!==false,on=P>=0&&!!cur\?\.tall;voidSet\(!wd\);/, 'fitSpace does not put the set in or out by the level first');
  assert.match(d, /space\.visible=foot\.visible=rim\.visible=on&&!wd;/, 'the ceiling window and its border are shown with wooden walls');
  assert.match(d, /spaceView=cam=>openK>\.02&&space\.visible&&!!space\.parent&&/, 'the door picture is still drawn for a ceiling window that is not in the scene');
  assert.equal(JSON.parse(read('lab/worx/levels.json')).stairWalls, 'wood');
});
