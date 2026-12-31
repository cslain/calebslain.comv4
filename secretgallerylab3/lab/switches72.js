// Recessed momentary switches. The two stone fascias are 126 mm high.
// The same fine etching sits on clear glass at the base of the tree.
import * as T from '../vendor/three.module.min.js'
const width=.156,height=.114,stroke=.004,pi=Math.PI
const axes={
 pyramid:[.20,.757,6.861,0],
 pendulum:[-.661,.807,-2.20,-pi/2],
 tree:[4.35,.98,8.399,pi]
}
function disc(r,d){
 const geo=new T.CylinderGeometry(r,r,d,48).rotateX(pi/2)
 // Both the groove and the lens use the same upright engraving coordinates.
 const {uv,position:p}=geo.attributes
 for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/(r*2),.5+p.getY(i)/(r*2))
 return geo
}
function etch(w,h,draw){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 draw(c.getContext('2d'))
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
function bezel(glass){
 return etch(256,256,g=>{
   const a=g.createLinearGradient(40,0,202,253)
   const t=glass?['#609889','#edfffa','#486961','#1b2e2f','#dbefec','#639289']:
                 ['#473621','#ead9a8','#997444','#201d18','#b09461','#554633']
   t.forEach((v,i)=>a.addColorStop([0,.18,.28,.64,.87,1][i],v))
   g.fillStyle=a;g.fillRect(0,0,256,256)
   g.fillStyle='#030d0a';g.beginPath();g.arc(128,128,119,0,2*pi);g.fill()
 })
}
// Micro-engraved icons echo the object above each button.
function lens(id,lit){
 return etch(256,256,g=>{
   const a=g.createLinearGradient(111,8,150,248)
   a.addColorStop(0,'#263f37');a.addColorStop(.53,'#071b14');a.addColorStop(1,'#0d211a')
   g.fillStyle=a;g.fillRect(0,0,256,256)
   g.translate(128,128);g.lineCap='round';g.lineJoin='round'
   const ink=lit?'#82ffd0':'#479a78'
   g.lineWidth=7;g.strokeStyle=ink;g.fillStyle=ink;g.shadowColor='#1eea8c';g.shadowBlur=lit?20:0
   g.beginPath();g.arc(0,0,110,0,2*pi);g.stroke()
   g.lineWidth=8
   g.beginPath()
   if(id==='pyramid'){
    g.moveTo(0,-59);g.lineTo(60,44);g.lineTo(-60,44);g.closePath()
    g.moveTo(-22,22);g.lineTo(0,-16);g.lineTo(22,22)
   }else if(id==='pendulum'){
    g.moveTo(0,-64);g.lineTo(26,9);g.stroke()
    g.beginPath();g.arc(34,29,20,0,2*pi);g.fill()
    g.beginPath();g.arc(0,-64,113,1.55,2.19)
   }else{
    g.moveTo(-43,44);g.bezierCurveTo(-67,-31,0,-13,51,-60)
    g.bezierCurveTo(54,30,13,57,-43,44)
    g.moveTo(-54,58);g.lineTo(11,-14)
   }
   g.stroke()
 })
}
function inscription(){
 return etch(768,192,g=>{
  g.textAlign='center';g.textBaseline='middle';g.font='600 106px Menlo, "Courier New", monospace'
  g.shadowColor='#12fc9c';g.shadowBlur=14;g.fillStyle='#a5ffda'
  ;[...'ACTIVATE'].forEach((v,i)=>g.fillText(v,384+88*(i-3.5),102))
 })
}
export function makeSwitches({scene,whiteScene,activate,awake=false,reduce=false}) {
 const records=[],ray=new T.Raycaster(),local=new T.Ray(),hit=new T.Vector3()
 const socket=disc(.034,.006),key=disc(.0302,.006),words=inscription()
 const nameplate=new T.PlaneGeometry(.144,.033)
 const mat=map=>new T.MeshBasicMaterial({map,toneMapped:false})
 const metal=mat(bezel(false)),silver=mat(bezel(true))
 for(const [id,[x,y,z,yaw]] of Object.entries(axes)){
   const white=id==='tree'
   // The centre of the lens stays on the sculpture axis even after
   // the small inscription below it fades out.
   const base=new T.Group()
   base.name='Contact / '+id
   base.rotation.y=yaw;base.position.set(x,y,z)
   const face=new T.Mesh(key,mat(lens(id,true))),ring=new T.Mesh(socket,white?silver:metal)
   const text=new T.Mesh(nameplate,new T.MeshBasicMaterial({map:words,toneMapped:false,transparent:true,depthWrite:false}))
   face.position.set(0,0,.0075);ring.position.set(0,0,.001)
   text.position.set(0,-.047, .003);text.renderOrder=10
   base.add(face,ring,text)
   face.raycast=ring.raycast=text.raycast=()=>{}
   ;(white?whiteScene:scene).add(base)
   base.updateWorldMatrix(true,true)
   const inverse=base.matrixWorld.clone().invert()
   records.push({id,white,inverse,face,base,text,dark:lens(id,false),pressed:false,travel:0,hint:{trainArt:true,activation72:id,title:''}})
   if(awake)press(id)
 }
 function travel(r,f){
  r.travel=f
  r.face.position.z=.0075-stroke*(1-(1-f)**3)
  r.text.material.opacity=1-f
  if(f>=1)r.text.visible=false
 }
 function press(id){
  const r=records.find(item=>item.id===id)
  if(!r||r.pressed||!activate(id))return false
  r.pressed=true
  r.face.material.map=r.dark
  r.face.material.color.setScalar(1)
  if(awake||reduce)travel(r,1)
  return true
 }
 function pick(camera,white,ndc,coarse=false){
  let hasRay=false
  for(const r of records){
   if(r.pressed||white!==r.white||r.base.position.distanceToSquared(camera.position)>3.25**2)continue
   if(!hasRay){ray.setFromCamera(ndc,camera);hasRay=true}
   local.copy(ray.ray).applyMatrix4(r.inverse)
   if(local.origin.z<=.012||local.direction.z>-.105)continue
   local.at((.008-local.origin.z)/local.direction.z,hit)
   const slop=coarse?.089:.032
   if(Math.abs(hit.x)<width/2+slop&&Math.abs(hit.y)<height/2+slop)return r.hint
  }
  return null
 }
 function tick(dt,focus){
  for(const r of records){
   if(!r.pressed){
    const lit=r.id===focus
    if(r.lit!==lit){
     r.lit=lit;r.face.material.color.setScalar(lit?1.75:1)
     r.text.material.opacity=lit?1:.86
    }
   }else if(r.travel<1)travel(r,Math.min(1,r.travel+dt*7.5))
  }
 }
 return {press,pick,tick}
}
