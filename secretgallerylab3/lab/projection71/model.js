// Local Y is up. Only adjacent rigid parts are batched, so every hinge remains live.
import * as T from '../../vendor/three.module.min.js'
import { makeField89 } from './field89.js?v=94'
import {crank,driveAt,travel,startupEnd} from './startup95.js'
const field=makeField89()
const {PI,sin,cos,abs,exp}=Math,TAU=2*PI,V=T.Vector3
const ignition={value:0},heat={value:0},fillLevel={value:1}
const shade=new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{ignition,heat,fillLevel,...field.uniforms},
 vertexShader:`attribute vec3 tint;attribute float kind;
 uniform mat4 rigWorld89;
 varying vec3 n,eye,col,p,site89; varying float k;
 void main(){
  vec4 pt=modelViewMatrix*vec4(position,1.);
  // Drawn in a separate first-person pass when picked up. Rotate both the
  // view and the inverse-transposed normal back to the room in either pass.
  mat3 invRig=mat3(rigWorld89);
  n=invRig*((normalMatrix*normal)*mat3(viewMatrix));
  eye=invRig*((-pt.xyz)*mat3(viewMatrix));
  site89=(rigWorld89*modelMatrix*vec4(position,1.)).xyz;
  col=tint;p=position;k=kind;
  gl_Position=projectionMatrix*pt;
 }`,
 fragmentShader:`varying vec3 n,eye,col,p,site89;varying float k;uniform float ignition,heat,fillLevel;
 uniform vec3 bounce89,flux89[6];
 uniform vec4 lamp89[6];
 float stripe(float a,float w){return exp(-a*a/(w*w));}
 void main(){
  vec3 E=normalize(eye),N=normalize(n)*(gl_FrontFacing?1.:-1.);
  float grit=fract(sin(dot(floor(p*370.),vec3(3.17,25.19,67.85)))*12598.)-.5;
  float metal=step(.5,k)*(1.-step(1.5,k));
  float glassLens=step(2.5,k)*(1.-step(3.5,k));
  float polished=metal+glassLens;
  float rim=pow(max(0.,1.-abs(dot(N,E))),3.);
  vec3 albedo=sRGBTransferEOTF(vec4(col,1.)).rgb;
  vec3 diffuse=bounce89*(.81+.19*N.y);
  float gloss=clamp(reflect(-E,N).y*.5+.5,0.,1.);
  vec3 spec=bounce89*((.049+.13*polished)*(.42+.58*gloss*gloss)+(.14+.21*polished)*rim);
  // Linear irradiance. Cast iron broadens a reflection, polished rings
  // and glass pick out the small, sharp image of each nearby source.
  for(int i=0;i<6;i++){
   vec3 delta=lamp89[i].xyz-site89*lamp89[i].w;
   vec3 L=delta*inversesqrt(max(dot(delta,delta),.000001));
   float facing=max(dot(N,L),0.);
   vec3 V=L+E;
   float halfCos=clamp(dot(N,V)*inversesqrt(max(.000001,dot(V,V))),0.,1.);
   float broad=pow(halfCos,13.);
   float fine=pow(halfCos,95.);
   diffuse+=flux89[i]*facing;
   spec+=flux89[i]*smoothstep(0.,.24,facing)*(.046+.19*polished+.28*rim)*
         ((.56-.33*polished)*broad+(.38+1.14*polished)*fine);
  }
  vec3 c=albedo*diffuse*(1.+grit*(.18-.12*metal));
  c+=spec*mix(vec3(1.),vec3(.62,.86,.99),glassLens);
  if(k>1.5&&k<2.5)c=(c+.021*bounce89)*(.92+.09*sin(262.*p.y+sin(p.x*78.)));
  // Warm light on the castings just outside the two louvres and condenser.
  float vents=stripe(max(abs(p.x+.758)-.188,0.),.058)*(stripe(p.y-.435,.041)+stripe(p.y-.518,.044));
  float cap=stripe(p.y-.687,.044)*stripe(p.x+.755,.253);
  float heatbox=stripe(p.x+.414,.114)*stripe(p.y-.213,.211);
  float rear=stripe(p.x+1.038,.048)*stripe(p.y-.47,.109);
  // A current travels from the chimney through the vents to the lens.
  float travel=ignition*1.5-.21;
  float path=clamp((p.x+1.08)*.49+(.68-p.y)*.32,.0,1.);
  float wave=travel-path;
  float live=smoothstep(-.085,.065,wave);
  float flash=stripe(wave,.095)*(.8+.2*sin(ignition*61.+p.y*49.));
  vec3 spill=mix(vec3(1.,.42,.085),vec3(.045,1.,.38),live);
  c+=spill*(.088+.31*heat)*(.44*vents+.65*cap+.71*heatbox+.4*rear);
  if(k>3.5)c=col*vec3(1.23,1.04,.97)+vec3(.36,.32,.19)*heat;
  c+=flash*vec3(.22,1.,.61)*(.68*vents+.69*cap+.65*heatbox+.6*rear);
  if(k>3.5)c=mix(c,vec3(.08+.41*heat,1.,.42+.29*heat)+max(col.g-.7,0.)*vec3(.8,.1,.85),live)+flash*vec3(.93,1.,.94);
  if(k>4.5){
   // A hairline of incandescent light moves behind smoked amber glass.
   float x=(p.x+.757)/.414+.5, y=(p.y-.479)/.064;
   float width=max(.003,fwidth(x)*.65);
   float level=1.-smoothstep(fillLevel-width,fillLevel+width,x);
   vec3 glass=vec3(.086,.054,.032)+vec3(.076,.051,.031)*stripe(y-.29,.07);
   vec3 amber=mix(vec3(1.,.48,.075),vec3(1.,.856,.477),stripe(y,.265));
   glass=mix(glass,vec3(.015,.082,.056),live);
   amber=mix(amber,mix(vec3(.04,1.,.38),vec3(.66,1.,.85),stripe(y,.265)),live);
   c=mix(glass,amber,level)+flash*vec3(.78,1.,.92);
   c+=mix(vec3(1.,.72,.29),vec3(.72,1.,.89),live)*stripe(x-fillLevel,.016)*smoothstep(0.,.035,fillLevel);
   float graduation=stripe(fract(6.*x+.5)-.5,.036)*smoothstep(.01,.16,y);
   c*=1.-.84*graduation;
   c+=.084*stripe(y-.315,.057);
  }
  // Only the filament, dial and fuel strip are self-lit. Their original
  // amber-to-green artwork is authored in display colour.
  if(k>3.5)c=sRGBTransferEOTF(vec4(max(c,vec3(0.)),1.)).rgb;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
})
function joint(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);g.parts=[];if(parent)parent.add(g);return g
}
function add(g,geo,color,x=0,y=0,z=0,k=0,rx=0,ry=0,rz=0){
 geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'ZXY')));geo.translate(x,y,z)
 g.parts.push([geo.index?geo.toNonIndexed():geo,color,k])
}
function weld(g){
 const parts=g.parts;if(!parts?.length)return
 const count=parts.reduce((a,[h])=>a+h.attributes.position.count,0)
 const geo=new T.BufferGeometry()
 for(const name of ['position','normal','tint','kind']){
  const dim=name==='kind'?1:3,buf=new Float32Array(count*dim)
  let a=0
  for(const [h,c,k] of parts){
   const size=h.attributes.position.count*dim
   if(name==='kind')buf.fill(k,a,a+size)
   else if(name==='tint'){
    const num=parseInt(c,16)
    for(let j=a;j<a+size;j+=3){buf[j]=(num>>16)/255;buf[j+1]=((num>>8)&255)/255;buf[j+2]=(num&255)/255}
   }else buf.set(h.attributes[name].array,a)
   a+=size
  }
  geo.setAttribute(name,new T.BufferAttribute(buf,dim))
 }
 g.parts=null;g.add(new T.Mesh(geo,shade))
}
function box(g,c,x,y,z,w,h,d,k=0,ang=0){add(g,new T.BoxGeometry(w,h,d),c,x,y,z,k,0,0,ang)}
function oval(g,c,x,y,z,w,h,d,k=0,ang=0){add(g,new T.SphereGeometry(1,28,18).scale(w,h,d),c,x,y,z,k,0,0,ang)}
function cyl(g,c,x,y,z,r,h,k=1,axis='y',n=40,rTop=r){
 add(g,new T.CylinderGeometry(rTop,r,h,n),c,x,y,z,k,axis==='z'?PI/2:0,0,axis==='x'?-PI/2:0)
}
function hoop(g,c,x,y,z,r,w,k=1,axis='z'){
 add(g,new T.TorusGeometry(r,w,9,56),c,x,y,z,k,axis==='y'?PI/2:0,axis==='x'?PI/2:0)
}
function path(g,c,ps,w,k=1,n=18){
 const p=ps.map(q=>new V(...q))
 add(g,new T.TubeGeometry(p.length===2?new T.LineCurve3(...p):new T.CatmullRomCurve3(p),p.length===2?1:n,w,7),c,0,0,0,k)
}
function plate(g,c,ps,d,k=0,b=.012,z=0){
 const sh=new T.Shape(ps.map(([x,y])=>new T.Vector2(x,y)))
 add(g,new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:!!b,bevelThickness:b,bevelSize:b,bevelSegments:3}),c,0,0,z-d/2,k)
}
// Cineblaster 3000. A cast lamphouse, a sprung film gate and a coaxial focusing tube.
export function projector(){
 const body=joint(),iron='494844',black='202120',steel='98958c',trim='696966',lamp='ffb251',hot='ffe6a5'
 const bolt=(x,y,z,r=.018)=>{cyl(body,steel,x,y,z,r,.013,1,'z',12);box(body,black,x,y,z+Math.sign(z)*.007,r*1.5,.004,.003,0,.52)}
 // Receiver and angled black Bakelite grip.
 plate(body,iron,[[-.83,-.1],[-.85,.368],[-.26,.393],[-.09,.49],[.18,.36],[.32,.24],[.21,-.045],[-.16,-.126]],.31,0,.037)
 plate(body,black,[[-.57,-.038],[-.23,-.065],[-.28,-.307],[-.49,-.805],[-.793,-.746],[-.76,-.637],[-.566,-.26]],.25,2,.035)
 path(body,trim,[[-.352,-.283,0],[-.104,-.336,0],[.018,-.232,0],[.061,-.062,0]],.022)
 path(body,steel,[[-.208,-.1,0],[-.197,-.222,0],[-.15,-.251,0]],.017)
 for(const s of [-1,1]){
  for(let j=0;j<14;j++)box(body,'36342f',-.62+j*.012,-.682+j*.029,s*.162,.18,.008,.008,2,.035)
  bolt(-.54,-.46,s*.172,.023)
 }
 // Flanged lamp door with two incandescent slits, cooling fins and chimney.
 plate(body,iron,[[-.985,-.05],[-1.012,.555],[-.935,.616],[-.54,.616],[-.487,.571],[-.49,-.05]],.45,0,.042)
 for(let i=0;i<3;i++){
  const y=.66+i*.036
  cyl(body,i===1?hot:trim,-.758,y,0,i===1?.154:.192,.033,i===1?4:1)
 }
 for(let i=0;i<9;i++){
  const y=.004+i*.041
  box(body,'585852',-.763,y,0,.583,.019,.577)
 }
 for(const s of [-1,1]){
  const z=s*.272
  if(s<0){
   // This face replaces the twin vents within their original footprint.
   box(body,black,-.757,.479,-.276,.461,.119,.023)
   box(body,trim,-.757,.479,-.29,.443,.092,.008,1)
   box(body,black,-.757,.479,-.296,.43,.078,.006)
   box(body,lamp,-.757,.479,-.300,.414,.064,.004,5)
   for(const y of [.424,.534])box(body,steel,-.757,y,-.297,.459,.007,.017,1)
  }else for(const y of [.436,.518]){
   box(body,black,-.757,y,z,.443,.055,.015)
   box(body,hot,-.757,y,s*.282,.399,.016,.01,4)
   box(body,trim,-.757,y+.024,s*.289,.429,.012,.038,1)
  }
  for(const x of [-.95,-.56]){
   box(body,iron,x,.171,s*.297,.033,.444,.028)
   for(const y of [-.022,.36])bolt(x,y,s*.317)
  }
  cyl(body,black,-.75,.175,s*.308,.083,.065,0,'z')
  cyl(body,trim,-.75,.175,s*.342,.051,.018,1,'z',16)
  bolt(-.75,.175,s*.358,.028)
 }
 for(let j=0;j<5;j++)box(body,lamp,-1.053,.463,(j-2)*.067,.012,.124,.02,4)
 // Blackened yoke, skeletal pressed-steel reel flanges, visible acetate cores.
 function reel(x,y,r,fill){
  const carrier=joint(body,x,y,.05),upper=y>0
  const d=upper?1:-1
  plate(body,black,[[-.304,.17],[-.055,.187],[x+.053,y],[x-.053,y]],.074,0,.018,-.095)
  cyl(body,trim,x,y,-.032,.058,.237,1,'z')
  cyl(carrier,'372b23',0,0,0,r*fill,.091,2,'z')
  for(const s of [-1,1]){
   const z=.063*s
   hoop(carrier,steel,0,0,z,r,.014,1)
   hoop(carrier,trim,0,0,z,r-.023,.009,1)
   for(let i=0;i<6;i++){
    const theta=i*PI/3,arm=joint(carrier,0,0,z)
    arm.rotation.z=theta
    plate(arm,trim,[[0,-.032],[r*.92,-.016],[r-.012,-.036],[r-.012,.036],[r*.92,.016],[0,.032]],.009,1,.004)
    box(arm,steel,.52*r,0,s*.009,r*.61,.009,.006,1)
   }
   cyl(carrier,trim,0,0,z,.071,.032,1,'z')
   cyl(carrier,black,0,0,z+s*.023,.047,.023,0,'z')
   cyl(carrier,steel,0,0,z+s*.041,.028,.024,1,'z',6)
  }
  return carrier
 }
 const feed=reel(.014,.784,.36,.49),take=reel(.153,-.373,.238,.36)
 // Cast film gate and sprung rollers.
 for(const s of [-1,1]){
  box(body,black,-.191,.18,s*.202,.274,.437,.054)
  box(body,trim,-.226,.18,s*.235,.119,.27,.022,1)
  box(body,lamp,-.226,.18,s*.251,.049,.147,.015,4)
  for(const y of [.012,.364]){
   cyl(body,steel,-.27,y,s*.246,.058,.089,1,'z')
   bolt(-.27,y,s*.3,.029)
  }
  for(let i=0;i<7;i++)box(body,black,-.09,.045+i*.048,s*.244,.046,.022,.012)
 }
 const strip=joint(body,-.158,.181,.251)
 for(let j=-3;j<=3;j++)box(strip,steel,0,j*.035,0,.021,.014,.01,1)
 // Rear meter, deep inset dial and warm glass.
 for(const [x,r,c,k] of [[-1.044,.174,black,0],[-1.071,.151,trim,1],[-1.094,.131,'e6a045',4]]){
  cyl(body,c,x,.176,0,r,.033,k,'x')
 }
 for(let i=-6;i<=6;i++){
  const a=i*.186
  box(body,black,-1.114,.17+.108*cos(a),.11*sin(a),.012,i%3?.012:.028,.006)
 }
 const needle=joint(body,-1.126,.167,0)
 box(needle,black,0,.05,0,.01,.121,.009)
 cyl(needle,black,0,0,0,.022,.016,0,'x')
 // Stepped lens, knurled steel ring and recessed amber filament.
 for(const [x,r,w,c,k] of [[.266,.182,.58,black,0],[.189,.244,.088,iron,0],[.247,.214,.021,steel,1],[.309,.194,.081,trim,1]]){
  cyl(body,c,x,.196,0,r,w,k,'x')
 }
 const lens=joint(body,.388,.196,0),focus=joint(lens,.22)
 cyl(lens,black,.23,0,0,.197,.49,1,'x')
 for(let j=0;j<4;j++)cyl(lens,steel,.04+.045*j,0,0,.202,.008,1,'x')
 for(let j=0;j<48;j++){
  const a=TAU*j/48
  box(focus,trim,0,.202*cos(a),.202*sin(a),.085,.018,.018,1)
 }
 for(const [x,r,h,c] of [[.322,.211,.057,steel],[.41,.237,.122,iron],[.48,.255,.046,steel],[.51,.226,.027,black],[.527,.194,.015,trim]]){
  cyl(lens,c,x,0,0,r,h,1,'x')
 }
 oval(lens,'161919',.533,0,0,.042,.177,.177,3)
 hoop(lens,'e0852a',.571,0,0,.096,.006,4,'x')
 const core=joint(lens,.576)
 oval(core,lamp,0,0,0,.013,.043,.043,4)
 // Spokes travel with their own reel. Bake the local offset once rather
 // than drawing every spoke as its own separate object every frame.
 for(const reel of [feed,take]){
  for(const spoke of [...reel.children]){
   spoke.updateMatrix()
   for(const [geo,c,k] of spoke.parts)reel.parts.push([geo.applyMatrix4(spoke.matrix),c,k])
   spoke.removeFromParent()
  }
 }
 body.traverse(weld)
 const drive=motor()
 const meter=joint(body,-.757,.479,-.302)
 return {body,lens,drive,meter,light:field.update,
 prime(intensity){heat.value=.06+.22*.91+.85*intensity},
 pose(q,k,armed=1,progress=null,wind=0,turn=0){
  ignition.value=armed
  fillLevel.value=progress??Math.max(q,1-armed)
  heat.value=.06+q*.91+k*.32
  // Pull the last length of film through in a short mechanical overrun.
  // Multiples of a whole turn settle back at the pose used by the motor.
  const frame=drive.count()
  feed.rotation.z=-TAU*(frame/28+turn);take.rotation.z=-TAU*(frame/19+2*turn)
  strip.position.y=.181-.035*(frame%1)
  needle.rotation.x=-1.15+q*2.27
  lens.position.x=.388-.18*(1-armed)+.141*q-.063*k
  focus.rotation.x=PI*(q+armed+2*turn)
  lens.position.x+=.072*wind
  core.scale.setScalar(.85+q*.98+.33*k)
 }}
}

// One second of 20 fps transport. The shoe seats twice per frame against
// the gate, with slightly different resonances on the return stroke.
let transport
function filmLoop(ctx){
 if(transport)return transport
 const sr=ctx.sampleRate,b=ctx.createBuffer(1,sr,sr),d=b.getChannelData(0)
 let air=0
 for(let i=0;i<sr;i++){
  const t=i/sr
  air+=.17*(Math.random()-.5-air)
  d[i]=.037*sin(TAU*100*t)+.019*sin(TAU*200*t)+.021*sin(TAU*60*t)+.11*air
 }
 for(let j=0;j<20;j++)for(const back of [0,1]){
  const offset=Math.round(sr*(j*.05+.001+back*.018+Math.random()*.001))
  const strength=(back?.48:.93)*(j%4===0?1.11:.92+Math.random()*.1)
  const pitch=TAU*(back?1.24:1)*(.98+Math.random()*.04)
  let felt=0
  for(let i=0;i<sr*.029;i++){
   const t=i/sr
   felt+=.36*(Math.random()-.5-felt)
   d[offset+i]+=strength*(1-exp(-4500*t))*(.22*sin(pitch*393*t)*exp(-163*t)+
    .16*sin(pitch*1190*t)*exp(-310*t)+.083*sin(pitch*2180*t)*exp(-420*t)+felt*.97*exp(-228*t))
  }
 }
 return transport=b
}
function motor(){
 let frames=0,on=-1,coast=-1,speed=0,voice,film=false,detach=null,pos=0,origin=0
 const now=()=>performance.now()/1000
 const elapsed=t=>Math.max(0,voice?voice.ctx.currentTime-voice.at:t-on)
 function count(t){
  if(on>=0){
   const dt=elapsed(t),r=Math.min(1.35,dt)
   if(film)return frames+(pos<startupEnd?travel(pos+dt)-origin:24*dt)
   return frames+8*r+12*r*r/1.35+32*(dt-r)
  }
  const dt=coast<0?0:Math.min(.32,t-coast)
  return frames+speed*dt*(1-dt/.64)
 }
 function run(ctx,out,screen,start){
  if(on>=0)return
  const t=now();frames=count(t);on=t;film=screen
  pos=start;origin=film?travel(pos):0
  if(!ctx)return
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=filmLoop(ctx);source.loop=true
  source.connect(gain);gain.connect(out||ctx.destination)
  const a=ctx.currentTime
  if(film&&pos<startupEnd)crank(source,gain.gain,a,pos)
  else{
   source.playbackRate.setValueAtTime(film?1.2:.4,a)
   source.playbackRate.linearRampToValueAtTime(film?1.2:1.6,a+1.35)
   gain.gain.setValueAtTime(0,a)
   gain.gain.linearRampToValueAtTime(film?.145:.38,a+.11)
   gain.gain.linearRampToValueAtTime(film?.111:.54,a+1.35)
  }
  source.onended=()=>{source.disconnect?.();gain.disconnect?.()}
  source.start(a,(frames%20)/20)
  voice={ctx,source,gain,at:a}
 }
 function halt(stall=false){
  if(on<0)return
  const t=now(),dt=elapsed(t)
  frames=count(t);speed=stall?0:film?20*driveAt(pos+dt,'rate'):8+24*Math.min(1,dt/1.35)
  on=-1;coast=t
  if(!voice)return
  const {ctx,source,gain}=voice,a=ctx.currentTime
  voice=null
  const release=stall?.025:.32
  for(const param of [source.playbackRate,gain.gain]){
   if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(a)
   else{
    const value=param.value
    param.cancelScheduledValues(a);param.setValueAtTime(value,a)
   }
   param.linearRampToValueAtTime(0,a+release)
  }
  source.stop(a+(release+.01))
 }
 return {count:()=>count(now()),start(ctx,out,screen=false,media=null){
  if(on>=0||detach)return
  if(!screen||!media?.addEventListener){run(ctx,out,screen,startupEnd);return}
  const playing=()=>{
   if(!media.paused&&!media.seeking)run(ctx,out,true,Math.max(0,media.currentTime||0))
  }
  const wait=()=>halt(true)
  const pause=()=>{if(media.paused)halt()}
  const events={playing,waiting:wait,seeking:wait,emptied:wait,pause}
  for(const [name,fn] of Object.entries(events))media.addEventListener(name,fn)
  detach=()=>{
   for(const [name,fn] of Object.entries(events))media.removeEventListener(name,fn)
  }
 },stop(){
  detach?.();detach=null;halt()
 }}
}
