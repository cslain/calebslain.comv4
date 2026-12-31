import * as T from '../../vendor/three.module.min.js'
import { firstImpact } from './impact.js?v=101'

import {firstStrike,secondStrike,continuous} from './startup95.js'

// Frames 0–37 are black. The sound comes in at 67 ms, then the first
// picture cuts in on frame 38. Follow presentation time through stalls,
// pauses and restarts, independently of the prop and the charge clock.
const firstPicture94=38*1001/24000
export function lampStart94(t,reduced,out){
 if(!(t>.05&&t<firstPicture94))return out.set(0,0)
 const step=(a,b)=>T.MathUtils.smoothstep(t,a,b)
 const settle=1-step(1.27,firstPicture94)
 if(reduced)return out.set(1.28,.25*step(.05,.8)*settle)
 const spark=firstStrike(t),catch2=secondStrike(t),hot=continuous(t)
 const fullness=.30*spark+.61*catch2+hot
 const height=.055+1.23*fullness
 const flutter=(.049*Math.sin(53*t)+.021*Math.sin(81*t))*(1-step(.89,1.22))
 const current=.39*spark+.535*catch2+.44*hot+.060*step(.065,.11)
 return out.set(height+flutter,current*(1+flutter)*settle)
}

export const projectionShader=`
uniform float showFilm;
uniform float leaderPass;
uniform float printContrast;
// The original gate is 4:3. Centre wider gallery prints inside the gate
// without cropping the frame or stretching the image or its shadow lookup.
uniform vec2 filmFit;
uniform mat4 filmVP;
uniform vec3 filmPos;
uniform sampler2D filmDepth,filmFrame;
uniform vec2 filmPixel;
uniform float filmTick;
uniform vec2 lamp94;
uniform float throwOffset94;
// A soft uneven front rises from the lower edge of the print. The same
// aperture lights both the air and the actual depth-tested receiver.
float strike94(vec2 uv){
 float x=uv.x-.5;
 float front=lamp94.x-.46*x*x+.022*sin(10.*x+filmTick*.71);
 float d=front-uv.y;
 float body=smoothstep(-.135,.15,d);
 float lip=1.-smoothstep(.0,.157,abs(d));
 return lamp94.y*(.69*body+.56*lip)*(1.-1.42*x*x);
}
float printNoise(vec2 v){
 vec3 k=fract(v.xyx*vec3(.1031,.1030,.0973));
 k+=dot(k,k.yzx+33.33);
 return fract((k.x+k.y)*k.z)-.5;
}
// The plate stays put as the print weaves behind it. Sample each rail
// along its length only so wear never crawls with the film or the wall.
float gateFinish(float along,float rail){
 vec2 cell=vec2(floor(along),rail);
 return mix(printNoise(cell),printNoise(cell+vec2(1.,0.)),smoothstep(0.,1.,fract(along)));
}
void wornGate(vec2 at,vec2 rim,float aspect,float nearLens,inout float edge,inout float feather){
 bool across=rim.y>rim.x;
 float along=across?at.x*aspect:at.y;
 float rail=(across?3.:17.)+step(.5,across?at.y:at.x);
 // Blend back to the polished corner radius where two rails meet.
 float weight=smoothstep(.36,.42,edge)*smoothstep(0.,.064,abs(rim.y-rim.x));
 float bow=gateFinish(along*3.8,rail);
 float filing=gateFinish(along*32.,rail+8.);
 float tooth=gateFinish(along*116.,rail+21.);
 // A few dark catches of lint in the bevel. Defocus takes off the fine
 // detail first. Keep even the widest penumbra inside the beam crop.
 float lint=smoothstep(.26,.48,filing)*smoothstep(.06,.34,bow);
 float cut=.014*bow+(.005*filing+.0027*tooth+.007*lint)*(1.-.75*nearLens);
 edge+=weight*cut;
 feather=min(.085,feather*(1.+weight*(.36*bow-.10*filing)));
}
float clearGate(vec2 uv,float depth,float bias){
 float d=texture2D(filmDepth,uv).r;
 return smoothstep(-bias,0.,d-depth+bias);
}
vec3 exposeFilm(vec3 base,vec3 point,vec3 normal,bool linen){
 if(showFilm<=0.)return base;
 vec4 p=filmVP*vec4(point,1.);
 if(p.w<.07||p.w>27.)return base;
 vec3 gate=p.xyz/p.w*.5+.5;
 vec2 uv=gate.xy;
 vec2 printUV=(uv-.5)*filmFit+.5;
 // Weave the print inside a stationary optical gate, never its shadow map.
 vec2 weave=vec2(printNoise(vec2(filmTick,9.)),printNoise(vec2(23.,filmTick)));
 vec2 border=abs(printUV-.5);
 float edge=max(border.x,border.y);
 if(edge>.61)return base;
 vec3 l=filmPos-point;
 float angle=abs(dot(normalize(normal),normalize(l)));
 // Soft near-field limit, inverse square at distance.
 // Preserve the lamp's previous falloff and soft close focus after
 // moving the optical centre. True lens depth still drives shadows.
 float range94=max(0.,length(l)-throwOffset94);
 float dist2=range94*range94;
 float flux=1.54/(1.+.146*dist2);
 float bias=.000018+.06*filmPixel.y*(1.25-angle)/p.w;
 vec2 px=filmPixel*.44;
 float clear=.25*(clearGate(uv-px,gate.z,bias)+clearGate(uv+px,gate.z,bias)
             +clearGate(uv+vec2(px.x,-px.y),gate.z,bias)+clearGate(uv+vec2(-px.x,px.y),gate.z,bias));
 float visibility=clear*showFilm*angle*smoothstep(.07,.24,p.w)*(1.-smoothstep(18.,27.,p.w));
 float power=visibility*flux;
 float vignette=1.-.58*dot(border,border);
 float spread=smoothstep(1.35,8.8,p.w-throwOffset94);
 float feather=.004+.038*spread;
 float focus=2.65*spread;
 float grainLevel=1.;
 if(leaderPass<.5){
  // Measure the rounded gate in picture heights so the penumbra has
  // the same physical width along all four sides of a wide print.
  float nearLens=1.-smoothstep(.28,3.1,p.w-throwOffset94);
  float radius=.035+.037*nearLens+.009*(printUV.x-printUV.y);
  float aspect=(4./3.)*filmFit.y/filmFit.x;
  vec2 rim=(border-.5)*vec2(aspect,1.)+radius;
  edge=.5+length(max(rim,0.))+min(max(rim.x,rim.y),0.)-radius;
  // At short throw, soften both the gate and the last strip of image.
  // Select from the existing print mip chain. No extra film samples.
  feather=.024+.048*nearLens+.024*spread;
  if(edge>.36)wornGate(printUV,rim,aspect,nearLens,edge,feather);
  float fringe=smoothstep(.5-1.42*feather,.5+.35*feather,edge);
  focus=mix(focus,2.9+nearLens,fringe);
  grainLevel=1.-.67*fringe;
 }
 float aperture=1.-smoothstep(.5-feather,.5+feather,edge);
 // Clamp texture reads, never the stock grain. Repeating the last row
 // of grain draws tiny streaks across a defocused gate at short throw.
 vec2 stockUV=printUV+weave*vec2(.0024,.0037);
 vec2 sampleUV=clamp(stockUV,.001,.999);
 vec2 grainCell=floor((leaderPass>.5?sampleUV:stockUV)*vec2(545.,409.));
 if(lamp94.y>0.){
  float speck=grainLevel*printNoise(grainCell+filmTick*17.);
  float flame=strike94(sampleUV)*aperture*(1.+.085*speck);
  vec3 tint=mix(vec3(1.,.49,.18),vec3(1.,.90,.72),smoothstep(.06,1.22,lamp94.x));
  vec3 light=tint*flame*power*vignette*(1.+3.6*dist2/(28.+dist2));
  vec3 room=max(1.-base,vec3(0.));
  return base+room*(1.-exp(-light/(.42+.58*room)));
 }
 vec3 printLight=textureLod(filmFrame,sampleUV,focus).rgb;
 vec3 bloom=textureLod(filmFrame,sampleUV,5.).rgb;
 float white=dot(base,vec3(.3,.59,.11));
 float grain=grainLevel*printNoise(grainCell+mod(filmTick,97.)*17.);
 printLight=clamp(printLight+(1.-.62*spread)*(linen&&leaderPass<.5?.054:.079)*grain,0.,1.);
 float surface=sqrt(max(white,0.));
 float halo=1.-smoothstep(.44,.6,edge);
 // The leader is an sRGB canvas decoded by the GPU. Keep its own exposure.
 if(leaderPass>.5){
  vec3 room=max(vec3(0.),1.-base);
  vec3 lit=pow(printLight,vec3(1.73))*aperture*(1.19+.038*weave.y);
  lit+=bloom*(.044+.13*spread)*halo;
  vec3 light=lit*vec3(.93,1.,1.)*power*vignette*(.38+1.55*surface);
  return base+room*(1.-exp(-light/max(vec3(.001),room)));
 }
 // The untagged movie and copied screen are both display-encoded. Retain
 // print blacks, open the mids on dark wood and compensate longer throws.
 // Keep a little more detail in the midtones on the cloth.
 vec3 printTone=pow(max(vec3(0.),(printLight-.036)/.964),vec3(linen?1.13:1.22));
 vec3 lit=printTone*aperture*(1.08+.038*weave.y);
 lit+=bloom*(.025+.071*spread)*halo;
 float reach=1.+3.6*dist2/(28.+dist2);
 vec3 light=lit*vec3(1.,.943,.822)*power*vignette*reach*(1.12+.69*surface);
 // The compensated throw flattens at arm's length. Concentrate the lamp
 // by up to 0.42 stop inside the 3.9 m focus plane. Use axial depth so
 // a passing prop can't change exposure on the wall behind it. Only the
 // projected light goes through this gain, before highlight compression.
 float closeLens=1.-smoothstep(.16,3.9,p.w);
 float printLuma=dot(printTone,vec3(.30,.59,.11));
 float headroom=1.-.39*printLuma;
 // On pale sunlit walls lift the middle values, sparing the whites.
 headroom*=1.-smoothstep(.46,.80,white)*(.44+.56*smoothstep(.24,.90,printLuma));
 light*=1.+.34*closeLens*(.48+.52*closeLens)*vignette*headroom;
 // Local adaptation keeps dark scenes legible on bright timber. Feather the
 // field well inside the gate and lift it out on black frames or a long throw.
 float filmLevel=textureLod(filmFrame,vec2(.5),10.).g;
 float density=smoothstep(.012,.12,filmLevel);
 float adapt=printContrast*visibility*density*(1.-.85*spread)*smoothstep(.11,.54,white);
 vec3 wall=base*(1.-.23*adapt*(1.-smoothstep(.23,.50,edge)));
 if(linen){
  // The lit cotton and the window bars otherwise shine straight through
  // the black parts of the print. Hold back ambient inside the gate only.
  // Preserve the weave and restore full room lighting at the final fade.
  float screen=printContrast*visibility*smoothstep(.004,.075,filmLevel);
  // Fade the ambient reduction with the image to avoid a dark border.
  float holdback=.53+.20*smoothstep(.46,.90,white);
  wall=mix(wall,base*(1.-holdback),screen*aperture);
  light*=1.+.36*screen;
 }
 vec3 room=max(vec3(0.),1.-wall);
 // Compress the top end in the remaining screen range, including on white walls.
 return wall+room*(1.-exp(-light/(.42+.58*room)));
}
`

