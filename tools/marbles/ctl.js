  /* ----- marbles. The world you are in is one. The others rest on the podium. Lift one to your eye and you change places ----- */
  const DT={value:0},TUNE={size:40,lift:1.9,bend:1.19,air:1,glass:1,clock:34,rgrain:12};
  const UVV="uniform vec3 org;varying vec3 vWorld;varying vec3 vNormal;varying vec2 vUv2;void main(){vUv2=uv;vec4 w=modelMatrix*vec4(position,1.0);vWorld=w.xyz-org;vNormal=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}";
  const part=(par,geo,m,x,y,z)=>{const q=new nt(geo,m);q.position.set(x,y,z);q.frustumCulled=!1;par.add(q);return q};
  const NOI=`float h3(vec3 p){p=fract(p*vec3(0.1031,0.1030,0.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
  const SMP="vec4 smp(sampler2D t,vec2 uv){vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+0.5);dy.x-=floor(dy.x+0.5);return texture2DGradEXT(t,uv,dx,dy);}\nvec2 eq(vec3 d){return vec2(fract(0.5+atan(d.x,-d.z)/6.283185307),0.5+asin(clamp(d.y,-1.0,1.0))/3.141592654);}\n";
  /* a camera pointed into the film: p runs -1..1 across the picture, cam = yaw, pitch, half width, half height (as tangents) */
  const LENS="vec3 lens(vec2 p,vec4 c){vec3 d=normalize(vec3(p.x*c.z,p.y*c.w,-1.0));float a=cos(c.y),b=sin(c.y);d=vec3(d.x,a*d.y-b*d.z,b*d.y+a*d.z);a=cos(c.x);b=sin(c.x);return vec3(a*d.x-b*d.z,d.y,b*d.x+a*d.z);}\n";
  const STUDIO=`float panel(vec3 d,float az,float el,vec2 s){float a=atan(d.x,d.z)-az;a-=6.2831853*floor(a/6.2831853+0.5);float e=asin(clamp(d.y,-1.0,1.0))-el;vec2 q=abs(vec2(a*cos(el),e))/s;q=smoothstep(vec2(1.0),vec2(0.88),q);return q.x*q.y;}
vec3 studio(vec3 d){return vec3(1.0,0.97,0.92)*(panel(d,-0.80,0.45,vec2(0.09,0.50))+0.5*panel(d,-0.58,0.45,vec2(0.035,0.50)))*1.5+vec3(0.78,0.88,1.0)*panel(d,1.25,0.25,vec2(0.045,0.60))*0.9;}
`;
  const starMat=()=>mat(`uniform float a;varying vec2 vUv2;void main(){vec2 p=vUv2*2.0-1.0;float d=length(p);float g=exp(-d*d*90.0)*1.7+exp(-d*6.0)*0.22*smoothstep(1.0,0.4,d)+exp(-abs(p.x)*80.0)*exp(-abs(p.y)*4.0)*0.6*smoothstep(1.0,0.5,abs(p.y));vec3 col=vec3(1.0,0.98,0.95);${OUT("g*a")}}`,{a:{value:0}},{transparent:!0,depthWrite:!1});
  const star=()=>{const s=part(G,new Mt(1,1),starMat(),0,0,0);s.material.vertexShader=UVV;s.renderOrder=7;s.visible=!1;return s};
  /* the deck: level, at the old console's place. x runs right, +z is toward the visitor */
  const TOP=.99,CZ=CONSOLE_Z,BOWL={x:.150,z:CZ-.025,rs:.150,dep:.042,h:.045},RIMY=TOP+BOWL.h,BC=new W(BOWL.x,RIMY+BOWL.rs-BOWL.dep,BOWL.z),RIM=Math.sqrt(BOWL.rs*BOWL.rs-Math.pow(BOWL.rs-BOWL.dep,2));
  const KEY={x:-.198,z:CZ-.050,r:.040},BAR={x0:-.245,x1:.245,z:CZ+.092};
  const GT={value:0};/* the frame count of Orson's marble grain, 24 a second */
  const marb=KIT.map((k,i)=>{
    const u={film:{value:k.small},env:ENV,gc:{value:new W},seed:{value:i*3.7+1.3},rot:{value:new Matrix3},m:{value:0},hot:{value:0},gain:{value:k.id==="orson"?1.55:1.12},al:{value:1},dim:{value:1},bend:{value:1.19},radius:{value:.036},kind:{value:k.id==="marshall"?2:k.id==="orson"?1:0},ringc:{value:k.tint},filmh:{value:k.hi},fh:{value:0},roomc:{value:null},scr:{value:null},envn:{value:null},roomk:{value:0},scrk:{value:0},ok:{value:k.look?1:0},lk:{value:k.look?1:.85},boost:{value:k.look?2.5:1.55},grain:U.grain,goff:U.goff,gnorm:U.gnorm,expo:U.expo,gt:GT};
    const o=part(G,new Vt(1,96,64),mat(NOI+SMP+STUDIO+OLOOK+`uniform float ok;uniform float lk;uniform float boost;uniform float gt;uniform sampler2D film;uniform sampler2D env;uniform vec3 gc;uniform float seed;uniform mat3 rot;uniform float m;uniform float hot;uniform float gain;uniform float al;uniform float dim;uniform float bend;uniform float radius;uniform float kind;uniform vec3 ringc;uniform sampler2D filmh;uniform float fh;uniform samplerCube roomc;uniform sampler2D scr;uniform sampler2D envn;uniform float roomk;uniform float scrk;
/* the room as it was drawn aside (finished screen colour) back into this shader's working colour */
vec3 fs(vec2 uv){if(fh>=1.0)return smp(filmh,uv).rgb;vec3 a=smp(film,uv).rgb;return fh>0.0?mix(a,smp(filmh,uv).rgb,fh):a;}
/* a blur of l levels of a 3840-wide film, read the way the sphere reads it */
vec3 flo(vec2 uv,float l){vec3 b=texture2DLodEXT(filmh,uv,max(l+log2(float(textureSize(filmh,0).x)/3840.0),0.0)).rgb;return fh>=1.0?b:mix(texture2DLodEXT(film,uv,max(l-1.2,0.0)).rgb,b,fh);}
vec3 fl(vec2 uv,float l){vec3 a=texture2DLodEXT(film,uv,l).rgb;return fh>0.0?mix(a,texture2DLodEXT(filmh,uv,max(l+1.2+log2(float(textureSize(filmh,0).x)/3840.0),0.0)).rgb,fh):a;}
vec3 unroom(vec4 C){vec3 c=C.rgb/max(C.a,0.004);c=mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(0.04045,c));
  float pk=max(c.r,max(c.g,c.b));if(pk>0.76)c*=min(0.0576/max(1.0-pk,0.004)+0.52,4.0)/pk;
  float mn=min(c.r,min(c.g,c.b));c+=mn<0.04?sqrt(mn/6.25)-mn:0.04;return pow(max(c,vec3(0.0)),vec3(1.0/2.2));}
