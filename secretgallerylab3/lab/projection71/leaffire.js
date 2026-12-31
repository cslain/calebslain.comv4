// Foliage is already tessellated into blades. Follow the real triangles
// instead of igniting a plane at the impact point or changing the room shader.
const vs=`
attribute vec4 timing;
attribute vec2 shape;
uniform float clockFire;
varying vec2 st;
flat varying vec4 life;
void main(){
 float t=(clockFire-timing.x)/timing.y;
 if(t<0.||t>=1.){gl_Position=vec4(3.,3.,3.,1.);return;}
 float seed=timing.z,h=timing.w;
 vec3 root=(modelMatrix*vec4(position,1.)).xyz;
 vec3 eye=normalize(cameraPosition-root);
 vec3 up=vec3(0.,1.,0.);
 vec3 side=normalize(cross(up,eye)+vec3(.0001,0.,0.));
 float flicker=sin(12.*t+seed)+.44*sin(24.*t+seed*1.3);
 float heat=smoothstep(0.,.13,t)*(1.-smoothstep(.55,1.,t));
 vec3 v=root;
 if(shape.x<.5){
  // The base clings to the blade. The buoyant tip moves independently.
  float lift=uv.y*h*(.33+.67*heat)*(.95+.108*flicker);
  v+=side*((uv.x-.5)*h*.83+lift*.104*flicker);
  v.y+=lift-.07*h;
  v+=eye*.009;
 }else{
  float turn=t*8.+seed;
  float size=shape.y*sin(3.14159265*t);
  vec2 leaf=(uv-.5)*size;
  vec2 r=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*leaf;
  v.xz+=h*t*.31*vec2(cos(seed+t*5.),sin(seed*3.+t*4.));
  v.y+=t*h*(1.28-.44*t)+r.y;
  v+=side*r.x*(.19+.81*abs(sin(turn*.85)));
 }
 st=uv;life=vec4(t,seed,heat,shape.x);
 gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
}`
const fs=`
varying vec2 st;
flat varying vec4 life;
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
 return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y)-.5;
}
void main(){
 float t=life.x,seed=life.y,heat=life.z;
 if(life.w>.5){
  // Peeling embers tumble and cool to nearly black curls on the thermal.
  vec2 q=st-.5;
  if(abs(q.x)>.34+.16*sin(q.y*8.+seed)||abs(q.y)+.37*abs(q.x)>.48)discard;
  float h=pow(1.-t,4.)*(.6+1.3*st.y);
  gl_FragColor=vec4(vec3(.011,.008,.005)+h*vec3(4.,.78,.035),.91*(1.-smoothstep(.61,1.,t)));
  return;
 }
 vec2 p=vec2((st.x-.5)*2.,st.y);
 vec2 flow=vec2(p.x*2.9+seed,p.y*3.1-t*10.);
 float n=noise(flow),details=noise(flow*2.31+t*3.);
 float x=p.x+(n*.66+.19*details)*(.22+p.y);
 float crown=p.y+.25*n+.17*details;
 float field=abs(x)*1.67+1.12*max(0.,crown-.07);
 float base=smoothstep(.0,.12,p.y)*(1.-smoothstep(.73,.985,p.y));
 float edge=(1.-smoothstep(.63,.95,field))*base;
 float core=(1.-smoothstep(.12,.61,field))*base;
 float halo=exp(-5.4*dot(p,p))*base;
 float a=clamp((edge+.14*halo)*heat,0.,1.)*(1.-smoothstep(.76,1.,abs(p.x)));
 if(a<.007)discard;
 vec3 hot=vec3(2.15,.207,.012)+vec3(1.83,.72,.012)*edge+vec3(1.7,2.7,.53)*core;
 gl_FragColor=vec4(hot,a*.84);
}`

