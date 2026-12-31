import {linenFire} from './linen90.js?v=97'
import {leafFire,leafEdge} from './leaffire.js?v=90'
import {paperCuts} from './paper.js'
// Static visual triangles, in their original order. Reject distant groups
// before precise ray and clipping work. Never use a box as an impact.
const cache=new WeakMap(), span=3*96
export function triangleBlocks(T,g){
 const p=g.attributes.position,idx=g.index,count=idx?idx.count:p.count
 if(count<12288||p.isInterleavedBufferAttribute||p.normalized||p.itemSize!==3||
    p.isFloat16BufferAttribute||g.morphAttributes.position?.length)return null
 const ready=g.archiveBounds
 if(!idx&&ready?.span===span&&ready.position===p&&ready.version===p.version)return ready.blocks
 const saved=cache.get(g)
 if(saved&&saved.p===p&&saved.idx===idx&&saved.pv===p.version&&saved.iv===idx?.version)return saved.blocks
 const blocks=[],a=p.array
 for(let start=0;start<count;start+=span){
  const end=Math.min(count,start+span),box=new T.Box3()
  const {min,max}=box
  for(let i=start;i<end;i++){
   const k=(idx?idx.array[i]:i)*3,x=a[k],y=a[k+1],z=a[k+2]
   if(x<min.x)min.x=x
   if(x>max.x)max.x=x
   if(y<min.y)min.y=y
   if(y>max.y)max.y=y
   if(z<min.z)min.z=z
   if(z>max.z)max.z=z
  }
  blocks.push({start,end,box:box.expandByScalar(1e-5)})
 }
 cache.set(g,{p,idx,pv:p.version,iv:idx?.version,blocks})
 return blocks
}

