#!/usr/bin/env python3
"""Builds marbles/index.html: the 4.1 candidate (lab1/index.html) with the marbles deck in its sphere room.

  python3 tools/make-marbles.py [input.html output.html]

Nothing is changed in the input. The marbles' own source is tools/marbles/ctl.js and room.js, copied from the marbles artifact (Rev 24,
handoff: Project doc claude/marbles-to-4.2-handoff.md). This script does three things, and stops if a line it expects has changed:
  1. the room's shaders take the three worlds, as the marbles' own patch.py does;
  2. the console and player give way to the deck, bowl, marbles and player. The snowglobe door, the walk in, the film's fade with
     distance and the falls' fade stay the gallery's;
  3. the gallery draws through a finishing chain in linear light, the marbles page drew straight to the screen. The room inside the
     marble is therefore drawn in linear light too, and only the sphere room is drawn for it, not the whole gallery.
"""
import re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / (sys.argv[1] if len(sys.argv) > 2 else 'lab1/index.html')
OUT = ROOT / (sys.argv[2] if len(sys.argv) > 2 else 'marbles/index.html')
D = ROOT / 'tools/marbles'
page = SRC.read_text()
a = page.index('function __sphBuild(scene,zd,cv){')
b = page.index('\nfunction M1(', a)
s = page[a:b]


def one(x, y, n=1):
    global s
    assert s.count(x) == n, (s.count(x), x[:90])
    s = s.replace(x, y)


def cut(x, y, new):
    global s
    i = s.index(x); j = s.index(y, i); s = s[:i] + new + s[j:]


def sub(t, x, y, n=1):
    assert t.count(x) == n, (t.count(x), x[:90])
    return t.replace(x, y)


def cls(t):
    for pat in ('this.type="%s"' % t, 'this.is%s=!0' % t, '.prototype.is%s=!0' % t):
        i = page.find(pat)
        if i > 0:
            m = re.findall(r'(?:([\w$]+)=class\b|\bclass ([\w$]+))', page[max(0, i - 1600):i])
            m = [x or y for x, y in m if (x or y) != 'i']
            if m: return m[-1]
    raise SystemExit('class not found: ' + t)


# ---------- the worlds
room = (D / 'room.js').read_text()
room = sub(room, '/*REALBASE*/null', '""')
room = sub(room, 'if(REAL&&FILMS', 'if(REAL!==null&&FILMS')
room = sub(room, 'rest:"driverless-rest.png"', 'rest:"sphere/sky21-2.png"')
room = sub(room, 'const im=new Image;im.onload=()=>{k.still.dispose();k.still.image=im;k.still.needsUpdate=!0;Rn.initTexture(k.still);k.ready=!0;ready++};im.onerror=()=>{k.lost=!0;cdirty=!0};im.src="f/"+k.rest;',
           'k.load=()=>{k.asked||(k.asked=!0,pic(k.rest,k.still).then(()=>{k.ready=!0;ready++},()=>{k.asked=!1}))};')
room = sub(room, '  const N=KIT.length,wrap', '''  /* the marbles' own pictures are in the bucket already (rooms/marbles/f/). "?g" keeps the gallery's copies apart from the marbles page's
     in Cloudflare's store, so a copy kept without the cross-site header is never handed to this page */
  const MB=u=>(window.__MB||"https://media.slainfilms.com/rooms/marbles/f/")+u+"?g";
  const pic=(u,tex)=>(u.startsWith("sphere/")?__cfetch(u):fetch(MB(u))).then(r=>r.ok?r.blob():Promise.reject()).then(b=>window.createImageBitmap?createImageBitmap(b):new Promise((y,n)=>{const i=new Image;i.onload=()=>y(i),i.onerror=n,i.src=URL.createObjectURL(b)})).then(im=>{
    const c=document.createElement("canvas");c.width=im.width,c.height=im.height,c.getContext("2d").drawImage(im,0,0),im.close&&im.close(),tex.dispose(),tex.image=c,tex.needsUpdate=!0,Rn.initTexture(tex)});
  const N=KIT.length,wrap''')
room = sub(room, 'v.playsInline=!0,v.muted=!0', 'v.crossOrigin="anonymous",v.playsInline=!0,v.muted=!0')
room = sub(room, 'w.playsInline=!0,w.muted=!0', 'w.crossOrigin="anonymous",w.playsInline=!0,w.muted=!0')
room = sub(room, 'h.playsInline=!0,h.muted=!0', 'h.crossOrigin="anonymous",h.playsInline=!0,h.muted=!0')

# ---------- the room's own shaders: patch.py's edits, unchanged, minus those for the page round the room
P = (ROOT / 'tools/marbles/shaders.py').read_text()
exec(P, globals())

