// Night Crossing 54, source 4c17f94. Build the artist's original mouldings
// off the main thread. Positions stay in frame space for carrying and swapping.
function carve80({k,w,h,r},{data,W,H}){
 const pi=Math.PI,tau=2*pi,{min,max,abs,cos,sin,sqrt,exp,pow}=Math;
 const a=w/2,b=h/2,dep=r*.5+.03;
   const xyz=[],uv=[],color=[],ix=[],R=r*[1.16,1.04,1.27,1.19][k];
   // Reference coordinates in the original photographs. Work in physical
   // moulding widths from the sight. The same diagonal belongs to both rails.
   const [cx,cy,P,center,edge1,edge2,corner]=[
    [657,753,122,401,551,584,604],
    [726,481,123,451,502,640,674],
    [866,746,278,612,716,788,845],
    [1206,1335,218,748,988,1055,1102]
   ][k];
   const bell=(x,w)=>Math.exp(-x*x/(w*w)),mix=(a,b,u)=>a+(b-a)*u;
   // Measured fillet, ovolo, hollow, reeding, and return heights.
   const sections=[
   [[0,.39],[.083,.595],[.11,.62],[.134,.61],[.22,.496],[.237,.47],[.248,.65],[.292,.706],[.351,.666],[.374,.55],[.389,.8],[.41,.82],[.424,.625],[.49,.52],[.57,.49],[.64,.546],[.72,.73],[.74,.829],[.764,.85],[.79,.759],[.818,.905],[.86,.812],[1,.78]],
   [[0,.37],[.082,.58],[.118,.59],[.15,.55],[.162,.45],[.208,.56],[.256,.575],[.274,.495],[.316,.495],[.361,.736],[.383,.77],[.406,.746],[.439,.651],[.47,.79],[.524,.885],[.557,.897],[.59,.79],[.604,.635],[.71,.68],[.838,.66],[.876,.715],[.89,.865],[.912,.901],[.933,.856],[.94,.71],[.952,.838],[1,.774]],
   [[0,.39],[.057,.584],[.083,.615],[.109,.568],[.125,.516],[.136,.723],[.154,.74],[.172,.6],[.189,.605],[.2,.716],[.234,.793],[.295,.77],[.326,.625],[.34,.745],[.409,.858],[.432,.84],[.46,.588],[.54,.492],[.646,.47],[.733,.619],[.778,.829],[.798,.872],[.835,.78],[1,.68]],
   [[0,.38],[.068,.573],[.089,.562],[.099,.492],[.116,.6],[.157,.65],[.178,.593],[.187,.489],[.208,.65],[.22,.682],[.258,.536],[.281,.577],[.299,.724],[.318,.751],[.343,.638],[.361,.526],[.47,.468],[.568,.513],[.646,.684],[.665,.776],[.689,.814],[.717,.67],[.741,.496],[.817,.557],[.889,.529],[.921,.683],[.94,.749],[.963,.755],[1,.652]]
   ][k];
   const section=d=>{
    for(let j=1;j<sections.length;j++){
     const [q,h]=sections[j],[p,l]=sections[j-1];
     if(q>=d)return mix(l,h,(d-p)/(q-p))
    }return sections.at(-1)[1]
   };
   // Relief in original pixel coordinates. A smooth boss, flutes and
   // recessed channels are independent of photographic exposure.
   const bosses=[
    [[725,842,39,36,.39],[763,861,14,14,.22],[691,850,26,14,.23],[402,838,33,35,.49],[440,850,21,14,.23],[474,832,13,14,.18],[646,834,24,17,.25]],
    [[771,527,23,21,.09]],
    [[920,1038,107,92,.49],[809,1001,39,45,.38],[875,957,41,49,.26],[990,1123,33,26,.31],[962,692,51,37,.26],[893,757,28,31,.24]],
    [[1354,1484,79,69,.47],[1251,1457,44,52,.42],[1328,1372,45,32,.2],[1181,1439,43,43,.22],[848,1434,43,31,.21],[759,1450,74,58,.43],[771,1404,37,27,.18]]
   ][k];
   const return28=[[.012,.946,.83],[.046,.801,.53],[.054,.661,.33],[.073,.557,.32],[.115,.506,.66],[.123,.421,.38],[.108,.35,.65],[.09,.304,.52],[.09,0,.18]];
   for(let side=0;side<4;side++){
    const horiz=side%2===0,span=horiz?a:b,off=horiz?b:a,sg=side<2?1:-1,end=span/R;
    // Give the centre and corner reserved blocks. Extend only the plain
    // interval between them, reflecting its repeat at registered endpoints.
    const stop=(cx-edge2)/P,begin=(edge1-center)/P,scale=min(1,end/(stop+begin+.16));
    const gap=end-(stop+begin)*scale;
    let repeats=max(1,2*Math.round((gap*P/(edge2-edge1)-1)/2)+1);
    if(k===2)repeats=min(repeats,9);if(k===3)repeats=min(repeats,7);
    const map=s=>{
     if(s<0)return -P*s;
     s=min(end,s);
     if(s<stop*scale)return -P*s/scale;
     if(s>end-begin*scale)return center-cx+(end-s)*P/scale;
     const f=(s-stop*scale)/gap*repeats;
     return mix(edge2,edge1,1-abs(1-f%2))-cx
    };
    const n=min(112,Math.ceil(47+end*6)),D=43;
    const stride=D+2+return28.length,start=xyz.length/3;
    for(let i=0;i<=2*n;i++){
     const t=min(i,2*n-i)/n;
     for(let h=-1;h<=D+return28.length;h++){
      const u=min(1,max(0,h/D));
      let s=t*(end+u)-u;
      const base=map(s)+cx,delta=cx-base;
      const near=bell(s+.56,.51),mid=bell(end-s,.434);
      let edge=1;
      if(k===0)edge=.8-.066*sin(pi*t)**2+.171*bell((base-401),68)+.177*bell((base-717),91)+.057*near+.035*mid;
      if(k===2)edge=.76-.045*sin(pi*t)**2+.126*bell(base-612,69)+.202*bell(base-1030,149)+.089*near;
      if(k===3)edge=.962+.016*near-.056*sin(pi*t)**2;
      const d=u+(edge-1)*u**4;
      s=t*(end+d)-d;
      const alongRef=map(s),across=d*P;
      let X=cx+(horiz?alongRef:across),Y=cy+(horiz?across:alongRef);
      // Use the vertical lattice for both axles of the shell pattern.
      if(k===2){X=cy+across;Y=cx+alongRef}
      if(k===0&&horiz)Y+=.008*max(0,-alongRef);
      if(k===3&&horiz)Y-=.012*max(0,-alongRef);
      if(k===1&&horiz)Y-=.011*max(0,-alongRef);
      if(k===1&&!horiz)X-=.014*max(0,-alongRef);
      const pixel=(x,y)=>4*(Math.round(x)+W*Math.round(y));
      let l=pixel(X,Y);
      for(let j=0;j<24&&d>.57&&data[l]-data[l+2]<11;j++){
       if(horiz&&k!==2)Y-=1;else X-=1;
       l=pixel(X,Y)
      }
      let lum=0;
      for(const o of [0,8,-8,W*8,-W*8])lum+=(data[l+o]+data[l+o+1])/2550;
      let relief=0;
      for(const [x,y,w,h,v] of bosses)relief+=v*bell(X-x,w)*bell(Y-y,h);
      if(k===2){
       const x=X-861,y=Y-963;
       relief+=bell(x-62,74)*bell(y-67,69)*.186*cos(29*Math.atan2(y,x));
      }
      if(k===3)relief+=.102*bell(X-1357,59)*bell(Y-1489,58)*cos(7*Math.atan2(Y-1470,X-1340));
      let height=section(d)+relief+(.021+min(.33,relief)*.65+(k===1&&d>.6&&d<.88?.24:0))*(lum-.46);
      let ext=d,intensity=1;
      if(h<0){height=.17;intensity=.32}
      if(h>D){
       const [cut,z,v]=return28[h-D-1];ext-=cut;height*=z;intensity=v;
       X=cx+P*.067;Y=cy-min(.95,max(0,t))*.59*P
      }
      const along=(i/n-1)*(span+ext*R),perp=off+ext*R;
      xyz.push(sg*(horiz?along:perp),sg*(horiz?perp:-along),dep*height);
      uv.push(X/W,1-Y/H);
      const c=intensity*[1.38,3.3,1.27,1.51][k]*(horiz?(side===0?1:.79):.91-.118*(i/n-1));
      color.push(c,c,c);
      let z=xyz.length/3-1,w=z-stride;
      if(i&&h>=0)ix.push(w-1,z-1,z,w-1,z,w)
     }
    }
    // Sculpt a rolled lip and a fan of chased leaves on the central tablet.
    // Each strip sinks into the measured bed at the two ends.
    function chase(sign,path,width,rise,steps){
     const cols=8,base=xyz.length/3;
     for(let i=0;i<=steps;i++){
      let f=i/steps,[x,y]=path(f),[l,m]=path(f-.001),[q,p]=path(f+.001);
      const len=Math.hypot(q-l,p-m)||1,taper=Math.pow(max(.0001,sin(pi*f)),.52);
      for(let j=0;j<=cols;j++){
       let b=j/cols*2-1,w=b*width*(.08+.92*taper);
       let d=min(.991,max(.04,y+w*(q-l)/len)),z=1+d*D;
       let u=n+sign*n*(x-w*(p-m)/len)/(end+d);
       u=min(2*n-.001,max(.001,u));
       const o=Math.floor(u),h=Math.floor(z),v=start+o*stride+h;
       const at=j=>mix(mix(xyz[v*3+j],xyz[v*3+3+j],z-h),mix(xyz[(v+stride)*3+j],xyz[(v+stride+1)*3+j],z-h),u-o);
       let crest=Math.sqrt(max(0,1-b*b))*(.87+.13*cos(tau*b));
       xyz.push(at(0),at(1),at(2)+dep*(rise*taper*crest-.012));
       uv.push((cx-.19*P+.035*P*b)/W,1-(cy+.061*P+.018*P*f)/H);
       if(k===2){uv[uv.length-2]=(cy+.065*P+.018*P*f)/W;uv[uv.length-1]=1-(cx-.19*P+.035*P*b)/H}
       const c=(.076+1.05*crest)*[.89,1.8,1.95,1.41][k];
       color.push(c,c*.92,c*.81);
       if(i&&j){let a=xyz.length/3-1,e=a-cols-1;
        if(sign>0)ix.push(e-1,a-1,a,e-1,a,e);else ix.push(e-1,a,a-1,e-1,e,a)}
      }
     }
    }
    if(k===3&&end>2.35)for(let sign of [-1,1]){
     const ctr=end*.505;
     for(let j=0;j<7;j++){
      let theta=tau*j/7;
      chase(sign,f=>[ctr+.165*f*cos(theta+.32*f),.512+.135*f*sin(theta+.32*f)],.049,.182,9)
     }
     for(let dir of [-1,1]){
      chase(sign,f=>[ctr+dir*.64*f,.51-.06*sin(pi*f)],.013,.08,16);
      for(let j=0;j<3;j++)chase(sign,f=>[ctr+dir*(.088+j*.096+f*.262),.47+(j%2?-.10:.13)*sin(pi*f*.79)+j*.017],.042,.117,11)
     }
    }
    if((k===0||k===2)&&end>1.04)for(let sign of [-1,1]){
     if(k===2){
      for(let j=0;j<4;j++)chase(sign,f=>[.011+j*.009+(.019+j*.071)*max(0,f)**1.55,.46+(.494-.037*j)*f+.023*sin(pi*f)],.024+.003*j,.25-.023*j,16);
     }
     chase(sign,f=>{
      let angle=2.29-f*7.02,r=.203-.185*f;
      return [.306+r*cos(angle),.665+r*.93*sin(angle)]
     },.052,.176,37);
     for(let j=0;j<3;j++)chase(sign,f=>[.30+(.54-.113*j)*f,.773-.145*j/2-(.189-.041*j)*f+(.11-.091*j)*sin(pi*f)],.045,.159-.018*j,16);
    }
   }

 if(xyz.length/3>65535||xyz.some(n=>!Number.isFinite(n)))throw Error('Invalid frame');
 return {positions:new Float32Array(xyz),uvs:new Float32Array(uv),colors:new Float32Array(color),triangles:new Uint16Array(ix)}
}
self.onmessage=({data:{jobs,photos}})=>{
 const frames=jobs.map(job=>carve80(job,photos[job.k]));
 self.postMessage(frames,frames.flatMap(g=>Object.values(g).map(a=>a.buffer)))
}
