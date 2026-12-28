// Cabinet of Curiosities, neon. One module: makeCabinet({T, tall}) returns a group in metres,
// floor at y 0, front facing +z. Wide version is 4.6 m across and 3.5 m high.
// Every material writes linear HDR light and adds no three.js lights to the room.
export const TROPHIES=[
 {id:'rainbow',name:'RAINBOW BUTTERFLY KILLER',rows:['RAINBOW','BUTTERFLY','KILLER'],hero:['RAINBOW','BUTTERFLY KILLER'],rainbow:1},
 {id:'willy',name:'WILLY’S REVOLVER',rows:["WILLY'S",'REVOLVER'],hero:["WILLY'S REVOLVER"]},
 {id:'tape',name:'GUEST TAPE',rows:['GUEST','TAPE'],hero:['GUEST TAPE']},
 {id:'pianist',name:'11:11 PIANO LOVER',rows:['11:11','PIANO LOVER'],hero:['11:11','PIANO LOVER']},
 {id:'critic',name:'ART CRITIC',rows:['ART','CRITIC'],hero:['ART CRITIC']},
 {id:'swap',name:'ART CRITIC II',rows:['ART CRITIC','II'],hero:['ART CRITIC II']},
 {id:'demon',name:'ART CRITIC III',rows:['ART CRITIC','III'],hero:['ART CRITIC III']},
 {id:'fire',name:'ART CRITIC 4EVER',rows:['ART CRITIC','4EVER'],hero:['ART CRITIC','4EVER']}
];
const {sin,cos,abs,min,max,PI,floor,hypot,exp,sqrt,atan2}=Math,TAU=PI*2;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const rnd=n=>{const s=sin(n*127.1+3.7)*43758.5453;return s-floor(s)};

/* ---------- lettering: bent tube, drawn as centre lines so any word can stretch without getting fatter ---------- */
const GL={
 A:[.8,[[0,0],[0,1],[1,1],[1,0]],[[.27,.4],[.73,.4]]],B:[.78,[[0,0],[0,1],[.88,1],[.88,.53],[.27,.53]],[[.6,.53],[1,.53],[1,0],[0,0]]],
 C:[.74,[[1,1],[0,1],[0,0],[1,0]]],E:[.7,[[1,1],[0,1],[0,0],[1,0]],[[.27,.5],[.88,.5]]],F:[.68,[[1,1],[0,1],[0,0]],[[.27,.5],[.88,.5]]],
 G:[.78,[[1,1],[0,1],[0,0],[1,0],[1,.47],[.52,.47]]],I:[0,[[0,1],[0,0]]],K:[.74,[[0,0],[0,1]],[[1,1],[.24,.5],[1,0]]],L:[.66,[[0,1],[0,0],[1,0]]],
 N:[.8,[[0,0],[0,1],[1,0],[1,1]]],O:[.8,[[.5,1],[1,1],[1,0],[0,0],[0,1],[.5,1]]],P:[.74,[[0,0],[0,1],[1,1],[1,.43],[.27,.43]]],
 R:[.76,[[0,0],[0,1],[1,1],[1,.45],[.27,.45]],[[.56,.45],[1,0]]],S:[.74,[[1,1],[0,1],[0,.5],[1,.5],[1,0],[0,0]]],T:[.78,[[0,1],[1,1]],[[.5,.82],[.5,0]]],
 U:[.78,[[0,1],[0,0],[1,0],[1,1]]],V:[.82,[[0,1],[.5,0],[1,1]]],W:[1.05,[[0,1],[0,0],[1,0],[1,1]],[[.5,.2],[.5,.86]]],Y:[.78,[[0,1],[0,.48],[1,.48],[1,1]],[[.5,.3],[.5,0]]],
 1:[.24,[[0,.76],[1,1],[1,0]]],4:[.76,[[.25,1],[0,.33],[1,.33]],[[.72,.66],[.72,0]]],':':[0,[[0,.72],[0,.66]],[[0,.34],[0,.28]]],"'":[0,[[0,1],[0,.78]]]};
function bend(p,r){ // round every inner corner
 const o=[p[0]];
 for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],c=p[i+1],u=hypot(a[0]-b[0],a[1]-b[1]),v=hypot(c[0]-b[0],c[1]-b[1]),q=min(r,u*.5,v*.5);
  const s=[b[0]+(a[0]-b[0])*q/u,b[1]+(a[1]-b[1])*q/u],e=[b[0]+(c[0]-b[0])*q/v,b[1]+(c[1]-b[1])*q/v];
  for(let k=0;k<=6;k++){const t=k/6,w=1-t;o.push([w*w*s[0]+2*w*t*b[0]+t*t*e[0],w*w*s[1]+2*w*t*b[1]+t*t*e[1]])}}
 o.push(p[p.length-1]);return o}
// one row set to an exact width; the letters widen, the tube and the gaps do not
function row(text,W,H,gap,y0,out,maxStretch=2.4){
 const L=[...text],nat=L.reduce((s,c)=>s+(c===' '?.42:GL[c][0]),0)*H,gaps=gap*H*(L.length-1);
 let k=(W-gaps)/nat,g=gap*H;if(k>maxStretch){k=maxStretch;g=(W-nat*k)/(L.length-1);if(g>gap*H*1.25)g=gap*H*1.25}
 let x=-(nat*k+g*(L.length-1))/2;
 for(const c of L){if(c===' '){x+=.42*H*k+g;continue}const [w,...ps]=GL[c],ww=w*H*(c==='1'?1:k);
  for(const p of ps)out.push(bend(p.map(([a,b])=>[x+a*ww,y0+b*H]),c==='N'||c==='V'||c==='K'||c==='4'||c==='1'?.07*H:.3*H));x+=w*H*k+g}
 }
