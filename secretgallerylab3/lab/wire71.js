// Blackened wire and cold steel, with no light source of their own.
// Frames keep their actual size and the same art, title, maps and identity.
import * as T from '/calebslain.comv4/secretgallerylab3/vendor/three.module.min.js';
export function makeWire(scene,fire){
 const group=new T.Group(),rows=[],hung=new Map();
 group.name='drying wire';group.userData.mobileArt=true;scene.add(group);group.visible=false;
 const metal=new T.MeshStandardMaterial({color:0x373737,roughness:.66,metalness:.68,envMapIntensity:.12});
 const iron=new T.MeshBasicMaterial({color:0x101214});
 const clipGeo=new T.BoxGeometry(.028,.105,.026);
 const X=fire.x+1.17,Z=fire.z+3.02,span=7.64;
 function row(){
  const i=rows.length,z=Z+i*1.52,x=X-.53*i;
  const line=new T.Group();line.position.set(x,0,z);group.add(line);
  const top=u=>2.05+.024*u-.114*(1-(u/span*2)**2);
  for(const side of [-1,1]){
    const u=side*span*.5,h=top(u)+.11;
    const pole=new T.Mesh(new T.CylinderGeometry(.021,.026,h,9),metal);
    pole.position.set(u,h*.5,0);line.add(pole);
    for(const offset of [-.018,.018]){
      const band=new T.Mesh(new T.CylinderGeometry(.03,.03,.017,10),iron);
      band.position.set(u,top(u)+offset,0);line.add(band)
    }
  }
  const path=new T.CatmullRomCurve3(Array.from({length:13},(_,j)=>{
    const u=span*(j/12-.5);return new T.Vector3(u,top(u),0)
  }));
  line.add(new T.Mesh(new T.TubeGeometry(path,32,.0048,5,false),iron));
  const r={x,z,top,line,slots:[]};rows.push(r);return r
 }
 row();
 // Start nearest the fire. Fit later arrivals into gaps first.
 function fit(w){
  for(const r of rows){
   const a=-span*.5+.12+w*.5,b=-a;
   const test=[-.65,a,b,...r.slots.flatMap(s=>[s.u-(s.w+w)*.5-.19,s.u+(s.w+w)*.5+.19])].sort((a,b)=>Math.abs(a+.65)-Math.abs(b+.65));
   for(const u of test)if(u>=a&&u<=b&&r.slots.every(s=>Math.abs(s.u-u)>=(s.w+w)*.5+.17))return {r,u}
  }
  return {r:row(),u:0}
 }
 function hang(s){
  const {r,u}=fit(s.w),h=r.top(u),root=s.work.root;
  const clips=[],originals=[],k={r,u,clips,originals,w:s.w};
  r.slots.push(k);hung.set(s,k);
  for(const side of [-1,1]){
    const p=new T.Mesh(clipGeo,metal);
    p.position.set(u+side*s.w*.31,h-.024,-.014);p.rotation.z=.024;
    r.line.add(p);clips.push(p)
  }
  scene.add(root);
  root.position.set(r.x+u,Math.max(.045+s.h*.5,h-s.h*.5-.044),r.z-.014);
  root.rotation.set(.034,Math.PI,-.024,'YXZ');
  for(const m of root.children){
   if(!m.material?.isMeshStandardMaterial)continue;
   const original=m.material,M=original.clone();originals.push([m,original]);
   M.color.multiplyScalar(.17);M.envMapIntensity=.024;
   M.emissive.setHex(0xff8941);M.emissiveIntensity=.009;M.emissiveMap=M.map;
   m.material=M
  }
 }
 function remove(s){
  const k=hung.get(s);if(!k)return;
  for(const clip of k.clips)clip.removeFromParent();
  for(const [mesh,old] of k.originals){mesh.material.dispose();mesh.material=old}
  k.r.slots.splice(k.r.slots.indexOf(k),1);hung.delete(s)
 }
 function tick(t,on){
   group.visible=on;if(!on||!hung.size)return;
   const level=.024+.006*Math.sin(t*7.4)+.003*Math.cos(t*13.5)+.003*Math.sin(t*4.3);
   for(const [s,k] of hung){
     const v=level/(1+.085*((k.r.x+k.u-fire.x)**2+(k.r.z-fire.z)**2));
     for(const [m] of k.originals)m.material.emissiveIntensity=v
   }
 }
 return {hang,remove,tick}
}
