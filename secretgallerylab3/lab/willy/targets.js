// The desert is a box painted with sky and sand. Only its finite walkable
// floor, the cabin, fence, gate, framed film, easel, rocks and firewood take hits.
// This registry is shared by the sight and shots. It adds no render objects.
export function createDemonTargets(T, scene, room, extras = []) {
  const {zone,door,bh,hitMats:m,filmMat} = room;
  const surfaces = [], stops = [], windows = [], owned = [], rocks = [], sources = new Map();
  const ray = new T.Raycaster(), hits = [], tmp = new T.Vector3();
  ray.layers.enableAll();
  const playable = room.playable;
  const visible = mesh => {
    for (let p=mesh; p; p=p.parent) if (!p.visible) return false;
    return true;
  };
  const proxyMaterial = new T.MeshBasicMaterial({side:T.DoubleSide, colorWrite:false, depthWrite:false});
  function proxy(geometry, name, accept) {
    const mesh = new T.Mesh(geometry, proxyMaterial);
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    owned.push(geometry);
    // Reject an invalid hit here, so both the supplied laser and ordinary
    // raycasts also see any valid contact farther down the ray.
    if (accept) {
      const intersect = mesh.raycast;
      mesh.raycast = function(rc, out) {
        const n = out.length;
        intersect.call(this, rc, out);
        for (let j=out.length-1; j>=n; j--) if (!accept(out[j].point)) out.splice(j,1);
      };
    }
    return mesh;
  }

  // Static meshes are batched by material in world coordinates in p1().
  // Each rock is a detail-3 icosahedron. Keep views onto the original vertex
  // data, giving the ray a separate bounding box for each rock. This skips
  // the many distant stones in the same batch without copying any triangles.
  function addRocks(mesh) {
    const p = mesh.geometry.attributes.position, stride = 3*20*4*4;
    for (let i=0; i<p.count; i+=stride) {
      const count = Math.min(stride,p.count-i);
      const sub = new T.BufferAttribute(p.array.subarray(i*3,(i+count)*3),3);
      const box = new T.Box3().setFromBufferAttribute(sub);
      const extent=.5*box.getSize(tmp).length();
      box.getCenter(tmp);
      if (!playable(tmp.x,tmp.z,-extent)) continue;
      const geo = new T.BufferGeometry();
      geo.setAttribute('position',sub);
      geo.boundingBox = box;
      const rock = proxy(geo,'Demon / rock',pt => visible(mesh) && playable(pt.x,pt.z));
      sources.set(rock,{mesh,offset:i,count});
      surfaces.push(rock);
      rocks.push(box);
    }
  }
  const allowed = new Set([m.wall,m.inside,m.wood,m.char,m.gilt,m.back,filmMat,...room.cabinSolids].filter(Boolean));
  for (const group of scene.children) {
    if (group.name!=='desert' && group.name!=='desertB' && group.name!=='desertC' && group.name!=='desertArch') continue;
    for (const mesh of group.children) {
      if (!mesh.isMesh) continue;
      if (mesh.material===m.rock) addRocks(mesh);
      else if (mesh.material===room.cabinGlass) windows.push(mesh);
      else if (allowed.has(mesh.material)) surfaces.push(mesh);
    }
  }
  const extraSolids = [];
  const trackProp = prop => prop.traverse(node => {
    if (node.isMesh && !surfaces.includes(node)) {
      surfaces.push(node);
      extraSolids.push(node);
    }
  });

  for (const prop of extras) trackProp(prop);
  room.trackDesertProp=trackProp;
  for(const prop of room.pickup?.parts||[])trackProp(prop);
  // The hall joins the west face of the double arch. While looking back
  // through to the gallery its opening blocks projection, never taking a mark.
  // When the hall is hidden it is possible to walk around the far side.
  const east=zone.xmin-.39, west=east-door.depth+.97;
  const arch = new T.Shape();
  arch.moveTo(-door.ow,0);
  arch.lineTo(-door.ow,door.spring);
  for (let j=1; j<=30; j++){
    const a = Math.PI*(1-j/30);
    arch.lineTo(door.ow*Math.cos(a),door.spring+door.ow*Math.sin(a));
  }
  arch.lineTo(door.ow,0);
  arch.closePath();
  const opening = new T.ShapeGeometry(arch).rotateY(-Math.PI/2).translate(west,0,zone.cz);
  stops.push(proxy(opening,'Demon / exit',()=>!bh.on));
  // No mesh in desertFx is trusted, including the oversized floor/sky shader.
  const {x0,x1,z0,z1}=room.sandBounds;
  const sand = new T.PlaneGeometry(x1-x0,z1-z0).rotateX(-Math.PI/2).translate((x1+x0)/2,0,(z1+z0)/2);
  surfaces.push(proxy(sand,'Demon / sand',pt=>playable(pt.x,pt.z) && (bh.on || pt.x>=west)));
  const sill = new T.PlaneGeometry(east-west,2*door.ow).rotateX(-Math.PI/2).translate((east+west)/2,.005,zone.cz);
  surfaces.push(proxy(sill,'Demon / threshold',()=>!bh.on));

  function hit(origin, direction, max=28, includeBarriers=false) {
    hits.length=0;
    ray.set(origin,direction);
    ray.ray.direction.normalize();
    ray.far=max;
    for (const mesh of surfaces) if (visible(mesh)) {
      mesh.updateWorldMatrix(true,false);
      ray.intersectObject(mesh,false,hits);
    }
    for(const pane of windows)if(visible(pane))ray.intersectObject(pane,false,hits);
    ray.intersectObjects(stops,false,hits);
    const h=hits[0];
    if(includeBarriers)return h||null;
    if (!h || windows.includes(h.object) || stops.includes(h.object)) return null;
    const source=sources.get(h.object);
    if (source) {
      h.object=source.mesh;
      h.decalRange={start:source.offset,count:source.count};
      h.faceIndex+=source.offset/3;
      h.face.a+=source.offset; h.face.b+=source.offset; h.face.c+=source.offset;
    }
    return h;
  }

  // Match the moving pivot and forward travel in Willys-Motion. The landing
  // has to be on open, level sand and clear of obstructions for the full fall.
  const axis = new T.Vector3(), start = new T.Vector3(), swept = new T.Box3(), bounds = new T.Box3();
  function canDrop(model,forward=.105) {
    model.updateWorldMatrix(true,false);
    start.set(0,.06,-.065).applyMatrix4(model.matrixWorld);
    axis.set(0,0,-1).transformDirection(model.matrixWorld);
    axis.y=0;
    if (axis.lengthSq()<1e-5) axis.set(0,0,-1);
    const pad = .245*tmp.setFromMatrixColumn(model.matrixWorld,2).length()+.025;
    const end=tmp.copy(start).addScaledVector(axis.normalize(),forward);
    swept.min.copy(start).min(end).addScalar(-pad);
    swept.max.copy(start).max(end).addScalar(pad);
    swept.min.y=0;
    if (!playable(end.x,end.z,pad) || (!bh.on && swept.min.x<zone.xmin)) return false;
    const steps=Math.max(1,Math.ceil(Math.abs(forward)/.09));
    for(let i=0;i<=steps;i++){
      if(!room.clear(start.x+axis.x*forward*i/steps,start.z+axis.z*forward*i/steps,pad))return false;
    }
    const cross=(x0,x1,z0,z1)=>swept.min.x<=x1 && swept.max.x>=x0 && swept.min.z<=z1 && swept.max.z>=z0;
    if (cross(west-.24,east+.24,zone.cz-door.g-.18,zone.cz+door.g+.18)) return false;
    for (const list of [room.dblk||[],bh.blk||[]]) for (const b of list)
      if (cross(b.x0,b.x1,b.z0,b.z1)) return false;
    for (const b of rocks) if (swept.intersectsBox(b)) return false;
    for (const mesh of extraSolids) if (visible(mesh) && swept.intersectsBox(bounds.setFromObject(mesh))) return false;
    return true;
  }
  function dispose() {
    for (const geometry of owned) geometry.dispose();
    proxyMaterial.dispose();
    if(room.trackDesertProp===trackProp)delete room.trackDesertProp;
    sources.clear();
    surfaces.length=windows.length=stops.length=hits.length=rocks.length=extraSolids.length=owned.length=0;
  }
  return {surfaces,windows,stops,hit,canDrop,dispose};
}