one('  let open=0;\n', '')
one('G.visible=!1,scene.add(G);', 'G.visible=!1;')
# ---------- the deck, in place of the console and everything after it
ctl = (D / 'ctl.js').read_text()
C = lambda x, y, n=1: globals().__setitem__('ctl', sub(ctl, x, y, n))
C('"Cormorant Garamond"', '"Cormorant Marbles"', 3)
C('"f/"+k.id+".mp4"', 'MB(k.id+".mp4")')
C('"f/"+k.id+(k.v||"")+"-s.mp4"', 'MB(k.id+(k.v||"")+"-s.mp4")', 2)
# a phone keeps to the small loops: two 3840-wide films at once is more than it should be asked for
C('"f/"+k.id+(k.v||"")+"-l.mp4"', 'MB(k.id+(k.v||"")+(coarse?"-s.mp4":"-l.mp4"))')
C('if(open&&!gv.getAttribute("src"))gv.src="f/grain35.mp4"', 'if(need&&!gv.getAttribute("src"))gv.src=MB("grain35.mp4")')
# a world's full loop is fetched when it is yours or its marble is lifted. In the bowl a marble shows its small one
C('if(open&&!h.getAttribute("src"))', 'if(open&&(cur||fl)&&!h.getAttribute("src"))')
C('const gv=document.createElement("video");gv.muted', 'const gv=document.createElement("video");gv.crossOrigin="anonymous";gv.muted')
C('if(open&&!k.im){const im=k.im=new Image;im.onload=()=>{k.hi.dispose();k.hi.image=im;k.hi.needsUpdate=!0;Rn.initTexture(k.hi);k.hf=!0};im.src="f/"+(coarse?k.rest:k.img)}',
  'if(open&&!k.im){k.im=!0;pic(coarse?k.rest:k.img,k.hi).then(()=>{k.hf=!0},()=>{k.im=!1})}')
C('await fetch(parts[i])', 'await __cfetch(parts[i])'); C('await fetch(p)', 'await __cfetch(p)')
# linear light: what the glass reads back is what the chain's own picture holds
i = ctl.index('vec3 unroom(vec4 C)'); j = ctl.index('void main()', i)
ctl = ctl[:i] + 'vec3 unroom(vec4 C){return pow(max(C.rgb/max(C.a,0.004),vec3(0.0))/1.25,vec3(1.0/2.2));}\n' + ctl[j:]
C('{generateMipmaps:!0,minFilter:1008,magFilter:1006});CUBE.isXRRenderTarget=!0;CUBE.texture.colorSpace=SRGBColorSpace;CUBE.texture.internalFormat="RGBA8";',
  '{generateMipmaps:!0,minFilter:1008,magFilter:1006,type:1016});')
C('samples:4,minFilter:1003,magFilter:1003,generateMipmaps:!1});SCR.isXRRenderTarget=!0;SCR.texture.colorSpace=SRGBColorSpace;SCR.texture.internalFormat="RGBA8"}',
  'samples:coarse?2:4,minFilter:1003,magFilter:1003,generateMipmaps:!1,type:1016})}')
C('both are kept in finished screen colour, so they use the shaders the screen already has and match it to the pixel', 'both are kept in linear light, as the finishing chain keeps its own picture, so they use the shaders that chain already has and match it to the pixel')
C('Rn.getDrawingBufferSize(DB);if(!SCR', 'DB.set(gs.renderTarget1.width,gs.renderTarget1.height);if(!SCR')
C('Rn.getDrawingBufferSize(new Se).y', 'gs.renderTarget1.height')
C('Rn.domElement.height/2/tn', 'gs.renderTarget1.height/2/tn')
C('Rn.setRenderTarget(SCR);Rn.render(scene,Mn)}', 'alone(()=>{Rn.setRenderTarget(SCR);Rn.clear();Rn.render(scene,Mn)})}')
C('cubeCam.update(Rn,scene)})', 'alone(()=>cubeCam.update(Rn,scene))})')
C('  const aside=(g,', '''  /* only this room (and its door leaves) is drawn for the glass: not the gallery behind it, its lamps, its shadows or its floor mirror */
  const alone=f=>{const hid=scene.children.filter(o=>o!==G&&o!==leaves[0]&&o!==leaves[1]&&o.visible),bg=scene.background,fg=scene.fog,ac=Rn.autoClear,sh=Rn.shadowMap.autoUpdate;for(const o of hid)o.visible=!1;scene.background=null,scene.fog=null,Rn.autoClear=!0,Rn.shadowMap.autoUpdate=!1;
    try{f()}finally{for(const o of hid)o.visible=!0;scene.background=bg,scene.fog=fg,Rn.autoClear=ac,Rn.shadowMap.autoUpdate=sh}};
  const aside=(g,''')
