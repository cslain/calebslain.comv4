// The long stairs from the 4.0 train basement down to the Sapporo platform (Slain 00:32: "attach the basement to the subway ...
// LONG stairs down ... make the entrance imaginative and epic ... 3 to 10 variations"). Five entrances, chosen with ?v=0..4 or keys 1-5.
// The passage opens through the platform's north end wall (z 21) and climbs 12.6 m over 72 steps to a top landing; the visitor
// arrives at the top from the basement and walks down. Everything draws with one shader that writes packRGB, like the station.
import GMETA from './glyphs/glyphs.js';

export const NAMES=['Torii descent','The iris','Cathedral of strip light','Lantern rain','Constellation stair'];
export const P={xa:-.72,xb:1.12,x0:-1,x1:1.4,cx:.2,zW:21.02,zL:23,rise:.175,going:.3,n:72};
P.zS=P.zL+P.n*P.going;P.yTop=P.n*P.rise;P.zEnd=P.zS+5;
// where the eye stands: flat at both ends, a ramp over the steps (the page eases the eye onto it)
export function floorY(z){return z<=P.zL?0:z>=P.zS?P.yTop:Math.min(P.yTop,(z-P.zL)/P.going*P.rise+P.rise*.5)}

const SETS=['siddham','tangut','grantha','egyptian','luwian','nushu','medefaidrin','orkhon','szekely','kikakui','bamum','ogham','signwriting','kanji','hentaigana','soyombo','glagolitic','brahmi','cuneiform','sharada','devanagari'];
const TAU=Math.PI*2;
function gearPath(r,teeth,h=2.6){const p=new Path2D();for(let i=0;i<=teeth*2;i++){const a=i/(teeth*2)*TAU,rr=i%2?r:r-h,a2=a+TAU/(teeth*4);p[i?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr);p.lineTo(Math.cos(a2)*rr,Math.sin(a2)*rr)}p.closePath();return p}

// one 2048 canvas: top half a tiling glyph constellation, then a band of glyphs for the iris rings, then the hanging sign's lettering
async function paintSheet(){
 const img=await new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src='glyphs/atlas.webp'});
 const c=document.createElement('canvas');c.width=c.height=2048;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,2048,2048);
 let seed=2026;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const glyph=(set,i,cx,cy,s)=>{const m=GMETA.sets[set];if(!img||!m)return;const j=m.start+((i%m.count)+m.count)%m.count,C=GMETA.cell;x.drawImage(img,(j%GMETA.cols)*C,Math.floor(j/GMETA.cols)*C,C,C,cx-s/2,cy-s/2,s,s)};
 x.strokeStyle=x.fillStyle='#fff';x.lineCap='round';
 // A: constellation, 2048 x 1024, wraps left to right
 const stars=[];for(let k=0;k<520;k++)stars.push([rnd()*2048,20+rnd()*984,k]);
 x.globalAlpha=.45;x.lineWidth=2;x.beginPath();
 for(const [a,b] of stars){let best=null,bd=1e9;for(const [c2,d2] of stars){const dd=(a-c2)**2+(b-d2)**2;if(dd>1&&dd<bd){bd=dd;best=[c2,d2]}}if(best&&bd<16000){x.moveTo(a,b);x.lineTo(best[0],best[1])}}x.stroke();
 x.globalAlpha=1;for(const [a,b,k] of stars){const s=22+(k%4)*12;for(const o of [-2048,0,2048])glyph(SETS[k%SETS.length],k*7,a+o,b,s)}
 for(let k=0;k<7;k++){const cx=150+k*290+rnd()*80,cy=180+rnd()*660,r=60+rnd()*70;
  for(const o of [-2048,0,2048]){x.save();x.translate(cx+o,cy);x.lineWidth=5;x.stroke(gearPath(r,Math.round(TAU*r/16),7));x.globalAlpha=.7;x.lineWidth=3;x.beginPath();x.arc(0,0,r*.6,0,TAU);x.stroke();x.globalAlpha=1;
   const n=Math.round(r*.22);for(let q=0;q<n;q++){x.save();x.rotate(q/n*TAU);glyph(SETS[(q+k)%SETS.length],q+k*11,0,-r*.8,r*.3);x.restore()}x.restore()}}
 // B: glyph band, 2048 x 512: rails and one row of large glyphs
 x.save();x.translate(0,1024);x.fillStyle='#000';x.fillRect(0,0,2048,512);x.lineWidth=10;x.beginPath();x.moveTo(0,40);x.lineTo(2048,40);x.moveTo(0,472);x.lineTo(2048,472);x.stroke();
 x.setLineDash([18,22]);x.lineWidth=5;x.beginPath();x.moveTo(0,90);x.lineTo(2048,90);x.moveTo(0,422);x.lineTo(2048,422);x.stroke();x.setLineDash([]);
 for(let k=0;k<16;k++)glyph(SETS[(k*5)%SETS.length],k*13+3,64+k*128,256,220);x.restore();
 // C: the hanging sign's lettering, 2048 x 512
 x.save();x.translate(0,1536);x.fillStyle='#000';x.fillRect(0,0,2048,512);x.fillStyle='#fff';x.textAlign='center';
 x.font='900 250px Arial,"Hiragino Kaku Gothic ProN","Noto Sans CJK JP",sans-serif';x.fillText('地下鉄',560,300);
 x.font='bold 150px Arial,sans-serif';x.fillText('SAPPORO',1420,240);x.font='bold 84px Arial,sans-serif';x.fillText('N 06 · PLATFORM 1',1420,370);
 x.lineWidth=26;x.beginPath();x.moveTo(1010,90);x.lineTo(1010,430);x.moveTo(930,350);x.lineTo(1010,440);x.lineTo(1090,350);x.stroke();x.restore();
 return c}

