// The connecting car (test, ?car=1). Rebuilt Dec 28 2026 (Slain: "it needs to be built in the style of the train itself").
// It is not modelled here: it is the train's own last 2.85 m twice, the second turned round to face the first (so two windows a side, ceiling, lamps, curtains, carpet, an end wall at each end), seats and luggage left out, and moved on by the car's length.
// The train's light is worked out from the distance to the hall's end (uTZ0), so the copy's materials are given a hall's end moved by the same amount and take exactly the light the original has.
// Its two doors are never open together, so the train never draws the white gallery and the white gallery never draws the train or the hall. Doors and rules: __carTick in lab/index.html.
import * as THREE from 'three';
const LAYER=1,HALF=2.85,LEN=2*HALF,GAP=.13,DW=.72,DH=2.27;
// T: the page's own helpers and three.js classes (its copy is another instance than this module's): X(w,h,d,grain) box with wood grain, Mesh, Group, Geo, Attr, Std
export function makeCar({T,scene,cz,so,z0,white,wz}){
 const {X,Mesh,Group,Geo,Attr,Std}=T,L0=cz+HALF,LF=cz+LEN,S=GAP+LEN,carZ={value:z0.value-S},made=new Map;
 // the same material and shader, lit as if it stood where it was copied from
 const lit=m=>{if(!m.isMeshStandardMaterial)return m;let c=made.get(m);if(!c){c=m.clone();const a=m.onBeforeCompile,k=m.customProgramCacheKey;c.customProgramCacheKey=()=>k.call(m);c.onBeforeCompile=(s,r)=>{a.call(m,s,r);s.uniforms.uTZ0=carZ};made.set(m,c)}return c};
 const body=new Group(),back=new Group();body.name='car';
 const add=(g,arr,m)=>{if(!arr.pos.length)return;const b=new Geo();b.setAttribute('position',new Attr(new Float32Array(arr.pos),3));b.setAttribute('normal',new Attr(new Float32Array(arr.nor),3));b.setAttribute('uv',new Attr(new Float32Array(arr.uv),2));const q=new Mesh(b,m);q.receiveShadow=q.castShadow=false;q.userData.noSkirt=1;g.add(q);return q};
 let wood=null,brass=null,cream=null;const V=new THREE.Vector3(),N=new THREE.Vector3();
 const src=[];scene.updateMatrixWorld(true);
 scene.traverse(o=>{if(!o.isMesh||!o.visible||!o.material||Array.isArray(o.material)||!o.geometry.attributes.normal)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
  if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox();const b=o.boundingBox;if(b.max.z<-13&&b.max.z>-14&&b.min.z<-30&&b.min.z>-31&&o.count===15)src.push(o);return}
  const b=g.boundingBox,m=o.material;if(b.min.z<cz+1.6&&b.min.z>cz-.2&&b.max.z>-14.5&&b.max.z<-12&&b.max.z-b.min.z>15&&!(m.isShaderMaterial&&g.attributes.position.count<80))src.push(o)});
 for(const o of src){const m=o.material,g=o.geometry,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,ix=g.index,cnt=ix?ix.count:p.count,hex=m.color?m.color.getHexString():'';
  if(hex==='000000')continue;const out={pos:[],nor:[],uv:[]};
  const put=(t,A,z)=>{t.pos.push(A[0],A[1],z);t.nor.push(A[3],A[4],A[5]);t.uv.push(A[6],A[7])};
  // a triangle, cut off at the near end of the copied stretch
  const tri=(a,b,c,floor)=>{const E=floor?LF:L0;const P=[a,b,c],R=[];for(let i=0;i<3;i++){const A=P[i],B=P[(i+1)%3],ia=A[2]<=E,ib=B[2]<=E;if(ia)R.push(A);if(ia!==ib){const t=(E-A[2])/(B[2]-A[2]);R.push(A.map((v,k)=>v+(B[k]-v)*t))}}for(let i=1;i+1<R.length;i++){const Q=[R[0],R[i],R[i+1]];for(const q of Q)put(out,q,q[2]-S);
   // the other half: the same, turned round (the carpet runs through in one piece)
   if(!floor)for(const q of Q)put(out,[-q[0],q[1],0,-q[3],q[4],-q[5],q[6],q[7]],2*cz-GAP-q[2])}};
  const at=(i,M)=>{V.fromBufferAttribute(p,i);N.fromBufferAttribute(n,i);if(M){V.applyMatrix4(M);N.transformDirection(M)}return[V.x,V.y,V.z,N.x,N.y,N.z,u?u.getX(i):0,u?u.getY(i):0]};
  if(o.isInstancedMesh){const M=new THREE.Matrix4();for(let k=0;k<o.count;k++){o.getMatrixAt(k,M);if(M.elements[14]>L0)continue;for(let i=0;i<cnt;i+=3)tri(...[0,1,2].map(j=>at(ix?ix.getX(i+j):i+j,M)))}add(body,out,lit(m));continue}
  // separate pieces (a rail, a panel, a cushion) by shared corners, so whole seats and cases can be left out
  const id=new Int32Array(cnt),par=[],key=new Map,find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
  for(let i=0;i<cnt;i++){const v=ix?ix.getX(i):i,k=Math.round(p.getX(v)*5e3)+','+Math.round(p.getY(v)*5e3)+','+Math.round(p.getZ(v)*5e3);let j=key.get(k);if(j===undefined){j=par.length;par.push(j);key.set(k,j)}id[i]=j}
  for(let i=0;i<cnt;i+=3){const a=find(id[i]);par[find(id[i+1])]=a;par[find(id[i+2])]=find(a)}
  const bb=new Map;for(let i=0;i<cnt;i++){const r=find(id[i]),v=ix?ix.getX(i):i,x=Math.abs(p.getX(v)),y=p.getY(v),z=p.getZ(v);let b=bb.get(r);if(!b)bb.set(r,b=[9,-9,9,-9,99,-99]);b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],y);b[3]=Math.max(b[3],y);b[4]=Math.min(b[4],z);b[5]=Math.max(b[5],z)}
  const metal=hex==='15130f'||hex==='c09a50',keep=b=>metal&&b[3]<.95?false:b[3]<.08?b[5]-b[4]>15:b[2]>1.35||b[5]<cz+.16||b[3]>1.45||b[0]>1.40;
  for(let i=0;i<cnt;i+=3){const b=bb.get(find(id[i]));const fl=b[3]<.08;if(b[4]>(fl?LF:L0)||!keep(b))continue;tri(...[0,1,2].map(j=>at(ix?ix.getX(i+j):i+j)),fl)}
  add(body,out,lit(m));
  if(hex==='939eac')wood=m;if(hex==='c09a50'&&g.attributes.position.count>1e4)brass=m;if(hex==='cfc6b0')cream=m}
 if(!wood||!brass||!cream)throw new Error('the train\'s end was not found');
 // the walls at the near join: the flat end wall itself has no thickness, so a lining closes the pocket round the doorway
 const box=(g,w,h,d,ax,x,y,z,m)=>{const q=new Mesh(X(w,h,d,ax).translate(x,y,z),m);q.castShadow=q.receiveShadow=false;q.userData.noSkirt=1;g.add(q);return q};
 for(const z of [cz-GAP/2,so+GAP/2-.005]){box(body,2*DW+.1,.03,GAP,'x',0,DH+.015,z,lit(wood));box(body,2*DW+.1,.012,GAP,'x',0,.006,z,lit(brass));for(const s of [-1,1])box(body,.012,DH,.02,'y',s*(DW+.006),DH/2,z+(z>cz-1?-1:1)*(GAP/2-.012),lit(wood))}
 // one door leaf: walnut frame, a raised panel below, a tall frosted pane above, a brass pull
 const leaf=(s,W,B,P)=>{const g=new Group(),w=DW+.012,st=.12,wy0=1.02,wy1=DH-.17,iw=w-2*st,t=.042;
  for(const k of [-1,1])box(g,st,DH,t,'y',k*(w-st)/2,DH/2,0,W);box(g,iw,.2,t,'x',0,.1,0,W);box(g,iw,.16,t,'x',0,wy0-.08,0,W);box(g,iw,DH-wy1,t,'x',0,(DH+wy1)/2,0,W);
  box(g,iw,wy0-.36,.016,'y',0,(.2+wy0-.16)/2,0,W);for(const k of [-1,1]){box(g,iw-.09,wy0-.45,.012,'y',0,(.2+wy0-.16)/2,k*.013,W);
   for(const [a,b,c,d,e] of [[iw,.012,.006,0,.206],[iw,.012,.006,0,wy0-.166],[.012,wy0-.36,.006,-iw/2+.006,(.2+wy0-.16)/2],[.012,wy0-.36,.006,iw/2-.006,(.2+wy0-.16)/2],[iw,.012,.006,0,wy0+.006],[iw,.012,.006,0,wy1-.006],[.012,wy1-wy0,.006,-iw/2+.006,(wy0+wy1)/2],[.012,wy1-wy0,.006,iw/2-.006,(wy0+wy1)/2]])box(g,a,b,c,'x',d,e,k*.017,B);
   box(g,.02,.36,.02,'y',-s*(w/2-.05),1.06,k*.036,B);box(g,.044,.44,.006,'y',-s*(w/2-.05),1.06,k*.023,B)}
  box(g,iw,wy1-wy0,.01,'y',0,(wy0+wy1)/2,0,P);box(g,.022,wy1-wy0,.03,'y',0,(wy0+wy1)/2,0,W);for(const q of [.3,.7])box(g,iw,.022,.03,'x',0,wy0+(wy1-wy0)*q,0,W);g.traverse(o=>o.layers.enable(LAYER));return g};
 const pane=lit(cream).clone();{const c=lit(cream);pane.onBeforeCompile=c.onBeforeCompile;pane.customProgramCacheKey=c.customProgramCacheKey;pane.emissive.setRGB(.20,.12,.055)}
 const pair=(W,B,P,z,to)=>{const q=[-1,1].map(s=>{const l=leaf(s,W,B,P);l.position.set(s*DW/2,0,z);to.add(l);return l});q.z=z;return q};
 const doorA=new Group(),doorB=new Group(),A=pair(lit(wood),lit(brass),pane,cz-GAP/2,doorA),B=pair(lit(wood),lit(brass),pane,so+GAP/2-.01,doorB);
 // the gallery's own copy of its door, under the gallery's light
 const std=(m,c)=>new Std({map:m.map||null,normalMap:m.normalMap||null,normalScale:m.normalScale,color:c,roughness:m.roughness,metalness:0,envMapIntensity:.35});
 const pw=new Std({color:0xe9dcc2,roughness:.5});pw.emissive.setRGB(.55,.40,.22);const doorW=new Group(),C=pair(std(wood,new wood.color.constructor(0xd8a98a)),std(brass,new brass.color.constructor(0xb98a45)),pw,wz+GAP/2,doorW);white.add(doorW);
 body.traverse(o=>o.layers.enable(LAYER));scene.add(body,doorA,doorB);
 // the scenery outside the windows runs on past the car
 scene.traverse(o=>{const g=o.geometry;if(!o.isMesh||!g||!g.attributes.position||g.attributes.position.count!==4||!(o.material&&(o.material.uniforms||o.material.isMeshBasicMaterial)))return;g.computeBoundingBox();const b=g.boundingBox;if(b.max.y<4.4||b.max.y>4.6||b.min.y>-1.4||b.min.z<cz-.05||b.min.z>cz+.05)return;const p=g.attributes.position;for(let i=0;i<4;i++)if(p.getZ(i)<cz+.05)p.setZ(i,p.getZ(i)-(cz-so));p.needsUpdate=true;g.computeBoundingBox();o.layers.enable(LAYER)});
 scene.traverse(o=>{if(o.isLight)o.layers.enable(LAYER)});
 const set=(q,o)=>{const k=o*o*(3-2*o);q.forEach((m,i)=>m.position.x=(i?1:-1)*(DW/2+k*(DW-.02)))};
 return{LAYER,body,doorA,doorB,doorW,set(a,b){set(A,a);set(B,b);set(C,b)}};
}