# multiplied in linear light the room's grain needs the screen's own curve to look the same
C('gl_FragColor=vec4(vec3(.5*(1.+k*(texture2D(g,p+a).r-.5)*2.)*(1.+k*(texture2D(g,p+b).r-.5)*2.)),1.);', 'gl_FragColor=vec4(vec3(.5*pow((1.+k*(texture2D(g,p+a).r-.5)*2.)*(1.+k*(texture2D(g,p+b).r-.5)*2.),2.2)),1.);')
# the gallery's eye cuts off what is nearer than its own near plane, which is further out than the marbles page's: the glass keeps clear of it
C('.058/(1-Math.sin(th))', '1.16*Mn.near/(1-Math.sin(th))')
# a marble that has arrived lets go of the two pictures it was reading, or the next flight would draw into a picture still being read
C('g.st="off";g.o.visible=!1;g.o.material.depthWrite=!0;fresh(g);fly=null;', 'g.st="off";g.o.visible=!1;g.o.material.depthWrite=!0;fresh(g);g.u.scr.value=g.u.roomc.value=null;fly=null;')
# the deck's glass is repainted all the time: phones halve and empty large painted pictures unless they are marked live
C('ctex2.minFilter=1008,ctex2.anisotropy=8;', 'ctex2.minFilter=1008,ctex2.anisotropy=8;ctex.userData.live=ctex2.userData.live=!0;')
# the flood between films is not used: no memory for it
C('new Zt(2048,1024,{minFilter:1008', 'new Zt(4,2,{minFilter:1008')
# pressing play on Driverless is still how its piece is found
C('playing?(k.done=!1,run(k))', 'playing?(k.done=!1,k.id==="driverless"&&!k.found&&(k.found=!0,mv("driverless")),run(k))')

# the gallery's door, walk and sound
C('  return{\n    use:press', '''  const depth=()=>Math.max(0,Math.min(1,(zd+1.5-Mn.position.z)/5));     /* 0 on the walkway, 1 once well inside the hallway */
  let dopen=0,warmed=!1,built=!1,vis=!1,away=0;const doorO=()=>dopen;
  /* the visitor has gone: every film of this room stops */
  const halt=()=>{if(playing){playing=!1,KIT[at].video.pause(),open=!0,cdirty=!0}scrub=null;for(const k of KIT)k.sv.paused||k.sv.pause(),k.hv.paused||k.hv.pause();KIT.grainV.paused||KIT.grainV.pause()};
  G.traverse(o=>{o.userData.noReflect=!0,o.frustumCulled=!1});
  return{
    use:press''')
C('    aim(ray){\n', '    aim(ray){\n      if(!vis)return hot=null,!1;\n')
i = ctl.index('    walk(p,r,edge){'); j = ctl.index('    tick(dt,now){', i)
wk = s[s.index('    /* walking: past the ring'):]; wk = wk[:wk.index('    tick(dt,now){')]
wk = sub(wk, '      let lx=p.x,lz=p.z-Z0;', '      if(fly){/* you stand still while a world comes to you */hold||(hold=[p.x,p.z]);p.x=hold[0];p.z=hold[1];return!0}\n      let lx=p.x,lz=p.z-Z0;')
wk = sub(wk, 'open<.9', 'dopen<.9', 2)
ctl = ctl[:i] + wk.lstrip('\n') + ctl[j:]
C('''      if(!warm&&ready){warm=!0;paint(prevRT[1])}
      G.visible=!0;fov+=(Math.min(1,Math.max(0,-p.z/6))*16-fov)*Math.min(1,dt*3);
''', '''      /* the room stays out of the gallery's own loading. Its shaders are built one at a time once the visitor is in the white gallery, and its door stays shut until they are */
      if(!warmed){if(!(Ki&&ys()))return;warmed=!0;scene.add(G);const rt=Rn.getRenderTarget(),done=()=>{built=!0};
        try{Rn.setRenderTarget(envRT),Rn.render(envScene,envCam),Rn.initTexture(ctex);
          __PR.on&&(!Ma||__PR.car)?__prep(scene,Mn,__prWhite(),"sphere room").then(done,done):(G.visible=!0,Rn.compileAsync(G,Mn,scene).then(done,done),G.visible=!1)}catch(e){done()}
        Rn.setRenderTarget(rt)}
      const dd=Math.hypot(p.x,p.z-zd),inside=p.z<zd;
      /* door: slides open as the visitor comes near, from either side */
      const tgt=built&&dd<3.45?1:0;dopen=Math.max(0,Math.min(1,dopen+(tgt>dopen?1:-1)*dt/.9));
      const o=dopen*dopen*(3-2*dopen);leaves[0].position.x=-.375-.775*o,leaves[1].position.x=.375+.775*o;
      vis=dopen>.001||inside;G.visible=vis,doorGlow.value=o;
      fov+=((inside?Math.min(1,(zd-p.z)/6):0)*16-fov)*Math.min(1,dt*3);
      /* the sky, the film's first part and the small loops start to arrive once the visitor is in the far half of the waterfall room */
      if(dd<13){for(const w of KIT)w.load();k.real&&!k.lost&&k.real.load==="idle"&&loadReal(k)}
      if(!vis){dd<13&&!SND&&Ki&&snd();(away+=dt)>2&&away<1e8&&(away=1e9,halt());return}
      away=0;
''')
C('w.fg.gain.setTargetAtTime(quiet||!(playing&&w===k)?0:1,', 'w.fg.gain.setTargetAtTime(quiet||!(playing&&w===k)?0:depth(),')
C('document.body.classList.toggle("open",open);', '')
C('s&&s.level(quiet?0:1);', 's&&s.level(quiet?0:depth());')
C('    sound(off){quiet=off},', '''    /* the room's sound follows the gallery's sound switch and fades with distance from the hallway; the waterfall fades the other way */
    sound(off){quiet=off||!ys();if(!ys()&&away<1e9)away=1e9,halt();if(quiet||!vis){SND&&SND.level(0);for(const w of KIT)w.wired&&w.fg.gain.setTargetAtTime(0,actx.currentTime,.2)}return 1-.9*depth()},
    inside:()=>Mn.position.z<zd,get video(){return KIT[at].video},''')