void main(){vec3 V=normalize(vWorld-CAM),o=normalize(vNormal);
  /* Nothing crosses the inside of the glass. First the whole picture unbends at once (sm), everywhere alike, until it sits exactly where the
     room's own picture will. Only then does the glass itself thin away (W), again everywhere alike, so what fades is tint and reflection over
     a picture that is already in place. The rim stays glass to the last: it is outside the screen by then */
  float nd0=max(dot(-V,o),0.0),ms=clamp(m/0.52,0.0,1.0),sm=ms*ms*ms*(ms*(ms*6.0-15.0)+10.0),mg=clamp((m-0.44)/0.56,0.0,1.0),W=mg*mg*(3.0-2.0*mg)*smoothstep(-0.04,0.28,nd0);
  vec3 q=rot*o*1.7+seed;vec3 gw=vec3(vn(q+vec3(0.6,0,0))-vn(q-vec3(0.6,0,0)),vn(q+vec3(0,0.6,0))-vn(q-vec3(0,0.6,0)),vn(q+vec3(0,0,0.6))-vn(q-vec3(0,0,0.6)));
  vec3 N=normalize(o+gw*(kind<0.5?0.010:0.05)*(1.0-W));float ndv=max(dot(-V,N),0.0);
  /* where this eye's sight line lands on the room's sphere. As the marble reaches the eye its picture becomes that picture */
  vec3 oc=CAM-vec3(0.0,1.7,0.0);float b=dot(oc,V);vec3 T_=normalize(oc+(-b+sqrt(max(b*b-(dot(oc,oc)-70.56),0.0)))*V);
  vec3 col,e,rc=vec3(0.0),dG=T_;float ra=0.0;for(int c=0;c<3;c++){vec3 r=refract(V,N,1.0/(bend+0.008*float(c)));float L=-2.0*dot(o,r);e=normalize(o+r*L);vec3 db=rot*normalize(e*0.75+r*0.55),d=normalize(mix(db,T_,sm));vec3 s=fs(eq(d));if(c==1)dG=d;if(c==0)col.r=s.r;else if(c==1)col.g=s.g;else col.b=s.b;
    /* the room you are about to stand in, bent by the same glass. It straightens into the real one as the marble reaches the eye */
    if(roomk>0.0){vec4 C=textureCube(roomc,normalize(mix(db,V,sm)));vec3 u=unroom(C);if(c==0)rc.r=u.r;else if(c==1){rc.g=u.g;ra=C.a;}else rc.b=u.b;}}
  /* the dome's own finish, softness and halation, so that nothing shifts when one becomes the other */
  vec3 raw;{vec2 uv=eq(T_);if(ok>0.5)raw=olook(fs(uv),flo(uv,1.3),flo(uv,2.1),flo(uv,3.0),flo(uv,4.5),flo(uv,6.5),uv);else{vec3 f0=fl(uv,1.0)*lk,f2=fl(uv,3.0)*lk;raw=mix(fs(uv)*lk,f0,0.22);vec3 gl=mix(f0,mix(f0,f2,0.5),0.45);if(roomk>0.0)gl=texture2DLodEXT(envn,uv,0.0).rgb*0.55+texture2DLodEXT(envn,uv,2.0).rgb*0.45;raw=1.0-(1.0-raw)*(1.0-gl*vec3(1.0,0.8,0.72)*0.16);}}/* in the bowl a world is shown a little brighter than life, so it reads at that size. Orson's untouched film is dark and gets more */col=1.0-pow(1.0-min(col*gain*mix(boost,1.0,m),vec3(0.995)),vec3(1.7));vec3 raw0=raw;if(roomk>0.0){col=mix(col,rc,ra*roomk);vec4 C=textureCube(roomc,V);raw=mix(raw,unroom(C),C.a*roomk);}float k=1.0-m;
  col*=mix(vec3(1.0),vec3(0.34,0.42,0.45),pow(1.0-ndv,2.2));
  if(kind>0.5)for(int i=0;i<7;i++){float f=float(i)+seed*3.0;vec3 c=(vec3(h3(vec3(f,1.0,2.0)),h3(vec3(f,5.0,3.0)),h3(vec3(f,2.0,9.0)))*2.0-1.0)*0.62*rot,p=c-o,r=refract(V,N,1.0/1.5);float a=dot(p,r),dd=length(p-r*a),w=0.010+0.020*h3(vec3(f,7.0,7.0));if(a>0.0&&dd<w){float z=dd/w;col=mix(col,col*0.35+0.5*pow(z,5.0),0.8);}}
  vec3 r=reflect(V,N);float F=0.045+0.955*pow(1.0-ndv,5.0);vec3 S=studio(r);col=col*(1.0-F)*(0.95+0.25*hot)+(texture2DLodEXT(env,eq(r),0.0).rgb+S*2.0+0.05)*F+S*0.32+studio(reflect(refract(V,N,1.0/1.5),-e))*0.08;
  float ed=smoothstep(0.36,0.05,ndv);col+=(vec3(0.20,0.23,0.25)+0.30*hot)*ed*ed*(0.35+0.65*smoothstep(-0.5,0.9,o.y));
  /* each world has its own glass */
  {vec3 rr=refract(V,N,1.0/1.5);float Lr=-2.0*dot(o,rr),inner=1.0-W;
   if(kind>1.5){/* Marshall: cold, with snow frozen in it as it cooled */
     col*=mix(vec3(1.0),vec3(0.74,0.83,0.94),inner);float sn=0.0;
     for(int i=0;i<30;i++){float f=float(i)+41.0;vec3 c=normalize(vec3(h3(vec3(f,1.0,2.0)),h3(vec3(f,5.0,3.0)),h3(vec3(f,2.0,9.0)))*2.0-1.0)*(0.25+0.68*h3(vec3(f,4.0,4.0)))*rot,p=c-o;float a=dot(p,rr),dd=length(p-rr*a),w=0.014+0.022*h3(vec3(f,7.0,7.0));if(a>0.0&&a<Lr)sn+=smoothstep(w,w*0.3,dd)*(0.55+0.45*h3(vec3(f,8.0,1.0)));}
     col+=vec3(0.90,0.95,1.0)*min(sn,1.0)*inner*0.85;}
   else if(kind>0.5){/* Orson: a marble of black and white film. Neutral smoked glass, its highlights bloomed the way film halates, one healed
        fracture that catches the light, no colour anywhere in it, and grain that moves 24 times a second. All of it leaves with the glass */
     col*=mix(vec3(1.0),vec3(exp(-0.20*Lr*0.40)),inner);float fin=1.0-smoothstep(0.12,0.55,m);
     {vec2 hu=eq(dG);float hs=0.0;for(int i=0;i<6;i++){float a=float(i)*1.0472+0.4;hs+=dot(flo(hu+vec2(cos(a),sin(a)*2.0)*0.011,3.0),vec3(0.3333));}
      float ha=smoothstep(0.22,0.75,hs/6.0*gain*mix(boost,1.0,m));col=1.0-(1.0-col)*(1.0-vec3(ha)*0.30*inner);}
     vec3 nf=normalize(vec3(0.35,0.45,0.82))*rot,c0=vec3(-0.22,0.18,0.30)*rot;float den=dot(rr,nf),t=dot(c0-o,nf)/den;vec3 q=o+rr*t-c0;float ang=atan(dot(q,cross(nf,vec3(0.0,1.0,0.0))),dot(q,vec3(0.0,1.0,0.0))),rad=length(q)/(0.17*(1.0+0.28*sin(ang*3.0+1.0)));
     if(t>0.0&&t<Lr&&rad<1.0){float s=pow(1.0-abs(den),1.5)*smoothstep(1.0,0.75,rad);col=mix(col,vec3(0.25+studio(reflect(rr,nf))*1.0+0.30*s),clamp(0.10+s*0.45,0.0,1.0)*fin);}
     float lu=dot(col,vec3(0.2126,0.7152,0.0722));lu=mix(lu,lu*lu*(3.0-2.0*lu),0.6*inner);col=mix(col,vec3(lu),inner);
     float gr=(h3(vec3(floor(gl_FragCoord.xy),gt))-0.5)*1.1+(h3(vec3(floor(gl_FragCoord.xy/2.0)+17.0,gt+3.0))-0.5)*0.7;
     col=max(col+gr*0.12*inner*(0.30+0.70*smoothstep(0.0,0.30,lu))*(1.0-0.45*lu),vec3(0.0));}
   else{/* Driverless: flawless, with one red thread drawn through it */
     vec3 nr=normalize(vec3(0.30,0.82,0.48))*rot;float den=dot(rr,nr),t=-dot(o,nr)/den;vec3 q=o+rr*t;float w=0.020/max(abs(den),0.22),ring=smoothstep(w,w*0.35,abs(length(q)-0.78))*step(0.0,t)*step(t,Lr);
     col=mix(col,ringc*3.0,ring*inner*0.92);}}
  col*=mix(dim,1.0,max(hot,m));
  float s9=W;col=mix(col,raw,s9);${OUT("al")}
  /* the last step: the room drawn at this very pixel, over the film, exactly as the screen will have it when the glass is gone */
  if(scrk>0.0){vec3 A=gl_FragColor.rgb;col=raw0;${OUT("al")}vec4 S=texelFetch(scr,ivec2(gl_FragCoord.xy),0);gl_FragColor.rgb=mix(A,S.rgb+gl_FragColor.rgb*(1.0-S.a),s9*scrk);}}`,u,{transparent:!0}),0,-9,0);o.visible=!1;o.renderOrder=6;
    return{i,o,u,s:star(),p:new W,v:new W,q:new Quaternion,st:"off",w:0,r:.036,h:0,c:new W,from:new W}});
  /* Marshall at rest: it snows in the sphere too, and clears as the film begins */
  const SN=3200,sp=new Float32Array(SN*3);for(let i=0;i<SN;i++){const a=i*2.39996,q=Math.sqrt((i+.5)/SN)*7.2;sp[i*3]=Math.cos(a)*q,sp[i*3+1]=(i*.61803)%1,sp[i*3+2]=Math.sin(a)*q}
  const sg=new Ht;sg.setAttribute("position",new nn(sp,3));
  const SNOW={t:{value:0},on:{value:0},px:{value:1},org:U.org};
  const snow=new Points(sg,new pt({uniforms:SNOW,transparent:!0,depthWrite:!1,vertexShader:`uniform float t;uniform float px;uniform vec3 org;varying float a;
void main(){float s=fract(position.x*7.13+position.z*3.7),y=fract(position.y-t*(0.028+0.022*s));
  vec3 p=vec3(position.x+0.28*sin(t*0.5+s*40.0),-5.2+y*12.6,position.z+0.24*cos(t*0.4+s*31.0));
  float q=length(vec3(p.x,p.y-1.7,p.z));vec4 v=viewMatrix*vec4(p+org,1.0);gl_Position=projectionMatrix*v;
  gl_PointSize=clamp(px*(0.017+0.022*s)/max(0.1,-v.z),1.0,14.0);
  a=(1.0-smoothstep(7.2,8.2,q))*smoothstep(0.35,1.0,-v.z)*(0.55+0.4*s)*smoothstep(0.0,0.06,y);}`,
    fragmentShader:`uniform float on;varying float a;void main(){float d=length(gl_PointCoord-0.5);gl_FragColor=vec4(vec3(0.86,0.92,1.0),a*on*(1.0-smoothstep(0.15,0.5,d)));}`}));
  snow.frustumCulled=!1,snow.renderOrder=4,G.add(snow);

  /* ----- the deck: black glass in the room's white housing. A key to play, a line of light to scrub, a bowl for the other worlds ----- */
  const cc=document.createElement("canvas");cc.width=1024,cc.height=512;
  const cx=cc.getContext("2d"),ctex=new oi(cc);ctex.minFilter=1008,ctex.anisotropy=8;
  const cc2=document.createElement("canvas");cc2.width=1024,cc2.height=512;const cx2=cc2.getContext("2d"),ctex2=new oi(cc2);ctex2.minFilter=1008,ctex2.anisotropy=8;
  part(G,new en(.60,.05,.32),MAT.white,0,TOP-.025,CZ);part(G,new en(.62,.012,.34),MAT.lamp,0,TOP-.056,CZ);
  const gu={map:{value:ctex},env:ENV,prog:{value:0},bufu:{value:0},hovu:{value:-1},kb:{value:0},night:NIGHT};
  const glassTop=part(G,new Mt(.56,.28),mat(SMP+`uniform sampler2D map;uniform sampler2D env;uniform float prog;uniform float bufu;uniform float hovu;uniform float kb;uniform float night;varying vec2 vUv2;
void main(){vec3 q=texture2D(map,vUv2).rgb;vec2 p=(vUv2-0.5)*vec2(0.56,0.28);vec3 V=normalize(vWorld-CAM),r=reflect(V,vec3(0.0,1.0,0.0));float F=0.04+0.96*pow(1.0-max(-V.y,0.0),5.0);
  vec3 col=vec3(0.006,0.006,0.008)+texture2DLodEXT(env,eq(r),2.5).rgb*F*0.8;/* lettering is light behind the glass, a little uneven across its length like a backlit sign */float bl=0.90+0.14*sin(p.x*23.0+1.3)*sin(p.y*31.0+0.4);col+=(vec3(q.g)*0.92*bl+acc*q.r*2.2)*(1.0-0.45*night)+vec3(q.b)*0.95*bl*(1.0-0.12*night);
  /* the time bar: a line of light let into the glass. Bright up to now, faint from here on */
  float y=p.y+${(BAR.z-CZ).toFixed(3)},x0=-0.245,x1=0.245,xp=mix(x0,x1,prog),line=smoothstep(0.0034,0.0020,abs(y))*step(x0,p.x)*step(p.x,x1);
  col+=acc*line*(p.x<xp?2.8:p.x<mix(x0,x1,bufu)?1.55:0.95)+acc*exp(-abs(y)*240.0)*step(x0,p.x)*step(p.x,xp)*0.45;
  /* the key's ring throws a small pool of its light on the glass round it */
  if(kb>0.0){float kd=length(p-vec2(${KEY.x.toFixed(3)},${(CZ-KEY.z).toFixed(3)}));col+=acc*(1.0+0.9*hk)*kb*step(0.047,kd)*(1.5*smoothstep(0.0030,0.0010,abs(kd-(0.0515+0.0050*kb)))+0.5*exp(-(kd-0.047)*75.0));}
  if(hovu>=0.0){float xh=mix(x0,x1,hovu);col+=vec3(0.92)*smoothstep(0.0045,0.0025,length(vec2(p.x-xh,y)));}
  ${OUT("1.0")}}`,gu),0,TOP+.0008,CZ);glassTop.material.vertexShader=UVV;glassTop.rotation.x=-Math.PI/2;
  const knob=part(G,new Ke(.0095,.0108,.012,32),MAT.white,BAR.x0,TOP+.0068,BAR.z);
  /* the key */
  const ku={hov:{value:0},run:{value:0},off:{value:0},br:{value:0},night:NIGHT},keyCol=part(G,new Ke(.045,.047,.009,48),MAT.white,KEY.x,TOP+.0045,KEY.z);
  const keyCap=part(G,new Ys(.040,48),mat(`uniform float hov;uniform float run;uniform float off;uniform float br;uniform float night;varying vec2 vUv2;