function titleField(T,rows,W,H,lead,gap,margin,ppm,stretch){
 const paths=[];rows.forEach((r,i)=>row(r,W,H,gap,(rows.length-1-i)*(H+lead),paths,stretch));
 const HH=rows.length*H+(rows.length-1)*lead,w=W+margin*2,h=HH+margin*2,nx=Math.ceil(w*ppm),ny=Math.ceil(h*ppm);
 const d=new Float32Array(nx*ny).fill(9),along=new Float32Array(nx*ny);let run=0;
 for(const p of paths)for(let i=1;i<p.length;i++){const [ax,ay]=p[i-1],[bx,by]=p[i],vx=bx-ax,vy=by-ay,l2=vx*vx+vy*vy+1e-12,l=sqrt(l2);
  const X=q=>(q+w/2)*ppm-.5,Y=q=>(q+margin)*ppm-.5,m=margin;
  const x0=max(0,floor(X(min(ax,bx)-m))),x1=min(nx-1,Math.ceil(X(max(ax,bx)+m))),y0=max(0,floor(Y(min(ay,by)-m))),y1=min(ny-1,Math.ceil(Y(max(ay,by)+m)));
  for(let j=y0;j<=y1;j++){const py=(j+.5)/ppm-margin-ay;for(let q=x0;q<=x1;q++){const px=(q+.5)/ppm-w/2-ax,t=clamp((px*vx+py*vy)/l2),e=hypot(px-vx*t,py-vy*t),k=j*nx+q;if(e<d[k]){d[k]=e;along[k]=run+l*t}}}
  run+=l}
 const a=new Uint16Array(nx*ny*2),hf=T.DataUtils.toHalfFloat;for(let i=0;i<nx*ny;i++){a[i*2]=hf(min(d[i],1));a[i*2+1]=hf(along[i]/run)}
 const tex=new T.DataTexture(a,nx,ny,T.RGFormat,T.HalfFloatType);tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 return {tex,w,h,HH}}

/* ---------- the eight sculptures. Each draws itself into a pen every frame ---------- */
const spline=(p,n,closed)=>{const o=[],m=p.length;for(let i=0;i<=n;i++){const u=i/n*(closed?m:m-1),k=min(floor(u),closed?m-1:m-2),t=u-k,g=j=>closed?p[(j+m*2)%m]:p[clamp(j,0,m-1)],a=g(k-1),b=g(k),c=g(k+1),d=g(k+2);
 o.push([0,1].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t)))}return o};
const WU=spline([[.05,.06],[.24,.42],[.58,.80],[.93,.90],[1.02,.66],[.86,.28],[.48,.04]],26,true);
const WL=spline([[.05,-.04],[.40,-.02],[.76,-.18],[.80,-.48],[.60,-.90],[.47,-.62],[.22,-.44]],26,true);
const GUN=[[-.40,.33],[.98,.33],[.98,.17],[.22,.17],[.22,-.09],[-.20,-.11],[-.34,-.16],[-.42,-.36],[-.50,-.74],[-.74,-.80],[-.86,-.70],[-.74,-.36],[-.62,-.05],[-.60,.14],[-.52,.26]];
const GUARD=spline([[-.22,-.12],[-.23,-.30],[-.06,-.35],[.08,-.26],[.10,-.10]],12);
const PIANO=(()=>{const c=spline([[-.62,-.86],[-.40,-1.03],[-.12,-.92],[.06,-.52],[.32,-.20],[.62,-.02]],20);return [[-.62,.56],...c,[.62,.56],[-.62,.56]]})();
const backAt=x=>{for(let i=2;i<PIANO.length-2;i++)if(PIANO[i+1][0]>=x&&PIANO[i][0]<=x)return mix(PIANO[i][1],PIANO[i+1][1],(x-PIANO[i][0])/(PIANO[i+1][0]-PIANO[i][0]+1e-6));return -.02};
const NSEG=560;
function Pen(){const d=new Float32Array(NSEG*8);let n=0,m=[1,0,0,0,1,0,0,0,1],o=[0,0,0];
 const X=(x,y,z)=>[m[0]*x+m[1]*y+m[2]*z+o[0],m[3]*x+m[4]*y+m[5]*z+o[1],m[6]*x+m[7]*y+m[8]*z+o[2]];
 const pen={d,get n(){return n},reset(){n=0;m=[1,0,0,0,1,0,0,0,1];o=[0,0,0]},
  pose(yaw,pitch,roll=0,s=1,x=0,y=0,z=0){const a=cos(yaw),b=sin(yaw),c=cos(pitch),e=sin(pitch),f=cos(roll),g=sin(roll);
   m=[a*f+b*e*g,-a*g+b*e*f,b*c, c*g,c*f,-e, -b*f+a*e*g,b*g+a*e*f,a*c].map(v=>v*s);o=[x,y,z]},
  view(yaw,pitch,s=1,x=0,y=0,z=0){const a=cos(yaw),b=sin(yaw),c=cos(pitch),e=sin(pitch);m=[a,0,b, e*b,c,-e*a, -c*b,e,c*a].map(v=>v*s);o=[x,y,z]},
  line(a,b,I=1,h=0){if(n>=NSEG)return;const p=X(...a),q=X(...b),k=n++*8;d[k]=p[0];d[k+1]=p[1];d[k+2]=p[2];d[k+3]=q[0];d[k+4]=q[1];d[k+5]=q[2];d[k+6]=I;d[k+7]=h},
  path(p,I=1,h=0,dh=0){for(let i=1;i<p.length;i++)pen.line(p[i-1],p[i],typeof I==='function'?I(i/(p.length-1)):I,h+dh*i)},
  rect(w,h,z,I,sub=3,rx=0){const c=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>[x*cos(rx)-y*sin(rx),x*sin(rx)+y*cos(rx)]),p=[];for(let i=0;i<4;i++)for(let k=0;k<sub;k++)p.push([mix(c[i][0],c[(i+1)%4][0],k/sub),mix(c[i][1],c[(i+1)%4][1],k/sub),z]);p.push(p[0]);pen.path(p,I)},
  // stretch whatever was drawn over every slot, so any trophy can melt into any other
  fill(){const c=n;for(let i=NSEG-1;i>=0;i--){const s=floor(i*c/NSEG);if(s!==i)d.copyWithin(i*8,s*8,s*8+8)}n=NSEG}};
 return pen}