const VS=`attribute float kind;varying vec3 p,n;varying vec2 v;varying float k;
void main(){k=kind;v=uv;n=normal;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS=`uniform float t,uV,uNose,uHz;uniform vec3 uAlb;uniform sampler2D uTex;
varying vec3 p,n;varying vec2 v;varying float k;
const vec3 green=vec3(30.,234.,140.)/255.;const vec3 mint=green*green,cold=vec3(.54,.8,.84),lamp=vec3(1.,.88,.66),RED=vec3(1.,.06,.025);
float hash(vec2 q){vec3 a=fract(q.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec4 packRGB(vec3 x){return vec4(sqrt(max(x,vec3(0.)))*.5,1.);}
float fy(float z){return z<=${P.zL.toFixed(3)}?0.:min(${P.yTop.toFixed(3)},(z-${P.zL.toFixed(3)})/${P.going}*${P.rise});}
vec3 lights(vec3 q){
 vec3 L=vec3(.006,.009,.011);
 if(uV<.5){float g=floor((q.z-21.75)/1.5+.5);
  for(int j=-1;j<=1;j++){float zg=21.75+(g+float(j))*1.5,y0=fy(zg);
   for(int s=0;s<2;s++){vec3 d=q-vec3(s==0?-1.02:1.42,y0+1.55,zg);L+=lamp*.6/(1.+8.*dot(d,d));}
   vec3 d2=q-vec3(.2,y0+2.86,zg);L+=mint*.35/(1.+10.*dot(d2,d2));}}
 else if(uV<1.5){float g=floor(q.z/1.2+.5);
  for(int j=-1;j<=1;j++){float zr=(g+float(j))*1.2;vec2 c=vec2(.2,fy(zr)+1.4);vec2 dd=vec2(length(q.xy-c)-1.95,q.z-zr);L+=mint*.55/(1.+18.*dot(dd,dd));}
  L+=mint*.05;}
 else if(uV<2.5){float top=${(P.yTop+10).toFixed(2)};
  for(int s=0;s<4;s++){float xs=-6.+float(s)*4.13;vec2 d=vec2(q.x-xs,q.y-top);L+=cold*2.4/(1.+.25*dot(d,d));}
  float g=floor((q.z-23.)/4.+.5);for(int j=-1;j<=1;j++){float zc=23.+(g+float(j))*4.;for(int s=0;s<2;s++){vec3 d=q-vec3(s==0?-3.9:4.3,fy(zc)+2.6,zc);L+=lamp*.9/(1.+1.2*dot(d,d));}}}
 else if(uV<3.5){float g=floor((q.z-21.6)/1.1+.5);
  for(int j=-2;j<=2;j++){float i=g+float(j),zl=21.6+i*1.1,m=mod(i,3.);if(i<0.)continue;
   vec3 c=vec3(m<.5?-.92:m<1.5?1.32:.2,fy(zl)+(m>1.5?2.7:1.95)+.35*mod(i*7.,5.)/4.,zl);vec3 d=q-c;L+=RED*.8/(1.+7.*dot(d,d));}}
 else L+=mint*.035;
 return L;}
void main(){
 vec3 eye=cameraPosition,D=p-eye;float len=length(D);D/=len;
 if(eye.y<0.&&p.y<0.)discard;
 vec3 N0=normalize(n),N=faceforward(N0,D,N0);
 float id=floor(k+.5);vec3 L=lights(p+N*.06),C;
 if(id==0.){float g=hash(floor(p.xz*3.+p.y*5.)),gr=hash(floor(p.zy*61.+p.x*40.));C=L*uAlb*(.75+.35*g)*(.85+.3*gr)*(.55+.45*abs(N.y));
  if(uV>2.5&&uV<3.5){float fres=pow(1.-abs(dot(N,D)),3.);
   if(abs(N.x)>.5){float row=floor(p.y/.29),bz=(p.z+mod(row,2.)*.3)/.6;vec2 b=vec2(fract(bz),fract(p.y/.29));float seam=smoothstep(.0,.035,min(min(b.x,1.-b.x)*.6,min(b.y,1.-b.y)*.29));
    float bh=hash(vec2(floor(bz),row)),streak=.5+.5*sin(p.z*37.+hash(vec2(floor(p.z*9.),1.))*6.)*sin(p.y*3.-t*2.);
    C=L*uAlb*(.6+.55*bh)*(.4+.6*seam)*(.85+.3*gr)+L*(.12+.18*streak)*fres*seam;}
   else if(N.y>.7){vec2 w=p.xz*3.5,cl=floor(w);float ph=fract(t*.9+hash(cl)),rr=length(fract(w)-.5-(vec2(hash(cl+7.),hash(cl+3.))-.5)*.4);
    float ring=smoothstep(.05,0.,abs(rr-ph*.42))*(1.-ph)*step(.35,hash(cl+11.)),pud=smoothstep(.45,.7,hash(floor(p.xz*1.7))*.6+gr*.4);
    C=C*(1.-.35*pud)+L*(.1+.5*pud)*(.25+.75*fres)+L*ring*.9;}}}
 else if(id==1.)C=mint*2.3*uNose;
 else if(id==2.)C=lamp*4.5;
 else if(id==3.){float m;
  if(uV>.5&&uV<1.5){float s=p.z/1.2,r=floor(s),f=fract(s),u=fract(v.x*5.+t*.02*(mod(r,2.)*2.-1.));
   m=f<.24?texture2D(uTex,vec2(u,.5-.25*(f/.24))).r*1.25:texture2D(uTex,vec2(fract(v.x*3.),.5+.5*fract(p.z/9.))).r*.22;}
  else{vec2 w=abs(N.x)>.5?p.zy:p.zx;m=texture2D(uTex,vec2(fract(w.x/7.5),.5+.5*fract(w.y/7.5))).r;}
  C=mint*2.*m*(.8+.2*sin(t*1.3+p.z*.4))+L*.04;}
 else if(id==4.){C=L*vec3(.62,.07,.035)*1.6+lamp*.03*pow(1.-abs(dot(N,D)),3.);}
 else if(id==5.){float rib=smoothstep(.88,1.,abs(cos(v.y*3.1416*22.))),core=1.-abs(v.y-.5)*1.3;C=vec3(1.05,.045,.018)*(.3+.75*core)*(1.-.5*rib)*(.9+.1*sin(t*2.3+p.z*3.)+.05*sin(t*7.1+p.z));}
 else if(id==6.)C=cold*3.2;
 else if(id==7.){float m=texture2D(uTex,vec2(v.x,.25*v.y)).r;vec2 r=v-.5;C=mix(mint*1.5*(.25+1.3*exp(-dot(r*vec2(2.4,3.),r*vec2(2.4,3.)))),vec3(.0006,.0015,.001),m);}
 else if(id==8.)C=vec3(.0004,.0007,.0006);
 else if(id==9.)C=mint*3.4;
 else if(id==10.)C=L*.05+L*.6*pow(1.-abs(dot(N,D)),4.);
 else if(id==11.){float gr=.7+.3*sin(p.z*40.+sin(p.y*9.)*3.+p.x*30.);C=L*vec3(.3,.15,.08)*gr+L*.15*pow(1.-abs(dot(N,D)),3.);}
 else C=L*.09+L*.3*pow(1.-abs(dot(N,D)),3.);
 float haze=1.-exp(-.0011*uHz*len*len);
 vec3 m=eye+D*min(len,6.);vec3 fog=lights(m)*.09*uHz*min(len,9.)/9.;
 vec3 mist=vec3(.027,.063,.066)*(.32+.68*smoothstep(0.,36.,len));
 gl_FragColor=packRGB(mix(C,mist,haze)+fog);}`;

export async function deep(T,room,time){
 const sheet=await paintSheet(),tex=new T.CanvasTexture(sheet);tex.wrapS=T.RepeatWrapping;tex.anisotropy=8;
 const U={t:time,uV:{value:0},uNose:{value:1},uHz:{value:1},uAlb:{value:new T.Color(.2,.2,.2)},uTex:{value:tex}};
 const mat=new T.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,side:T.DoubleSide});
 const rainMat=new T.ShaderMaterial({uniforms:{t:time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform float t;attribute vec4 drop;varying float a;
   float fy(float z){return z<=${P.zL.toFixed(3)}?0.:min(${P.yTop.toFixed(3)},(z-${P.zL.toFixed(3)})/${P.going}*${P.rise});}
   void main(){float h=fract(drop.y-t*drop.w)*7.;vec3 q=vec3(drop.x,fy(drop.z)+h+position.y*.42,drop.z);a=smoothstep(0.,.8,h)*smoothstep(7.,5.5,h);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
  fragmentShader:`varying float a;void main(){gl_FragColor=vec4(vec3(.09,.05,.05)*a,1.);}`});
 const group=new T.Group();room.add(group);
 let acc;const reset=()=>acc={position:[],normal:[],uv:[],kind:[]};reset();
 const add=(g,k)=>{g=g.index?g.toNonIndexed():g;const a=g.attributes;for(const nm of ['position','normal','uv']){const src=a[nm].array;for(let i=0;i<src.length;i++)acc[nm].push(src[i])}for(let i=0;i<a.position.count;i++)acc.kind.push(k);g.dispose()};
 const box=(k,x,y,z,w,h,d)=>add(new T.BoxGeometry(w,h,d).translate(x,y,z),k);
 const beam=(k,x,ya,za,yb,zb,w,h)=>{const L=Math.hypot(yb-ya,zb-za);add(new T.BoxGeometry(w,h,L).rotateX(-Math.atan2(yb-ya,zb-za)).translate(x,(ya+yb)/2,(za+zb)/2),k)};
 const quad=(k,a,b,c,d,us=1,vs=1)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([a,b,c,a,c,d].flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,us,0,us,vs,0,0,us,vs,0,vs],2));g.computeVertexNormals();add(g,k)};
 const SEG=[[P.zW,0,P.zL,0],[P.zL,0,P.zS,P.yTop],[P.zS,P.yTop,P.zEnd,P.yTop]];
 const wall=(k,X,lo,hi)=>{for(const [za,ya,zb,yb] of SEG)quad(k,[X,ya+lo,za],[X,yb+lo,zb],[X,yb+hi,zb],[X,ya+hi,za])};
 const ceil=(k,xa,xb,h)=>{for(const [za,ya,zb,yb] of SEG)quad(k,[xa,ya+h,za],[xb,ya+h,za],[xb,yb+h,zb],[xa,yb+h,zb])};
 const stairs=(k,xa,xb)=>{const w=xb-xa,cx=(xa+xb)/2;box(k,cx,-.05,(P.zW+P.zL)/2,w,.1,P.zL-P.zW);
  for(let i=0;i<P.n;i++){const z0=P.zL+i*P.going,y=(i+1)*P.rise;box(k,cx,y-.2,z0+P.going/2,w,.4,P.going);box(1,P.cx,y-.007,z0+.014,P.x1-P.x0-.06,.014,.028)}
  box(k,cx,P.yTop-.2,(P.zS+P.zEnd)/2,w,.4,P.zEnd-P.zS)};
 // the way back up: a doorway at the top landing's far end, outlined in neon
 const topDoor=(kw,xa,xb,h)=>{const z=P.zEnd,y=P.yTop;quad(kw,[xa,y-.5,z],[xb,y-.5,z],[xb,y+h,z],[xa,y+h,z]);quad(8,[P.cx-.55,y,z-.01],[P.cx+.55,y,z-.01],[P.cx+.55,y+2.2,z-.01],[P.cx-.55,y+2.2,z-.01]);
  box(9,P.cx-.58,y+1.1,z-.02,.03,2.26,.02);box(9,P.cx+.58,y+1.1,z-.02,.03,2.26,.02);box(9,P.cx,y+2.24,z-.02,1.19,.03,.02)};
 const flush=(m=mat)=>{const g=new T.BufferGeometry();for(const nm in acc)g.setAttribute(nm,new T.Float32BufferAttribute(acc[nm],nm==='kind'?1:nm==='uv'?2:3));reset();const me=new T.Mesh(g,m);me.raycast=()=>{};me.frustumCulled=false;group.add(me);return me};
 const fyJ=z=>floorY(z)-P.rise*.5*(z>P.zL&&z<P.zS);

 const BUILD=[
 // 0 Torii descent: a vermilion gate every 1.5 m all the way down, lanterns on every post, a green tube under each lintel
 ()=>{const xa=-1.45,xb=1.85;U.uAlb.value.setRGB(.34,.27,.22);U.uNose.value=.55;U.uHz.value=1.1;
  stairs(0,xa,xb);wall(0,xa,-.5,3.7);wall(0,xb,-.5,3.7);ceil(0,xa,xb,3.7);topDoor(0,xa,xb,3.7);
  for(let zg=21.75;zg<P.zEnd-.6;zg+=1.5){const y=fyJ(zg);
   for(const x of [-1.02,1.42]){add(new T.CylinderGeometry(.085,.1,2.95,14).translate(x,y+1.47,zg),4);box(8,x,y+.06,zg,.24,.12,.24);box(2,x+(x<0?.11:-.11),y+1.55,zg,.07,.2,.1)}
   box(4,P.cx,y+3.02,zg,3.25,.15,.24);box(8,P.cx,y+3.12,zg,3.4,.06,.28);box(4,P.cx,y+2.55,zg,2.9,.11,.12);box(4,P.cx,y+2.78,zg,.12,.36,.1);box(9,P.cx,y+2.935,zg,2.5,.012,.03)}
  flush()},
 // 1 The iris: a glyph-lined tube bored down the slope, its rings turning in opposite directions; at its mouth an iris drawn back into a neon frame
 ()=>{const R=1.95,H=1.4;U.uAlb.value.setRGB(.16,.17,.18);U.uNose.value=1.2;U.uHz.value=.8;
  stairs(0,P.x0,P.x1);
  const Ls=Math.hypot(P.yTop,P.zS-P.zL),th=Math.atan2(P.zS-P.zL,P.yTop);
  add(new T.CylinderGeometry(R,R,Ls+2.2,56,1,true).rotateX(th).translate(P.cx,P.yTop/2+H,(P.zL+P.zS)/2),3);
  add(new T.CylinderGeometry(R,R,P.zL-P.zW+1.2,56,1,true).rotateX(Math.PI/2).translate(P.cx,H,(P.zW+P.zL)/2+.6),3);
  add(new T.CylinderGeometry(R,R,P.zEnd-P.zS+1.2,56,1,true).rotateX(Math.PI/2).translate(P.cx,P.yTop+H,(P.zS+P.zEnd)/2-.6),3);
  for(let z=21.6;z<P.zEnd;z+=4.8)add(new T.TorusGeometry(R-.02,.022,6,72).translate(P.cx,fyJ(z)+H,z),9);
  // the iris at the mouth: twelve blades folded back into the rim
  for(let b=0;b<12;b++){const a=b/12*TAU,g=new T.PlaneGeometry(.34,.03).translate(.17,0,0).rotateZ(.5).translate(R-.33,0,0).rotateZ(a).translate(P.cx,H,21.25);add(g,9)}
  add(new T.RingGeometry(R-.33,R,72).translate(P.cx,H,21.22),8);add(new T.TorusGeometry(R-.33,.016,6,72).translate(P.cx,H,21.2),9);
  quad(8,[P.cx-R,P.yTop-.5,P.zEnd],[P.cx+R,P.yTop-.5,P.zEnd],[P.cx+R,P.yTop+H+R,P.zEnd],[P.cx-R,P.yTop+H+R,P.zEnd]);topDoor(8,P.cx-.6,P.cx+.6,2.3);
  flush()},
 // 2 Cathedral of strip light: the stair is a bridge down through a hall of columns, cold strips far overhead, the station sign hung on wires mid-flight
 ()=>{const top=P.yTop+10,X0=-8,X1=8.4;U.uAlb.value.setRGB(.34,.36,.37);U.uNose.value=.8;U.uHz.value=1.4;
  stairs(0,P.x0,P.x1);
  for(const x of [P.x0+.02,P.x1-.02]){for(const [za,ya,zb,yb] of SEG){beam(9,x,ya+1.02,za,yb+1.02,zb,.025,.025);beam(0,x,ya-.55,za,yb-.55,zb,.08,.5)}
   for(let z=P.zW+.4;z<P.zEnd;z+=1.6)box(0,x,fyJ(z)+.5,z,.03,1,.03)}
  quad(0,[X0,-6,21.2],[X1,-6,21.2],[X1,-6,P.zEnd+.4],[X0,-6,P.zEnd+.4],8,14);
  quad(0,[X0,-6,21.2],[X0,top,21.2],[X0,top,P.zEnd+.4],[X0,-6,P.zEnd+.4]);quad(0,[X1,-6,21.2],[X1,top,21.2],[X1,top,P.zEnd+.4],[X1,-6,P.zEnd+.4]);
  quad(0,[X0,top,21.2],[X1,top,21.2],[X1,top,P.zEnd+.4],[X0,top,P.zEnd+.4]);for(const [a,b,c,e] of [[X0,-1,-6,top],[1.4,X1,-6,top],[-1,1.4,2.6,top],[-1,1.4,-6,0]])quad(0,[a,c,21.15],[b,c,21.15],[b,e,21.15],[a,e,21.15]);
  quad(0,[X0,-6,P.zEnd+.4],[X1,-6,P.zEnd+.4],[X1,top,P.zEnd+.4],[X0,top,P.zEnd+.4]);
  for(let z=23;z<P.zEnd;z+=4)for(const x of [-4.6,5]){box(0,x,(top-6)/2,z,1.1,top+6,1.1);box(2,x+(x<0?.6:-.6),fyJ(z)+2.6,z,.06,.5,.16)}
  for(let s=0;s<4;s++)box(6,-6+s*4.13,top-.08,(21.2+P.zEnd)/2,.07,.05,P.zEnd-21.6);
  {const z=33.6,y=fyJ(z)+3.15;add(new T.PlaneGeometry(3.6,.9).translate(P.cx,y,z),7);box(0,P.cx,y,z-.03,3.66,.96,.04);for(const x of [-1.5,1.9])box(0,x,(y+top)/2,z,.012,top-y,.012)}
  quad(0,[P.x0,P.yTop-.4,P.zEnd],[P.x1,P.yTop-.4,P.zEnd],[P.x1,P.yTop+3,P.zEnd],[P.x0,P.yTop+3,P.zEnd]);topDoor(0,P.x0,P.x1,3);quad(0,[P.x0,P.yTop+3,P.zS],[P.x1,P.yTop+3,P.zS],[P.x1,P.yTop+3,P.zEnd],[P.x0,P.yTop+3,P.zEnd]);
  flush()},
 // 3 Lantern rain: a narrow open-roofed cut, paper lanterns hung at every height the whole way down, rain falling through the light
 ()=>{const xa=-1.25,xb=1.65;U.uAlb.value.setRGB(.26,.24,.23);U.uNose.value=.3;U.uHz.value=1.3;
  stairs(0,xa,xb);wall(0,xa,-.5,6);wall(0,xb,-.5,6);topDoor(0,xa,xb,6);
  for(const x of [xa,xb])for(const [za,ya,zb,yb] of SEG)beam(0,x,ya+6.06,za,yb+6.06,zb,.4,.12);
  for(const [za,ya,zb,yb] of SEG)beam(11,xb-.08,ya+.92,za,yb+.92,zb,.07,.05);
  for(let z=P.zW+.5;z<P.zEnd;z+=1.4)box(12,xb-.04,fyJ(z)+.87,z,.08,.025,.025);
  // a chochin: a ribbed paper barrel between two black lacquer rims, a cord up to its bracket or beam, a tassel below
  const prof=[];for(let j=0;j<=16;j++){const h=-.23+j/16*.46;prof.push(new T.Vector2(Math.max(.095,.185*Math.sqrt(Math.max(0,1-(h/.25)**2))),h))}
  const chochin=new T.LatheGeometry(prof,28);
  for(let i=0;21.6+i*1.1<P.zEnd-.4;i++){const zl=21.6+i*1.1,m=i%3,x=m===0?-.92:m===1?1.32:.2,y=fyJ(zl)+(m===2?2.7:1.95)+.35*((i*7)%5)/4;
   add(chochin.clone().translate(x,y,zl),5);
   for(const s of [1,-1]){add(new T.CylinderGeometry(.1,.1,.05,20).translate(x,y+s*.245,zl),10);add(new T.TorusGeometry(.098,.008,5,20).rotateX(Math.PI/2).translate(x,y+s*.22,zl),10)}
   box(10,x,y-.36,zl,.024,.16,.024);add(new T.SphereGeometry(.022,8,6).translate(x,y-.28,zl),10);
   if(m<2){const W=m===0?xa:xb,ya=y+.62;box(12,(W+x)/2,ya,zl,Math.abs(W-x)+.04,.03,.03);box(12,W+(m===0?.02:-.02),ya-.08,zl,.03,.26,.1);
    beam(12,(W+x)/2+(m===0?-.08:.08),ya-.2,zl-.0001,ya,zl+.0001,.02,.02);box(12,x,ya-.03,zl,.06,.06,.06);box(0,x,(y+.27+ya)/2,zl,.008,ya-y-.27,.008)}
   else{const yb=fyJ(zl)+4.6;box(11,P.cx,yb,zl,xb-xa+.5,.2,.16);box(11,P.cx,yb+.14,zl,xb-xa+.7,.08,.2);box(0,x,(y+.27+yb-.1)/2,zl,.008,yb-.1-y-.27,.008)}}
  flush();
  const N=1800,g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0],3));g.instanceCount=N;
  const d=new Float32Array(N*4);for(let i=0;i<N;i++){d[i*4]=xa+.05+Math.random()*(xb-xa-.1);d[i*4+1]=Math.random();d[i*4+2]=P.zW+Math.random()*(P.zEnd-P.zW);d[i*4+3]=.9+Math.random()*.5}
  g.setAttribute('drop',new T.InstancedBufferAttribute(d,4));const r=new T.LineSegments(g,rainMat);r.frustumCulled=false;r.raycast=()=>{};group.add(r)},
 // 4 Constellation stair: the door's neon canvas carried on round every surface, black glass and glyph stars, the nosings a runway of green
 ()=>{const xa=-1.3,xb=1.7;U.uAlb.value.setRGB(.05,.06,.06);U.uNose.value=1.7;U.uHz.value=.7;
  stairs(0,xa,xb);wall(3,xa,-.8,4);wall(3,xb,-.8,4);ceil(3,xa,xb,4);topDoor(3,xa,xb,4);
  for(const x of [xa+.03,xb-.03])for(const [za,ya,zb,yb] of SEG){beam(9,x,ya+.01,za,yb+.01,zb,.02,.02);beam(9,x,ya+3.98,za,yb+3.98,zb,.02,.02)}
  beam(9,P.cx,P.yTop+3.97,P.zS,P.yTop+3.97,P.zEnd,.012,.012);for(const [za,ya,zb,yb] of SEG)beam(9,P.cx,ya+3.97,za,yb+3.97,zb,.012,.012);
  flush()}];
 let cur=-1;
 function show(i){i=((i|0)%BUILD.length+BUILD.length)%BUILD.length;if(i===cur)return;cur=i;for(const o of [...group.children]){o.geometry.dispose();group.remove(o)}U.uV.value=i;BUILD[i]()}
 return {show,get v(){return cur}};
}