C('state:()=>({', 'state:()=>({built,dopen:+dopen.toFixed(2),visible:vis,z0:Z0,')
C('let quiet=!1;', 'let quiet=!0;')
exec((D / 'orson.py').read_text(), globals())
i = s.index('  G.traverse(o=>{o.userData')
s = s[:i] + ctl.rstrip()
assert s.endswith('}'), s[-40:]
# the page's own short names for the classes the marbles page imported by their full ones
names = ','.join('%s=%s' % (k, cls(k)) for k in ('CubeCamera', 'WebGLCubeRenderTarget', 'Vector4', 'LatheGeometry', 'Matrix3', 'Matrix4', 'Quaternion', 'Points'))
one('function __sphBuild(scene,zd,cv){', 'function __sphBuild(scene,zd,cv){\n  const %s,coarse=matchMedia("(pointer: coarse)").matches;' % names)
page = page[:a] + stage + s + page[b:]


def pg(x, y, n=1):
    global page
    page = sub(page, x, y, n)


# ---------- the gallery round the room: presses, the held time bar, and no line of words on the deck
pg('if(i.sphere){__sph.use();return}', 'if(i.sphere){Ea?__sph.down():__sph.click();return}')
pg('__SPH={sphere:!0,title:"Hitachi 360"}', '__SPH={sphere:!0,title:""},__sphT=null,__sphRay=t=>(sp.setFromCamera({x:t.clientX/window.innerWidth*2-1,y:-(t.clientY/window.innerHeight)*2+1},Mn),sp)')
pg('!(e&&e.piano&&ap))', '!(e&&(e.sphere||e.piano&&ap)))')
pg('window.addEventListener("mouseup",i=>{__chordUp("mouse"),', 'window.addEventListener("blur",()=>{__sph&&__sph.up()});window.addEventListener("mouseup",i=>{__sph&&__sph.up(),__chordUp("mouse"),')
pg('Ns.id===null&&Object.assign(Ns,{id:t.identifier', 'if(__sphT===null&&ys()&&__sph&&__sph.down(__sphRay(t),!0)){__sphT=t.identifier;continue}Ns.id===null&&Object.assign(Ns,{id:t.identifier')
pg('for(let t of e.changedTouches)if(__pf.has(t.identifier)){let pk=', 'for(let t of e.changedTouches)if(t.identifier===__sphT)__sph.drag(__sphRay(t));else if(__pf.has(t.identifier)){let pk=')
pg('let i=e=>{for(let t of e.changedTouches)__pf.has(t.identifier)&&', 'let i=e=>{for(let t of e.changedTouches)t.identifier===__sphT&&(__sphT=null,__sph.up()),__pf.has(t.identifier)&&')
pg('sphere:()=>__sph&&__sph.state(),', 'sphere:()=>__sph&&__sph.state(),sphereRoom:()=>__sph,eyeCam:()=>Mn,')
pg('</head>', '<meta name="robots" content="noindex,nofollow">\n<style>@font-face{font-family:"Cormorant Marbles";font-style:italic;font-weight:500;src:url(data:font/woff2;base64,%s) format("woff2")}</style>\n</head>' % (D / 'corm.b64').read_text())
for t in ('t.textContent="LAB.1"', 't.textContent="Lab build"'):
    if page.count(t) == 1: pg(t, 't.textContent="4.1 + marbles, test 4 (not live)"')
OUT.parent.mkdir(exist_ok=True); OUT.write_text(page); print('wrote', OUT.relative_to(ROOT), len(page))
