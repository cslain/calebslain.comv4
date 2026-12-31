// White Gallery, on the visitor's right when facing the train.
// All transforms here are in White-local metres. One shared rear-surface
// capture serves every visible glass piece. No room copy or extra RAF.
import * as T from '/calebslain.comv4/secretgallerylab3/vendor/three.module.min.js';

const W=1.05,H=.94,SILL=.32,FACE=.40,SCALE=.756;
const {PI,sin,cos}=Math,TAU=2*PI,V=T.Vector3;
const title='CABINET  OF  CURIOSITIES';
const places=[
 ['rainbow','RAINBOW BUTTERFLY KILLER','Strike the iridescent butterfly over the Waterworks whirlpool.'],
 ['willy','WILLY’S REVOLVER','Find and pick up Willy’s Revolver in the desert.'],
 ['tape','GUEST TAPE','Record a performance at the piano and share it with the gallery.'],
 ['pianist','11:11','First Place · Piano Lover (1111)\nPlay the piano for 11 minutes and 11 seconds across visits.'],
 ['critic','ART CRITIC','Read the labels of all 19 paintings.'],
 ['swap','ART CRITIC II','Swap one framed painting for another on the wall.'],
 ['demon','ART CRITIC III','Shoot the Demon painting in the desert.'],
 ['fire','ART CRITIC 4EVER','Burn a painting in the desert fire.']
];
const slotX=i=>(i%4-1.5)*W;
const slotY=i=>SILL+(2-Math.floor(i/4))*H;

