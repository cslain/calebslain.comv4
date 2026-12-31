// The cabinet borrows the gallery renderer. It never changes the walk camera,
// duplicates a casting's geometry or starts a second animation loop.
import * as T from '/calebslain.comv4/secretgallerylab3/vendor/three.module.min.js';

const channels=[
 ['ambience','Ambience',42,0,100],['power','Overhead',100,0,250],
 ['width','Beam width',100,20,200],['warmth','Warmth',100,0,200],
 ['shine','Highlights',100,0,250],['lining','Back spill',100,0,500]
];
function loadLights(){
 return channels.map(([key,,base,min,max])=>{
  try{
   const v=localStorage.getItem('slain.trophy.'+key);
   if(v?.trim()&&Number(v)>=min&&Number(v)<=max)return Number(v)
  }catch{}
  return base
 })
}
function saveLights(values){
 channels.forEach(([key],i)=>{try{localStorage.setItem('slain.trophy.'+key,values[i])}catch{}})
}

const layout=`<style>
body.case82 > :not(#view):not(#cabinet82){visibility:hidden!important}
body.case82 #view{visibility:visible!important;opacity:1!important;filter:none!important}
#cabinet82{position:fixed;inset:0;box-sizing:border-box;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:none;outline:none;background:transparent;color:#cbf6e4;--mint:#54f8af;--rule:#62e5ad4d;font:12px/1.45 ui-monospace,Menlo,monospace;letter-spacing:.12em;user-select:none;overflow:hidden}
#cabinet82[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:100%}
#cabinet82::backdrop{background:transparent}
#cabinet82 [hidden]{display:none!important}
#cabinet82 :is(header,footer,nav,.rig>div){display:flex;align-items:center;justify-content:space-between;gap:clamp(8px,2vw,30px)}
#cabinet82 :is(header,footer){margin:0 4%;padding:clamp(10px,2vh,24px) 0}
#cabinet82 header{border-bottom:1px solid var(--rule);padding-top:max(12px,env(safe-area-inset-top),2vh)}
#cabinet82 b{color:var(--mint);letter-spacing:.18em}
#cabinet82 button{font:inherit;letter-spacing:.1em;cursor:pointer;color:var(--mint);padding:8px 4px;border:0;background:none;white-space:nowrap}
#cabinet82 button:is(:hover,:focus-visible,[aria-expanded=true]){color:white;text-shadow:0 0 9px #25edae}
#cabinet82 button:focus-visible{outline:1px solid var(--mint)}
#cabinet82 .stage{touch-action:none;outline:none}
#cabinet82 footer{text-align:center;border-top:1px solid var(--rule);padding-bottom:max(14px,env(safe-area-inset-bottom),2.3vh)}
#cabinet82 footer button{font:24px Georgia,serif;width:42px;flex-shrink:0}
#cabinet82 h2{margin:4px 0;color:#edf8ef;font:normal clamp(19px,2.85vh,34px)/1.16 Georgia,serif;letter-spacing:.04em}
#cabinet82 p{margin:4px auto;max-width:55ch;letter-spacing:normal;color:#c6dfd6;white-space:pre-line;font:clamp(13px,1.85vh,18px)/1.35 Georgia,serif}
#cabinet82 .rig{position:absolute;top:max(11%,70px);right:4%;width:min(320px,92%);border:1px solid var(--rule);background:#071510fa;padding:15px 20px;box-sizing:border-box;max-height:76%;overflow:auto;box-shadow:0 16px 40px #02090788}
#cabinet82 label{display:grid;grid-template-columns:8em 1fr 4em;align-items:center;gap:6px;letter-spacing:0;height:37px}
#cabinet82 input{width:100%;height:24px;accent-color:#3df298;cursor:pointer}
#cabinet82 output{color:var(--mint);text-align:right}
@media(max-width:610px),(max-height:500px){
 #cabinet82{font-size:10px;letter-spacing:.06em}
 #cabinet82 :is(header,footer){padding:8px 0}
 #cabinet82 header b{max-width:14em}
 #cabinet82 h2{font-size:17px}
 #cabinet82 p{font-size:13px;line-height:1.18}
 #cabinet82 footer button{width:22px}
 #cabinet82 .rig{top:51px;max-height:calc(100% - 58px)}
 #cabinet82 label{height:32px}
}
</style>
<header><b>CABINET OF CURIOSITIES</b><span data-count></span><nav>
<button data-back hidden>↩ CASE</button><button data-lights aria-expanded="false">LIGHTS</button><button data-close aria-label="Close cabinet">×</button></nav></header>
<div class="stage" tabindex="0" aria-label="Trophy view"></div>
<footer aria-live="polite"><button data-prev aria-label="Previous bay">‹</button>
<div><b data-status></b><h2></h2><p></p></div><button data-next aria-label="Next bay">›</button></footer>
<section class="rig" hidden><div><b>LIGHTING</b><button data-reset>RESET</button><button data-done aria-label="Close lighting">×</button></div></section>`;

