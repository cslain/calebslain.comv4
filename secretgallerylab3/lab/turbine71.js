// Waterworks, paired ring. Keep the host renderer, film objects, input and clock.
// Positions in the chamber shaders use the original water plane as the origin.
import * as T from '../vendor/three.module.min.js'

const CENTER=-26.73, FLOOR=4.50, THRESHOLD=-11.90, GATE=-38.69
const {sin,cos,PI,abs,hypot}=Math,tau=PI*2,V=T.Vector3
const layout=6, pier=true, refined=true
const radial=(a,r,y,x=0)=>new V(sin(a)*r+cos(a)*x,y,cos(a)*r-sin(a)*x)
const joinAngle=PI*.39
function shoulder(f){
 const radius=9+2.36*f,z=8.22+3.14*f
 const x=radius*sin(joinAngle),end=radius*cos(joinAngle)
 const curve=new T.CubicBezierCurve(new T.Vector2(4.17-1.12*f,z),new T.Vector2(6.62-.32*f,z),
  new T.Vector2(x-2.3*cos(joinAngle),end+2.3*sin(joinAngle)),new T.Vector2(x,end))
 const path=curve.getPoints(36).map(p=>[p.x,p.y])
 for(let i=1;i<=72;i++){
  const a=joinAngle+(PI-joinAngle)*i/72
  path.push([radius*sin(a),radius*cos(a)])
 }
 return path
}
const transitions=[shoulder(0),shoulder(1)]
function hybridRadius(a,outer=false){
 a=abs(Math.atan2(sin(a),cos(a)))
 if(a>=joinAngle)return outer?11.36:9
 const points=transitions[+outer],sx=sin(a),cz=cos(a)
 if(sx*points[0][1]<=cz*points[0][0])return points[0][1]/cz
 for(let j=1;j<=36;j++){
  const [x,z]=points[j]
  if(x*cz<z*sx)continue
  const [u,v]=points[j-1]
  return (x*v-u*z)/((x-u)*cz+(v-z)*sx)
 }
 return outer?11.36:9
}
function collar(taper,d){
 const w=2.98+d,h=1.05+.194*d
 return taper?[[-w,9.34+d],[w,9.34+d],[w,9-.674*d],[h,8.22-d],[-h,8.22-d],[-w,9-.674*d]]:
 [[-w,9.34+d],[w,9.34+d],[w,8.22-d],[-w,8.22-d]]
}
const works=[
 ['lahgo','Lahgo',7,2.65,1.5,6.48],
 ['redbull','Red Bull',1,3,2,6.48],
 ['surface1','Surface I',2,2.9,640/270,7.39],
 ['surface2','Surface II',2,2.9,640/272,5.91],
 ['regular','Regular Coffee',3,2.45,4/3,6.48],
 ['nikon','Nikon',4,2.8,16/9,6.48],
 ['flowstate','Flowstate',5,2.8,16/9,6.48],
 ['uniqlo1','Uniqlo Cashmere',6,2.45,16/9,7.49],
 ['uniqlo2','Uniqlo Pants',6,2.45,16/9,5.85]
]
function hanging(i){
 const item=works[i]
  const [key,title,sector,width,ratio]=item
  const pair=sector===2||sector===6
  const w=pair?(sector===2?2.6:2.21):Math.min(2.61,width*.91)
  // Shared reveal between the two picture frames, including their mouldings.
  const y=pair?6.57+(i===2||i===7?1:-1)*(w/ratio*.5+.169):6.48
  return [key,title,sector,w,ratio,y]
}
// Paired ring. Set each centre back along the normal of the actual handrail.
// The two sides share the same three stations. Nikon straddles the centre seam.
const pairedBays=Array.from({length:8},(_,sector)=>{
 if(!sector)return null
 const side=sector<4?1:-1,station=Math.min(sector,8-sector)
 const path=transitions[0]
 if(station===4)return {a:PI,r:-path.at(-1)[1]-1.90,x:0}
 const j=[0,34,59,84][station],clearance=[0,2.35,2.04,2.43][station]
 const [x0,z0]=path[j-1],[x1,z1]=path[j]
 const a=side*Math.atan2(z0-z1,x1-x0)
 const x=side*(x0+x1)*.5,z=(z0+z1)*.5
 return {a,r:x*sin(a)+z*cos(a)-clearance,x:x*cos(a)-z*sin(a)}
})
const bay=sector=>pairedBays[sector]
// A shared beam on the faces of the suspended works. No phantom spill in open air.
const noirBeam=`
uniform vec4 lampBeam;
uniform vec2 lampWash;
float galleryBeam(vec2 p,float h){
 float d=lampBeam.z;
 float aim=(d*lampBeam.y-.21)/max(.45,h);
 float radius=sqrt(d/.29);
 float x=p.x/(lampBeam.x*(.41+.28*max(0.,p.y))*radius);
 float y=(p.y-aim)/radius;
 float shape=1.47*x*x+2.95*pow(abs(y),1.65);
 float edge=mix(.045,1.95,lampBeam.w);
 return mix(1.-smoothstep(.86-edge*.42,.86+edge,shape),exp(-shape/(.44+lampBeam.w)),smoothstep(0.,.58,lampBeam.w));
}`

