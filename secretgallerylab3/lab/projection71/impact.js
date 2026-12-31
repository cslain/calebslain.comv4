import * as T from '../../vendor/three.module.min.js'

import {triangleBlocks} from './cineburn.js?v=101'

const inverse=new T.Matrix4(),local=new T.Ray(),segment=new T.Box3(),endPoint=new T.Vector3()
function intersectSurface(o,probe,hits){
 const g=o.geometry,range=g.drawRange
 const cast=T.Mesh.prototype.raycast
 // Short throws are also used for lens clearance. Cull distant geometry and
 // water curtain chunks against the finite segment, never an infinite ray.
 const short=probe.far<=1
 if(short){
  inverse.copy(o.matrixWorld).invert()
  local.origin.copy(probe.ray.origin).applyMatrix4(inverse)
  probe.ray.at(probe.far,endPoint).applyMatrix4(inverse)
  segment.makeEmpty().expandByPoint(local.origin).expandByPoint(endPoint).expandByScalar(1e-5)
  if(g.boundingBox&&!segment.intersectsBox(g.boundingBox))return
 }
 const blocks=(o.userData.burnSurface||o.userData.burnBlocker||short)&&!Array.isArray(o.material)&&range.start%3===0&&triangleBlocks(T,g)
 if(!blocks)return cast.call(o,probe,hits)
 if(!short)inverse.copy(o.matrixWorld).invert()
 local.copy(probe.ray).applyMatrix4(inverse)
 const {start,count}=range
 // The built-in raycast still reads the original vertex attributes,
 // face indices, material, and object. Restore the draw range synchronously.
 try{
  for(const part of blocks){
   if(part.end<=start||part.start>=start+count||short&&!segment.intersectsBox(part.box)||!local.intersectsBox(part.box))continue
   range.start=Math.max(start,part.start)
   range.count=Math.min(start+count,part.end)-range.start
   cast.call(o,probe,hits)
  }
 }finally{range.start=start;range.count=count}
}

// A graphics material may draw only one side of a thin wall. Query both
// sides without changing the visible mesh or its shared render materials.
const twoSided=new WeakMap()
function sides(mat){
 if(!mat||mat.side===T.DoubleSide)return mat
 let both=twoSided.get(mat)
 if(!both){both=Object.create(mat);both.side=T.DoubleSide;twoSided.set(mat,both)}
 return both
}
function physicalHit(o,probe,hits){
 const original=o.material
 try{
  o.material=Array.isArray(original)?original.map(sides):sides(original)
  if(o.isInstancedMesh||o.isBatchedMesh||o.isSkinnedMesh)o.raycast(probe,hits)
  else intersectSurface(o,probe,hits)
 }finally{o.material=original}
}

// A solid object can occlude the shot even if it cannot be scorched.
export function surfaceKind(hit) {
 if (!hit?.face) return null
 const o=hit.object,d=o.userData
 if (o.isBatchedMesh||o.isSkinnedMesh) return null
 const kind=d.burnKindAt ? d.burnKindAt(hit) : d.burnSurface
 if((kind==='canvas'||kind==='linen')&&!o.isInstancedMesh)return kind
 if(kind==='book'||kind==='glass'||kind==='leaf')return kind
 if(d.burnBlocker||d.art||d.noProjection||o.isInstancedMesh)return null
 if(kind==='metal'||kind==='solid')return kind
 // Treat other opaque, lit props as physical receivers. Never override a
 // per-face exclusion on a mixed mesh, or paint UI, volumes and displays.
 if(kind||d.burnKindAt||d.cineLiner||d.burnAir||d.burnBatch||d.cabinet||d.wings||
    d.sightStop||d.curtain||d.projectionAperture||o.isSprite)return null
 const m=Array.isArray(o.material)?o.material[hit.face.materialIndex]:o.material
 if(!m||m.transparent||m.opacity<1||!m.depthWrite||!m.colorWrite||m.transmission>0||
    m.alphaTest>0||m.alphaMap||m.emissiveMap||m.map?.isVideoTexture||m.userData.sightStop||
    m.blending===T.AdditiveBlending)return null
 if(m.isMeshStandardMaterial||m.isMeshPhongMaterial||m.isMeshLambertMaterial)
  return m.metalness>=.65?'metal':'solid'
 return null
}

export function firstImpact(scene,cam,probe) {
 const hits=[],{near,far}=probe
 const along=cam.getWorldDirection(new T.Vector3()).dot(probe.ray.direction)
 if(along<=0)return null
 // The camera near plane clips pixels, not fabric or walls within arm's
 // reach. Keep the caller's true segment start even for lens clearance.
 // Match the 40 m Cineblaster throw even when the gallery camera sees farther.
 probe.far=Math.min(far,cam.far/along,40)
 // Match the visible opening even where two rooms share world coordinates.
 const {origin:eye,direction:dir}=probe.ray
 const east=scene.userData?.eastClip98?.value!==false&&eye.x<6.19?dir.z*(6.2-eye.x)-dir.x*(3.6-eye.z):0
 let nearest=null
 // The host has already updated its visible transforms. Never force an
 // update of every room, and never add these children to a pick/collision list.
 try{scene.traverseVisible(o=>{
  if(!o.isMesh||!o.layers.test(cam.layers))return
  const d=o.userData,m=o.material
  if(east&&d.eastSide89*east<0)return
  if(d.burnBatch||d.burnAir||d.wings||!m||!o.geometry?.attributes?.position)return
  const visible=mat=>mat&&mat.visible!==false&&mat.colorWrite!==false&&
   !(mat.transparent&&mat.opacity===0)&&
   (d.burnSurface||d.burnBlocker||d.art||!mat.transparent||mat.depthWrite||mat.isMeshPhysicalMaterial||mat.isMeshStandardMaterial)
  if(!Array.isArray(m)&&!visible(m))return
  hits.length=0
  // Some scenery opts out of interaction raycasts. Use its actual triangles.
  physicalHit(o,probe,hits)
  for(const h of hits){
   if(!h.face||h.distance>probe.far||(nearest&&h.distance===probe.far))continue
   if(Array.isArray(m)&&!visible(m[h.face.materialIndex]))continue
   if(d.burnOpening?.(h))continue
   nearest=h
   probe.far=h.distance
  }
 })}finally{probe.near=near;probe.far=far}
 return nearest
}
