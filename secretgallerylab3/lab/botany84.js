// Static botanical and storage studies for the archive. All dimensions are metres.
// Supports the room's two-sided shader. Each solid colour submits one geometry.
export function dress84(T,api){
 const {sin,cos,PI,sqrt}=Math, turn=2*PI;
 const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const mul=(v,k)=>v.map(x=>x*k), offset=(o,v,k)=>o.map((x,i)=>x+k*v[i]);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=v=>mul(v,1/(Math.hypot(...v)||1)), up=[0,1,0], north=[0,0,1];
 const out=a=>[sin(a),0,cos(a)], side=a=>[cos(a),0,-sin(a)];
 const point=(r,a,h)=>[r*sin(a),h,r*cos(a)];
 const turnY=angle=>{const c=cos(angle),s=sin(angle); return ([x,y,z])=>[x*c+z*s,y,z*c-x*s]};
 const generator=n=>{n=Math.imul(n^(n>>>16),0x27d4eb2d);return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296)}
 function builder(x,y,z,angle,scale){
  const sets=new Map(),spin=turnY(angle);
  function tri(k,a,b,c,na,nb,nc){
   let g=sets.get(k);
   if(!g)sets.set(k,g={p:[],n:[],u:[]});
   const v=cross(sub(b,a),sub(c,a));
   if(Math.hypot(...v)<1e-12)return;
   const normal=unit(v),ax=Math.abs(normal[0]),ay=Math.abs(normal[1]),az=Math.abs(normal[2]);
   const i=ax>Math.max(ay,az)?2:0,j=ay>Math.max(ax,az)?2:1;
   for(const p of [a,b,c]){
    const w=spin(p);
    g.p.push(x+w[0]*scale,y+w[1]*scale,z+w[2]*scale);
    g.u.push(p[i]*scale,p[j]*scale)
   }
   g.n.push(...spin(na||normal),...spin(nb||normal),...spin(nc||normal))
  }
  function quad(k,a,b,c,d){tri(k,a,b,c);tri(k,a,c,d)}
  // Each profile row sets the radius, height, finish to the following row,
  // and optional alternating radius for pressed vertical fluting.
  function lathe(rows,N=16){
   const ring=(p,i)=>point(p[0]+(i%2?p[3]||0:0),i*turn/N,p[1]);
   for(let j=0;j<rows.length-1;j++){
    const a=rows[j],b=rows[j+1],k=a[2];
    if(k==null)continue;
    const normal=i=>unit(point(b[1]-a[1],turn*i/N,a[0]-b[0]));
    for(let i=0;i<N;i++){
     const A=ring(a,i),B=ring(a,i+1),C=ring(b,i+1),D=ring(b,i);
     if(a[3]||b[3])quad(k,A,B,C,D);
     else{
      const l=normal(i),r=normal(i+1);
      if(a[0])tri(k,A,B,C,l,r,r);
      if(b[0])tri(k,A,C,D,l,r,l)
     }
    }
   }
  }
  function stem(path,k,r,R,n=3){
   let tangent,previous;
   for(let i=0;i<path.length;i++){
    const p=path[i],dir=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]));
    if(!tangent)tangent=Math.abs(dir[1])<.92?up:north;
    const across=unit(cross(tangent,dir));
    tangent=cross(dir,across);
    const radius=r+(R-r)*i/(path.length-1);
    const next=Array.from({length:n},(_,j)=>offset(offset(p,tangent,radius*cos(turn*j/n)),across,radius*sin(turn*j/n)));
    if(i)for(let j=0;j<n;j++){
     const h=(j+1)%n;
     quad(k,previous[j],next[j],next[h],previous[h])
    }
    previous=next
   }
  }
  function submit(surface){
   for(const [k,{p,n,u}] of sets){
    if(!p.length)continue;
    const mesh=new T.BufferGeometry();
    mesh.setAttribute('position',new T.Float32BufferAttribute(p,3));
    mesh.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    mesh.setAttribute('uv',new T.Float32BufferAttribute(u,2));
    api.put(mesh,k,surface)
   }
   sets.clear()
  }
  return {tri,quad,lathe,stem,submit}
 }
 function plant(x,y,z,scale=1,kind=0,seed=1,angle=0){
  const {tri,quad,lathe,stem,submit}=builder(x,y,z,angle,scale);
  const rand=generator((seed^0x7a81df)+kind*7927),pick=a=>a[Math.floor(rand()*a.length)];
  const pot=kind===2?.194:kind===0?.30:kind===1?.395:.334;
  const phase=rand()*turn;
  const leaf=[0x516632,0x344e2a,0x476037,0x5e7538,0x8d904c,0x233f2b];
  const stalk=0x64743c, ochre=0x98703a, vein=0x8b9757, soil=0x30221b;
  if(kind===1||kind===2){
   const glaze=kind===2?0x926a44:0x45665b,edge=kind===2?0xc28d5b:0x749080;
   const r=kind===2?.139:.211,h=pot;
   lathe([[0,0,soil],[.58*r,0,glaze],[.63*r,h*.09,edge],[.59*r,h*.14,glaze],
    [.96*r,h*.48,glaze,-r*.041],[r,h*.78,glaze,-r*.051],[.93*r,h*.95,edge],
    [.97*r,h,edge],[.86*r,h,glaze],[.84*r,.91*h,soil],[0,.91*h]],kind===2?20:28)
  }else{
   const t=pick([0x995436,0x955437,0x994d32]),r=pot*.6;
   lathe([[0,0,soil],[.62*r,0,0x723b23],[.65*r,.016,t],[.69*r,.024,t],
    [.90*r,.77*pot,0x6d3927],[r,.79*pot,t],[r,.978*pot,0xb26a43],
    [.98*r,pot,t],[.86*r,pot,0x6d3927],[.843*r,pot*.90,soil],[0,.90*pot]],18)
  }
  submit(); // Keep clay and soil independent of the blades and veins.
  const base=pot*.89;
  if(kind===0){
   // Fronds unfurl from the crown. Pinnae are staggered along a curved rachis.
   for(let j=0;j<11;j++){
    const a=phase+2.399963*j,lo=j/10,r=.16+.54*lo+.09*rand();
    const rise=1.09-.64*lo+.055*rand(),droop=1.34+lo*1.53+.22*rand();
    const swing=(rand()-.5)*.6;
    const path=t=>point(.021+r*(.24*t+.76*t*t),a+swing*t,base+rise*sin(t*droop));
    const curve=Array.from({length:11},(_,i)=>path(i/10));
    stem(curve,stalk,.006,.0017);
    const green=j>=9&&rand()<.4?ochre:pick(leaf.slice(0,4));
    for(let n=0;n<14;n++)for(const s of [-1,1]){
     const t=.174+(n+(s+1)*.155)*.057;
     const p=path(t),forward=unit(sub(path(t+.009),p));
     const span=mul(side(a+swing*t),s);
     const w=(.06+.065*sin(PI*t))*(1-.94*t**4)*(.85+rand()*.3);
     const axis=unit(add(add(span,mul(forward,.26+t*.65)),[0,.47-t*.83+rand()*.24,0]));
     const middle=offset(p,axis,w*.55);
     const tip=offset(offset(p,axis,w),up,-w*(.10+.10*rand()));
     const q=offset(middle,forward,.013),b=offset(middle,forward,-.011);
     const color=rand()<.12?leaf[4]:green;
     if(s>0)quad(color,p,b,tip,q);else quad(color,p,q,tip,b)
    }
    const v=side(a+swing);
    quad(green,path(.934),offset(path(.977),v,-.011),path(1.043),offset(path(.977),v,.011))
   }
  }else if(kind===2){
   // A shelf edge or niche lip sits behind the long falling shoots, at local +Z.
   function ivy(p,s,t,roll,w,k){
    const P=(x,y,d)=>offset(offset(offset(p,s,x*w),t,y*w),roll,d*w);
    const heart=P(0,.49,.13);
    const edge=[[0,.1],[-.42,-.14],[-.38,.19],[-.78,.34],[-.31,.58],[0,1.2],[.32,.54],[.72,.24],[.33,.18],[.36,-.14]];
    const pts=edge.map(([x,y])=>P(x,y,0));
    pts.forEach((b,i)=>tri(k,heart,b,pts[(i+1)%pts.length]));
    tri(vein,P(-.025,.12,.02),P(.025,.12,.02),P(0,.56,.132))
   }
   for(let j=0;j<7;j++){
    const u=(j-3)/3,h=.38+rand()*.44+(1-Math.abs(u))*.19;
    const n=8+Math.floor(rand()*3),curve=[[0,base,0],[u*.07,pot+.072,.09],[u*.126,pot+.055,.17]];
    for(let i=0;i<n;i++){
     const t=i/(n-1);
     const p=[u*(.16+.17*t)+.044*sin(t*6+3*j),pot+.032-h*t,.19+.039*cos(t*5+1.32*j)+.04*t];
     curve.push(p);
     const s=i%2?-1:1,dir=unit([s*(.44+rand()*.46),-.76,.058+rand()*.36]),v=unit(cross(north,dir));
     ivy(p,v,dir,unit(cross(dir,v)),(.07-.042*t)*(.72+rand()*.46),pick(leaf))
    }
    stem(curve,stalk,.004,.0015)
   }
   for(let i=0;i<12;i++){
    const a=i*2.4+phase;
    const dir=unit(add(out(a),[0,(i-6)*.20,0]));
    const p=point(.056*rand(),a,pot+rand()*.061);
    stem([[0,base,0],p],stalk,.004,.002);
    ivy(p,side(a),dir,unit(cross(dir,side(a))),.071+rand()*.069,pick(leaf))
   }
  }else{
   // Narrow split flags or broader heart leaves. Two rows per side form a
   // cupped blade. A few split edges interrupt the silhouette without alpha.
   const broad=kind===3;
   for(let i=0;i<10;i++){
    const u=i/9,a=phase+i*2.39996;
    const dir=out(a),v=side(a);
    const h=(broad?.87:.96)-u*.58+rand()*.079;
    const r=.052+u*(broad?.42:.32);
    const neck=point(r,a,base+h);
    const p0=point(.03,a,base-.004),p1=point(.048,a,base+h*.40),p2=point(.024+r*.47,a,base+h*.79);
    stem([p0,p1,p2,neck],i===9?ochre:stalk,.011,.0046,4);
    const len=(broad?.34:.49)*(.86+rand()*.20),slope=broad?.85-u*.98:1.17-u*.82;
    const spread=(broad?.153:.099)*(.82+rand()*.25),curl=(rand()-.5)*.52;
    const green=pick([leaf[1],leaf[2],leaf[3],leaf[0],leaf[5]]),old=i===9&&rand()<.68;
    const mid=t=>offset(offset(offset(neck,dir,len*(t*cos(slope)+.12*t*t)),up,len*(sin(slope)*t-(broad?.77:.53)*t*t)),v,len*curl*t*t);
    const rib=Array.from({length:10},(_,n)=>mid(n/9));
    stem(rib,old?ochre:vein,.0037,.0006);
    const roll=(rand()-.5)*.51,split=Math.floor(rand()*5)+3;
    for(const s of [-1,1]){
     let prev,prevM;
     const color=old?ochre:green;
     for(let j=0;j<=9;j++){
      const t=j/9;
      const w=j===9?0:spread*(broad?Math.pow(sin(.17+t*(PI-.17)),.84)*(1.6-t):Math.pow(sin(.025+t*(PI-.025)),.61));
      const q=rib[j];
      const rim=offset(offset(offset(q,v,w*s),dir,broad?-.12*(1-t)**4:0),up,w*(-.19+s*roll+.19*sin(t*13+i)));
      const center=offset(offset(q,sub(rim,q),.43),up,w*.13);
      if(j){
       const root=rib[j-1];
       if(s>0)quad(color,root,prevM,center,q);
       else quad(color,q,center,prevM,root);
       if(j===split&&(broad||s<0)){
        const base=offset(prev,sub(rim,prev),.81);
        tri(color,prevM,prev,base);tri(color,prevM,base,center);
        tri(color,center,offset(rim,sub(prev,rim),.06),rim)
       }else if(s>0)quad(color,prevM,prev,rim,center);
       else quad(color,center,rim,prev,prevM)
      }
      prevM=center;prev=rim
     }
    }
   }
  }
  submit('leaf')
 }
 // Archival bindery boxes. Work at lid height .24 per piece, carrying the
 // offset and angle through the seams and paper inserts of each separate box.
 function boxes(x,y,z,angle=0,scale=1,seed=1){
  const {tri,quad,stem,submit}=builder(x,y,z,angle,scale);
  const rand=generator(seed^0x9e37ac9);
  const colors=[[0x846342,0xa9875b],[0x625a46,0x837762],[0x80503a,0x936344],[0x6b6049,0x968268]];
  const dark=0x271e19,metal=0x795126,brass=0xba9255,ink=0x6b5138;
  const first=Math.floor(rand()*colors.length);
  for(let j=0;j<2;j++){
   const [base,lid]=colors[(first+j*(1+Math.floor(rand()*3)))%4];
   const spin=turnY(j?(rand()-.5)*.20:0);
   const shift=[j?(rand()-.5)*.048:0,.24*j,j?(rand()-.5)*.019:0];
   const p=(u,v,w)=>add(spin([u,v,w]),shift);
   const W=.291+.017*rand(),D=.198+.009*rand();
   function carton(w,d,low,high,c,k){
    const deck=(y,b)=>[[w-b-c,d-b],[-w+b+c,d-b],[-w+b,d-b-c],[-w+b,-d+b+c],[-w+b+c,-d+b],[w-b-c,-d+b],[w-b,-d+b+c],[w-b,d-b-c]].map(([x,z])=>p(x,y,z));
    const a=deck(low,.002),b=deck(low+.004,0),f=deck(high-.004,0),g=deck(high,.004);
    for(let i=0;i<8;i++){
     const h=(i+1)%8;
     quad(k,a[i],b[i],b[h],a[h]);
     quad(k,b[i],f[i],f[h],b[h]);
     quad(k,f[i],g[i],g[h],f[h]);
     tri(k,p(0,high,0),g[h],g[i]);tri(k,p(0,low,0),a[i],a[h])
    }
   }
   carton(W,D,0,.192,.009,base);
   carton(W+.009,D+.009,.184,.24,.012,lid);
   const patch=(k,X,Y,w,h,d=D+.001)=>{
    quad(k,p(X,Y,d),p(X+w,Y,d),p(X+w,Y+h,d),p(X,Y+h,d))
   };
   // A darker eave under the lid and a folded kraft edge.
   patch(0x49331f,-W+.01,.178,W*2-.02,.006);
   patch(0xb29670,-W+.017,.19,W*2-.034,.0026,D+.0094);
   for(const s of [-1,1]){
    const edge=s*(W-.052);
    patch(ink,edge-.008,.008,.016,.169);
    patch(metal,edge-.018,.012,.036,.022,D+.002);
    patch(brass,edge-.003,.019,.006,.006,D+.003);
    patch(ink,edge-.01,.185,.02,.050,D+.0095);
    quad(ink,p(edge-.01,.2406,D-.01),p(edge+.01,.2406,D-.01),p(edge+.01,.2406,-D+.01),p(edge-.01,.2406,-D+.01));
    const slot=(k,w,h,x)=>{
     const Q=(a,b)=>p(s*x,.105+b,s*a);
     const corners=[[-w+h,-h],[w-h,-h],[w,-.4*h],[w,.4*h],[w-h,h],[-w+h,h],[-w,.4*h],[-w,-.4*h]];
     corners.forEach(([a,b],i)=>tri(k,Q(0,0),Q(a,b),Q(...corners[(i+1)%8])))
    };
    slot(ink,.068,.024,W+.0007);slot(dark,.059,.017,W+.0014)
   }
   const l=-.202+rand()*.016;
   patch(dark,l-.003,.051,.151,.083);
   patch(metal,l,.055,.145,.076,D+.0018);
   patch(brass,l+.002,.127,.141,.004,D+.0025);
   patch(0xbbaa84,l+.009,.064,.127,.059,D+.0026);
   for(let n=0;n<4;n++)patch(ink,l+.016,.074+n*.011,.032+rand()*.07,n===3?.004:.002,D+.0032);
   patch(0x904831,l+.110,.071,.018,.012,D+.0034);
   const a=.084;
   patch(dark,a-.070,.071,.14,.049);
   patch(metal,a-.068,.074,.136,.044,D+.002);
   patch(brass,a-.065,.112,.13,.004,D+.003);
   patch(dark,a-.044,.081,.088,.023,D+.0032);
   for(let s of [-1,1])patch(brass,a+s*.056-.005,.089,.01,.013,D+.004);
   stem([p(a-.055,.096,D+.004),p(a-.051,.082,D+.024),p(a-.043,.075,D+.030),
    p(a+.043,.075,D+.030),p(a+.051,.082,D+.024),p(a+.055,.096,D+.004)],brass,.005,.005,5);
   const tail=-.04+rand()*.14;
   quad(0xb3a77e,p(tail,.241,.05),p(tail+.114,.241,.061),p(tail+.12,.241,-.018),p(tail+.006,.241,-.029));
   patch(0x7e402a,.136,.196,.057,.027,D+.010)
  }
  submit()
 }
 function reels(x,y,z,angle=0,scale=1){
  const {quad,lathe,submit}=builder(x,y,z,angle,scale);
  const nickel=0x928574,aged=0x66594b,bright=0xb8a88d,edge=0x3a3026,stock=0x31211a;
  // Film can with a rolled seam. The perforated reel rests on its lid.
  lathe([[0,0,edge],[.159,0,aged],[.164,.005,nickel],[.164,.025,edge],[.164,.028,bright],
   [.168,.029,nickel],[.168,.047,bright],[.165,.05,aged],[0,.05]],24);
  lathe([[.155,.050,aged],[.155,.054,aged],[0,.054]],24);
  lathe([[.122,.054,stock],[.122,.09,0x58392a],[.107,.09,stock],[.055,.09,0x49291b],[0,.09]],24);
  lathe([[.156,.09,nickel],[.156,.095,bright],[.149,.096,nickel],[.134,.096,aged],[.134,.09]],24);
  lathe([[.049,.09,nickel],[.049,.096,nickel],[.026,.096,bright],[.023,.099,aged],[.009,.099,edge],[.009,.09]],16);
  for(let i=0;i<6;i++){
   const a=turn*i/6;
   const section=(r,w,h)=>point(r,a+w,h);
   const inner=[section(.048,-.297,.0955),section(.048,.297,.0955)];
   const outer=[section(.137,-.146,.0955),section(.137,.146,.0955)];
   quad(nickel,inner[0],outer[0],outer[1],inner[1]);
   for(let j=0;j<2;j++)quad(j?aged:bright,inner[j],outer[j],offset(outer[j],up,-.005),offset(inner[j],up,-.005));
   const stud=t=>add(point(.036,a,.0964),point(.0035,t,0));
   quad(edge,stud(0),stud(1.57),stud(3.14),stud(4.71))
  }
  submit()
 }
 return {plant,boxes,reels}
}