const circ=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n*TAU,i/n));
const DRAW=[
 (p,t)=>{ // butterfly: wing shells beat one after another from the outside in, held in a sight
  const yaw=.30*sin(t*.5);
  for(const s of [-1,1])for(let k=0;k<4;k++){const f=sin(t*2.5-k*.42),a=.30+.42*(.5+.5*f),q=Math.pow(.74,k);p.pose(yaw,-.18+.05*sin(t*.9),0,1,0,.03*sin(t*2.5),0);
   for(const [w,r] of [[WU,[.17,.13]],[WL,[.17,-.12]]]){const g=w.map(([x,y])=>{x=r[0]+(x-r[0])*q;y=r[1]+(y-r[1])*q;return [s*x*cos(a),y,x*sin(a)-.10]});p.path(g,1-.2*k,.001+k*.13+(w===WL?.45:0)+t*.05,.021)}}
  p.path([[0,-.46,.02],[0,-.2,.05],[0,.05,.07],[0,.2,.06]],1.25,.9);
  for(const s of [-1,1])p.path([[0,.2,.06],[s*.05,.36,.10],[s*.13,.5,.12],[s*.22,.56,.12]],.8,.9);
  const l=1.12+.03*sin(t*1.7);p.pose(yaw*.4,0,t*.12);p.path(circ(40,a=>[l*cos(a),l*sin(a),.16]),.5);
  for(let i=0;i<4;i++){const a=i*PI/2;p.line([1.2*cos(a),1.2*sin(a),.16],[.98*cos(a),.98*sin(a),.16],.85)}},
 (p,t)=>{ // revolver: the cylinder never stops; every few seconds it kicks and a ring leaves the muzzle
  const c=t%5.2,k=c<.9?exp(-c*6)*sin(min(1,c*14)*PI/2):0,yaw=-.34+.42*sin(t*.42);
  p.pose(yaw,.05,.10+k*.42,.98,-.06-k*.10,.12);
  for(const z of [-.075,.075])p.path(GUN.concat([GUN[0]]).map(([x,y])=>[x,y,z*(y<-.15?1.15:.7)]),z>0?1:.55);
  for(const i of [1,2,4,8,9,10,12])p.line([GUN[i][0],GUN[i][1],-.055],[GUN[i][0],GUN[i][1],.055],.5);
  p.path(GUARD.map(([x,y])=>[x,y,0]),.9);p.path([[-.08,-.12,0],[-.10,-.2,0],[-.05,-.27,0]],1);
  p.path([[-.46,.33,0],[-.56,.40,0],[-.68,.47,0],[-.70,.42,0],[-.55,.30,0]],1);p.path([[.90,.33,0],[.93,.39,0],[.97,.33,0]],1);
  p.path([[.22,.10,0],[.78,.10,0],[.78,.165,0]],.7);
  const spin=floor(t/5.2)*TAU/6+ss(0,.5,c-.25)*TAU/6+t*.35;
  for(const x of [-.17,.0,.17])p.path(circ(16,a=>[x,.10+.185*cos(a),.185*sin(a)]),x?.95:.4);
  for(let i=0;i<6;i++){const a=spin+i*TAU/6,y=.10+.185*cos(a),z=.185*sin(a);p.line([-.17,y,z],[.17,y,z],1);p.path(circ(6,b=>[.175,.10+.11*cos(a)+.04*cos(b),.11*sin(a)+.04*sin(b)]),.8)}
  for(let j=0;j<3;j++){const u=c*1.35-j*.12,q=clamp(u);if(u>0&&u<1)p.path(circ(18,a=>[1.02+q*.55,.25+(.06+.30*q)*cos(a),(.06+.30*q)*sin(a)]),(1-q)*(1.5-.4*j))}},
 (p,t)=>{ // guest tape: a cassette with its hubs turning, and the performance running through the window
  p.pose(.42*sin(t*.4),-.06,.04*sin(t*.7),1,0,.02);const W=1,H=.64,box=(w,h,r)=>{const o=[];for(const [x,y,a] of [[w-r,h-r,0],[r-w,h-r,PI/2],[r-w,r-h,PI],[w-r,r-h,PI*1.5]])for(let i=0;i<=4;i++)o.push([x+r*cos(a+i*PI/8),y+r*sin(a+i*PI/8)]);o.push(o[0]);return o};
  for(const z of [-.09,.09])p.path(box(W,H,.10).map(([x,y])=>[x,y,z]),z>0?1.1:.45);
  for(const [x,y] of [[1,1],[-1,1],[1,-1],[-1,-1]])p.line([x*(W-.03),y*(H-.03),-.09],[x*(W-.03),y*(H-.03),.09],.5);
  p.path([[-.62,-H,.09],[-.52,-.40,.12],[.52,-.40,.12],[.62,-H,.09]],.85);
  p.path(box(.84,.27,.26).map(([x,y])=>[x,y+.12,.10]),.7);
  for(const s of [-1,1]){const x=s*.52,y=.12,m=.5+.5*sin(t*.12),R=.185+.05*(s>0?m:1-m);
   p.path(circ(20,a=>[x+.15*cos(a),y+.15*sin(a),.10]),1.15);for(let k=0;k<3;k++)p.path(circ(18,a=>[x+(R+.03*k)*cos(a),y+(R+.03*k)*sin(a),.03]),.42);
   for(let j=0;j<6;j++){const a=-t*1.5+j*TAU/6;p.line([x+.085*cos(a),y+.085*sin(a),.10],[x+.15*cos(a),y+.15*sin(a),.10],1.1)}}
  const wave=u=>sin(u*37+t*9)*sin(u*11-t*2.3)*sin(u*5.1+t*1.1);
  for(let j=0;j<2;j++)p.path(Array.from({length:61},(_,i)=>{const u=i/60;return [(u-.5)*1.72,.47+(j?-1:1)*.11*sin(u*PI)*wave(u),.10]}),j?.7:1.2);
  for(let k=0;k<4;k++){const q=(t*.35+k/4)%1;p.path(box(W+.02+.10*q,H+.02+.10*q,.12+.06*q).map(([x,y])=>[x,y,.09+.5*q]),(1-q)*.38*ss(0,.15,q))}
  for(const x of [-.30,0,.30])p.path(circ(8,a=>[x+.035*cos(a),-.52+.035*sin(a),.11]),.8)},
 (p,t)=>{ // grand piano: a run goes up the keys, and the string above each one answers
  p.view(-1.02+.34*sin(t*.33),.36,1.02,-.06,-.16,0);
  const run=(t*.55)%1.35,hit=i=>{const d=run*22-i;return d>0?exp(-d*.42):0};
  for(const [y,I] of [[0,1],[-.17,.6]])p.path(PIANO.map(([x,z])=>[x,y,z]),I);
  const L=.82+.03*sin(t*.7);p.path(PIANO.map(([x,z])=>[-.62+(x+.62)*cos(L),.02+(x+.62)*sin(L),min(z,.24)]),.9);
  p.line([.42,0,-.05],[-.62+1.0*cos(L),.02+1.0*sin(L),-.05],.7);
  for(let i=0;i<22;i++){const x=-.55+i*.0524,h=hit(i),b=backAt(x)+.06,z0=.22;
   if(i%2===0)p.path([0,1,2,3,4,5].map(k=>{const u=k/5,z=mix(z0,b,u);return [x+.018*h*sin(u*PI*3)*sin(t*46),-.03+.05*h*sin(u*PI)*sin(t*39+i),z]}),.42+1.3*h);
   const d=-.05*h;p.path([[x-.021,.0+d*.2,.32],[x-.021,d,.54],[x+.021,d,.54],[x+.021,d*.2,.32]],.55+1.1*h)}
  for(const [x,z] of [[-.5,.42],[.5,.42],[-.34,-.82]])p.line([x,-.17,z],[x,-.62,z],.75)},
 (p,t)=>{ // Art Critic: a picture of a picture of a picture. It keeps going in
  p.pose(.42*sin(t*.45),.12*sin(t*.6),0);const f=(t*.22)%1,W=.98,H=.74;
  p.rect(W+.08,H+.08,.05,1.1,4);p.rect(W,H,.09,.7,4);
  let prev=null;for(let k=0;k<11;k++){const q=k-f+1;if(q<=0)continue;const s=Math.pow(.79,q),z=.05-1.25*(1-s),a=.16*q*sin(t*.38),I=ss(0,.6,q)*(1-.055*k)*ss(11,8,q);
   p.rect(W*s,H*s,z,I,3,a);const c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{x*=W*s;y*=H*s;return [x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z]});
   if(prev)c.forEach((v,i)=>p.line(prev[i],v,I*.26));prev=c}},
 (p,t)=>{ // II: two pictures change places by passing through each other
  const u=t*.55,e=.5-.5*cos(PI*min(1,(u%1)*1.35)),w=(floor(u)+e)*PI;
  for(let j=0;j<2;j++)for(let k=0;k<7;k++){const a=w+j*PI-k*.085*(1+2*sin(PI*e)),x=.44*cos(a),z=.62*sin(a),W=j?.36:.46,H=j?.50:.34;
   p.pose(.30*sin(t*.4)+.55*sin(a)*0,.10,0,1,0,0);const I=k?.42*Math.pow(.74,k):1.15,m=(1-k*.0);
   const q=[[-W,-H],[W,-H],[W,H],[-W,H]];for(const [g,J] of k?[[1,1]]:[[1,1],[.84,.75],[.66,.4]]){const pt=[];for(let i=0;i<4;i++)for(let n=0;n<4;n++){const X=mix(q[i][0],q[(i+1)%4][0],n/4)*g,Y=mix(q[i][1],q[(i+1)%4][1],n/4)*g;pt.push([x*1.02+X*cos(a*1)*.0+X*(.92+.08*cos(a)),Y+.24*sin(a+j)*.5,z+X*.25*sin(a)])}pt.push(pt[0]);p.path(pt,I*J*m)}}},
 (p,t)=>{ // III: a shot through the canvas. The cracks run, heal, and it is shot again
  const c=t%4.6,k=c<1.2?exp(-c*4.5)*sin(c*42):0,g=ss(0,.16,c)*(1-ss(3.6,4.5,c)),W=.98,H=.74;
  p.pose(.34*sin(t*.4)+k*.10,.06+k*.06,0,1,0,0,-abs(k)*.12);
  p.rect(W+.08,H+.08,0,1.1,4);p.rect(W-.03,H-.03,.06,.65,4);for(const [x,y] of [[1,1],[-1,1],[1,-1],[-1,-1]])p.line([x*(W+.08),y*(H+.08),0],[x*(W-.03),y*(H-.03),.06],.7);
  const n=13,cr=[];for(let i=0;i<n;i++){const a=i/n*TAU+.35*(rnd(i)-.5),R=min((W-.06)/abs(cos(a)+1e-6),(H-.06)/abs(sin(a)+1e-6)),L=(.55+.45*rnd(i+9))*R*g,q=[];
   for(let j=0;j<=7;j++){const r=mix(.105,max(.106,L),j/7),b=a+(rnd(i*7+j)-.5)*.17*(j%7?1:0);q.push([r*cos(b),r*sin(b),.05*(1-j/7)])}cr.push(q);p.path(q,u=>(1.25-.7*u)*(.35+.65*g))}
  for(const j of [2,4])for(let i=0;i<n;i++)if(rnd(i+j*5)>.25)p.line(cr[i][j],cr[(i+1)%n][j],.7*g);
  p.path(circ(22,(a,u)=>{const r=.105*(1+.16*(rnd(floor(u*22)%22)-.5));return [r*cos(a),r*sin(a),.05]}),1.6);p.path(circ(16,a=>[.07*cos(a),.07*sin(a),-.25]),.5);
  for(let j=0;j<2;j++){const q=c*1.1-j*.14;if(q>0&&q<1)p.path(circ(30,a=>[(.12+.85*q)*cos(a),(.12+.85*q)*sin(a),.10+.35*q]),(1-q)*(1.1-.4*j))}},
 (p,t)=>{ // 4EVER: the picture burns and is never used up
  p.pose(.36*sin(t*.4),.05,0,.98,0,-.16);const W=.80,H=.62;
  p.rect(W,H,0,1.1,4);p.rect(W-.10,H-.10,.05,.55,4);
  // tongues of flame: two edges that meet at a tip, with a hotter one inside
  for(let i=0;i<9;i++){const up=i>4,n=up?i-5:i,x0=up?(n/3-.5)*1.30:(n/4-.5)*1.14,sd=rnd(i+3),y0=up?H:-H,ph=t*(2.6+.8*sd)+i*2.4;
   const L=(up?.62+.34*sd:.80+.36*sd)*(1-.30*abs(x0))*(.88+.17*sin(ph*1.3)),B=(up?.17:.185)*(.94+.08*sin(ph));
   for(let k=0;k<2;k++){const q=k?.56:1;for(const e of [-1,1]){const g=[];for(let j=0;j<=12;j++){const u=j/12,wd=B*q*(sin(PI*Math.pow(1-u,1.55)*.86)+.10*(1-u)),sw=u*u*(.13*sin(ph-u*3.4)+.05*sin(ph*2.3-u*6))+.05*u*sin(ph*.7);
     g.push([x0+sw*q+e*wd,y0+L*q*u,.02+(k?.05:0)+.05*sin(i*2.)*u])}
    p.path(g,u=>(k?1.25:.95)*(1.05-.35*u)*(.85+.2*sin(ph*2-u*5)))}}}}
];