// Clip the eye ray against the four sides of the light pyramid and the scene.
export const hazeShader=`
vec3 filmDust(vec3 eye,vec3 ray){
 if(showFilm<=0.)return vec3(0.);
 vec4 a=filmVP*vec4(eye,1.),b=filmVP*vec4(ray,0.);
 a.xy*=filmFit;b.xy*=filmFit;
 vec4 h=a.wwww+vec4(a.xy,-a.xy),s=b.wwww+vec4(b.xy,-b.xy);
 vec4 u=-h/mix(s,vec4(.000001),lessThan(abs(s),vec4(.000001)));
 vec4 lo=mix(vec4(0.),u,greaterThan(s,vec4(0.)));
 vec4 hi=mix(vec4(1.),u,lessThan(s,vec4(0.)));
 float start=max(0.,max(max(lo.x,lo.y),max(lo.z,lo.w)));
 float end=min(1.,min(min(hi.x,hi.y),min(hi.z,hi.w)));
 if(end<=start)return vec3(0.);
 // Integrate scatter, strongest just beyond the condenser.
 float scatter=0.;
 // Lines through the lens share a direction on the film plane.
 vec2 line=b.xy*a.w-a.xy*b.w;
 vec2 dir=line/max(.00001,length(line));
 float band=dot(dir,vec2(.61,.79));
 float shafts=1.+.118*sin(34.*band)+.062*sin(91.*band)+.038*sin(147.*band);
 float span=length(ray)*(end-start);
 for(int i=0;i<6;i++){
  float u=(float(i)+.5)/6.;
  vec4 m=a+b*mix(start,end,u*u);
  vec3 st=.5+.5*m.xyz/max(.001,m.w);
  float lit=step(st.z-.00005,texture2D(filmDepth,(st.xy-.5)/filmFit+.5).r);
  float tone=lamp94.y>0.?strike94(st.xy):textureLod(filmFrame,st.xy,4.25).g;
  float fringe=smoothstep(0.,.055,.5-max(abs(st.x-.5),abs(st.y-.5)));
  scatter+=lit*fringe*(.022+.74*tone*tone)*shafts*(u*span/3.)/(1.+1.55*m.w*m.w);
 }
 if(leaderPass>.5)return vec3(.12,1.,.52)*showFilm*(1.-exp(-scatter));
 return vec3(1.,.842,.594)*showFilm*(1.-exp(-.76*scatter));

}
`