void main(){vec2 p=(vUv2-0.5)*2.0;float d=length(p),px=fwidth(d);vec3 col=acc*(1.45+hov*1.1+br*0.9)*(1.0+0.9*hk)*(1.0-0.5*night*(1.0-hov));
  float tri=step(-0.30,p.x)*step(abs(p.y),0.40*(0.44-p.x)/0.74),bars=step(abs(abs(p.x)-0.20),0.095)*step(abs(p.y),0.36);
  float ic=run>0.5?bars*(run>1.5?0.45:1.0):tri;col=mix(col,mix(vec3(0.94),vec3(0.02),hk),ic);col*=mix(1.0,0.30,off);col*=smoothstep(1.0,1.0-px*2.0,d);${OUT("1.0")}}`,ku),KEY.x,TOP+.0092,KEY.z);keyCap.material.vertexShader=UVV;keyCap.rotation.x=-Math.PI/2;
  /* the bowl: the housing's white outside, black glass inside, and the accent line where the two meet */
  const HR=.053,FLOORY=BC.y-BOWL.rs;const bu={env:ENV,hat:{value:0},m0:{value:new Vector4},m1:{value:new Vector4},f0:{value:KIT[0].small},f1:{value:KIT[0].small},bc:{value:BC},night:NIGHT};
  {const O=[],RS=BOWL.rs+.006;for(let i=0;i<=24;i++){const y=TOP+.0004+(BOWL.h-.0004)*i/24;O.push(new Se(Math.sqrt(Math.max(1e-6,RS*RS-Math.pow(BC.y-y,2))),y))}
   const ro=O[24].x,mid=(ro+RIM)/2,hw=(ro-RIM)/2;for(let i=1;i<=10;i++){const a=Math.PI*i/10;O.push(new Se(mid+hw*Math.cos(a),RIMY+hw*.9*Math.sin(a)))}
   const I=[];for(let i=0;i<=28;i++){const r=RIM*(1-i/28);I.push(new Se(Math.max(r,1e-4),BC.y-Math.sqrt(BOWL.rs*BOWL.rs-r*r)))}
   const S=[];for(let i=0;i<=8;i++){const a=2*Math.PI*i/8;S.push(new Se(O[0].x+.0012+.0012*Math.cos(a),TOP+.0016+.0012*Math.sin(a)))}
   part(G,new LatheGeometry(O,96),MAT.white,BOWL.x,0,BOWL.z);part(G,new LatheGeometry(S,96),MAT.lamp,BOWL.x,0,BOWL.z);
   part(G,new LatheGeometry(I,96),mat(NOI+SMP+`uniform sampler2D env;uniform float hat;uniform vec4 m0;uniform vec4 m1;uniform sampler2D f0;uniform sampler2D f1;uniform vec3 bc;uniform float night;
/* what a marble does to the bowl: its own light, and the light it gathers, thrown beyond it */
void glow(vec4 m,vec3 c,inout vec3 col,inout float sh){if(m.w<=0.001)return;float gap=max(length(vWorld-m.xyz)-m.w,0.0)/m.w;
  sh*=1.0-0.62*exp(-gap*gap*7.0);col+=c*0.16/(1.0+gap*gap*5.0);
  vec3 pp=m.xyz+normalize(vec3(0.50,-0.78,-0.38))*m.w*1.02;float e=length(vWorld-pp)/m.w;col+=c*0.75*exp(-e*e*6.0);}
