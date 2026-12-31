// Sample the authored light fields at the physical projector, whichever
// camera draws it. Three key directions and three local glints are enough
// for a small prop. Diffuse bounce includes even the more distant candles.
import {Matrix4,Vector3} from '../../vendor/three.module.min.js'
const {abs,max,min,sqrt,exp,sin,floor}=Math
function ramp(lo,hi,x){
 const t=max(0,min(1,(x-lo)/(hi-lo)))
 return t*t*(3-2*t)
}
const sq=x=>x*x
const power=(a,b,c)=>max(a,b,c)

export function makeField89(){
 const origin=new Vector3(),basis=new Matrix4(),floorLight=new Vector3()
 const incoming=new Float32Array(24),flux=new Float32Array(18)
 const uniforms={rigWorld89:{value:basis},bounce89:{value:floorLight},
  lamp89:{value:incoming},flux89:{value:flux}}
 const scores=new Float32Array(4)
 function source(i,x,y,z,r,g,b,local=0){
  const a=i*4,c=i*3
  incoming[a]=x;incoming[a+1]=y;incoming[a+2]=z;incoming[a+3]=local
  flux[c]=r;flux[c+1]=g;flux[c+2]=b
 }
 function bounce(r,g,b,k=1){
  floorLight.x+=k*r;floorLight.y+=k*g;floorLight.z+=k*b
 }
 function point(x,y,z,r,g,b,k){
  if(!(k>0))return
  bounce(r,g,b,.18*k)
  const s=power(r,g,b)*k
  if(s<=scores[3])return
  let i=3
  while(i>0&&s>scores[i-1]){
   scores[i]=scores[i-1]
   if(i<3){
    const a=(i+3)*4,c=(i+3)*3
    incoming.copyWithin(a,a-4,a);flux.copyWithin(c,c-3,c)
   }
   --i
  }
  scores[i]=s
  if(i<3)source(3+i,x,y,z,k*r,k*g,k*b,1)
 }
 function archive(a){
  const x=-4.05-origin.x,y=origin.y,z=12-origin.z
  const room=1-ramp(-4.35,-3.95,z)
  const pool=exp(-.235*sq(x+.24*z+1.66)-.087*sq(z+7.7))
  const roof=room*(.72+.28*ramp(0,1,y))
  const r=a.scheme.value===2?.36:a.scheme.value===1?.34:.128
  const g=a.scheme.value===2?.57:a.scheme.value===1?.24:.235
  const b=a.scheme.value===2?.62:a.scheme.value===1?.17:.329
  bounce(.046,.039,.033)
  bounce(r,g,b,roof*(.32+.27*pool))
  bounce(.026,.017,.009,room*(1-ramp(.16,2.18,y)))
  source(0,-.32,.92,.65,1.34*r*roof,1.34*g*roof,1.34*b*roof)
  if(a.scheme.value===0){
   // Same two casements and light footprints as the tower stone.
   const d=12.29+z,u=x+d*.291,h=y+d*.42,e=4.14-x
   const fan=room*(1-ramp(.67,.99,abs(u)))*ramp(.68,1.31,h)*(1-ramp(3.62,4.65,h))
   const slit=.67*room*(1-ramp(.26,.63,abs(z+8.15+.36*e)))*(1-ramp(.51,1.07,abs(y+.517*e-3.93)))
   source(1,-.291,.42,1,.505*fan,.746*fan,.863*fan)
   source(2,-.83,.45,-.31,.505*slit,.746*slit,.863*slit)
  }
  const v=a.lamps.value
  for(let i=0;i<4*a.count.value;i+=4){
   const d2=sq(v[i]-x)+sq(v[i+1]-y)+sq(v[i+2]-z)
   // Keep a small, longer reflection of each flame on polished metal
   // beyond the stone shader's 3.6 m diffuse cutoff.
   if(d2<32)point(-4.05-v[i],v[i+1],12-v[i+2],1,.59,.26,
    v[i+3]*(sq(max(0,1-d2/13))+.54*sq(1-d2/32))/(.44+1.74*d2))
  }
 }
 function train(a){
  const {x,y,z}=origin,L=a.trainLights,t=a.train.t.value,z0=a.train.z0.value,day=a.train.day.value
  const low=1-ramp(L[4]-.25,L[4]+.25,y)
  bounce(.045,.034,.023,L[1]+low*(L[0]-L[1]))
  bounce(.11,.096,.071,(L[3]+low*(L[2]-L[3]))*day)
  function lamp(u,v,w,r,g,b,amount){
   const d2=sq(u-x)+sq(v-y)+sq(w-z)
   point(u,v,w,r,g,b,.3183*amount/(.35+d2))
  }
  for(let i=0;i<5;i++)lamp(0,2.56,z0-1.9-3.8*i,8.2,6.3,4,L[5])
  for(let i=0;i<10;i++){
   const p=z0-.95-1.9*i
   lamp(-1.36,2,p,1.5,.9,.4,L[6]);lamp(1.36,2,p,1.5,.9,.4,L[6])
  }
  lamp(-1.303,1.3,z0-9.956,2.6,1.35,.5,(L[12]??.5)*(.86+.08*sin(9.3*t)+.06*sin(23.1*t+1.3)))
  const [sx,sy,sz]=a.trainSun,d=(1.55-x)/sx,w=z0-z-sz*d-.95,h=y+sy*d,k=floor(w/1.9)
  const gap=abs(w-(k+.5)*1.9)
  const win=x<1.55&&k>=0&&k<=8&&k!==3&&k!==4?
   (1-ramp(.54,.64,gap))*ramp(.95,1,h)*(1-ramp(1.9,1.95,h)):0
  const sun=win*max(0,(day-.15)/.85)*L[8]
  source(0,sx,sy,sz,.87*sun,.71*sun,.49*sun)
  for(let i=1;i<=2;i++){
   const dx=(i===1?-1.55:1.55)-x
   const f=.22*L[7]*day/(.5+sqrt(sq(dx)+sq(1.45-y)))
   source(i,dx,1.45-y,0,f,.9*f,.74*f)
  }
 }
 function sun(i,light,scale){
  if(!light||!light.visible)return
  const a=light.position,t=light.target.position,c=light.color,f=light.intensity*scale
  source(i,a.x-t.x,a.y-t.y,a.z-t.z,c.r*f,c.g*f,c.b*f)
 }
 function hall(a,room){
  const {x,y,z}=origin
  const h=a.hall,d=h.dials,day=1-.976*a.train.night.value
  const main=room==='hall'
  const f=main?h.exposure.value.y:1
  bounce(.66,.76,1,a.green.environmentIntensity*f)
  if(a.hemi)bounce(a.hemi.color.r,a.hemi.color.g,a.hemi.color.b,.41*a.hemi.intensity*f)
  sun(0,a.key,main?.23:.055);sun(1,a.fill,main?.24:.064)
  if(!main)return
  if(z>12&&x>0){
   const p=.53*exp(-.52*sq(x-4.05)-.7*sq(z-15.5))
   source(2,4.05-x,1.4-y,15.68-z,.05*p,p,.49*p)
   return
  }
  const k=d[9].value,drop=max(.01,d[5].value-y)
  const warm=(h.room[4]/100)*d[10].value*day
  for(let i=0;i<4;i++){
   const pos=i===0?-8.6:i===1?-5.2:i===2?4.5:9.4
   const dist=sqrt(sq(x)+sq(z-pos))/(d[7].value*drop/4.11)
   point(0,d[5].value,pos,.79+.67*k,.91-.26*k,1-.85*k,
    .43*warm*exp(-(dist**(2/d[8].value)))*ramp(0,.55,drop))
  }
  // Read the gallery clock so the passing pool also pauses with the light test.
  const phase=(h.air.time+20)%23,center=phase<12?-23+(phase-3)*7.1:-23+(phase-15)*28
  const dx=max(0,6.2-x),height=y+.82*dx,along=z+.0076*dx
  const width=d[1].value,edge=max(.065,d[2].value*.414)
  const strip=mid=>1-ramp(max(.01,.675-.81*edge),.675+1.25*edge,abs(along-mid)/width)
  const aperture=ramp(5.16,5.52,height)*(1-ramp(8.28,8.64,height))*(1-ramp(11.6,12,abs(along)))
  const p=aperture*(strip(center)+(phase>=15?strip(center-28*d[3].value):0))*d[4].value*h.room[6]/100
  const tint=h.air.reflection
  source(2,1,.82,.0076,(tint?.x??1.6)*p,(tint?.y??.86)*p,(tint?.z??.34)*p)
 }
 function sample(a){
  floorLight.set(0,0,0);incoming.fill(0);flux.fill(0);scores.fill(0)
  if(!a){bounce(.12,.14,.17);return}
  const room=a.room
  if(room==='white'){
   bounce(.93,.96,1,a.white.environmentIntensity)
   sun(0,a.whiteSun,.32)
  }else if(room==='ford'){
   bounce(.042,.065,.147,a.ford[3])
   sun(0,a.fordSpot,.018)
   for(const screen of a.screens){
    const p=screen.position,c=screen.color
    point(p.x,p.y,p.z,c.r,c.g,c.b,.28*screen.intensity/(1+origin.distanceToSquared(p)))
   }
  }else if(room==='falls'){
   bounce(.045,.106,.15,a.pool[3]*10)
   source(0,.15,-1,.3,.014*a.pool[0],.19*a.pool[0],.27*a.pool[0])
   source(1,-.4,.7,.25,.032*a.pool[1],.129*a.pool[1],.191*a.pool[1])
  }else if(room==='train')train(a)
  else if(origin.z>12&&origin.x<0&&a.archive)archive(a.archive)
  else hall(a,room)
  // Ease out any third glint as a fourth catches up. The broader diffuse
  // light stays continuous across the boundary between two sources.
  for(let i=0;i<3&&scores[i]>0;i++){
   const gain=ramp(0,.32,1-scores[3]/scores[i])
   for(let j=0;j<3;j++)flux[9+i*3+j]*=gain
  }
 }
 return {uniforms,origin,update(a,model,cam){
  model.getWorldPosition(origin)
  if(cam){
   cam.updateWorldMatrix(true,false)
   basis.copy(cam.matrixWorld)
   origin.applyMatrix4(basis)
  }else basis.identity()
  sample(a)
 }}
}