/* ---------- shaders ---------- */
const NOISE=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const COL=`const vec3 GREEN=vec3(.013,.82,.27);
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
vec3 lamp(float core,float halo,float I,float h){vec3 g=h>0.?mix(GREEN,pow(hue(h),vec3(1.7))*1.25,.86):GREEN;return I*(g*(core*2.3+halo)+vec3(.60,1.,.80)*core*core*1.5*smoothstep(.45,1.35,I)*min(I,1.6));}`;
// A filament is one instance: two ends, a brightness, a colour, who it belongs to. It always turns its face to the eye.
const FV=`attribute vec3 iA,iB;attribute vec4 iP,iQ;uniform float now,mir,wire,power,vh;uniform float lit[10];uniform vec2 fade;
varying vec2 q;varying float len,I,hh,px;
void main(){vec3 a=iA,b=iB;float id=iP.z,k=iP.w,on=lit[int(id+.5)];I=iP.x;hh=iP.y;
 if(k>.5&&k<1.5){ // chamber shells: a slow fold that travels inward
  float w=.5+.5*sin(now*1.05-iQ.x*.62+id*.8),s=1.-.05*w,an=.055*iQ.x*sin(now*.5-iQ.x*.35+id);mat2 r=mat2(cos(an),sin(an),-sin(an),cos(an));vec3 c=vec3(iQ.y,iQ.z,0.);
  float f=min(1.,iQ.x*.34);vec2 da=a.xy-c.xy,db=b.xy-c.xy;a.xy=c.xy+mix(da,r*da*s,f);b.xy=c.xy+mix(db,r*db*s,f);
  I*=mix(.30,1.,on)*(.42+.95*pow(w,3.));if(iQ.x<.5)I=iP.x*mix(.42,1.,on);
 }else if(k>1.5&&k<2.5){ // living strands from the ring to each chamber
  float u=iQ.x,v=iQ.y;vec3 w1=vec3(sin(now*.7+u*9.+iQ.z),cos(now*.6+u*8.+iQ.z*2.),0.)*.012*sin(3.1416*u),w2=vec3(sin(now*.7+v*9.+iQ.z),cos(now*.6+v*8.+iQ.z*2.),0.)*.012*sin(3.1416*v);a+=w1;b+=w2;
  float pu=fract(now*.16+iQ.z*.37),d=abs(u-pu*1.3+.15),p2=exp(-d*d*160.);I*=(.20+.35*on)+p2*(.35+1.7*on);
 }else if(k>2.5&&k<3.5){ // dust
  vec3 o=vec3(sin(now*.11+iQ.x*40.),mod(iQ.y*3.6+now*.02*(1.+iQ.z),3.6)-a.y,cos(now*.09+iQ.z*50.))*vec3(.2,1.,.2);a+=o;b=a+vec3(.0006,0.,0.);I*=.35+.65*sin(now*.8+iQ.x*60.);
 }else if(k>3.5){ // trophies: cold thread until won
  I*=mix(.10,1.,on);if(on<.3)hh=0.;
 }
 I*=power;if(mir>.5){a.y=-a.y;b.y=-b.y;I*=fade.x*exp(-abs(a.y)*fade.y);}
 vec3 A=(viewMatrix*modelMatrix*vec4(a,1.)).xyz,B=(viewMatrix*modelMatrix*vec4(b,1.)).xyz;vec3 d=B-A;len=length(d);d=len>1e-5?d/len:vec3(1.,0.,0.);
 vec3 s=cross(d,normalize(-.5*(A+B)));float sl=length(s);s=sl>.02?s/sl:vec3(0.,1.,0.);vec3 al=normalize(cross(normalize(-.5*(A+B)),s));if(dot(al,d)<0.)al=-al;if(sl>.25)al=d;
 px=max(-A.z,.05)/(projectionMatrix[1][1]*vh*.5);float R=max(wire*7.5,px*3.);
 q=vec2(mix(-R,len+R,position.x),position.y*R);vec3 P=A+al*q.x+s*q.y;gl_Position=projectionMatrix*vec4(P,1.);if(I<.004||-A.z<.05)gl_Position=vec4(2.,2.,2.,1.);}`;
