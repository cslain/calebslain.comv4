// The connecting car (test, ?car=1, Dec 28 2026). A short gangway between the train and the white gallery that works as an airlock: its two doors are never open together,
// so the page never draws or holds both galleries at once. Each gallery has its own copy of the car; the page (index.html, __CAR) moves the visitor from one copy to the other
// while both doors are shut and the lamp cuts out. Its materials light themselves, so both copies look alike whatever each gallery's own lights and colour are.
// Local frame: floor y 0, the train's end wall at z 0, the white gallery's wall at z -L, the visitor walks toward -z.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const DW=.72,DH=2.27,H=2.5,HW=1.36;
const VS=`attribute vec4 aC;uniform float uOz;varying vec3 vP,vN;varying vec4 vC;void main(){vP=position+vec3(0.,0.,uOz);vN=normal;vC=aC;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;}`;
// aC: colour, and what it is made of (0 rubber bellows, 1 steel plate floor, 2 oak, 3 white lacquer, 4 brass, 5 lamp, 6 frosted window)
const FS=`precision highp float;varying vec3 vP,vN;varying vec4 vC;uniform float uL,uG,uT,uLen,uNe;uniform vec3 uWin,uEx;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.55);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
// the white gallery's tone curve takes the smallest channel's toe off every colour; this puts it back first
vec4 out4(vec3 c){c*=uEx;float m=min(c.r,min(c.g,c.b)),y=m<.04?sqrt(m/6.25):m+.04;return vec4(c+(y-m)*uNe,1.);}
void main(){vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.),a=vC.rgb;float m=vC.a,sp=.12,gl=16.;
 if(m>4.5&&m<5.5){gl_FragColor=out4(vec3(1.,.72,.42)*(.03+2.1*uL));return;}
 if(m>5.5){float e=smoothstep(.0,.5,n(vP.xy*60.)*.4+.4);gl_FragColor=out4(uWin*(.75+.25*e));return;}
 if(m<.5){a*=.75+.5*n(vP.zy*vec2(8.,3.));sp=.10;gl=10.;}
 else if(m<1.5){vec2 q=vP.xz*9.;float s=mod(floor(q.x)+floor(q.y),2.);vec2 f=fract(q)-.5;f=s>.5?f:f.yx;float b=smoothstep(.34,.28,abs(f.x))*smoothstep(.13,.06,abs(f.y));a*=.55+.9*b;a*=.7+.45*n(vP.xz*2.3);sp=.30+.6*b;gl=22.;}
 else if(m<2.5){float g=n(vec2(vP.x*46.+n(vP.xy*vec2(3.,.7))*7.,vP.y*2.2));a*=.62+.62*g;sp=.22;gl=26.;}
 else if(m<3.5){sp=.25;gl=30.;}else{sp=1.1;gl=40.;}
 vec3 V=normalize(cameraPosition-vP),c=a*.012;V=normalize(vec3(0.,1.55,-uLen*.5)-vP+vec3(0.,0.,.8));
 for(int i=0;i<3;i++){vec3 L=vec3(0.,${(H-.12).toFixed(2)},-uLen*(.18+.32*float(i)))-vP;float d=length(L);L/=d;float k=max(dot(N,L),0.)/(.5+d*d);c+=vec3(1.,.66,.36)*uL*k*(a*1.15+sp*.10*pow(max(dot(reflect(-L,N),V),0.),gl));}
 {vec3 L=vec3(1.05,1.35,-uLen*.5)-vP;L.z=clamp(L.z,-1.1,1.1)*.55+L.z*.45;float d=length(L);L/=d;float k=(max(dot(N,L),0.)*.85+.15)/(.35+d*d);c+=vec3(.09,1.,.45)*uG*k*(a*1.1+sp*.22*pow(max(dot(reflect(-L,N),V),0.),gl));}
 c*=.72+.28*smoothstep(0.,.35,vP.y+(m>.5&&m<1.5?1.:0.));
 // the faces that look out into the train or the gallery take that room's light, not the car's
 if(N.z>.5&&vP.z>-.2)c=a*vec3(.95,.62,.36)*(.42+.34*smoothstep(0.,2.2,vP.y))+sp*vec3(.10,.06,.03)*pow(max(N.z,0.),2.)*.4;
 if(N.z<-.5&&vP.z<-uLen+.2)c=a*vec3(1.,.985,.95)*(.80+.10*smoothstep(0.,2.2,vP.y));
 gl_FragColor=out4(c);}`;
