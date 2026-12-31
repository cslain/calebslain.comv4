// Finite, object-local tears. Cut the original position/normal/UV triangles,
// including the boards behind the print. No material mutation, render target,
// texture copy, per-frame canvas upload, or second raycast path.
export function paperCuts(T,limit){
 const intact=new Map()
 // Narrow distance table, only allocated on the first real shot.
 // The same 64px patch works on a postage stamp and a 3m print.
 const size=64,field={value:null}
 const slots=Array.from({length:limit},(_,i)=>i)
 function raster(rows){
  const slot=slots.pop()
  if(!field.value){
   const tex=new T.DataTexture(new Uint8Array(size*size*limit),size,size*limit,T.RedFormat)
   tex.minFilter=tex.magFilter=T.LinearFilter
   field.value=tex
  }
  const data=field.value.image.data
  let k=slot*size*size
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const px=(x+.5)*4/size-2,py=(y+.5)*4/size-2.23
   let dist=1
   for(let n=1;n<rows.length;n++)for(let s=1;s<=2;s++){
    const a=rows[n-1],b=rows[n],dx=b[0]-a[0],dy=b[s]-a[s]
    const t=Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[s])*dy)/(dx*dx+dy*dy)))
    const ex=px-a[0]-t*dx,ey=py-a[s]-t*dy
    dist=Math.min(dist,ex*ex+ey*ey)
   }
   data[k++]=Math.round(Math.sqrt(dist)*255)
  }
  field.value.needsUpdate=true
  return slot
 }
 const point=(a,m)=>new T.Vector3().fromArray(a).applyMatrix4(m)
 function split(poly,dist,inside,outside){
  if(!poly.length)return
  let a=poly.at(-1),u=dist(a)
  for(const b of poly){
   const v=dist(b)
   if((u<0)!==(v<0)){
    const t=u/(u-v),p=a.map((n,i)=>n+t*(b[i]-n))
    inside.push(p);outside.push(p)
   }
   ;(v>=0?inside:outside).push(b)
   u=v;a=b
  }
 }
 // The two boundaries are monotone in x. Clip only triangles inside the
 // contour box, then retain the portion above/below each ragged strip.
 function cut(poly,h,emit){
  if(poly.every(p=>p[2]<-.145)||poly.every(p=>p[2]>.002)||
     poly.every(p=>p[0]<-1)||poly.every(p=>p[0]>1)||
     poly.every(p=>p[1]<-1.68)||poly.every(p=>p[1]>1.26))return emit(poly)
  for(const d of [p=>p[0]-h[0][0],p=>h.at(-1)[0]-p[0],p=>1.68+p[1],p=>1.26-p[1]]){
   const left=[],right=[]
   split(poly,d,left,right);emit(right);poly=left
   if(poly.length<3)return
  }
  for(let i=1;i<h.length&&poly.length>=3;i++){
   const [x,a,b]=h[i-1],[x1,c,d]=h[i],strip=[],next=[]
   split(poly,p=>x1-p[0],strip,next);poly=next
   if(strip.length<3)continue
   const above=[],below=[]
   split(strip,p=>p[1]-b-(d-b)*(p[0]-x)/(x1-x),above,[])
   split(strip,p=>a+(c-a)*(p[0]-x)/(x1-x)-p[1],below,[])
   emit(above);emit(below)
  }
 }
 function recut(mesh,holes,append=false){
  let g=intact.get(mesh)
  if(g){
   const prev=mesh.geometry
   if(append)g=prev
   prev.dispose();mesh.geometry=g
  }
  if(!holes.length){intact.delete(mesh);return}
  if(!g){g=mesh.geometry;intact.set(mesh,g)}
  const attrs=Object.entries(g.attributes).sort(([a],[b])=>Number(b==='position')-Number(a==='position')),pos=g.attributes.position
  const len=g.index?.count||pos.count
  let tris=[]
  for(let i=0;i<len;i++){
   const k=g.index?g.index.getX(i):i,v=[]
   for(const [,attr] of attrs)for(let j=0;j<attr.itemSize;j++)v.push(attr.getComponent(k,j))
   tris.push(v)
  }
  const axis=new T.Vector3(),side=new T.Vector3()
  for(const {mat,rows} of holes){
   const next=[]
   function emit(poly){
    for(let j=2;j<poly.length;j++){
     const a=poly[0],b=poly[j-1],c=poly[j]
     axis.fromArray(b,3).sub(side.fromArray(a,3))
     side.set(c[3]-a[3],c[4]-a[4],c[5]-a[5])
     if(axis.cross(side).lengthSq()>1e-24)next.push(a.slice(3),b.slice(3),c.slice(3))
    }
   }
   for(let k=0;k<tris.length;k+=3){
    const tri=tris.slice(k,k+3).map(v=>[...point(v,mat).toArray(),...v])
    cut(tri,rows,emit)
   }
   tris=next
  }
  const out=new T.BufferGeometry()
  let offset=0
  for(const [key,a] of attrs){
   const values=new Float32Array(tris.length*a.itemSize)
   let j=0
   for(const v of tris)for(let k=0;k<a.itemSize;k++)values[j++]=v[offset+k]
   out.setAttribute(key,new T.BufferAttribute(values,a.itemSize));offset+=a.itemSize
  }
  mesh.geometry=out
 }
 function prepare(hit,q,scale,seed){
  const obj=hit.object,world=obj.matrixWorld
  const normal=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(world))
  const {position:src,uv}=(intact.get(obj)||obj.geometry).attributes
  // The original PlaneGeometry UVs give a stable basis even for an
  // overturned, angled or previously cut painting. Keep the drip down.
  const p0=new T.Vector3().fromBufferAttribute(src,0)
  const right=new T.Vector3(1,0,0)
  for(let j=1;j<src.count;j++)if(uv.getY(j)===uv.getY(0)&&uv.getX(j)!==uv.getX(0)){
   right.fromBufferAttribute(src,j).sub(p0).transformDirection(world);break
  }
  const up=new T.Vector3().crossVectors(normal,right).normalize()
  if(up.y<0){right.negate();up.negate()}
  const radius=scale*(.46+.09*q)
  const project=new T.Matrix4().makeBasis(right.multiplyScalar(radius),up.multiplyScalar(radius),normal)
    .setPosition(hit.point).invert()
  // Stay inside the canvas at the frame. The liner is wider than the
  // artwork, and may share one draw with other frames on the same wall.
  const mat=project.clone().multiply(world),bounds=new T.Box3()
  for(let i=0;i<src.count;i++)bounds.expandByPoint(new T.Vector3().fromBufferAttribute(src,i).applyMatrix4(mat))
  const rows=[]
  for(let i=0;i<=28;i++){
   const x=-Math.cos(i*Math.PI/28),extent=Math.sqrt(Math.max(0,1-x*x))
   const edge=(p)=>extent*(.92+.092*Math.sin(x*7+p)+.071*Math.sin(18*x+p)+.056*Math.sin(i*39+p))
   const run=q*q*(.56*Math.exp(-128*(x-.21)**2)+.27*Math.exp(-240*(x+.48)**2))
   const z=Math.max(bounds.min.x,Math.min(bounds.max.x,x))
   if(rows.length&&z<=rows.at(-1)[0])continue
   rows.push([z,Math.max(bounds.min.y,-edge(seed)-run),Math.min(bounds.max.y,edge(seed+3))])
  }
  const layers=new Map([[obj,{mat,rows}]])
  for(const m of obj.parent.children)if(m.userData.cineLiner){
   layers.set(m,{mat:project.clone().multiply(m.matrixWorld),rows})
  }
  return {layers}
 }
 function change(marks,tear,append=false){
  if(append)tear.slot=raster(tear.layers.values().next().value.rows)
  else slots.push(tear.slot)
  for(const [mesh,hole] of tear.layers){
   recut(mesh,append?[hole]:marks.map(m=>m.tear?.layers.get(mesh)).filter(Boolean),append)
  }
  // Do not resample distant scars on each shot. Only overlapping fringes
  // need a fresh triangulation when an aperture is opened or repaired.
  for(const mark of marks){
   if(!mark.tear||!tear.layers.has(mark.obj))continue
   const m=mark.tear.layers.get(mark.obj).mat.clone().multiply(tear.layers.get(mark.obj).mat.clone().invert())
   const d=new T.Vector3().setFromMatrixPosition(m)
   if(Math.max(Math.abs(d.x),Math.abs(d.y))<=2+1.7*m.getMaxScaleOnAxis())mark.data=null
  }
 }
 // Derive the ember fringe from the remaining fabric. Every existing rim
 // is trimmed again when another shot crosses it. No decal covers a hole.
 function fringe(mark){
  const {obj,tear,seed,born,q,finish}=mark,{mat,rows}=tear.layers.get(obj)
  const pos=obj.geometry.attributes.position,coords=[],v=new T.Vector3()
  const tri=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  for(let i=0;i<pos.count;i+=3){
   for(let j=0;j<3;j++)tri[j].fromBufferAttribute(pos,i+j).applyMatrix4(mat)
   if(tri.every(p=>p.x < -1.65)||tri.every(p=>p.x>1.65)||tri.every(p=>p.y < -2)||tri.every(p=>p.y>1.65))continue
   for(let j=0;j<3;j++){
    const {x,y}=tri[j]
    v.fromBufferAttribute(pos,i+j)
    coords.push(v.x,v.y,v.z,x,y,tear.slot,...finish,seed,born,q,5,1)
   }
  }
  // A brief sheet of incandescent film shrinks to the newly torn rim.
  // It is part of the existing single mark batch and never receives hits.
  const inv=mat.clone().invert()
  for(let j=1;j<rows.length;j++)for(const [u,t] of [[0,1],[1,1],[0,2],[1,1],[1,2],[0,2]]){
   const row=rows[j-1+u],x=row[0],y=row[t]
   v.set(x,y,0).applyMatrix4(inv)
   coords.push(v.x,v.y,v.z,x,y,-1-tear.slot,...finish,seed,born,q,5,1)
  }
  return new Float32Array(coords)
 }
 function clear(){
  for(const mesh of intact.keys())recut(mesh,[])
  field.value?.dispose();field.value=null
  slots.length=0;for(let i=0;i<limit;i++)slots.push(i)
 }
 return {prepare,change,fringe,clear,field}
}