// Reuse the host's graded framebuffer. Render only shared depth geometry
// here: running either gallery's composer twice would recurse into portals,
// dynamic mirrors, articulated props, and lighting callbacks.
export function optics(texture,mobile,contrastEnd=Infinity,reduced=false){
 const make=(w,h)=>new T.WebGLRenderTarget(w,h,{
  depthTexture:new T.DepthTexture(w,h),minFilter:T.NearestFilter,magFilter:T.NearestFilter
 })
 const width=mobile?256:512,height=width*.75
 const lens=new T.PerspectiveCamera(41,4/3,.06,28)
 const filmTarget=make(width,height),eyeTarget=make(2,2)
 const masks=new T.Scene(),overlay=new T.Scene()
 masks.matrixWorldAutoUpdate=false
 const flat=new T.OrthographicCamera(-1,1,1,-1,.01,2)
 const V=T.Vector3,dir=new V(),target=new V(),axis=new T.Quaternion()
 const probe=new T.Raycaster()
 // A short virtual extension along the muzzle ray keeps the image legible
 // even at arm's length. Match the original width at the sheet's focus plane.
 const focusDistance=4.1,extension=.20
 const gateScale=(focusDistance-.66)/(focusDistance-extension)
 probe.far=.66/.7
 const u={
  lamp94:{value:new T.Vector2()},throwOffset94:{value:0},
  showFilm:{value:0},leaderPass:{value:0},printContrast:{value:0},filmTick:{value:0},filmVP:{value:new T.Matrix4()},filmPos:{value:lens.position},
  filmFrame:{value:texture},filmDepth:{value:filmTarget.depthTexture},filmPixel:{value:new T.Vector2(1/width,1/height)},
  filmFit:{value:new T.Vector2(1,1)},screenTex:{value:null},eyeDepth:{value:eyeTarget.depthTexture},
  receive:{value:eyeTarget.texture},origin:{value:new V()},invVP:{value:new T.Matrix4()}
 }
 const material=new T.ShaderMaterial({
  uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,blending:T.NoBlending,
  vertexShader:`varying vec2 st;
  void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:projectionShader+hazeShader+`
  uniform mat4 invVP;
  uniform sampler2D screenTex,eyeDepth,receive;
  uniform vec3 origin;
  varying vec2 st;
  void main(){
   vec4 base=texture2D(screenTex,st);
   float z=texture2D(eyeDepth,st).r;
   vec4 h=invVP*vec4(st*2.-1.,z*2.-1.,1.);
   vec3 ray=h.xyz/h.w-origin;
   vec3 n=cross(dFdx(ray),dFdy(ray));
   // A surface clipped out of the host picture is still a stop, never
   // a transparent portal onto the room behind it.
   if(z<=.000001){gl_FragColor=base;return;}
   vec3 col=base.rgb;
   vec2 receiver=texture2D(receive,st).rg;
   if(z<1. && dot(n,n)>0. && receiver.r>.5)
    col=exposeFilm(col,origin+ray,n,receiver.g<.5);
   vec3 dust=filmDust(origin,ray);
   gl_FragColor=vec4(col+dust*(leaderPass>.5?vec3(1.):1.-col),base.a);
  }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 quad.frustumCulled=false;overlay.add(quad)
 const atlas=new WeakMap(),cutouts=new WeakMap(),materials=new Set()
 // Only clamp the depth masks. Retain the host camera, field of view
 // and normal depth precision for every other surface.
 function keepNear(s){
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n gl_Position.z=max(-gl_Position.w,gl_Position.z);')
 }
 function basic(color){
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false,color})
  m.onBeforeCompile=keepNear
  materials.add(m)
  return m
 }
 // Reuse the eye mask. Red permits projection, green distinguishes
 // ordinary receivers from intact fabric. No additional pass or texture.
 const wall=basic(0xffffff),block=basic(0),cloth=basic(0xff00ff)
 const skip=basic(0)
 skip.visible=false
 // Mirror the train-glass and water shaders' discard tests in both depth
 // views. The curtain's vertices are already in turbine-local coordinates.
 function aperture(expr,local=false){
  const m=new T.ShaderMaterial({
   side:T.DoubleSide,toneMapped:false,
   vertexShader:`varying vec3 p;
    void main(){
     p=${local?'position':'(modelMatrix*vec4(position,1.)).xyz'};
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     gl_Position.z=max(-gl_Position.w,gl_Position.z);
    }`,
   fragmentShader:`varying vec3 p;
    void main(){ if(${expr})discard;gl_FragColor=vec4(0.,0.,0.,1.); }`
  })
  materials.add(m)
  return m
 }
 const glass={
  arch:aperture('length(vec2(p.x,max(0.,p.y-2.85)))>=.953'),
  rectangle:aperture('abs(p.x)>=.72 || p.y>=2.2')
 }
 const curtain=aperture('(p.z>0. && abs(p.x)<2.25 && p.y>4.31 && p.y<9.41) || (p.z<0. && length(p.xy-vec2(0.,6.))<1.9)',true)
 function face(m,d){
  if(!m||m.visible===false||m.colorWrite===false||m.blending===T.AdditiveBlending||m.transparent&&m.opacity===0)return skip
  if(d.burnSurface==='linen')return cloth
  if(d.curtain)return curtain
  if(d.projectionAperture)return glass[d.projectionAperture]||block
  const glassPane=m.isMeshPhysicalMaterial&&m.transmission>0||m.transparent&&m.opacity<.6
  if(!d.burnBlocker&&!d.art&&!d.cabinet&&(m.depthWrite===false||glassPane)){
   // A glazed door may not take an image. It still stops the beam.
   return d.burnSurface||m.isMeshStandardMaterial||m.isMeshPhysicalMaterial?block:skip
  }
  // Project onto exhibits and the case without conferring burn eligibility.
  const paint=d.art||d.cabinet||!d.noProjection&&!glassPane
  if(m.alphaTest>0&&(m.map||m.alphaMap)){
   let c=cutouts.get(m)
   if(!c){
    c=basic(0xffffff)
    c.map=m.map;c.alphaMap=m.alphaMap;c.alphaTest=m.alphaTest;c.opacity=m.opacity
    c.onBeforeCompile=s=>{
     keepNear(s)
     s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','gl_FragColor=vec4(diffuse,1.);')
    }
    cutouts.set(m,c)
   }
   c.color.setHex(paint?0xffffff:0)
   return c
  }
  return paint?wall:block
 }
 const eyeCone=new T.Frustum(),lensCone=new T.Frustum(),vp=new T.Matrix4()
 // The Watchtower's large room-wide batches rarely leave either cone.
 // Test static blocks in mesh space instead. Both passes draw the same
 // conservative union, with the source triangle order and winding intact.
 const streams=new Map(),localVP=new T.Matrix4()
 const eyeLocal=new T.Frustum(),lensLocal=new T.Frustum()
 function releaseStream(event){
  const source=event.target,s=streams.get(source)
  source.removeEventListener('dispose',releaseStream)
  streams.delete(source)
  // The index belongs to the mask. The position buffer belongs to the room.
  s.geo.deleteAttribute('position')
  s.geo.dispose()
 }
 function archiveMask(o,g,bounds){
  const p=g.attributes.position
  if(bounds.position!==p||bounds.version!==p.version||g.index||g.groups.length||
     g.drawRange.start||g.drawRange.count<p.count||o.isInstancedMesh||o.isSkinnedMesh||
     g.morphAttributes.position?.length||!o.frustumCulled)return g
  const blocks=bounds.blocks
  let s=streams.get(g)
  if(!s){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',p)
   geo.boundingSphere=g.boundingSphere
   const array=p.count<=65535?new Uint16Array(p.count):new Uint32Array(p.count)
   const index=new T.BufferAttribute(array,1).setUsage(T.DynamicDrawUsage)
   geo.setIndex(index);geo.setDrawRange(0,0)
   s={geo,index,active:new Uint8Array(blocks.length),range:{start:0,count:0}}
   streams.set(g,s)
   g.addEventListener('dispose',releaseStream)
  }
  eyeLocal.setFromProjectionMatrix(localVP.multiplyMatrices(vp,o.matrixWorld))
  lensLocal.setFromProjectionMatrix(localVP.multiplyMatrices(u.filmVP.value,o.matrixWorld))
  let changed=false
  for(let i=0;i<blocks.length;i++){
   const box=blocks[i].box
   const keep=eyeLocal.intersectsBox(box)||lensLocal.intersectsBox(box)?1:0
   if(keep!==s.active[i]){s.active[i]=keep;changed=true}
  }
  if(changed){
   const index=s.index,array=index.array
   let count=0
   for(let i=0;i<blocks.length;i++)if(s.active[i]){
    const part=blocks[i]
    for(let j=part.start;j<part.end;j++)array[count++]=j
   }
   s.geo.setDrawRange(0,count)
   if(count){
    index.clearUpdateRanges()
    s.range.count=count
    index.updateRanges.push(s.range)
    index.needsUpdate=true
   }
  }
  return s.geo.drawRange.count?s.geo:null
 }
 const noop=()=>{}
 function collect(o){
  if(!o.isMesh||!o.geometry?.attributes?.position||!o.layers.test(lens.layers))return
  const d=o.userData
  if(d.burnBatch||d.burnAir||d.wings)return
  if(o.frustumCulled&&!eyeCone.intersectsObject(o)&&!lensCone.intersectsObject(o))return
  const m=o.material
  const mask=o.linenMask||(Array.isArray(m)?m.map(part=>face(part,d)):face(m,d))
  if(mask===skip)return
  // Keep alpha cutouts, fabric, burn holes and dynamic objects on the full
  // original geometry. Never mutate the source during either pass.
  const g=o.geometry,bounds=g.archiveBounds
  const geometry=bounds&&mask===wall?archiveMask(o,g,bounds):g
  if(!geometry)return
  let shell=atlas.get(o)
  if(!shell){
   shell=Object.create(o)
   shell.children=[];shell.parent=null
   shell.onBeforeRender=shell.onAfterRender=noop
   shell.castShadow=shell.receiveShadow=false
   atlas.set(o,shell)
  }
  shell.geometry=geometry
  shell.material=mask
  masks.children.push(shell)
 }
 let stamp=0,lastCam
 const size=new T.Vector2()
 const eyeBox=new T.Vector4(),savedBox=new T.Vector4(),corner=new T.Vector4(),clip=new T.Matrix4()
 // Screen-space bounds of the whole light cone, including the haze
 // between the muzzle and the first hit. Perspective divides preserve
 // its convex hull only while all generators are in front of the eye.
 function boundBeam(){
  clip.multiplyMatrices(vp,lens.matrixWorld)
  const fit=u.filmFit.value,m=lens.projectionMatrix.elements
  const sx=1.22/(m[0]*fit.x),sy=1.22/(m[5]*fit.y) // outer gate reaches +/− .61 in UV
  let x0=1,y0=1,x1=-1,y1=-1
  for(let i=0;i<5;i++){
   if(i===4)corner.set(0,0,0,1)
   else corner.set(i&1?sx:-sx,i&2?sy:-sy,-1,0)
   corner.applyMatrix4(clip)
   if(!(corner.w>1e-5))return false
   const x=corner.x/corner.w,y=corner.y/corner.w
   x0=Math.min(x0,x);x1=Math.max(x1,x)
   y0=Math.min(y0,y);y1=Math.max(y1,y)
  }
  // Leave a guard band for screen derivatives, texture sampling and
  // fractional DPR rounding. Both passes keep the full-size viewport.
  const left=Math.max(0,Math.floor((1+x0)*size.x*.5)-6)
  const bottom=Math.max(0,Math.floor((1+y0)*size.y*.5)-6)
  const right=Math.min(size.x,Math.ceil((1+x1)*size.x*.5)+6)
  const top=Math.min(size.y,Math.ceil((1+y1)*size.y*.5)+6)
  eyeBox.set(left,bottom,right-left,top-bottom)
  return right>left&&top>bottom&&(right-left)*(top-bottom)<size.x*size.y
 }
 function reset(){lastCam=null;u.showFilm.value=0}
 // The beam and sparks have no use for full-resolution projection buffers.
 // Keep the optics and compiled material for replay. A new print recreates
 // the two eye attachments and the screen copy at the current resolution.
 function releaseScreen(){
  reset()
  u.screenTex.value?.dispose()
  u.screenTex.value=null
  eyeTarget.setSize(2,2)
 }
 function render(gl,world,cam,tip,aim,leader=null,elapsed){
  const now=performance.now()*.001
  const cold=!lastCam
  const dt=Math.min(.1,Math.max(0,elapsed??(cold?1/60:now-stamp)))
  stamp=now
  gl.getDrawingBufferSize(size)
  if(!size.x||!size.y)return
  if(!u.screenTex.value||size.x!==eyeTarget.width||size.y!==eyeTarget.height){
   eyeTarget.setSize(size.x,size.y)
   u.screenTex.value?.dispose()
   u.screenTex.value=new T.FramebufferTexture(size.x,size.y)
  }
  // Copy after the host grade, before the sparks or held rig. The texture
  // and composite use the same display encoding. No second output transform.
  gl.copyFramebufferToTexture?.(u.screenTex.value)
  const image=leader?.image||texture.image
  const aspect=(image.videoWidth||image.width)/(image.videoHeight||image.height)||4/3
  u.filmFit.value.set(Math.max(1,lens.aspect/aspect),Math.max(1,aspect/lens.aspect))
  u.filmTick.value=Math.floor((image.currentTime??now)*24)
  lampStart94(leader?0:image.currentTime,reduced,u.lamp94.value)
  // Restore the full ambient level just before the green leader takes over.
  const left=Math.min(contrastEnd,image.duration)-image.currentTime
  u.printContrast.value=leader?0:Number.isFinite(left)?T.MathUtils.smoothstep(left,.06,.52):1
  u.showFilm.value=Math.min(1,u.showFilm.value+dt*5)
  u.origin.value.copy(cam.position)
  u.invVP.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)
  if(lastCam!==cam)axis.copy(cam.quaternion)
  else axis.slerp(cam.quaternion,1-Math.exp(-dt*17))
  lastCam=cam
  dir.copy(tip).unproject(cam).sub(cam.position).normalize()
  probe.set(cam.position,dir)
  const hit=firstImpact(world,cam,probe)
  // Don't let the offset lens emerge on the far side of a nearby door.
  if(hit&&hit.distance<=Math.max(cam.near,lens.near)*1.4){u.showFilm.value=0;return}
  // Ease into the clear throw with zero slope at the ray limit.
  const t=hit?Math.min(1,hit.distance/probe.far):1
  const reach=extension*t*(1+t*(1-t))
  u.throwOffset94.value=Math.max(.08,.66*t)-reach
  lens.position.copy(cam.position).addScaledVector(dir,reach)
  target.set(0,0,-focusDistance).applyQuaternion(axis).add(cam.position)
  lens.up.set(0,1,0).applyQuaternion(axis)
  lens.lookAt(target)
  lens.layers.mask=cam.layers.mask
  lens.fov=2*Math.atan(gateScale*Math.min(.405,cam.aspect*.51))*180/Math.PI
  lens.updateProjectionMatrix();lens.updateMatrixWorld()
  u.filmVP.value.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
  eyeCone.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  lensCone.setFromProjectionMatrix(u.filmVP.value)
  const previous=gl.getRenderTarget()
  const dpr=gl.getPixelRatio?.()
  const crop=previous===null&&gl.autoClear===false&&dpr>0&&gl.getScissorTest?.()===false&&boundBeam()
  eyeTarget.scissorTest=crop
  if(crop)eyeTarget.scissor.copy(eyeBox)
  try{
   world.traverseVisible(collect)
   gl.setRenderTarget(filmTarget);gl.clear();gl.render(masks,lens)
   gl.setRenderTarget(eyeTarget);gl.clear();gl.render(masks,cam)
  }finally{
   gl.setRenderTarget(previous)
   masks.children.length=0
  }
  u.leaderPass.value=leader?1:0
  u.filmFrame.value=leader||texture
  if(crop)gl.getScissor(savedBox)
  try{
   if(crop){
    gl.setScissor(eyeBox.x/dpr,eyeBox.y/dpr,eyeBox.z/dpr,eyeBox.w/dpr)
    gl.setScissorTest(true)
   }
   gl.render(overlay,flat)
  }finally{
   u.filmFrame.value=texture
   if(crop){
    gl.setScissorTest(false)
    gl.setScissor(savedBox)
   }
  }
 }
 return {render,reset,releaseScreen,lamp:u.lamp94.value,dispose(){
  reset()
  u.screenTex.value?.dispose();u.screenTex.value=null
  filmTarget.dispose();eyeTarget.dispose();quad.geometry.dispose();material.dispose()
  for(const g of streams.keys())releaseStream({target:g})
  for(const m of materials)m.dispose()
  materials.clear()
 }}
}