const FF=`varying vec2 q;varying float len,I,hh,px;uniform float wire,halo;${COL}
void main(){float d=length(vec2(q.x-clamp(q.x,0.,len),q.y)),r=max(wire,px*.62),R=max(wire*7.5,px*3.);float core=1.-smoothstep(r-px*.7,r+px*.7,d);
 float e=max(0.,1.-d/R);gl_FragColor=vec4(lamp(core,halo*(exp(-d/(wire*1.7))*.62+.10)*e*e,I,hh),1.);}`;
const TV=`varying vec2 v;varying float y;uniform float mir;void main(){v=uv;vec4 p=modelMatrix*vec4(position,1.);y=p.y;if(mir>.5)p.y=-p.y;gl_Position=projectionMatrix*viewMatrix*p;}`;
const TF=`varying vec2 v;varying float y;uniform sampler2D map;uniform float now,on,cap,tube,echo,mir,power,rain,strike;uniform vec2 fade,size;${COL}
void main(){vec2 s=texture2D(map,v).rg;float d=s.x,u=s.y,px=fwidth(v.y)*size.y,r=max(tube,px*.62);
 // struck like a real tube: the gas catches along the letters, then holds
 float run=strike*1.25-u,got=smoothstep(0.,.10,run),front=exp(-run*run*900.)*step(strike,.99);
 float core=1.-smoothstep(r-px*.7,r+px*.7,d),halo=exp(-d/(tube*1.8))*.55+exp(-d/(tube*7.))*.10;
 float I=mix(.075,1.,on*got)*(1.+.06*sin(u*90.-now*2.2))+front*1.4;
 // contour lines of the word, leaving it like ripples
 float st=cap*.17,ph=(d-tube*3.)/st-now*.32,f=abs(fract(ph)-.5)*st,w=max(tube*.30,px*.55);
 float ring=(1.-smoothstep(w-px*.6,w+px*.6,.5*st-f))*smoothstep(tube*2.6,tube*4.,d)*exp(-d/(cap*.24))*smoothstep(cap*.80,cap*.40,d);
 float edge=smoothstep(0.,.06,v.x)*smoothstep(1.,.94,v.x)*smoothstep(0.,.12,v.y)*smoothstep(1.,.88,v.y);
 float h=rain>.5?.001+fract(v.x*.9-now*.05):0.;
 vec3 c=lamp(core,halo*edge,I,h)+lamp(ring,0.,echo*on*got*.55,h>0.?h+.2:0.)*edge;
 c*=power;if(mir>.5)c*=fade.x*exp(-y*fade.y);gl_FragColor=vec4(c,1.);}`;