export function makeTurbine({scene:host,renderer:gl,camera:cam,works:hostWorks,award}){
 const scene=new T.Group()
 scene.name='Waterworks • The Turbine'
 scene.position.set(0,-FLOOR,CENTER)
 const noise=new T.TextureLoader().load(new URL('./turbine-grain.png',import.meta.url).href)
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 const mobile=matchMedia('(pointer:coarse)').matches
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
 let fan,water,dust,sign,bridge,pierMesh,clock=1.3,parts=[],streams=[]
 const screens=[]
 const uni={caseLight:{value:0},pierMode:{value:2},refined:{value:1},kind:{value:3},
   t:{value:0},grain:{value:noise},pixels:{value:450},light:{value:1},mist:{value:1},useMirror:{value:0}}
// Slit-space positions let each butterfly interrupt its own shaft.
const wings=Array.from({length:10},()=>new T.Vector4(0,0,-20,0))
uni.wings={value:wings}
// One visitor at a time settles on a top frame. CPU and shader share world coordinates.
const insects=Array.from({length:6},()=>new T.Vector4())
uni.insects={value:insects}
const fallen=Array.from({length:6},()=>new V())
const flares=Array(6).fill(-100),rests=Array(6).fill(-100)
function flutter(t){
 const ease=T.MathUtils.smoothstep
 for(let i=0;i<6;i++){
  const j=Math.floor(i*1.67),seed=i*2.39996,beat=t*(10+2.2*sin(61*i))+seed
  const a=j*tau/10-.098*t+.064*sin(.54*t+seed),r=2.9+1.13*cos(seed+.3*t)
  const h=8.27+1.63*sin(seed+.17*t+i*.77)+.29*sin(t*.91+seed)+.026*sin(beat*.5)
  const elapsed=t-15*i,cycle=Math.floor(elapsed/90),phase=elapsed-90*cycle
  let land=rests[i]>=t-phase-.01?0:ease(phase,1,5.5)*(1-ease(phase,15.5,20))
  const slot=layout===5?((cycle+i*2)%9+9)%9:[1,4,0,6,5,2,7][((cycle+i)%7+7)%7]
  const [, ,sector,width,ratio,y]=hanging(slot),{a:ang,x:offset,r:span}=bay(sector)
  const perch=radial(ang,span+.01,y+width/ratio/2+(layout===6?.083:.129),offset+width*(i%2?.29:-.29))
  let x=r*cos(a)-.48*(15-h),z=r*sin(a)-.18*(15-h)
  // Ease back into the free air before a flight path reaches a frame.
  const radius=hypot(x,z)
  if(radius>5.48){
   const s=(5.48+.62*Math.tanh((radius-5.48)/.62))/radius
   x*=s;z*=s
  }
  const pos=insects[i],age=t-flares[i]
  // Rise above the frame first, then descend vertically onto its top.
  const travel=ease(land,0,.82)
  pos.set(x+(perch.x-x)*travel,h+(perch.y-h)*land+sin(PI*land)*1.95,z+(perch.z-z)*travel,land)
  if(age<5.2){
   // Tumble into the water, then ride the same spiral and surface as the foam.
   const src=fallen[i],fall=Math.sqrt(2*src.y/9.81),u=Math.min(1,age/fall)
   const start=hypot(src.x,src.z),contact=Math.max(1.65,start*.87)
   const f=Math.max(0,(age-fall)/(5.2-fall))
   const radius=age<fall?start+(contact-start)*u*u:contact+(.65-contact)*(.48*f+.52*f*f)
   const theta=Math.atan2(src.z,src.x)+3.7*Math.log((radius+.2)/(contact+.2))*(age>=fall?1:0)-1.85*f-3.35*f*f
   const phase=theta-3.7*Math.log(radius+.2)-t*.46+.28*sin(t*.64-radius*.56)
   const wave=.10*sin(4*phase)*Math.exp(-(((radius-2.4)/1.7)**2))
   const level=-7.4/(.2+radius**2.65)+wave+.095-.48*ease(f,.88,1)
   pos.set(radius*cos(theta),age<fall?src.y*(1-u*u)+level*u*u:level,radius*sin(theta),-1-age)
  }else if(age<6.4)pos.set(0,-12,0,-10)
  else if(age<10.4){
   const u=ease(age,6.4,10.4)
   pos.set(cos(a)*r*(1-u)+x*u,14.91+(h-14.91)*u,sin(a)*r*(1-u)+z*u,0)
  }
  wings[j].set(r*cos(a),r*sin(a),radius>5.7||land>.03||age<10.4?-20:h,.045+.051*abs(cos(.43+.91*sin(beat))))
 }
}
const common=`
const vec3 TURBINE_ORIGIN=vec3(0.,-4.50,-26.73);
uniform vec4 wings[10];
uniform float caseLight,pierMode,refined,pixels,t,kind,light,mist,useMirror;
uniform sampler2D grain;
const float PI=3.14159265;
vec3 tex(vec2 uv){return texture2D(grain,uv).rgb;}
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 sky(){return kind>2.5?vec3(1.,.858,.64):kind<.5?vec3(1.,.84,.57):kind<1.5?vec3(.62,.9,1.):vec3(.76,.85,1.);}
vec3 air(){return kind>2.5?vec3(.025,.046,.053):kind<.5?vec3(.18,.27,.29):kind<1.5?vec3(.105,.24,.255):vec3(.18,.245,.36);}
vec2 shaft(vec3 p){return p.xz+(15.-p.y)*(kind>2.5?vec2(.48,.18):kind<.5?vec2(.22,.105):kind<1.5?vec2(-.22,.07):vec2(.14,-.22));}
float aperture(vec2 q){
 float r=length(q);
 if(kind>2.5){
 float phase=abs(fract((atan(q.y,q.x)+t*.098)*1.59154943+.5)-.5);
 return (1.-smoothstep(.061,.105,phase))*smoothstep(1.,1.24,r)*(1.-smoothstep(5.24,5.43,r));
 }
 if(kind<.5){
 float a=atan(q.y,q.x)+t*.43;
 float blade=abs(fract(a*1.27323954+.5)-.5)*r*.785398;
 return smoothstep(.95,1.05,r)*(1.-smoothstep(5.32,5.5,r))*smoothstep(.36,.49,blade);
 }
 if(kind<1.5)return (1.-smoothstep(2.1,2.4,r))*smoothstep(.055,.12,min(abs(q.x),abs(q.y)));
 return (1.-smoothstep(6.6,6.85,r))*smoothstep(.06,.15,abs(fract(q.x/2.+.5)-.5));
}
// Share the same turbulent boundary on the moving sheet and the pool.
// A shared, non-periodic swell drives the sheet, foam and drifting plumes.
float swell(vec2 arc){
 vec2 uv=arc*.153+vec2(t*.037,-t*.052);
 float rolling=textureLod(grain,uv,0.).x;
 float burst=textureLod(grain,uv*2.63+vec2(-.19*t,.061*t),0.).y;
 return smoothstep(.28,.78,.66*rolling+.34*burst);
}
vec3 atImpact(vec3 col,vec3 p){
 float d=length(vec2(max(0.,p.y),max(0.,12.-length(p.xz))));
 if(d>2.3)return col;
 vec2 arc=normalize(p.xz)*12.;
 float rolls=tex(.31*arc+vec2(.085*t,-.04*t)).x;
 float flecks=tex(arc*1.35+vec2(.2*t,-.4*d)+.26*rolls).z;
 float surge=.28+.78*rolls+.31*flecks+.76*swell(arc);
 float mask=1.-smoothstep(.18,surge,d);
 vec3 wash=vec3(.46,.63,.66)*(.56+.44*rolls+.46*flecks)+sky()*.38*light*aperture(shaft(p));
 return mix(col,wash,mask*.94);
}
vec3 haze(vec3 col,vec3 p){
 float d=distance((cameraPosition - TURBINE_ORIGIN),p);
 return mix(col,air(),1.-exp(-d*(.018+.023*mist*exp(-max(p.y,0.)*.48))));
}
`
// The chamber runs inside the gallery's single render. Integrate the original
// rotor slots up to each solid fragment, using P instead of a separate depth pass.
// Donor pigments use display-referred colours. Convert once before the
// host applies its common neutral tone curve, bloom and sRGB output pass.
const intoWhite=`
vec3 galleryLight(vec3 c){
 c=max(vec3(0.),(c-.12)*1.065+.12);
 vec3 linearColor=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));
 float m=min(min(linearColor.r,linearColor.g),linearColor.b);
 return (linearColor+(m<.04?sqrt(m*.16)-m:.04))*1.25;
}`
const lightShafts=`
vec3 throughAir(vec3 col,vec3 point){
 vec3 origin=(cameraPosition - TURBINE_ORIGIN);
 vec3 ray=point-origin;
 float z=hash(gl_FragCoord.xy);
 float beams=0.;
 // Let the shaft dissipate above the pool. Do not imprint the rotor on water pixels.
 float dry=smoothstep(.15,3.85,origin.y+ray.y);

 // Integrate the length inside each moving wedge, stopping at scene depth.
 dry=max(dry,smoothstep(4.25,6.15,length((origin+ray).xz)));
 vec2 q0=shaft(origin),qd=shaft(origin+ray)-q0;
 vec2 axis=vec2(cos(.098*t),-sin(.098*t));
 for(int i=0;i<10;i++){
 vec2 side=vec2(-axis.y,axis.x);
 vec2 o=vec2(dot(q0,axis),dot(q0,side)),d=vec2(dot(qd,axis),dot(qd,side));
 vec4 f=vec4(o.x-1.11,5.39-o.x,.052*o.x-o.y,.052*o.x+o.y);
 vec4 g=vec4(d.x,-d.x,.052*d.x-d.y,.052*d.x+d.y);
 g=mix(g,vec4(.000001),lessThan(abs(g),vec4(.000001)));
 vec4 hit=-f/g;
 vec4 lo=mix(vec4(0.),hit,greaterThan(g,vec4(0.)));
 vec4 hi=mix(vec4(1.),hit,lessThan(g,vec4(0.)));
 float enter=max(0.,max(max(lo.x,lo.y),max(lo.z,lo.w)));
 float leave=min(1.,min(min(hi.x,hi.y),min(hi.z,hi.w)));
 if(leave>enter){
 vec3 p=origin+ray*(enter+leave)*.5;
 vec3 plume=textureLod(grain,(p.xz+vec2(.32,-.26)*p.y)*.066+vec2(.011*t,.017*t),1.).rgb;
 float density=.47+.86*plume.x+.26*plume.y;
 vec4 wing=wings[i];
 float along=clamp(dot(wing.xy-q0,qd)/max(.00001,dot(qd,qd)),enter,leave);
 float drop=wing.z-(origin.y+along*ray.y);
 float pen=.015+.019*max(drop,0.);
 float shadow=step(0.,drop)*(1.-smoothstep(.01,wing.w+pen,length(q0+along*qd-wing.xy)));
 float blocked=min(leave-enter,1.75*wing.w/max(.001,length(qd)))*shadow;
 float mask=max(smoothstep(.0,3.7,p.y),smoothstep(4.25,6.15,length(p.xz)));
 beams+=(leave-enter-blocked*.92)*density*mask;
 }
 axis=mat2(.80901699,.58778525,-.58778525,.80901699)*axis;
 }
 // Depth-limited mist. Integrate only through the bottom of the shaft.
 // Large rolling clouds and fine spray travel at different speeds.
 if(refined>.5&&mist>.001&&origin.y+ray.y<3.9&&ray.y<-.001){
  const int samples=${mobile?5:9};
  float nearT=clamp((3.9-origin.y)/ray.y,0.,1.);
  float farT=clamp((-.12-origin.y)/ray.y,0.,1.);
  // Skip empty air across the centre to keep the sample spacing fine.
  vec2 endXZ=origin.xz+farT*ray.xz;
  float speedXZ=length(ray.xz);
  if(speedXZ>.001&&length(endXZ)>7.4){
   vec2 dirXZ=ray.xz/speedXZ;
   float along=dot(endXZ,dirXZ);
   float root=7.4*7.4-dot(endXZ,endXZ)+along*along;
   if(root>0.&&along>0.)nearT=max(nearT,farT-(along-sqrt(root))/speedXZ);
  }
  float ds=(farT-nearT)/float(samples);
  float cloud=0.,sunlit=0.;
  for(int j=0;j<samples;j++){
   vec3 p=origin+ray*(nearT+ds*(float(j)+.38+.24*z));
   float r=length(p.xz);
   if(r<7.4||r>12.6)continue;
   vec2 lane=p.xz*(12./r);
   vec2 uv=lane*.16+vec2(.11,-.06)*(r-12.)+vec2(.04,-.23)*p.y;
   float bank=textureLod(grain,lane*.083+vec2(.016*t,-.024*t),1.).x;
   float curl=textureLod(grain,uv+vec2(.047,.109)*t+bank*.27,1.).x;
   float wisps=textureLod(grain,uv*2.57+vec2(-.067,.23)*t+curl*.32,1.).y;
   float roll=smoothstep(.23,.79,bank*.41+curl*.4+wisps*.19);
   float height=.62+roll*2.95;
   float m=(1.-smoothstep(.03,height,p.y))*smoothstep(7.45,11.95,r+roll*.92);
   m*=.14+1.22*roll*roll;
   cloud+=m;sunlit+=m*aperture(shaft(p));
  }
  vec3 tint=vec3(.46,.62,.69)+sky()*(.12+.67*light*sunlit/max(.01,cloud));
  col=mix(col,tint,1.-exp(-cloud*ds*length(ray)*.96*mist));
 }
 float depth=beams*dry*length(ray)*.315*(.42+.58*mist)*light;
 col+=sky()*(1.-exp(-depth))*(1.1-.48*max(col.x,col.y));
 return col;
}
`
function mat(src,options={},v=vertex){
 const fragmentShader=common+'varying vec3 P,N; varying vec2 U; varying float K;\n'+
  intoWhite+(options.transparent?'':lightShafts)+src.replace('void main(){','void surface(){')+
  '\nvoid main(){surface();gl_FragColor.rgb=galleryLight('+
  (options.transparent?'gl_FragColor.rgb':'throughAir(gl_FragColor.rgb,P)')+');}'
 return new T.ShaderMaterial({uniforms:uni,vertexShader:v,fragmentShader,side:T.DoubleSide,...options})
}
const vertex=`const vec3 TURBINE_ORIGIN=vec3(0.,-4.50,-26.73);
varying vec3 P,N; varying vec2 U; varying float K;
attribute float finish;
void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz-TURBINE_ORIGIN;N=mat3(modelMatrix)*normal;U=uv;K=finish;gl_Position=projectionMatrix*viewMatrix*w;}`
const solid=mat(`
void finishSurface(){
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 v=normalize((cameraPosition - TURBINE_ORIGIN)-P);
 float r=length(P.xz),a=atan(P.x,P.z);
 vec2 uv=vec2(P.x+P.z*.72,P.y+.22*P.z);
 if(abs(n.y)>.7)uv=P.xz;
 vec3 g=tex(uv*.39),f=tex(uv*.075);
 float streak=tex(uv*vec2(.47,.026)).x;
 float key=aperture(shaft(P))*max(0.,dot(n,normalize(vec3(.22,1.,.1))));
 float wet=smoothstep(.22,.85,streak+.22*g.x);
 float fres=pow(max(0.,1.-abs(dot(n,v))),3.);
 vec3 reflected=reflect(-v,n);
 float gloss=pow(max(0.,reflected.y),8.);
 vec3 col;
 // Board-formed soffit. Only grazing skylight reaches the slab returns.
 if(kind>2.5&&K>10.5){
  float ringFace=abs(n.y);
  float toward=max(0.,dot(n.xz,-P.xz/r));
  float zone=exp(-.29*max(0.,r-5.45));
  float reveal=clamp((15.-P.y)*1.6,0.,1.);
  vec2 form=vec2(atan(P.x,P.z)*48./(2.*PI),r*.76+.43*P.y);
  vec2 seam=abs(fract(form+.5)-.5);
  vec2 aa=max(fwidth(form),vec2(.003));
  float panel=smoothstep(.004,.017+aa.x,seam.x)*smoothstep(.006,.019+aa.y,seam.y);
  vec2 cell=abs(fract(form)-.5);
  float tie=smoothstep(.012,.025+.38*aa.x,length((cell-vec2(.29,.26))*vec2(.83,1.)));
  float formLight=.86+.22*g.x+.11*f.z+.1*hash(floor(form));
  float cut=K>11.5?.48:1.;
  float under=(.008+.016*zone+.016*reveal)*ringFace;
  float side=(.012+.043*zone+.016*reveal)*(1.-ringFace);
  vec3 cement=vec3(.78,.89,.99)*(under+side)+sky()*zone*(.082*toward+.018*fres)*light;
  cement*=formLight*(.51+.49*panel)*(.44+.56*tie)*cut;
  gl_FragColor=vec4(haze(cement,P),1.);return;
 }
 if(kind>2.5&&K>9.5){
  float face=abs(dot(n,normalize(vec3(-P.x,9.,-P.z))));
  vec3 paint=vec3(.927,.958,.976)*(.32+.42*face+.055*g.y);
  if(refined>.5){
  float l=exp(-sq((P.x+3.5)/3.4))+.66*exp(-sq((P.z+5.)/2.6));
  float bounce=.31+.4*l+.34*gloss+.43*fres+.38*exp(-sq((P.z-11.5)/1.8));
  paint*=vec3(.83,.94,1.)*bounce*(.65+.35*abs(n.y))*(.35+.65*smoothstep(.0,.46,length(max(abs(P.xz-vec2(0.,8.78))-vec2(1.05+1.93*smoothstep(8.22,9.,P.z),.56),0.))));
  }
  if(refined>.5&&P.z>10.&&abs(P.x)<2.3){
   paint=mix(paint,vec3(.31,.39,.43)*(.55+.45*abs(n.y)),smoothstep(10.,11.34,P.z));
  }
  float fine=tex(uv*5.8).y-.5;
  float highlight=pow(max(0.,dot(reflected,normalize(vec3(-.38,.88,.27)))),18.);
  paint*=1.+.047*fine;
  paint+=vec3(.115,.136,.144)*highlight+.065*fres*vec3(.82,.94,1.);
  paint*=.76+.24*smoothstep(4.49,4.59,P.y)+.19*max(0.,n.y);
  paint+=sky()*light*aperture(shaft(P))*(.25+.21*face);
  gl_FragColor=vec4(haze(paint,P),1.);return;
 }
 if(kind>2.5&&K>6.5&&K<7.5){gl_FragColor=vec4(.94,.19,.17,1.);return;}
 if(kind>2.5&&K>4.5&&K<6.5){
 if(refined>.5){
  if(K>5.5){gl_FragColor=vec4(vec3(.032,.041,.048)+.018*(g.x-.5)+.01*(f.y-.5)+.035*fres+
 vec3(.068,.086,.095)*pow(min(1.,abs(P.x)/3.),8.)*smoothstep(4.58,6.1,P.y)+
 vec3(.065,.065,.057)*exp(-sq((P.y-9.95)/1.75))*exp(-sq(P.x/1.85)),1.);return;}
 }else{
  if(K>5.5){gl_FragColor=vec4(vec3(.014,.018,.022)+.013*fres,1.);return;}
 }
  float z=abs(P.z),x=abs(P.x);
  float c=.66+.12*max(n.y,0.)+.11*smoothstep(4.5,10.2,P.y)+.08*exp(-.24*x*x);
  c*=.78+.22*smoothstep(0.,.85,min(6.1-x,25.7-z));
  c*=.88+.12*smoothstep(0.,.42,abs(P.y-4.5)+abs(n.y));
  if(refined>.5 && P.z>8.2){
   // Indirect skylight fades continuously into cool bounce at the reveal.
   float reveal=smoothstep(11.28,15.8,z);
   float ao=.72+.28*smoothstep(0.,.54,abs(x-1.9)+abs(P.y-4.5));
   vec3 plaster=mix(vec3(.32,.43,.50),vec3(1.,.994,.973),reveal)*c*ao;
   plaster+=.012*(g.x-.5)+.055*gloss;
   if(n.y>.9&&z<11.36){
    float shadow=smoothstep(9.32,10.16,z);
    plaster*=.42+.58*shadow;
   }
   gl_FragColor=vec4(plaster,1.);return;
  }
  if(z<15.3)c*=.74+.23*smoothstep(11.4,15.,z)+.11*abs(n.z);
  gl_FragColor=vec4(vec3(1.,.994,.973)*c,1.);return;
 }
 if(K>8.5){col=sky()*1.55;}
 else if(K>8.1){col=vec3(2.4,1.72,.76);}
 else if(K>7.5){col=kind>2.5?vec3(.76,.79,.77):vec3(1.6,1.01,.49);}
 else{
 float wall=1.-smoothstep(.1,.9,K);
 vec3 base=kind==1.?vec3(.44,.32,.24):vec3(.38,.405,.39);
 if(K>.5)base=K<1.5?vec3(.21,.26,.29):K<2.5?vec3(.61,.29,.105):K<3.5?vec3(.115,.15,.16):vec3(.72,.57,.32);
 float grid=1.;
 if(K<.5){
 vec2 panel=uv*vec2(.5,.83);
 if(kind==1.){panel=uv*vec2(1.95,4.6);panel.x+=.5*mod(floor(panel.y),2.);}
 vec2 joint=abs(fract(panel+.5)-.5);
 grid=.69+.31*smoothstep(.0,.027,min(joint.x,joint.y));
 if(kind!=1.)grid*=.55+.45*smoothstep(.012,.024,length(abs(fract(panel)-.5)-.33));
 }
 float surface=(.60+.31*f.x+.37*g.y+.24*g.z-.39*wet)*grid;
 float up=.16+.44*max(n.y,0.)+.38*max(dot(n,normalize(vec3(-P.x,15.-P.y,-P.z))),0.);
 col=base*surface*(up*vec3(.84,.98,1.1)+key*sky()*1.5);
 col+=vec3(.34,.5,.57)*(gloss+fres*.31)*(.18+.62*wet)*(.4+g.y);
 col+=sky()*key*(.08+.32*gloss);
 float lampDist=length(vec3((fract(a*1.909859+.5)-.5)*5.9,r-11.25,P.y-5.22));
 float amber=1./(1.+lampDist*lampDist*3.);
 if(kind==1.)amber+=.75*exp(-abs(r-7.92)*1.55-abs(P.y-4.6)*.52);
 float arc=abs(fract(a*1.909859+.5)-.5);
 float wallLamp=exp(-abs(r-13.)*.95-abs(P.y-6.)*.44-arc*8.);
 col+=vec3(1.,.48,.155)*(amber*1.55+wallLamp*(kind==1.?1.7:.72))*surface;
 if(kind>2.5){
  float facing=max(0.,dot(n,normalize(vec3(-P.x,8.-P.y,-P.z))));
  float edge=pow(max(0.,1.-abs(dot(n,v))),3.);
  vec3 cool=vec3(.79,.91,1.);
  float wash=.42+.58*exp(-.17*abs(P.y-7.));
  if(K<.5){
   vec2 formUV=vec2(atan(P.x,P.z)*8.,P.y/1.22);
   formUV.x*=.95492966;
   vec2 cell=abs(fract(formUV)-.5);
   float seam=.58+.42*smoothstep(.001,.009,min(.5-cell.x,.5-cell.y));
   float tie=length((cell-vec2(.31,.28))*vec2(1.7,1.));
   float holes=.36+.64*smoothstep(.013,.024,tie);
   float tone=.76+.23*g.x+.18*f.y+.07*g.z+.05*hash(floor(formUV));
   col=cool*tone*holes*seam*(.039+.116*facing)*wash+.12*sky()*facing*light*exp(-.46*abs(P.y-4.))*(.5-.45*P.x/r);
   col*=.52+.48*smoothstep(.0,1.1,15.-P.y);
  }else if(r<11.6&&P.y>4.38&&P.y<5.65&&abs(K-3.)>.5){
   col=vec3(.91,.955,.97)*(.27+.19*max(n.y,0.)+.21*facing+.14*edge+.075*g.z);
   col+=sky()*aperture(shaft(P))*light*(.61+.46*edge);
  }else{
   col=cool*(.034+.049*facing+.065*edge+.042*gloss);
   if(P.y>14.5)col+=sky()*(.087*edge+.21*key);
  }
 }
 col*=.57+.43*smoothstep(-.15,1.65,P.y);
 }
 gl_FragColor=vec4(haze(col,P),1.);
}
void main(){
 finishSurface();
 if(caseLight>.001){
  float surround=exp(-.11*dot(P.xy-vec2(0.,6.5),P.xy-vec2(0.,6.5)));
  gl_FragColor.rgb*=mix(vec3(1.),vec3(.065,.08,.091)+vec3(.31,.29,.25)*surround,caseLight);
 }

}
`)
const flow=mat(`
void main(){
 if(kind>2.5&&P.z>0.&&abs(P.x)<2.25&&P.y>4.31&&P.y<9.41)discard;
 if(kind>2.5&&P.z<0.&&length(P.xy-vec2(0.,6.))<1.9)discard;
 float h=sqrt(U.y);
 vec2 uv=vec2(U.x,h);
 // Keep phase continuous as the curtain rolls. The bounded offsets avoid
 // stretching streaks over long visits. sqrt(height) supplies acceleration.
 float waterTime=t;
 if(kind>2.5){
  waterTime=.79*t+.072*sin(.61*t+U.x*3.2)+.035*sin(.93*t-U.x*6.7);
  uv.x+=.027*sin(U.x*2.9+.39*t)*h*h;
 }
 float fall=waterTime*.19;
 uv.x+=.09*h*tex(vec2(uv.x*.67,h*.51-fall*1.87)).x;
 float eddy=tex(vec2(uv.x*.41,h*.65-fall*1.98)).x;

 vec3 a=tex(vec2(uv.x*.64,h*.28-fall*.88));
 vec3 b=tex(vec2(uv.x*1.55+a.x*.052,h*.58-fall*1.82));
 float edge=smoothstep(.0,.135,min(U.x,1.-U.x)+.092*(eddy-.53));
 float foam=smoothstep(.09,.29,h);
 float band=smoothstep(.19,.89,.33*a.x+.29*b.y+.11*b.z+.34*eddy+.07*foam);
 float froth=pow(h,4.)*.36+.09;
 float intensity=.11+.23*foam+.64*band+.23*b.y+.13*eddy;
 vec3 water=mix(vec3(.18,.36,.43),vec3(.86,.94,.95),band*.82+froth);
 float sun=aperture(shaft(P));
 float spray=smoothstep(.82,1.,h)*tex(vec2(uv.x*1.9,h*2.-waterTime*.37)).y;
 vec3 col=vec3(.33,.39,.41)*spray+water*intensity*(.46+.45*foam+.36*sun)+sky()*b.z*.13;
 if(kind>2.5){
  edge=1.;
  float sheet=tex(vec2(uv.x*3.4+.055*b.x,h*.51-fall*1.48)).z;
  float bounce=light*(.21-.18*P.x/13.)*exp(-.23*P.y);
  col=col*vec3(.45,.55,.63)*(.58+.89*sheet)+sky()*(sun*.85*light+bounce)*band;
  col+=vec3(.27,.4,.44)*(pow(h,9.)+.38*exp(-h*11.))*(.3+sheet);
  col+=vec3(.12,.15,.16)*smoothstep(.57,.9,sheet)*foam;
  if(refined>.5){
  float lane=tex(vec2(U.x*.31,0.4)).x;
  float spill=.9*exp(-sq((P.x+4.)/3.4))+.49*exp(-sq((P.z+5.)/2.2));
  float silk=tex(vec2(uv.x*7.+.18*a.x,h*1.8-fall*6.)).x;
  float rim=exp(-max(0.,P.y)*.82);
  col*=vec3(.87,.99,1.)*(.36+.48*spill+.43*rim)*(.24+1.14*lane+.48*silk);
  col+=sky()*spill*(.07+.66*sun)*pow(sheet,2.)*foam;
  col+=vec3(.45,.66,.69)*rim*(.4+silk)*(.3+spill);
  col=atImpact(col,P);
  }
 }
 if(kind>2.5){gl_FragColor=vec4(haze(col,P),1.);return;}
 gl_FragColor=vec4(haze(col,P),min(1.,edge*((kind>2.5?.38:.19)+band*.78+.13*h))*smoothstep(0.,.17,band+h*.21));
}`)
const whirl=mat(`

void main(){
 vec2 p=P.xz;float r=length(p),a=atan(p.y,p.x);
 float curve=a-3.7*log(r+.2)-t*.46+.28*sin(t*.64-r*.56);
 vec2 spiral=vec2(cos(curve),sin(curve));
 vec3 g=tex(spiral*(.05*r+.11)+vec2(.023*t,.01*t));
 float q=curve+.16*g.x+.065*g.y;
 vec3 b=tex(vec2(cos(q),sin(q))*(.24+.095*r)+vec2(t*.026,.0));
 vec3 rip=tex(p*.31+g.xy*.09-t*.046);
 float lip=exp(-sq((r-2.85)/1.5));
 float impact=smoothstep(10.8,13.3,r);
 float chop=tex(p*.16+vec2(.026*t,0.)).x;
 g.xy=mix(g.xy,rip.xy,smoothstep(4.,10.,r)*.7);
 float fizz=smoothstep(.54,.89,.45*g.x+.39*b.y+.23*rip.z+.13*lip+.19*impact);
 float foam=smoothstep(.45,.89,b.x*.44+g.x*.43+.17*rip.y)*(.44+.55*lip);
 vec3 Nw=normalize(cross(dFdx(P),dFdy(P)));if(Nw.y<0.)Nw=-Nw;
 vec3 eye=normalize((cameraPosition - TURBINE_ORIGIN)-P);
 float fres=pow(1.-max(0.,dot(eye,Nw)),3.);
 // The moving rim reflects the waterfall without a second render of the scene.
 vec3 reflected=reflect(-eye,Nw);
 vec2 dir=normalize(reflected.xz+vec2(.0001));
 float along=dot(p,dir);
 float run=max(0.,sqrt(max(0.,along*along+144.-dot(p,p)))-along);
 vec2 arc=normalize(p+run*dir)*12.;
 float wet=tex(arc*.14+(rip.xy-.5)*.41+vec2(.28,.18)*chop).z;
 float bars=tex(arc*.46+g.xy*.1).r;
 vec3 mirrorCol=vec3(.27,.38,.47)*(.12+.61*wet+bars*.3)*smoothstep(-.02,.29,reflected.y);
 // Broad sky fill only. Reflections stay near the rim of the pool.
 float sun=.39+.14*g.x;
 mirrorCol*=smoothstep(4.9,9.2,r);
  vec3 base=mix(vec3(.018,.075,.086),vec3(.06,.31,.31),g.x);
 vec3 col=base*(.53+sun*.73)+mirrorCol*(.29+.54*fres)*smoothstep(1.7,4.,r);
 col+=sky()*pow(rip.z,6.)*(.21+sun*.74);
 col=mix(col,vec3(.69,.84,.83)*(.66+.41*sun+.19*b.z),sat(fizz*.75+foam*.67+impact*.28));
 float ripple=tex(p*.78+vec2(t*.06,sin(a))+.14*b.xy).y;
 float lace=smoothstep(.57,.89,ripple*.45+g.x*.26+b.x*.31+lip*.13);
 col+=vec3(.44,.57,.58)*lace*(.25+.75*lip)+sky()*pow(ripple,12.)*.62;
 col+=impact*(.18+.37*chop)*rip.y;
 if(kind>2.5 && r>4.25){
  vec2 uvSun=shaft(P)+.28*(rip.xy-.5)+.14*(b.xy-.5);
  float hit=aperture(uvSun)*smoothstep(4.25,6.15,r)*light;
  int j=int(mod(floor((atan(uvSun.y,uvSun.x)+t*.098)*1.59154943+.5),10.));
  vec4 wing=wings[j];
  float shadow=step(0.,wing.z)*(1.-smoothstep(wing.w,wing.w+.18,length(wing.xy-uvSun)));
  float fire=pow(smoothstep(.33,.78,.57*ripple+.43*rip.z),3.);
  col+=sky()*hit*(.105+.35*foam+2.45*fire)*(1.-.81*shadow);
  
 if(refined>.5){
  float crash=exp(-sq((r-11.83+.38*(rip.y-.5))/(.42+.64*chop)));
  // Bubbles form at the impact and stretch inward as they dissipate.
  float drift=12.-r;
  vec2 arc=normalize(p)*12.;
  float froth=tex(arc*.46+vec2(.08*t,0.)+rip.xy*.1).x;
  float surge=mix(tex(arc*.11+vec2(.04*t,.013*t)).y,swell(arc),.63);
  float boil=tex(p*1.6+vec2(.2*t,-.16*t)+rip.xy*.22).z;
  float wake=1.-smoothstep(.1, .64+1.47*surge,drift+.46*(rip.x-.5));
  float bubbles=smoothstep(.43,.61,.32*froth+.4*boil+.28*ripple+.22*wake);
  col*=1.-.41*smoothstep(7.,11.,r);
  col=mix(col,vec3(.62,.77,.78)*(.65+.49*surge+.24*hit),wake*bubbles*.81*mist*.5);
  col+=vec3(.27,.39,.41)*crash*(.18+smoothstep(.32,.74,.55*chop+.45*ripple));
  col=atImpact(col,P);
 }else{
  col+=vec3(.41,.56,.59)*exp(-sq((r-11.84)/.87))*(.3+chop);
 }
 }
 if(pierMode>.5&&p.y>7.3&&p.y<10.3&&abs(p.x)<4.){
  vec2 q=vec2(abs(p.x),p.y);
  vec2 a=vec2(1.05,8.22),d=vec2(1.93,.78);
  float slope=length(q-a-d*clamp(dot(q-a,d)/dot(d,d),0.,1.));
  float edge=length(max(vec2(q.x-2.98,abs(q.y-8.78)-.56),vec2(0.)));
  if(pierMode>1.5&&q.y<9.)edge=min(slope,length(vec2(max(q.x-1.05,0.),q.y-8.22)));
  float wash=tex(p*1.5+vec2(t*.19,-t*.06)).y;
  col*=.45+.55*smoothstep(0.,.48,edge);
  col+=vec3(.14,.22,.21)*exp(-edge*10.)*(.3+wash)*smoothstep(.23,.62,wash);
 }
 col*=smoothstep(.63,2.45,r);
 gl_FragColor=vec4(haze(col,P),1.);
}`,{},common+`
varying vec3 P,N;varying vec2 U; varying float K;
void main(){
 vec3 p=position;float r=length(p.xz);
 float a=atan(p.z,p.x)-3.7*log(r+.2)-t*.46+.28*sin(t*.64-r*.56);
 p.y=-7.4/(.2+pow(r,2.65))+.10*sin(4.*a)*exp(-sq((r-2.4)/1.7))+.09*(tex(p.xz*.19-t*.038).x-.5);
 P=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`)
// Reuse unrolled templates. Transform each vertex once instead of cloning,
// de-indexing, scaling, rotating and translating thousands of little rail parts.
const boxG=new T.BoxGeometry().toNonIndexed()
const cylG=new T.CylinderGeometry(1,1,1,12).toNonIndexed()
const railG=new T.CylinderGeometry(.036,.036,1,10,1,true).toNonIndexed()
const rotation=new T.Matrix4(),identity=new T.Euler(),unit=new V(1,1,1),zero=new V()
function add(g,k,pos=zero,rot=identity,scale=unit){
 if(g.index)g=g.toNonIndexed()
 const p=g.attributes.position.array,n=g.attributes.normal.array
 const P=new Float32Array(p.length),N=new Float32Array(n.length)
 const M=rotation.makeRotationFromEuler(rot).elements
 const isUniform=scale.x===scale.y&&scale.z===scale.y
 let crosses=false
 for(let i=0;i<p.length;i+=3){
  const x=p[i]*scale.x,y=p[i+1]*scale.y,z=p[i+2]*scale.z
  const X=P[i]=M[0]*x+M[4]*y+M[8]*z+pos.x
  const Y=P[i+1]=M[1]*x+M[5]*y+M[9]*z+pos.y
  const Z=P[i+2]=M[2]*x+M[6]*y+M[10]*z+pos.z
  if(!crosses&&Z>7.45&&Z<10.07&&Y>3.9&&Y<4.7&&abs(X)<3.5)crosses=true
  let a=n[i],b=n[i+1],c=n[i+2]
  if(!isUniform){
   a/=scale.x;b/=scale.y;c/=scale.z
   const r=1/(Math.sqrt(a*a+b*b+c*c)||1)
   a*=r;b*=r;c*=r
  }
  N[i]=M[0]*a+M[4]*b+M[8]*c
  N[i+1]=M[1]*a+M[5]*b+M[9]*c
  N[i+2]=M[2]*a+M[6]*b+M[10]*c
 }
 const h=new T.BufferGeometry()
 h.setAttribute('position',new T.BufferAttribute(P,3))
 h.setAttribute('normal',new T.BufferAttribute(N,3))
 h.setAttribute('finish',new T.BufferAttribute(new Float32Array(P.length/3).fill(k),1))
 if(g===railG)h.userData.roundRail=true
 h.userData.clipPier=crosses||p.length===108&&pos.z>=7.45&&pos.z<=10.07&&abs(pos.x)<=3.5
 parts.push(h)
}
// The walking surface and rails sample the same inner boundary.
function hybridDeck(line,guard){
 const count=22,front=(a,b)=>[a*(4.17-1.12*b)/4.17,8.22+3.14*b]
 for(const s of [-1,1]){
  guard([s*1.93,11.36],front(s*4.17,1))
  line(front(0,1),front(s*4.17,1),4.37,.082,.21)
  for(let j=0;j<=3;j++)line(front(s*1.39*j,0),front(s*1.39*j,1),4.33,.08,.175,3)
 }
 const paths=[]
 for(let j=0;j<count;j++){
  const l=(j+.16)/count,h=(j+.84)/count
  for(const side of [-1,1])
   line([2.983*side,8.22+3.14*(l+h)/2],front(4.17*side,(l+h)/2),4.458,3.14*(h-l),.084)
  paths.push([shoulder(l),shoulder(h)])
 }
 for(const side of [-1,1]){
  const at=([x,z])=>[side*x,z]
  for(const [low,high] of paths){
   const pos=[],idx=[]
   for(let i=0;i<low.length;i++){
    for(const y of [4.5,4.416])for(const [x,z] of [low[i],high[i]])pos.push(x*side,y,z)
    if(!i)continue
    const n=4*(i-1)
    for(const [a,b] of [[0,1],[1,3],[3,2],[2,0]])idx.push(n+a,n+b,n+b+4,n+a,n+b+4,n+a+4)
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);const flat=g.toNonIndexed();flat.computeVertexNormals();add(flat,10)
  }
  for(let i=0;i<108;i+=6)line(at(transitions[0][i]),at(transitions[1][i]),4.33,.079,.18,3)
  for(const [outer,path] of transitions.entries()){
   const end=outer?105:108
   let spacing=0
   for(let i=0;i<end;i++){
    const a=at(path[i]),b=at(path[i+1])
    if(outer&&i===end-1)b[0]=side*1.08
    if(i===0||spacing>=1.52){
     box(0,a[1],5.024,.053,1.06,.053,10,a[0]);shoe(...a);spacing=0
    }
    spacing+=hypot(a[0]-b[0],a[1]-b[1])
    line(a,b,4.37,.086,.21);line(a,b,4.527,.057,.105)
    line(a,b,5.005,.031,.03);handrail(a,b)
    if(i===end-1)box(0,b[1],5.024,.053,1.06,.053,10,b[0])
   }
  }
 }
}

function hexDeck(){
 const line=(a,b,y,w,h,k=10)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1]
  add(boxG,k,new V((a[0]+b[0])/2,y,(a[1]+b[1])/2),new T.Euler(0,-Math.atan2(dz,dx),0),new V(hypot(dx,dz)+.006,h,w))
 }
 const mix=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
 function guard(a,b){
  const count=Math.ceil(hypot(a[0]-b[0],a[1]-b[1])/1.72)
  for(let j=0;j<=count;j++){
   const [x,z]=mix(a,b,j/count)
   box(0,z,5.015,.053,1.06,.053,10,x)
   shoe(x,z)
  }
  line(a,b,4.527,.057,.105)
  line(a,b,5.005,.031,.03)
  handrail(a,b)
 }
 hybridDeck(line,guard)
 for(let i=-37;i<=37;i++)box(0,7.27,4.458,.074,.083,1.9,10,i*.11)
 guard([-4.17,8.22],[-4.17,6.32]);guard([4.17,6.32],[4.17,8.22]);guard([-4.17,6.32],[4.17,6.32])
 for(let z of [6.34,7.21,8.15])box(0,z,4.31,8.4,.24,.14,3)
}
function trimLanding(start,taper){
 const loop=collar(taper,.27)
 const planes=loop.map(([x,z],i)=>{
  const [X,Z]=loop[(i+1)%loop.length]
  return p=>(p[0]-x)*(Z-z)-(p[2]-z)*(X-x)
 })
 for(let j=parts.length-1;j>=start;j--){
  const g=parts[j],attr=g.attributes,p=attr.position,n=attr.normal
  if(!g.userData.clipPier)continue
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  if(min.y>4.51||max.y<4||min.z>9.62||max.z<7.94||min.x>3.26||max.x< -3.26)continue
  const out=[]
  function emit(poly){
   for(let k=1;k+1<poly.length;k++)out.push(poly[0],poly[k],poly[k+1])
  }
  for(let i=0;i<p.count;i+=3){
   let poly=[i,i+1,i+2].map(k=>[p.getX(k),p.getY(k),p.getZ(k),n.getX(k),n.getY(k),n.getZ(k)])
   for(const dist of planes){
    if(!poly.length)break
    const inside=[],outside=[]
    let a=poly[poly.length-1],u=dist(a)
    for(const b of poly){
     const v=dist(b)
     if((u<0)!==(v<0)){
      const hit=a.map((f,k)=>f+(b[k]-f)*u/(u-v))
      inside.push(hit);outside.push(hit)
     }
     ;(v<0?outside:inside).push(b);a=b;u=v
    }
    emit(outside);poly=inside
   }
  }
  if(out.length){
   g.setAttribute('position',new T.Float32BufferAttribute(out.flatMap(a=>a.slice(0,3)),3))
   g.setAttribute('normal',new T.Float32BufferAttribute(out.flatMap(a=>a.slice(3)),3))
   g.setAttribute('finish',new T.Float32BufferAttribute(new Float32Array(out.length).fill(attr.finish.getX(0)),1))
  }else parts.splice(j,1)
 }
}
function shoe(x,z){
 box(0,z,4.517,.126,.033,.126,10,x)
 box(0,z,4.574,.073,.093,.073,10,x)
 box(0,z,4.627,.067,.012,.067,1,x)
 for(const s of [-1,1])tube(0,z+s*.044,4.54,.009,.012,1,x+s*.044)
}
function handrail(a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],mid=new V((a[0]+b[0])/2,5.554,(a[1]+b[1])/2)
 const q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),new V(dx,0,dz).normalize())
 add(railG,10,mid,new T.Euler().setFromQuaternion(q),new V(1,hypot(dx,dz)+.012,1))
}
function wrapPier(taper){
 const points=collar(taper,.342)
 points.forEach(([x,z],i)=>{
  const [X,Z]=points[(i+1)%points.length],dx=X-x,dz=Z-z,len=hypot(dx,dz)
  const count=Math.ceil(len/1.7)
  for(let j=0;j<count;j++){
   const u=x+dx*j/count,v=z+dz*j/count
   box(0,v,5.024,.046,1.06,.046,10,u)
   shoe(u,v)
   tube(0,v,5.506,.031,.033,1,u)
  }
  handrail([x,z],[X,Z])
  add(new T.SphereGeometry(.036,10,6),10,new V(x,5.554,z))
  for(const [y,w,h,k] of [[4.363,.14,.247,3],[4.481,.148,.033,10],[4.548,.032,.097,10],[5.005,.027,.029,10]]){
   add(boxG,k,new V((x+X)/2,y,(z+Z)/2),new T.Euler(0,-Math.atan2(dz,dx),0),new V(len+.022,h,w))
  }
 })
}
function galleryDeck(){
 if(pier)wrapPier(refined&&layout>=3)
 for(const side of [-1,1]){
  if(refined)box(0,11.33,6.69,.045,4.37,.105,10,1.881*side)
  else box(0,11.32,6.7,.055,4.41,.06,3,1.92*side)
 }
 if(refined && layout>=3){
  // Straight label face, splayed returns and a 2.1 m rear face.
  function core(w,d,y,h,k){
   const g=new T.BoxGeometry(1,1,1,1,1,2).toNonIndexed(),p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const z=p.getZ(i),width=z<0?1.05:2.98
    p.setXYZ(i,p.getX(i)*2*(width+w),y+h*p.getY(i),z===0?9.:z<0?8.22-d:9.34+d)
   }
   g.computeVertexNormals();add(g,k)
  }
  if(pier){
   core(0,0,7,16.4,6)
   core(.038,.038,14.52,.21,3)
  }
 }
 const landingStart=parts.length
 box(0,9.79,4.38,5.96,.24,3.14,5)
 trimLanding(landingStart,true)
 pierMesh=batch(scene)
 hexDeck()
 trimLanding(0,true)
}
// Only the Waterworks renderer assigns these finish IDs.
function turbineKind({object,face}){
 const k=object.geometry.attributes.finish.getX(face.a)
 return k===9?null:k===10?'metal':'solid'
}
function batch(parent){
 let g=new T.BufferGeometry()
 for(let name of ['position','normal','finish']){
 let size=name==='finish'?1:3,arr=new Float32Array(parts.reduce((n,p)=>n+p.attributes[name].array.length,0)),i=0
 for(let p of parts){let b=p.attributes[name].array;arr.set(b,i);i+=b.length}
 g.setAttribute(name,new T.BufferAttribute(arr,size))
 }
 const mesh=new T.Mesh(g,solid)
 if(parent===scene){mesh.userData.burnSurface='mixed';mesh.userData.burnKindAt=turbineKind}
 // Keep the rail facets in the same draw. This CPU mask is never uploaded.
 if(parts.some(p=>p.userData.roundRail)){
  const rail=new Uint8Array(g.attributes.position.count/3)
  let face=0
  for(const part of parts){
   const end=face+part.attributes.position.count/3
   if(part.userData.roundRail)rail.fill(1,face,end)
   face=end
  }
  mesh.userData.burnRoundAt=i=>rail[i] ? .036 : 0
 }
 parent.add(mesh);parts=[];return mesh
}
function box(a,r,y,w,h,d,k=1,x=0,tilt=0){add(boxG,k,radial(a,r,y,x),new T.Euler(tilt,a,0,'YXZ'),new V(w,h,d))}
function tube(a,r,y,size,h,k=1,x=0){add(cylG,k,radial(a,r,y,x),new T.Euler(),new V(size,h,size))}
function ring(r,y,w,k=1){add(new T.TorusGeometry(r,w,8,96),k,new V(0,y,0),new T.Euler(PI/2,0,0))}
function roof(inner,outer,y,k){add(new T.RingGeometry(inner,outer,96),k,new V(0,y,0),new T.Euler(PI/2,0,0))}
function films(){

 for(let i=0;i<works.length;i++){
 const [,title,sector,w,ratio,y]=hanging(i)
 const {a,r,x:offset}=bay(sector),h=w/ratio
 // Keep the original clickable mesh, map, video element, project metadata and
 // mutable loop sheet UVs. A second set of UVs anchors each lamp to its frame.
 const screen=hostWorks.find(m=>m.userData.art?.title===title)
 if(!screen)throw new Error('Waterworks requires the gallery screen '+title)
 const frame=screen.parent
 if(frame?.isGroup&&frame!==host)frame.removeFromParent()
 const geometry=screen.geometry
 const {width,height}=geometry.parameters
 screen.scale.set(w/width,h/height,1)
 screen.position.copy(radial(a,r,y,offset));screen.rotation.set(0,a,0)
 screen.updateMatrix()
 Object.assign(screen.userData.art,{w,h})
 screen.userData.noProjection=true
 const vertices=geometry.attributes.position
 const local=new T.BufferAttribute(new Float32Array(vertices.count*2),2)
 for(let n=0;n<vertices.count;n++)local.setXY(n,.5+vertices.getX(n)/width,.5+vertices.getY(n)/height)
 geometry.setAttribute('filmLocal',local)
 const material=screen.material, prior=material.onBeforeCompile
 const cache=material.customProgramCacheKey()
 material.side=T.FrontSide
 material.onBeforeCompile=function(s,renderer){
  prior.call(this,s,renderer)
  s.uniforms.lampBeam={value:new T.Vector4(1,Math.tan(PI/3),.29,.58)}
  s.uniforms.lampWash={value:new T.Vector2(1,.36)}
  s.uniforms.artHeight={value:h}
  s.vertexShader='attribute vec2 filmLocal; varying vec2 vFilmLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFilmLocal=filmLocal;')
  s.fragmentShader=noirBeam+'\nuniform float artHeight; varying vec2 vFilmLocal;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float pool=galleryBeam(vec2(vFilmLocal.x-.5,1.-vFilmLocal.y),artHeight)*lampWash.x;
   diffuseColor.rgb*=vec3(.64,.66,.69)+vec3(1.,.838,.66)*.65*pool;
  `)
 }
 material.customProgramCacheKey=()=>cache+'-waterworks71'
 material.needsUpdate=true
 scene.add(screen);screens.push(screen)
 box(a,r-.023,y,w,h,.032,3,offset)
 const start=parts.length
 const bar=layout===6?.062:.108,depth=layout===6?.078:.14
 for(let side of [-1,1]){
  box(a,r,y,bar,h+2*bar,depth,3,side*(w/2+bar/2))
  box(a,r+depth*.48,y,.016,h+bar,.017,4,side*(w/2+.014))
  box(a,r,y+side*(h/2+bar/2),w,bar,depth,3)
  box(a,r+depth*.48,y+side*(h/2+.014),w,.016,.017,4)
  if(y<6) tube(a,r,y+h/2+(layout===6?.169:.14),.027,layout===6?.23:.24,2,side*(w/2-.13))
  if(y>=6&&layout<5){
   let x=side*(w/2-.13),top=y+h/2+.1
   tube(a,r,(top+14.8)/2,.022,14.8-top,1,x)
   tube(a,r,top+.09,.055,.19,2,x)
   tube(a,r,top+.17,.068,.034,4,x)
  }
 }
 if(layout>=5&&y>=6){
  const top=y+h/2+bar
  tube(a,r,(top+14.8)/2,.016,14.8-top,1)
  tube(a,r,top+.083,.049,.166,2)
  box(a,r,top+.03,.38,.055,.09,3)
 }
 if(y>=6){
  const span=Math.min(1.25,w*.57),top=y+h/2+bar
  for(const side of [-1,1]){
   box(a,r+.153,top+.153,.015,.018,.248,4,side*.048)
   box(a,r+.291,top+.13,.018,.081,.096,4,side*(span/2+.009))
  }
  box(a,r+.024,top+.075,.152,.18,.045,3)
  box(a,r+.29,top+.137,span,.066,.095,3)
  box(a,r+.29,top+.17,span,.008,.098,4)
  box(a,r+.278,top+.101,span-.024,.008,.071,8.25)
  box(a,r+.326,top+.1,span-.025,.006,.008,8.25)
 }
 if(offset)for(let j=start;j<parts.length;j++)parts[j].translate(offset*cos(a),0,-offset*sin(a))
 }
 batch(scene)
}
function garden(){
 const pos=[],meta=[]
 function tri(i,k,a,b,c){
  for(const p of [a,b,c]){pos.push(...p);meta.push(i,k)}
 }
 const fore=[[.04,.12],[.28,.48],[.71,.74],[.92,.76],[.99,.63],[.93,.3],[.78,.09],[.51,-.03],[.06,-.11]]
 const hind=[[.04,.01],[.51,.04],[.77,-.08],[.73,-.26],[.65,-.31],[.64,-.4],[.52,-.43],[.51,-.53],[.38,-.5],[.3,-.64],[.21,-.52],[.11,-.38],[.035,-.22]]
 for(let i=0;i<6;i++){
  for(let side of [-1,1]){
   for(let [k,outline] of [[1,fore],[2,hind]]){
    const hub=[side*.20,k===1?.14:-.17,.015]
    const pt=([x,y])=>[side*x,y,k===1?.015:-.008]
    for(let j=0;j<outline.length;j++)tri(i,k,hub,pt(outline[j]),pt(outline[(j+1)%outline.length]))
   }
   tri(i,0,[0,-.46,0],[side*.061,.13,.019],[0,.34,.025])
   tri(i,0,[0,.22,.01],[side*.025,.22,.02],[side*.2,.53,.03])
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('sp',new T.Float32BufferAttribute(meta,2))
 const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,
 vertexShader:common+`
 uniform vec4 insects[6];
 attribute vec2 sp;
 varying vec2 local;
 varying float hue,lit,part,iridescence;
 mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
 float id=sp.x,seed=id*2.39996;
 part=sp.y;local=position.xy;hue=id;
 float beat=t*(10.+2.2*sin(61.*id))+seed;
 float phase=seed+.17*t;
 vec4 loc=insects[int(id)];
 vec3 center=loc.xyz;float folded=smoothstep(.93,1.,loc.w);
 vec3 q=position;
 bool dead=loc.w<0.;
 float flap=.43+.91*sin(beat-.23*part)*(.78+.22*cos(phase*4.));
 flap=mix(flap,1.08+.21*sin(t*2.2+id),folded);
 if(dead)flap=.35;
 if(part>.5)q.xz=spin(sign(q.x)*flap)*q.xz;
 q.xy=spin(dead?loc.w*2.6:mix(.52*sin(id+t*1.24),0.,folded))*q.xy;
 q.yz=spin(dead?-1.43+.4*sin(loc.w*4.):mix(-.63+.51*cos(phase*3.),-1.57,folded))*q.yz;
 q.xz=spin(seed+(1.-folded)*.84*sin(seed+t*.83))*q.xz;
 iridescence=abs(dot(normalize((cameraPosition - TURBINE_ORIGIN)-center),normalize(vec3(sin(flap+seed),.42,cos(flap+seed)))));
 float hit=aperture(shaft(center));
 lit=dead?.94:.64+.33*loc.w+hit*light*(.51+.18*cos(beat));
 if(dead)q*=1.-smoothstep(1.07,3.9,-center.y);
 q*=.102+.016*(.5+.5*cos(seed*11.));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(center+q,1.);
 }`,
 fragmentShader:intoWhite+`
 varying vec2 local;
 varying float hue,lit,part,iridescence;
 void main(){
 vec2 p=vec2(abs(local.x),local.y);
 float a=atan(p.y,p.x);
 float d=length(p*vec2(1.,1.2));
 float edge=d*(part>1.5?1.34:.94);
 float rim=smoothstep(.72,.84,edge);
 float vein=smoothstep(.90,.998,cos(26.*a+2.2*d));
 float marks=smoothstep(.84,.99,cos(21.*a-1.5))*smoothstep(.44,.62,edge);
 float ink=clamp(rim+vein*.9+marks+.86*(1.-smoothstep(.09,.24,d)),0.,1.);
 float dotmark=(1.-smoothstep(.018,.055,abs(edge-.86)))*smoothstep(.72,.95,cos(38.*a));
 vec3 paper=vec3(1.,.995,.965);
 if(hue>4.5){
  float film=4.8*d+1.5*a+iridescence*7.;
  paper=.52+.48*cos(film+vec3(0.,2.094,4.189));
  paper+=.65*pow(max(0.,cos(film*1.8)),12.);
  ink*=.53;
 }
 vec3 color=mix(paper*lit,vec3(.009,.013,.018),ink)+vec3(dotmark);
 if(part<.5)color=vec3(.015,.023,.033);
 gl_FragColor=vec4(galleryLight(color),1.);
 }`}))
 mesh.userData.wings=true;mesh.frustumCulled=false;scene.add(mesh)
}

let titleMap
const crown=mat(`
void main(){
 if(refined<.5||mist<.001)discard;
 vec2 arc=normalize(P.xz)*12.;
 float push=swell(arc);
 float h=U.y*(1.31-.67*push);
 float crest=tex(arc*.56+vec2(.12*t,.11*h)).x;
 float wave=tex(arc*.18+vec2(.05*t,.06*t)).y;
 float curls=tex(vec2(U.x*64.,h*.76-t*.62)+.24*crest).x;
 float fleck=tex(vec2(U.x*167.,h*1.64-t*1.35)+.18*curls).z;
 float density=.24*wave+.54*crest+.44*curls+.32*fleck-h*.98-.14;
 float fade=smoothstep(.05,.34,h)*(1.-smoothstep(.55,1.,h))*(1.-smoothstep(.76,1.,U.y))*(.48+1.09*push);
 float foam=smoothstep(.21,.58,density)*smoothstep(.0,.24,h);
 float vapor=smoothstep(-.36,.53,density)*smoothstep(.0,.13,h)*(1.-smoothstep(.42,1.,h));
 float lit=aperture(shaft(P))*light;
 vec3 c=vec3(.56,.72,.75)*(.58+.32*wave+.36*fleck)+sky()*(.08+.55*lit);
 gl_FragColor=vec4(haze(c,P),sat(fade*(.42*foam+.18*vapor)*mist*(.22+fleck)));
}`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending})
function curtain(){
 const surf=new T.PlaneGeometry(1,1,mobile?144:288,10)
 const pt=surf.attributes.position,uv=surf.attributes.uv
 for(let i=0;i<pt.count;i++){
  const a=uv.getX(i)*tau,h=uv.getY(i),r=10.74+1.12*Math.sqrt(h)+.1*sin(47*a+4*h)+.06*cos(29*a-5*h)
  pt.setXYZ(i,sin(a)*r,(1.88+.39*sin(19*a)+.25*cos(36*a)+.18*sin(13*a))*h-.29,cos(a)*r)
 }
 const impact=new T.Mesh(surf,crown);impact.renderOrder=1;scene.add(impact)

 // One continuous mapped cylinder. Only the two door reveals interrupt the sheet.
 const g=new T.PlaneGeometry(1,1,200,52),p=g.attributes.position,u=g.attributes.uv
 for(let i=0;i<p.count;i++){
  const a=u.getX(i)*tau,h=1-u.getY(i),r=12.96-.98*Math.sqrt(h)+h*(.075*sin(83*a+7*h)+.06*sin(167*a))
  // The host Hitachi door is a flat disc inside the falling sheet. Tuck
  // the rim into its thickness all the way around, even from the sides.
  const x=sin(a)*r,y=14.88-15.52*h,z=cos(a)*r
  const bend=z<0?1-T.MathUtils.smoothstep(hypot(x,y-6),2.37,3.73):0
  p.setXYZ(i,x,y,z+(-12.03-z)*bend)
  u.setXY(i,17*u.getX(i),h)
 }
 const wall=new T.Mesh(g,flow);wall.userData.curtain=true;wall.userData.temp=true;scene.add(wall)
 for(let j=0;j<24;j++)streams.push(j*tau/24)
 ring(12.92,14.84,.14,3)
}
function passage(){
 curtain()
 // Label face and sightline measured from the gallery floor.
 if(!titleMap){
  const c=document.createElement('canvas');c.width=2048;c.height=1024
  const pen=c.getContext('2d')
  pen.fillStyle='#f3f3f3';pen.font='bold 250px Arial,sans-serif'
  const width=pen.measureText('ADVERTISING').width,left=(2048-width)/2
  pen.fillText('ADVERTISING',left,330)
  const lines=['“Americans no longer talk to each other,','they entertain each other. They do not','exchange ideas; they exchange images.”']
  pen.font='90px Arial,sans-serif'
  const size=Math.floor(90*width/Math.max(...lines.map(x=>pen.measureText(x).width)))
  pen.font=size+'px Arial,sans-serif'
  lines.forEach((line,i)=>{
   const words=line.split(' '),gap=(width-pen.measureText(words.join('')).width)/(words.length-1)
   let x=left
   for(const word of words){pen.fillText(word,x,500+i*size*1.34);x+=pen.measureText(word).width+gap}
  })
  pen.textAlign='right';pen.font='bold '+Math.round(size*.78)+'px Arial,sans-serif'
  pen.fillText('— 1985',left+width,500+size*3.93)
  titleMap=new T.CanvasTexture(c);titleMap.anisotropy=Math.min(8,gl.capabilities.getMaxAnisotropy())
 }
 sign=new T.Mesh(new T.PlaneGeometry(4,2),new T.MeshBasicMaterial({map:titleMap,transparent:true,depthWrite:false}))
 sign.position.set(0,7.67,9.347);sign.scale.setScalar(.885);scene.add(sign)
 {
  const a=0
  // Flush threshold, 3.8 m clear opening and white light well beyond.
  box(a,13.095,4.38,4.52,.24,3.47,5)
  box(a,13.08,9.16,4.52,.52,3.5,5)
  for(const side of [-1,1]){
   box(a,13.08,6.7,.36,4.41,3.5,5,2.08*side)
  }
  // Coincident surfaces at the host threshold flicker. Terminate the bridge
  // at its inside face, tangent to the host's white floor.
  box(0,-11.69,4.399,2.2,.2,1.23,6)
 }
}
function turbineCeiling(){
 // A fixed ribbed diaphragm sits outside the swept envelope of the rotor.
 function step(inner,outer,y,k=11){
  roof(inner,outer,y,k)
  for(const radius of [inner,outer])
   add(new T.CylinderGeometry(radius,radius,15-y,96,1,true),k,new V(0,(15+y)/2,0))
 }
 step(5.51,5.77,14.49)
 step(5.81,6.36,13.96)
 step(6.39,6.51,14.16,12)
 step(6.52,6.84,14.35)
 step(9.32,9.65,14.26)
 step(12.08,12.66,14.06)
 for(let i=0;i<24;i++){
  const a=tau*i/24,deep=i%3===0
  const width=deep?.52:.245
  // Haunched beams deepen as they approach the outer bearing.
  const g=new T.BoxGeometry(),p=g.attributes.position
  for(let j=0;j<p.count;j++){
   const u=p.getZ(j)+.5
   p.setXYZ(j,p.getX(j)*width*(.83+.54*u),p.getY(j)>0?15.01:14.52-.39*u-(deep?.32:0),u*5.78)
  }
  g.computeVertexNormals();add(g,11,radial(a,6.33,0),new T.Euler(0,a,0))
  if(deep)box(a,11.82,14.17,.86,1.23,1.06,11)
  box(a,6.12,13.96,.052,.035,.52,12)
 }
}
function build(){
 fan=new T.Group();scene.add(fan)
 roof(5.46,13.45,15,11);roof(0,5.6,15.62,9)
 ring(5.46,14.85,.18,1)
  turbineCeiling();batch(scene)
  for(let i=0;i<10;i++){
   const a=i*tau/10+.052
   add(new T.RingGeometry(1,5.46,14,1,a,tau/10-.104),3,new V(0,15,0),new T.Euler(PI/2,0,0))
   box(PI/2-a,3.2,14.94,.036,.05,4.28,4)
  }
 for(let i=0;i<16;i++)tube(i*PI/8,.76,14.63,.065,.1,1)
 ring(1.35,14.96,.043,2);ring(4.86,14.97,.04,1)
 tube(0,0,15,1.02,.65,3);tube(0,0,14.58,.61,.31,2);ring(.85,14.66,.052,4)
 batch(fan)
 for(let i=0;i<12;i++)box(i*PI/6,11.2,2.72,.2,.22,5.38,1,0,.63)
 batch(scene)
 galleryDeck()
 batch(scene)
 films()
 passage()
 garden()
 bridge=batch(scene)
 water=new T.Mesh(new T.RingGeometry(.87,16,176,86).rotateX(-PI/2),whirl);water.frustumCulled=false;scene.add(water)
 let data=[]
 for(let i=0;i<(mobile?1800:4300);i++){
 let a=streams[i%streams.length]+(Math.random()-.5)*.262
 data.push(a,Math.random(),Math.random())
 }
 for(let i=0;i<(mobile?500:1450);i++)data.push(Math.random()*tau,-Math.random(),Math.random())
 for(let i=0;i<(mobile?260:610);i++)data.push(Math.random()*tau,2+Math.random(),Math.random())
 let geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(data,3))
 dust=new T.Points(geometry,sprayMat);dust.frustumCulled=false;dust.renderOrder=2;scene.add(dust)
}
const sprayMat=new T.ShaderMaterial({uniforms:uni,transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexShader:common+`
varying float alpha;
void main(){
 float a=position.x,k=position.y,h=fract(position.z+t*(.22+k*.29)*(kind>2.5&&k>=.75&&k<1.?.79:1.));
 bool cloud=k<.21;
 float r=cloud?12.8-h*4.:12.95-h*1.65;
 float y=cloud?sin(h*2.5)*2.:k<.75?sin(h*PI)*k*2.5:12.-12.*h*h;
 if(kind>2.5&&k>=0.){
 float lift=0.;
 if(refined>.5){
  lift=swell(12.*vec2(sin(a),cos(a)));
  r=11.96-h*(cloud?1.12+1.14*lift:1.23);
  y=cloud?.09+sin(h*2.48)*(.59+k*6.1+.93*lift):k<.75?sin(h*PI)*k*2.76:14.85*(1.-h*h);
 }else{
  r=11.96-h*(cloud?2.37:1.23);
  y=cloud?.25+sin(h*2.48)*(1.15+k*7.):k<.75?sin(h*PI)*k*2.76:14.85*(1.-h*h);
 }
  if(refined>.5&&k<.75&&!cloud){
   // Droplets launch from the same radius as the waterfall lip.
   float force=.11+.82*lift+.1*sin(a*19.+t*.57);
   h=fract(position.z+t*(.54+.72*k));
   r=11.98-h*(.34+1.41*force+.46*sin(274.*k));
   y=.02+4.*h*(1.-h)*(.11+force*(.31+1.39*k));
  }
  if(refined>.5&&cloud)a+=.074*h*sin(2.*a+t*.35+7.*k);
  a+=.019*sin(5.*h+37.*k);
 }
 if(k<0.){
 h=fract(position.z+.095*t);
 r=1.24+8.8*pow(1.-h,1.9);
 a=PI*.5-a-3.7*log(r+.2)-t*.46-.28*sin(t*.64-r*.56);
 y=-7.4/(.2+pow(r,2.65))+.1*sin(4.*position.x)*exp(-sq((r-2.4)/1.7))+.052+.12*abs(k);
 }
 vec3 p=vec3(sin(a)*r,y,cos(a)*r);
 vec4 eye=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*eye;gl_PointSize=clamp((k<0.?22.:cloud?840.:21.)/max(1.,-eye.z),1.,130.);
 alpha=sin(h*PI)*(k<0.?.76:cloud?.008:.34)*mist;
 if(refined>.5&&k>=.21&&k<.75){
  gl_PointSize=clamp(.016*pixels/max(1.,-eye.z),1.,4.);
  alpha*=1.2+1.6*aperture(shaft(p));
 }
 if(kind>2.5&&k>=0.&&cloud){
  gl_PointSize=clamp(2.35*pixels/max(1.,-eye.z),1.,230.);
 if(refined>.5){
  float plume=.14+.75*swell(12.*vec2(sin(position.x),cos(position.x)))+.09*sin(17.*a+t*.48);
  gl_PointSize=clamp((.76+1.46*plume)*pixels/max(1.,-eye.z),1.,240.);
  alpha=.029*sin(h*PI)*mist*(.3+1.1*plume)*(.53+.42*sin(146.*k+h*3.))*(.72+.64*aperture(shaft(p)));
 }else{
  alpha=.021*sin(h*PI)*mist*(.67+.55*sin(146.*k+h*3.));
 }
 }
 if(kind>2.5&&k>=0.&&k<1.&&((p.z>0.&&abs(p.x)<2.25&&p.y>4.1&&p.y<9.4)||(p.z<0.&&length(p.xy-vec2(0.,6.))<2.)))alpha=0.;
 if(k>1.){
  h=fract(position.z+.012*t);
  float height=3.+10.*h;
  vec2 q=(1.19+4.1*fract(k*13.))*vec2(cos(a+.024*t),sin(a+.024*t))+.19*vec2(sin(t*.56+k*86.),cos(t*.49+a));
  vec2 xz=q-vec2(.48,.18)*(15.-height);
  eye=modelViewMatrix*vec4(xz.x,height,xz.y,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(.052*pixels/max(1.,-eye.z),1.,4.);
  alpha=sin(h*PI)*mist*light*(.036+.89*aperture(q));
 }
}`,fragmentShader:`varying float alpha;void main(){float d=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(.65,.86,1.,alpha*d*d);}`})

// Keep the mathematical walk surface tied to the same loft used for the
// grating. Strips bridge the thresholds and the two sides of the pier.
const clamp=T.MathUtils.clamp
function resolve(pos,radius=.22){
 if(pos.z>THRESHOLD||pos.z<GATE)return pos
 const X=pos.x,Z=pos.z-CENTER,r=hypot(X,Z),a=Math.atan2(X,Z)
 const gap=clamp(radius,.16,.34)
 const k=clamp(r,hybridRadius(a)+gap,hybridRadius(a,true)-gap)/Math.max(.001,r)
 let xx=r<.001?0:X*k,zz=r<.001?6.32+gap:Z*k,best=(xx-X)**2+(zz-Z)**2
 const offer=(x,z)=>{
  const d=(x-X)**2+(z-Z)**2
  if(d<best){best=d;xx=x;zz=z}
 }
 const strip=(w,a,b)=>offer(clamp(X,-w,w),clamp(Z,a,b))
 strip(4.17-gap,6.32+gap,10)
 strip(1.90-gap,10.1,14.83)
 strip(1.08-gap,-11.96,-10.1)
 const pad=.295+gap,W=2.98+pad,B=8.22-pad,F=9.34+pad,H=1.05+.194*pad
 if(abs(xx)<W&&zz>B&&zz<F){
  const u=abs(xx),v=zz,side=xx<0?-1:1
  const dx=W-H,dz=9-.674*pad-B
  if(u<H+dx*(v-B)/dz){
   const f=clamp(((u-H)*dx+(v-B)*dz)/(dx*dx+dz*dz),0,1)
   best=Infinity
   offer(side*(H+f*dx),B+f*dz)
   offer(side*Math.min(H,u),B)
   offer(side*W,Math.max(B+dz,v))
   offer(side*u,F)
  }
 }
 pos.x=xx;pos.z=zz+CENTER
 return pos
}
function overWater(x,z){
 if(z>THRESHOLD||z<GATE)return false
 z-=CENTER
 if(z>=11.35&&abs(x)<=2.26||z>=6.32&&z<=10&&abs(x)<=4.17||z<=-10.1&&abs(x)<=1.1)return false
 const a=Math.atan2(x,z),r=hypot(x,z)
 return r<13&&(r<hybridRadius(a)||r>hybridRadius(a,true))
}
const outline=collar(true,0)
function clearSight(from,to){
 const x=from.x,z=from.z-CENTER,dx=to.x-x,dz=to.z-from.z
 if(dz)for(const [limit,radius] of [[14.83,1.90],[11.36,1.90],[-11.96,.75]]){
  const t=(limit-z)/dz
  if(t>=0&&t<=1&&abs(x+t*dx)>radius)return false
 }
 for(let i=0;i<outline.length;i++){
  const [a,b]=outline[i],[c,d]=outline[(i+1)%outline.length]
  const u=c-a,v=d-b,det=dx*v-dz*u
  if(abs(det)<1e-8)continue
  const t=((a-x)*v-(b-z)*u)/det,s=((a-x)*dz-(b-z)*dx)/det
  if(t>=0&&t<=1&&s>=0&&s<=1)return false
 }
 return true
}
build()
host.add(scene)
scene.updateMatrixWorld(true)
const blockers=[],inner=[]
for(const m of scene.children)if(m!==bridge&&m!==pierMesh&&m!==sign)inner.push(m)
scene.traverse(o=>{
 o.userData.noReflect=true
 if(!o.isMesh&&!o.isPoints)return
 if(o.material===solid||screens.includes(o)||o===water||o.userData.curtain)blockers.push(o)
 if(o===water||o.userData.curtain||o.userData.wings||o.material.transparent)o.userData.noProjection=true
})
// The fragment shader cuts two real openings in the water curtain.
function opening(hit){
 if(uni.kind.value<=2.5)return false
 const {x,y,z}=hit.point.clone().sub(scene.position)
 return z>0&&abs(x)<2.25&&y>4.31&&y<9.41||z<0&&hypot(x,y-6)<1.9
}
for(const o of blockers){
 if(o.userData.curtain)o.userData.burnOpening=opening
 if(o===water||o.userData.curtain||screens.includes(o))o.userData.burnBlocker=true
}
// ADVERTISING is ink on the pier. Its transparent decal stays in the
// base image. Both depth passes and impact rays use the pier 7 mm behind it.
function shoot(ray,q=.5,maxDistance=Infinity,hitDistance){
 if(!scene.visible||!insideVisible)return null
 const probe=new T.Raycaster()
 probe.ray.copy(ray.ray||ray)
 probe.far=Math.min(40,maxDistance)
 const check=new V()
 const radius=.116*(q<.33?.70:q<.98?1:1.30)
 let target=-1,nearest=probe.far
 for(let i=0;i<insects.length;i++){
  if(insects[i].w<0)continue
  check.copy(insects[i]).add(scene.position)
  const d=probe.ray.origin.distanceTo(check)
  if(d>=nearest||probe.ray.distanceToPoint(check)>radius||!clearSight(probe.ray.origin,check))continue
  target=i;nearest=d
 }
 if(target<0)return null
 probe.far=Math.max(.001,nearest-.06)
 // The water sheet uses real openings in its shader. Ignore the corresponding
 // triangles on the CPU or the passage will eat shots that fit through it.
 const blocked=probe.intersectObjects(blockers,false).some(h=>!h.object.userData.curtain||!opening(h))
 if(blocked)return null
 fallen[target].copy(insects[target]);flares[target]=clock;rests[target]=clock
 flutter(clock)
 hitDistance?.(nearest)
 if(target===5)award?.('rainbow')
 return target===5?'rainbow':'normal'
}
let insideVisible=true
function tick(dt=0){
 if(!scene.visible)return
 // Project both sides of the tunnel onto the pier. Until a ray clears
 // either cheek of the pier there is nothing beyond the landing to draw.
 const p=cam.position
 const visible=(p.z+15.37)*1.04 < (abs(p.x)+1.90)*2.04
 if(visible!==insideVisible){
  insideVisible=visible
  for(const mesh of inner)mesh.visible=visible
 }
 clock+=clamp(dt,0,.1)*(reduced?.25:1)
 // Only the static bridge, pier and sign can show through the train door.
 // Keep time continuous without stepping invisible wings or the rotor.
 if(!insideVisible)return
 uni.pixels.value=gl.domElement.height
 uni.t.value=clock
 fan.rotation.y=clock*.098
 flutter(clock)
}
uni.t.value=clock;fan.rotation.y=clock*.098;flutter(clock)
return {group:scene,tick,resolve,clearSight,overWater,shoot}
}
