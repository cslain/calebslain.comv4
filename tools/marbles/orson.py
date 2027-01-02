# Orson's whole film on the deck. Run by make-marbles.py, after its own edits: s is the sphere room, room the worlds, ctl the deck
stage = (D / 'orson-stage.js').read_text()
i = stage.index('/* 2:03 to 2:10. The 2015 edit'); j = stage.index("/* The film's pieces were joined"); stage = stage[:i] + stage[j:]   # the shadow is in orson.js
# ---------- the sphere: a dimmer for the titles, the timed shadow, the thicker grain
one('return b+vec3(0.8,0.9,1.0)*k.y*0.35;}', 'return (b+vec3(0.8,0.9,1.0)*k.y*0.35)*mix(dk,1.0,nxm);}')
one('if(k.x<1.0)b=mix(texture2DLodEXT(prev,uv,z).rgb,b,k.x);return b;}', 'if(k.x<1.0)b=mix(texture2DLodEXT(prev,uv,z).rgb,b,k.x);return b*mix(dk,1.0,nxm);}')
one('uniform float lk;uniform float nlk;\nfloat hl', 'uniform float lk;uniform float nlk;uniform float dk;\nfloat hl')
one('live:U.live,pc:U.pc,', 'live:U.live,pc:U.pc,dk:U.dk,', 3)
one('expo:{value:1}});', 'expo:{value:1},dk:{value:1},sh:{value:new W},bld:{value:0}});')
one('uniform float gnorm;uniform float expo;\nvec3 olook', 'uniform float gnorm;uniform float expo;uniform vec3 sh;uniform float bld;\nvec3 olook')
one('  f+=(g*0.7+g2*0.6)*0.15', '  if(sh.z>0.5){float y_=0.54-uv.y;f*=smoothstep(sh.x,sh.y,uv.x-0.9*y_*y_);}\n  f+=(g*(0.7+0.35*bld)+g2*(0.6+0.75*bld))*0.15')
one('gnorm:U.gnorm,expo:U.expo,env:{value:null}}', 'gnorm:U.gnorm,expo:U.expo,sh:U.sh,bld:U.bld,env:{value:null}}')
# ---------- the film: one silent 3840 copy in twelve parts, joined from two encodes whose clocks are up to 70 ms off; every one-second piece is laid at its true time
one('"[0,30,66,98,133,168,204,233]]]}};'[1:], '[0,30,66,98,133,168,204,233]]]},\n    orson:{dir:"",start:0,seconds:251.46,stage:1,lead:90,name:i=>(window.__MG||"https://media.slainfilms.com/magnificent/")+"film/film-mag"+(i<6?4:5)+"-"+i+".mp4",list:[["mag",12,104942768,\'video/mp4; codecs="avc1.640033"\',0,FIRST.map(k=>k*GOP)]]}};')
one('(e,i)=>REAL+q.dir+"film-"+name+"-"+i+".mp4")', '(e,i)=>q.name?q.name(i):REAL+q.dir+"film-"+name+"-"+i+".mp4")')
C('batch=[],size=0;await append(buf),q.loaded', 'batch=[],size=0;await(q.stage?lay(buf,i):append(buf)),q.loaded')
C('(size>=1048576||q.loaded<262144)&&await flush()', '!q.stage&&(size>=1048576||q.loaded<262144)&&await flush()')
C('i>i0&&a>40)', 'i>i0&&a>(q.lead||40))')
C('        const n=parts.length,T=pick.s.t,', '''        /* a browser short on memory is given room by dropping film already played */
        const lay=async(buf,i)=>{for(const f of fragments(buf.buffer,i))for(;;){try{sb.timestampOffset=f.shift;await append(f.data);break}catch(e){const keep=Math.max(0,v.currentTime-20);if(keep<1||ms.readyState!=="open")throw e;await new Promise(r=>{sb.addEventListener("updateend",r,{once:!0});sb.remove(0,keep)})}}};
        const n=parts.length,T=pick.s.t,''')
C('    actx=vp();if(!actx||k.wired||actx.state!=="running")return;let node=null;', '    if(k.real&&k.real.stage)return oWire(k);\n    actx=vp();if(!actx||k.wired||actx.state!=="running")return;let node=null;')
# from a cold start his titles run first. As in his room, a press during them goes straight to the film, and a press during the credits ends them
C('loadReal(k);wire(k);k.go=!0;cdirty=!0;return}', 'k.real.stage&&oLoad();loadReal(k);wire(k);k.go=!0;k.real.stage&&k.cold&&k.jump==null&&titles(!0);cdirty=!0;return}')
C(':(k.video.pause(),open=!0);keyDown=1', ':(titlesOff(),over?oEnd():(k.video.pause(),open=!0));keyDown=1')
C('if(k.lost||k.soon||fly)return;k.done=!1;const v=k.video,go', 'if(k.lost||k.soon||fly)return;titlesOff();over=!1;k.done=!1;const v=k.video,go')
C('addEventListener("ended",()=>{k.cold=!0;', 'addEventListener("ended",()=>{if(k.real&&k.real.stage){over=!0;TT.on||oEnd();return}k.cold=!0;')
C('if(playing&&k.go&&v.getAttribute("src")){', 'if(playing&&k.go&&!(TT.on&&TT.open)&&v.getAttribute("src")){')
C('          v.muted=!1;const pr=v.play()', '          v.muted=!!q.stage;const pr=v.play()')
C('      NIGHT.value=ease(NIGHT.value,playing?1:0,1.6);', '      NIGHT.value=ease(NIGHT.value,playing?1:0,1.6);ORSON>=0&&oTick(dt,now);')
C('ku.run.value=on?1:playing?2:0', 'ku.run.value=on||TT.on||over?1:playing?2:0')
C('U.fade.value,U.lit.value,on?', 'U.fade.value,U.dk.value,U.lit.value,on?')
C('const press=()=>{const k=KIT[at];if(k.lost||k.soon||fly)return;', 'const press=hard=>{const k=KIT[at];if(k.lost||k.soon||fly)return;if(playing&&hard!==!0&&(TT.on||over)){TT.on&&TT.open?TT.skip=!0:oEnd();keyDown=1;return}')
C('scrub=null;if(playing)press();fly=g;', 'scrub=null;if(playing)press(!0);KIT[i].real&&KIT[i].real.stage&&oLoad();fly=g;')
C('U.nxm.value=0;g.st="off"', 'U.nxm.value=0;U.dk.value=1;g.st="off"')
C('const halt=()=>{', 'const halt=()=>{ORSON>=0&&oStop();')
C('U.rest.value=KIT[0].still;U.map.value=KIT[0].tex;look(0);', (D / 'orson.js').read_text() + '  U.rest.value=KIT[0].still;U.map.value=KIT[0].tex;look(0);')
C('state:()=>({', 'state:()=>({or:{on:TT.on,open:TT.open,wait:TT.wait,over,cred:credited,dk:+U.dk.value.toFixed(2),pt:TT.t0,sh:U.sh.value.z,bld:+U.bld.value.toFixed(2),reel:!!reelBuf,stg:STG&&[STG.ok,STG.bad,STG.zones.map(z=>+!!z.src).join(""),STG.zones.map(z=>+!!z.buf).join(""),+STG.slip(OK_.video.currentTime).toFixed(3),STG.clock.jumps]},')
# his film has no sound of its own: unmuting it before the visitor has clicked makes a browser pause it
C('else if(w.real)w.video.muted=quiet||', 'else if(w.real)w.video.muted=!!w.real.stage||quiet||')
