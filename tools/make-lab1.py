#!/usr/bin/env python3
"""Builds lab1/index.html from lab/index.html (the LAB.1 fork), then checks it.

  python3 tools/make-lab1.py           write lab1/index.html
  python3 tools/make-lab1.py --check   exit 1 if lab1/index.html is not what this script makes from the lab

The fork differs from the lab by three insertions and one label change, nothing else:
  1. the label in the FORK block reads "LAB.1" (the lab's reads "Lab build");
  2. a bridge, `window.__L1G`, put just before `window.__gallery={ready:!0,` in the main script. The page is minified, so the bridge
     hands LAB.1's own files the things they need (the page's three.js classes, renderer, scene, camera, player, sound) under stable
     names. The minified names are looked up in the lab's text here, so a rebuilt lab is followed automatically; if one cannot be
     found this script stops and says which;
  3. one <script type="module" src="lab1/lab1.js"> before </body>. Everything LAB.1 does lives in lab1/*.js and lab1/props/*.js.
Nothing is changed in lab/. Run this again whenever the lab changes, and commit the result.
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
LAB, OUT = ROOT / 'lab/index.html', ROOT / 'lab1/index.html'

KEY = 'window.__gallery={ready:!0,'
# three.js classes the page bundles, found by the type string each class sets in its constructor
CLASSES = ['Object3D', 'Group', 'Mesh', 'Scene', 'BufferGeometry', 'MeshStandardMaterial', 'MeshBasicMaterial', 'HemisphereLight',
           'BoxGeometry', 'CylinderGeometry', 'SphereGeometry', 'LatheGeometry', 'ExtrudeGeometry', 'TubeGeometry',
           'CatmullRomCurve3', 'LineCurve3', 'CubicBezierCurve3', 'Shape', 'CubeCamera', 'WebGLCubeRenderTarget', 'PMREMGenerator',
           'Raycaster', 'CanvasTexture', 'ShaderMaterial', 'PlaneGeometry']   # the last two: Willy's Revolver (its jade light)
# classes with no `this.type=` line: found by another text from their constructor (features/reflect.js uses all three)
BY_TEXT = {'WebGLCubeRenderTarget': 'this.isWebGLCubeRenderTarget=!0', 'PMREMGenerator': 'this._pingPongRenderTarget=null,this._lodMax=0',
           'Raycaster': 'this.ray=new', 'CanvasTexture': 'this.isCanvasTexture=!0'}   # Raycaster and CanvasTexture: features/gun.js (bullet holes)


def class_name(s, t):
    """Minified name of the class whose constructor (or `static get type`) names type t."""
    for pat in ((BY_TEXT[t],) if t in BY_TEXT else ('this.type="%s"' % t, 'static get type(){return"%s"}' % t)):
        i = s.find(pat)
        if i < 0:
            continue
        head = s[max(0, i - 1500):i]
        m = None
        for m in re.finditer(r'(?:([\w$]+)=class\b|\bclass ([\w$]+))', head):
            pass
        if m:
            return m.group(1) or m.group(2)
    raise SystemExit('make-lab1: cannot find the class for ' + t)


def build(lab):
    wx = re.search(r'window\.__WXG=\{ft:([\w$]+),rn:([\w$]+),lit:[^,]+,eye:\(\)=>([\w$]+),inWhite:\(\)=>([\w$]+)\(\)', lab)
    if not wx:
        raise SystemExit('make-lab1: the window.__WXG line of the lab has changed; update tools/make-lab1.py')
    ft, rn, eye, inwhite = wx.groups()
    au = re.search(r'function ([\w$]+)\(\)\{if\(!([\w$]+)\)\{let i=window\.AudioContext\|\|window\.webkitAudioContext;if\(!i\)return null;\2=new i;'
                   r'let e=\2\.createDynamicsCompressor\(\).{0,2500}?\}e\.connect\(\2\.destination\),([\w$]+)=e\}', lab, re.S)
    if not au:
        raise SystemExit('make-lab1: the page\'s audio setup function has changed; update tools/make-lab1.py')
    audio, _, bus = au.groups()
    snd = re.search(r'var ([\w$]+)=!\(__LAB&&/\[\?&\]mute=1', lab)
    if not snd:
        raise SystemExit('make-lab1: the page\'s sound switch (M key) was not found')
    db = re.search(r'([\w$]+)\.dblk=[\w$]+\.slice\(', lab)
    if not db:
        raise SystemExit('make-lab1: the desert\'s walk-blocking list (.dblk) was not found')
    cls = ','.join('%s:%s' % (c, class_name(lab, c)) for c in CLASSES)
    ec = re.search(r'([\w$]+)=class\{constructor\(e,t\)\{if\(this\.renderer=e,this\._pixelRatio=e\.getPixelRatio\(\)', lab)   # EffectComposer (features/camera.js)
    if not ec:
        raise SystemExit('make-lab1: the page\'s EffectComposer class was not found')
    # audio(): the page's AudioContext (created or resumed as the page does); bus(): the page's compressor the other sounds go through;
    # on(): whether sound is on (the M key and ?mute=1); blocks(): the desert's list of rectangles {x0,x1,z0,z1} the visitor cannot walk into;
    # EC: the page's picture-chain class (features/camera.js)
    return ('window.__L1G={v:1,C:{%s},ft:%s,rn:%s,eye:()=>%s,inWhite:()=>%s(),audio:()=>%s(),bus:()=>%s,on:()=>%s,blocks:()=>%s.dblk,EC:%s},'
            % (cls, ft, rn, eye, inwhite, audio, bus, snd.group(1), db.group(1), ec.group(1)))


def make():
    lab = LAB.read_text()
    if lab.count(KEY) != 1 or lab.count('</body>') != 1 or lab.count('t.textContent="Lab build"') != 1:
        raise SystemExit('make-lab1: the lab page no longer has the anchors this script edits')
    out = lab.replace('t.textContent="Lab build"', 't.textContent="LAB.1"')
    out = out.replace(KEY, build(lab) + KEY)
    out = out.replace('</body>', '<script type="module" src="lab1/lab1.js"></script>\n</body>')
    return out


if __name__ == '__main__':
    want = make()
    if '--check' in sys.argv:
        have = OUT.read_text() if OUT.exists() else ''
        if have != want:
            print('lab1/index.html is not what tools/make-lab1.py makes from lab/index.html; run: python3 tools/make-lab1.py')
            sys.exit(1)
        print('lab1/index.html matches the lab plus the LAB.1 insertions')
    else:
        OUT.write_text(want)
        print('wrote', OUT.relative_to(ROOT), len(want), 'bytes')
