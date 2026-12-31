// The shedding tree. All coordinates in metres above the White floor.
// One batched botanical specimen and a single draw for the moving leaf fall.
import * as T from '/calebslain.comv4/secretgallerylab3/vendor/three.module.min.js';
const {sin,cos,PI}=Math,tau=PI*2,V=T.Vector3;
const vertex=`
attribute vec3 detail;
varying vec3 vWorld,vDetail,vN;
uniform float time,startTime;
varying float arrival;
void main(){
 vec3 p=position;
 // Light travels up the spine, then out along individual flutes and buds.
 float age=time-startTime;
 arrival=age-(.53*max(0.,p.y)+.23*length(p.xz)+.12*detail.y);
 float flutter=sin(1.06*age+detail.y*6.2+position.y*4.6);
 float breeze=sin(1.42*age+position.x*3.2+position.z*4.);
 float wind=.005*pow(max(0.,position.y*.25),2.)*smoothstep(.0,.55,arrival);
 p.x+=wind*breeze;
 p.z+=wind*flutter*detail.z;
 vDetail=detail;
 vN=mat3(modelMatrix)*normal;
 vWorld=(modelMatrix*vec4(p,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;
const fragment=`
varying vec3 vWorld,vDetail,vN;
uniform float time,startTime;
varying float arrival;
void main(){
 vec3 view=normalize(cameraPosition-vWorld),n=normalize(vN);
 float h=vWorld.y;
 float f=abs(dot(n,view));
 float rim=pow(1.-clamp(f,0.,1.),2.3);
 float a=vDetail.x;
 float spec=pow(max(0.,dot(reflect(-view,n),normalize(vec3(-.38,.84,-.4)))),22.);
 vec3 smoke=vec3(.032,.049,.045)+vec3(.73,.85,.81)*(.17*a+.29*rim+.58*spec);
 vec3 c=smoke;
 if(arrival>0.){
  float age=time-startTime;
  float flow=pow(.5+.5*cos(h*4.8-.65*age+vWorld.x*1.1),5.);
  float filament=pow(.5+.5*cos(h*7.1+vDetail.y*6.28+1.45*age),13.);
  vec3 jade=vec3(.001,.074,.033),green=vec3(.013,.934,.262),bright=vec3(.153,1.87,.737);
  c=mix(jade,green,a);
  c+=bright*(rim*.32+.22*flow*a+.5*spec+.21*filament*a);
  if(vDetail.z>.5){
   float flutter=sin(h*7.+age*1.3+vDetail.y*27.);
   c=mix(jade,green,a*(.81+.16*flutter))+
     bright*(.41*spec+.32*flow+.22*rim+.15*filament);
  }
  float edge=smoothstep(.0,.15,arrival)*(1.-smoothstep(.15,.65,arrival));
  c=mix(smoke,c,smoothstep(.0,.42,arrival))+bright*edge*(.1+.45*a+.17*rim);
 }
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const rainVS=`
uniform float time,startTime;
attribute vec3 drift;
attribute vec2 wing;
varying vec2 leaf;
void main(){
 // Each leaf starts its first fall at a bud, never halfway to the floor.
 float age=time-startTime-2.85;
 float t=max(0.,age/drift.y+drift.x-1.);
 float phase=fract(t),a=age*(1.4+drift.z*.5)+drift.x*40.;
 float sway=sin(phase*3.14159);
 vec3 stem=position;
 stem.y=mix(stem.y,.008,pow(phase,1.17));
 stem.x+=sway*(.07*sin(a)+.051*sin(a*1.42));
 stem.z+=sway*.059*cos(a*.71);
 float turn=.8*sin(a*1.34);
 float size=.037*drift.z*smoothstep(0.,.08,phase)*(1.-smoothstep(.87,.995,phase));
 vec3 axis=vec3(cos(a)*cos(turn),sin(turn),sin(a)*cos(turn));
 vec3 crosswise=vec3(-sin(a),.52*cos(a*.75),cos(a));
 vec3 p=stem+size*(axis*wing.x+crosswise*wing.y);
 leaf=vec2(.55+.3*sin(a*1.03)+.15*wing.y,size);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const rainFS=`
varying vec2 leaf;
void main(){
 gl_FragColor=vec4(mix(vec3(.003,.3,.13),vec3(.19,2.41,.855),leaf.x),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const glassVS=`
varying vec3 world,n,p;
void main(){
 n=mat3(modelMatrix)*normal;
 p=position;
 world=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const glassFS=`
varying vec3 world,n,p;
void main(){
 // 01 Clean. Neutral low-iron crystal. The panes are a thin parallel slab;
 // use the refracted ray for the second highlight on the inside surface.
 vec3 V=normalize(world-cameraPosition);
 vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
 vec3 A=refract(V,N,1./1.45);
 vec3 R=reflect(V,N);
 float cosV=clamp(dot(-V,N),0.,1.);
 float fresnel=.03374+.96626*pow(1.-cosV,5.);
 vec3 q=abs(p);
 vec3 gap=vec3(1.525,2.075,.80)-q+abs(n)*10.;
 float m=min(min(gap.x,gap.y),gap.z);
 float width=max(.001,.86*fwidth(m));
 float edge=1.-smoothstep(.003-width,.003+width,m);
 float bevel=1.-smoothstep(.0,.021+width,m);
 // A pair of daylight strips follows the viewer across the polished panes.
 float reveal=dot(R,normalize(vec3(.23,.65,-.72)));
 float inner=dot(reflect(A,N),normalize(vec3(.23,.65,-.72)));
 float sky=.18*smoothstep(.60,.97,reveal)+.07*smoothstep(.83,.99,inner);
 float u=R.x+.23*R.y+.09*world.x;
 float streak=exp(-pow(abs(u-.74)*18.,2.))+.76*exp(-pow(abs(u-.787)*78.,2.));
 float glow=clamp(.026+fresnel*.47+sky+.069*streak+.58*edge+.13*bevel,0.,.91);
 vec3 c=vec3(.95,.986,1.)*(.82+.67*bevel+1.4*edge+sky);
 gl_FragColor=vec4(c,glow);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export function makeWinter({scene}){
 const root=new T.Group();root.name='The shedding tree';root.position.set(4.35,0,9.2);
 const time={value:0},startTime={value:0},uniforms={time,startTime};
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 let activated=false,begun=false;
 let seed=0x71cdf;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const verts=[],details=[],idx=[],buds=[];
 function emit(v,a,b,t=0){
  const at=verts.length/3;
  verts.push(v.x,v.y,v.z);details.push(a,b,t);return at
 }
 function piece(points,r0,r1,count=6,sides=6){
  const path=new T.CatmullRomCurve3(points);
  path.arcLengthDivisions=Math.max(14,2*count);
  const frames=path.computeFrenetFrames(count,false),shift=random()*tau;
  for(let j=0;j<=count;j++){
   const t=j/count,p=path.getPointAt(t),u=frames.normals[j],v=frames.binormals[j];
   const d=r1+(r0-r1)*Math.pow(1-t,1.12),start=verts.length/3;
   for(let k=0;k<sides;k++){
    const a=tau*k/sides,b=a+t*(r0>.08?1.28:.29);
    const fold=cos(a*5+shift)+.44*cos(a*7+shift+1.27*t);
    const r=d*(1+fold*.103);
    const p1=p.clone().addScaledVector(u,r*cos(b)).addScaledVector(v,r*sin(b));
    const glint=.5+.5*cos(a*3+.66*shift);
    emit(p1,.11+.73*glint*glint+.08*sin(a*5)+.03*t,shift/tau+t*.36);
    if(j<count){
     const x=start+k,y=start+(k+1)%sides;
     idx.push(x,y,x+sides,x+sides,y,y+sides)
    }
   }
  }
  return path
 }
 const stem=(points,...rest)=>piece(points.map(p=>new V(...p)),...rest);
 // Fluted, bowed spine with an old storm bend. Auxiliary stems spiral
 // up from the buttress, separating into the lower asymmetrical crown.
 const trunk=stem([[0,-.035,0],[-.108,.35,.022],[-.128,.72,.086],[.025,1.061,.05],[.13,1.48,-.077],[-.075,1.93,-.127],[-.147,2.44,.055],[.067,2.97,.119],[.185,3.4,.06],[.086,3.723,-.008]],.18,.008,43,18);
 for(let j=0;j<15;j++){
  const a=j*2.39996,k=.375+random()*.89,l=.27+random()*.315;
  const t=.05+random()*.241;
  const stalk=trunk.getPointAt(t),pts=[stalk];
  for(let q=0;q<=5;q++){
   const f=q/5,arc=a+sin(6*f+j*.86)*(.19-.12*f);
   pts.push(new V((.124+k*f*.93)*cos(arc)-.055*(1-f),.008+(.05+.25*random())*(1-f)**4,.013+(.105+l*f*.85)*sin(arc)))
  }
  pts[1].y=.145+random()*.071;
  const rootlet=piece(pts,.066+random()*.04,.002,11,8);
  for(let q=0;q<3;q++){
   const b=rootlet.getPointAt(.5+q*.117);
   const end=new V(b.x+(.135+random()*.09)*cos(a+1.1),.007,b.z+.119*sin(a+1.1));
   piece([b,b.clone().lerp(end,.47).add(new V(.02,.005,.024)),end],.012,.001,4,4)
  }
 }
 for(let i=0;i<5;i++){
  const points=[];
  for(let j=0;j<=14;j++){
   const t=j/14,a=i*1.257+3.36*t+.3*sin(t*8.);
   const r=.151-.095*t,base=trunk.getPointAt(.583*t);
   points.push(base.add(new V(r*cos(a),0,r*sin(a))))
  }
  piece(points,.065,.007,24,7)
 }
 function leaflet(p,a,len,tilt){
  const d=new V(cos(a),tilt,.65*sin(a)).normalize(),cross=new V(-sin(a),random()*.67-.4,cos(a));
  const m=p.clone().addScaledVector(d,len*.49),tip=p.clone().addScaledVector(d,len);
  const ridge=m.clone();ridge.y+=len*.15;
  const b=random(),h=.23+random()*.63;
  const j=emit(p,.24*h,b,1);
  emit(m.clone().addScaledVector(cross,len*.274),h,b,1);
  emit(tip,h*.78,b,1);
  emit(m.clone().addScaledVector(cross,-len*.235),h*.45,b,1);
  emit(ridge,.46+.53*h,b,1);
  idx.push(j,j+1,j+4,j+1,j+2,j+4,j+2,j+3,j+4,j+3,j,j+4);
  buds.push(p)
 }
 function branch(a,b,r,tip,curl){
  const m=a.clone().lerp(b,.35).add(curl);
  const p=a.clone().lerp(b,.74).addScaledVector(curl,.63);
  p.x+=random()*.075-.032;
  return piece([a,m,p,b],r,tip,r>.03?11:5,r>.03?8:5)
 }
 // Soft limits turn terminal shoots up near the vitrine instead of
 // cropping tips to a rectangular hedge.
 function tame(p){
  function arch(q,near,end){return Math.abs(q)<near?q:Math.sign(q)*(near+(end-near)*Math.tanh((Math.abs(q)-near)/(end-near)))}
  p.x=arch(p.x,1.06,1.355);p.z=arch(p.z,.382,.637);p.y=arch(p.y,3.59,3.987);return p
 }
 const boughs=[
 [.283,-.91,1.63,.19],[.345,.93,1.91,.048],[.408,.29,2.145,-.43],
 [.458,-1.09,2.324,-.106],[.542,.96,2.665,-.204],[.55,.56,2.429,.41],
 [.575,-.665,2.68,.384],[.61,-.764,3.02,-.391],[.601,.062,2.741,-.48],
 [.675,.92,3.206,.255],[.701,-.98,3.28,.064],[.755,.556,3.44,-.35],
 [.762,-.37,3.51,.417],[.819,.64,3.546,.115],[.873,-.49,3.73,-.092],
 [.921,.219,3.789,.28],[.946,-.037,3.84,-.194]
 ];
 for(let j=0;j<boughs.length;j++){
  const [t,x,y,z]=boughs[j],a=trunk.getPointAt(t),tip=new V(x,y,z),sign=x<0?-1:1;
  const arm=branch(a,tip,.089*(1-t)+.017,.008,new V(.094*sign,-.252+.132*t,.09*sin(j)));
  for(let i=0;i<6;i++){
   const f=.219+i*.156,az=Math.atan2(z,x)+(i%2?1:-1)*(.57+.84*random());
   const q=arm.getPointAt(f),r=.192+.165*random();
   const end=tame(q.clone().add(new V(r*cos(az),.202+random()*.266,.54*r*sin(az))));
   const shoot=branch(q,end,.022*(1-t*.57),.004,new V(.046*sign,-.073,.037*sin(i)));
   for(let k=0;k<5;k++){
    const e=shoot.getPointAt(.292+k*.175),angle=az+(k%2?1:-1)*(.7+random());
    const dist=.094+random()*.105;
    const fin=tame(e.clone().add(new V(dist*cos(angle),.043+random()*.133,.51*dist*sin(angle))));
    const sprig=branch(e,fin,.005,.0017,new V(.02*cos(angle),-.029,.011*sin(angle)));
    for(let q=0;q<6;q++){
     const node=sprig.getPointAt(.281+q*.143);
     leaflet(node,angle+(q%2?1:-1)*(.46+random()*.91),.041+random()*.066,.1+random()*.75)
    }
   }
  }
 }
 // A handful of last season's leaves rests directly on the gallery floor.
 const possible=buds.length;
 for(let i=0;i<53;i++){
  const a=i*2.3999;
  leaflet(new V(cos(a)*(.215+random()*.99),.009,sin(a)*(.12+random()*.42)),i*1.173,.033+random()*.042,.066)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geo.setAttribute('detail',new T.Float32BufferAttribute(details,3));geo.setIndex(idx);geo.computeVertexNormals();
 const foliage=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide}));
 foliage.name='Emerald · folded foliage and filigree roots';root.add(foliage);
 const pos=[],drift=[],wing=[];
 for(let i=0;i<63;i++){
  const site=buds[Math.floor(random()*possible)],a=random(),s=4.3+random()*3.65,b=.65+random()*.59;
  for(const [x,y] of [[-1,0],[0,-.45],[1,0],[1,0],[0,.45],[-1,0]]){
   pos.push(site.x,site.y,site.z);drift.push(a,s,b);wing.push(x,y)
  }
 }
 const drops=new T.BufferGeometry();
 for(const [key,arr,n] of [['position',pos,3],['drift',drift,3],['wing',wing,2]])drops.setAttribute(key,new T.Float32BufferAttribute(arr,n));
 drops.boundingSphere=new T.Sphere(new V(0,2,0),2.61);
 const fall=new T.Mesh(drops,new T.ShaderMaterial({uniforms,vertexShader:rainVS,fragmentShader:rainFS,side:T.DoubleSide}));
 fall.name='Shed leaves';fall.visible=false;root.add(fall);
 const pane=new T.Mesh(new T.BoxGeometry(3.05,4.15,1.6),new T.ShaderMaterial({
  vertexShader:glassVS,fragmentShader:glassFS,transparent:true,side:T.DoubleSide,depthWrite:false
 }));
 pane.userData.burnSurface='glass';pane.name='01 Clean · low-iron glass';pane.position.y=2.075;pane.renderOrder=6;root.add(pane);
 root.traverse(m=>{if(m.isMesh){m.raycast=()=>{};m.userData.noShadow=true}});
 scene.add(root);
 return {
  group:root,
  bounds:{minX:2.825,maxX:5.875,minZ:8.4,maxZ:10},
  activate(){
   if(activated)return false;
   activated=true;
   if(reduced)startTime.value=-4;
   return true
  },
  tick(t){
   if(reduced)return;
   time.value=t;
   // Use the first visible tick as the origin, including on a cold entry.
   if(!begun){startTime.value=t;begun=activated}
   fall.visible=t-startTime.value>=2.85
  },
  dispose(){root.removeFromParent();for(const m of root.children){m.geometry.dispose();m.material.dispose()}}
 }
}
