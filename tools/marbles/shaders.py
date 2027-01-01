# Edits to the sphere room's shaders, lifted from the marbles' own patch.py (Rev 24). Run by tools/make-marbles.py
cut('  /* three copies of the film','  const org=new W','')
cut('  /* ----- film ----- */','  const VERT=','''FILMBLOCK''')
s=s.replace('FILMBLOCK',room+r'''  const SOFT=.22,HAL=.16;let fov=0,peek=0;
  const ZERO={value:null};
  const U={map:ZERO,rest:{value:null},prev:{value:null},sw:{value:1},src:{value:new W(0,-.12,-1).normalize()},fade:{value:0},center:{value:center},lit:{value:0},org:{value:org}},NIGHT={value:0};Object.assign(U,{live:{value:0},pc:{value:null},nx:{value:null},nxm:{value:0},pch:{value:null},pcm:{value:0},nxh:{value:null},nxk:{value:0},lk:{value:.85},nlk:{value:.85},ok:{value:0},grain:{value:null},goff:{value:new Se},gnorm:{value:1},expo:{value:1}});
  /* prev = what the sphere showed before, rest = the next film's still, map = the film. `sw` runs the flood from src round to the back */
  const FILM=`uniform sampler2D map;uniform sampler2D rest;uniform sampler2D prev;uniform float fade;uniform float sw;uniform vec3 src;
vec4 smp(sampler2D t,vec2 uv){vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+0.5);dy.x-=floor(dy.x+0.5);return texture2DGradEXT(t,uv,dx,dy);}
/* the next film fills the sphere like water: everything under the level is new */
vec2 flood(vec2 uv){if(sw>=1.0)return vec2(1.0,0.0);float y=1.7+8.4*sin((uv.y-0.5)*3.141592654),e=sw*sw*(3.0-2.0*sw)*10.4-0.1;float k=(e-y)/0.05;return vec2(smoothstep(-1.0,1.0,k),0.5*exp(-k*k*0.5));}
uniform sampler2D pc;uniform float live;uniform sampler2D nx;uniform float nxm;uniform sampler2D pch;uniform float pcm;uniform sampler2D nxh;uniform float nxk;uniform float lk;uniform float nlk;
float hl(sampler2D t,float l){return max(l+log2(float(textureSize(t,0).x)/3840.0),0.0);}
vec3 film(vec2 uv){vec2 k=flood(uv);vec3 b=live<1.0?smp(rest,uv).rgb:vec3(0.0);if(live>0.0){vec3 p=pcm<1.0?smp(pc,uv).rgb:vec3(0.0);if(pcm>0.0)p=mix(p,smp(pch,uv).rgb,pcm);b=mix(b,p*lk,live);}if(fade>0.0)b=mix(b,smp(map,uv).rgb,fade);if(nxm>0.0){vec3 p=smp(nx,uv).rgb;if(nxk>0.0)p=mix(p,smp(nxh,uv).rgb,nxk);b=mix(b,p*nlk,nxm);}
  if(k.x<1.0)b=mix(smp(prev,uv).rgb,b,k.x);return b+vec3(0.8,0.9,1.0)*k.y*0.35;}
vec3 filmL(vec2 uv,float l){float z=l+log2(float(textureSize(rest,0).x)/3840.0);vec2 k=flood(uv);vec3 b=live<1.0?texture2DLodEXT(rest,uv,z).rgb:vec3(0.0);if(live>0.0){vec3 p=pcm<1.0?texture2DLodEXT(pc,uv,max(l-1.2,0.0)).rgb:vec3(0.0);if(pcm>0.0)p=mix(p,texture2DLodEXT(pch,uv,hl(pch,l)).rgb,pcm);b=mix(b,p*lk,live);}if(fade>0.0)b=mix(b,texture2DLodEXT(map,uv,l+log2(float(textureSize(map,0).x)/3840.0)).rgb,fade);if(nxm>0.0){vec3 p=texture2DLodEXT(nx,uv,max(l-1.2,0.0)).rgb;if(nxk>0.0)p=mix(p,texture2DLodEXT(nxh,uv,hl(nxh,l)).rgb,nxk);b=mix(b,p*nlk,nxm);}
  if(k.x<1.0)b=mix(texture2DLodEXT(prev,uv,z).rgb,b,k.x);return b;}
`;
  /* Orson Welles VR, the finished look (claude/orson-look-for-4.0.md). f is the film here; b1, b2, b3 are blurs of 1.3, 2.1 and 3 levels of a
     3840-wide film, h45 and h65 of 4.5 and 6.5. Softened 2015 edges, a touch of sharpness, smoothed 8-bit darks, halation, exposure flicker,
     the S-curve and soft shoulder, and the 35mm scan twice: none in pure black, most in the middle greys, a quarter more in the whites */
  const OLOOK=`uniform sampler2D grain;uniform vec2 goff;uniform float gnorm;uniform float expo;
vec3 olook(vec3 f,vec3 b1,vec3 b2,vec3 b3,vec3 h45,vec3 h65,vec2 uv){float L0=dot(f,vec3(0.333));
  float ed=smoothstep(0.04,0.16,max(abs(L0-dot(b1,vec3(0.333))),0.7*abs(L0-dot(b2,vec3(0.333)))));f=mix(f,mix(b1,b2,0.45),ed*0.8);
  f+=(f-b1)*0.3*(1.0-ed)*smoothstep(0.07,0.22,L0);
  float k=1.0-smoothstep(1.6/255.0,3.2/255.0,abs(L0-dot(b3,vec3(0.333))));f=mix(f,b3,k*(1.0-smoothstep(0.10,0.25,L0)));
  f+=max(h45-0.5,0.0)*0.7+max(h65-0.4,0.0)*0.75;
  f*=expo;f=mix(f,f*f*(3.0-2.0*f),0.22);f=mix(f,0.8+0.2*(1.0-exp(-(f-0.8)/0.2)),step(0.8,f));
  float L=dot(f,vec3(0.299,0.587,0.114));
  float g=(texture2D(grain,uv*vec2(7.5,3.75)+goff).r-0.5)*gnorm,g2=(texture2D(grain,uv*vec2(3.125,1.5625)+goff.yx).r-0.5)*gnorm;
  f+=(g*0.7+g2*0.6)*0.15*(1.0+0.25*smoothstep(0.45,0.8,L))*smoothstep(0.01,0.07,L)*(0.85+0.8*sin(3.1416*clamp(L,0.0,1.0)));
  return max(f,vec3(0.0));}
`;
''')
one('U={map:ZERO','U={map:{value:null}');one("  const ZERO={value:null};\n","")
one('uniform vec3 org;varying vec3 vWorld;varying vec3 vNormal;\\n#define','uniform vec3 org;uniform vec3 acc;varying vec3 vWorld;varying vec3 vNormal;\\n#define')
one('uniforms:Object.assign({org:U.org},uni)','uniforms:Object.assign({org:U.org,acc:{value:RED}},uni)')
one('map:U.map,rest:U.rest,fade:U.fade','map:U.map,rest:U.rest,prev:U.prev,sw:U.sw,src:U.src,live:U.live,pc:U.pc,fade:U.fade',3)
one('new pt({uniforms:{map:U.map','new pt({uniforms:{acc:{value:RED},map:U.map')
one('fragmentShader:FILM+"uniform float lit;','fragmentShader:"uniform vec3 acc;\\n"+FILM+"uniform float lit;')
one('vec3(0.36,0.085,0.09),night)','acc*1.27,night)')
one('+0.012+fill)','+0.012+fill*FILLK)');s=s.replace('*FILLK','')
# each world lights the room its own way. hk is Orson's house lights, copied from his finished room (/magnificent-vr/): dark rails,
# a small neutral lamp at the foot of each post, spilling on the posts, the deck's edge and the walkway
one('RED=new W(.282,.069,.074);','RED=new W(.282,.069,.074),HK={value:0};')
one('#define CAM (cameraPosition-org)\\n";','#define CAM (cameraPosition-org)\\n"+`uniform float hk;\nfloat house(vec3 p){float hw=${(WALK_W*.5+.03).toFixed(3)},rr=${(DECK-.06).toFixed(3)},ga=asin((hw+.02)/rr),arc=6.283185-2.*ga,st=arc/floor(arc*rr/1.6+.5),t=mod(atan(p.z,p.x)-1.570796-ga+6.283185,6.283185),a=1.570796+ga+st*clamp(floor(t/st+.5),0.,floor(arc*rr/1.6+.5));\n  float q=length(vec3(p.xz-vec2(cos(a),sin(a))*rr,p.y*.42)),s=${(CUT-.3-DECK+.02).toFixed(3)},n=floor(s/1.4+.5),k=clamp(floor((p.z-rr-.04)/(s/n)+.5),0.,n-1.);\n  q=min(q,length(vec3(p.xz-vec2(sign(p.x)*hw,rr+.04+s/n*k),p.y*.42)));return .058/(q*q+.040)*smoothstep(1.7,.2,q);}\n`;')
one('acc:{value:RED}},uni)','acc:{value:RED},hk:HK},uni)')
one('acc*1.27,night)*shade;','acc*1.27,night)*shade;\n  if(hk>0.0&&fill<0.5){col=vec3(dot(col,vec3(0.3333)));col+=(dot(albedo,vec3(0.3333))*1.7+.07)*acc*2.6*min(house(vWorld)+.12,.62)*hk;}')
one('lamp:flat(RED)}','lamp:mat(`void main(){vec3 col=acc*mix(1.0,0.36,hk);${OUT("1.0")}}`)}')
one('  vec3 col=vec3(0.10,0.105,0.115)+ambient*0.3;','  vec3 col=mix(vec3(0.10,0.105,0.115),vec3(0.075),hk)+ambient*0.3+acc*1.25*min(house(vWorld),.8)*hk;')
one('col+=lamp*0.8*line(rad-','col+=lamp*mix(0.8,0.324,hk)*line(rad-')
one('  float a=max(GLASS,clamp(rl+mk*0.5,0.0,1.0));','  float hs=min(house(vWorld),.9)*hk;col+=lamp*1.15*hs;\n  float a=max(mix(0.34,0.12,hk),clamp(rl+mk*0.5+hs*.9*min(lamp.x*2.,1.),0.0,1.0));')
one('    box("white",0,.46,CONSOLE_Z,.1,.92,.1);\n    box("white",0,.98,CONSOLE_Z,.5,.05,.34,.6);\n    box("lamp",0,.955,CONSOLE_Z+.02,.52,.012,.36,.6);','    box("white",0,.465,CONSOLE_Z,.1,.93,.1);')
# the sphere itself never blends: the marble carries the new picture. Reflections and the room's ambient light do, so nothing jumps
one('live:U.live,pc:U.pc,fade:U.fade,center:U.center,lit:U.lit,env:{value:null}','live:U.live,pc:U.pc,nx:U.nx,nxm:{value:0},fade:U.fade,center:U.center,lit:U.lit,env:{value:null}')
one('live:U.live,pc:U.pc,fade:U.fade','live:U.live,pc:U.pc,nx:U.nx,nxm:U.nxm,fade:U.fade',2)
assert s.count('live:U.live,pc:U.pc,')==3;s=s.replace('live:U.live,pc:U.pc,','live:U.live,pc:U.pc,pch:U.pch,pcm:U.pcm,nxh:U.nxh,nxk:U.nxk,lk:U.lk,nlk:U.nlk,')
# the sphere takes Orson's look when it is his world
one('const screen=new nt(new Vt(R,72,48),mat(FILM+`uniform vec3 center;','const screen=new nt(new Vt(R,72,48),mat(FILM+OLOOK+`uniform float ok;uniform vec3 center;')
one('  vec3 f=mix(film(uv),filmL(uv,2.2),SOFT);','  vec3 f;if(ok>0.5)f=olook(film(uv),filmL(uv,1.3),filmL(uv,2.1),filmL(uv,3.0),filmL(uv,4.5),filmL(uv,6.5),uv);else{f=mix(film(uv),filmL(uv,2.2),SOFT);')
one('  f=1.0-(1.0-f)*(1.0-glow*vec3(1.0,0.8,0.72)*HAL);','  f=1.0-(1.0-f)*(1.0-glow*vec3(1.0,0.8,0.72)*HAL);}')
one('fade:U.fade,center:U.center,lit:U.lit,env:{value:null}},{side:1}','fade:U.fade,center:U.center,lit:U.lit,ok:U.ok,grain:U.grain,goff:U.goff,gnorm:U.gnorm,expo:U.expo,env:{value:null}},{side:1}')