// the ring: the loading minute's white-hot filament with the arcs of the slime hole running round it
const RF=`varying vec2 v;varying float y;uniform float now,power,mir,kick,layer;uniform vec2 fade;${NOISE}${COL}
void main(){vec2 p=(v-.5)*3.2;float r=length(p);vec2 d=p/max(r,1e-4);float t=now,c1=cos(t*.10/max(r,.3)),s1=sin(t*.10/max(r,.3));vec2 dr=mat2(c1,s1,-s1,c1)*d;
 float slow=n3(vec3(d*1.6,t*.22)),wb=(n3(vec3(d*4.,t*.35))-.5)*.012+(n3(vec3(d*13.,t*.6))-.5)*.006;float x=r-1.-wb,e=abs(x),g=0.,w=0.;
 if(layer<.5){
  float a=atan(d.x,d.y),heat=.55+.9*slow+.55*pow(.5+.5*cos(a-t*.45),6.)+.3*pow(.5+.5*cos(a+t*.27+2.),10.);
  w=exp(-e*e/.00011)*heat;g=w*1.6+exp(-e/.022)*.42*heat+exp(-e/.12)*.060;
  // fine strands lifting off the metal and settling
  float q=n3(vec3(dr*9.+x*vec2(5.,-4.),x*13.-t*.35)),q2=n3(vec3(dr*21.-x*7.,x*20.-t*.5));float st=pow(1.-abs(2.*q-1.),9.)*.8+pow(1.-abs(2.*q2-1.),12.)*.5;
  g+=st*exp(-e/.10)*smoothstep(.0,.02,e)*.55*(.5+slow);
 }
 // arcs
 float env=x>0.?exp(-x*(layer<.5?4.6:2.4)):exp(x*(layer<.5?9.:3.4));
 float b=n3(vec3(dr*1.15,r*(layer<.5?21.:13.)+layer*7.)),b2=n3(vec3(dr*1.7+3.,r*47.+layer*3.));
 g+=env*(pow(smoothstep(.46,.95,b),1.5)*.62+pow(smoothstep(.55,.98,b2),2.)*.55)*(.35+.9*slow)*(layer<.5?1.:.8);
 // iris fibres, seen only near the rim
 float ir=n3(vec3(d*38.,r*1.6-t*.14)),ie=smoothstep(.35,.97,r)*smoothstep(1.,.93,r);g+=pow(ir,3.2)*ie*ie*.26*(.4+slow)*(1.+2.*kick);
 g*=(1.+.8*kick)*smoothstep(1.6,1.25,r)*power;w*=power;
 vec3 c=GREEN*g+vec3(.7,1.,.84)*w*1.15;if(mir>.5)c*=fade.x*exp(-y*fade.y);gl_FragColor=vec4(c,1.);}`;
const SV=`varying vec3 w,n;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}`;
const SF=`varying vec3 w,n;uniform vec4 L[10];uniform float body,power;
void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w),R=reflect(-V,N);float f=pow(1.-max(dot(N,V),0.),4.);vec3 c=vec3(.0007,.0024,.0019);
 for(int i=0;i<10;i++){vec3 d=L[i].xyz-w;float q=dot(d,d),m=sqrt(q);d/=m;float a=L[i].w/(q*9.+.12);c+=a*(vec3(.0012,.055,.020)*(max(dot(N,d),0.)*.9+.035)+vec3(.010,.34,.13)*pow(max(dot(normalize(R*vec3(1.,.45,1.)),normalize(d*vec3(1.,.45,1.))),0.),26.)*(.40+f));}
 c+=vec3(.001,.012,.006)*f;gl_FragColor=vec4(c*body*power,1.);}`;

