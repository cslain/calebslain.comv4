import {paintFibre} from './linen-field97.js'
// One burn field in the weave of the sheet, independent of its folds and
// triangle boundaries. Red is when the fibre breaks, green is the remaining
// char band (1 at the tear, 0 at untouched cloth). Only shots upload data.
const mask=`
uniform highp sampler2D fibre;
uniform float fireTime;
vec2 fibres(vec2 p){return texture2D(fibre,p).rg;}
bool missing(vec2 f){return f.g>=1. && fireTime>=f.r;}
`
const edge=`
 vec2 f=fibres(st);
 if(missing(f))discard;
 if(f.g>0.){
  float age=fireTime-f.r;
  float singe=smoothstep(-.18,-.04,age);
  vec2 thread=st*vec2(textureSize(fibre,0));
  float speck=hash(floor(thread*2.));
  float fringe=clamp(f.g+.18*(speck-.5),0.,1.);
  vec3 toasted=mix(col,col*vec3(.56,.285,.105),smoothstep(.05,.65,fringe));
  toasted=mix(toasted,vec3(.026,.017,.011)+.065*col*speck,smoothstep(.44,.9,fringe));
  col=mix(col,toasted,singe);
  float tip=smoothstep(-.085,.018,age)*(1.-smoothstep(.015,.125,age));
  float spark=.5+.5*sin(fireTime*19.+thread.y*.29+thread.x*.21+4.*speck);
  float embers=exp(-max(age,0.)*1.75)*smoothstep(.68,.98,fringe)*(.18+.82*spark*spark);
  float heat=(tip*(.83+.33*speck)+embers*singe)*smoothstep(.18,.9,fringe);
  col+=heat*(vec3(1.34,.36,.043)+vec3(.37,.43,.25)*heat);
 }
`
export function linenFire(T,time){
 const sheets=new Map()
 let activeUntil=0
 let thread=null,disabled=false
 const pending=[]
 // Only one patch is ever in flight. Keep the authoritative sheet on the
 // main thread and queue small shot descriptions, so overlaps apply in
 // trigger order even while a previous shot is still cooking.
 function retire(){
  if(thread){thread.onmessage=thread.onerror=thread.onmessageerror=null;thread.terminate();thread=null}
 }
 function fallback(){
  disabled=true
  retire()
  for(const {state,job} of pending){
   paintFibre(job,state.values,state.w)
   state.tex.needsUpdate=true
  }
  pending.length=0
 }
 function prime(){
  if(thread||disabled||typeof Worker==='undefined')return
  try{
   const w=thread=new Worker(new URL('./linen-worker97.js',import.meta.url),{type:'module'})
   w.onerror=w.onmessageerror=event=>{
    if(thread===w){event.preventDefault?.();fallback()}
   }
   w.onmessage=event=>{
    if(thread!==w||!pending.length)return
    const {state,job}=pending[0],patch=event.data
    const {left,right,bottom,top}=job,span=2*(right-left)
    if(!(patch instanceof Float32Array)||patch.length!==span*(top-bottom)){fallback();return}
    for(let j=bottom,i=0;j<top;j++,i+=span)
     state.values.set(patch.subarray(i,i+span),2*(j*state.w+left))
    state.tex.needsUpdate=true
    pending.shift()
    submit()
   }
  }catch{fallback()}
 }
 function submit(){
  if(!pending.length)return
  const {state,job}=pending[0]
  const {left,right,bottom,top,cx,cy}=job,span=2*(right-left)
  try{
   const patch=new Float32Array(span*(top-bottom))
   // Both buffers are initially empty on the very first shot.
   if(state.tex.version)for(let j=bottom,i=0;j<top;j++,i+=span){
    const off=2*(j*state.w+left)
    patch.set(state.values.subarray(off,off+span),i)
   }
   thread.postMessage({job,patch},[patch.buffer])
  }catch{fallback();return}
  // Start the hot core and the matching ray opening immediately. The
  // returned field replaces this exact region, on the same impact clock.
  paintFibre(job,state.values,state.w,0,{
   left:Math.max(left,Math.floor(cx)-14),right:Math.min(right,Math.ceil(cx)+15),
   bottom:Math.max(bottom,Math.floor(cy)-14),top:Math.min(top,Math.ceil(cy)+15)
  })
  state.tex.needsUpdate=true
 }
 function attach(o){
  const [width,height]=o.userData.clothSize
  const w=Math.ceil(width*248),h=Math.ceil(height*248)
  const values=new Float32Array(w*h*2)
  const tex=new T.DataTexture(values,w,h,T.RGFormat,T.FloatType)
  const shared={fibre:{value:tex},fireTime:time}
  const original=o.material,mat=original.clone()
  // Keep the actual live lamp, dust and daylight uniforms.
  mat.uniforms={...original.uniforms,...shared}
  mat.fragmentShader=mask+original.fragmentShader.replace('gl_FragColor=sRGBTransferEOTF',edge+'\n gl_FragColor=sRGBTransferEOTF')
  o.material=mat
  const depth=new T.ShaderMaterial({side:mat.side,toneMapped:false,uniforms:shared,
   vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:mask+'varying vec2 st; void main(){if(missing(fibres(st)))discard;gl_FragColor=vec4(1.,0.,1.,1.);}'})
  o.linenMask=depth
  const opening=({uv})=>{
   if(!uv)return false
   const i=2*(Math.min(h-1,Math.floor(uv.y*h))*w+Math.min(w-1,Math.floor(uv.x*w)))
   return values[i+1]>=1&&time.value>=values[i]
  }
  const cast=o.raycast
  o.userData.burnOpening=opening
  o.raycast=function(ray,hits){
   const n=hits.length
   cast.call(this,ray,hits)
   for(let i=hits.length-1;i>=n;i--)if(opening(hits[i]))hits.splice(i,1)
  }
  const state={width,height,w,h,values,tex,dispose(){
   o.raycast=cast;delete o.userData.burnOpening;delete o.linenMask
   o.material=original;mat.dispose();depth.dispose();tex.dispose()
  }}
  sheets.set(o,state)
  return state
 }
 function ignite(hit,q){
  const {object:o,uv}=hit
  if(!uv||!o.userData.clothSize||o.isInstancedMesh)return false
  const state=sheets.get(o)||attach(o)
  const {width,height,w,h,values,tex}=state
  const now=time.value=performance.now()*.001
  const r=.129+.371*q,dx=width/w,dy=height/h
  const cx=uv.x*w-.5,cy=uv.y*h-.5
  const duration=.69+1.05*q
  const left=Math.max(0,Math.floor(cx-(1.62*r+.09)/dx))
  const right=Math.min(w,Math.ceil(cx+(1.62*r+.09)/dx))
  const bottom=Math.max(0,Math.floor(cy-(1.41*r+.09)/dy))
  const top=Math.min(h,Math.ceil(cy+(2.24*r+.09)/dy))

  const job={now,r,dx,dy,cx,cy,uv:{x:uv.x,y:uv.y},q,duration,left,right,bottom,top}
  prime()
  if(thread){
   pending.push({state,job})
   if(pending.length===1)submit()
  }else{
   paintFibre(job,values,w)
   tex.needsUpdate=true
  }
  activeUntil=now+duration+3.6
  return true
 }
 return {prime,ignite,hot:now=>now<activeUntil,get count(){return sheets.size},
  clear(){retire();pending.length=0;for(const s of sheets.values())s.dispose();sheets.clear();activeUntil=0}}
}