// Supply the host's Three.js namespace. Static surfaces, world units in metres by default.
export function createBurns(T,{unitsPerMeter=1}={}){
if(!(unitsPerMeter>0&&Number.isFinite(unitsPerMeter)))throw Error('Invalid unitsPerMeter')
// Copy just the impacted patch in object space. Empty grating slots remain empty.
const marks=[],v=()=>new T.Vector3(),limit=40,paper=paperCuts(T,limit)
const batches=new Map(),time={value:0},linen=linenFire(T,time),foliage=leafFire(T,time)
// Keep one draw per struck mesh. Repack only on impact or eviction.
function rebuild(obj){
 const parts=marks.filter(m=>m.obj===obj)
 foliage.sync(obj,parts)
 let mesh=batches.get(obj)
 if(mesh)mesh.geometry.dispose()
 if(!parts.length){
  if(mesh){mesh.removeFromParent();mesh.material.dispose();batches.delete(obj)}
  return
 }
 for(const part of parts)if(part.tear&&!part.data)part.data=paper.fringe(part)
 const geo=new T.BufferGeometry()
 const data=new Float32Array(parts.reduce((n,m)=>n+m.data.length,0))
 let offset=0
 for(const m of parts){data.set(m.data,offset);offset+=m.data.length}
 const buf=new T.InterleavedBuffer(data,15)
 // Each velvet drop and cord has a fine, fixed grid. Retain the source
 // indices, so the scorch follows every fold without re-clipping the mark.
 if(obj.userData.woven){
  buf.setUsage(T.DynamicDrawUsage)
  const indices=new Uint32Array(data.length/15)
  let cursor=0
  for(const part of parts){indices.set(part.indices,cursor);cursor+=part.indices.length}
  geo.woven={indices,version:-1}
  geo.boundingSphere=obj.geometry.boundingSphere
  followCloth(obj,geo,buf)
 }
 for(const [key,size,start] of [['position',3,0],['localHit',3,3],['profile',4,6],['params',4,10],['gravity',1,14]])
  geo.setAttribute(key,new T.InterleavedBufferAttribute(buf,size,start))
 if(mesh){mesh.geometry=geo;foliage.attach(obj);return}
 mesh=new T.Mesh(geo,material(obj))
 mesh.raycast=()=>{};mesh.layers.mask=obj.layers.mask;mesh.renderOrder=obj.userData.burnSurface==='glass'?Math.max(6,obj.renderOrder+1):2;mesh.userData.burnBatch=true
 obj.add(mesh);batches.set(obj,mesh);foliage.attach(obj)
}
function followCloth(obj,geo,buf){
 const p=obj.geometry.attributes.position,links=geo.woven
 if(links.version===p.version)return
 links.version=p.version
 const a=buf.array
 for(let i=0,j=0;i<links.indices.length;i++,j+=15){
  const k=links.indices[i]
  a[j]=p.getX(k);a[j+1]=p.getY(k);a[j+2]=p.getZ(k)
 }
 buf.needsUpdate=true
}
function cool(now=performance.now()*.001){
 const active=foliage.tick(now)||linen.hot(now)||time.value<(marks.at(-1)?.born??-10)+4
 time.value=now
 for(const [obj,mesh] of batches){
  if(obj.parent){
   if(mesh.geometry.woven)followCloth(obj,mesh.geometry,mesh.geometry.attributes.position.data)
   continue
  }
  for(let i=marks.length-1;i>=0;i--)if(marks[i].obj===obj){
   const [removed]=marks.splice(i,1)
   if(removed.tear)paper.change(marks,removed.tear)
  }
  rebuild(obj)
 }
 return active
}
// Crop large wall triangles to the impact footprint before rasterization.
function clip(poly,axis,bound,sign){
 const result=[]
 let a=poly.at(-1)
 for(const b of poly){
  const da=sign*(a[axis]-bound),db=sign*(b[axis]-bound)
  if((da<0)!==(db<0))result.push(a.clone().lerp(b,da/(da-db)))
  if(db>=0)result.push(b)
  a=b
 }
 return result
}
// Each row tunes the existing grain, edge noise and soot. No texture fetches.
const finishes=[
 [90,.094,1,.39],
 [142,.06,.63,.24],
 [59,.18,1.32,.32],
 [108,.22,.97,.29],
 [72,.085,1.26,.44]
]
function addMark(mark){
 if(marks.length>=limit){
  const old=marks.shift()
  if(old.tear)paper.change(marks,old.tear)
  if(old.obj!==mark.obj)rebuild(old.obj)
 }
 marks.push(mark)
 if(mark.tear)paper.change(marks,mark.tear,true)
 rebuild(mark.obj)
 return true
}
const classes=['solid','metal','leaf','book','glass','canvas']
let last=-1
function scar(hit,q=0,style=0,surface){
 const obj=hit?.object,g=obj?.geometry,p=g?.attributes?.position
 if(!p||!hit.face||!hit.point||obj.userData.burnBatch||obj.isSkinnedMesh||obj.isBatchedMesh)return false
 const kind=surface??obj.userData.burnSurface
 if(kind==='linen')return linen.ignite(hit,T.MathUtils.clamp(Number(q)||0,0,1))
 const code=classes.indexOf(kind)
 if(code<0)return false
 if(obj.isInstancedMesh&&(!Number.isInteger(hit.instanceId)||code<2||code===5))return false
 q=T.MathUtils.clamp(Number(q)||0,0,1)
 if(!Number.isInteger(style)||style<0||style>5)style=0
 obj.updateWorldMatrix(true,false)
 // Instance transforms are folded into the patch. Children of an
 // InstancedMesh inherit its group transform, never its instance matrix.
 let world=obj.matrixWorld
 const inverse=world.clone().invert()
 if(obj.isInstancedMesh){
  const instance=new T.Matrix4()
  obj.getMatrixAt(hit.instanceId,instance)
  world=world.clone().multiply(instance)
 }
 if(!world.determinant())return false
 const n=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(world))
 // A tangent plane cuts through small round handrails. Follow the
 // interpolated normal over the visible half of the struck rail instead.
 const roundAt=obj.userData.burnRoundAt,radius=roundAt?.(hit.faceIndex)||0
 if(radius&&hit.normal)n.copy(hit.normal).applyNormalMatrix(new T.Matrix3().getNormalMatrix(world))
 const center=hit.point
 const scale=unitsPerMeter*(kind==='leaf'?(.212+.235*q)*(.97+.06*Math.random()):(.082+.27*q)*(.76+.53*Math.random())),r=scale*1.14
 const attr=g.attributes.finish,finish=attr?.getX(hit.face.a),classify=obj.userData.burnKindAt
 const index=g.index, count=index?index.count:p.count
 const idx=i=>index?index.getX(i):i
 const group=Array.isArray(obj.material)?g.groups.find(h=>hit.faceIndex*3>=h.start&&hit.faceIndex*3<h.start+h.count):null
 const start=Math.max(g.drawRange.start,group?.start??0)
 const end=Math.min(count,g.drawRange.start+g.drawRange.count,group?group.start+group.count:Infinity)
 const bounds=new T.Box3().setFromCenterAndSize(center,v().setScalar(2*r)).applyMatrix4(
   obj.isInstancedMesh?world.clone().invert():inverse)
 const variant=style?style-1:last<0?Math.floor(Math.random()*finishes.length):(last+1+Math.floor(Math.random()*(finishes.length-1)))%finishes.length
 last=variant
 const seed=Math.random()*50,born=performance.now()*.001
 if(kind==='canvas'){
  const tear=paper.prepare(hit,q,scale,seed)
  return addMark({obj,born,tear,seed,q,finish:finishes[variant]})
 }
 const right=v().crossVectors(Math.abs(n.y)>.999?v().set(0,0,1):v().set(0,1,0),n).normalize()
 const up=v().crossVectors(n,right)
 const coords=[],a=v(),b=v(),c=v(),dir=v(),side=v()
 const indices=obj.userData.woven?[]:null
 const fire=kind==='leaf'?foliage.trace(hit,q,scale,born,seed,inverse):null
 const fern=obj.userData.fernCut&&g.attributes.uv
 const bary=fern?v():null
 const blocks=triangleBlocks(T,g)
 for(let i=start;i+2<end;i+=3){
  if(blocks&&i%span===0&&!bounds.intersectsBox(blocks[i/span].box)){i+=span-3;continue}
  if(attr&&attr.getX(idx(i))!==finish)continue
  a.fromBufferAttribute(p,idx(i));b.fromBufferAttribute(p,idx(i+1));c.fromBufferAttribute(p,idx(i+2))
  if(Math.min(a.x,b.x,c.x)>bounds.max.x||Math.max(a.x,b.x,c.x)<bounds.min.x||
     Math.min(a.y,b.y,c.y)>bounds.max.y||Math.max(a.y,b.y,c.y)<bounds.min.y||
     Math.min(a.z,b.z,c.z)>bounds.max.z||Math.max(a.z,b.z,c.z)<bounds.min.z)continue
  if(classify&&classify({object:obj,instanceId:hit.instanceId,faceIndex:i/3,face:{a:idx(i)}})!==kind)continue
  a.applyMatrix4(world);b.applyMatrix4(world);c.applyMatrix4(world)
  dir.subVectors(b,a).cross(side.subVectors(c,a)).normalize()
  if(indices||kind==='leaf'){
   // Catch neighboring fronds and folded velvet only within the finite impact sphere.
   if(Math.abs(side.subVectors(a,center).dot(dir))>r)continue
  }else if(radius){
   if(!roundAt(i/3)||dir.dot(n)<-.21)continue
   const depth=side.subVectors(a,center).dot(n)
   if(depth>radius*.4||depth < -1.65*radius)continue
  }else if(Math.abs(dir.dot(n))<.63||Math.abs(side.subVectors(a,center).dot(n))>.012*unitsPerMeter)continue
  let poly=[a,b,c]
  // The fragment shader crops a woven patch to its original impact sphere.
  // Keep full triangles so every point remains bound to the live surface.
  if(indices)indices.push(idx(i),idx(i+1),idx(i+2))
  else for(const axis of ['x','y','z']){
   poly=clip(poly,axis,center[axis]-r,1)
   poly=clip(poly,axis,center[axis]+r,-1)
  }
  const piece=fire&&poly.length>2?fire.sample(i,a,b,c,coords.length):null
  for(let j=2;j<poly.length;j++)for(const pt of [poly[0],poly[j-1],poly[j]]){
   const d=side.subVectors(pt,center).divideScalar(scale)
   const local=pt.clone().applyMatrix4(inverse)
   const begin=coords.length
   coords.push(local.x,local.y,local.z,d.dot(right),d.dot(up),d.dot(n),...finishes[variant],
    seed,born,q,code,Math.hypot(right.y,up.y))
   if(fern){
    // Recover the underlying UV after clipping a triangle to the blast.
    // Only leaves use the last two finish channels as interpolants.
    T.Triangle.getBarycoord(pt,a,b,c,bary)
    for(let k=0;k<2;k++)coords[begin+8+k]=bary.x*fern.getComponent(idx(i),k)+
      bary.y*fern.getComponent(idx(i+1),k)+bary.z*fern.getComponent(idx(i+2),k)
   }
  }
  if(piece)piece.end=coords.length
 }
 if(!coords.length)return false
 return addMark({obj,born,fire,indices,data:new Float32Array(coords)})
}
function material(obj){
 const fern=obj.userData.fernCut
 return new T.ShaderMaterial({defines:fern?{FERN_CUT:1}:obj.userData.woven?{WOVEN:1}:{},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide,forceSinglePass:true,
 uniforms:{now:time,fringeMap:paper.field,...(fern?{fernMask:{value:obj.material.map},fernThreshold:{value:obj.material.alphaTest}}:{})},
 vertexShader:`attribute vec3 localHit;attribute vec4 profile,params;attribute float gravity;
 varying vec3 d;flat varying vec4 grain,info;flat varying float slope;
 #ifdef FERN_CUT
 varying vec2 fernUV;
 #endif
 void main(){
 #ifdef FERN_CUT
  fernUV=profile.zw;
 #endif
  d=localHit;grain=profile;info=params;slope=gravity;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;flat varying vec4 grain,info;flat varying float slope;uniform float now;uniform sampler2D fringeMap;
 #ifdef FERN_CUT
 varying vec2 fernUV;
 uniform sampler2D fernMask;
 uniform float fernThreshold;
 #endif
 float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
  return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y)-.5;
 }
 void main(){
  #ifdef FERN_CUT
  if(texture2D(fernMask,fernUV).a<fernThreshold)discard;
  #endif
  vec2 p=d.xy;
  float seed=info.x,age=max(0.,now-info.y),power=info.z,kind=info.w,metal=step(.5,kind);
  if(kind>4.5){
   // Carbon curl, narrow incandescent cellulose, and a cooling gold edge.
   bool film=d.z<-.5;
   float run=smoothstep(.012,.16+power*.21,age);
   vec2 at=(p+vec2(2.,2.23))*.25;
   if((film&&run>=1.)||any(lessThan(at,vec2(.01)))||any(greaterThan(at,vec2(.99))))discard;
   float slot=film?-1.-d.z:d.z;
   float gap=texture2D(fringeMap,vec2(at.x,(slot+at.y)/${limit}.0)).r;
   float grainy=hash(floor(p*grain.x)+seed),rough=noise(p*11.+seed);
   gap=max(0.,gap*(1.+.5*rough)+.026*(grainy-.5));
   if(film){
    float fill=1.-run-gap;
    if(fill<=0.)discard;
    vec3 flare=vec3(3.8,1.09,.23)+vec3(.8,2.85,1.04)*exp(-fill*17.);
    gl_FragColor=vec4(flare*(.5+grainy),smoothstep(.0,.08,fill));return;
   }
   float ash=1.-smoothstep(.09,.47,gap+rough*.09);
   float live=exp(-age*(3.8-1.9*power));
   float fringe=exp(-gap*31.);
   float coal=live*(.47+.86*grainy+rough*.42)*exp(-abs(gap-.09*live)*15.);
   vec3 color=vec3(.004,.0021,.0012)+vec3(.026,.012,.004)*grainy*grainy;
   color+=vec3(.29,.145,.047)*fringe+vec3(5.8,1.13,.08)*coal+vec3(1.,2.,.67)*coal*coal;
   gl_FragColor=vec4(color,ash);return;
  }
  if(dot(d,d)>1.21)discard;
  float full=step(.98,power);
  float r=length(p),a=atan(p.y,p.x+.00001);
  float grit=hash(floor(p*grain.x)+seed);
  float coarse=noise(p*3.7+seed),fines=noise(p*19.+seed);
  float shape=sin(3.*a+seed)*.069+sin(7.*a-2.*seed)*.032;
  float radius=r*(1.+shape*grain.z+grain.y*sin(a*2.+seed));
  float t=radius+grain.z*(.26*coarse+.11*fines)+.105*(grit-.5);
  #ifdef WOVEN
  // Singed velvet stays opaque. Its ember front fades to matte carbon.
  float nap=noise(p*vec2(108.,34.)+seed);
  float front=t+.09*nap-.71*smoothstep(-.04,.13+.17*power,age);
  float ember=exp(-abs(front)*15.-age*(3.8-1.8*power));
  vec3 charred=vec3(.003,.001,.001)+vec3(.029,.008,.002)*smoothstep(-.37,.19,front)*(.8+nap);
  gl_FragColor=vec4(charred+vec3(3.9,.76,.042)*ember+vec3(.81,1.64,.25)*ember*ember,1.-smoothstep(.06,.32,front+.07*grit));
  return;
  #endif
  if(kind>1.5){
   float live=exp(-age*(4.1-2.05*power));
   vec3 color;float opacity;
   if(kind>3.5){
    // Blackened glass stays whole. Smoke feathers into a thin interference halo.
    float edge=t-.61;
    float ring=exp(-abs(edge)*25.);
    opacity=(1.-smoothstep(.35,1.04,t+.05*grit))*.991;
    color=vec3(.0015,.0022,.003)+.009*grit*grit;
    color+=ring*vec3(.094,.12,.17)*(.63+.37*sin(t*132.+coarse*24.));
    color+=live*(vec3(.35,.10,.028)+ring*vec3(2.2,1.06,.36));
   }else if(kind>2.5){
    // Scuffed leather / paper. Parallel singed fibres and warm umber staining.
    float fibre=noise(vec2(p.x*4.,p.y*112.)+seed);
    float edge=t+.077*fibre-.54;
    opacity=1.-smoothstep(-.025,.46,edge);
    color=vec3(.004,.0019,.0008)+(.49+grit+.35*fibre)*vec3(.123,.048,.01)*smoothstep(-.16,.14,edge);
    color+=live*(.32+exp(-abs(edge)*15.))*vec3(2.15,.54,.057);
   }else{
    ${leafEdge}
   }
   gl_FragColor=vec4(color,opacity);return;
  }
  float core=grain.w+.052*full;
  float edge=t-core;
  float ash=(1.-smoothstep(core*.9,1.,t+.07*grit))*(1.-smoothstep(.85,1.09,r));
  float heat=exp(-age*(4.6-3.25*power));
  float rim=exp(-21.*abs(edge));
  vec3 col=vec3(.018,.013,.012)+vec3(.26,.14,.063)*rim+.036*grit;
  float alpha=ash*.93;
  float hot=(1.-smoothstep(.04,core,t))+.58*rim;
  if(full>.5){
   // Fluid pool and thin gravity trails. Freeze the lip as the orange heat fades.
   float pool=radius-core+.14*coarse+.046*fines;
   float fall=smoothstep(0.,.82,age)*slope;
   for(int j=0;j<3;j++){
    float key=seed+float(j)*7.;
    float x=(float(j)-1.)*.168+.045*sin(key);
    float len=core*.6+fall*(.19+.39*hash(vec2(key,3.))+.055*metal);
    if(j>0&&hash(vec2(key,14.))>.26)continue;
    if(j==0)x=.25*sin(key*8.);
    len=mix(.22,len,.36+.64*hash(vec2(key,32.)));
    float y=clamp(-p.y,.14,len);
    float width=.015+.025*hash(vec2(key,5.))+.014*metal;
    float run=length(vec2(p.x-x+.016*sin(y*12.+key)+.017*coarse,p.y+y))-width;
    run-=.018*exp(-1000.*(y-len)*(y-len));
    pool=min(pool,run)-.03*max(0.,1.-abs(pool-run)/.12)*fall;
   }
   float lip=exp(-abs(pool)*53.);
   float inside=1.-smoothstep(-.026,.012,pool);
   float glint=clamp(.48-.41*sin(a)+.46*fines+.22*grit,.08,1.);
   float bevel=exp(-abs(pool+.061)*14.)*max(0.,.24-.7*sin(a)+coarse+.35*fines);
   col=mix(col,vec3(.029,.020,.019)+.023*grit+.062*metal+bevel*vec3(.27,.193,.15),inside);
   col+=mix(vec3(.31,.236,.17),vec3(.92,.85,.69),metal)*glint*lip;
   alpha=max(alpha,max(inside,lip));
   hot=.36*inside+.46*hot+1.4*lip;
  }
  // This pass feeds the rooms' linear HDR targets before exposure and ACES.
  // Cool the bed to carbon while preserving the original molten lip and
  // grain. Dense soot must cover even a brightly lit face beneath the mark.
  float fibre=clamp(.48+coarse*.52+fines*.74,0.,1.);
  vec3 carbon=vec3(.00185,.00144,.001)+vec3(1.,.76,.59)*(.008*grit*grit+.006*fibre);
  vec3 cold=carbon+max(vec3(0.),col-(.057+metal*.062))*vec3(.16,.145,.14);
  col=mix(cold,col,heat);
  alpha=mix(alpha,1.,(1.-heat)*smoothstep(.83,.99,ash));
  float melt=heat*(.61+.89*power)*hot;
  col+=vec3(1.67,.315,.023)*melt+vec3(.45,.86,.54)*pow(melt,3.);
  gl_FragColor=vec4(col,alpha);
 }`})
}

function clear(){
 marks.length=0;linen.clear();paper.clear()
 for(const obj of batches.keys())rebuild(obj)
}
return {scar,cool,clear,prime:linen.prime,get count(){return marks.length+linen.count}}
}