export function makeCar({len=5,cabinet=null}={}){
 const U={uL:{value:1},uG:{value:cabinet?.8:.10},uT:{value:0},uLen:{value:len}},cars=[];
 const paint=(g,rgb,m)=>{const n=g.attributes.position.count,a=new Float32Array(n*4);for(let i=0;i<n;i++)a.set([...rgb,m],i*4);g.setAttribute('aC',new THREE.BufferAttribute(a,4));g.deleteAttribute('uv');return g.index?g.toNonIndexed():g};
 const box=(w,h,d,x,y,z,rgb,m)=>paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),rgb,m);
 const RUB=[.055,.058,.06],STEEL=[.20,.21,.21],OAK=[.20,.095,.045],WHITE=[.74,.73,.70],BRASS=[.62,.42,.16],DARK=[.035,.036,.038];
 const shell=(()=>{const g=[],z0=-.30,z1=-len+.30,per=.17,n=Math.round((z0-z1)/per),st=(z0-z1)/n;
  // bellows: folded rubber on both walls and the roof
  const strip=(P,Q,nx)=>{const b=new THREE.BufferGeometry(),p=[];p.push(...P[0],...Q[0],...Q[1],...P[0],...Q[1],...P[1]);b.setAttribute('position',new THREE.Float32BufferAttribute(p,3));b.computeVertexNormals();b.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(12),2));g.push(paint(b,RUB,0))};
  for(let i=0;i<n;i++){const za=z0-i*st,zb=za-st/2,zc=za-st,o=.075;for(const s of [-1,1]){const x=s*HW,X=s*(HW+o);strip([[x,0,za],[x,H,za]],[[X,0,zb],[X,H+o,zb]]);strip([[X,0,zb],[X,H+o,zb]],[[x,0,zc],[x,H,zc]])}
   strip([[-HW,H,za],[HW,H,za]],[[-HW-o,H+o,zb],[HW+o,H+o,zb]]);strip([[-HW-o,H+o,zb],[HW+o,H+o,zb]],[[-HW,H,zc],[HW,H,zc]])}
  g.push(paint(new THREE.PlaneGeometry(2*HW+.2,len+.02,1,1).rotateX(-Math.PI/2).translate(0,.004,-len/2),STEEL,1));
  // the two end frames: each hides the pockets the door leaves slide into. Oak at the train's end, white at the gallery's
  for(const [z,s,c,m] of [[-.30,1,OAK,2],[-len+.30,-1,WHITE,3]]){const w=HW+.12-DW,t=.05;for(const k of [-1,1])g.push(box(w,H+.1,t,k*(DW+w/2),(H+.1)/2,z,c,m));g.push(box(2*DW,H+.1-DH,t,0,DH+(H+.1-DH)/2,z,c,m));
   for(const k of [-1,1])g.push(box(.028,DH,.07,k*(DW+.014),DH/2,z,BRASS,4));g.push(box(2*DW+.056,.028,.07,0,DH+.014,z,BRASS,4));
   // pocket walls, floor sill and lining out to the wall of the train or the gallery
   for(const k of [-1,1])g.push(box(.05,H+.1,.32,k*(HW+.1),(H+.1)/2,z+s*.15,DARK,0));g.push(box(2*HW+.2,.05,.32,0,DH+.05,z+s*.15,DARK,0));g.push(box(2*DW+.1,.014,.30,0,.005,z+s*.14,BRASS,4))}
  // outer end walls, seen from the train and from the gallery round the closed door
  for(const [z,c,m] of [[-.012,OAK,2],[-len+.012,WHITE,3]]){for(const k of [-1,1])g.push(box(1.1,3.6,.02,k*(DW+.55),1.8,z,c,m));g.push(box(2*DW,3.6-DH,.02,0,DH+(3.6-DH)/2,z,c,m))}
  for(let i=0;i<3;i++)g.push(box(.10,.035,.62,0,H-.045,-len*(.18+.32*i),[1,1,1],5),box(.15,.02,.68,0,H-.02,-len*(.18+.32*i),BRASS,4));
  // grab rails on the free wall
  for(const y of [.95])g.push(paint(new THREE.CylinderGeometry(.016,.016,len-1.1,10).rotateX(Math.PI/2).translate(-HW+.07,y,-len/2),BRASS,4));
  return mergeGeometries(g)})();
 // one door leaf, its window a tall slot; s: which half
 const leaf=(s,white)=>{const w=DW+.012,c=white?WHITE:OAK,m=white?3:2,g=[],wx=.20,wy0=.98,wy1=1.92,cx=0;
  g.push(box((w-wx)/2,DH,.042,-(w+wx)/4,DH/2,0,c,m),box((w-wx)/2,DH,.042,(w+wx)/4,DH/2,0,c,m),box(wx,wy0,.042,0,wy0/2,0,c,m),box(wx,DH-wy1,.042,0,(DH+wy1)/2,0,c,m));
  for(const k of [-1,1]){g.push(box(.012,wy1-wy0+.02,.05,k*(wx/2+.004),(wy0+wy1)/2,0,BRASS,4));g.push(box(.02,.34,.022,-s*(w/2-.07),1.05,k*.032,BRASS,4))}for(const y of [wy0,wy1])g.push(box(wx+.02,.012,.05,0,y,0,BRASS,4));
  if(!white)for(const [y,h] of [[.5,.62]])for(const k of [-1,1])g.push(box(w-.2,.014,.052,0,y+k*h/2,0,BRASS,4));
  g.push(box(wx,wy1-wy0,.012,0,(wy0+wy1)/2,0,[1,1,1],6));return mergeGeometries(g)};
 const LG=[[leaf(-1,0),leaf(1,0)],[leaf(-1,1),leaf(1,1)]];
 const mat=(ex,ne,win,oz=0)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,side:THREE.DoubleSide,uniforms:{...U,uEx:ex,uNe:ne,uWin:{value:win},uOz:{value:oz}}});
 for(let w=0;w<2;w++){const g=new THREE.Group(),ex={value:new THREE.Vector3(1,1,1)},doors=[],ne={value:w};const sh=new THREE.Mesh(shell,mat(ex,ne,new THREE.Vector3()));g.add(sh);
  // what glows through a shut door's window: the train is dim and warm, the gallery bright and white
  for(let d=0;d<2;d++){const mt=mat(ex,ne,d?new THREE.Vector3(.80,.78,.73):new THREE.Vector3(.30,.16,.07),d?-len+.16:-.16),L=[-1,1].map((s,i)=>{const m=new THREE.Mesh(LG[d][i],mt);m.position.set(s*DW/2,0,d?-len+.16:-.16);g.add(m);return m});doors.push(L)}
  g.traverse(o=>{o.frustumCulled=false;o.userData.noSkirt=1;o.userData.noReflect=true});g.userData={doors,ex};cars.push(g)}
 let cab=null;if(cabinet){cab=cabinet({T:THREE});cab.mirrors.forEach(m=>m.visible=false);const k=.60;cab.group.scale.setScalar(k);cab.group.rotation.y=-Math.PI/2;cab.group.position.set(HW-.10,.01,-len/2);cars[0].add(cab.group);cab.pick(0)}
 let pick=0,tp=0,sk=0;
 return {cars,U,cab,len,
  // which copy holds the cabinet
  world(w){if(cab){cars[w].add(cab.group);cab.U.power.value=w?1.7:1}},
  set(d,o){const k=o*o*(3-2*o);for(const c of cars)c.userData.doors[d].forEach((m,i)=>{m.position.x=(i?1:-1)*(DW/2+k*(DW-.03));m.visible=true})},
  update(t,dt,inside,vh,phone){U.uT.value=t;if(!cab)return;cab.group.visible=true;if(!inside&&phone){return}cab.U.vh.value=vh;sk+=dt;if(phone&&sk<1/24)return;if(t-tp>7){tp=t;pick=(pick+1)%8;cab.pick(pick)}cab.update(t,sk);sk=0}}
}
