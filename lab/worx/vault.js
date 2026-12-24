// 3D WORX in the lab: the vault door in the basement's far wall, as on the test page ("4.0 train test · TALL DOOR", main.js "the vault and the way down"),
// without anything beyond it yet (Slain, Dec 15 13:19: the subway and the stairs down come later). The PIN is 3116. Open, the vault shows a dark
// recess the depth of its frame, closed at the back.
import * as THREE from 'three';
import {vaultFace} from './doors.js';

export function vault(G){const S=window.__STAIR;if(!S)return null;const lit=G.lit,scene=G.ft.scene;
 const At=-S.rise*S.n,CI=11.4,VZ=S.ut+2.12,HW=.45,OH=2.0,OY=At+.06,FD=.5,XB=CI+FD;   // opening .9 x 2.0 m, frame 0.5 m deep, ending at XB
 // graphite steel, a green neon line round the opening on both faces and one inset on the door
 const steel=lit({color:0x1c1f22,metalness:.8,roughness:.42,envMapIntensity:.7}),dark=lit({color:0x0b0d0e,metalness:.6,roughness:.5,envMapIntensity:.4}),
  chrome=lit({color:0x9aa0a6,metalness:1,roughness:.25,envMapIntensity:1}),neon=new THREE.MeshBasicMaterial({color:new THREE.Color(0x1eea8c).multiplyScalar(1.7),toneMapped:false});
 const root=new THREE.Group();scene.add(root);
 // a rounded rectangle of neon tube in a plane facing x: w across (z), h up, corner radius r, tube radius t
 const neonRect=(w,h,r,t)=>{const g=new THREE.Group(),A=(x,y,z,o)=>{o.position.set(x,y,z);g.add(o)};
  A(0,h/2,0,new THREE.Mesh(new THREE.BoxGeometry(t*2,t*2,w-2*r),neon));A(0,-h/2,0,new THREE.Mesh(new THREE.BoxGeometry(t*2,t*2,w-2*r),neon));
  A(0,0,w/2,new THREE.Mesh(new THREE.BoxGeometry(t*2,h-2*r,t*2),neon));A(0,0,-w/2,new THREE.Mesh(new THREE.BoxGeometry(t*2,h-2*r,t*2),neon));
  for(const [sy,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const c=new THREE.Mesh(new THREE.TorusGeometry(r,t,6,10,Math.PI/2),neon);c.rotation.y=Math.PI/2;c.rotation.x=sy>0?(sz>0?Math.PI/2:0):(sz>0?Math.PI:-Math.PI/2);c.position.set(0,sy*(h/2-r),sz*(w/2-r));g.add(c)}return g};
 // the frame: a steel plate filling the wall from floor to ceiling, an opening through it, a steel sill
 {const s=new THREE.Shape();s.moveTo(-.85,0);s.lineTo(.85,0);s.lineTo(.85,2.5);s.lineTo(-.85,2.5);s.closePath();const h=new THREE.Path(),r=.06;
  h.moveTo(-HW+r,.06);h.lineTo(HW-r,.06);h.quadraticCurveTo(HW,.06,HW,.06+r);h.lineTo(HW,.06+OH-r);h.quadraticCurveTo(HW,.06+OH,HW-r,.06+OH);h.lineTo(-HW+r,.06+OH);h.quadraticCurveTo(-HW,.06+OH,-HW,.06+OH-r);h.lineTo(-HW,.06+r);h.quadraticCurveTo(-HW,.06,-HW+r,.06);s.holes.push(h);
  const g=new THREE.ExtrudeGeometry(s,{depth:FD,bevelEnabled:false,curveSegments:6});g.rotateY(-Math.PI/2);const m=new THREE.Mesh(g,steel);m.position.set(CI-.02+FD,At,VZ);root.add(m);
  const sill=new THREE.Mesh(new THREE.BoxGeometry(FD+.04,.06,HW*2),dark);sill.position.set(CI+FD/2,At+.03,VZ);root.add(sill);
  /* Slain 16:03: the front neon ran exactly behind the closed leaf's edges, so from an angle the leaf hid its top and sides. It now stands clear of the leaf by 8 cm at each side and 12 cm above */
  /* Slain 18:40: the front neon is an arch: its sides run straight down into the floor. As a full rectangle its bottom bar and round bottom corners lay on the floor and were cut off by the door */
  {const w=HW*2+.5,h=OH+.4,rr=.12,tb=.006,/* wide and tall enough that the closed door, which stands 15 cm proud of the wall, does not hide its corners from where a visitor stands */g=new THREE.Group(),A=(y,z,o)=>{o.position.set(0,y,z);g.add(o)};
   A(h/2,0,new THREE.Mesh(new THREE.BoxGeometry(tb*2,tb*2,w-2*rr),neon));for(const sz of [1,-1]){A(-rr/2,sz*w/2,new THREE.Mesh(new THREE.BoxGeometry(tb*2,h-rr,tb*2),neon));
    const c=new THREE.Mesh(new THREE.TorusGeometry(rr,tb,6,12,Math.PI/2),neon);c.rotation.y=Math.PI/2;c.rotation.x=sz>0?Math.PI/2:0;c.position.set(0,h/2-rr,sz*(w/2-rr));g.add(c)}
   g.position.set(CI-.026,At-.02+h/2,VZ);root.add(g)}
  {const o=neonRect(HW*2+.2,OH+.1,.12,.006);o.position.set(XB+.006,At+.06+OH/2,VZ);root.add(o)}
  for(const s2 of [-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(FD+.06,.006,.024),neon);l.position.set(CI+FD/2,At+.063,VZ+s2*(HW-.03));root.add(l)}
  // lab only, for now: the back of the recess is closed, black, until the stairs down are built behind it
  const back=new THREE.Mesh(new THREE.PlaneGeometry(HW*2+.02,OH+.02).rotateY(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x000000}));back.position.set(XB-.004,OY+OH/2,VZ);root.add(back)}
 // the door: a graphite slab with a plug that seats in the opening, the HUM moiré face, ten bolts, two slim hinges
 const hingeZ=VZ-HW-.06,hingeX=CI-.2,door=new THREE.Group(),leaf=new THREE.Group();door.position.set(hingeX,At,hingeZ);root.add(door);door.add(leaf);
 const bx=(w,h,dd,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,dd),m);o.position.set(x,y,z);leaf.add(o);return o};
 const lz=HW+.06;   // the leaf's centre, measured from the hinge
 bx(.16,OH+.1,HW*2+.1,steel,.1,.06+OH/2,lz);bx(.2,OH-.02,HW*2-.02,dark,.28,.06+OH/2,lz);
 const face=vaultFace(lit,(HW*2+.06)/.76,(OH+.06)/1.962);face.g.rotation.y=-Math.PI/2;face.g.scale.set((HW*2+.06)/.76,(OH+.06)/1.962,1);face.g.position.set(.012,.06+OH/2,lz);leaf.add(face.g);
 const bolts=[];for(let i=0;i<5;i++)for(const s of [-1,1]){const b=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.2,14),chrome);b.position.set(.28,.3+i*.42,lz+s*(HW-.01));leaf.add(b);bolts.push({m:b,s})}
 for(const y of [.35,OH-.25]){const h=new THREE.Mesh(new THREE.CylinderGeometry(.028,.028,.3,14),dark);h.position.set(.02,.06+y,-.01);door.add(h)}
 const glow=new THREE.Mesh(new THREE.PlaneGeometry(HW*2,OH).rotateY(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x1eea8c,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));glow.position.set(CI+.02,OY+OH/2,VZ);root.add(glow);
 // the train's own pieces in the way: every triangle inside a box is clipped out, keeping attributes, userData and name
 const cutBox=(b,except)=>{const skip=new Set();root.traverse(o=>skip.add(o));let n=0;const W=new THREE.Vector3();
  scene.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||skip.has(m)||m===except||m.material?.isShaderMaterial)return;const g=m.geometry;if(!g?.attributes?.position||g.groups.length>1)return;m.updateMatrixWorld(true);
   const bb=new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(m.matrixWorld);if(bb.max.x<=b.x0||bb.min.x>=b.x1||bb.max.z<=b.z0||bb.min.z>=b.z1||bb.max.y<=b.y0||bb.min.y>=b.y1)return;
   const G2=g.index?g.toNonIndexed():g,names=Object.keys(G2.attributes),A=names.map(k=>G2.attributes[k]),sz=A.map(a=>a.itemSize),N=G2.attributes.position.count,out=names.map(()=>[]);let changed=false;
   const vert=i=>{const v=[];A.forEach((a,k)=>{for(let c=0;c<sz[k];c++)v.push(a.array[i*sz[k]+c])});W.fromBufferAttribute(G2.attributes.position,i).applyMatrix4(m.matrixWorld);v.w=[W.x,W.y,W.z];return v};
   const lerp=(p,q,t)=>{const v=p.map((x,i)=>x+(q[i]-x)*t);v.w=p.w.map((x,i)=>x+(q.w[i]-x)*t);return v};
   const clip=(poly,ax,val,less)=>{const ins=v=>less?v.w[ax]<val:v.w[ax]>=val,r=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],pi=ins(p),qi=ins(q);if(pi)r.push(p);if(pi!==qi)r.push(lerp(p,q,(val-p.w[ax])/(q.w[ax]-p.w[ax])))}return r};
   const emit=poly=>{for(let i=1;i+1<poly.length;i++)for(const v of [poly[0],poly[i],poly[i+1]]){let o=0;A.forEach((a,k)=>{for(let c=0;c<sz[k];c++)out[k].push(v[o++])})}};
   for(let t=0;t<N;t+=3){const P=[vert(t),vert(t+1),vert(t+2)],xs=P.map(v=>v.w[0]),ys=P.map(v=>v.w[1]),zs=P.map(v=>v.w[2]);
    if(Math.max(...xs)<=b.x0||Math.min(...xs)>=b.x1||Math.max(...zs)<=b.z0||Math.min(...zs)>=b.z1||Math.max(...ys)<=b.y0||Math.min(...ys)>=b.y1){emit(P);continue}
    changed=true;let R=P;emit(clip(R,2,b.z0,true));R=clip(R,2,b.z0,false);emit(clip(R,2,b.z1,false));R=clip(R,2,b.z1,true);emit(clip(R,0,b.x0,true));R=clip(R,0,b.x0,false);
    emit(clip(R,0,b.x1,false));R=clip(R,0,b.x1,true);emit(clip(R,1,b.y0,true));R=clip(R,1,b.y0,false);emit(clip(R,1,b.y1,false))}
   if(!changed)return;const ng=new THREE.BufferGeometry();names.forEach((k,i)=>ng.setAttribute(k,new THREE.BufferAttribute(new (A[i].array.constructor)(out[i]),sz[i],A[i].normalized)));
   if(g.groups.length===1)ng.addGroup(0,out[0].length/sz[0],g.groups[0].materialIndex);ng.userData=g.userData;ng.name=g.name;ng.computeBoundingSphere();ng.computeBoundingBox();m.geometry=ng;n++});return n};
 cutBox({x0:CI-.03,x1:XB+.1,y0:At+.004,y1:At+2.496,z0:VZ-.85,z1:VZ+.85});
 // the boxes on the floor between the vault and the room (its swing and the walk up to it) are cut, and their blocks taken out of the walking test
 {const C={x0:CI-1.6,x1:CI-.03,y0:At+.004,y1:At+1.4,z0:VZ-1.0,z1:VZ+.85};cutBox(C);/* Slain 18:40: thin pale lines on the floor here were the bottom 4 mm of the cut boxes, left standing as outlines 2 mm above the floor. A second cut takes everything from below the floor up to there, sparing only the floor itself (found by looking straight down) */{scene.updateMatrixWorld(true);const fl=new THREE.Raycaster(new THREE.Vector3(CI-.8,At+1,VZ),new THREE.Vector3(0,-1,0),0,1.3).intersectObjects(scene.children,true).map(h=>h.object).find(o=>{const b=new THREE.Box3().setFromObject(o);return b.max.x-b.min.x>3&&b.max.z-b.min.z>3});fl&&cutBox({...C,y0:At-.05,y1:At+.0045},fl)}const B=window.__WXBLK;if(B)for(let i=B.length-1;i>=0;i--){const b=B[i];if(b.x1>C.x0&&b.x0<C.x1&&b.z1>C.z0&&b.z0<C.z1)B.splice(i,1)}}
 // the PIN pad: four digits, 3116. No instruction line (Slain 13:17, on the lock pads)
 // every fifth wrong code in a visit gets "pushy pushy…" (Slain, Dec 24)
 let wrong=0;
 const pin=onOpen=>{if(document.getElementById('vpin'))return;const PIN='3116';let v='',state='';window.__WXH?.modal?.(true);
  const ov=document.createElement('div');ov.id='vpin';ov.innerHTML=`<style>#vpin{position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:rgba(0,5,3,.74);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);font:12px ui-monospace,monospace;color:#8dffc6}
  #vpin .p{width:300px;padding:30px 30px 30px;border:1.5px solid #1eea8c;box-shadow:0 0 22px rgba(30,234,140,.45),inset 0 0 18px rgba(30,234,140,.12);background:rgba(1,6,3,.92);text-align:center}
  #vpin h3{margin:0 0 4px;font:600 11px ui-monospace,monospace;letter-spacing:.42em;color:#c8ffe4;text-shadow:0 0 10px #1eea8c}#vpin .k{font-size:26px;margin:2px 0 16px;color:#8dffc6;text-shadow:0 0 14px #1eea8c}
  #vpin .s{display:flex;gap:14px;justify-content:center;margin:0 0 22px}#vpin .s i{width:40px;height:52px;border:1px solid rgba(30,234,140,.55);display:grid;place-items:center;font:600 26px ui-monospace,monospace;font-style:normal;color:#eafff4;text-shadow:0 0 12px #1eea8c}
  #vpin .s i.on{border-color:#c8ffe4;box-shadow:0 0 12px rgba(30,234,140,.6)}#vpin .g{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  #vpin button{height:48px;background:rgba(30,234,140,.05);border:1px solid rgba(30,234,140,.6);color:#c8ffe4;font:600 18px ui-monospace,monospace;cursor:pointer;border-radius:24px;text-shadow:0 0 10px #1eea8c}
  #vpin button:hover{background:rgba(30,234,140,.16);box-shadow:0 0 14px rgba(30,234,140,.5)}
  #vpin.bad .p{border-color:#ff4a3a;box-shadow:0 0 22px rgba(255,74,58,.5);animation:vps .45s}#vpin.bad .s i{color:#ff8a7a;border-color:#ff4a3a}#vpin.bad .k{color:#ff6a5a;text-shadow:0 0 14px rgba(255,74,58,.7)}#vpin.ok .s i{color:#fff;border-color:#fff;box-shadow:0 0 18px #fff}
  @keyframes vps{20%{transform:translateX(-9px)}40%{transform:translateX(8px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}</style>
  <div class="p"><h3>VAULT</h3><div class="k">錠</div><div class="s"><i></i><i></i><i></i><i></i></div><div class="g">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-k="${n}">${n}</button>`).join('')}<button data-k="x">✕</button><button data-k="0">0</button><button data-k="e">入</button></div></div>`;
  document.body.append(ov);const slots=[...ov.querySelectorAll('.s i')],kk=ov.querySelector('.k');
  const show=()=>slots.forEach((s,i)=>{s.textContent=v[i]?'•':'';s.classList.toggle('on',i===v.length)});show();
  const close=()=>{ov.remove();removeEventListener('keydown',key,true);window.__WXH?.modal?.(false)};
  const enter=()=>{if(state||v.length<4)return;if(v===PIN){state='ok';ov.classList.add('ok');slots.forEach((s,i)=>s.textContent=PIN[i]);kk.textContent='開';setTimeout(()=>{close();onOpen()},900)}
   else{state='bad';ov.classList.add('bad');const pushy=++wrong%5===0;kk.textContent=pushy?'pushy pushy…':'拒否';setTimeout(()=>{state='';v='';ov.classList.remove('bad');kk.textContent='錠';show()},pushy?2200:700)}};
  const press=k=>{if(state)return;if(k==='x')v=v.slice(0,-1);else if(k==='e')return enter();else if(v.length<4)v+=k;show();if(v.length===4)setTimeout(enter,180)};
  const key=e=>{e.stopImmediatePropagation();if(e.key==='Escape')return close();if(/^[0-9]$/.test(e.key))press(e.key);else if(e.key==='Backspace')press('x');else if(e.key==='Enter')press('e')};addEventListener('keydown',key,true);
  ov.addEventListener('pointerdown',e=>{if(e.target===ov)close()});ov.querySelectorAll('button').forEach(b=>b.onclick=()=>press(b.dataset.k))};
 // the hover line, as the test's: white, "Vault / click to enter the PIN"
 const tip=document.createElement('div');tip.id='vaulttip';tip.innerHTML='Vault<small>click to enter the PIN</small>';
 tip.style.cssText='position:fixed;left:50%;top:56%;transform:translateX(-50%);z-index:60;pointer-events:none;opacity:0;transition:opacity .25s;text-align:center;font:600 15px/1.3 ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase';
 {const s=document.createElement('style');s.textContent='#vaulttip{color:#e8f2ee;text-shadow:0 0 8px #fff,0 0 22px rgba(255,255,255,.5)}#vaulttip small{display:block;font-size:10px;letter-spacing:.2em;opacity:.75;margin-top:3px}';document.head.append(s)}document.body.append(tip);
 let state='shut',openT=null,hover=false;const cam=G.ft.camera,dir=new THREE.Vector3(),cp=new THREE.Vector3();
 const openVault=()=>{if(state!=='shut')return;state='opening';openT=null};
 // a click while looking at the shut vault opens the PIN pad, and goes no further (the gallery's own click does nothing with it)
 G.rn.domElement.addEventListener('click',e=>{if(!hover||document.getElementById('vpin'))return;e.stopImmediatePropagation();e.preventDefault();pin(openVault)},true);
 return {root,get open(){return state==='open'},openVault,pin:()=>pin(openVault),
  update(t){face.update(t,cam);
   cam.getWorldPosition(cp);cam.getWorldDirection(dir);const c=new THREE.Vector3(CI-.05,At+1.1,VZ),d=c.sub(cp),r=d.length();hover=state==='shut'&&!G.inWhite()&&r<2.6&&d.dot(dir)/r>.8&&!document.getElementById('vpin');tip.style.opacity=hover?1:0;
   if(state==='opening'){openT??=t;const k=Math.min(1,(t-openT)/5.2);
    const k1=Math.min(1,k/.35),k2=Math.max(0,Math.min(1,(k-.3)/.12)),k3=Math.max(0,Math.min(1,(k-.42)/.58)),e3=k3*k3*(3-2*k3);
    for(const b of bolts)b.m.position.z=lz+b.s*(HW-.01-.16*Math.min(1,k1*1.2));
    leaf.position.x=-.03*k2;door.rotation.y=e3*1.75;glow.material.opacity=.35*Math.sin(Math.min(1,k/.5)*Math.PI*.5)*(1-e3);
    if(k>=1)state='open'}}}}
