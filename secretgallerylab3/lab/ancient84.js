// Old & Obscure. Local +X is to the visitor's right. -Z goes into the archive.
import * as T from '/calebslain.comv4/secretgallerylab3/vendor/three.module.min.js';
import {dress84} from './botany84.js?v=89';
const {sin,cos,PI,hypot,min,max,abs}=Math,half=PI/2,tau=2*PI;
const D=4.14,C=8.15,S=4.05,near=C-D,far=C+D;
const labels=[
 ['tlfs','THE LOST & FOUND SHOP','2010'],['psh','P.S. HOFFMAN','2014'],
 ['god','I AM A GOD  ·  KANYE WEST','2015'],['wtteotw','WELCOME TO THE END OF THE WORLD','2014'],
 ['magvr','MAGNIFICENT','2015']
];
const vs=`
attribute vec4 pigment;
varying vec3 point,axis,eye;
varying vec4 dye;
varying vec2 st;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 point=vec3(-4.05-w.x,w.y,12.-w.z);
 axis=normalize(mat3(modelMatrix)*normal)*vec3(-1.,1.,-1.);
 eye=(cameraPosition-w.xyz)*vec3(-1.,1.,-1.);
 dye=pigment;st=uv;
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const headers=`
uniform float sec,scheme;
varying vec3 point,axis,eye;
varying vec4 dye;
varying vec2 st;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float pulse(float seed){return .96+.065*sin(sec*6.+seed)+.05*sin(sec*10.3+seed*4.)+.028*cos(17.*sec+seed);}
`;
const end=`
 gl_FragColor=sRGBTransferEOTF(vec4(max(col,vec3(0.)),alpha));
 #include <colorspace_fragment>
}`;
const fs=headers+`
uniform sampler2D grain;
uniform vec4 lamps[20];
uniform float count;
float sq(float v){return v*v;}
// Analytic integral of a feathered elliptical shaft, bounded by the
// fragment and the camera. No screen-space fog or discrete marching steps.
float column(vec3 q,vec3 ray,vec3 radius,float limit){
 q/=radius;ray/=radius;
 float a=dot(ray,ray);
 float t=-dot(q,ray)/a;
 vec3 p=q+ray*t;
 float f=max(0.,1.-dot(p,p));
 float r=sqrt(f/a);
 vec2 b=clamp(vec2(-t,limit-t),-r,r);
 return max(0.,(b.y-b.x)*(f-a*(b.x*b.x+b.x*b.y+b.y*b.y)/3.));
}
float shafts(vec3 P,vec3 E){
 float limit=length(E);
 vec3 R=normalize(E);
 // The arched casement, then the smaller, higher east window.
 float d=P.z+12.29;
 vec3 a=vec3(P.x+d*.291,P.y+d*.42-2.72,d-1.28);
 vec3 b=vec3(R.x+R.z*.291,R.y+R.z*.42,R.z);
 float w=column(a,b,vec3(1.06,1.82,7.52),limit)*.029;
 w+=column(a+vec3(.392,-.492,0.),b,vec3(.27,.775,7.01),limit)*.037;
 w+=column(a-vec3(.258,.636,0.),b,vec3(.225,.63,6.37),limit)*.031;
 d=4.14-P.x;
 a=vec3(P.z+8.15+.36*d,P.y+.517*d-3.933,d-1.05);
 b=vec3(R.z-.36*R.x,R.y-.517*R.x,-R.x);
 w+=column(a,b,vec3(.7,1.17,7.78),limit)*.083;
 w+=column(a-vec3(.021,.278,0.),b,vec3(.456,.334,7.3),limit)*.083;
 w+=column(a+vec3(.03,.48,0.),b,vec3(.461,.209,7.3),limit)*.056;
 return w;
}
void main(){
 vec3 N=normalize(axis),V=normalize(eye),P=point;
 if(dot(N,V)<0.)N=-N;
 vec3 a=abs(N);
 vec2 q=a.y>.73?P.xz:vec2(a.x>a.z?P.z:P.x,P.y);
 vec4 t=texture2D(grain,fract(q*.237));
 vec4 l=texture2D(grain,fract(q*.787+vec2(.22,.53)));
 float k=floor(dye.w+.5);
 float edge=t.y-.5;
 float relief=(t.x-.5)+.45*(l.x-.5)+.32*edge;
 vec3 base=dye.rgb;
 float metal=0.;
 if(k==1.){
  base*=.94+relief*.93+.36*(l.z-.5);
  N=normalize(N+.18*vec3(t.g-.5,l.g-.5,l.b-.5));
 }else if(k==2.){
  base*=.84+relief*.51+.1*sin(207.*(q.y+relief*.017)+sin(7.*q.x)+t.x);
 }else if(k==3.){metal=1.;base*=.9+.15*l.x;}
 else if(k==4.){
  vec2 r=vec2(P.x,P.z+8.15);
  float d=scheme==1.?max(abs(r.x)*1.66,abs(r.y)*.59):length(r);
  float z=atan(r.y,r.x);
  float fil=sin(d*33.+2.6*cos(z*16.))*sin(z*36.);
  float b=smoothstep(.22,.5,fil)*.5+.5*smoothstep(.84,.93,cos(d*34.))+.2*step(.27,cos(z*32.));
  base=mix(base,vec3(.81,.57,.29),clamp(b,0.,1.)*.73)*(.74+.45*l.g);
 }else if(k==8.)base*=.86+.28*l.x;
 else if(k==12.)base*=.955+.113*relief;
 else base*=.95+relief*.28;
 float beyond=smoothstep(-.5,.2,P.z);
 float room=1.-smoothstep(-4.35,-3.95,P.z);
 vec3 roof=scheme==2.?vec3(.36,.57,.62):scheme==1.?vec3(.34,.24,.17):vec3(.128,.235,.329);
 vec3 sky=normalize(vec3(.32,.92,-.65));
 float radius=length(P.xz+vec2(0.,8.15));
 float pool=exp(-.235*sq(P.x+.24*P.z+1.66)-.087*sq(P.z+7.7));
 float up=.23+.77*max(dot(N,sky),0.);
 vec3 light=vec3(.119,.105,.1)+room*(roof*(.34+.59*up+.49*pool)*(.72+.28*smoothstep(0.,1.,P.y)));
 light+=vec3(.09,.055,.022)*beyond;
 if(scheme==0.){
  // Warm floor bounce across the piles and a faint window reflection on the leaves.
  light+=room*vec3(.048,.037,.021)*(1.-smoothstep(.16,2.18,P.y));
  if(k==8.)light+=room*roof*(.49+.55*abs(dot(N,sky)));
 }
 vec3 spec=vec3(0.);
 float cool=room*pow(max(0.,dot(reflect(-V,N),sky)),20.);
 spec+=cool*(.04+.47*metal)*roof;
 for(int i=0;i<20;i++){
  if(float(i)>=count)break;
  vec3 delta=lamps[i].xyz-P;
  float d2=dot(delta,delta);
  if(d2>13.)continue;
  vec3 L=delta*inversesqrt(.00001+d2);
  float face=dot(N,L);
  if(k==8.)face=abs(face);
  float nearSource=1./(.245+1.74*d2);
  float f=lamps[i].w*nearSource*sq(1.-min(1.,d2/13.));
  vec3 amb=vec3(1.,.62,.29);
  light+=amb*f*(.268+.732*max(0.,face));
  float shiny=max(0.,dot(normalize(V+L),N));
  spec+=amb*f*(.045*pow(shiny,14.)+metal*(.16*pow(shiny,5.)+.69*pow(shiny,60.)));
 }
 float ao=1.;
 if(N.y<.68)ao*=.47+.53*smoothstep(0.,.43,P.y);
 if(N.y>.68&&P.y<.025){
  float wall=scheme==1.?min(2.68-abs(P.x),4.14-abs(P.z+8.15)):4.14-radius;
  ao*=mix(.57+.43*smoothstep(.02,.32,.76-abs(P.x)),.34+.66*smoothstep(0.,.7,wall),room);
 }
 // A raking fan of moonlight through the far window, interrupted
 // by the muntins. Everything is anchored to the room, never the eye.
 float down=12.29+P.z;
 float across=P.x+down*.291;
 float high=P.y+down*.42;
 float fan=(1.-smoothstep(.67,.99,abs(across)))*smoothstep(.68,1.31,high)*(1.-smoothstep(3.62,4.65,high));
 float grate=smoothstep(.01,.076,abs(fract(across*2.54+.5)-.5))*
             smoothstep(.015,.075,abs(fract((high-.906)*1.095+.5)-.5));
 if(scheme==0.){
  float e=4.14-P.x;
  float slit=(1.-smoothstep(.26,.63,abs(P.z+8.15+.36*e)))*
             (1.-smoothstep(.51,1.07,abs(P.y+.517*e-3.93)));
  vec3 moon=vec3(.505,.746,.863);
  light+=room*moon*(k==12.?.29:1.)*(fan*(.29+.71*grate)*up+.67*slit*(.3+.7*max(0.,dot(N,vec3(.83,.45,.31)))));
 }
 if(P.y<=.025&&room>.5){
  if(scheme!=1.){
   ao*=.39+.61*smoothstep(.18,.756,radius);
   vec2 toes=abs(vec2(P.x,P.z+8.15))-.22273;
   ao*=.29+.71*smoothstep(.025,.117,length(toes));
   ao*=.33+.67*smoothstep(.33,1.17,length(P.xz-vec2(-2.176,-10.518)));
   ao*=.41+.59*smoothstep(.21,.81,length(P.xz-vec2(2.599,-9.812)));
   ao*=.44+.56*smoothstep(.16,.76,length(vec2(abs(P.x)-1.44,P.z+11.27)));
   ao*=.49+.51*smoothstep(.23,.73,length(vec2(abs(P.x)-2.436,P.z+6.12)));
  }else ao*=1.-.49*smoothstep(1.59,2.19,abs(P.x));
 }
 float rim=pow(1.-max(0.,dot(N,V)),3.);
 vec3 col=base*(light*ao+rim*roof*.13)+spec*mix(vec3(1.),base,metal);
 col+=room*metal*rim*.22*roof;
 float halo=exp(-1.34*P.x*P.x-6.*sq(P.y-2.73)-6.*sq(P.z));
 col+=vec3(.025,.39,.215)*halo;
 col=col/(1.+.25*col);
 if(k==5.)col+=vec3(.37,.15,.034);
 if(k==6.)col=vec3(1.7,1.24,.67);
 if(k==9.)col=vec3(.24,1.5,.69);
 if(k==11.)col+=vec3(.10,.065,.028);
 // Scratched bindings take muted amber bounce from the rail above.
 if(k==14.)col+=base*vec3(.35,.313,.28)*(.93+.14*t.r);
 if(k==12.){
  // Matte linen. Wear, faded woven stripes and foxing live near the hem,
  // leaving the weave in the image area subtle under the real projector.
  vec2 margin=min(st,1.-st)*vec2(3.846,1.71);
  float hem=min(margin.x,margin.y);
  float stain=1.-smoothstep(.018,.139,hem+.083*(t.r-.5)+.021*(l.r-.5));
  float seam=1.-smoothstep(.001,.004,abs(hem-.029));
  float stripe=1.-smoothstep(.003,.006,abs(margin.x-.042));
  stripe+=1.-smoothstep(.001,.003,abs(margin.x-.053));
  vec2 thread=st*vec2(838.,371.);
  vec2 weave=sin(6.28318*thread)*(1.-smoothstep(vec2(.17),vec2(.5),fwidth(thread)));
  col*=.997+.012*(weave.x+weave.y)+.034*(l.y-.5)-.105*seam;
  col*=1.-stain*vec3(.079,.158,.232);
  col=mix(col,col*vec3(.53,.67,.62),stripe*(.69+.25*l.r));
  col+=base*vec3(.087,.084,.076)*(1.-.52*stain);
 }
 float fade=1.-exp(-length(eye)*.038);
 col=mix(col,scheme==1.?vec3(.21,.13,.085):vec3(.112,.139,.165),fade*.59);
 if(scheme==0.&&P.z< -4.){
  float density=shafts(P,eye);
  col=col*exp(-density*.73)+vec3(.535,.745,.956)*(1.-exp(-density));
 }
 float alpha=1.;
`+end;
const printFS=finish=>headers+finish+`
uniform sampler2D paper;
uniform float glow;
uniform vec2 fit;
void main(){
 vec2 uv=(st-.5)*fit+.5;
 vec4 photo=texture2D(paper,clamp(uv,0.,1.));
 if(any(greaterThan(abs(uv-.5),vec2(.5))))photo=vec4(.031,.031,.02,1.);
 float edge=1.-.45*pow(length((st-.5)*vec2(1.38,1.25)),4.);
 vec3 col=photo.rgb;
 // Archive posters and native clips arrive display-encoded. Varnish,
 // fissures and the raking highlight respond to the pigment in linear light.
 ${finish?`
 vec3 pigment=sRGBTransferEOTF(photo).rgb;
 float relief=paintRelief(pigment,st);
 vec3 lit=pigment*(1.+relief/1.27)+vec3(.078)*max(0.,relief);
 col=sRGBTransferOETF(vec4(lit,1.)).rgb;
 `:''}
 float alpha=photo.a;
 if(glow<.5){
  col*=edge*(.89+.04*pulse(point.x)) * vec3(1.,.948,.87);
  col+=vec3(.034,.02,.004);
 }else col*=glow;
`+end;
const skyFS=headers+`
uniform sampler2D paper;
void main(){
 vec3 v=-normalize(eye);
 vec2 uv=vec2(atan(v.x,-v.z)*.159155,asin(clamp(v.y,-1.,1.))*.31831);
 vec3 m=texture2D(paper,fract(uv*vec2(3.15,5.))).rgb;
 float clouds=texture2D(paper,fract(uv*vec2(5.,8.)+vec2(.2,.3))).x;
 float star=step(.996,hash(floor(uv*638.)))*(1.-smoothstep(0.,.17,length(fract(uv*638.)-.5)));
 float d=length(v-normalize(vec3(.03,scheme==0.?.223:.376,-1.)));
 vec3 col=mix(vec3(.41,.54,.59),vec3(.036,.086,.184),smoothstep(-.12,.74,v.y));
 col+=vec3(.17,.19,.21)*(clouds+m.x-1.);
 if(scheme==1.)col=vec3(1.15,.71,.28)*(.68+.61*m.x);
 if(scheme==2.)col*=vec3(.68,1.,1.12);
 col+=vec3(.79,.891,1.)*(star+.58*exp(-d*7.7)+1.-smoothstep(.032,.0338,d));
 float alpha=1.;
`+end;
const mistVS=`
attribute vec4 pigment;
varying vec4 tone;
varying vec2 coord;
uniform float sec;
void main(){
 vec3 p=position;
 // Silk shares the translucent dust pass. Its signed weight stores opacity.
 // Project the tangent so the finest strands retain a hairline at a distance.
 if(pigment.w<0.){
  vec4 v=modelViewMatrix*vec4(p,1.);
  vec3 t=mat3(modelViewMatrix)*normal;
  vec2 slope=t.xy*(-v.z)+t.z*v.xy;
  vec2 across=normalize(vec2(slope.y,-slope.x)+vec2(.00001));
  v.xy+=across*uv.x*(.00063+.00104*abs(v.z));
  gl_Position=projectionMatrix*v;
  tone=pigment;
  tone.w*=min(1.,3.6/(.25+abs(v.z)));
  coord=uv;
  return;
 }
 if(pigment.w<.025){
  p+=vec3(.093*sin(sec*.25+p.y*8.),.086*sin(sec*.32+p.x*33.),.08*cos(p.x*5.+sec*.31));
 }
 vec4 v=modelViewMatrix*vec4(p,1.);
 v.xy+=(uv-.5)*pigment.w*(1.+.06*cos(sec*7.2+p.x*8.));
 gl_Position=projectionMatrix*v;
 tone=pigment;coord=uv;
 if(pigment.w<.025){
  float d=4.14-p.x;
  float slit=length(vec2((p.z+8.15+.36*d)*1.65,p.y+.517*d-3.933));
  d=p.z+12.29;
  float back=length(vec2(p.x+.291*d,(p.y+.42*d-2.72)*.57));
  float lit=1.-smoothstep(.39,1.21,min(back,slit));
  float glint=.69+.31*cos(sec*1.57+position.x*62.+position.y*36.);
  tone.rgb*=vec3(.42+1.03*lit,.42+1.26*lit,.42+1.46*lit)*glint*smoothstep(.17,.85,-v.z);
 }
}`;
const mistFS=`
varying vec4 tone;
varying vec2 coord;
void main(){
 float d=length(coord-.5)*2.;
 if(tone.w>=0.&&d>1.)discard;
 float m=tone.w<0.?-tone.w*(1.-smoothstep(.0,1.,abs(coord.x))):tone.w<.025?(1.-smoothstep(.07,.967,d)):(.58*exp(-d*5.)+.16*(1.-d)*(1.-d)+.5*exp(-d*16.));
 vec3 col=tone.rgb;
 float alpha=m;
`+end;

// The portal hardware shares the same patinated brass finish. Coordinates
// for highlights stay in the hall, grain stays on the moving leaf.
const joinFS=headers+`
uniform sampler2D grain;
float bell87(float x){return exp(-x*x);}
void main(){
 vec3 N=normalize(axis),V=normalize(eye);
 if(dot(N,V)<0.)N=-N;
 vec3 P=point;
 bool trophySide=P.x< -4.05;
 if(trophySide)P.x+=8.10;
 float x=P.x,y=P.y,z=P.z;
 vec3 r=reflect(-V,N);
 float k=floor(dye.w+.5);
 vec2 uv=st;
 vec4 f=texture2D(grain,uv*.84);
 vec4 detail=texture2D(grain,fract(uv*vec2(3.3,.61)));
 float fleck=detail.g-.5;
 float grain87=.86+.13*(f.r-.5)+.13*detail.r+.08*fleck;
 float whorl=sin(244.*uv.x+27.*detail.x+1.3*f.g);
 float base=.255+.20*smoothstep(0.,2.18,y)+.07*N.y;
 float bounce=bell87((y-1.45)*1.25)*bell87((abs(x)-.84)*1.2);
 float cover=1.-smoothstep(.025,.24,-z);
 vec3 gold87=vec3(1.,.71,.39);
 vec3 green=vec3(.033,.68,.40);
 vec3 light=vec3(.8,.87,.79)*base+gold87*(.11+.25*bounce);
 light+=green*bell87((y-2.57)*2.)*(.87+.42*N.y);
 vec3 c=dye.rgb*light*grain87;
 float edge=pow(clamp(1.-dot(N,V),0.,1.),3.);
 float window=bell87((r.x+.42)*13.)+.37*bell87((r.x-.53)*29.);
 float lamp=bell87((r.y-.57)*14.)+.4*bell87((r.y+.28)*12.);
 float shine=.5*window+.55*lamp+.38*edge;
 if(k==3.){
  float pin=pow(max(0.,dot(r,normalize(vec3(-.18,.79,.42)))),18.)+.113;
  c=dye.rgb*(light*(.67+.11*fleck)+shine*.84+pin*.95);
  c+=green*(.22*window+.15*lamp)*smoothstep(1.22,2.1,y);
 }else if(k==2.||k==12.){
  c*=1.13+.067*whorl;
  if(k==12.)c+=dye.rgb*(.19+.13*bell87((y-1.56)*2.));
  c+=vec3(.09,.115,.109)*shine*(k==12.?1.12:.56);
  c+=gold87*.059*max(0.,N.y);
 }else if(k==15.){
  c=dye.rgb*(.33+.62*bell87((y-1.5)*2.1));
 }else if(k==16.){
  float strip=sin(abs(x)*31.41);
  c=dye.rgb*(.38+.19*strip+.13*fleck);
  c+=green*(.011+.123*bell87((z+3.9)*.82))*(.65+.35*cos(6.*x));
  c+=gold87*.042*bell87((z+1.)*.78);
 }else if(k==17.){
  vec2 fabric=abs(fract(vec2(x,z)*2.5)-.5);
  c=dye.rgb*(.47+.14*f.g+.13*step(.46,max(fabric.x,fabric.y)));
  c+=green*(.032+.12*bell87((z+3.85)*1.21))*(.61+.39*cos(5.985*x));
  c+=gold87*.11*bell87(2.*x)*bell87(1.02*z);
  c*=.45+.55*smoothstep(0.,.28,2.37-abs(x));
 }else if(k==18.){
  c=vec3(.96,.68,.32);
 }else if(k>=19.){
  // Joinery is cut from the same board on both faces. Use local UVs for
  // grain, world coordinates for the light under the sign and jamb shadows.
  float recess=1.-.43*bell87((abs(x)-(trophySide?.731:.531))*19.)-.34*bell87((y-2.09)*23.);
  float depth=1.-.49*smoothstep(.03,.19,-z);
  float side=.79+.21*abs(N.z)+.26*N.y-.13*N.x;
  vec3 soft=vec3(.54,.46,.39)+.12*bounce+green*.27*bell87((y-2.25)*3.);
  vec3 catchlight=vec3(.97,.76,.46)*(.14*lamp+.08*window+.33*edge);
  if(k<=21.){
   // Quarter-sawn stiles, book-matched burl on the panels, cross-grain rails.
   vec2 g=k==21.?uv.yx:uv;
   if(k==20.)g.x=abs(g.x-.5)*2.;
   float warp=texture2D(grain,g*vec2(.45,.26)+.18).r-.5;
   float u=g.x+.048*warp+.012*sin(g.y*8.+g.x*5.);
   vec2 p=vec2(u,g.y);
   float fibres=texture2D(grain,fract(p*vec2(2.68,.157))).r-.5;
   float rings=sin(u*135.+1.25*sin(42.*u+g.y*3.)+3.7*warp);
   float tint=.99+.43*fibres+.35*warp+.053*rings;
   c=dye.rgb*soft*tint*side+catchlight*.36;
  }else if(k==22.){
   c=dye.rgb*(soft*side+.26*edge+.33*window+.48*lamp+.045*fleck);
   c+=gold87*(.31*max(N.y,0.)+.34*pow(max(0.,dot(r,normalize(vec3(-.29,.66,.45)))),31.));
  }else if(k==23.){
   // Acid glass transmits a diffuse candle silhouette, without a second
   // transparent room pass or a view into unloaded geometry.
   float haze=.064*fleck+.07*(f.r-.5);
   vec2 v=vec2(x+.05*V.x,y-1.4+.06*V.y);
   float flame=bell87((v.x+.32)*3.7)*bell87(v.y*3.);
   flame+=.64*bell87((v.x-.43)*5.)*bell87((v.y+.28)*3.8);
   float bevel=smoothstep(.0,.066,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
   c=vec3(.124,.193,.19)+green*.31*bell87((y-2.28)*3.1);
   c+=gold87*flame*(.67+.03*cos(sec*5.7)+.012*sin(sec*12.));
   c=(c+haze)*(.72+.28*bevel)+vec3(.11,.135,.137)*(.7*edge+.33*window+.31*lamp);
  }else{
   c=dye.rgb*soft*side*(.94+.12*f.r+.032*fleck)+catchlight*.23;
  }
  c*=mix(1.,recess*depth,1.-smoothstep(.008,.064,z));
 }
 if(k!=16.&&k!=17.&&k!=18.)c*=.86+.14*cover;
 c*=.54+.46*smoothstep(.0,.28,y+.24*abs(N.y));
 c=mix(c,vec3(.045,.072,.079),1.-exp(-length(eye)*.019));
 vec3 col=c;
 float alpha=1.;
`+end;

// The track, wheels and their short room decay are one recording. Feed the
// gallery mixer, never a second audio context or a separate reverb graph.
function shelfTrack(api,camera){
 let buffer=null,loading=false,retry=0,voice=null;
 function hush(){
  if(!voice)return;
  const {source,level,ctx}=voice,now=ctx.currentTime;
  level.gain.cancelScheduledValues(now);
  level.gain.setTargetAtTime(0,now,.009);
  source.stop(now+.05);
  voice=null
 }
 function update(direction,progress,a,d){
  const distance=hypot(a,d);
  if(distance>8.25||!api.enabled()){hush();return}
  const ctx=api.audio();
  if(!ctx||ctx.state!=='running'){hush();return}
  if(!buffer){
   if(!loading&&ctx.currentTime>=retry){
    loading=true;
    fetch('/calebslain.comv4/secretgallerylab3/lab/shelf91.mp3').then(r=>{
     if(!r.ok)throw Error('Shelf audio unavailable');
     return r.arrayBuffer()
    }).then(bytes=>ctx.decodeAudioData(bytes)).then(b=>{buffer=b})
     .catch(()=>{retry=ctx.currentTime+15}).finally(()=>{loading=false})
   }
   return
  }
  const now=ctx.currentTime;
  if(direction&&voice&&direction!==voice.direction)hush();
  if(direction&&!voice){
   // Joining a slide in progress (reversal or late decode) skips the latch.
   const portion=direction>0?progress:1-progress;
   if(portion>.94)return;
   const offset=portion<.012?0:.16+portion*2.14;
   const source=ctx.createBufferSource(),level=ctx.createGain(),pan=ctx.createStereoPanner?.();
   const node=pan||level;
   source.buffer=buffer;
   source.playbackRate.value=(direction>0?1:2.30/2.55)*(.995+.01*Math.random());
   source.connect(level);
   if(pan)level.connect(pan);
   node.connect(api.bus());
   level.gain.value=0;
   voice={source,level,pan,ctx,direction};
   source.onended=()=>{
    if(voice?.source===source)voice=null;
    source.disconnect();level.disconnect();pan?.disconnect()
   };
   source.start(now,offset)
  }
  // Keep the settle audible as the door stops. The right axis of the
  // camera keeps the sound on the correct side on the way back out.
  if(voice){
   const {level,pan}=voice;
   level.gain.setTargetAtTime(.35/(1+.19*distance*distance),now,.037);
   if(pan){
    const right=camera.matrixWorld.elements;
    const x=a+1.071*progress*progress*(3-2*progress)*.5;
    pan.pan.setTargetAtTime(.72*(right[0]*x-right[2]*d)/max(1,hypot(x,d)),now,.06)
   }
  }
 }
 return {update,hush}
}

export function makeAncient({scene,camera,entry="library",closet=false,variant='tower',review=false,batch=null,prebuild=false,loopPlayer=null,paint=null,shelfAudio=null}){
 const aisle=variant==='aisle',glass=variant==='glass',scheme={value:aisle?1:glass?2:0};
 const root=new T.Group(),inside=new T.Group();
 root.name='OLD & OBSCURE';root.position.set(-S,0,12);root.rotation.y=PI;
 root.add(inside);scene.add(root);
 const life={value:0},still=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const cast=new T.Raycaster(),arts=[],films=[];
 let seed=batch?.seed??482143;
 const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const dye=(c,m=1)=>[c>>16,(c>>8)&255,c&255].map(x=>x*m/255);
 const v=(...args)=>new T.Vector3(...args);
 const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 function noise(){
  const n=256,c=surface(n,n),g=c.getContext('2d'),a=g.createImageData(n,n);
  const m=new Float32Array(n*n);
  for(let span=64,b=.62;span>=1;span>>=1,b*=.82){
   const cells=n/span,h=Float32Array.from({length:cells*cells},()=>rng()-.5);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/span,y=j/span,u=x|0,t=y|0,k=(u+1)%cells,l=(t+1)%cells;
    const f=x-u,dx=f*f*(3-2*f),b0=y-t,dy=b0*b0*(3-2*b0);
    m[j*n+i]+=b*((1-dy)*((1-dx)*h[t*cells+u]+dx*h[t*cells+k])+dy*((1-dx)*h[l*cells+u]+dx*h[l*cells+k]))
   }
  }
  for(let i=0;i<m.length;i++){a.data.set([max(0,min(255,126+m[i]*164)),rng()*255,rng()*255,255],4*i)}
  g.putImageData(a,0,0);return new T.CanvasTexture(c)
 }
 const grain=batch?null:noise(),lamps={value:new Float32Array(80)},count={value:0};
 const shader=(vertexShader,fragmentShader,uniforms,opts={})=>new T.ShaderMaterial({
  vertexShader,fragmentShader,uniforms:{sec:life,scheme,...uniforms},side:T.DoubleSide,...opts
 });
 const lampPower=new Float32Array(20);
 const stone=shader(vs,fs,{grain:{value:grain},lamps,count});
 const sky=shader(vs,skyFS,{paper:{value:grain}});
 const haze=shader(mistVS,mistFS,{}, {transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const fresh=()=>({p:[],n:[],u:[],c:[]});
 let bin=fresh(),backing=fresh(),vapour=fresh(),group=root,mat=new T.Matrix4();
 const temp=v(),normal=v(),up=v(0,1,0),boxShape=new T.BoxGeometry(),pipes=new Map(),matrix=new T.Matrix4(),quat=new T.Quaternion();
 const amber=0xc69046,gold=0xe5bf78,coal=0x232024,timber=0x70412a,ebony=0x392319,ash=0x796759,sand=0x98836b;
 const pos=(x,y,z)=>v(x,y,z).applyMatrix4(mat);
 function local(x,y,z,rot,fn){
  const prev=mat;
  mat=prev.clone().multiply(new T.Matrix4().makeRotationY(rot).setPosition(x,y,z));
  fn();mat=prev
 }
 function put(geo,c,type=0,mul=1,place=mat,buffer=bin){
  const {position:p,normal:n,uv}=geo.attributes,idx=geo.index;
  const [r,g,b]=dye(c,mul);
  const norm=new T.Matrix3().getNormalMatrix(place);
  for(let k=0;k<(idx?idx.count:p.count);k++){
   const i=idx?idx.getX(k):k;
   temp.fromBufferAttribute(p,i).applyMatrix4(place);
   if(n)normal.fromBufferAttribute(n,i).applyMatrix3(norm).normalize();else normal.set(0,1,0);
   buffer.p.push(temp.x,temp.y,temp.z);buffer.n.push(normal.x,normal.y,normal.z);
   buffer.u.push(uv?uv.getX(i):0,uv?uv.getY(i):0);buffer.c.push(r,g,b,type)
  }
 }
 // Static, unindexed stone batches only. The projector and short clearance
 // rays can reject groups of triangles without altering any visual mesh.
 // This uses the same 96-triangle order as cineburn's impact broad phase.
 function staticBounds(g,packed){
  const p=g.attributes.position;
  if(g.index||p.count<12288){g.computeBoundingBox();return}
  const span=96*3,blocks=[];
  const raw=packed||(batch?new Float32Array(Math.ceil(p.count/span)*6):null);
  g.boundingBox=new T.Box3();
  for(let start=0,i=0;start<p.count;start+=span,i+=6){
   const end=Math.min(start+span,p.count),box=new T.Box3();
   if(packed){
    box.min.fromArray(packed,i);box.max.fromArray(packed,i+3)
   }else{
    box.setFromArray(p.array.subarray(start*3,end*3));
    if(raw){box.min.toArray(raw,i);box.max.toArray(raw,i+3)}
   }
   g.boundingBox.union(box);
   blocks.push({start,end,box:box.expandByScalar(.00001)})
  }
  if(batch)g.packedBounds=raw;
  else g.archiveBounds={blocks,span,position:p,version:p.version}
 }
 // Keep material classes intact through worker serialization and rehydration.
 // Two batches for the room, independent of foliage and book counts.
 const leaves89=fresh(),books89=fresh(),flames=fresh();
 const deco=dress84(T,{put:(g,c,surface)=>put(g,c,8,1,mat,surface==='leaf'?leaves89:bin)});
 function mesh(buf,material,name,parent=group){
  const g=new T.BufferGeometry();
  for(const [attr,items,len] of [['position',buf.p,3],['normal',buf.n,3],['uv',buf.u,2],['pigment',buf.c,4]])
   g.setAttribute(attr,new T.Float32BufferAttribute(items,len));
  if(material===stone)staticBounds(g);
  else if(material!==haze)g.computeBoundingBox();
  g.computeBoundingSphere();const m=new T.Mesh(g,material);m.name=name;
  parent.add(m);return m
 }
 // All opaque props in a batch are real shot surfaces. Flames, dust and
 // glows stay in separate batches so a shot can pass through them.
 function commit(name){
  if(bin.p.length)mesh(bin,stone,name).userData.burnSurface='solid';
  if(vapour.p.length){const h=mesh(vapour,haze,name+' · air');h.renderOrder=4;h.frustumCulled=false;h.userData.burnAir=true;h.raycast=()=>{}}
  bin=fresh();vapour=fresh()
 }
 function box(x,y,z,w,h,d,c=timber,k=2,ry=0,rz=0,rx=0,m=1){
  matrix.makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).scale(temp.set(w,h,d)).setPosition(x,y,z);
  put(boxShape,c,k,m,matrix.premultiply(mat))
 }
 function rod(a,b,r,c=amber,k=3,n=10,end=r){
  const A=v(...a),B=v(...b),dir=B.clone().sub(A),len=dir.length();
  quat.setFromUnitVectors(up,dir.normalize());
  matrix.compose(A.lerp(B,.5),quat,temp.set(r,len,r)).premultiply(mat);
  const key=n+':'+end/r;
  if(!pipes.has(key))pipes.set(key,new T.CylinderGeometry(end/r,1,1,n));
  put(pipes.get(key),c,k,1,matrix)
 }
 function pole(x,y,z,r,h,c,k=3,n=12,t=r){rod([x,y,z],[x,y+h,z],r,c,k,n,t)}
 function hoop(x,y,z,r,t,c=amber,k=3,rx=0,ry=0,n=30){
  matrix.makeRotationFromEuler(new T.Euler(rx,ry,0)).setPosition(x,y,z).premultiply(mat);
  put(new T.TorusGeometry(r,t,5,n),c,k,1,matrix)
 }
 function puff(x,y,z,r,c,f){
  const p=pos(x,y,z),[a,b,l]=dye(c,f);
  for(const [u,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   vapour.p.push(p.x,p.y,p.z);vapour.n.push(0,1,0);vapour.c.push(a,b,l,r);vapour.u.push(u,t)
  }
 }
 function sheet(x,y,z,w,h,material,name,rx=0,ry=0,transparent=false){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),material);
  if(!transparent)m.geometry.computeBoundingBox();
  m.matrixAutoUpdate=false;m.matrix.makeRotationFromEuler(new T.Euler(rx,ry,0,'YXZ')).setPosition(x,y,z).premultiply(mat);
  m.name=name;if(transparent){m.renderOrder=3;m.userData.burnAir=true;m.raycast=()=>{}}
  else if(material===sky)m.userData.burnSurface='glass';
  else m.userData.burnSurface='solid';
  group.add(m);return m
 }
 function print(x,y,z,w,h,canvas,glow=0,stock=null){
  const u={paper:{value:new T.CanvasTexture(canvas)},glow:{value:glow},fit:{value:new T.Vector2(1,1)}};
  if(stock)Object.assign(u,{sizeM:{value:new T.Vector2(w,h)},normalMap:{value:stock.relief},
   brushTex:{value:stock.brush},crackle:{value:stock.crack}});
  return sheet(x,y,z,w,h,shader(vs,printFS(stock?.finish||''),u,
   {transparent:glow>0,depthWrite:glow<=0}),glow?'Neon':'Plate',0,0,glow>0)
 }
 function light(x,y,z,f){
  if(count.value>=20)return;
  const p=pos(x,y,z);
  lampPower[count.value]=f;lamps.value.set([p.x,p.y,p.z,f],4*count.value++)
 }
 function candle(x,y,z,h=.22,strength=.54){
  pole(x,y,z,.081,.019,amber);pole(x,y+.02,z,.045,.032,amber,3,10,.059);
  pole(x,y+.045,z,.034,h,0xffe2b1,5,9);
  const a=y+.045+h;
  pole(x,a,z,.005,.028,0x251606,0,5);
  const wax=bin;bin=flames;
  pole(x,a+.017,z,.012,.032,0xffaf55,6,7,.022);
  rod([x,a+.049,z],[x+.009,a+.119,z],.022,0xffc963,6,7,.001);
  bin=wax;
  puff(x,a+.047,z,.33,0xffaf50,1.46);puff(x,a+.052,z,1.35,0xff882a,.5);
  if(strength)light(x,a+.077,z,strength)
 }
 function candleTree(x,y,z,h=1,stub=.32){
  pole(x,y,z,.18,.052,amber,3,16,.09);pole(x,y+.052,z,.058,h-.12,amber,3,12,.026);
  for(const k of [.12,.21,h-.16,h-.075])pole(x,y+k,z,.075,.033,amber);
  candle(x,y+h-.04,z,stub,stub<.3?.65:1.38);
  for(const s of [-1,1]){
   rod([x,y+h-.31,z],[x+s*.21,y+h-.21,z],.019,amber);
   pole(x+s*.21,y+h-.21,z,.024,.11,amber);candle(x+s*.21,y+h-.1,z,.17+s*.035,0)
  }
 }
 const sides=[-1,1],jitter=()=>rng()-.5;
 function arch(y,z,r,t,d,n=16,c=sand,k=1){
  const a=PI/n,h=2*(r+t*.5)*Math.tan(a/2);
  for(let i=0;i<n;i++){
   const b=(i+.5)*a,u=r+t*.5;
   box(u*cos(b),y+u*sin(b),z,t,h-(k===1?.006:0),d,c,k,0,b,0,k===1?1+.27*jitter():1)
  }
 }
 function wall(width,y,height,step=.305){
  box(0,y+height*.5,-.127,width+.01,height,.16,0x332e28,1);
  const rows=Math.ceil(height/step),h=height/rows;
  for(let j=0;j<rows;j++){
   let x=-width/2;
   while(x<width*.5-.0001){
    let w=.62+jitter()*.36;
    if(j%2&&x===-width/2)w*=.55;
    if(width/2-x<w+.19)w=width/2-x;
    box(x+w*.5,y+h*(j+.5),-.044+jitter()*.019,w-.009,h-.009,.1,ash,1,0,0,0,.93+jitter()*.39);
    x+=w
   }
  }
 }
 function plinth(x,h,z,t=.2){
  box(x,h/2,z,t,h,t,ash,1);
  for(const [y,w] of [[.12,1.38],[.28,1.16],[h-.21,1.16],[h-.08,1.45]])
   box(x,y,z,t*w,.107,t*w,sand,1)
 }
 function flags(w,depth,z,n){
  box(0,-.088,z,w,.135,depth,coal,1);
  for(let i=0;i<n;i++)for(let j=0;j<Math.ceil(w/.68);j++){
   const dx=w/Math.ceil(w/.68),dz=depth/n;
   box((j+.5)*dx-w/2,-.047,z+(i+.5)*dz-depth/2,dx-.008,.094,dz-.009,0x88725c,1,0,0,0,.91+.23*jitter())
  }
 }
 function entrance(){
  if(review){
   for(const s of sides)local(s*2.01,0,-.063,0,()=>{
    box(0,2.3,-.09,3,4.6,.18,0x0a4738,0);
    box(0,.47,.019,3,.94,.05,ebony);
    for(let j=0;j<5;j++){
     box((j-2)*.6,.445,.061,.534,.68,.033,timber);
     box((j-2)*.6,.445,.081,.48,.63,.025,ebony);
     box((j-2)*.6,2.5,.002,.036,3.1,.032,0x1c4a3e,3)
    }
    for(const h of [.089,.896,.954,3.78])box(0,h,.077,3,.045,.08,amber,3)
    box(0,.968,.053,3,.083,.12,timber);
    local(-s*.29,1.10,.11,0,()=>{
     box(0,.18,.04,.124,.45,.1,amber,3);rod([0,.08,.111],[0,.26,.285],.025);
     candle(0,.26,.285,.25,1.31);hoop(0,.425,.17,.253,.01);
    })
   });
   box(0,3.25,-.145,1.024,2.32,.18,0x0d4b38,0);
   box(0,-.064,2.44,7.5,.12,4.88,0x1b4737,0)
  }
  if(!review)for(const s of sides)light(s*1.72,1.73,.332,1.31);
  fit87();
  group=inside;
 }

 // Architecture stays in four rigid pieces per portal or fewer. Trim, lips
 // and pulls are baked into their owner's geometry before the first draw.
 const escutcheon87=shader(vs,joinFS,{grain:{value:grain}});
 const closetRoom=new T.Group(),closetHalf=.72;
 let closetDoor;
 const entries=['carriage','atelier','tambour','library','salon'],facades=new Map();
 let front;
 let closetOpen=0;
 const patina=0xb88748,bright=0xf0ca84,walnut=0x5d3021,lacquer=0x176957,blackwood=0x23181b;
 function join(name,parent){
  const m=mesh(bin,escutcheon87,name,parent);bin=fresh();
  m.userData.burnSurface='solid';
  return m
 }
 function mould(x,y,z,w,h,t,c,k=3){
  for(const sign of sides){
   box(x+sign*(w-t)/2,y,z,t,h,1.25*t,c,k);
   box(x,y+sign*(h-t)/2,z,w-2*t,t,1.25*t,c,k)
  }
 }
 function dot(x,y,z,r,c=bright){
  rod([x,y,z],[x,y,z+.008],r,c,3,10,r*.59)
 }
 function sun(x,y,z,r,n,angle=0,span=tau){
  hoop(x,y,z,r*.245,.005,bright);dot(x,y,z,r*.143);
  for(let j=0;j<n;j++){
   const a=j*span/(span===tau?n:n-1)+angle,b=r*(j%2?.65:1.);
   const X=cos(a),Y=sin(a);
   rod([x+r*.34*X,y+r*.34*Y,z],[x+b*X,y+b*Y,z],.0054,patina,3,5,.0016);
   if(j%4===0)dot(x+b*X,y+b*Y,z,.0065)
  }
 }
 function jamb(w,style){
  for(const s of sides){
   box(s*(w+.078),1.054,.012,.157,2.108,.235,blackwood);
   for(const [off,t,z,c,k] of [[.011,.032,.125,walnut,2],[.036,.011,.14,patina,3],[.079,.077,.113,style==='salon'?lacquer:walnut,12],[.127,.015,.13,patina,3],[.149,.023,.119,blackwood,2]])
    box(s*(w+off),1.056,z,t,2.112,.042,c,k);
   for(const j of [-1,0,1])rod([s*(w+.08+.018*j),.21,.136],[s*(w+.08+.018*j),1.975,.136],.006,walnut,2,7);
   for(const y of [.115,2.059]){
    box(s*(w+.086),y,.042,.204,.187,.25,walnut);
    for(const t of [-1,1])box(s*(w+.086),y+t*.081,.173,.204,.012,.018,patina,3);
    if(y>1) sun(s*(w+.086),y,.174,.069,16)
   }
  }
  const a=2*w+.37;
  box(0,2.15,.048,a,.147,.221,blackwood);
  for(const [y,t,z,b,c,k] of [[2.101,.016,.16,.007,patina,3],[2.153,.057,.153,-.012,walnut,2],[2.193,.012,.171,.027,patina,3],[2.223,.043,.153,.057,walnut,2],[2.252,.012,.17,.081,bright,3],[2.267,.025,.157,.121,blackwood,2]])
   box(0,y,z,a+b,t,.057,c,k);
  for(let j=-3;j<=3;j++)box(.035*j,2.151,.186,.017,.017,.009,patina,3,0,.785);
  box(0,.006,-.023,2*w,.012,.176,patina,3);
 }
 function raised(w,y,h,finish){
  box(0,y,.041,w,h,.014,blackwood);
  mould(0,y,.054,w-.008,h-.009,.024,walnut,2);
  mould(0,y,.066,w-.058,h-.059,.008,patina);
  box(0,y,.053,w-.107,h-.108,.023,finish,12);
  mould(0,y,.067,w-.128,h-.128,.005,patina);
 }
 function pull(x,y,z){
  box(x,y,z,.058,.232,.02,patina,3);
  for(const sy of sides){
   box(x,y+sy*.115,z,.044,.044,.019,patina,3,0,.7854);
   rod([x,y+sy*.079,z],[x,y+sy*.079,z+.062],.016,bright);
   dot(x,y+sy*.116,z+.012,.009)
  }
  pole(x,y-.105,z+.061,.013,.21,bright,3,12)
 }
 function salon(){
  box(0,1.039,0,1.034,2.066,.071,lacquer,12);
  raised(.818,.454,.68,lacquer);
  raised(.818,1.442,1.081,lacquer);
  box(0,.849,.047,.809,.011,.011,patina,3);
  for(const s of sides){
   for(const t of sides){
    for(let j=0;j<3;j++){
     const h=.296-.044*j;
     rod([s*.33,1.442+t*(.462-h),.073],[s*(.33-h),1.442+t*.462,.073],.005,patina,3,7);
    }
    box(s*.229,1.442+t*.36,.078,.045,.045,.011,bright,3,0,.785)
   }
   box(0,1.442+s*.341,.071,.008,.196,.009,patina,3);
   box(0,1.442+s*.24,.072,.037,.037,.011,bright,3,0,.785);
   for(const t of sides)box(s*.272,.454+t*.208,.073,.032,.032,.016,bright,3,0,.785)
  }
  hoop(0,1.442,.076,.199,.005,bright);
  hoop(0,1.442,.074,.18,.006,patina);
  sun(0,1.442,.083,.159,36);
  hoop(0,.454,.076,.084,.006,patina);
  box(0,.454,.075,.057,.057,.016,patina,3,0,.785);
  pull(.443,1.035,.066);
  for(const t of sides)box(t*.432,1.203,-.042,.042,1.62,.022,walnut,2);
  for(const y of [.45,1.438])mould(0,y,-.047,.77,y<1?.51:.94,.015,patina)
 }
 // Pocket casings share the hall aperture, but the heads, proportions,
 // profiles and thresholds belong to each leaf. No second sign or plaque.
 const brass=0xdab171,bronze=0x684e35,iron=0x27292a,oak=0xa5653f,burl=0xc07a4b,cordovan=0x8e3025;
 function casing(style,half=.52){
  const slim=style==='atelier',red=style==='tambour',dark=style==='library';
  const w=slim?.064:red?.107:dark?.131:.116;
  const wood=slim?iron:red?0x481c1b:dark?walnut:0x845034,k=slim||red?24:19;
  for(const s of sides){
   box(s*(half+w*.5),1.053,.037,w,2.106,.113,wood,k);
   box(s*(half+.001),1.043,.069,.016,2.086,.131,slim?bronze:blackwood,22);
   box(s*(half+w),1.05,.066,.018,2.1,.093,wood,k);
   if(!slim){
    box(s*(half-.017+w),1.04,.099,.012,2.08,.025,blackwood,k);
    box(s*(half+.027),1.041,.096,.018,2.082,.019,wood,k);
    box(s*(half+.003+w*.5),.108,.061,w+.024,.216,.124,wood,k);
    box(s*(half+.003+w*.5),.212,.067,w+.026,.012,.13,bronze,22);
   }
  }
  box(0,2.082+w*.5,.045,2*half+.016+w*2,w,.115,wood,k===19?21:k);
  box(0,2.084,.079,2*half+.015,.019,.108,blackwood,22);
  box(0,2.08+w,.077,2*half+.067+w*2,.029,.121,wood,k===19?21:k);
  if(!slim)box(0,2.082+w+.021,.078,2*half+.081+w*2,.014,.142,wood,k===19?21:k);
  if(dark)for(let j=-10;j<=10;j++)box(j*.059,2.156,.117,.033,.053,.033,walnut,19);
  box(0,.005,-.076,2*half,.009,.206,bronze,22);
  box(0,.009,-.072,2*half,.003,.014,iron,24);
 }
 // Low-profile solid brass finger pull on a rebated plate. Place a
 // second pull on the reverse so the passage has a proper return face.
 function inset(x,y,z){
  box(x,y,z,.051,.191,.005,brass,22);
  box(x,y,z+.003,.042,.179,.004,bronze,22);
  box(x,y,z+.005,.029,.131,.003,0x140e0c,24);
  pole(x-.012,y-.065,z+.008,.003,.13,brass,22);
  for(const sign of sides)dot(x,y+.077*sign,z+.004,.0035)
 }
 function field(x,y,z,w,h){
  // Shadow groove, angled ogee and an inset, matched pair of panels.
  box(x,y,z,w,h,.008,blackwood,19);
  mould(x,y,z+.007,w-.015,h-.015,.016,oak,19);
  for(const sign of sides){
   box(x+sign*(w*.5-.038),y,z+.009,.036,h-.047,.009,burl,19,sign*-.325);
   box(x,y+sign*(h*.5-.038),z+.009,w-.105,.035,.009,burl,21,0,0,sign*.325)
  }
  box(x,y,z+.012,w-.103,h-.103,.014,oak,20)
 }
 // Keep the stiles, pulls, brass and moulding at their original physical
 // sizes. Only the cross rails and recessed panels span the wider closet.
 function carriage(half=.52){
  const panel=2*half-.224;
  box(0,1.045,0,2*half+.015,2.07,.057,oak,19);
  for(const s of sides)local(0,0,0,s<0?PI:0,()=>{
   for(const y of [.112,.834,1.97])box(0,y,.03,panel,y===.834?.13:.174,.008,oak,21);
   field(0,1.398,.034,panel,1.035);
   field(0,.479,.034,panel,.57);
   inset(s*(half-.055),1.044,.031);
   box(0,.033,.031,2*half-.007,.024,.007,bronze,22)
  })
 }
 function atelier(s){
  // Twin blackened bronze frames. The lights are panes, not surface decals.
  box(0,1.045,0,.525,2.064,.045,iron,24);
  for(const t of sides)local(0,0,0,t<0?PI:0,()=>{
   for(const [y,h] of [[.663,.551],[1.317,.691],[1.85,.305]]){
    box(0,y,.024,.415,h,.01,0xd1cbbe,23);
    mould(0,y,.033,.425,h+.01,.009,bronze,22)
   }
   for(const j of [-1,1])box(j*.242,1.039,.024,.008,2.035,.012,bronze,22);
   for(let j=0;j<6;j++)box(0,.096+.035*j,.028,.394,.021,.021,iron,22,0,0,.28);
   box(0,.041,.026,.508,.038,.011,bronze,22);
   const x=-s*t*.222;
   for(const a of sides)rod([x,1.043+.121*a,.024],[x,1.043+.121*a,.059],.011,bronze,22);
   pole(x,.91,.059,.009,.267,brass,22)
  })
 }
 function tambour(s){
  // Deep red lacquer over individual half-round flutes. The two pulls
  // meet in a single interrupted brass ring when both leaves are shut.
  box(0,1.042,0,.526,2.059,.052,0x401414,24);
  for(const side of sides)local(0,0,0,side<0?PI:0,()=>{
   for(let j=-7;j<=7;j++)pole(j*.032,.085,.023,.0148,1.908,cordovan,24,9);
   for(const y of [.054,2.023]){
    box(0,y,.03,.523,.081,.025,0x7a291e,24);
    box(0,y+.026,.045,.521,.006,.007,bronze,22)
   }
   for(const j of sides)box(j*.249,1.041,.026,.024,2.047,.034,0x692a21,24);
   const sign=side*s;
   for(let j=0;j<18;j++){
    const arc=i=>[-sign*(.257-.123*cos(i*.158)),1.043+.123*sin(i*.158),.061];
    rod(arc(j-9),arc(j-8),.0108,brass,22,8)
   }
   for(const j of sides)rod([-sign*.239,1.043+j*.121,.031],[-sign*.239,1.043+j*.121,.061],.012,brass,22)
  })
 }
 function library(){
  // A concealed passage with fitted shelves, cloth spines and foil bands.
  // Isolate the joiner's random stream from paintings and archive placement.
  let code=389;
  const next=()=>((code=(1664525*code+1013904223)>>>0)/4294967296);
  box(0,1.045,-.049,1.052,2.069,.027,0x1f1612,19);
  for(const s of sides)box(s*.494,1.045,0,.064,2.069,.169,walnut,19);
  for(let row=0;row<6;row++){
   const floor=.114+.32*row;
   box(0,floor-.023,.017,.935,.046,.139,0x764321,21);
   box(0,floor-.032,.09,.921,.007,.008,bronze,22);
   let x=-.451,i=0;
   while(x<.412){
    const w=.037+.041*next(),h=.207+next()*.081;
    const c=[0x683127,0x235044,0x825031,0x383d54,0x5e5031,0x46312c,0x6a2233][Math.floor(next()*7)];
    if(row===2&&i===3)x+=.061;
    if(x+w>.46)break;
    const m=x+w*.5,z=.066-.032*next();
    box(m,floor+h*.5,z-.049,w-.003,h,.098,c,24);
    for(const a of [.019,.041,h-.018])box(m,floor+a,z+.001,w-.005,.004,.003,bronze,22);
    if(next()<.72)box(m,floor+h*.69,z+.002,w*.73,.019,.004,0xb0834e,24);
    x+=w;i++
   }
  }
  for(const y of [.041,2.038])box(0,y,.006,1.022,.072,.16,walnut,21);
  local(0,0,0,PI,()=>{
   field(0,1.041,.061,.845,1.82);
   inset(-.468,1.038,.064)
  })
 }
 function trophyCloset(){
  // The leaf slides away from the outside corner into the full-depth
  // pocket. The brass pull stays beside the closing edge on both faces.
  local(-2*S,0,0,0,()=>casing('carriage',closetHalf));
  join('Trophy Closet · surround',root);
  local(0,0,0,PI,()=>carriage(closetHalf));
  closetDoor=join('Trophy Closet · pocket door',root);
  closetDoor.position.set(-2*S,0,-.166);
  root.add(closetRoom);closetRoom.visible=false;
  local(-2*S,0,0,0,()=>{
   // Dark fluted walnut, inset pile carpet, valance and two ribs of light.
   box(0,-.065,-2.28,4.84,.13,4.56,0x134237,17);
   for(const s of sides){
    box(s*2.42,1.952,-2.28,.079,3.93,4.56,0x311f19,16);
    box(s*1.563,1.95,-.034,1.689,3.9,.057,0x22423c,16);
    box(s*1.563,1.95,-.281,1.689,3.9,.062,0x22423c,16);
    box(s*.733,1.05,-.056,.026,2.10,.069,blackwood);
    box(s*2.352,1.93,-2.24,.019,3.86,4.5,0x154136,16);
    for(const t of [.18,.87]){
     box(s*(2.35-t*.204),.003,-2.12,.012,.006,3.61,patina,3);
     box(0,.003,-2.12+s*(1.768-t*.143),4.70-t*.408,.006,.011,patina,3)
    }
    for(const h of [.13,1.02,3.64]){
     box(s*2.324,h,-2.28,.085,.133,4.56,walnut,2);
     box(s*2.277,h+.05,-2.28,.011,.009,4.56,bright,3);
    }
    for(let j=0;j<11;j++){
     const z=-.23-.38*j;
     box(s*2.313,2.35,z,.044,2.46,.032,walnut,2);
     box(s*2.285,2.35,z,.011,2.46,.008,patina,3)
    }
    for(const z of [-1.04,-2.97]){
     box(s*2.287,2.2,z,.114,1.02,.17,blackwood);
     for(let n=-1;n<2;n++)pole(s*2.2,1.91-.062*(1-abs(n)),z+n*.056,.018,.58+.124*(1-abs(n)),0xffef99,18,8)
    }
   }
   box(0,3.,-.155,1.45,1.84,.30,0x234136,16);
   box(0,1.95,-4.561,4.84,3.91,.1,0x144037,16);
   box(0,3.935,-2.26,4.84,.11,4.52,0x162d2b,16);
   for(let j=0;j<4;j++){
    const z=-.182-1.22*j;
    box(0,3.779,z,4.72,.26,.145,walnut);
    box(0,3.641,z,4.6,.012,.016,bright,3)
   }
  });
  join('Trophy Closet · alcove',closetRoom)
 }
 // Build each look at most once. Only the active one belongs to the scene,
 // so spare meshes can't intercept a projector ray or affect traversal.
 function makeFacade(style){
  const portal=new T.Group(),leaves=[];
  portal.name='Archive · '+style;
  if(style==='salon')jamb(.52,style);
  else casing(style);
  // Deep stops mask the pockets on the way out, including an oblique look
  // down the return. The occupied opening itself stays 1.04 m across.
  for(const s of sides){
   box(s*.652,1.047,-.229,.268,2.094,.031,walnut,19);
   box(s*.531,1.047,-.248,.026,2.094,.017,blackwood,19)
  }
  box(0,2.122,-.232,1.558,.106,.037,walnut,21);
  join('Archive · lintel',portal);
  const pair=style==='atelier'||style==='tambour';
  for(const sign of pair?sides:[-1]){
   if(style==='salon')salon();
   else if(style==='atelier')atelier(sign);
   else if(style==='tambour')tambour(sign);
   else if(style==='library')library();
   else carriage();
   const leaf=join('Archive · oak door',portal);
   leaf.position.z=style==='salon'?-.125:style==='library'?-.106:-.085;
   leaves.push({leaf,closed:pair?sign*.264:0,travel:sign*(pair?.55:1.071)})
  }
  return {portal,leaves,pose:-1}
 }
 function poseEntry(){
  if(front.pose===opening)return;
  front.pose=opening;
  const q=opening*opening*(3-2*opening);
  for(const {leaf,closed,travel} of front.leaves)leaf.position.x=closed+travel*q;
  front.portal.updateWorldMatrix(true,true)
 }
 let velocity=0;
 const track=shelfAudio&&!still?shelfTrack(shelfAudio,camera):null;
 function setEntry(style){
  velocity=0;
  track?.hush();
  if(!facades.has(style))facades.set(style,makeFacade(style));
  if(front)root.remove(front.portal);
  entry=style;
  front=facades.get(style);
  root.add(front.portal);
  // Preserve the current progress even mid-slide or when the user is on
  // the threshold. Do not rebuild the passage, tick the player or load films.
  front.pose=-1;
  poseEntry();
  return entry
 }
 function cycleEntry(){
  return setEntry(entries[(entries.indexOf(entry)+1)%entries.length])
 }
 function fit87(){
  if(bin.p.length)join('Archive · preview wall',root);
  setEntry(entries.includes(entry)?entry:'library');
  if(closet)trophyCloset()
 }
 function moveCloset(dt,x,z){
  if(!closet)return;
  const u=x-S,d=z-12;
  const target=d>-.1?abs(u)<1.59&&d<1.56:hypot(u,d)<2.12;
  const next=target?1:0;
  closetOpen=still?next:closetOpen+(next-closetOpen)*(1-Math.exp(-(target?6.8:4.2)*dt));
  if(abs(closetOpen-next)<.001)closetOpen=next;
  const slide=closetOpen*closetOpen*(3-2*closetOpen);
  closetDoor.position.x=-2*S+(2*closetHalf+.035)*slide;
  closetRoom.visible=closetOpen>0||d>0&&d<4.6&&x<6.14&&abs(u)<2.28
 }
 // A fan of slack anchor threads meeting the adjacent masonry. Some of
 // the cross threads have broken loose. All vertices stay in room space.
 function cobweb(top,left,right,weight=.28,n=8){
  const A=pos(...top),B=pos(...left),D=pos(...right);
  function thread(a,b,w,sag){
   const mid=a.clone().lerp(b,.5);
   mid.y-=sag;
   const line=(u,v)=>{
    const t=v.clone().sub(u).normalize();
    for(const i of [0,2,3,0,3,1]){
     const p=i<2?u:v;
     vapour.p.push(p.x,p.y,p.z);
     vapour.n.push(t.x,t.y,t.z);
     vapour.u.push(i%2?1:-1,.5);
     vapour.c.push(.69,.775,.801,-w)
    }
   };
   line(a,mid);line(mid,b)
  }
  const ribs=[];
  for(let j=0;j<=n;j++){
   const t=j===0?0:j===n?1:(j+.47*jitter())/n;
   const end=B.clone().lerp(D,t);
   end.lerp(A,.69*t*(1-t));end.z+=jitter()*.044;
   const rib=[];
   for(let i=0;i<=6;i++){
    const d=i===0?0:i===6?1:(i+.30*jitter())/6;
    const u=A.clone().lerp(end,d);
    u.y-=.115*d*(1-d);
    rib.push(u);
    if(!i)continue;
    thread(rib[i-1],u,weight*(.55+.66*rng()),.0008);
    if(j&&rng()>.15)thread(ribs[j-1][i],u,weight*(.43+.33*rng()),.002+.017*d*rng());
   }
   ribs.push(rib)
  }
  for(const j of [2,n-1]){
   const a=ribs[j][6];
   thread(a,a.clone().add(v(.042*jitter(),-.049-rng()*.182,.038)),weight*.64,.014)
  }
 }
 function hallway(){
  flags(1.57,near,-near/2,7);
  for(const s of sides)local(s*.76,0,-near/2,-s*half,()=>wall(near,0,1.951));
  arch(1.95,-near/2-.027,.761,.18,near-.055,21,ash);
  commit('Archive · passage stone');
  for(const s of sides)local(s*.76,0,-near/2,-s*half,()=>{

   for(let i=0;i<2;i++){
    const x=.945-i*1.968+.164*s,y=i?.91:1.12;
    box(x,y+.049,.02,.122,.38,.1,ebony);
    rod([x,y-.113,.04],[x,y+.005,.205],.022);
    candle(x,y,.205,.28+.11*jitter(),.86);
    box(x,y+.079,.072,.077,.222,.014,amber,3)
   }
   candle(-s*1.78,.005,.155,.32,.32);candle(-s*1.59,.005,.12,.125,0)
  });
  for(const d of [.31,1.99,3.95]){
   arch(1.95,-d,.672,.127,.209,13);
   for(const s of sides)plinth(s*.739,1.95,-d,.13)
  }
  for(const s of sides)box(s*.637,1.05,-.061,.233,2.1,.102,ash,1);
  box(0,2.48,-.085,1.62,.808,.112,ash,1);
  for(let i=0;i<141;i++)puff(jitter()*1.43,.15+rng()*2.15,-rng()*3.92,.004+rng()*.007,0xffd891,.25+rng()*.61);
  cobweb([.663,1.948,-2.079],[.724,1.47,-2.387],[.206,2.53,-2.07],.253);
  cobweb([-.675,1.927,-3.91],[-.728,1.52,-3.416],[-.38,2.43,-3.85],.23,6);
  commit('Archive · candle passage')
 }
 function frame(i){
  const w=1.54,h=.86625,y=1.68;
  // A real aperture under the print. A full board would seal every burn.
  for(const s of sides){
   box(s*(w*.5+.045),y,.059,.09,h,.101,ebony);
   box(0,y+s*(h*.5+.045),.059,w+.18,.09,.101,ebony)
  }
  for(const s of sides)for(const [a,b,z,c] of [[.006,.027,.12,gold],[.044,.047,.127,timber],[.077,.021,.129,amber]]){
   box(s*(w/2+a),y,z,b,h+2*a+b,.032,c,3);
   box(0,y+s*(h/2+a),z,w+2*a,b,.032,c,3)
  }
  if(batch){batch.art.push([i,mat.toArray()]);return}
  artwork(i)
 }
 function artwork(i){
  const [id,title,year]=labels[i],w=1.54,h=.86625,y=1.68;
  const canvas=surface(768,432),ct=canvas.getContext('2d'),m=print(0,y,.125,w,h,canvas,0,paint);
  m.name=title;m.userData.archive84=id;m.userData.burnSurface='canvas';arts.push(m);
  // Register only the existing mesh and poster. A worker finishing or an
  // open door never creates a video, loads media or starts playback.
  const u=m.material.uniforms,poster=u.paper.value;
  if(loopPlayer){
   const path=id==='god'?'media/films/i-am-a-god.mp4':'media/wall2/'+id+'.mp4';
   films.push({m,id,w,h,point:v(),normal:v()});
   loopPlayer.bind(m,path,tex=>{
    // Native VideoTexture shares this print's colour transform, vignette
    // and candlelight. Fit the two 2:1 masters into the 16:9 aperture.
    const src=tex?.image,aspect=src?.videoWidth&&src.videoHeight?src.videoWidth/src.videoHeight:w/h;
    const ratio=aspect*h/w;
    u.fit.value.set(max(1,1/ratio),max(1,ratio));
    u.paper.value=tex||poster
   },true)
  }
  const src=window.__PAINT?.img?.['poster_'+id]||(id==='god'?'/calebslain.comv4/secretgallerylab3/lab/god85.jpg':null);
  function draw(image){
   const w=image.naturalWidth||image.width||768,h=image.naturalHeight||image.height||432;
   const scale=min(768/w,432/h);
   ct.fillStyle='#080805';ct.fillRect(0,0,768,432);
   ct.drawImage(image,(768-w*scale)/2,(432-h*scale)/2,w*scale,h*scale);
   poster.needsUpdate=true
  }
  if(typeof src==='string'){const im=new Image();im.onload=()=>draw(im);im.src=src}else if(src)draw(src);
  if(year){
   // A small brass date insert. Titles stay with their films and project pages.
   const plate=surface(400,152),g=plate.getContext('2d');
   g.fillStyle='#231910';g.fillRect(0,0,400,152);
   g.strokeStyle='#ad844a';g.lineWidth=4;g.strokeRect(5,5,390,142);
   g.lineWidth=1.7;g.strokeRect(13,13,374,126);
   g.fillStyle='#e9c98d';
   for(const x of [33,367]){g.beginPath();g.arc(x,76,4.2,0,tau);g.fill()}
   g.textAlign='center';g.textBaseline='middle';
   g.font='87px Georgia, "Times New Roman", serif';
   g.fillText(year,200,82,260);
   print(0,1.012,.147,.249,.0946,plate)
  }
 }
 function books(x,y,z,w,num,bound=false){
  const saved=bin;bin=books89;
  const covers=[0x9b4827,0x65502b,0x3b5854,0x844033,0x443330,0x835e30,0x2c3732];
  const step=w/num;
  for(let i=0;i<num;i++){
   const a=x+(i+.5)*step-w/2,h=bound?.271+.079*rng():.202+.15*rng(),d=.215+.066*rng();
   box(a,y+h/2,z,.94*step,h,d,covers[Math.floor(rng()*covers.length)],bound?14:2);
   box(a,y+h*.72,z+d/2,step*.75,.016,.003,amber,3);
   if(bound){
    box(a,y+h*.145,z+d/2,step*.92,.006,.005,amber,3);
    if((i+Math.floor(y*10))%3===1)box(a,y+h*.79,z+d/2,step*.86,.005,.004,gold,3)
   }
  }
  bin=saved
 }
 function desk(w,i){
  box(0,.694,.246,w,.085,.503,timber);
  box(0,.644,.246,w-.08,.023,.504,amber,3);
  for(const s of sides)box(s*(w/2-.112),.321,.225,.1,.642,.361,ebony);
  const s=i%2?1:-1;
  candle(.748*s,.742,.36,.17,.765);
  candle(.915*s,.742,.28,.092,0);
  if(i%2)deco.reels(-.55*s,.737,.26,.1,.76);
  else books(-.492*s,.739,.218,.521,7);
  deco.boxes(s*.231,.01,.34,.14*s,.91,22+i)
 }
 function windowBay(y,h,r){
  const mid=y+h,iron=glass?0x2d453e:0x231e17;
  sheet(0,y+h/2,.048,r*2,h,sky,'North light');
  const a=fresh();
  put(new T.CircleGeometry(r,32,0,PI).translate(0,mid,.048),0x111111,0,1,mat,a);
  const top=mesh(a,sky,'Fanlight');top.userData.burnSurface='glass';
  arch(mid,.092,r,.117,.225,15,sand);arch(mid,.178,r-.034,.037,.061,20,iron,3);
  for(const s of sides){
   box(s*(r+.061),y+h/2,.092,.13,h,.225,sand,1);
   box(s*(r-.018),y+h/2,.171,.038,h,.064,iron,3)
  }
  box(0,y,.109,2*r+.35,.125,.293,sand,1);
  for(let j=1;j<=3;j++)box(0,y+h*j/3,.158,2*r,.03,.045,iron,3);
  for(const j of [-1,0,1])box(r*.49*j,y+h*.5,.154,.025,h,.051,iron,3);
  for(let j=1;j<8;j++)rod([0,mid,.149],[r*cos(j*PI/8),mid+r*sin(j*PI/8),.149],.014,iron,3,6);
  puff(0,y+h*.77,.278,3.1,aisle?0xffbe5e:0xbce5ff,.39)
 }
 // Bridge the two facets with a single, rigidly braced bookcase. Its
 // chord ends at the original right-hand attachment in bay four.
 const railAngle=3*PI/4,span=3.846,depth=3.23143;
 function acrossBays(fn){
  local(-depth*sin(railAngle),0,-C-depth*cos(railAngle),railAngle,fn)
 }
 function screeningWall(){
  const pitch=1.275;
  box(0,1.357,-.418,3.85,2.674,.036,0x331f18);
  for(let i=-1.5;i<=1.5;i++){
   box(i*pitch,1.364,-.263,.047,2.695,.344,ebony);
   box(i*pitch,1.366,-.088,.021,2.594,.015,timber)
  }
  for(let row=0;row<7;row++){
   const y=.21+row*.403;
   box(0,y,-.265,3.852,.04,.339,ebony);
   box(0,y-.007,-.092,3.842,.008,.01,amber,3);
   if(row<5)books(pitch,y+.022,-.25,1.221,14+row%3,true)
  }
  // Keep the added volumes independent of the pattern in other bays.
  const saved=seed;
  for(let row=0;row<6;row++)for(let i=-1;i<=1;i++){
   if(i!==1||row===5)books(i*pitch,.232+row*.403,-.25,1.221,12+(row+2*i+4)%4,true)
  }
  seed=saved;
  box(0,2.693,-.235,3.897,.111,.413,ebony);
  box(0,2.665,-.029,3.897,.012,.021,amber,3);
  // Twine runs over brass cleats fastened to the case, not into air.
  rod([-1.926,2.695,.023],[1.926,2.695,.023],.012,amber,3,10);
  hangingLinen()
 }
 function hangingLinen(){
  const cloth=new T.PlaneGeometry(1,1,132,24);
  const {position,uv}=cloth.attributes;
  function point(u,v){
   const s=2*u-1,h=1-v;
   const fall=h*h,side=abs(s)**9;
   const x=s*span*.5-.019*h+.011*fall*sin(s*7)+.009*side*sin(8*v+2*s);
   // The third eyelet takes the weight in the middle. A little slack
   // hangs between each pair, then trails away into a loose lower hem.
   const top=2.548-.023*s-.068*sin(3.31*s)**2;
   const low=.771+.088*s*s+.036*s+.016*sin(14*s)+.009*cos(28*s);
   const y=top*v+low*h+.037*v*h*sin(4*s);
   const ripple=sin(38*s+1.6*h)+.49*cos(71*s-2*h);
   const gather=sin(58*s/(1+.38*h)+.82*s*s);
   const z=.0035*sin(14*s+2*v)+.002*cos(14*v-5*s)+.028*fall+
           (.023*side+.012*h**7)*ripple+.018*(v**7+.61*side)*gather;
   return [x,y,z]
  }
  for(let j=0;j<position.count;j++)position.setXYZ(j,...point(uv.getX(j),uv.getY(j)));
  cloth.computeVertexNormals();
  const clothData=fresh();
  put(cloth,0xf5e9cc,12,1,mat,clothData);
  const linen=mesh(clothData,stone,'Archive · projection linen');
  linen.userData.burnSurface='linen';
  linen.userData.clothSize=[span,1.71];
  cloth.dispose();
  for(const s of [-1,0,1]){
   const [x,y,z]=point(.5+.482*s,.977);
   const peg=[s*1.879,2.695,.043];
   rod([peg[0],peg[1],-.059],peg,.014,amber,3,9);
   rod(peg,[peg[0],peg[1],.059],.026,gold,3,10);
   hoop(x,y,z+.012,.019,.0058,amber,3,0,0,14);
   for(const d of [-1,1]){
    const tail=[x+.009*d,y+.007,z+.015*d];
    rod([peg[0]+.013*d,peg[1]+.006,.024],tail,.0042,0xbba47e,0,6)
   }
   rod([x,y,z+.006],[x,y,z+.025],.009,ebony,2,9)
  }
  for(const s of sides)for(let i=0;i<7;i++){
   const [a,b,c]=point(.5+s*(.462+.033*sin(5*i+.1*s)),0);
   rod([a,b+.001,c],[a+.005*sin(3*i),b-.012-.023*sin(i*7)**2,c+.003],.00135,0xb2a284,0,4,.00046)
  }
 }
 function ringBay(i){
  const a=PI*i/6,w=2*D*Math.tan(PI/12),height=glass?3.18:5.68;
  local(-D*sin(a),0,-C-D*cos(a),a,()=>{
   const details=bin;bin=backing;
   if(i===6){
    for(const s of sides)local(s*(w/4+.376),0,0,0,()=>wall(w*.5-.75,0,2.78));
    wall(w,2.78,height-2.78);arch(1.95,.004,.76,.127,.172,17)
   }else{
    wall(w,0,height);
    box(0,.147,.034,w,.277,.178,ash,1)
   }
   plinth(-w*.5,height,.031,glass?.095:.178);
   // Keep the stone backing burnable without scorching the films or foliage.

   bin=details;
   const art=[3,2,11,10,9].indexOf(i);
   if(art>=0){frame(art);desk(1.955,art)}
   else if(i===0){
    windowBay(.902,glass?1.43:2.74,.786);
    deco.boxes(.48,.013,.45,-.21,1.23,9);
    deco.boxes(-.25,.008,.34,.12,1,6);
    candle(-.56,.015,.788,.31,.51);candle(-.818,.009,.63,.171,0)
   }else if(i!==6&&(glass||i!==4&&i!==5)){
    // The Watchtower uses one double bookcase across bays four and five.
    if(i===5||i===7)deco.plant(0,0,.56,1.25,3,i*391);
    else {
     for(let row=0;row<6;row++){
      const y=.21+row*.403;
      box(0,y,.179,1.93,.046,.373,ebony);
      if(row<5)books(0,y+.026,.19,1.84,14+(row%3));
     }
     if(i!==1||glass){
      deco.boxes(-.34,0,.71,.356,1.1,i);
      deco.plant(.56,0,.662,.81,0,i*745)
     }
    }
   }
   if(!glass){
    if(i%3===0&&i!==0)windowBay(3.21,1.163,.412);
    if(i!==0){
     box(0,2.82,.167,w+.036,.129,.443,ebony);
     box(0,2.901,.342,w,.023,.061,amber,3);
     box(0,3.37,.32,w,.065,.071,timber);
     for(let j=-4;j<=4;j++)pole(j*.225,2.908,.319,.017,.445,amber,3,6);
     if(i%3!==0){
      for(let j=0;j<2;j++){
       box(0,3.39+j*.41,.077,w,.045,.179,ebony);
       books(0,3.415+j*.41,.072,1.89,16)
      }
      if(i===4)deco.plant(.679,2.91,.381,.891,2,i*700);
      else if(i%2===0)deco.plant(.53,2.91,.381,1.325,2,i*700)
     }
    }
   }else{
    if(i!==0)windowBay(2.461,.411,.415);
    deco.plant(-.66,3.176,.228,.94+rng()*.49,2,i*204+8)
   }
   box(0,height-.052,.078,w+.06,.146,.275,ebony);
   if((glass?[1,3,8,10]:[3,8]).includes(i))deco.plant(-1.008,.008,.609,glass?1.41:.905,i===1||i===10?1:0,i*141);
   if(glass&&(i===11||i===2))deco.plant(i===2?.966:-.96,.005,.63,glass?1.18:.742,3,879+i);
   if(!glass){
    if(i===0){
     cobweb([-.794,3.633,.178],[-.36,4.308,.17],[-.781,2.798,.222],.412,11);
     cobweb([.798,1.154,.173],[.804,1.99,.171],[.125,.902,.294],.292);
    }
    if([1,4,9,11].includes(i)){
     const j=i===1||i===9?-1:1;
     cobweb([1.013*j,2.751,.356],[.255*j,2.746,.315],[1.004*j,1.791,.151],.276+jitter()*.056,9);
    }
    if(i===7||i===2)cobweb([.943,3.445,.299],[-.061,3.427,.29],[1.039,4.3,.096],.34,9)
   }
   if(i===7||i===5&&glass)candleTree(i===7?-.76:.76,.012,.373,1.08);
  })
 }
 function canopy(){
  const y=glass?3.17:5.65;
  const roof=new T.SphereGeometry(4.39,48,12,0,tau,0,half).scale(1,.697,1).translate(0,y,-C);
  if(glass){
   const skybuf=fresh();put(roof,0xffffff,0,1,mat,skybuf);
   mesh(skybuf,sky,'Cold glass').userData.burnSurface='glass'
  }else put(roof,0x463930,1);
  for(let k=0;k<24;k++){
   const a=k*PI/12;
   let p;
   for(let j=0;j<=9;j++){
    const t=j*PI/18,q=[4.126*sin(a)*cos(t),y+2.898*sin(t),-C+4.126*cos(a)*cos(t)];
    if(p)rod(p,q,k%2?.019:.049,glass?0x3b4235:ebony,3,6);
    p=q
   }
  }
  for(let j=0;j<6;j++)hoop(0,y+2.887*sin(.26*j),-C,4.126*cos(.26*j),.034,glass?0x574b33:amber,3,half,0,48);
  if(glass){
   for(let i=0;i<9;i++){
    const a=i*tau/9,x=sin(a)*2.781,z=-C+cos(a)*2.781,h=2.879+rng()*.98;
    pole(x,h,z,.011,2.38,amber,3,5);deco.plant(x,h,z,1.34,2,80+i,a+PI)
   }
  }
 }
 // Hung on the actual radial ribs, in uneven clusters instead of a ring.
 function basket(k,r,y,size,seed,spin){
  const a=k*PI/12,x=r*sin(a),z=-C-r*cos(a);
  const ceiling=5.65+2.898*Math.sqrt(1-(r/4.126)**2);
  const h=y+.627*size;
  pole(x,h+.035,z,.0062,ceiling-h-.035,0x906942,3,5);
  hoop(x,h+.026,z,.035,.0056,amber,3,0,spin,10);
  hoop(x,y+.131*size,z,.14*size,.0063,amber,3,half,0,18);
  for(let i=0;i<3;i++){
   const t=spin+i*tau/3;
   rod([x+.139*size*sin(t),y+.13*size,z+.139*size*cos(t)],[x,h,z],.0053,0xaa8050,3,5)
  }
  deco.plant(x,y,z,size,2,seed,spin)
 }
 function pile(x,z,angle,size,levels,seed){
  let y=.01;
  for(let i=0;i<levels;i++){
   const s=size*(1-.038*i);
   deco.boxes(x+.092*jitter(),y,z+.048*jitter(),angle+.292*jitter(),s,seed+i*31);
   y+=s*.48
  }
  return y
 }
 function hoard(){
  basket(-2,3.391,3.318,1.89,763,.295);
  basket(-3,2.899,4.283,1.44,378,1.11);
  basket(-5,3.13,3.117,1.68,998,1.63);
  basket(2,2.94,4.13,1.59,39,-.26);
  basket(7,3.079,3.21,1.329,16,-1.85);
  basket(9,2.754,4.01,1.77,219,-2.14);
  // A half-unpacked consignment leaning away from the north window.
  const h=pile(-1.722,-11.12,.28,1.203,4,894);
  const h2=pile(-2.43,-10.64,.671,1.011,3,22);
  const h3=pile(-1.893,-10.51,-.171,.92,1,102);
  const h4=pile(-1.121,-11.34,.167,.753,2,728);
  deco.reels(-1.701,h,-11.124,-.261,1.12);
  deco.reels(-2.389,h2,-10.63,.404,.887);
  deco.plant(-1.982,h3,-10.561,.792,2,267,.213);
  candle(-1.137,h4,-11.382,.162,.553);
  cobweb([-1.841,h,-11.08],[-2.417,h2,-10.602],[-2.34,2.774,-11.066],.319);
  cobweb([-1.572,2.763,-11.576],[-.893,2.764,-11.992],[-1.441,h,-11.143],.216);
  const e=pile(1.431,-11.222,-.44,.851,1,71);
  deco.reels(1.427,e,-11.187,.88,.914);
  deco.plant(.976,0,-11.587,1.01,0,671);
  deco.plant(2.611,.008,-6.831,1.123,1,77);
  // The ladder rests against the unused shelving bay.
  local(2.921,0,-6.246,-2.12,()=>{
   for(const s of sides)box(s*.232,1.789,.178,.046,3.685,.061,timber,2,0,0,-.194);
   for(let j=0;j<11;j++)box(0,.174+j*.309,.498-j*.0613,.446,.039,.035,amber,3);
   cobweb([-.221,3.23,-.1],[.219,3.223,-.106],[-.21,2.304,.068],.313)
  });
  // Field notes and old rolled one-sheets among the cans.
  local(-2.434,.017,-9.441,-.514,()=>{
   for(let j=0;j<3;j++){
    const y=.052+(j===2?.084:0),z=j===2?.05:.1*j;
    rod([-.277,y,z],[.312+j*.024,y,z],.049,0xc6a876,11,12);
    rod([.314+j*.024,y,z],[.316+j*.024,y,z],.036,0x65503a,2,12);
    for(const a of [-.137,.142])rod([a,y,z],[a+.014,y,z],.0505,0x7b4733,2,10)
   }
  })
 }
 function rostrum(){
  // Worn carpet around the original brass stand. Leave the plaque unobstructed.
  pole(0,.002,-C,1.92,.009,glass?0x154238:0x602127,4,72);
  for(const r of [1.68,1.721,1.886,.64,.697])hoop(0,.012,-C,r,.006,0xc49757,3,half,0,80)
 }
 function round(){
  flags(8.59,far-near,-C,13);
  commit('Archive · flagstone');
  for(let i=0;i<12;i++){
   if(!glass&&i===4)acrossBays(screeningWall);
   if(!glass&&i===5)acrossBays(()=>{
    pile(-.91,.227,.08,.475,3,453);
    pile(-.411,.191,-.17,.628,2,35);
    deco.boxes(.613,.01,.229,.223,1.133,4);
    deco.plant(1.487,.01,.174,.544,0,4*745);
    candleTree(-1.461,.012,.208,.367,.181)
   });
   ringBay(i)
  }
  mesh(backing,stone,'Archive · masonry').userData.burnSurface='solid';backing=fresh();
  canopy();rostrum();
  // A partly unpacked delivery against the western desk and a few loose
  // production pages, lit from the window at the foot of the north stack.
  deco.boxes(-2.95,.005,-9.605,-.372,1.178,251);
  deco.boxes(-2.941,.57,-9.556,-.233,.924,36);
  deco.boxes(-2.506,.004,-10.049,.087,.811,12);
  deco.reels(-2.947,1.041,-9.581,.183,.917);
  deco.boxes(2.912,.01,-9.458,.37,1.03,6);
  deco.boxes(2.677,.01,-9.997,.264,.91,231);
  for(let i=0;i<19;i++){
   const x=(i<11?-2.31:2.483)+jitter()*.84,z=-9.775+jitter()*1.81;
   if(hypot(x,z+C)<2.07)continue;
   local(x,.005+i*.0004,z,2.9*jitter(),()=>{
    box(0,0,0,.194,.001,.271,0xc4a679,11);
    for(let j=0;j<4;j++)box(-.025,.001,-.09+j*.014,.103,.0007,.003,0x543b29)
   })
  }
  if(!glass)hoard();
  for(const s of sides){
   if(glass)deco.plant(s*1.44,0,-11.27,1.91,s===1?1:3,s*231);
   deco.boxes(2.436*s,0,-6.12,s*.61,1.145,17+s);
   if(glass)deco.plant(2.261*s,0,-6.533,1.27,0,s*456)
  }
 }
 function stacks(){
  flags(5.54,far-near,-C,13);
  commit('Archive · flagstone');box(0,.008,-C,2.107,.012,7.177,0x712322,4);
  for(const s of sides){
   local(s*2.68,0,-C,-s*half,()=>{
    wall(8.28,0,2.821);
    for(let i=0;i<3;i++)local((i-1)*2.76,0,0,0,()=>{
     const n=s===1?i:i+3;if(n<5){frame(n);desk(2.233,n)}else deco.plant(0,.01,.55,1.57,3,12);
     for(const k of sides){
      box(k*1.062,1.37,.088,.099,2.738,.15,timber);
      box(k*1.057,2.71,.122,.18,.127,.192,amber,3)
     }
     box(0,2.497,.162,2.18,.068,.33,timber);books(0,2.531,.159,2.02,18);
     if(n%2===1)deco.plant(.933,2.535,.29,1.221,2,n*6);
    })
   });
   for(let j=0;j<=3;j++){
    const z=-near-j*2.76;
    plinth(s*2.458,2.76,z,.224);
    deco.plant(s*2.196,.008,z+jitter()*.204,.99,j%2?1:3,112+j*45+s);
    if(j===1||j===2)candle(s*1.69,0,z+.201,.295,.26)
   }
  }
  local(0,0,-far,0,()=>{
   wall(5.47,0,5.58);windowBay(1.494,1.824,.868);
   for(const s of sides){
    for(let i=0;i<=9;i++){
     box(s*1.731,.071+.395*i,.192,1.287,.058,.398,timber);
     books(s*1.731,.101+.395*i,.174,1.219,14)
    }
    deco.boxes(1.357*s,.003,.788,.35*s,1.39,12+s);
   }
   candleTree(-.681,.004,.618,1.287);deco.plant(.68,.011,.71,1.31,1,42);
   deco.boxes(-.065,0,.729,-.13,1.158,325);deco.reels(-.111,.011,1.219,.21,1.022)
  });
  local(0,0,-near,PI,()=>{
   for(const s of sides)local(s*1.719,0,0,0,()=>wall(1.919,0,2.778));
   wall(5.473,2.778,2.8);
  });
  arch(2.76,-C,2.68,.27,8.35,29,ash);
  for(let j=0;j<4;j++){
   const z=-near-j*2.76;
   arch(2.76,z,2.37,.34,.196,25,sand);
   if(j===1||j===2){
    pole(0,3.16,z,.009,1.99);hoop(0,3.16,z,.622,.024,amber,3,half);
    for(let k=0;k<8;k++){
     const x=.622*cos(k*PI/4),t=z+.622*sin(k*PI/4);
     candle(x,3.167,t,.151,0);if(k%2)rod([x,3.16,t],[0,3.911,z],.008)
    }
    light(0,3.23,z,2.165)
   }
  }
 }
 function dust(){
  // Most grains stay in shadow. The two tighter fields drift in and out
  // of the window light. A small fraction is large enough to resolve.
  for(let i=0;i<2120;i++){
   const a=tau*rng(),r=3.92*Math.sqrt(rng()),y=.117+rng()*4.62;
   const x=sin(a)*r*(aisle?.63:1),z=cos(a)*r-C;
   puff(x,y,z,.005+.009*rng(),rng()>.35?0xffdfaa:0xadcdd9,.175+rng()*.645)
  }
  for(let j=0;j<1540;j++){
   const d=.218+rng()*6.62,across=j%2;
   const x=across?4.14-d:-d*.291+1.745*jitter();
   const y=across?3.933-d*.517+1.51*jitter():2.72-d*.42+2.68*jitter();
   const z=across?-C-.36*d+.913*jitter():-far+d;
   if(y<.171||hypot(x,z+C)>4.052||aisle&&abs(x)>2.54)continue;
   puff(x,y,z,.004+.013*rng()**2,0xc2e4ff,.164+rng()*.76)
  }
 }
 let built=false,opening=0,requested=false;
 function build(){
  if(built)return;
  built=true;hallway();
  if(aisle)stacks();else round();
  dust();commit('Archive · '+variant);
  if(flames.p.length)mesh(flames,stone,'Archive · flames').userData.burnAir=true;
  for(const [buf,kind] of [[leaves89,'leaf'],[books89,'book']]){
   if(buf.p.length)mesh(buf,stone,'Archive · '+kind).userData.burnSurface=kind
  }
  root.updateWorldMatrix(true,true)
 }
 // Construct the large galleries in a module worker. The smaller front door
 // and all fonts, image decoding and GPU resources stay on the main thread.
 if(batch){
  lamps.value.set(batch.lights);count.value=batch.lights.length/4;group=inside;build();
  const meshes=inside.children.map(m=>{
   const attr=g=>[g.array,g.itemSize];
   const g=m.geometry;
   g.computeBoundingSphere();
   return {name:m.name,kind:m.material===sky?'sky':m.material===haze?'haze':'stone',
    data:m.userData,matrix:m.matrix.toArray(),index:g.index?.array,bounds:g.packedBounds,
    sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius],
    attrs:Object.fromEntries(Object.entries(g.attributes).map(([k,v])=>[k,attr(v)]))}
  });
  return {meshes,lamps:lamps.value,count:count.value,art:batch.art}
 }
 entrance();seed=482143;inside.visible=false;if(review||prebuild)build();
 function mount(result){
  if(built)return;
  for(const part of result.meshes){
   const g=new T.BufferGeometry();
   for(const [key,[array,n]] of Object.entries(part.attrs))g.setAttribute(key,new T.BufferAttribute(array,n));
   if(part.index)g.setIndex(new T.BufferAttribute(part.index,1));
   if(part.kind==='stone')staticBounds(g,part.bounds);
   else if(part.kind==='sky')g.computeBoundingBox();
   g.boundingSphere=new T.Sphere(v().fromArray(part.sphere),part.sphere[3]);
   const m=new T.Mesh(g,part.kind==='sky'?sky:part.kind==='haze'?haze:stone);
   m.matrixAutoUpdate=false;m.matrix.fromArray(part.matrix);
   m.name=part.name;m.userData=part.data;
   if(part.kind==='haze'){m.frustumCulled=false;m.raycast=()=>{};m.renderOrder=4}
   inside.add(m)
  }
  lamps.value.set(result.lamps);count.value=result.count;
  for(let j=0;j<count.value;j++)lampPower[j]=lamps.value[j*4+3]
  for(const [id,pose] of result.art){mat.fromArray(pose);artwork(id)}
  mat.identity();root.updateWorldMatrix(true,true);built=true
 }
 let worker;
 function prepare(){
  requested=true;
  const fallback=()=>{
   if(worker)worker.terminate();
   worker=null;
   if(!built){
    if(globalThis.requestIdleCallback)requestIdleCallback(build,{timeout:700});
    else setTimeout(build,0)
   }
  };
  try{
   worker=new Worker('/calebslain.comv4/secretgallerylab3/lab/archive-worker84.js?v=92',{type:'module'});
   const timer=setTimeout(fallback,6000);
   worker.onerror=()=>{clearTimeout(timer);fallback()};
   worker.onmessage=e=>{
    clearTimeout(timer);worker.terminate();worker=null;
    mount(e.data)
   };
   const lights=lamps.value.slice(0,count.value*4);
   for(let j=0;j<count.value;j++)lights[j*4+3]=lampPower[j];
   worker.postMessage({variant,seed,lights})
  }catch{fallback()}
 }
 const centered=new T.Vector2();
 function tick(dt,time,x,z){
  moveCloset(dt,x,z);
  const a=-S-x,d=z-12;
  life.value=still?0:time;
  // One flicker evaluation per source per frame, shared by every surface.
  if(inside.visible||d> -3&&abs(a)<3)for(let j=0;j<count.value;j++){
   const u=j*5.716,t=life.value;
   lamps.value[j*4+3]=lampPower[j]*(.994+.057*sin(t*6+u)+.038*sin(t*10.3+u*4)+.023*cos(17*t+u))
  }
  // Start moving a little earlier for the heavy bookcase. Hysteresis keeps
  // a visitor looking at it from repeatedly tripping the wheels.
  const shelf=entry==='library',margin=opening>0?.21:0;
  const nearDoor=shelf?(d>-.14?abs(a)<2.04&&d<2.8+margin:hypot(a,d)<2.57+margin)
                      :(d>-.14?abs(a)<2.04&&d<2.55:hypot(a,d)<1.967);
  if(!built&&!requested&&hypot(a,d)<8.25&&typeof Worker!=='undefined')prepare();
  if(!built&&!worker&&(nearDoor||d>0&&abs(a)<4.8))build();
  if(!built&&!requested&&hypot(a,d)<8.25&&globalThis.requestIdleCallback){
   requested=true;requestIdleCallback(build,{timeout:1300})
  }
  const target=built&&nearDoor?1:0;
  if(still||dt===0&&review){opening=target;velocity=0;track?.hush()}
  else if(shelf){
   // Integrate a first-order velocity response exactly, including reversals.
   // poseEntry eases both endpoints. Total travel is 2.30 s out, 2.55 s back.
   const last=opening;
   if(last!==target&&dt>0){
    const speed=target?1/2.12:-1/2.37,drag=.18;
    const change=(speed-velocity)*(1-Math.exp(-dt/drag));
    opening=max(0,min(1,last+speed*dt-drag*change));
    velocity=opening===0||opening===1?0:velocity+change
   }else if(last===target)velocity=0;
   track?.update(Math.sign(opening-last),opening,a,d)
  }else{
   opening+=(target-opening)*(1-Math.exp(-max(0,dt)*(target?6.6:3.6)));
   if(abs(opening-target)<.0005)opening=target
  }
  poseEntry();
  inside.visible=built&&(opening>0||d>0&&abs(a)<4.8);
 }
 function free(x,z){
  if(closet&&x>=1.88){
   const u=abs(x-S),d=z-12;
   if(d<=-.48)return false;
   if(d<.46)return u<.36&&closetOpen>.89;
   return u<1.84&&d<3.31
  }
  const a=abs(-S-x),d=z-12;
  if(d<=-.48)return review&&a<2.921&&d>=-3.83;
  if(d<.42)return a<.187&&opening>.86;
  if(d<near+.318)return a<.416;
  if(hypot(a,d-C)<.69)return false;
  if(aisle)return a<1.768&&d<far-1.373;
  if(!glass){
   const xLocal=-S-x;
   // The new cupboard bridges a corner the old round-room check admitted.
   const along=(d-C-xLocal)*Math.SQRT1_2,normal=(C-d-xLocal)*Math.SQRT1_2;
   if(abs(along)<span*.5+.17&&normal>depth-.635)return false;
   if(hypot(xLocal+1.722,d-11.12)<.66||hypot(xLocal+2.43,d-10.64)<.579||
      hypot(xLocal-2.921,d-6.246)<.755||hypot(xLocal+1.53,d-4.8)<.684)return false
  }
  const b=abs(d-C);
  return max(a,b,a*.8660254+b*.5,b*.8660254+a*.5)<3.248||
   a<.69&&d<near+1.227
 }
 function submitLoops(x,z,add){
  const d=z-12;
  // Step across the actual oak threshold. Loading the gallery, pointing
  // at the sign, or just swinging the door open is outside the trigger.
  if(closet&&x>1.88&&x<6.2&&d>.25)return true;
  if(!built||!inside.visible||!films.length||d<.48||d>far||abs(x+S)>(d<near?.76:D))return false;
  const passage=d<near;
  if(passage&&camera.matrixWorld.elements[10]>=0)return true;
  for(const f of films){
   f.m.getWorldPosition(f.point);f.m.getWorldDirection(f.normal);
   add(f.m,f.id,f.point,f.normal,f.w,f.h,passage)
  }
  return true
 }
 // Use the same openings for prints and for frames left on either side
 // of the shelf or closet. The door needs to finish moving first.
 function clearSight(a,b){
  const dz=b.z-a.z,dx=b.x-a.x,dy=b.y-a.y;
  if(!dz)return a.z<12||(a.x>1.88)===(b.x>1.88);
  const low=a.z<b.z?a:b,high=low===a?b:a;
  if(high.z<12)return true;
  const cabinet=high.x>1.88;
  if(low.z>=12&&cabinet!==(low.x>1.88))return false;
  if(low.z<12){
   if(cabinet?(!closet||closetOpen<1):opening<1)return false;
   for(const z of [11.92,12,12.14]){
    const t=(z-a.z)/dz;
    if(t<0||t>1)continue;
    if(abs(a.x+dx*t-(cabinet?S:-S))>(cabinet?.72:.52)||a.y+dy*t>2.07)return false
   }
  }
  if(!cabinet&&low.z<12+near){
   for(const z of [max(12,low.z),min(12+near,high.z)]){
    if(abs(a.x+dx*(z-a.z)/dz+S)>.76)return false
   }
  }
  return true
 }
 function pick(ndc){
  if(!inside.visible||camera.position.z<15.855||abs(camera.position.x+S)>4.351)return null;
  cast.setFromCamera(ndc||centered,camera);cast.far=3.925;
  const hit=cast.intersectObjects(arts,false)[0];
  if(!hit||!clearSight(cast.ray.origin,hit.point))return null;
  return hit.object.userData.archive84
 }
 function solids(box){
  if(closet){
   box(S-.72,S+.72,2.08,4,11.92,12.27);
   for(const s of sides){
    const edge=S+s*2.29;
    box(edge-.077,edge+.077,0,3.82,12,16.36);
    box(S+1.46*s-.74,S+1.46*s+.74,0,3.82,12,12.14)
   }
   box(S-2.33,S+2.33,0,4,15.68,16.6)
  }
  const push=(x,y,z,w,h,d)=>box(-S-x-w/2,-S-x+w/2,y,y+h,12+z-d/2,12+z+d/2);
  for(const s of sides)push(s*.875,0,near/2,.23,2.85,near);
  push(0,2.071,0,1.12,.65,.25);
  if(aisle){
   for(const s of sides){
    push(s*2.76,0,C,.18,3,8.28);push(s*1.78,0,near,2.03,3,.16);
    push(s*2.391,0,C,.534,.74,8.12)
   }
   push(0,0,far,5.41,4,.18);return
  }
  if(!glass){
   push(-1.722,0,11.12,.744,2.188,.565);push(-2.43,0,10.64,.661,1.401,.517);
   push(-1.893,0,10.51,.584,.452,.406);push(-1.121,0,11.34,.487,.72,.375);
   // The cloth cuts across the old polygonal corners. Approximate the
   // oblique support with short overlapping blocks for loose framed art.
   for(let j=-9;j<=9;j++){
    const u=.202*j;
    push((-depth-u)*Math.SQRT1_2,0,C+(u-depth)*Math.SQRT1_2,.247,2.75,.247)
   }
  }
  for(let i=0;i<12;i++){
   const a=i*PI/6;
   for(let j=-5;j<=5;j++){
    const u=j*.201;
    if(i===6&&abs(u)<.8)continue;
    push((D+.07)*sin(a)+u*cos(a),0,C+(D+.07)*cos(a)-u*sin(a),.239,4.1,.239)
   }
  }

 }
 return {root,tick,free,pick,clearSight,solids,submitLoops,cycleEntry,
  illumination:{lamps,count,scheme},
  get entry(){return entry},
  get closetVisible(){return closetRoom.visible&&closet},
  get inCloset(){return closet&&camera.position.z>12.28&&abs(camera.position.x-S)<2.2},
  year:id=>labels.find(row=>row[0]===id)?.[2]||'',get ready(){return built},get visible(){return inside.visible}}
}