// The existing footprint follows the exact leaf mesh, including its reverse
// side. The last little line of light precedes actual triangle loss.
export const leafEdge=`
    float duration=5.4+2.4*power;
    float progress=clamp(age/duration,0.,1.);
    float front=.075+progress*.93;
    float distanceToFire=length(d)+.096*coarse+.041*fines+.024*(grit-.5);
    float edge=distanceToFire-front;
    if(slope>0.&&now>=slope)discard;
    float dying=1.-smoothstep(.8,1.,progress);
    float curl=exp(-abs(edge+.041)*22.)*dying;
    float spark=exp(-abs(edge+.064)*86.)*dying;
    float last=slope>0.?exp(-max(0.,slope-now)*7.):0.;
    float wave=.86+.12*sin(age*14.+seed+9.*coarse)+.11*sin(age*21.+seed);
    opacity=(1.-smoothstep(.029,.18,edge))*(1.-smoothstep(.84,1.065,length(d)));
    color=vec3(.008,.004,.002)*(.36+grit)+vec3(.18,.08,.008)*smoothstep(-.32,.095,edge)*(.48+grit);
    color+=vec3(3.6,.53,.028)*(curl+.52*last)*(.52+grit)*wave+vec3(2.2,1.56,.33)*spark;
`

export function leafFire(T,time){
 const active=new Map(),reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
 const unit=new T.Vector3(),local=new T.Vector3()
 // Fit several ignition points to the leaves surrounding the shot. Empty
 // space never seeds a plume, even on the sparse ends of a hanging vine.
 function trace(hit,q,radius,born,seed,inverse){
  const seconds=5.4+2.4*q,sites=new Map(),pieces=[]
  const center=hit.point,fern=hit.object.userData.fernCut?hit.object:null
  const sampleUV=fern?{uv:new T.Vector2()}:null
  function inAir(i){
   const {index,attributes:{uv}}=fern.geometry,p=sampleUV.uv
   p.set(0,0)
   for(let j=0;j<3;j++){
    const k=index.getX(i+j)
    p.x+=uv.getX(k)/3;p.y+=uv.getY(k)/3
   }
   return fern.userData.burnOpening(sampleUV)
  }
  sites.set(-1,{pos:center.clone().applyMatrix4(inverse),dist:0})
  function sample(i,a,b,c,start){
   unit.copy(a).add(b).add(c).multiplyScalar(1/3)
   local.copy(unit).sub(center).multiplyScalar(1/radius)
   const dist=local.length(),wave=Math.sin(seed*3+i*12.631)
   if(dist<.88&&(!fern||!inAir(i))){
    const ring=dist<.15?0:dist<.39?1:dist<.63?2:3
    const azimuth=Math.atan2(local.z+local.y*.57,local.x)+Math.PI
    const k=ring*5+Math.min(4,Math.floor(azimuth*.79577))
    if(ring>0&&!sites.has(k))sites.set(k,{pos:unit.clone().applyMatrix4(inverse),dist})
   }
   // Large triangles may cross a patch without being part of the blade
   // that is burning. Keep them intact instead of deleting a whole branch.
   const inside=Math.max(a.distanceToSquared(center),b.distanceToSquared(center),c.distanceToSquared(center))<.78*radius*radius
   const gone=inside&&dist<.665+wave*.057&&!hit.object.isInstancedMesh
   const at=gone?born+seconds*(.245+dist*.94+.034*wave):Infinity
   const piece={i,at,start}
   pieces.push(piece)
   return piece
  }
  return {sample,sites,pieces,born,seconds,q,seed,radius}
 }
 function flames(obj,parts){
  const geo=new T.BufferGeometry(),pos=[],uv=[],timing=[],shape=[],index=[]
  let finish=0
  function quad(point,at,length,seed,height,flake){
   const offset=pos.length/3
   for(let i=0;i<4;i++){
    pos.push(point.x,point.y,point.z);uv.push(i%2,i>>1)
    timing.push(at,length,seed,height);shape.push(flake?1:0,flake)
   }
   index.push(offset,offset+1,offset+2,offset+2,offset+1,offset+3)
   finish=Math.max(finish,at+length)
  }
  for(const {fire} of parts){
   const {sites,born,seconds,q,seed,radius}=fire
   if(time.value>born+seconds+1.5)continue
   for(const [k,{pos:point,dist}] of sites){
    const phase=seed+k*15.733
    const at=born+seconds*Math.max(0,(dist-.14)*.95)
    const span=seconds*(k<0?.46:.31+.06*Math.cos(phase))
    const h=(.126+.57*radius)*(.95+.33*Math.sin(phase))
    if(!reduced){
     quad(point,at,span,phase,h,0)
     quad(point,at+.32*span,.8*span,phase+7.13,h*.71,0)
     for(let i=0;i<3;i++)quad(point,at+span*(.26+i*.27),.85+.38*q,phase+i*7.1,h*2.9,i===0?.019:.009)
    }
   }
  }
  if(!index.length){geo.dispose();return null}
  for(const [key,array,n] of [['position',pos,3],['uv',uv,2],['timing',timing,4],['shape',shape,2]])
   geo.setAttribute(key,new T.Float32BufferAttribute(array,n))
  geo.setIndex(index)
  geo.computeBoundingSphere()
  geo.boundingSphere.radius+=1.65/Math.max(.0001,obj.matrixWorld.getMaxScaleOnAxis())
  const material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,transparent:true,uniforms:{clockFire:time}})
  const plume=new T.Mesh(geo,material)
  plume.name='Leaf fire · flame and cinders';plume.renderOrder=7;plume.layers.mask=obj.layers.mask
  plume.raycast=()=>{};plume.userData.burnAir=true
  obj.add(plume)
  return {plume,finish}
 }
 function retire(state){
  if(!state.plume)return
  const m=state.plume
  m.removeFromParent();m.material.dispose();m.geometry.dispose()
  state.plume=null
 }
 function restore(obj){
  const s=active.get(obj)
  if(!s)return
  retire(s)
  if(s.intact){
   obj.geometry.dispose();obj.geometry=s.intact
  }
  active.delete(obj)
 }
 // The original geometry and every unrelated instance are left intact.
 // Collapse only consumed triangle indices. Raycasts and shadows then
 // see the same openings as the visitor, without a second material pass.
 function sync(obj,all){
  const parts=all.filter(m=>m.fire)
  if(!parts.length){restore(obj);return}
  // The sampling closure retains a hit and inverse matrix only
  // during initial clipping. Keep just the schedule once the mark exists.
  for(const {fire} of parts)fire.sample=null
  let state=active.get(obj)
  if(!state){state={};active.set(obj,state)}
  retire(state)
  const times=new Map()
  for(const {fire} of parts)for(const p of fire.pieces)if(p.at<(times.get(p.i)??Infinity))times.set(p.i,p.at)
  state.jobs=Array.from(times,([i,at])=>({i,at})).sort((a,b)=>a.at-b.at)
  state.cursor=0
  for(const {fire,data} of parts)for(const p of fire.pieces){
   const at=times.get(p.i)||0
   for(let i=p.start+14;i<p.end;i+=15)data[i]=at
  }
  if(times.size&&!state.intact){
   state.intact=obj.geometry
   const g=obj.geometry=obj.geometry.clone()
   if(!g.index){
    const n=g.attributes.position.count,indices=n>65535?new Uint32Array(n):new Uint16Array(n)
    for(let i=0;i<n;i++)indices[i]=i
    g.setIndex(new T.BufferAttribute(indices,1))
   }
   g.index.setUsage(T.DynamicDrawUsage)
  }else if(state.intact){
   const index=obj.geometry.index,base=state.intact.index
   if(base)index.array.set(base.array)
   else for(let i=0;i<index.count;i++)index.array[i]=i
   index.clearUpdateRanges();index.addUpdateRange(0,index.count);index.needsUpdate=true
  }
  state.until=parts.reduce((end,{fire})=>Math.max(end,fire.born+fire.seconds),0)
  state.pending=true
  state.parts=parts
 }
 function attach(obj){
  const state=active.get(obj)
  if(!state?.pending)return
  state.pending=false
  const fx=flames(obj,state.parts)
  if(fx)Object.assign(state,fx)
  state.parts=null
  consume(obj,state,time.value)
 }
 function consume(obj,state,now){
  let min=Infinity,max=-1
  while(state.cursor<state.jobs.length&&state.jobs[state.cursor].at<=now){
   const i=state.jobs[state.cursor++].i,index=obj.geometry.index
   index.array[i+2]=index.array[i]
   min=Math.min(min,i+2);max=Math.max(max,i+2)
  }
  if(max>=0){
   const index=obj.geometry.index
   index.addUpdateRange(min,max-min+1);index.needsUpdate=true
  }
  if(state.plume&&now>=state.finish)retire(state)
  return state.cursor<state.jobs.length||now<state.until||!!state.plume
 }
 function tick(now){
  let hot=false
  for(const [obj,state] of active)hot=consume(obj,state,now)||hot
  return hot
 }
 return {trace,sync,attach,tick}
}