// The case, and each articulated specimen, are a single batched geometry.
// Open strokes are capped. Broad silhouettes have front and back bevels.
function casting(){
 const chunks=[];
 let count=0,joint=0;
 function put(g,kind,x=0,y=0,z=0,rx=0,ry=0,rz=0,gauge=.08){
  if(rx||ry||rz)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')));
  if(x||y||z)g.translate(x,y,z);
  if(g.index)g=g.toNonIndexed();
  if(!g.attributes.normal)g.computeVertexNormals();
  count+=g.attributes.position.count;
  chunks.push({g,kind,joint,gauge})
 }
 function box(k,x,y,z,w,h,d,...angles){put(new T.BoxGeometry(w,h,d),k,x,y,z,...angles)}
 function ball(k,x,y,z,a,b=a,c=a){
  const cuts=a>.05?20:10;
  put(new T.SphereGeometry(1,cuts,cuts*.6).scale(a,b,c),k,x,y,z,0,0,0,2*c)
 }
 function disc(k,x,y,z,r,h,sy=0,n=28,sz=1){
  put(new T.CylinderGeometry(r,r,h,n).scale(1,1,sz),k,x,y,z,sy,0,0,sy?h:2*r*sz)
 }
 function ring(k,x,y,z,r,w,rx=0,ry=0,rz=0,n=42){
  put(new T.TorusGeometry(r,w,8,n),k,x,y,z,rx,ry,rz,2*w)
 }
 function facet(k,points,z,d,bevel=.01){
  const p=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  const g=new T.ExtrudeGeometry(p,{depth:d,bevelEnabled:!!bevel,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel,curveSegments:4});
  // Average across split face vertices separately for the bend normal.
  // Keep the detailed mesh normals intact for the hard reflected glints.
  const attr=g.attributes.position,raw=g.attributes.normal,groups=new Map(),same=[];
  for(let i=0;i<attr.count;i++){
   const key=[attr.getX(i),attr.getY(i),attr.getZ(i)].map(f=>Math.round(1e4*f)).join(',');
   if(!groups.has(key))groups.set(key,new V());
   const n=groups.get(key);n.x+=raw.getX(i);n.y+=raw.getY(i);n.z+=raw.getZ(i);same.push(n)
  }
  const bend=raw.clone();
  for(let i=0;i<attr.count;i++){
   const n=same[i].normalize();
   bend.setXYZ(i,n.x,n.y,n.z)
  }
  g.setAttribute('bend',bend);
  put(g,k,0,0,z-d*.5,0,0,0,d+bevel*2)
 }
 // Parallel transport around a spine produces closed crystal strokes,
 // including the twisted recording ribbon and irregular Art Critic frames.
 function sweep(k,path,radius,steps=24,loop=false,flat=1,twist=0,sides=8){
  const curve=Array.isArray(path)?new T.CatmullRomCurve3(path.map(p=>new V(...p)),loop):null;
  const pos=t=>curve?curve.getPoint(t):new V(...path(t));
  const p=[],idx=[],sizes=[],frames=[];
  let axis;
  for(let j=0;j<=steps;j++){
   const u=j/steps,a=pos(u);
   const t=pos(loop?(u+.0001)%1:Math.min(1,u+.0001)).sub(pos(loop?(u+.9999)%1:Math.max(0,u-.0001))).normalize();
   if(!axis)axis=Math.abs(t.z)<.97?new V(0,0,1):new V(1,0,0);
   axis=axis.addScaledVector(t,-axis.dot(t)).normalize();
   const b=axis.clone().applyAxisAngle(t,u*twist),c=new V().crossVectors(t,b);
   frames.push({a,b,c,t});sizes.push(typeof radius==='function'?radius(u):radius)
  }
  // Close the small angular drift of the transported frame at the seam.
  const last=frames[steps],first=frames[0];
  const drift=loop?Math.atan2(first.b.dot(last.c),first.b.dot(last.b)):0;
  for(let j=0;j<=steps;j++){
   const {a,b,c,t}=frames[j],r=sizes[j];
   if(loop){b.applyAxisAngle(t,drift*j/steps);c.applyAxisAngle(t,drift*j/steps)}
   for(let q=0;q<sides;q++){
    const v=q*TAU/sides,pt=a.clone().addScaledVector(b,flat*r*cos(v)).addScaledVector(c,r*sin(v));
    if(loop&&j===steps)p.push(p[q*3],p[q*3+1],p[q*3+2]);else p.push(pt.x,pt.y,pt.z);
    if(j<steps){
     const o=j*sides+q,l=j*sides+(q+1)%sides;
     idx.push(o,l,o+sides,l,l+sides,o+sides)
    }
   }
  }
  if(!loop){
   for(const end of [0,steps]){
    const {a}=frames[end],center=p.length/3;
    p.push(a.x,a.y,a.z);
    for(let q=0;q<sides;q++){
     const j=end*sides+q,l=end*sides+(q+1)%sides;
     if(end===0)idx.push(center,l,j);else idx.push(center,j,l)
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(idx);g.computeVertexNormals();
  if(loop){
   const n=g.attributes.normal;
   for(let q=0;q<sides;q++){
    const j=q+steps*sides,v=new V().fromBufferAttribute(n,q).add(new V().fromBufferAttribute(n,j)).normalize();
    n.setXYZ(q,v.x,v.y,v.z);n.setXYZ(j,v.x,v.y,v.z)
   }
  }
  put(g,k,0,0,0,0,0,0,2*sizes[Math.floor(steps/2)]*flat)
 }
 function mesh(){
  const g=new T.BufferGeometry(),keys=['position','normal','bend','style'];
  for(const key of keys)g.setAttribute(key,new T.BufferAttribute(new Float32Array(count*3),3));
  let ptr=0;
  for(const part of chunks){
   const a=part.g.attributes,m=a.position.count;
   for(const key of ['position','normal','bend'])g.attributes[key].array.set((a[key]||a.normal).array,ptr*3);
   for(let i=0;i<m;i++)g.attributes.style.setXYZ(i+ptr,part.kind,part.joint,part.gauge);
   ptr+=m;part.g.dispose()
  }
  g.computeBoundingSphere();return g
 }
 return {put,box,ball,disc,ring,sweep,facet,mesh,tag:v=>joint=v}
}

// The four critics share the same pinched frame and lens. Each casts
// a different shadow through it. Joint IDs drive both glass passes.
function sculpture(id){
 const b=casting(),{tag,disc,ring,box,facet,ball,sweep}=b;
 disc(5,0,.028,0,.227,.048,0,36,.68);
 disc(2,0,.056,0,.212,.008,0,36,.68);
 disc(0,0,.069,0,.19,.021,0,36,.69);
 if(id===0){
  // A single curving sprig and four iridescent, folding wings.
  sweep(0,[[-.10,.072,0],[-.20,.17,-.085],[-.18,.29,-.095],[.002,.407,.004]],u=>.044-.031*u,28);
  sweep(2,[[.12,.07,0],[-.047,.21,.015],[-.03,.38,.02],[0,.516,.04]],.008,21);
  ball(5,0,.541,.04,.036,.164,.041);
  ball(2,0,.677,.049,.036);
  for(const s of [-1,1]){
   sweep(2,[[0,.67,.052],[s*.024,.73,.061],[s*.087,.77,.046]],.004,12);
   ball(2,s*.087,.77,.046,.009);
   tag(s);
   const wing=(points,z)=>facet(1,points.map(([x,y])=>[x*s,y]),z,.042,.012);
   wing([[.032,.552],[.145,.718],[.359,.843],[.455,.851],[.462,.785],[.401,.648],[.299,.55],[.153,.51]],.04);
   wing([[.04,.485],[.169,.478],[.312,.523],[.369,.456],[.338,.33],[.241,.267],[.14,.294],[.093,.364]],.022);
   for(const [x,y] of [[.425,.815],[.416,.719],[.385,.643],[.304,.552],[.332,.398],[.296,.329],[.217,.288]]){
    const z=y>.54?.075:.055;
    sweep(2,[[s*.043,.519,z],[s*(.18*x+.082),.52+(y-.51)*.47,z+.01],[x*s,y,z]],.0038,9);
    ball(2,s*x,y,z,.011)
   }
   tag(0)
  }
 }else if(id===1){
  // The revolver is a narrow cast-glass silhouette with a revolving
  // cut-away cylinder. The rising barrel crosses a crescent desert moon.
  sweep(0,[[.108,.073,-.016],[.238,.18,-.051],[.27,.29,-.095],[.105,.36,-.09]],u=>.056-u*.036,22);
  sweep(2,t=>[.304*cos(PI*(.1+1.12*t)),.505+.304*sin(PI*(.1+1.12*t)),-.122],.009,40);
  const lift=([x,y])=>[x*.847-y*.532,.49+x*.532+y*.847];
  const stamp=(k,coords,z,d,f)=>facet(k,coords.map(lift),z,d,f);
  stamp(0,[[-.22,-.022],[-.365,-.245],[-.336,-.277],[-.20,-.277],[-.146,-.143],[-.065,-.062],[.132,-.062],[.132,.09],[-.167,.09]],0,.099,.016);
  stamp(5,[[-.224,-.039],[-.327,-.242],[-.23,-.242],[-.169,-.112]],.067,.027,.008);
  stamp(0,[[.123,.007],[.515,.007],[.515,.087],[.475,.088],[.454,.122],[.439,.122],[.436,.087],[.123,.087]],0,.072,.009);
  stamp(2,[[.17,-.033],[.363,-.033],[.363,-.009],[.17,-.009]],0,.042,.004);
  stamp(5,[[-.205,.049],[-.238,.108],[-.278,.121],[-.29,.17],[-.196,.154],[-.126,.091]],0,.04,.006);
  const guard=lift([-.044,-.111]);
  ring(0,...guard,0,.077,.013);
  sweep(2,[[...lift([-.049,-.068]),0],[...lift([-.053,-.128]),0],[...lift([-.015,-.155]),0]],.01,11);
  tag(2);
  disc(0,0,.49,.07,.105,.092,PI/2);ring(2,0,.49,.12,.1,.009);ball(2,0,.49,.119,.021);
  for(let i=0;i<6;i++)disc(5,.063*cos(TAU*i/6),.49+.063*sin(TAU*i/6),.118,.022,.01,PI/2,14);
  tag(0)
 }else if(id===2){
  // One unbroken recording winds through two turning glass reels.
  sweep(0,u=>[.363*sin(TAU*u),.506+.351*sin(2*TAU*u),.085*cos(TAU*u)],.059,100,true,.32,2*TAU);
  sweep(2,[[-.08,.068,.022],[-.205,.117,.051],[-.228,.165,.044]],.012,14);
  for(const s of [-1,1]){
   const x=s*.213,y=.506+s*.21;
   tag(3*s);
   ring(0,x,y,.042,.105,.025);
   ring(2,x,y,.059,.125,.005);
   for(let j=0;j<3;j++){
    const a=TAU*j/3;
    sweep(0,[[x,y,.039],[x+.05*cos(a+.17),y+.05*sin(a+.17),.045],[x+.101*cos(a),y+.101*sin(a),.04]],.013,10)
   }
   disc(5,x,y,.04,.034,.082,PI/2);ball(2,x,y,.081,.016);tag(0)
  }
 }else if(id===3){
  // Two measures of eleven, a dancing arpeggio and a suspended beat.
  const spine=t=>[-.025+.166*sin(PI*(t*1.64-.25)),.103+.75*t,-.035+.075*cos(PI*t)];
  sweep(0,spine,.042,30);
  sweep(2,t=>[.07-.378*sin(PI*t),.075+.87*t,-.092],.011,34);
  for(let i=0;i<22;i++){
   const t=i/21,[x,y,z]=spine(t),a=t*3.72-1.82,len=.307-.14*t+.075*sin(PI*t);
   tag(i+10);
   box(0,x+len*.38*cos(a),y,z-len*.38*sin(a),len,.024,.091,0,a);
   if(![2,6].includes(i%7))box(5,x+len*.15*cos(a),y+.014,z-len*.15*sin(a),len*.51,.016,.054,0,a)
  }
  tag(4);
  sweep(2,[[.07,.945,-.092],[.07,.699,-.092]],.004,2);
  ball(0,.07,.681,-.092,.046,.071,.046);tag(0)
 }else{
  const frame=(u,v)=>{
   const a=u*TAU;
   return [(.321+.027*v)*cos(a)+.062*sin(a),.49+(.362+.032*v)*sin(a),.064*sin(2*a)+v*.033]
  };
  sweep(0,t=>frame(t,0),t=>.051+.026*sin(2*t*TAU+.38),66,true,1.14,0,12);
  sweep(2,t=>frame(t,1),.0058,64,true);
  disc(0,-.068,.083,.01,.027,.086);
  const lid=(s,h=.128)=>sweep(0,t=>[(t-.5)*.544,.49+s*h*sin(PI*t),.055*sin(PI*t)],t=>.007+.011*sin(PI*t),24);
  if(id===4){
   // First glance.
   lid(1);lid(-1);
   ball(0,0,.49,.04,.114,.114,.074);
   tag(5);
   ring(2,0,.49,.111,.068,.009);
   for(let j=0;j<18;j++){
    const a=TAU*j/18;
    sweep(2,[[.066*cos(a),.49+.066*sin(a),.111],[.101*cos(a+.19),.49+.101*sin(a+.19),.081]],.0037,2)
   }
   ball(5,0,.49,.111,.05,.05,.028);ball(2,-.015,.511,.136,.012);tag(0)
  }else if(id===5){
   // Exchange. Two pictures pass, one through the other.
   for(const s of [-1,1]){
    tag(s*6);
    const x=s*.089,y=.49+s*.059,z=.025+s*.047;
    for(const t of [-1,1]){
     box(0,x+t*.136,y,z,.029,.307,.038);
     box(0,x,y+t*.139,z,.266,.026,.038)
    }
    ball(2,x,y,z,.023);tag(0)
   }
   lid(1,.204);lid(-1,.204)
  }else if(id===6){
   // A punctured iris, a single shot and radiating fractures.
   lid(1,.169);lid(-1,.169);
   tag(7);
   for(let j=0;j<9;j++){
    const a=j*TAU/9,r=j%2?.192:.151;
    const pol=(da,rr)=>[rr*cos(a+da),.49+rr*sin(a+da)];
    facet(0,[pol(-.237,.077),pol(-.24,r-.036),pol(.049,r),pol(.22,.084)],.049,.039,.004);
    sweep(2,[[...pol(.05,r),.074],[...pol(.275,r+.053),.038],[...pol(.203,.272),.015]],.004,6)
   }
   tag(0);
   ring(5,0,.49,.065,.065,.012);
   ring(2,0,.49,.073,.057,.006)
  }else{
   // A tear caught in the flame. The inner cast lifts when noticed.
   lid(1,.1);lid(-1,.135);
   tag(8);
   facet(0,[[.015,.723],[.087,.594],[.105,.515],[.142,.559],[.152,.451],[.106,.35],[.026,.311],[-.07,.318],[-.136,.406],[-.137,.525],[-.085,.624],[-.064,.552],[.004,.644]],.075,.061,.012);
   sweep(2,[[.007,.352,.123],[-.049,.412,.118],[-.023,.495,.12],[.027,.544,.124],[.036,.619,.116]],t=>.006+.009*sin(t*PI),17);
   ball(0,-.116,.703,.08,.024,.044,.024);ball(2,.127,.65,.071,.015);tag(0)
  }
 }
 return b.mesh()
}

// Same vertex path for the near and far wall of the animated glass.
// Smooth normals bend light while the finely bevelled faces catch it.
const castVS=`
attribute vec3 style,bend;
uniform vec4 motion;
varying vec3 wPos,wN,wB,local;
varying vec2 finish;
vec3 twist(vec3 p,vec3 n,float a){
 return p*cos(a)+cross(n,p)*sin(a)+n*dot(n,p)*(1.-cos(a));
}
void main(){
 vec3 q=position,n=normal,b=bend;
 float joint=abs(style.y),s=sign(style.y),hover=motion.x,t=motion.y;
 vec3 pivot=vec3(0.),axis=vec3(0.,0.,1.);
 float a=0.;
 if(joint==1.){
   pivot=vec3(0.,.535,.045);axis=vec3(0.,1.,0.);
   a=-s*(.61*(1.-hover)+.045*hover*(1.-cos(2.1*t)));
 }else if(joint==2.){
   pivot=vec3(0.,.49,0.);
   a=1.04719755*hover;
 }else if(joint==3.){
   pivot=vec3(s*.213,.506+s*.21,0.);a=-s*t;
 }else if(joint==4.){
   pivot=vec3(.07,.945,-.092);a=.1*hover*sin(t*3.7);
 }else if(joint==5.){
   pivot=vec3(0.,.49,.04);
   axis=normalize(vec3(-motion.w,motion.z,.00001));
   a=hover*min(.48,length(motion.zw));
 }else if(joint==6.){
   pivot=vec3(0.,.49,0.);a=-3.14159265*hover;
 }else if(joint==7.){
   pivot=vec3(0.,.49,.04);a=.085*hover;
   q=pivot+(q-pivot)*(1.+hover*.10);
 }else if(joint==8.){
   q.y+=hover*(.027+.019*sin(t*3.6+q.x*9.));
   pivot=vec3(0.,.49,.075);a=.094*hover*sin(2.3*t);
 }else if(joint>=10.){
   float u=(joint-10.)/21.,tilt=u*3.72-1.82;
   pivot=vec3(-.025+.166*sin(3.141593*(1.64*u-.25)),.103+.75*u,-.035+.075*cos(3.141593*u));
   axis=vec3(sin(tilt),0.,cos(tilt));
   float beat=mod(t,6.8)-.26-4.1*u;
   a=-.079*hover*smoothstep(0.,.15,beat)*(1.-smoothstep(.18,.52,beat));
 }
 if(a!=0.){
   q=pivot+twist(q-pivot,axis,a);n=twist(n,axis,a);b=twist(b,axis,a);
 }
 wPos=(modelMatrix*vec4(q,1.)).xyz;
 wN=normalize(mat3(modelMatrix)*n);wB=normalize(mat3(modelMatrix)*b);
 local=q;finish=style.xz;
 gl_Position=projectionMatrix*viewMatrix*vec4(wPos,1.);
 #ifdef BACK_WALL
  // Flip clip-space z. With the default depth test, the farthest wall wins.
  gl_Position.z=-gl_Position.z;
 #endif
}`;
const backFS=`
varying vec3 wPos,wB;
void main(){gl_FragColor=vec4(normalize(wB),distance(cameraPosition,wPos));}
`;

// The lens is 109 mm below the canopy, 93 mm forward of the sculpture axis,
 // as in Waterworks. One datum drives both the fixture mesh and the light.
const lampLocal=i=>new V(slotX(i),slotY(i)+H-.109,FACE+.093);
// This is also the actual surface of the lit glass at the back of each bay.
// Intersecting the exit ray with the same panel keeps the lamp and its image
// registered at grazing angles, with no framebuffer copy or feedback.
const lining=`
float soft(float x,float w){float d=x/w;return exp(-d*d);}
// Ambience, power, width, warmth, shine, back spill. Waterworks percentages / 100.
uniform float caseLights[6];
vec3 bayAmber(){
 float w=caseLights[3];
 return mix(vec3(.74,.89,1.),vec3(1.,.79,.52),min(1.,w))+max(0.,w-1.)*vec3(0.,-.27,-.31);
}
float bayBeam(float dx,float dz,float hgt){
 float cone=length(vec2(dx,dz+.26*hgt))/(.056+.61*caseLights[2]*max(.01,hgt));
 return 1.-smoothstep(.52,1.24,cone);
}
vec3 panel(vec2 p,float live){
 // Front of the back panel is .062, the lens .493. Convert the smaller
 // gallery aperture into the 1.16 x 1.04 m lining field from the study.
 float dx=p.x*(1.16/1.05);
 float hgt=(.47-p.y)*(1.04/.94);
 float lamp=live*caseLights[1];
 float spill=bayBeam(dx,.034-.375,hgt)*lamp;
 float fade=smoothstep(.04,.27,hgt)*(1.-smoothstep(.74,1.08,hgt));
 float contact=1.-.73*soft(dx,.159)*soft(hgt-.95,.25);
 vec3 amber=bayAmber();
 vec3 c=vec3(.011,.016,.018)+amber*(.007+.058*spill*caseLights[5])*fade*contact;
 c+=amber*.025*lamp*caseLights[5]*soft(dx,.158)*soft(hgt-.57,.235);
 return sRGBTransferEOTF(vec4(c,1.)).rgb;
}`;
const glassFS=`
varying vec3 wPos,wN,wB,local;
varying vec2 finish;
uniform vec4 motion;
uniform vec3 center,lampPos;
uniform float inspect;
uniform sampler2D rear;
uniform mat4 lens;
uniform vec3 lensEye;
uniform float capture;
${lining}
const float height=.756;

vec3 room(vec3 origin,vec3 ray){
 vec3 sense=inspect>.5?vec3(1.):vec3(-1.,1.,-1.);
 vec3 p=(origin-center)*sense;
 vec3 d=ray*sense;
 // Ray to the luminous well, softly clipped at its side walls.
 float t=max(0.,(-.338-p.z)/min(-.015,d.z));
 vec2 q=p.xy+t*d.xy;
 float face=smoothstep(.01,.28,-d.z)*(1.-smoothstep(.431,.525,max(abs(q.x),abs(q.y))));
 float card=soft(d.x+.53,.065)+soft(d.x-.724,.042)+soft(d.y-.74,.085);
 vec3 sky=vec3(.062,.154,.097)+vec3(.65,.706,.68)*smoothstep(.13,.93,d.y);
 sky+=vec3(.28,.74,.46)*card;
 // The isolated inspector has no lined wall. Cards remain in the glass.
 vec3 backdrop=inspect>.5?vec3(.005,.012,.010):panel(q,.76+.24*motion.x);
 vec3 well=backdrop+vec3(.018,.138,.07)+vec3(.28,.31,.29)*soft(q.x,.19);
 return mix(sky,well,face);
}
vec4 backAt(vec3 point){
 vec4 a=lens*vec4(point,1.);
 vec2 uv=a.xy/a.w*.5+.5;
 if(abs(uv.x-.5)>.5||abs(uv.y-.5)>.5)return vec4(0.);
 return texture2D(rear,uv);
}
vec3 transmit(vec3 V,vec3 N,float ior,vec4 farSide,float f,out float depth){
 vec3 A=refract(V,N,1./ior);
 float low=.004*height,high=.5*height;
 // A geometry-specific analytic path covers small chips, distant views,
 // secondary mirror cameras, and devices without half-float attachments.
 depth=height*clamp(finish.y*mix(.18,1.,clamp(-dot(N,V),0.,1.)),.004,.5);
 vec3 M=-N;
 if(farSide.w>f){
  depth=clamp(farSide.w-f,low,high);
  for(int i=0;i<2;i++){
   vec4 sampleRear=backAt(wPos+A*depth);
   if(sampleRear.w>f){
    depth=mix(depth,clamp(sampleRear.w-f,low,high),.7);
    farSide=sampleRear;
   }
  }
  M=normalize(farSide.xyz+1e-5);
 }else{
  M=normalize(mix(N-2.*dot(N,V)*V,-N,.37));
 }
 if(dot(M,A)<0.)M=-M;
 vec3 B=refract(A,-M,ior);
 float dim=1.;
 if(dot(B,B)<1e-5){B=normalize(mix(reflect(A,-M),A,.55));dim=.72;}
 return room(wPos+A*depth,B)*dim;
}
void main(){
 vec3 V=normalize(wPos-cameraPosition);
 vec3 D=normalize(wN);
 vec3 N=normalize(mix(normalize(wB),D,.3));
 if(dot(V,N)>-.02)N=normalize(N-V*(dot(V,N)+.02));
 float cs=clamp(-dot(V,D),0.,1.);
 float edge=1.-cs;
 float F0=.062968;
 float fresnel=F0+(1.-F0)*pow(edge,5.);
 vec3 Q=reflect(V,D);

 float key=smoothstep(.86,.985,dot(Q,normalize(vec3(.5,.62,-.6))));
 float fill=smoothstep(.93,.97,dot(Q,normalize(vec3(-.8,.25,-.45))));

 float strip=soft(Q.x+.35+.12*Q.y,.057)+soft(Q.y-.62,.037);
 vec3 warm=vec3(1.,.968,.817);
 vec3 env=room(wPos,Q)*.65+warm*(2.4*key)+vec3(.25,1.,.62)*1.1*fill;
 vec3 result=vec3(0.);
 float excited=0.;
 if(finish.x>=1.5&&finish.x<2.5){
  // The fine traces are trapped light along the edge of the cast.
  result=vec3(.17,.985,.39)*(.58+.4*edge+.2*strip)+warm*key;
 }else{
  float d=0.,d1,d2;
  float f=distance(wPos,cameraPosition);
  vec4 farSide=vec4(0.);
  if(capture>.5&&distance(lensEye,cameraPosition)<.001)farSide=backAt(wPos);
  vec3 c;
  c.g=transmit(V,N,1.67,farSide,f,d).g;
  if(farSide.w>f){
   c.r=transmit(V,N,1.63,farSide,f,d1).r;
   c.b=transmit(V,N,1.71,farSide,f,d2).b;
  }else{
   c.rb=transmit(V,N,1.67,farSide,f,d1).rb;
  }
  float depth=d/height;
  // 02 Thick. Preserve the 1.67 IOR, dispersion and attenuation length
  // from the statue study, then excite the green core behind the skin.
  c*=exp(-1.87*depth*vec3(7.5,1.3,4.6));
  excited=(1.-exp(-6.*depth))*(finish.x>4.5?.17:1.);
  c+=vec3(.10,.95,.35)*.15*excited;
  if(finish.x>.5&&finish.x<1.5){
    vec3 film=.5+.5*cos(vec3(0.,2.094,4.188)+local.y*10.+abs(local.x)*6.+Q.x*3.6+Q.z*1.5);
    c=mix(c,c*film+.47*film,.29);
  }
  if(finish.x>4.5)c*=vec3(.053,.225,.193);
  result=mix(c,env,fresnel)+warm*(.34*key*key);
  result+=vec3(.10,.75,.44)*pow(edge,3.5)*.3;
  result+=vec3(.41,.92,.67)*strip*(.14+.36*edge);
 }
 // Waterworks awardFinish. Keep the transmitted thick-glass cast as
 // the finish, including the rear pass, Fresnel and channel dispersion.
 vec3 delta=lampPos-wPos;
 float d2=max(dot(delta,delta),.001);
 vec3 L=delta*inversesqrt(d2);
 float width=caseLights[2],w=caseLights[3],ambient=caseLights[0];
 float cone=smoothstep(inversesqrt(1.+2.078*width*width),inversesqrt(1.+.23457*width*width),L.y);
 float strength=(1.+.14*motion.x)*cone*caseLights[1]*1.45/(.78+1.95*d2);
 float nl=dot(D,L);
 float diffuse=clamp((nl+.22)/1.22,0.,1.);
 float gloss=max(0.,dot(Q,L));
 float highlight=.74*pow(gloss,24.)+.91*pow(gloss,105.);
 float gleam=edge*edge*smoothstep(-.15,.75,nl);
 vec3 tungsten=mix(vec3(.68,.86,1.),vec3(1.,.925,.775),min(1.,w))+max(0.,w-1.)*vec3(0.,-.26,-.41);
 vec3 color=sRGBTransferOETF(vec4(max(result,vec3(0.)),1.)).rgb;
 vec3 keyColor=mix(color,sqrt(color),.41);
 vec3 direct=tungsten*strength*(keyColor*(.18+1.23*diffuse)+caseLights[4]*(highlight+.28*gleam));
 vec3 bounce=color*vec3(.95,.99,1.)*ambient+ambient*.064*edge*edge*edge;
 // Fluorescence survives the shadow side of a cast. Lit edges stay clear.
 vec3 lit=direct+bounce;
 float glow=excited*(.63+.15*motion.x)*(.66+.34*min(1.,ambient+strength));
 lit+=vec3(.072,1.,.286)*glow;
 lit+=vec3(.006,.191,.083)*pow(edge,2.)*(.72+.28*motion.x);
 vec3 ivory=min(lit,.8)+.2*(1.-exp(-max(vec3(0.),lit-.8)*5.));
 gl_FragColor=sRGBTransferEOTF(vec4(ivory,1.));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Two shelves for eight castings. A continuous bent neon tube follows the
// perimeter. Glass and tubes are batched separately so no sorting of rooms
// or extra framebuffer copies are required.
const edge88={x:2.155,y:2.249,h:1.148,r:.126,z:.66};
function buildCase(){
 const b=casting(),pane=casting(),{disc,ring,box}=b;
 const {x,y,h,r,z}=edge88;
 const path=new T.CurvePath();
 const corner=(sx,sy,a)=>{
   const cx=sx*(x-r),cy=y+sy*(h-r);
   const arc=new T.EllipseCurve(cx,cy,r,r,a,a+PI*.5);
   const pts=arc.getPoints(12);
   for(const pt of pts){
    const next=new V(pt.x,pt.y,z);
    if(last)path.add(new T.LineCurve3(last,next));
    else first=next;
    last=next
   }
 };
 let first,last;
 corner(1,1,0);corner(-1,1,.5*PI);corner(-1,-1,PI);corner(1,-1,1.5*PI);
 path.add(new T.LineCurve3(last,first));
 // Keep a constant 19 mm diameter in the corners as well as on the runs.
 b.put(new T.TubeGeometry(path,384,.0095,10,true),3);
 for(const s of [-1,1]){
  pane.box(2,s*2.14,y,.352,.019,2.056,.572);
  for(const dz of [.084,.614])box(6,s*2.14,y,dz,.007,2.045,.008)
 }
 const rect=new T.Shape(),X=x-.011,Y=h-.014;
 rect.moveTo(-X+r,-Y);rect.lineTo(X-r,-Y);rect.quadraticCurveTo(X,-Y,X,-Y+r);
 rect.lineTo(X,Y-r);rect.quadraticCurveTo(X,Y,X-r,Y);rect.lineTo(-X+r,Y);
 rect.quadraticCurveTo(-X,Y,-X,Y-r);rect.lineTo(-X,-Y+r);rect.quadraticCurveTo(-X,-Y,-X+r,-Y);
 pane.put(new T.ShapeGeometry(rect,12),1,0,y,.062);
 for(const y0 of [1.26,2.20,3.14]){
  pane.box(2,0,y0-.016,.355,4.269,.032,.584);
  box(6,0,y0-.004,.649,4.246,.003,.004);
  box(6,0,y0-.031,.649,4.246,.002,.004);
  for(const sx of [-1,1])box(0,2.116*sx,y0-.017,.33,.045,.046,.528)
 }
 // A near-invisible front reflects the luminous rails when seen obliquely.
 pane.box(7,0,y,.635,4.253,2.088,.004);
 for(let i=0;i<8;i++){
  const x=slotX(i),y=slotY(i);
  // Low optical feet, with the light fittings flush below the next shelf.
  pane.disc(2,x,y+.024,FACE,.217,.047,0,40,.73);
  ring(6,x,y+.043,FACE,.189,.003,PI/2,0,0,44);
  const lens=lampLocal(i);
  disc(0,x,lens.y+.037,lens.z,.034,.074,0,20);
  b.ball(4,x,lens.y,lens.z,.024,.006,.024);
  ring(6,x,lens.y,lens.z,.029,.002,PI/2,0,0,24)
 }
 return {metal:b.mesh(),glass:pane.mesh()}
}
const cabinetVS=`
attribute vec3 style;
varying vec3 p,n;
varying float k;
void main(){
 p=position;n=normal;k=style.x;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const cabinetFS=`
uniform vec3 caseOrigin87;
uniform float awake[12],now;
varying vec3 p,n;
varying float k;
${lining}
void main(){
 float column=clamp(floor((p.x+2.1)/1.05),0.,3.);
 float row=clamp(floor((p.y-.32)/.94),1.,2.);
 int bay=int(column+4.*(2.-row));
 vec2 q=vec2(p.x-(column-1.5)*1.05,p.y-(row*.94+.79));
 float live=awake[bay];
 vec3 v=normalize((cameraPosition-caseOrigin87)*vec3(-1.,1.,-1.)-p);
 vec3 N=normalize(n);
 vec3 r=reflect(-v,N);
 float view=abs(dot(v,N));
 float rim=pow(max(0.,1.-view),3.);
 float gloss=soft(r.x+.14*p.x+.24,.085)+soft(r.x-.53,.038)+soft(r.y-.52,.11);
 float lamp=live*caseLights[1];
 float hgt=.47-q.y;
 vec3 amber=bayAmber();
 vec3 mint=vec3(.023,.94,.41);
 vec3 c=vec3(.007,.016,.017)+mint*(.094*rim+.032*gloss);
 float opacity=1.;
 if(k<.5){
  c+=vec3(.15,.172,.14)*gloss;
 }else if(k<1.5){
  // A single sheet of smoked glass behind both rows. No mullions.
  float pool=soft(q.x,.24)*soft(q.y+.03,.42);
  c=vec3(.003,.010,.010)+panel(q,live);
  c+=mint*(.006+.047*live)*pool;
  c+=vec3(.35,.57,.49)*(.03*gloss+.12*rim);
  c+=mint*.052*exp(-12.*min(abs(abs(p.x)-2.155),abs(abs(p.y-2.249)-1.148)));
  opacity=.89+.095*rim;
 }else if(k<2.5){
  float depth=1.-smoothstep(.05,.26,view);
  c+=vec3(.11,.24,.22)*(.26+.37*gloss)+mint*(.16*rim+.05*depth);
  float l=length(vec2(q.x,p.z-.40));
  c+=live*mint*(.16*soft(l,.23)+.25*soft(l-.195,.029));
  c+=amber*.08*lamp*soft(q.x,.17);
  opacity=.22+.30*depth+.32*rim;
 }else if(k<3.5){
  float core=smoothstep(.21,1.,view);
  c=mint*(1.2+.76*core)+vec3(.54,.87,.59)*pow(core,4.);
 }else if(k<4.5){
  c=mix(amber,mint,.5)*(.16+1.15*lamp);
 }else if(k<6.5){
  c=mint*(.14+.21*gloss+.12*rim)+vec3(.035,.07,.063);
 }else{
  float line=dot(p.xy,vec2(.96,-.30))+.77*r.x;
  float streak=soft(line+1.82,.092)+soft(line+1.96,.023)+.52*soft(line-.37,.31);
  c=vec3(.35,.60,.54)+mint*.12;
  opacity=.009+.085*rim+.035*streak;
 }
 gl_FragColor=vec4(c,opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const planeVS=`
varying vec2 vUv;
void main(){
 vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const haloFS=`
varying vec2 vUv;
void main(){
 vec2 p=(vUv-.5)*vec2(4.74,2.73);
 vec2 q=abs(p)-vec2(2.155,1.148)+.126;
 float tube=abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.126);
 float a=.46*exp(-tube*80.)+.132*exp(-tube*20.);
 gl_FragColor=vec4(vec3(.016,1.,.37),a);
}`;

// Keep tiny lettering collision-free with a single mipmapped atlas. The etched numbers
// sit on the front edge of each shelf. The hovering plaque appears only on discovery.
function lettering(parent,uniforms){
 const canvas=document.createElement('canvas');
 canvas.width=2048;canvas.height=2048;
 const ctx=canvas.getContext('2d');
 ctx.textAlign='center';ctx.textBaseline='middle';
 function text(s,y,w,h,spacing,font,color){
  ctx.font=font;
  ctx.fillStyle=color;
  const advances=Array.from(s,l=>ctx.measureText(l).width);
  const total=advances.reduce((a,b)=>a+b,0)+spacing*(advances.length-1);
  const factor=Math.min(1,w/total);
  let p=-total*.5;
  ctx.save();ctx.translate(1024,y);ctx.scale(factor,1);
  for(let i=0;i<s.length;i++){
   ctx.fillText(s[i],p+advances[i]*.5,0);
   p+=advances[i]+spacing
  }
  ctx.restore()
 }
 text(title,82,1880,137,18,'600 96px monospace','#c3ffe0');
 for(let i=0;i<8;i++){
  ctx.fillStyle='#8dffc4';ctx.font='600 61px monospace';
  ctx.fillText(String(i+1).padStart(2,'0'),85.333+i*170.666,196)
 }
 // One mipmapped sheet for the eight numbers, heading and eight engraved lips.
 const plates=places.map(([,label],i)=>{
  const lines=i===0?['RAINBOW','BUTTERFLY KILLER']:[label];
  const width=[.947,.907,.752,.697,.764,.861,.89,.931][i],height=lines.length===2?.19:.135;
  const y=450+i*204,w=768,h=Math.round(w*height/width),x=1024-w/2;
  // Soft engraving shadow with clear edges. The inscription floats on
  // the lip without an opaque plaque or a second label behind it.
  if(ctx.createRadialGradient){
   ctx.save();ctx.translate(x+w*.5,y);ctx.scale(w,h)
   const falloff=ctx.createRadialGradient(0,0,.08,0,0,.54)
   falloff.addColorStop(0,'rgba(0,18,14,.83)');falloff.addColorStop(1,'rgba(0,18,14,0)')
   ctx.fillStyle=falloff;ctx.fillRect(-.5,-.5,1,1);ctx.restore()
  }
  ctx.save();ctx.shadowColor='#1aff9a';ctx.shadowBlur=10;
  const font='bold '+Math.round(h*(lines.length===2?.42:.585))+'px Arial,sans-serif';
  lines.forEach((line,k)=>text(line,y+h*(lines.length===2?-.18+k*.4:.035),w*.90,h,3,font,'#a1ffd1'));
  ctx.restore();
  return {width,height,y,x,w,h}
 });
 const atlas=new T.CanvasTexture(canvas);atlas.colorSpace=T.SRGBColorSpace;
 atlas.anisotropy=4;
 const pos=[],coords=[],slots=[];
 function quad(x,y,z,w,h,u0,v0,u1,v1,id){
  for(const [s,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   pos.push(x+w*(s-.5),y+h*(t-.5),z);
   coords.push((u0+(u1-u0)*s)/2048,1-(v1-(v1-v0)*t)/2048);slots.push(id)
  }
 }
 quad(0,3.295,.661,2.32,.154,1,9,2047,155,-1);
 for(let i=0;i<8;i++){
  const x=slotX(i),y=slotY(i),u=85.333+i*170.666;
  quad(x,y-.016,.654,.052,.037,u-50,159,u+50,231,-2-i);
  const p=plates[i];
  quad(x,y-.031,.703,p.width,p.height,p.x,p.y-p.h/2,p.x+p.w,p.y+p.h/2,i)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
 geo.setAttribute('slot',new T.Float32BufferAttribute(slots,1));
 const words=new T.Mesh(geo,new T.ShaderMaterial({
  uniforms:{atlas:{value:atlas},now:uniforms.now,glance:uniforms.glance,occupied:uniforms.awake,still:{value:Number(!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)}},
  vertexShader:`attribute float slot;varying vec2 uvText;varying float fade;
   uniform float glance[8],occupied[12],still,now;
   void main(){
    fade=1.;vec3 p=position;
    if(slot< -1.5){
     int j=int(-slot-2.);
     fade=step(.5,occupied[j])*(1.-smoothstep(.0,.38,glance[j]));
    }else if(slot>-.5){
     int i=int(slot);
     float f=glance[i],a=f*f*(3.-2.*f);
     float flicker=.021*sin(36.*now+slot)+.013*sin(57.*now)+.042*pow(max(0.,sin(5.8*now+slot)),24.);
     float idle=occupied[i]<.5?.83:0.;
     fade=mix(idle,.957-(1.-still)*flicker,a);
     p.y+=(1.-still)*(.006*sin(now*1.65+slot)*a-.025*(1.-a)*(1.-step(.5,idle)));
    }
    uvText=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`varying vec2 uvText;varying float fade;uniform sampler2D atlas;
   void main(){
    if(fade<.01)discard;
    vec4 c=texture2D(atlas,uvText);
    gl_FragColor=vec4(c.rgb*1.33,c.a*fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
  transparent:true,depthWrite:false
 }));
 words.renderOrder=9;
 parent.add(words);
 words.raycast=()=>{};
 return {atlas,words,plates}
}

// Per instance, shared by the front and back passes. The thick casts keep
// their own pivots. Use the collection's response curves and gesture clocks.
const responses82=new WeakMap();
function respond82(cast,motion,slot,engaged,dt,tiltX,tiltY,reduced){
 let state=responses82.get(cast);
 if(!state){
  state={amount:0,time:0,x:0,y:0};
  responses82.set(cast,state);
 }
 const change=dt/(engaged?(slot===0?1.75:slot===4?.51:.98):1.28);
 state.amount=reduced?Number(!!engaged):T.MathUtils.clamp(state.amount+(engaged?change:-change),0,1);
 const a=state.amount,level=a*a*(3-2*a);
 if(!reduced)state.time+=dt*(slot===2?.92*level:1);
 // The reels coast to a stop. They must not jump back to zero at rest.
 if(!engaged&&!a&&slot!==2)state.time=0;
 if(slot===4){
  const ease=1-Math.exp(-dt*5.6);
  state.x+=((tiltX??0)-state.x)*ease;
  state.y+=((tiltY??0)-state.y)*ease;
 }
 motion.set(reduced?0:level,reduced?0:state.time,state.x,state.y);
 return level;
}

export function makeCabinet({scene,renderer,camera,earned,quote}){
 let X=-4.35,Z=10.92;
 const bounds={minX:-6.60,maxX:-2.10,minZ:10.16,maxZ:10.99};
 const shell=new T.Group();shell.name='Cabinet of Curiosities';
 shell.position.set(X,0,Z);shell.rotation.y=PI;
 const awake={value:new Float32Array(12).fill(.085)},glance={value:new Float32Array(8)},now={value:0};
 const caseLights={value:new Float32Array([.42,1,1,1,1,1])};
 function lighting(value){caseLights.value.set(value)}
 const colors={now,awake,glance,caseLights,caseOrigin87:{value:shell.position}};
 const {metal,glass}=buildCase();
 const shader={uniforms:colors,vertexShader:cabinetVS,fragmentShader:cabinetFS};
 const frame=new T.Mesh(metal,new T.ShaderMaterial(shader));
 const glazing=new T.Mesh(glass,new T.ShaderMaterial({...shader,transparent:true,depthWrite:false}));
 glazing.renderOrder=5;glazing.raycast=()=>{};
 frame.add(glazing);shell.add(frame);
 const halo=new T.Mesh(new T.PlaneGeometry(4.74,2.73),new T.ShaderMaterial({
  uniforms:{now},vertexShader:planeVS,fragmentShader:haloFS,
  transparent:true,depthWrite:false,blending:T.AdditiveBlending
 }));
 halo.position.set(0,edge88.y,edge88.z+.012);halo.renderOrder=7;shell.add(halo);
 glazing.userData.burnSurface='glass';shell.children[0].userData.burnBlocker=true
 const {atlas,plates}=lettering(shell,colors);
 scene.add(shell);shell.updateWorldMatrix(true,true);
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const coarse=globalThis.matchMedia?.('(pointer:coarse)')?.matches;
 const canRead=!!renderer?.extensions?.has('EXT_color_buffer_float');
 const capture={value:0},rear={value:null},lens={value:new T.Matrix4()},lensEye={value:new V()};
 const offscreen=new T.Scene();
 const ray=new T.Raycaster(),hit=new V(),plane=new T.Plane(new V(0,0,-1),Z-FACE);
 const view=new T.Frustum(),projection=new T.Matrix4(),size=new T.Vector2(),clear=new T.Color();
 const limits=new T.Box3(new V(bounds.minX,0,bounds.minZ),new V(bounds.maxX,3.54,bounds.maxZ));
 const statues=new Map(),entries=places.map(([id,label,description],i)=>({
   id,slot:i,title:label,get collected(){return !!earned(id)},pre:'CABINET OF CURIOSITIES',sub:String(i+1).padStart(2,'0'),
   get description(){
    if(!this.collected)return '';
    return description+(id==='pianist'&&quote?'\n\n'+quote:'')
   }
 }));
 let target=null,visible=false,lastScan=-Infinity,last=-1,focus=-1,focusTime=-1;
 const original=camera;let home=camera;const lip=new T.Plane(new V(0,0,-1),Z-.703);
 let tiltX=0,tiltY=0,candidate=-1,since=0,active=-1;
 // These rooms cannot see one another. Keep a single set of castings,
 // achievement slots, rear-surface buffer and light controls for both.
 function closet87(hall,cam){
  const toHall=!!hall;
  if((home!==original)===toHall)return;
  const presenting=camera!==home;
  home=toHall?cam:original;
  X=toHall?4.05:-4.35;Z=toHall?16.43:10.92;
  shell.position.set(X,0,Z);
  (hall||scene).add(shell);shell.updateWorldMatrix(true,true);
  plane.constant=Z-FACE;lip.constant=Z-.703;
  limits.min.set(X-2.25,0,Z-.76);limits.max.set(X+2.25,3.54,Z+.07);
  for(const [i,{cast}] of statues){
   const u=cast.material.uniforms;
   u.center.value.set(X-slotX(i),slotY(i)+H*.5,Z-FACE);
   u.lampPos.value.copy(lampLocal(i)).applyMatrix4(shell.matrixWorld)
  }
  if(!presenting)presentation(null)
 }
 function presentation(cam){
  camera=cam||home;focus=candidate=active=-1;focusTime=-Infinity;last=-1;capture.value=0;
 }
 function specimen(slot){
  if(!entries[slot]?.collected)return null;
  if(!statues.has(slot))add(slot);
  return statues.get(slot)
 }
 function add(slot){
  const motion={value:new T.Vector4()};
  const geo=sculpture(slot),center=new V(X-slotX(slot),slotY(slot)+H*.5,Z-FACE);
  // Two passes share one vertex buffer and the same joint state.
  const cast=new T.Mesh(geo,new T.ShaderMaterial({
   uniforms:{motion,center:{value:center},capture,rear,lens,lensEye,caseLights,
    lampPos:{value:lampLocal(slot).applyMatrix4(shell.matrixWorld)},inspect:{value:0}},
   vertexShader:castVS,fragmentShader:glassFS
  }));
  cast.position.set(slotX(slot),slotY(slot)+.048,FACE);cast.scale.setScalar(SCALE);
  cast.name=entries[slot].title;
  const back=new T.Mesh(geo,new T.ShaderMaterial({
   side:T.BackSide,defines:{BACK_WALL:1},uniforms:{motion},vertexShader:castVS,fragmentShader:backFS
  }));
  back.matrixAutoUpdate=false;
  // Rear samples use the same root but no reflected or UI geometry.
  shell.add(cast);offscreen.add(back);
  statues.set(slot,{cast,back,motion:motion.value});
  awake.value[slot]=.76
 }
 function tick(t){
  const dt=last<0?0:Math.max(0,Math.min(.1,t-last));
  last=t;now.value=reduced?0:t;
  capture.value=0;
  camera.updateWorldMatrix(true,false);
  projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  view.setFromProjectionMatrix(projection);
  visible=camera.position.z<limits.max.z&&view.intersectsBox(limits);
  // Keep the object available to the mirror even outside the direct view.
  if(!visible){focus=candidate=active=-1;glance.value.fill(0);return}
  if(t-lastScan>.50||t<lastScan){
   lastScan=t;
   // Stagger casting after a cold load with multiple old achievements.
   for(let i=0;i<entries.length;i++){
    if(!statues.has(i)&&earned(entries[i].id)){add(i);lastScan=t-.49;break}
   }
  }
  if(t-focusTime>.2)focus=-1;
  if(candidate!==focus){candidate=focus;since=t}
  if(t-since>=(candidate<0?.075:.055))active=candidate;
  for(let i=0;i<entries.length;i++){
   const on=active===i;
   glance.value[i]=T.MathUtils.clamp(glance.value[i]+dt*(on?5.8:-3.9),0,1);
   const obj=statues.get(i);
   if(obj)awake.value[i]=.76+.24*respond82(obj.cast,obj.motion,i,on,dt,tiltX,tiltY,reduced)
  }
 }
 function pick(ndc={x:0,y:0},touch=false){
  focus=-1;
  if(camera.position.z>=Z-.52)return null;
  ray.setFromCamera(ndc||{x:0,y:0},camera);
  const meets=p=>ray.ray.intersectPlane(p,hit)&&(camera!==home||hit.distanceToSquared(ray.ray.origin)<4.55*4.55);
  // The lip is closer than the specimen. Hit-test it first at oblique angles.
  if(meets(lip)){
   for(let i=0;i<plates.length;i++){
    const p=plates[i];
    if((!entries[i].collected||touch||glance.value[i]>.05)&&
       Math.abs(X-hit.x-slotX(i))<p.width*.5+.035&&Math.abs(hit.y-slotY(i)+.031)<p.height*.5+.055){
     focus=i;break
    }
   }
  }
  if(focus<0){
   if(!meets(plane))return null;
   const x=X-hit.x,col=Math.floor(x/W+2),row=Math.floor((hit.y-SILL+.07)/H);
   if(col<0||col>3||row<1||row>2)return null;
   const slot=(2-row)*4+col;
   if(Math.abs(x-slotX(slot))>.473)return null;
   focus=slot
  }
  focusTime=last;
  tiltX=(X-hit.x-slotX(focus))*1.46;tiltY=(hit.y-slotY(focus)-.43)*1.46;
  return entries[focus]
 }
 function beforeRender(detail){
  capture.value=0;
  if(!canRead||!statues.size)return;
  if(detail)projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  else if(!visible||(camera===home&&limits.distanceToPoint(camera.position)>(coarse?3.5:7.5)))return;
  renderer.getDrawingBufferSize(size);
  if(size.x<2||size.y<2)return;
  const scale=Math.min(1,(coarse?640:1280)/Math.max(size.x,size.y));
  const w=Math.max(2,Math.floor(size.x*scale)),h=Math.max(2,Math.floor(size.y*scale));
  if(!target){
   target=new T.WebGLRenderTarget(w,h,{
    type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:true,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false
   });
   target.texture.name='Cupboard • thickness';rear.value=target.texture
  }else if(target.width!==w||target.height!==h)target.setSize(w,h);
  if(!detail){
   shell.updateWorldMatrix(true,true);
   for(const {cast,back} of statues.values())back.matrix.copy(cast.matrixWorld)
  }
  // Never borrow a depth attachment, stencil, clear colour or viewport
  // from the room composer. Restore even if this draw is interrupted.
  const prior=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
  const priorFace=renderer.getActiveCubeFace(),priorMip=renderer.getActiveMipmapLevel();
  renderer.getClearColor(clear);
  try{
   renderer.autoClear=false;renderer.setRenderTarget(target);
   renderer.setClearColor(0,0);renderer.clear(true,true,false);
   renderer.render(detail||offscreen,camera);
   lens.value.copy(projection);lensEye.value.copy(camera.position);
   capture.value=1
  }finally{
   renderer.setRenderTarget(prior,priorFace,priorMip);
   renderer.setClearColor(clear,alpha);renderer.autoClear=auto
  }
 }
 function dispose(){
  target?.dispose();atlas.dispose();
  shell.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});
  offscreen.traverse(m=>{if(m.isMesh)m.material.dispose()});
  shell.removeFromParent();offscreen.clear();statues.clear()
 }
 return {tick,pick,beforeRender,dispose,bounds,lighting,shell,entries,presentation,specimen,closet87,
  respond:(obj,slot,dt,x,y)=>respond82(obj,obj.material.uniforms.motion.value,slot,true,dt,x,y,reduced)}
}