// Only an active sight or a shot calls this. Use the current room's actual
// visible surfaces, skipping scenery cards, volumetric lights and HUD planes.
export function createInteriorTargets(T,scene){
 const ray=new T.Raycaster(),queue=[],hits=[],bound=new T.Sphere();
 const skip=new Set(['willyLocal','willyEffects','desert','desertB','desertC','desertArch','desertFx']);
 function collect(node,light){
   if(!node.visible||skip.has(node.name))return;
   if(node.isMesh&&node.geometry?.attributes?.position){
     const m=node.material;
     if(m&&m.visible!==false&&m.colorWrite!==false&&((m.depthWrite!==false&&!m.transparent)||(light&&m.userData?.sightStop))&&
        !m.wireframe&&!node.isSkinnedMesh&&!node.isBatchedMesh){
       const b=node.isInstancedMesh?node:node.geometry;
       if(!b.boundingSphere)b.computeBoundingSphere();
       if(b.boundingSphere){
         bound.copy(b.boundingSphere).applyMatrix4(node.matrixWorld);
         if(bound.radius<95&&bound.radius>.006&&ray.ray.intersectsSphere(bound)&&
            bound.center.distanceTo(ray.ray.origin)<=ray.far+bound.radius)queue.push(node)
       }
     }
   }
   for(const child of node.children)collect(child,light)
 }
 function trace(origin,dir,max=24,light=false){
   ray.set(origin,dir);ray.near=.01;ray.far=max;queue.length=hits.length=0;
   collect(scene,light);
   let closest=null;
   for(const mesh of queue){
     hits.length=0;
     ray.intersectObject(mesh,false,hits);
     if(hits.length&&hits[0].distance<ray.far){
       closest=hits[0];ray.far=closest.distance
     }
   }
   if(closest&&closest.faceIndex!=null){
     // A gallery wall can be batched with thousands of unrelated surfaces.
     // Restrict clipping to the struck face and its neighbouring triangles.
     const g=closest.object.geometry,r=g.drawRange,lo=Math.max(r.start,(closest.faceIndex-96)*3);
     closest.decalRange={start:lo,count:Math.min(r.start+r.count-lo,579)}
   }
   return closest
 }
 // Reuse a static aim for a few frames. Firing always performs a fresh query.
 let prior=null,last=-Infinity;
 const at=new T.Vector3(),axis=new T.Vector3();
 function sight(origin,dir,range){
   const now=performance.now();
   if(now-last<100&&at.distanceToSquared(origin)<.000004&&axis.dot(dir)>.9999999)return prior;
   last=now;at.copy(origin);axis.copy(dir);
   return prior=trace(origin,dir,range,true)
 }
 return {hit:trace,sight}
}