export function makeViewer({cabinet,renderer,leave,preview=false}){
 const values=loadLights();
 const apply=()=>cabinet.lighting(values.map(v=>v/100));
 apply();
 const view=new T.PerspectiveCamera(34,1,.01,60),cursor=new T.Vector2(5,5);
 const coarse=!!globalThis.matchMedia?.('(pointer:coarse)').matches;
 const display=new T.Scene(),stage=new T.Group(),backstage=new T.Scene();
 display.add(stage);
 const fill=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(q,.999,1.);}',
  fragmentShader:`varying vec2 q;void main(){
    vec3 c=mix(vec3(.009,.013,.018),vec3(.056,.074,.081),exp(-2.4*dot(q,q)));
    c+=vec3(.039,.031,.024)*exp(-5.*dot(q-vec2(-.23,.34),q-vec2(-.23,.34)));
    c+=.012*(fract(sin(dot(gl_FragCoord.xy,vec2(41.1,71.7)))*7763.4)-.5);
    gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
    #include <colorspace_fragment>
  }`
 }));
 fill.frustumCulled=false;fill.renderOrder=-5;display.add(fill);
 const size=new T.Vector2(),clear=new T.Color();
 let panel,area,controls,rig,target,resolve,subject,rear,drag,slot=-1,last=0,tilt,turn,dirty=true,open=false,observer;
 const $=q=>panel.querySelector(q);
 const own=()=>cabinet.entries.filter(e=>e.collected).length;
 function toggleLights(on){
  rig.hidden=!on;$('[data-lights]').setAttribute('aria-expanded',String(on));
  if(!on)area.focus({preventScroll:true})
 }
 function position(e){
  cursor.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
 }
 function install(){
  panel=document.createElement('dialog');panel.id='cabinet82';
  panel.setAttribute('aria-label','Cabinet of Curiosities');panel.innerHTML=layout;
  document.body.append(panel);
  area=$('.stage');rig=$('.rig');
  controls=channels.map(([key,title,base,lo,hi],i)=>{
   const label=document.createElement('label');
   label.innerHTML=title+'<input type="range" min="'+lo+'" max="'+hi+'" value="'+values[i]+'"><output>'+values[i]+'%</output>';
   const field=label.querySelector('input');
   field.oninput=()=>{values[i]=field.valueAsNumber;field.nextElementSibling.value=values[i]+'%';apply()};
   field.onchange=()=>saveLights(values);
   rig.append(label);return field
  });
  $('[data-reset]').onclick=()=>{
   controls.forEach((el,i)=>{el.value=values[i]=channels[i][2];el.nextElementSibling.value=values[i]+'%'});
   apply();saveLights(values)
  };
  $('[data-lights]').onclick=()=>toggleLights(rig.hidden);
  $('[data-done]').onclick=()=>toggleLights(false);
  $('[data-close]').onclick=close;
  $('[data-back]').onclick=()=>select(-1);
  $('[data-prev]').onclick=()=>step(-1);
  $('[data-next]').onclick=()=>step(1);
  panel.oncancel=e=>{e.preventDefault();back()};
  panel.onclose=()=>{if(open&&!panel.open)close()};
  panel.onkeydown=e=>{
   e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();if(!e.repeat)back();return}
   if(e.target.type!=='range'&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
   }
  };
  area.onpointerdown=e=>{
   if(e.button!==0||drag)return;
   position(e);area.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};if(subject)area.style.cursor='grabbing'
  };
  area.onpointermove=e=>{
   if(drag&&e.pointerId!==drag.id)return;
   position(e);
   if(drag&&subject){
    turn+=(e.clientX-drag.x)*.012;
    tilt=T.MathUtils.clamp(tilt+(e.clientY-drag.y)*.009,-1.24,1.24);
    drag.x=e.clientX;drag.y=e.clientY
   }
  };
  area.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   const d=drag;drag=null;position(e);
   if(subject){area.style.cursor='grab';return}
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>12)return;
   const entry=cabinet.pick(cursor,true);
   if(entry)select(entry.slot)
  };
  area.onlostpointercapture=area.onpointercancel=e=>{if(e.pointerId===drag?.id)drag=null};
  area.onpointerleave=()=>{if(!drag)cursor.set(5,5)};
  observer=new ResizeObserver(()=>{dirty=true});observer.observe(area)
 }
 function removeItem(){
  if(!subject)return;
  stage.clear();backstage.clear();subject.material.dispose();rear.material.dispose();
  subject=rear=null
 }
 function mount(obj){
  const motion={value:new T.Vector4()},src=obj.cast.material;
  const material=new T.ShaderMaterial({
   uniforms:{...src.uniforms,motion,center:{value:new T.Vector3()},
    inspect:{value:1},lampPos:{value:new T.Vector3(0,.825,.195)}},
   vertexShader:src.vertexShader,fragmentShader:src.fragmentShader
  });
  subject=new T.Mesh(obj.cast.geometry,material);
  subject.position.y=-.475;stage.add(subject);
  const old=obj.back.material;
  rear=new T.Mesh(subject.geometry,new T.ShaderMaterial({
   side:T.BackSide,defines:{BACK_WALL:1},uniforms:{motion},vertexShader:old.vertexShader,fragmentShader:old.fragmentShader
  }));
  rear.matrixAutoUpdate=false;backstage.add(rear)
 }
 function select(i){
  slot=i;drag=null;removeItem();
  const e=cabinet.entries[slot],obj=e&&cabinet.specimen(slot);
  tilt=.055;turn=-.23;
  if(obj)mount(obj);
  cursor.set(obj?0:5,obj?0:5);
  area.style.cursor=obj?'grab':'default';
  $('[data-back]').hidden=!e;
  $('[data-count]').textContent=String(own()).padStart(2,'0')+' / 08';
  $('[data-status]').textContent=obj?e.sub+'  ·  '+(preview?'PREVIEW':'COLLECTED'):'';
  $('h2').textContent=e?.title||'';
  $('p').textContent=obj?e.description:'';
  $('p').hidden=$('[data-status]').hidden=!obj;
  controls[5].parentElement.hidden=!!obj;
  dirty=true;frame();area.focus({preventScroll:true})
 }
 function step(delta){select(slot<0?(delta<0?7:0):(slot+delta+8)%8)}
 function back(){if(!rig.hidden)toggleLights(false);else if(slot>=0)select(-1);else close()}
 function close(){
  if(!open)return;
  open=false;drag=null;removeItem();cabinet.presentation(null);
  target?.dispose();resolve?.material.dispose();target=resolve=null;
  document.body.classList.remove('case82');panel.close();leave()
 }
 function frame(){
  const w=innerWidth,h=innerHeight,box=area.getBoundingClientRect();
  const fit=Math.max(1,h/Math.max(1,box.height));
  view.clearViewOffset();view.aspect=w/h;
  const span=2*Math.tan(view.fov*Math.PI/360);
  if(subject){
   view.position.set(0,0,Math.max(1.44*fit,1.48/view.aspect)/span);view.rotation.set(0,0,0)
  }else{
   const base=cabinet.shell.position;
   view.position.set(base.x,2.249,base.z-.703-Math.max(2.69*fit,4.80/view.aspect)/span);
   view.rotation.set(0,Math.PI,0)
  }
  view.setViewOffset(w,h,0,h*.5-box.top-box.height*.5,w,h);
  view.updateMatrixWorld();dirty=false
 }
 function draw(){
  renderer.getDrawingBufferSize(size);
  const scale=Math.min(2,Math.sqrt((coarse?1e6:2.4e6)/Math.max(1,size.x*size.y)));
  const w=Math.max(2,Math.round(size.x*scale)),h=Math.max(2,Math.round(size.y*scale));
  if(!target){
   target=new T.WebGLRenderTarget(w,h,{samples:Math.min(renderer.capabilities.maxSamples,coarse?2:4)});
   resolve=new T.Mesh(fill.geometry,new T.ShaderMaterial({
    uniforms:{frame:{value:target.texture}},depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 q;uniform sampler2D frame;void main(){
     gl_FragColor=texture2D(frame,q);
     #include <colorspace_fragment>
    }`
   }));
   resolve.frustumCulled=false
  }else if(w!==target.width||h!==target.height)target.setSize(w,h);
  const prior=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha();
  const face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
  renderer.getClearColor(clear);
  try{
   renderer.autoClear=false;renderer.setRenderTarget(target);renderer.setClearColor(0,1);renderer.clear();
   renderer.render(display,view);
   if(!subject)renderer.render(cabinet.shell,view);
   renderer.setRenderTarget(null);renderer.clear();renderer.render(resolve,view)
  }finally{
   renderer.setRenderTarget(prior,face,mip);renderer.setClearColor(clear,alpha);renderer.autoClear=auto
  }
 }
 function render(ms){
  if(!open)return;
  const dt=T.MathUtils.clamp((ms-last)*.001,0,.1);last=ms;
  if(dirty)frame();
  if(slot>=0&&!subject&&cabinet.entries[slot].collected)select(slot);
  if(subject){
   cabinet.respond(subject,slot,dt,cursor.x,cursor.y);
   stage.rotation.set(tilt,turn,0,'YXZ');
   stage.updateMatrixWorld(true);rear.matrix.copy(subject.matrixWorld);
   cabinet.beforeRender(backstage)
  }else{
   const hover=cabinet.pick(cursor);
   area.style.cursor=hover?'pointer':'default';
   cabinet.tick(ms*.001);cabinet.beforeRender()
  }
  draw()
 }
 return {render,open(entry){
  if(open)return;
  if(!panel)install();
  cabinet.presentation(view);open=true;last=performance.now();
  document.body.classList.add('case82');panel.showModal();rig.hidden=true;
  $('[data-lights]').setAttribute('aria-expanded','false');select(entry?.slot??-1)
 },dispose(){close();observer?.disconnect();panel?.remove();fill.material.dispose();fill.geometry.dispose()}}
}