export function makeCabinet({T,tall=false}){
 const group=new T.Group(),U={now:{value:0},power:{value:1},lit:{value:new Float32Array(10).fill(1)},vh:{value:900},wire:{value:.0052},halo:{value:.55},fade:{value:new T.Vector2(.26,1.15)},body:{value:1},echo:{value:1}};
 const D=.42,bays=[],lights=[];
 /* measurements */
 const M=tall?{W:3.0,H:5.62,ring:[0,3.62,.80],hero:[0,2.50,2.1,.16],sign:[0,4.84,2.86,.27,['CABINET OF','CURIOSITIES']],front:.02}
  :{W:4.6,H:3.52,ring:[0,1.86,.80],hero:[0,.44,1.62,.145],sign:[0,3.10,4.48,.25,['CABINET OF CURIOSITIES']],front:.02};
 const panels=tall?[{x0:-1.5,x1:1.5,y0:.10,y1:4.62,rot:0,px:0,holes:[0,1,2,3,4,5,6,7],ring:1}]
  :[{x0:-.93,x1:.93,y0:.10,y1:2.88,rot:0,px:0,holes:[],ring:1},{x0:-1.36,x1:0,y0:.10,y1:2.88,rot:.26,px:-.94,holes:[0,1,4,5]},{x0:0,x1:1.36,y0:.10,y1:2.88,rot:-.26,px:.94,holes:[2,3,6,7]}];
 const bw=tall?.60:.54,bh=tall?.68:.82;
 for(let i=0;i<8;i++){const c=i%4,r=floor(i/4);if(tall)bays.push({x:(c-1.5)*.70,y:r?.45:1.45,P:0});else bays.push({x:c<2?-1.0+c*.635:.365+(c-2)*.635,y:r?.47:1.79,P:c<2?1:2});}
 const put=(P,x,y,z)=>{const p=panels[P],c=cos(p.rot),s=sin(p.rot);return [p.px+x*c+z*s,y,-x*s+z*c]};
 const arch=(x,y,w,h,n=9)=>{const r=w/2,o=[[x-r,y]];for(let i=0;i<=n;i++){const a=PI-i/n*PI;o.push([x+r*cos(a),y+h-r+r*sin(a)])}o.push([x+r,y]);return o};
 /* the case */
 const solid=new T.ShaderMaterial({vertexShader:SV,fragmentShader:SF,uniforms:{L:{value:Array.from({length:10},()=>new T.Vector4(0,-9,0,0))},body:U.body,power:U.power},side:T.DoubleSide});
 const F=[]; // static filaments
 const fil=(a,b,I,h,id,k,q=[0,0,0,0])=>F.push([...a,...b,I,h,id,k,...q]);
 const seam=(P,pts,z,I,id,k,q)=>{for(let i=1;i<pts.length;i++)fil(put(P,...pts[i-1],z),put(P,...pts[i],z),I,0,id,k,q)};
 panels.forEach((p,P)=>{
  const sh=new T.Shape([[p.x0,p.y0],[p.x1,p.y0],[p.x1,p.y1],[p.x0,p.y1]].map(a=>new T.Vector2(...a)));
  for(const i of p.holes)sh.holes.push(new T.Path(arch(bays[i].x,bays[i].y,bw,bh,20).reverse().map(a=>new T.Vector2(...a))));
  if(p.ring){const q=new T.Path();q.absarc(M.ring[0],M.ring[1],M.ring[2],0,TAU,true);sh.holes.push(q)}
  const g=new T.ExtrudeGeometry(sh,{depth:D,bevelEnabled:false,curveSegments:64});g.translate(0,0,-D);const m=new T.Mesh(g,solid);m.rotation.y=p.rot;m.position.x=p.px;group.add(m);
  const back=new T.Mesh(new T.PlaneGeometry(p.x1-p.x0,p.y1-p.y0).translate((p.x0+p.x1)/2,(p.y0+p.y1)/2,-1.5),new T.MeshBasicMaterial({color:0}));back.rotation.y=p.rot;back.position.x=p.px;group.add(back);
  // the outside edge of the case, where glass meets the room
  for(const [o,I] of [[0,.62],[.026,.20],[.050,.09]])seam(P,[[p.x0+o,p.y0+o],[p.x1-o,p.y0+o],[p.x1-o,p.y1-o],[p.x0+o,p.y1-o],[p.x0+o,p.y0+o]],.004,I,9,0);
 });
 const base=new T.Mesh(new T.BoxGeometry(tall?3.06:2.02,.10,.5).translate(0,.05,-.262),solid);group.add(base);
 /* chambers: shells going back into the dark */
 bays.forEach((b,i)=>{const N=9,[cx,cy]=[b.x,b.y+bh*.5];b.c=put(b.P,cx,cy,-.13);b.f=put(b.P,cx,cy,.02);
  const p=panels[b.P];
  for(let k=0;k<N;k++){const s=1-.028*k,a=arch(cx,b.y+bh*.5-bh*s*.5,bw*s,bh*s,k<4?22:14);a.push(a[0]);const z=.004-k*.155,wc=put(b.P,cx,cy,z);
   // folds happen in the chamber's own plane; a wing's slight turn is close enough to ignore for the twist
   seam(b.P,a,z,k?.50*Math.pow(.82,k):.72,i,1,[k,wc[0],wc[1],0])}
  lights.push([...put(b.P,cx,cy-.05,.02),1]);
 });
 lights.push([M.ring[0],M.ring[1],.05,1.6],[0,M.sign[1]+.1,.35,.8]);
 /* strands. They leave the ring and enter each chamber through the crown */
 const R=M.ring;
 bays.forEach((b,i)=>{const s=b.x+panels[b.P].px<0?-1:1,c=i%4,low=i>3,crown=[b.x,b.y+bh];let way;
  if(tall){const ex=s*1.405,gy=low?1.155:2.20;way=[[R[0]+s*R[2]*.80,R[1]-R[2]*.60],[s*1.24,R[1]-.80],[ex,R[1]-1.12],[ex,gy+.14],[mix(ex,b.x,.4),gy],[b.x+s*.06,gy-.02],crown].map(q=>put(0,...q,.012))}
  else{const inner=b.P===1?0:0,pp=b.P,gy=low?1.36:2.74,near=[pp===1?-.06:.06,gy];way=[put(0,s*R[2]*(low?.93:.62),R[1]+R[2]*(low?-.37:.78),.012),put(0,s*.86,low?1.46:2.66,.012),put(pp,...near,.012),put(pp,mix(near[0],b.x,.6),gy+.02,.012),put(pp,b.x-(pp===1?-1:1)*.04,gy-.01,.012),put(pp,...crown,.012)]}
  const cr=new T.CatmullRomCurve3(way.map(q=>new T.Vector3(...q)),false,'centripetal'),n=30;
  for(let j=0;j<3;j++){const at=k=>{const u=k/n,q=cr.getPoint(u),e=sin(PI*u),o=(tall?.013:.022)*e;return [q.x+o*sin(u*17+j*2.1+i),q.y+o*cos(u*13+j*2.1+i*2),q.z+.006*sin(u*21+j*2.1)]};
   for(let k=0;k<n;k++)fil(at(k),at(k+1),j?.30:.55,0,i,2,[k/n,(k+1)/n,j+i*1.7,0])}});
 for(let i=0;i<150;i++)fil([(rnd(i)-.5)*M.W*1.5,0,(rnd(i+300)-.2)*2.2],[0,0,0],.5+.6*rnd(i+77),0,9,3,[rnd(i+11),rnd(i+500)*(tall?1.6:1),rnd(i+900),0]);
 /* filament meshes */
 const quad=()=>{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3));g.setIndex([0,1,2,0,2,3]);return g};
 const fmat=(mir,over={})=>new T.ShaderMaterial({vertexShader:FV,fragmentShader:FF,uniforms:{...U,mir:{value:mir},...over},transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,side:T.DoubleSide});
 function strands(n,dyn){const g=quad(),buf=new T.InstancedInterleavedBuffer(new Float32Array(n*14),14);if(dyn)buf.setUsage(T.DynamicDrawUsage);
  g.setAttribute('iA',new T.InterleavedBufferAttribute(buf,3,0));g.setAttribute('iB',new T.InterleavedBufferAttribute(buf,3,3));g.setAttribute('iP',new T.InterleavedBufferAttribute(buf,4,6));g.setAttribute('iQ',new T.InterleavedBufferAttribute(buf,4,10));g.instanceCount=n;return {g,buf}}
 const add=(g,m,order)=>{const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=order;group.add(o);return o};
 const st=strands(F.length);F.forEach((f,i)=>st.buf.array.set(f,i*14));add(st.g,fmat(0),5);const mirrors=[add(st.g,fmat(1),4)];
 const small=strands(8*NSEG,1),big=strands(NSEG,1);add(small.g,fmat(0,{wire:{value:.0036}}),6);mirrors.push(add(small.g,fmat(1,{wire:{value:.0036}}),4));add(big.g,fmat(0,{wire:{value:.0068}}),7);mirrors.push(add(big.g,fmat(1,{wire:{value:.0068}}),4));
 /* the ring */
 const rmat=(mir,layer)=>new T.ShaderMaterial({vertexShader:TV,fragmentShader:RF,uniforms:{...U,mir:{value:mir},layer:{value:layer},kick:kick},transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,side:T.DoubleSide});
 const kick={value:0};
 for(const [z,l,s] of [[.008,0,1],[-.45,1,1.02],[-1.0,2,1.06]]){const g=new T.PlaneGeometry(R[2]*3.2*s,R[2]*3.2*s).translate(R[0],R[1],z);add(g,rmat(0,l),3);if(!l)mirrors.push(add(g,rmat(1,l),2))}
 /* titles */
 const titles=[];
 function title(rows,P,x,y,z,W,H,opt={}){
  const m=opt.margin||H*.62,f=titleField(T,rows,W,H,H*(opt.lead??.42),opt.gap??.30,m,(opt.res||64)/H,opt.stretch);
  const u={map:{value:f.tex},on:{value:1},strike:{value:1.2},cap:{value:H},tube:{value:opt.tube||H*.052},rain:{value:opt.rain||0},size:{value:new T.Vector2(f.w,f.h)}};
  const mk=mir=>new T.ShaderMaterial({vertexShader:TV,fragmentShader:TF,uniforms:{...U,...u,mir:{value:mir}},transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,side:T.DoubleSide});
  const g=new T.PlaneGeometry(f.w,f.h),h=new T.Group(),q=put(P,x,y,z);h.position.set(...q);h.rotation.y=panels[P].rot;group.add(h);
  const a=new T.Mesh(g,mk(0)),b=new T.Mesh(g,mk(1));a.renderOrder=8;b.renderOrder=4;h.add(a,b);mirrors.push(b);const o={u,h,a,HH:f.HH};titles.push(o);return o}
 const sign=title(M.sign[4],0,M.sign[0],M.sign[1]+(tall?.36:.125),.03,M.sign[2],M.sign[3],{res:92,gap:tall?.34:.30,lead:.40,tube:.0125,margin:.20,stretch:3});
 bays.forEach((b,i)=>{const t=TROPHIES[i],n=t.rows.length,avail=tall?.205:.25,lead=.42,H=min(tall?.085:.092,avail/(n+(n-1)*lead)),HH=n*H+(n-1)*lead*H;
  b.t=title(t.rows,b.P,b.x,b.y-.065-HH/2,.012,bw,H,{res:60,rain:t.rainbow,tube:.0043,margin:.05,stretch:3.2,lead})});
 const heroes=TROPHIES.map(t=>{const [x,y,W,H]=M.hero,n=t.hero.length,h=n>1?H*.80:H;const o=title(t.hero,0,x,y,.02,W,h,{res:80,rain:t.rainbow,margin:.13,tube:.0095,lead:.44,stretch:2.6});o.h.visible=false;return o});
 /* life */
 const pens=TROPHIES.map(Pen),from=new Float32Array(NSEG*8),shown=new Float32Array(NSEG*8);
 const S={won:TROPHIES.map(()=>1),level:new Float32Array(8),hover:-1,pick:-1,morph:1,strike:TROPHIES.map(()=>1.2),spin:0,last:0};
 const baseB=bays.map(b=>panels[b.P].rot);
 function pick(i,again){if(i===S.pick&&!again)return;from.set(shown);S.pick=i;S.morph=0;kick.value=1;heroes.forEach((h,j)=>h.h.visible=j===i);heroes[i].u.strike.value=0}
 function win(i){S.won[i]=1;S.strike[i]=0;pick(i,true)}
 function update(t,dt){
  U.now.value=t;const L=solid.uniforms.L.value;kick.value*=exp(-dt*1.6);
  S.morph=min(1,S.morph+dt/1.7);
  for(let i=0;i<8;i++){const want=(S.won[i]?.80:.0)+(S.pick===i?.25:0)+(S.hover===i?.55:0);S.level[i]+=(want-S.level[i])*min(1,dt*5);S.strike[i]=min(1.2,S.strike[i]+dt*.75);
   const l=S.level[i];U.lit.value[i]=l;const b=bays[i],bt=b.t;bt.u.on.value=S.won[i]?min(1.35,l*1.05):l*.6;bt.u.strike.value=S.strike[i];L[i].set(lights[i][0],lights[i][1],lights[i][2],l*(.9+.1*sin(t*2+i)));
   const p=pens[i];p.reset();DRAW[i](p,t+i*1.7);p.fill();
   const sc=bw*.455*(1+.10*clamp(S.hover===i?l:0)),c=cos(baseB[i]),s=sin(baseB[i]),a=small.buf.array,d=p.d,by=b.c[1]+.012*sin(t*1.1+i)-.02;
   for(let k=0,o=i*NSEG*14,q=0;k<NSEG;k++,o+=14,q+=8){const x=d[q]*sc,y=d[q+1]*sc,z=d[q+2]*sc,x2=d[q+3]*sc,y2=d[q+4]*sc,z2=d[q+5]*sc;
    a[o]=b.c[0]+x*c+z*s;a[o+1]=by+y;a[o+2]=b.c[2]-x*s+z*c;a[o+3]=b.c[0]+x2*c+z2*s;a[o+4]=by+y2;a[o+5]=b.c[2]-x2*s+z2*c;a[o+6]=d[q+6];a[o+7]=d[q+7];a[o+8]=i;a[o+9]=4}}
  small.buf.needsUpdate=true;L[8].set(...lights[8].slice(0,3),lights[8][3]*(1+.8*kick.value));L[9].set(...lights[9]);U.lit.value[8]=U.lit.value[9]=1;
  if(S.pick>=0){const d=pens[S.pick].d,a=big.buf.array,m=S.morph,HS=R[2]*.68;heroes[S.pick].u.strike.value=min(1.2,heroes[S.pick].u.strike.value+dt*.85);
   for(let k=0,o=0,q=0;k<NSEG;k++,o+=14,q+=8){
    // the old trophy unwinds into orbits just inside the ring, and the orbits wind up into the new one
    const u=clamp(m*1.45-k/NSEG*.45),v=u*u*(3-2*u),w=Math.pow(sin(PI*u),.7);
    for(let e=0;e<6;e+=3){const f=(k+(e?1:0))/NSEG,an=-f*TAU*6-m*5.5,rr=.74+.60*f,x=mix(from[q+e],d[q+e],v),y=mix(from[q+e+1],d[q+e+1],v),z=mix(from[q+e+2],d[q+e+2],v);
     const X=mix(x,rr*cos(an),w),Y=mix(y,rr*sin(an),w),Z=mix(z,.10*sin(an*1+f*9),w);shown[q+e]=X;shown[q+e+1]=Y;shown[q+e+2]=Z;a[o+e]=R[0]+X*HS;a[o+e+1]=R[1]+Y*HS;a[o+e+2]=.06+Z*HS}
    const I=mix(from[q+6],d[q+6],u);shown[q+6]=I;shown[q+7]=u>.5?d[q+7]:from[q+7];a[o+6]=(I+w*.25)*(S.won[S.pick]?1:.6);a[o+7]=shown[q+7];a[o+8]=8;a[o+9]=4}
   big.buf.needsUpdate=true}
  sign.u.on.value=1;
 }
 group.updateMatrixWorld(true);
 const box=bays.map((b,i)=>{const m=new T.Mesh(new T.PlaneGeometry(bw+.05,bh+(tall?.30:.36)),new T.MeshBasicMaterial());m.position.set(...put(b.P,b.x,b.y+bh/2-(tall?.15:.18),.02));m.rotation.y=panels[b.P].rot;m.updateMatrixWorld();m.userData.i=i;return m});
 const dispose=()=>group.traverse(o=>{o.geometry?.dispose();o.material?.uniforms?.map?.value.dispose();o.material?.dispose()});
 return {group,U,S,M,pick,win,update,targets:box,mirrors,dispose,strikeSign:()=>{sign.u.strike.value=0},signU:sign.u,kick}
}
// shared with looks.js
export {DRAW,Pen,NSEG,row,titleField,rnd,ss,mix,clamp,FV,FF,TV,TF,RF};