void main(){vec3 N=normalize(bc-vWorld);vec3 a=texture2DLodEXT(f0,vec2(0.5,0.56),6.5).rgb,b=texture2DLodEXT(f1,vec2(0.5,0.56),6.5).rgb;a/=max(0.35,max(a.r,max(a.g,a.b)));b/=max(0.35,max(b.r,max(b.g,b.b)));
  vec3 lit=vec3(0.0);float sh=1.0;glow(m0,a,lit,sh);glow(m1,b,lit,sh);
  /* the housing's own white, a little deeper toward the middle of the bowl */
  float rho=length(vWorld.xz-bc.xz)/${RIM.toFixed(4)},shade=(0.62+0.38*N.y)*(0.74+0.26*rho*rho);
  vec3 amb=texture2DLodEXT(env,vec2(0.5,0.5),9.0).rgb;vec3 col=mix(vec3(0.93,0.93,0.91)*(amb*1.15+0.912)*shade*sh+lit*0.9,acc*1.27*shade,night);
  /* the hatch: a round door in the floor of the bowl that opens like an iris. You look down a short lit well */
  if(hat>0.0005){float hr=length(vWorld.xz-bc.xz);vec3 Vh=normalize(vWorld-CAM);vec2 hp=vWorld.xz-bc.xz,hd=Vh.xz;float hA=max(dot(hd,hd),1e-5),hB=dot(hp,hd),ht=(-hB+sqrt(max(hB*hB-hA*(dot(hp,hp)-hat*hat),0.0)))/hA,dep=max(-Vh.y*ht,0.0);
    vec3 well=acc*(0.75*exp(-dep*34.0)+0.03)*step(dep,0.085)+lit*0.6;col=mix(col,well,1.0-smoothstep(hat-0.0012,hat,hr));col+=acc*1.6*smoothstep(0.0028,0.0009,abs(hr-hat))*smoothstep(0.0,0.006,hat);}
  ${OUT("1.0")}}`,bu,{side:2}),BOWL.x,0,BOWL.z)}
  /* red channel = accent colour, green channel = white */
  const fmt=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
  function drawPanel(cx,ctex,ai,hot,go){
    const k=KIT[ai],v=k.video,F='"IBM Plex Mono",ui-monospace,Menlo,monospace',X=64,YT=352,YC=486;
    cx.globalCompositeOperation="source-over";cx.shadowBlur=0;cx.fillStyle="#000";cx.fillRect(0,0,1024,512);cx.globalCompositeOperation="lighter";
    cx.strokeStyle="#600000";cx.lineWidth=2.5;cx.strokeRect(9,9,1006,494);
    cx.textBaseline="alphabetic";cx.textAlign="left";
    /* a marble on its way to the eye: the glass already carries the name of the world you are going to, and keeps it */
    const away=typeof go==="number",h=away?KIT[go]:typeof hot==="number"?KIT[hot]:k,x=X;
    if(h!==k&&!away){/* a marble is under your eye: the glass says which world it holds. The arrow hangs in the margin, so the name itself never moves */
      const A=X-38;cx.strokeStyle="#00d000";cx.lineWidth=2.5;cx.beginPath();cx.moveTo(A+11,YT-4);cx.lineTo(A+11,YT-36);cx.moveTo(A,YT-24);cx.lineTo(A+11,YT-36);cx.lineTo(A+22,YT-24);cx.stroke()}
    /* the film's name, set as a title: the site's own title face, in italics, with a close halo of its light */
    cx.shadowColor="rgba(0,255,0,.5)";cx.shadowBlur=14;cx.fillStyle="#00f400";let fs=68;cx.font='italic 500 '+fs+'px "Cormorant Garamond",Georgia,serif';
    const nm=h.lost?"No film":h.name;while(fs>44&&x+cx.measureText(nm).width>(h.note?420:585)){fs-=2;cx.font='italic 500 '+fs+'px "Cormorant Garamond",Georgia,serif'}
    cx.fillText(nm,x,YT);const xn=x+cx.measureText(nm).width+26;
    cx.shadowBlur=8;
    if(h.note){cx.fillStyle="#009800";cx.font="400 "+Math.min(TUNE.clock,26)+"px "+F;cx.fillText(h.note,xn,YT-2)}
    /* the clock reads along the bar: time played under its start, the film's length under its end. Blue channel: the glass keeps it bright while a film plays */
    const du=fdur(k)||k.dur||0;
    if(du&&!k.lost&&!k.soon){cx.font="500 "+TUNE.clock+"px "+F;cx.fillStyle="#0000ff";cx.fillText(fmt(k.done?0:ftime(k)),X,YC);cx.textAlign="right";cx.fillStyle="#0000a8";cx.fillText(fmt(du),960,YC);cx.textAlign="left"}
    cx.shadowBlur=0;
    ctex.needsUpdate=!0;
  }
  document.fonts&&(document.fonts.load('500 20px "IBM Plex Mono"').then(()=>{cdirty=!0},()=>{}),document.fonts.load('italic 500 40px "Cormorant Garamond"').then(()=>{cdirty=!0},()=>{}));

  /* ----- changing films: keep a copy of what the sphere shows now, then let the next one flood over it ----- */
  let open=!1,rtI=0,warm=!1,lastKey="";const TMP=new W,TM2=new W,CAMR=new W;
  const prevRT=[0,1].map(()=>new Zt(2048,1024,{minFilter:1008,magFilter:1006,generateMipmaps:!0,wrapS:1e3,depthBuffer:!1,stencilBuffer:!1}));
  U.prev.value=prevRT[0].texture;
  const paint=rt=>{const was=Rn.getRenderTarget();Rn.setRenderTarget(rt);Rn.render(envScene,envCam);Rn.setRenderTarget(was)};
  let quiet=!1;U.pc.value=KIT[0].small;
  /* ----- a world's real film. Where REAL names the films' home (Cloudflare), a world with `real` plays its whole film from there, streamed in
     parts, with its own sound. The film begins real.start seconds into its file, and the clock and bar count from there. Without REAL
     every world plays its short clip, as before. Ported from the Driverless room's player ----- */
  const f0=k=>k.real?k.real.start:0,fdur=k=>{const v=k.video;return k.real?k.real.seconds-k.real.start:v.duration>0&&isFinite(v.duration)?v.duration:0},ftime=k=>Math.max(0,k.video.currentTime-f0(k));
  const bufEnd=v=>{const b=v.buffered;return b.length?b.end(b.length-1):0},ahead=(v,t)=>{const b=v.buffered;for(let i=0;i<b.length;i++)if(b.start(i)<=t+.1&&b.end(i)>t)return b.end(i)-t;return 0},wait=ms=>new Promise(r=>setTimeout(r,ms));
  function loadReal(k){
    const q=k.real,v=k.video;if(q.load!=="idle")return;
    /* iPhones offer ManagedMediaSource in place of MediaSource */
    const MS=window.MediaSource||window.ManagedMediaSource,g=++q.gen,nc=navigator.connection,list=q.srcs.filter(s=>!q.bad.has(s)&&!(s.hi&&nc&&(nc.saveData||nc.downlink<4)));let pick=null;
    for(const s of list)if(MS&&MS.isTypeSupported(s.mime)){pick={s,stream:!0};break}
    if(!pick)for(const s of list)if(!s.hi&&v.canPlayType(s.mime)){pick={s,stream:!1};break}
    const fail=e=>{q.why=String(e&&e.message||e||"").slice(0,40);q.load="failed";k.lost=!0;playing=!1;cdirty=!0};
    if(!pick){fail("no format");return}
    q.load="loading";q.loaded=0;q.total=pick.s.bytes;q.cur=pick.s;const parts=pick.s.parts;
    /* a copy the host does not have, or this device cannot take, is struck off, and the next one down the list loads */
    const next=e=>{if(g!==q.gen)return;q.bad.add(pick.s);q.load="idle";q.bad.size<q.srcs.length?loadReal(k):fail(e)};
    if(pick.stream){
      const ms=new MS;MS!==window.MediaSource&&(v.disableRemotePlayback=!0);v.src=URL.createObjectURL(ms);
      ms.addEventListener("sourceopen",async()=>{try{
        const sb=ms.addSourceBuffer(pick.s.mime);try{ms.duration=q.seconds}catch(e){}
        const append=buf=>new Promise((res,rej)=>{const ok=()=>{sb.removeEventListener("error",bad),res()},bad=()=>{sb.removeEventListener("updateend",ok),rej(new Error("append"))};
          sb.addEventListener("updateend",ok,{once:!0}),sb.addEventListener("error",bad,{once:!0}),sb.appendBuffer(buf)});
        /* The parts can go in in any order once the first is in (each begins on a whole piece of film), so a jump along the bar loads the part
           it lands in, not everything before it. The first part arrives as soon as the world is yours, so play starts at once; the rest only
           while its film plays, 40 s ahead of where it is. A browser short on memory drops film already played: if the part you are in has
           gone, it loads again. The loop runs for as long as the film is this one */
        const n=parts.length,T=pick.s.t,have=new Set,ev=[],partAt=t=>{let i=0;while(i+1<n&&T[i+1]<=t)i++;return i};
        for(;;){
          if(g!==q.gen)return;
          const t=k.jump!=null?k.jump:k.cold?q.start:v.currentTime,i0=have.has(0)?partAt(t):0,a=ahead(v,t);
          if(a>1)ev[i0]=0;else if(have.has(i0)&&!v.seeking&&(i0===n-1||t<T[i0+1]-1)&&(ev[i0]=(ev[i0]||0)+1)<=4)have.delete(i0);
          let i=-1;for(let j=i0;j<n;j++)if(!have.has(j)){i=j;break}
          if(i<0||i>0&&(!(playing&&KIT[at]===k)||i>i0&&a>40)){
            /* nothing to fetch for now. The film's sound ends some seconds before its picture, and the browser only plays that tail once it
               is told the last part is in, so it is told whenever the last part is. Adding a part later opens the stream again */
            have.has(n-1)&&ms.readyState==="open"&&!sb.updating&&ms.endOfStream();
            if(have.size===n&&q.load!=="ready"){q.load="ready";cdirty=!0}
            await wait(400);continue}
          q.load="loading";
          let r=null;for(let tr=0;;tr++){try{r=await fetch(parts[i]);if(r.ok)break}catch(e){r=null}if(tr>=2||r&&r.status<500)throw new Error(parts[i].split("/").pop()+" "+(r?r.status:"unreachable"));await wait(1500)}
          const rd=r.body.getReader();let batch=[],size=0;
          const flush=async()=>{if(!size)return;const buf=new Uint8Array(size);let o=0;for(const c of batch)buf.set(c,o),o+=c.byteLength;batch=[],size=0;await append(buf),q.loaded+=buf.byteLength,cdirty=!0};
          /* a jump to a part that is not in yet drops the part on its way, so the wait is for one part and not two */
          let left=!1;const away=()=>{if(i===0)return!1;const t=k.jump!=null?k.jump:k.cold?q.start:v.currentTime,j=partAt(t);return j!==i&&!have.has(j)&&!(j<i&&ahead(v,t)>1)};
          for(;;){const{done,value}=await rd.read();if(done||g!==q.gen)break;if(away()){left=!0;try{rd.cancel()}catch(e){}break}batch.push(value),size+=value.byteLength;(size>=1048576||q.loaded<262144)&&await flush()}
          if(g!==q.gen)return;
          if(left){batch=[],size=0;try{sb.abort()}catch(e){}continue}
          await flush();have.add(i);
        }
      }catch(e){next(e)}},{once:!0});
    }else(async()=>{try{
      /* an old phone has no way to stream: the whole light film must arrive first */
      const blobs=[];for(const p of parts){const r=await fetch(p);if(!r.ok)throw new Error(p.split("/").pop()+" "+r.status);const b=await r.blob();blobs.push(b),q.loaded+=b.size,cdirty=!0}
      v.src=URL.createObjectURL(new Blob(blobs,{type:"video/mp4"})),q.load="ready",cdirty=!0;
    }catch(e){next(e)}})();
  }
  /* the film's sound: two virtual speakers on the sphere, left and right of the film's front, plus the plain stereo track */
  let actx=null;const setPos=(n,x,y,z)=>{n.positionX?(n.positionX.value=x,n.positionY.value=y,n.positionZ.value=z):n.setPosition(x,y,z)};
  function wire(k){
    actx=vp();if(!actx||k.wired||actx.state!=="running")return;let node=null;
    try{node=actx.createMediaElementSource(k.video);k.wired=!0;k.fg=actx.createGain();k.fg.gain.value=0;k.fg.connect(actx.destination);
      const stereo=actx.createGain();stereo.channelCount=2,stereo.channelCountMode="explicit",stereo.channelInterpretation="speakers",node.connect(stereo);
      const dry=actx.createGain(),wet=actx.createGain(),split=actx.createChannelSplitter(2);
      dry.gain.value=.707,wet.gain.value=.57,stereo.connect(dry),dry.connect(k.fg),stereo.connect(split),wet.connect(k.fg);
      k.pan=[0,1].map(i=>{const p=actx.createPanner(),a=(i?1:-1)*.7,d=R*.85;p.panningModel="HRTF",p.distanceModel="inverse",p.rolloffFactor=.7,p.refDistance=d;
        setPos(p,Math.sin(a)*d,DROP,Z0-Math.cos(a)*d),split.connect(p,i),p.connect(wet);return p});
    }catch(e){try{node&&k.fg&&(node.disconnect(),node.connect(k.fg))}catch(e2){}k.pan=null}
  }
  function listener(){
    const L=actx.listener,p=Mn.position,sy=Math.sin(et.yaw),cy=Math.cos(et.yaw),sp=Math.sin(et.pitch),cp=Math.cos(et.pitch);
    L.positionX?(L.positionX.value=p.x,L.positionY.value=p.y,L.positionZ.value=p.z,L.forwardX.value=-sy*cp,L.forwardY.value=sp,L.forwardZ.value=-cy*cp,L.upX.value=sy*sp,L.upY.value=cp,L.upZ.value=cy*sp)
      :(L.setPosition(p.x,p.y,p.z),L.setOrientation(-sy*cp,sp,-cy*cp,sy*sp,cp,cy*sp));
  }
  const run=k=>{const v=k.video;
    if(k.real){/* the film itself starts in the step, once it has a source: the first press may come before the first part has arrived */loadReal(k);wire(k);k.go=!0;cdirty=!0;return}
    if(!v.getAttribute("src"))v.src="f/"+k.id+".mp4";const p=v.play();p&&p.catch&&p.catch(()=>{});cdirty=!0};
  const swap=(i,flood)=>{const old=KIT[at],k=KIT[i];if(flood){const o=1-rtI;paint(prevRT[o]);rtI=o;U.prev.value=prevRT[o].texture;U.sw.value=0}
    old.video.pause();at=i;U.ok.value=k.look?1:0;U.lk.value=k.look?1:.85;U.rest.value=k.still;U.map.value=k.tex;U.fade.value=0;U.pc.value=k.small;U.live.value=1;cdirty=!0};
  /* ----- sound. Nothing recorded yet: struck glass is a handful of ringing modes, each world a quiet tone of its own ----- */
  const mkSound=A=>{
    const rnd=(a,b)=>a+Math.random()*(b-a),out=A.createGain(),fx=A.createGain(),wet=A.createConvolver(),wg=A.createGain(),wd=A.createGain();
    const lim=A.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=6;lim.attack.value=.002;lim.release.value=.18;out.gain.value=0;out.connect(lim).connect(A.destination);
    const nb=(s,f)=>{const b=A.createBuffer(2,Math.round(s*A.sampleRate),A.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=f(i/A.sampleRate,i)}return b};
    /* the dome answers: a dark two second tail */
    let y=[0,0],ci=0;const ir=nb(2.4,(t,i)=>{if(i===0)ci=1-ci;const x=(Math.random()*2-1)*Math.exp(-t*2.9)*(t<.012?t/.012:1);y[ci]+=(x-y[ci])*(.10+.5*Math.exp(-t*5));return y[ci]});wet.buffer=ir;wg.gain.value=.55;
    fx.connect(out);fx.connect(wet).connect(wg).connect(out);wd.connect(out);
    const white=nb(3.7,()=>Math.random()*2-1);let p0=0,p1=0,p2=0;const pink=nb(7.3,()=>{const w=Math.random()*2-1;p0=.99765*p0+w*.099;p1=.963*p1+w*.2965;p2=.57*p2+w*1.0527;return(p0+p1+p2+w*.1848)*.16});
    const loop=(b,r)=>{const s=A.createBufferSource();s.buffer=b;s.loop=!0;s.playbackRate.value=r||1;s.start(0,Math.random()*3);return s};
    const flt=(t,f,q)=>{const x=A.createBiquadFilter();x.type=t;x.frequency.value=f;x.Q.value=q||.7;return x},gn=v=>{const x=A.createGain();x.gain.value=v;return x},pan=v=>{const x=A.createStereoPanner?A.createStereoPanner():A.createGain();x.pan&&(x.pan.value=v);return x};
    const osc=(f,t)=>{const o=A.createOscillator();o.type=t||"sine";o.frequency.value=f;o.start();return o};
    const lfo=(f,d,to)=>{osc(f).connect(gn(d)).connect(to)};
    const ring=(f,g,d,t,to,a)=>{const o=A.createOscillator(),v=A.createGain();o.frequency.value=f;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+(a||.0006));v.gain.exponentialRampToValueAtTime(1e-5,t+d);o.connect(v).connect(to);o.start(t);o.stop(t+d+.02)};
    const tick=(g,f,d,t,to)=>{const s=A.createBufferSource(),v=A.createGain(),h=flt("bandpass",f,.8);s.buffer=white;v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(1e-5,t+d);s.connect(h).connect(v).connect(to);s.start(t,rnd(0,3));s.stop(t+d+.01)};
    /* glass on glass, glass on the podium, or a finger on the PLAY key. v is how hard, 0 to 1; f tunes the key */
    const hit=(kind,v,x,f)=>{const t=A.currentTime+.001,p=pan(Math.max(-1,Math.min(1,x))),g=Math.pow(v,1.1)*.85,k=rnd(.96,1.04)*(1+.05*v);p.connect(fx);setTimeout(()=>p.disconnect(),2500);
      if(kind==="glass"){for(const[m,a,d]of[[3180,1,.11],[4870,.75,.075],[6935,.5,.05],[9420,.28,.03]])ring(m*k*rnd(.995,1.005),g*a*.55,d*(.7+.6*v),t,p);tick(g*.9,7200,.006,t,p)}
      else if(kind==="key"){/* a soft, low press: a felted thud with a slow start, no ring, almost no click. Play sits a little higher than pause */const q=(f||1)*rnd(.985,1.015);ring(220*q,g*.50,.075,t,p,.006);ring(440*q,g*.16,.045,t,p,.006);tick(g*.10,1300,.014,t,p)}
      else{for(const[m,a,d]of[[1240,.7,.085],[2110,.8,.07],[3530,.5,.05],[5760,.25,.03]])ring(m*k,g*a*.5,d*(.7+.6*v),t,p);ring(176*k,g*1.1,.13,t,p,.002);ring(92,g*.7,.16,t,p,.003);tick(g*.7,3200,.009,t,p)}};
    /* rolling: a grain that follows the speed and turns with the ball */
    const rg=gn(0),rf=flt("bandpass",900,.9),rp=pan(0),ra=gn(.6),rl=osc(3);loop(white,.6).connect(rf).connect(ra).connect(rg).connect(rp).connect(fx);rl.connect(gn(.4)).connect(ra.gain);
    const roll=(v,x)=>{const t=A.currentTime,s=Math.min(1,v/.5);rg.gain.setTargetAtTime(s<.02?0:.035*s,t,.03);rf.frequency.setTargetAtTime(420+1700*s,t,.04);rl.frequency.setTargetAtTime(1+14*s,t,.05);rp.pan&&rp.pan.setTargetAtTime(x,t,.05)};
    /* each world's own air. Shut inside glass it is small and muffled; as you go in, it opens round you */
    const world=id=>{const g=gn(0),f=flt("lowpass",500,.5),p=pan(0),i=gn(1);i.connect(f).connect(g).connect(p).connect(wd);const send=gn(.25);g.connect(send).connect(wet);
      if(id==="marshall"){/* wind over snow, the city far under it */const a=flt("bandpass",420,1.1),b=flt("bandpass",1150,3.2),bg=gn(.16),ag=gn(.9);lfo(.071,170,a.frequency);lfo(.113,330,b.frequency);lfo(.19,.30,ag.gain);lfo(.083,.13,bg.gain);loop(pink).connect(a).connect(ag).connect(i);loop(pink,1.21).connect(b).connect(bg).connect(i);loop(pink,.5).connect(flt("lowpass",95,.6)).connect(gn(.28)).connect(i)}
      else if(id==="orson"){/* a warm valve set in a quiet studio: mains hum, a little hiss, dust */for(const[q,a]of[[60,.050],[120,.075],[180,.028],[240,.012],[360,.005]])osc(q).connect(gn(a)).connect(i);const h=gn(.035);lfo(.23,.012,h.gain);loop(pink,1.4).connect(flt("highpass",1700,.5)).connect(h).connect(i);
        loop(nb(9.1,()=>Math.random()<.00011?(Math.random()*2-1)*Math.random():0)).connect(flt("bandpass",2600,.7)).connect(gn(.9)).connect(i);loop(pink,.8).connect(flt("lowpass",240,.5)).connect(gn(.16)).connect(i)}
      else{/* electric, weightless: a low chord that never quite agrees with itself */for(const[q,a]of[[55,.13],[55.31,.13],[82.5,.055],[110.4,.045],[164.6,.016],[220.7,.008]])osc(q).connect(gn(a)).connect(i);const a=flt("bandpass",3100,6),ag=gn(.05);lfo(.061,900,a.frequency);lfo(.137,.035,ag.gain);loop(pink,1.1).connect(a).connect(ag).connect(i);loop(pink,.6).connect(flt("lowpass",150,.5)).connect(gn(.15)).connect(i)}
      return(v,cut,x,s)=>{const t=A.currentTime;g.gain.setTargetAtTime(v,t,s);f.frequency.setTargetAtTime(cut,t,s);p.pan&&p.pan.setTargetAtTime(x,t,.08)}};
    const worlds=KIT.map(k=>world(k.id));
    /* lifting: a wet finger on the rim of a glass, rising under a breath of air, and a soft floor when you arrive */
    const lift=(i,T)=>{const t=A.currentTime,b=[261.63,220,293.66][i%3],v=gn(0),q=flt("lowpass",700,.6);v.connect(q).connect(fx);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.085,t+T*.8);v.gain.setTargetAtTime(0,t+T*.92,.55);q.frequency.setValueAtTime(500,t);q.frequency.exponentialRampToValueAtTime(5200,t+T);
      for(const[m,a,w]of[[1,1,0],[1.0035,.8,0],[2.004,.42,0],[3.01,.20,0],[4.02,.09,0],[1.498,.30,.35*T]]){const o=A.createOscillator(),z=gn(0);o.frequency.setValueAtTime(b*m*.985,t);o.frequency.linearRampToValueAtTime(b*m,t+T*.7);z.gain.setValueAtTime(0,t);z.gain.linearRampToValueAtTime(a,t+.3+w);o.connect(z).connect(v);o.start(t);o.stop(t+T+4)}
      const s=A.createBufferSource(),bp=flt("bandpass",260,.9),sg=gn(0);s.buffer=pink;s.loop=!0;s.connect(bp).connect(sg).connect(fx);bp.frequency.setValueAtTime(240,t);bp.frequency.exponentialRampToValueAtTime(1500,t+T*.95);sg.gain.setValueAtTime(0,t);sg.gain.linearRampToValueAtTime(.05,t+T*.4);sg.gain.linearRampToValueAtTime(.30,t+T*.93);sg.gain.setTargetAtTime(0,t+T*.94,.16);s.start(t,rnd(0,5));s.stop(t+T+1.6);
      ring(58,.26,1.3,t+T*.95,fx,.05);ring(87,.08,.9,t+T*.95,fx,.05)};
    /* a star letting go: a thread of high glass, thinning as it nears */
    const fall=(x,T)=>{const t=A.currentTime,p=pan(x),v=gn(0);v.connect(p).connect(fx);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.013,t+T*.5);v.gain.linearRampToValueAtTime(0,t+T);for(const m of[1,1.006,1.5]){const o=A.createOscillator();o.frequency.setValueAtTime(2637*m,t);o.frequency.exponentialRampToValueAtTime(1318*m,t+T);o.connect(v);o.start(t);o.stop(t+T+.05)}};
    return{hit,roll,worlds,lift,fall,set(v){out.gain.value=v},level(v){out.gain.setTargetAtTime(v,A.currentTime,.12)}}};

  /* ----- Orson's two grains, from his finished room (claude/orson-film-look.js). They never sit on top of each other: the 35mm scan is on
     the film, the envelope grain on the room. Neither shows in pure black ----- */
  {const gp=document.createElement("canvas");gp.width=gp.height=256;const c=gp.getContext("2d"),im=c.createImageData(256,256);for(let i=0;i<im.data.length;i+=4){const v=128+(Math.random()+Math.random()+Math.random()-1.5)*60;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}c.putImageData(im,0,0);
   const wr=t=>{t.wrapS=t.wrapT=1e3;t.generateMipmaps=!1;t.minFilter=1006;return t};U.grain.value=wr(new oi(gp));
   /* the scan itself: 35mm 200T, 512 square, two seconds. A made plate stands in until it plays */
   const gv=document.createElement("video");gv.muted=gv.loop=gv.playsInline=!0;gv.preload="none";gv.addEventListener("playing",()=>{U.grain.value=wr(new mo(gv));U.gnorm.value=3.4},{once:!0});KIT.grainV=gv}
  const GR={g:{value:null},a:{value:new Se},b:{value:new Se(.256,.15)},R:{value:new Matrix3},t:{value:new Se(1,1)},gPx:{value:800},ball:{value:new Vector4(0,0,0,R)},k:{value:.25}};
  {const n=512,c=document.createElement("canvas");c.width=c.height=n;const x=c.getContext("2d"),im=x.createImageData(n,n),a=new Float32Array(n*n),w=[.06,.2,.06,.2,1,.2,.06,.2,.06];
   for(let i=0;i<n*n;i++)a[i]=Math.random()+Math.random()+Math.random()+Math.random()-2;
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){let s=0,q=0;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++)s+=a[((j+v+n)%n)*n+(i+u+n)%n]*w[q++];const p=(j*n+i)*4;im.data[p]=im.data[p+1]=im.data[p+2]=127.5+Math.max(-127,Math.min(127,s*59));im.data[p+3]=255}
   x.putImageData(im,0,0);const t=new oi(c);t.wrapS=t.wrapT=1e3;t.minFilter=t.magFilter=1003;t.generateMipmaps=!1;GR.g.value=t}
  /* the room's grain: one screen pixel a speck, held in place as you turn, multiplied in so black stays black. It is drawn only on things
     nearer than the sphere, so it never lands on the film */
  const roomGrain=new nt(new Mt(2,2),new pt({uniforms:GR,
    vertexShader:"uniform vec4 ball;varying vec2 v,pz;varying vec3 bc;void main(){v=position.xy;bc=(viewMatrix*vec4(ball.xyz,1.)).xyz;pz=vec2(projectionMatrix[2][2],projectionMatrix[3][2]);gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader:`uniform float gPx;vec2 gFace(vec3 d){vec3 a=abs(d);return a.z>=a.x&&a.z>=a.y?d.xy/a.z:a.x>=a.y?d.zy/a.x+7.:d.xz/a.y+13.;}
uniform sampler2D g;uniform vec2 a,b,t;uniform float k;uniform mat3 R;uniform vec4 ball;varying vec2 v,pz;varying vec3 bc;
void main(){vec3 e=vec3(v*t,-1.);float A=dot(e,e),B=dot(e,bc),C=dot(bc,bc)-ball.w*ball.w,D=B*B-A*C;float s=D>0.?(B+sqrt(D))/A*.985:0.;gl_FragDepth=s>.05?clamp(((pz.y-pz.x*s)/s)*.5+.5,0.,.9999999):.9999999;
 vec2 p=(floor(gFace(R*vec3(v*t,-1.))*gPx)+.5)/512.;gl_FragColor=vec4(vec3(.5*(1.+k*(texture2D(g,p+a).r-.5)*2.)*(1.+k*(texture2D(g,p+b).r-.5)*2.)),1.);}`,
    transparent:!0,toneMapped:!1,depthWrite:!1,depthTest:!0,depthFunc:6,blending:5,blendEquation:100,blendSrc:208,blendDst:202,blendSrcAlpha:200,blendDstAlpha:201}));
  roomGrain.frustumCulled=!1;roomGrain.renderOrder=4;roomGrain.visible=!1;G.add(roomGrain);let gFr=-1,gHold=!1;
  /* ----- each world lights the room its own way, and the next world's room is drawn aside before you are in it ----- */
  const look=i=>{RED.copy(KIT[i].tint);HK.value=KIT[i].house?1:0};
  const env2=new Zt(256,128,{minFilter:1008,magFilter:1006,generateMipmaps:!0,wrapS:1e3,wrapT:1001,depthBuffer:!1,stencilBuffer:!1});
  /* both are kept in finished screen colour, so they use the shaders the screen already has and match it to the pixel */
  const CUBE=new WebGLCubeRenderTarget(coarse?512:1024,{generateMipmaps:!0,minFilter:1008,magFilter:1006});CUBE.isXRRenderTarget=!0;CUBE.texture.colorSpace=SRGBColorSpace;CUBE.texture.internalFormat="RGBA8";
  const cubeCam=new CubeCamera(.05,60,CUBE),DB=new Se;let SCR=null,cubeOK=!1,hold=null;
  const aside=(g,snowOn,draw,eye)=>{const k=KIT[g.i],pr=prog(k),gw=roomGrain.visible,nb=k.soon||k.lost?0:.5-.5*Math.cos(brT);
    const o={r:RED.clone(),hk:HK.value,n:NIGHT.value,env:ENV.value,nxm:U.nxm.value,map:gu.map.value,prog:gu.prog.value,hovu:gu.hovu.value,kb:gu.kb.value,br:ku.br.value,kx:knob.position.x,son:SNOW.on.value,sv:snow.visible,ca:Rn.getClearAlpha(),run:ku.run.value,hov:ku.hov.value,off:ku.off.value,rt:Rn.getRenderTarget(),dim:marb.map(m=>m.u.dim.value),ky:keyCap.position.y,cy:keyCol.position.y};
    U.nx.value=k.small;U.nxh.value=k.hi;U.nxk.value=k.hm;U.nlk.value=k.look?1:.85;U.nxm.value=1;paint(env2);U.nxm.value=o.nxm;
    look(g.i);NIGHT.value=0;ENV.value=env2.texture;gu.map.value=ctex2;gu.prog.value=pr;gu.hovu.value=-1;knob.position.x=BAR.x0+(BAR.x1-BAR.x0)*pr;ku.run.value=0;ku.hov.value=0;ku.br.value=nb;gu.kb.value=nb;ku.off.value=k.soon?1:0;keyCap.position.y=TOP+.0092;keyCol.position.y=TOP+.0045;
    SNOW.on.value=snowOn;snow.visible=snowOn>0;roomGrain.visible=!!(eye&&k.look&&TUNE.rgrain>0);screen.visible=!1;g.o.visible=!1;for(const m of marb)m.u.dim.value=1;Rn.setClearAlpha(0);
    draw();
    Rn.setRenderTarget(o.rt);Rn.setClearAlpha(o.ca);RED.copy(o.r);HK.value=o.hk;NIGHT.value=o.n;ENV.value=o.env;gu.map.value=o.map;gu.prog.value=o.prog;gu.hovu.value=o.hovu;gu.kb.value=o.kb;ku.br.value=o.br;knob.position.x=o.kx;ku.run.value=o.run;ku.hov.value=o.hov;ku.off.value=o.off;keyCap.position.y=o.ky;keyCol.position.y=o.cy;
    SNOW.on.value=o.son;snow.visible=o.sv;roomGrain.visible=gw;screen.visible=!0;g.o.visible=!0;marb.forEach((m,j)=>{m.u.dim.value=o.dim[j]})};
  /* sound is made at the first press, so that press is heard too. The worlds' own tones still wait for the marbles */
  let SND=null;const snd=()=>{if(SND)return SND;const a=vp();if(a){SND=mkSound(a);SND.set(quiet?0:1)}return SND};
  const TIP=new Quaternion().setFromAxisAngle(new W(1,0,0),-.84),tq=new Quaternion,ax=new W,m4=new Matrix4,dirA=new W,dirB=new W,AIM=new W,NRM=new W;const RISE=.8,FLOAT=new W;screen.renderOrder=-2;let rise=0,fly=null,flyT=0,mOpen=!1,lean=0,barU=-1,keyDown=0,lastSec=-1,scrub=null,kw=0,brT=0;
  const R0=()=>TUNE.size/1e3;
  for(const g of marb){g.lv=new W;g.vv=new W;g.t=0;g.side=1;g.from=new W;g.pw=new W;g.on=!1}
  const fresh=g=>{g.r=R0();g.u.m.value=0;g.u.al.value=1;g.u.roomk.value=0;g.u.scrk.value=0;g.o.material.depthTest=!0;g.o.material.transparent=!0;g.o.renderOrder=6;g.lv.set(0,0,0)};
  /* a star lets go, and slows as it nears, until it is a marble a hand's width over the bowl */
  /* a marble comes up through the hatch with a small toss toward its side, and the bowl does the rest */
  const drop=(g,side,wait)=>{fresh(g);g.st="pop";g.t=-wait;g.side=side;g.q.set(.3*side,.5,.2,.7).normalize();g.rung=!1;g.w=1;g.p.set(BC.x,FLOORY-.2,BC.z)};let hatO=0;
  function lift(i){const g=marb[i];if(fly||g.st!=="rest"&&g.st!=="air")return;scrub=null;if(playing)press();fly=g;g.st="fly";cdirty=!0;g.from.copy(g.p);flyT=0;rise=0;cubeOK=!1;hold=null;g.u.roomc.value=CUBE.texture;g.u.envn.value=env2.texture;const s=snd();s&&s.lift(i,RISE+TUNE.lift)}
  function pick(i){i=wrap(i);if(i===at)return;open=!0;lift(i)}
  const press=()=>{const k=KIT[at];if(k.lost||k.soon||fly)return;playing=!playing;playing?(k.done=!1,run(k)):(k.video.pause(),open=!0);keyDown=1;cdirty=!0};
  /* jump first, then play: a film that has run out would otherwise start again from the top */
  const seek=u=>{const k=KIT[at];if(k.lost||k.soon||fly)return;k.done=!1;const v=k.video,go=()=>{try{v.currentTime=f0(k)+Math.min(u,.995)*fdur(k)}catch(e){}};k.real?v.getAttribute("src")&&!k.cold?go():(k.jump=f0(k)+Math.min(u,.995)*fdur(k)):fdur(k)?go():v.addEventListener("loadedmetadata",go,{once:!0});playing||press()};
  /* a film that has run out goes back to the start of its bar and offers to play again, as the Driverless room does */
  KIT.forEach(k=>k.video.addEventListener("ended",()=>{k.cold=!0;if(KIT[at]!==k)return;playing=!1;open=!0;k.done=!0;scrub=null;cdirty=!0}));
  const prog=k=>{const du=fdur(k);return k.done||!du?0:Math.min(1,ftime(k)/du)};
  /* where a line of sight meets the deck's top, as a place along the time bar. While the bar is held, how near the line it lands does not matter */
  const barAt=ray=>{const o=ray.ray.origin,d=ray.ray.direction;if(d.y>-.02)return null;const t=(org.y+TOP-o.y)/d.y;return t>0&&t<4?Math.max(0,Math.min(1,(o.x+d.x*t-org.x-BAR.x0)/(BAR.x1-BAR.x0))):null};
  U.rest.value=KIT[0].still;U.map.value=KIT[0].tex;look(0);

  return{
    use:press,pick,lift,seek,TUNE,marb,KEY,BAR,TOP,show(){open=!0},step:d=>pick(at+d),mkSound,
    click(){const s=snd();hot===null||(hot==="play"?(press(),s&&s.hit("key",.13,-.3,playing?1:.84)):hot==="bar"?(seek(barU),s&&s.hit("podium",.09,barU-.5)):pick(hot))},
    /* press: on the bar it takes hold of the film and drags it, with the dot at the middle of the screen or with a finger. Anything else is a click */
    down(ray,barOnly){if(ray&&!this.aim(ray))return!1;if(hot==="bar"){scrub={u:barU,touch:!!ray};seek(barU);const s=snd();s&&s.hit("podium",.09,barU-.5);return!0}if(!ray&&!barOnly)this.click();return!1},
    drag(ray){if(scrub){const u=barAt(ray);u!==null&&(scrub.u=u)}},
    up(){scrub=null},
    aim(ray){
      if(scrub){if(!scrub.touch){const u=barAt(ray);u!==null&&(scrub.u=u)}hot!=="bar"&&(cdirty=!0);hot="bar";barU=scrub.u;return!0}
      const was=hot;hot=null;barU=-1;let best=3.6;
      if(open&&!fly)for(const g of marb)if(g.st==="rest"){const q=ray.ray.distanceSqToPoint(TMP.copy(g.p).add(org)),r=g.r*(coarse?1.5:1.1);if(q<r*r){const d=TMP.distanceTo(Mn.position)+Math.sqrt(q);d<best&&(best=d,hot=g.i)}}
      if(hot===null&&!fly&&ray.ray.direction.y<-.05){const o=ray.ray.origin,d=ray.ray.direction,t=(org.y+TOP-o.y)/d.y;if(t>0&&t<3.2){const x=o.x+d.x*t-org.x,z=o.z+d.z*t-org.z,f=coarse?1.7:1.2;
        if(Math.hypot(x-KEY.x,z-KEY.z)<KEY.r*1.15*f){/* a key that does nothing is not a target */KIT[at].soon||KIT[at].lost||(hot="play")}
        else if(Math.abs(z-BAR.z)<.019*f&&x>BAR.x0-.015&&x<BAR.x1+.015&&!KIT[at].lost&&!KIT[at].soon){hot="bar";barU=Math.max(0,Math.min(1,(x-BAR.x0)/(BAR.x1-BAR.x0)))}}}
      was!==hot&&(cdirty=!0);
      return hot!==null},
    verb:()=>hot==="play"?KIT[at].soon?"Coming soon":KIT[at].lost?"The film did not load":playing?"Click to pause":"Click to play":"",
    walk(p,r,edge){
      if(fly){/* you stand still while a world comes to you */hold||(hold=[p.x,p.z]);p.x=hold[0];p.z=hold[1];p.vx=p.vz=0;return!0}
      let lx=p.x,lz=p.z-Z0;const rr=Math.hypot(lx,lz),lim=DECK-.4;
      if(rr>lim){let nx=lx*lim/rr,nz=lz*lim/rr;const wx=Math.max(-.4,Math.min(.4,lx)),wz=Math.max(0,lz);
        (lx-wx)*(lx-wx)+(lz-wz)*(lz-wz)<(lx-nx)*(lx-nx)+(lz-nz)*(lz-nz)&&(nx=wx,nz=wz);lx=nx,lz=nz}
      lz>DOOR-.9&&(lz=DOOR-.9);
      {const c=Math.hypot(lx,lz-CONSOLE_Z);if(c<.42){const k=.42/Math.max(c,.001);lx*=k,lz=CONSOLE_Z+(lz-CONSOLE_Z)*k}}
      p.x=lx,p.z=lz+Z0;return!0},
    tick(dt,now){
      const p=Mn.position,k=KIT[at],ease=(a,b,s)=>a+(b-a)*(1-Math.exp(-dt*s));
      if(!warm&&ready){warm=!0;paint(prevRT[1])}
      G.visible=!0;fov+=(Math.min(1,Math.max(0,-p.z/6))*16-fov)*Math.min(1,dt*3);
      U.lit.value=Math.min(1,U.lit.value+(KIT[at].ready?dt/1.2:0));
      U.sw.value=Math.min(1,U.sw.value+dt/2.6);
      if(k.real){const v=k.video,q=k.real;
        /* the first part of the film is fetched as soon as this world is yours; the film starts once it has a source */
        open&&!k.lost&&q.load==="idle"&&loadReal(k);
        if(playing&&k.go&&v.getAttribute("src")){k.go=!1;
          if(k.cold||k.jump!=null){try{v.currentTime=k.jump!=null?k.jump:q.start}catch(e){}k.jump=null;k.cold=!1}
          v.muted=!1;const pr=v.play();pr&&pr.catch&&pr.catch(()=>{})}}
      for(const w of KIT)if(w.wired){w.fg.gain.setTargetAtTime(quiet||!(playing&&w===k)?0:1,actx.currentTime,.2);w.pan&&listener()}else if(w.real)w.video.muted=quiet||!(playing&&w===k);
      const on=playing&&k.video.readyState>=2&&!k.video.paused;
      U.fade.value=on?Math.min(1,U.fade.value+dt/1.4):playing?U.fade.value:Math.max(.0,U.fade.value-dt/1.2);
      NIGHT.value=ease(NIGHT.value,playing?1:0,1.6);
      /* nothing shows until the first film has been stopped or has run out */
      DT.value=(DT.value+dt)%3600;document.body.classList.toggle("open",open);
      const s=snd(),up=open&&!playing;CAMR.copy(p).sub(org);s&&s.level(quiet?0:1);
      if(open&&!mOpen){mOpen=!0;let n=0;for(const g of marb)if(g.i!==at)drop(g,n?1:-1,n++*.2+.2)}
      /* the bowl: each marble's centre stays inside a sphere, and inside the rim */
      const live=marb.filter(g=>g.st==="air"||g.st==="rest"),H=6,h=dt/H;let sp=0,sx=0;
      for(let n=0;n<H;n++){for(const g of live){const r=g.r,v=g.lv,P=g.p;v.y-=5.4*h;/* the bowl is a touch deeper from side to side than from front to back, so two marbles come to rest side by side */v.z-=26*(P.z-BC.z)*h;P.addScaledVector(v,h);g.on=!1;
          NRM.copy(P).sub(BC);const lim=BOWL.rs-r,d=NRM.length();
          if(d>lim&&P.y<RIMY+r*1.3){NRM.multiplyScalar(1/d);P.copy(BC).addScaledVector(NRM,lim);const q=v.dot(NRM);g.on=!0;
            if(q>0){if(q>.09){s&&s.hit("podium",Math.min(1,q*.5*TUNE.glass),(P.x-BC.x)*8);v.addScaledVector(NRM,-1.45*q)}else v.addScaledVector(NRM,-q)}
            v.multiplyScalar(Math.exp(-1.3*h))}
          /* over the bowl a marble has room to fly wide; the room closes in as it comes down to the rim */const hx=P.x-BC.x,hz=P.z-BC.z,hd=Math.hypot(hx,hz),hu=Math.max(0,Math.min(1,(P.y-RIMY-.008)/.102)),hm=RIM-r*.72+.045*hu*hu*(3-2*hu);if(hd>hm){const nx=hx/hd,nz=hz/hd,q=v.x*nx+v.z*nz;P.x=BC.x+nx*hm;P.z=BC.z+nz*hm;if(q>0){v.x-=1.3*q*nx;v.z-=1.3*q*nz}}}
        for(let a=0;a<live.length;a++)for(let b=a+1;b<live.length;b++){const A=live[a],B=live[b];TMP.copy(B.p).sub(A.p);const d=TMP.length(),o=A.r+B.r-d;if(o>0){TMP.multiplyScalar(1/d);A.p.addScaledVector(TMP,-o/2);B.p.addScaledVector(TMP,o/2);const q=TM2.copy(A.lv).sub(B.lv).dot(TMP);if(q>0){q>.02&&s&&s.hit("glass",Math.min(1,q*2.6*TUNE.glass),(A.p.x+B.p.x-2*BC.x)*5);A.lv.addScaledVector(TMP,-q*.86);B.lv.addScaledVector(TMP,q*.86)}}}}
        for(const K of marb)if(K.st==="pop"&&K.t>0)for(const A of live){TMP.copy(A.p).sub(K.p);const d=TMP.length(),o=A.r+K.r-d;if(o>0){TMP.multiplyScalar(1/d);A.p.addScaledVector(TMP,o);const q=A.lv.dot(TMP)-K.vv.dot(TMP);if(q<0){q<-.04&&s&&s.hit("glass",Math.min(1,-q*1.6*TUNE.glass),(A.p.x-BC.x)*5);A.lv.addScaledVector(TMP,-1.5*q)}}}
      for(const g of live){const q=g.lv.length();if(g.on&&q>sp)sp=q,sx=(g.p.x-BC.x)*8;
        if(g.on&&q>.002){NRM.copy(BC).sub(g.p).normalize();ax.crossVectors(NRM,g.lv).normalize();g.q.premultiply(tq.setFromAxisAngle(ax,q*dt/g.r))}
        if(g.st==="air"&&!g.on)g.q.premultiply(tq.setFromAxisAngle(ax.set(.25*g.side,.2,-g.side).normalize(),dt*6));
        if(g.st==="air"&&g.on&&q<.06)g.st="rest"}
      s&&s.roll(sp*TUNE.glass,Math.max(-1,Math.min(1,sx)));
      for(const g of marb){
        if(g.st==="pop"){g.t+=dt;if(g.t>0){const t=g.t;if(!g.rung){g.rung=!0;s&&s.hit("podium",.13,g.side*.25)}
/* thrown well clear of the bowl, a hand's width up, so it has a real drop to come back down: a knock, a bounce, a roll */
            const v0=g.side<0?2.02:1.86,lat=g.side<0?.120:.133;g.vv.set(g.side*lat,v0-5.4*t,g.side*.02);g.p.set(BC.x+g.side*(.012+lat*t),FLOORY-R0()-.006+v0*t-2.7*t*t,BC.z+g.side*.02*t);
            if(g.p.y>=FLOORY+R0()+.002){g.st="air";g.lv.copy(g.vv)}}}
        if(g.st==="star"){g.t+=dt/2.7;const q=Math.max(0,Math.min(1,g.t)),e=.84*(1-Math.pow(1-q,3))+.16*q;TM2.copy(g.p);g.p.lerpVectors(g.from,g.pw,e);g.p.x+=Math.sin(e*Math.PI)*.35*g.side;g.w=Math.min(1,Math.max(0,(q-.42)/.4));g.w=g.w*g.w*(3-2*g.w);
          g.s.visible=g.t>0;g.s.position.copy(g.p);g.s.quaternion.copy(Mn.quaternion);g.s.scale.setScalar(.05+.10*g.p.distanceTo(CAMR));g.s.material.uniforms.a.value=Math.min(1,g.t*9)*(1-Math.pow(g.w,2));
          if(q>=1){/* let go while still moving: what it was doing, it keeps doing */g.st="air";g.s.visible=!1;g.w=1;/* it keeps its fall, not its drift, so the two land apart and roll together */g.lv.set(0,Math.max(-.9,Math.min(0,g.vv.y)),0)}else g.vv.copy(g.p).sub(TM2).multiplyScalar(1/Math.max(dt,.004))}
        if(g.st==="back"){/* the world you left, set down by the same hand */g.t=Math.min(1,g.t+dt/.7);const q=Math.max(0,g.t),e=q*q*(2-q);AIM.copy(g.p);TM2.set(.03,-.27,-.30).applyQuaternion(Mn.quaternion).add(CAMR);g.p.lerpVectors(TM2,g.pw,e);g.p.y+=.05*Math.sin(Math.PI*e);g.w=1;if(g.t>=1){g.st="air";g.lv.set(g.vv.x*.15,Math.max(-.9,Math.min(0,g.vv.y)),g.vv.z*.15)}else g.vv.copy(g.p).sub(AIM).multiplyScalar(1/Math.max(dt,.004))}
        if(g===fly&&rise<1){/* it leaves the bowl as a thing: up to the height of your eye, clear of the deck and the rails */
          rise=Math.min(1,rise+dt/RISE);const e=rise*rise*(3-2*rise);FLOAT.set(BC.x*.5,CAMR.y-.03,BC.z+.16);g.p.lerpVectors(g.from,FLOAT,e);g.p.x+=.03*Math.sin(Math.PI*e);{const q=Math.max(0,Math.min(1,(rise-.3)/.7));g.u.roomk.value=cubeOK?q*q*(3-2*q):0}
          if(rise>=1){/* from here it is a window, drawn over everything it covers. Outside its edge the room you are in is untouched;
            inside it is the next room, deck, rails and sky, and the edge passes over you */
            g.from.copy(g.p);const M=g.o.material;M.depthTest=!1;M.depthWrite=!1;g.o.renderOrder=9;g.u.roomk.value=1}}
        else if(g===fly){flyT=Math.min(1,flyT+dt/TUNE.lift);const q=flyT,es=q*q*q*(q*(6*q-15)+10),e=q*q*(2-q),d0=g.from.distanceTo(CAMR),d=d0+(.63-d0)*es;
          /* it opens at a steady pace, its size in the eye growing by about the same ratio every moment, right to the end: it does not slow
             down to arrive, it passes over you. It stays where you look */
          const a0=Math.log(Math.tan(Math.asin(Math.min(.9,R0()/d0)))),/* it ends when its rim, and the band of bent glass inside the rim, are just outside the corners of this screen */
            thE=Math.min(1.45,Math.asin(Math.min(.999,Math.sin(Math.atan(Math.tan(Mn.fov*Math.PI/360)*Math.hypot(1,Mn.aspect))+.06)/.96))),a1=Math.log(Math.tan(thE)),th=Math.atan(Math.exp(a0+(a1-a0)*e));
          dirA.copy(g.from).sub(CAMR).normalize();dirB.set(0,0,-1).applyQuaternion(Mn.quaternion);const k=Math.min(1,es*1.35),z=k*k*(3-2*k);dirA.lerp(dirB,z).normalize();
          /* by the end the rim is well outside the view on every side. The ball backs off as it swells, so its near wall never reaches the eye */
          const dd=Math.max(d,.058/(1-Math.sin(th)));
          g.p.copy(CAMR).addScaledVector(dirA,dd);g.p.y+=.035*Math.sin(Math.PI*Math.min(1,q*1.6))*(1-es);g.r=dd*Math.sin(th);g.u.m.value=Math.max(0,Math.min(1,(e-.26)/.64));
          if(flyT>=1){const was=marb[at],o=marb.find(m=>m!==g&&m!==was);swap(g.i,!1);look(g.i);kw=KIT[g.i].soon||KIT[g.i].lost?0:1;NIGHT.value=0;SNOW.on.value=KIT[g.i].id==="marshall"?1:0;U.sw.value=1;U.nxm.value=0;g.st="off";g.o.visible=!1;g.o.material.depthWrite=!0;fresh(g);fly=null;fresh(was);was.st="back";was.t=-.06;was.side=o&&o.p.x<BC.x?1:-1;was.pw.set(BC.x+was.side*.034,RIMY+.085,BC.z);was.q.copy(TIP)}}
        if(g.st==="out"){g.p.copy(CAMR).addScaledVector(TMP.set(0,0,-1).applyQuaternion(Mn.quaternion),.63);g.r=.63*Math.sin(1.13);g.u.al.value-=dt/1.1;if(g.u.al.value<=0){g.st="off";g.u.al.value=1}}
        const on=g.st!=="off";g.o.visible=on&&g.w>.01&&!((g.st==="star"||g.st==="pop")&&g.t<=0);if(!on){g.s.visible=!1;continue}
        g.h=ease(g.h,hot===g.i?1:0,9);g.u.hot.value=g.h;g.u.dim.value=1-.86*NIGHT.value;g.u.bend.value=TUNE.bend;
        if(g.st==="rest"){const want=R0();g.r+=(want-g.r)*Math.min(1,dt*6)}
        const still=g.st==="rest"&&g.lv.length()<.03;if(still||g===fly){/* at rest a marble tips its picture up toward you. Lifted, it comes upright within the rise, while it is still small, and is then locked to the room's own directions: its picture must not turn as it comes to the eye */g===fly?tq.identity():tq.copy(TIP);g.q.slerp(tq,1-Math.exp(-dt*(g===fly?8:1.4)));g===fly&&rise>=1&&g.q.identity()}
        g.u.rot.value.setFromMatrix4(m4.makeRotationFromQuaternion(tq.copy(g.q).invert()));
        g.o.position.copy(g.p);g.st==="rest"&&(g.o.position.y+=.0045*g.h);g.o.scale.setScalar(Math.max(1e-4,g.r*g.w));g.u.radius.value=g.r*g.w}
      {let want=0;for(const g of marb)if(g.st==="pop"&&g.t>-.17)want=1;hatO+=Math.sign(want-hatO)*Math.min(Math.abs(want-hatO),dt/.15);bu.hat.value=HR*hatO*hatO*(3-2*hatO)}
      /* what the marbles do to the bowl */
      {let n=0;bu.m0.value.w=bu.m1.value.w=0;for(const g of marb)if(n<2&&(g.st==="air"||g.st==="rest"||g.st==="star"&&g.w>.05||g.st==="pop"&&g.t>0||g.st==="back"||g===fly&&rise<1)){(n?bu.m1:bu.m0).value.set(g.p.x,g.p.y,g.p.z,g===fly?R0():g.r*g.w);(n?bu.f1:bu.f0).value=KIT[g.i].small;n++}}
      /* every world is audible from inside its glass; go in and it opens around you */
      if(s)KIT.forEach((k,i)=>{const g=marb[i],here=i===at,a=TUNE.air;let v=0,c=500,x=0;if(g===fly){const q=g.u.m.value;v=.10+.55*q*q;c=700*Math.pow(24,q)}else if(here&&g.st!=="back"){v=fly?.55*(1-fly.u.m.value*.92):.55;c=fly?16000*Math.pow(.03,fly.u.m.value):16000}else if(g.st==="rest"||g.st==="air"||g.st==="back"){v=.018+.13*g.h;c=420+900*g.h;x=g.p.x*3}
        s.worlds[i](up?v*a*.62:0,c,Math.max(-1,Math.min(1,x)),here||g===fly?.12:.25)});
      KIT.forEach((k,i)=>{const h=k.hv,cur=i===at,fl=!!fly&&fly.i===i,want=open&&up&&(cur?U.live.value>0:fl);
        if(k.img){/* its full picture is a still, fetched when the marbles first appear. Its marble shows the resting still, the same picture smaller */
          if(open&&!k.im){const im=k.im=new Image;im.onload=()=>{k.hi.dispose();k.hi.image=im;k.hi.needsUpdate=!0;Rn.initTexture(k.hi);k.hf=!0};im.src="f/"+(coarse?k.rest:k.img)}
          if(!cur&&!fl)k.hm=0;else if(k.hf)k.hm=Math.min(1,k.hm+dt/.4);return}
        /* the small loops are fetched on the way in, so a marble has its picture the moment it comes up */
        k.sv.getAttribute("src")||(k.sv.src="f/"+k.id+(k.v||"")+"-s.mp4",k.sv.preload="auto");
        if(open&&!h.getAttribute("src"))h.src="f/"+k.id+(k.v||"")+"-l.mp4",h.preload="auto";
        if(want&&h.paused){if(!cur||!k.hf){k.hf=!1;try{const D=h.duration;D>0&&isFinite(D)&&(h.currentTime=(k.sv.currentTime+.1)%D)}catch(e){}}h.play().catch(()=>{})}
        if(!want&&!h.paused)h.pause();
        if(!cur&&!fl)k.hm=0,k.hf=!1;else if(k.hf)k.hm=Math.min(1,k.hm+dt/.4)});
      U.pch.value=KIT[at].hi;U.pcm.value=KIT[at].hm;
      if(open)KIT.forEach((k,i)=>{if(k.img)return;const v=k.sv,use=up&&(i===at?U.live.value>0||!!fly:!0);if(open&&!v.getAttribute("src"))v.src="f/"+k.id+(k.v||"")+"-s.mp4",v.preload="auto";use?v.paused&&v.play().catch(()=>{}):v.paused||v.pause()});
      SNOW.t.value+=dt;SNOW.on.value=ease(SNOW.on.value,k.id==="marshall"&&!playing?1:0,k.id==="marshall"&&!playing?.7:1.4);snow.visible=SNOW.on.value>.01;SNOW.px.value=Rn.getDrawingBufferSize(new Se).y/(2*Math.tan(Mn.fov*Math.PI/360));
      /* Orson's grains. The scan is fetched when the marbles first appear and runs only while his film is in sight. 24 times a second the
         film's grain jumps to a new place and its exposure flickers by 2.25% either way; the room's two layers take turns to move */
      {const gv=KIT.grainV,need=KIT[at].look||!!(fly&&KIT[fly.i].look);if(open&&!gv.getAttribute("src"))gv.src="f/grain35.mp4",gv.preload="auto";
        if(need&&gv.paused&&gv.getAttribute("src"))gv.play().catch(()=>{});else if(!need&&!gv.paused)gv.pause();
        const ft=Math.floor(now*24);gHold||window.__gh||(GT.value=ft%4096);if(need&&ft!==gFr&&!gHold&&!window.__gh){gFr=ft;U.goff.value.set(Math.random(),Math.random());U.expo.value=1+(Math.random()-.5)*.045;(ft%2?GR.a:GR.b).value.set(Math.floor(Math.random()*512)/512,Math.floor(Math.random()*512)/512)}
        const tn=Math.tan(Mn.fov*Math.PI/360);GR.t.value.set(tn*Mn.aspect,tn);GR.gPx.value=Rn.domElement.height/2/tn;GR.R.value.setFromMatrix4(Mn.matrixWorld);GR.ball.value.set(org.x,org.y+1.7,org.z,R);GR.k.value=TUNE.rgrain/100;
        roomGrain.visible=!!KIT[at].look&&TUNE.rgrain>0}
      /* key, bar and clock */
      {const v=k.video,du=fdur(k),pr=scrub?scrub.u:prog(k);
        /* the bar is held: the film follows it, one jump at a time */
        if(scrub&&du&&!k.lost&&!k.soon){const t=f0(k)+Math.min(scrub.u,.995)*du;if(k.real&&(k.cold||!v.getAttribute("src")))k.jump=t;else if(!v.seeking&&Math.abs(v.currentTime-t)>.04)try{v.currentTime=t}catch(e){}}
        gu.prog.value=pr;gu.bufu.value=k.real&&du&&k.video.getAttribute("src")?Math.max(0,Math.min(1,(k.video.currentTime+ahead(k.video,k.video.currentTime)-f0(k))/du)):0;gu.hovu.value=hot==="bar"?barU:-1;knob.position.x=BAR.x0+(BAR.x1-BAR.x0)*pr;
        const sec=Math.floor(k.done?0:ftime(k))+1e3*Math.round(du)+(k.done?5e5:0)+1e6*TUNE.clock;sec!==lastSec&&(lastSec=sec,cdirty=!0);
        /* the key breathes while it waits to be pressed, and a ring of its light opens and closes on the glass round it */
        kw=ease(kw,!playing&&!k.soon&&!k.lost?1:0,3);brT=(brT+dt*2.2)%(2*Math.PI);ku.br.value=kw*(.5-.5*Math.cos(brT));
        keyDown=Math.max(0,keyDown-dt/.18);const ky=-.0035*Math.sin(Math.PI*keyDown);keyCap.position.y=TOP+.0092+ky;keyCol.position.y=TOP+.0045+ky;
        ku.hov.value=ease(ku.hov.value,hot==="play"&&!k.soon?1:0,10);ku.run.value=on?1:playing?2:0;ku.off.value=k.soon?1:0;gu.kb.value=Math.max(ku.br.value,ku.hov.value)}
      const key=[at,U.live.value&&!playing?DT.value:0,U.sw.value,U.fade.value,U.lit.value,on?k.video.currentTime:0].join();
      key!==lastKey&&(lastKey=key,paint(envRT));
      /* the next world's room, drawn aside for the inside of the marble: once all round as it lifts, then every frame at the eye's own view as it arrives */
      if(fly){const k2=KIT[fly.i];U.nx.value=k2.small;U.nxh.value=k2.hi;U.nxk.value=k2.hm;U.nlk.value=k2.look?1:.85;U.nxm.value=1;paint(env2);U.nxm.value=0;fly.u.fh.value=k2.hm;const scrDraw=()=>{Rn.getDrawingBufferSize(DB);if(!SCR||SCR.width!==DB.x||SCR.height!==DB.y){SCR&&SCR.dispose();SCR=new Zt(DB.x,DB.y,{samples:4,minFilter:1003,magFilter:1003,generateMipmaps:!1});SCR.isXRRenderTarget=!0;SCR.texture.colorSpace=SRGBColorSpace;SCR.texture.internalFormat="RGBA8"}Rn.setRenderTarget(SCR);Rn.render(scene,Mn)};if(!cubeOK){cubeOK=!0;drawPanel(cx2,ctex2,fly.i,null);aside(fly,0,()=>{cubeCam.position.copy(Mn.position);cubeCam.update(Rn,scene)})}
        /* the eye's own view of the next room, every frame from the first, so nothing is built or warmed up mid flight */
        aside(fly,k2.id==="marshall"?1:0,scrDraw,!0);fly.u.scr.value=SCR.texture;fly.u.scrk.value=1}
      cdirty&&(cdirty=!1,drawPanel(cx,ctex,at,hot,fly?fly.i:null));
    },
    sound(off){quiet=off},get fov(){return fov},get SCR(){return SCR},grainHold(v){gHold=v},get scrub(){return scrub&&scrub.u},loops:()=>KIT.map(k=>[k.id,+k.hm.toFixed(2),k.hf,k.hv.readyState,+k.hv.currentTime.toFixed(2),+k.sv.currentTime.toFixed(2)]),vid:()=>KIT[at].video,
    filmPaused:i=>KIT[i].video.paused,state:()=>({real:KIT[at].real?{load:KIT[at].real.load,mb:+(KIT[at].real.loaded/1048576).toFixed(1),src:KIT[at].real.cur&&KIT[at].real.cur.name,wired:!!KIT[at].wired,why:KIT[at].real.why,ft:+ftime(KIT[at]).toFixed(1),buf:+bufEnd(KIT[at].video).toFixed(1),muted:KIT[at].video.muted}:null,fq:fly?fly.q.toArray().map(v=>+v.toFixed(3)):null,at:KIT[at].id,scrub:scrub&&+scrub.u.toFixed(2),done:!!KIT[at].done,playing,ready,fade:+U.fade.value.toFixed(2),hot,barU:+barU.toFixed(2),t:+KIT[at].video.currentTime.toFixed(2),open,marb:marb.map(g=>g.st+" "+(g.p.x-BC.x).toFixed(3)+","+(g.p.y-RIMY).toFixed(3)+","+(g.p.z-BC.z).toFixed(3)),fly:+flyT.toFixed(2),live:U.live.value,snd:!!SND})
  };
}