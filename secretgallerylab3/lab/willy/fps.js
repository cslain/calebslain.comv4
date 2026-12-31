import {createBarrel} from './barrel.js';
import * as T from 'three';
import {createRevolver} from './Willys-Lights.js?v=25';
import {createDropMotion} from './Willys-Motion.js';
import {createDemonTargets,createInteriorTargets} from './targets.js?v=98';
import {createImpacts} from './impacts.js?v=98';
import {createSound} from './sound.js?v=98';

// One prop. The held view uses the host's world transform and render target.
// Dropping it reparents the same model to the playable world for true occlusion.
export function createFPS({award=()=>{},scene,camera,renderer,room,touch,locked,say,audio,bus,soundOn,setFlashlight,controls,
  demoSight='',area=()=>'desert',aim=()=>null,whiteScene=scene,whiteCamera=camera}){
 const main=scene,mainCamera=camera;
 let zone='desert';
 const world=new T.Group(),overlay=new T.Scene(),mount=new T.Group();
 world.name='willyLocal';scene.add(world);
 const spot=room.barrel,barrel=createBarrel(T);
 barrel.root.position.set(spot.x,0,spot.z);barrel.root.rotation.y=spot.ry;world.add(barrel.root);
 barrel.root.updateMatrixWorld(true);
 // Soft, baked-style contact darkening. No shadow map update per shot.
 const plate=document.createElement('canvas');plate.width=plate.height=96;
 const ctx=plate.getContext('2d'),blur=ctx.createRadialGradient(48,48,2,48,48,47);
 blur.addColorStop(0,'#000d');blur.addColorStop(.57,'#0008');blur.addColorStop(1,'#0000');
 ctx.fillStyle=blur;ctx.fillRect(0,0,96,96);
 const shadeTex=new T.CanvasTexture(plate),shadeMat=new T.MeshBasicMaterial({transparent:true,map:shadeTex,depthWrite:false});
 const shade=new T.Mesh(new T.PlaneGeometry(1,1),shadeMat);
 shade.rotation.x=-Math.PI/2;shade.position.set(spot.x,.008,spot.z);world.add(shade);
 const contact=shade.clone();contact.scale.set(.15,.43,1);contact.rotation.order='YXZ';
 contact.rotation.y=.78;contact.position.set(spot.x,spot.top+.0004,spot.z);world.add(contact);
 const desert=createDemonTargets(T,scene,room,[barrel.root]);
 const targetsByArea={desert,house:createInteriorTargets(T,main),white:createInteriorTargets(T,whiteScene)};
 let targets=desert;
 // The exit is a boundary for marks. Light can reach a real, visible
 // house surface through the same open arch. The painted sky takes no dot.
 // The pickup is beyond the walkable wash, 35–50 m from most sightlines.
 const sightRange=72;
 desert.sight=(origin,axis,reach)=>{
   const h=desert.hit(origin,axis,reach,true);
   if(h&&desert.stops.includes(h.object)){
     const inside=targetsByArea.house.sight(origin,axis,reach);
     return inside&&inside.distance>=h.distance-.015?inside:h
   }
   return h
 };
 const kit=createRevolver(T,{holstered:true,maxDistance:sightRange,probeBack:.313,setFlashlight});
 const motion=createDropMotion(T,kit,world);
 const sound=createSound(audio,bus,soundOn);
 const layer=new T.Group();layer.name='willyEffects';scene.add(layer);
 const effects=createImpacts(T,layer,overlay);
 const gun=kit.model,part=s=>gun.getObjectByName(s),muzzle=part('muzzle'),
  trigger=part('trigger'),drum=part('cylinder'),hammer=part('hammer');
 mount.add(gun);overlay.add(mount);layer.add(kit.marker);
 let metal;
 gun.traverse(m=>{if(m.material?.name==='Patina')metal=m.material});
 const cool=new T.Color(0x69829a),jade=new T.Color(0x67ffc3);
 let focused=false,glint=0;
 function shine(on,dt=0,inReach=false){
   root.classList.toggle('gunFocus',inReach);
   focused=on;
   glint=dt?glint+((on?1:0)-glint)*(1-Math.exp(-dt*(on?13:8))):0;
   if(!metal)return;
   metal.emissive.copy(cool).lerp(jade,Math.min(1,glint*1.6));
   metal.emissiveIntensity=motion.state==='grounded' ? .082+glint*(1.31+.09*Math.sin(time*4)) : 0
 }
 gun.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=false});
 // Attach a brief warm light just past the bore. It only lights foreground
 // surfaces facing the flash, leaving the black steel and leather in shadow.
 const spill=new T.PointLight(0xffae63,0,.76,2);
 spill.position.copy(muzzle.position);spill.position.z-=.043;
 spill.position.y+=.048;spill.position.x-=.039;mount.add(spill);
 // Cool edge from the sky, warm bounce from the fire. No new lights in the world pass.
 const bounce=new T.HemisphereLight(0xb8cdeb,0xd49363,1.15);
 const edge=new T.DirectionalLight(0xd8ebff,2.85),fill=new T.DirectionalLight(0xffbc85,1.48);
 edge.position.set(-2,3,1);fill.position.set(1.5,.6,-1.2);
 overlay.add(bounce,edge,fill);
 let oldAfter,surfaceCount=0;
 function route(next){
   // The far gallery has a separate camera and coordinate system. The
   // view model follows only the current main pass, never a portal camera.
   const dest=next==='white'?whiteScene:main;
   if(scene!==dest){
     if(scene.onAfterRender===after)scene.onAfterRender=oldAfter;
     effects.clear();scene=dest;scene.add(layer)
   }
   camera=next==='white'?whiteCamera:mainCamera;
   if(scene.onAfterRender!==after){oldAfter=scene.onAfterRender;scene.onAfterRender=after}
   zone=next;ui='';
   targets=targetsByArea[zone];
   kit.setScene(targets);surfaceCount=targets.surfaces?.length??0;
   overlay.environment=scene.environment;overlay.environmentIntensity=1.12;
   camera.getWorldPosition(prev)
 }
 function after(renderer_,sc,cam,...args){
   oldAfter.call(this,renderer_,sc,cam,...args);
   if(cam!==camera||!active||paused||!mount.visible)return;
   const ac=renderer_.autoClear;
   try{
     renderer_.autoClear=false;renderer_.clearDepth();
     renderer_.render(overlay,camera);
   }finally{renderer_.autoClear=ac}
 }
 const root=controls.parentElement;
 const btn=n=>controls.querySelector('[data-action='+n+']');
 const shoot=btn('shoot'),light=btn('light'),toggle=btn('toggle'),drop=btn('drop');
 let onBarrel=true,active=false,paused=false,extended=false,lift=0,shotTime=1,turn=0,shots=0,time=0,speed=0,walk=0,lastShot=-Infinity,ui='',muted=false;
 const v=()=>new T.Vector3(),eye=v(),dir=v(),prev=v(),tip=v(),end=v(),pos=v();
 const cq=new T.Quaternion(),rotation=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ');
 const ndc=v(),center=v(),toPickup=v();
 const lightKey={code:'KeyL'};
 const optic=part('hologram').userData,design=btn('sight');
 let showcase=demoSight==='quill'||demoSight==='wedge',resumeLaser=false;
 let focusRange=12;
 function setSight(name){
   const selected=optic.setSight(name);
   design.querySelector('b').textContent=selected==='quill'?'Quill':'Wedge';
   design.setAttribute('aria-label','Change sight · '+selected)
 }
 setSight(demoSight);
 const drawn=()=>active&&motion.state==='held'&&extended;
 function pickupRange(){
   if(zone!=='desert'||motion.state!=='grounded')return Infinity;
   gun.updateWorldMatrix(true,false);
   center.set(0,.06,-.065).applyMatrix4(gun.matrixWorld);
   camera.getWorldPosition(eye);
   const d=Math.hypot(eye.x-center.x,eye.z-center.z);
   if(d>5.25)return Infinity;
   toPickup.copy(center).sub(eye);
   const dist=toPickup.length();
   // Stop just before the revolver. The barrel, cabin and glass all block sight.
   if(desert.hit(eye,toPickup.normalize(),Math.max(.01,dist-.06),true))return Infinity;
   return d
 }
 function aimed(x,y,pad=.115){
   ndc.copy(center).project(camera);
   return Math.abs(ndc.z)<=1&&Math.abs(ndc.x-x)*camera.aspect<=pad&&Math.abs(ndc.y-y)<=pad
 }

 function paint(range){
   const state=motion.state,s=kit.state(),held=state==='held',able=state==='grounded'&&(range??pickupRange())<=2.15;
   const next=(active?1:0)|(paused?2:0)|(able?4:0)|(extended?8:0)|(s.on?16:0)|(lift>=1?32:0)|
     (held?64:state==='falling'?128:state==='grounded'?256:512);
   if(next===ui)return;ui=next;
   controls.hidden=!active||paused||state==='grounded';
   if(onBarrel)controls.setAttribute('aria-label','Bill’s cabin • Willy’s Revolver');
   else controls.setAttribute('aria-label','Willy’s Revolver');
   root.classList.toggle('inDemon',active&&!paused&&(!held||extended));
   root.classList.toggle('holstered',active&&!paused&&held&&!extended);
   root.classList.toggle('armed',drawn()&&!paused);
   shoot.hidden=!drawn();shoot.disabled=lift<1;
   light.hidden=toggle.hidden=!held;design.hidden=!held||!extended||!s.on;
   light.setAttribute('aria-pressed',String(s.on));
   light.querySelector('b').textContent=extended?'Laser':'Flashlight';
   toggle.querySelector('b').textContent=extended?'Holster':'Draw';
   drop.hidden=zone!=='desert'||state==='grounded'||held&&!extended;drop.disabled=held?lift<1:!able;
   drop.querySelector('b').textContent=held?'Drop':state==='falling'?'Dropping':state==='lifting'?'Lifting':''
 }
 function enter(){
   active=true;paused=false;world.visible=layer.visible=true;
   route('desert');kit.power(false);
   extended=true;lift=1;onBarrel=true;kit.setHolstered(true);kit.setBodyVisible(true);mount.visible=false;
   resumeLaser=false;focusRange=12;
   if(showcase){
     // Explicit sight audition links only. Ordinary visits start on the barrel.
     showcase=false;onBarrel=false;contact.visible=false;
     kit.setHolstered(false);kit.power(true)
   }else{
     motion.stage(spot.x,spot.top,spot.z,.78);contact.visible=true
   }
   shine(false);sound.warm();muted=!soundOn();
   if(onBarrel&&pickupRange()>2.15)say('Bill’s cabin · Follow the lit window');
   paint()
 }
 function pause(){
   if(!active||paused)return;
   resumeLaser=drawn()&&kit.state().on;paused=true;shine(false);kit.power(false);sound.stop();paint()
 }
 function leave(){
   if(!active)return;
   active=false;paused=false;extended=false;lift=0;shotTime=2;
   motion.reset();kit.setHolstered(true);kit.power(false);kit.setScene();kit.setBodyVisible(false);
   shine(false);mount.visible=world.visible=layer.visible=false;effects.clear();sound.stop();paint();
   if(scene.onAfterRender===after)scene.onAfterRender=oldAfter
 }
 function hit(){
   camera.getWorldPosition(eye);camera.getWorldDirection(dir);
   return targets.hit(eye,dir,zone==='desert'?sightRange:undefined)
 }
 function fire(){
   if(!drawn()||paused||locked()||lift<1||performance.now()-lastShot<285)return;
   lastShot=performance.now();shots++;shotTime=0;turn+=Math.PI/3;
   const contact=hit();
   if(zone==='desert'&&room.filmMat&&contact?.object?.material===room.filmMat)award('demon');
   muzzle.getWorldPosition(tip);
   const side=zone==='desert'&&contact&&room.pickup?.breakLamp?.(contact);
   if(side)contact.kind='headlamp';
   effects.fire(tip,contact,camera);sound.fire();
   if(side)sound.shatter(contact.distance,side)
 }
 function key(e){
   if(!active||paused||locked()||e.repeat)return;
   if(e.code==='KeyG'){
     e.preventDefault?.();
     if(zone!=='desert')return;
     if(motion.state==='grounded'){
       if(pickupRange()<=2.15){
         motion.pickUp();award('willy');contact.visible=false;onBarrel=false;
         shine(false);
       }
     }else if(drawn()&&lift>=1){
       // The close-up perspective adjustment belongs to the held view only.
       mount.scale.setScalar(1);mount.updateMatrixWorld(true);
       if(!targets.canDrop(gun,.31))return say('Step onto clear sand to drop');
       if(motion.drop({floorY:0,forward:.31})){
         shotTime=2;mount.visible=false
       }
     }
   }else if(motion.state==='held'){
     if(e.code==='KeyU'){
       e.preventDefault?.();
       extended=!extended;kit.setHolstered(!extended);if(extended)sound.warm()
     }else if(e.code==='KeyV'&&extended){
       e.preventDefault?.();setSight(optic.sight==='quill'?'wedge':'quill');
       if(!kit.state().on)kit.power(true)
     }else if(e.code==='KeyL')kit.handleKey(e)
   }
   paint()
 }
 const mouse=e=>{
   const b=e.target.closest('button');
   if(!b||b.disabled||!active||paused||locked())return;
   e.preventDefault();b.blur();
   if(b===shoot)fire();
   else if(b===light)key(lightKey);
   else if(b===design)key({code:'KeyV'});
   else key({code:b===toggle?'KeyU':'KeyG'})
 };
 controls.addEventListener('click',mouse);
 function update(dt){
   if(!active)return;
   dt=Math.min(.075,Math.max(0,dt));
   if(area()!==zone)route(area());
   if(paused){paused=false;camera.getWorldPosition(prev);if(resumeLaser&&drawn())kit.power(true);resumeLaser=false}
   if(muted!==!soundOn()){muted=!muted;if(muted)sound.stop();else sound.warm()}
   time+=dt;motion.update(dt);
   const held=motion.state==='held';
   if(held)lift=Math.max(0,Math.min(1,lift+dt*(extended?3.5:-4.25)));
   mount.visible=held&&lift>0;
   let range;
   if(motion.state==='grounded'){
     range=pickupRange();
     const cursor=aim();
     const x=cursor?.x??0,y=cursor?.y??0;
     shine(Number.isFinite(range)&&aimed(x,y),dt,range<=2.15&&aimed(x,y,.18))
   }
   const rise=1-lift*lift*(3-2*lift);
   camera.getWorldPosition(eye);camera.getWorldQuaternion(cq);
   const distance=Math.min(.20,eye.distanceTo(prev));prev.copy(eye);
   speed+=(Math.min(1,distance/Math.max(.001,dt)/2.7)-speed)*(1-Math.exp(-dt*10));
   walk+=distance*3.6;
   const age=shotTime,k=Math.min(1,age/.05),kick=(.58+.42*k)*Math.exp(-Math.max(0,age-.05)*14);
   const pull=Math.max(0,1-age/.19);
   const aspect=camera.aspect,half=1/camera.projectionMatrix.elements[5];
   const narrow=Math.min(1,aspect/.98),depth=.308+.054*(1-narrow);
   const x=Math.min(.138,depth*half*aspect*.51), y=-.162-.079*(half-.601);
   const bob=.0017*Math.sin(time*1.91)+speed*.006*Math.sin(walk*2);
   pos.set(x+speed*.006*Math.sin(walk)+.031*rise,y+bob-.31*rise-.008*kick,-depth+.043*kick+.04*rise);
   // Align the sight with the centre ray at the first real contact. The
   // barrel has a different height to the jade emitter on the top rail.
   const laser=kit.state().on&&extended;
   // Refine convergence using the previous contact instead of raycasting
   // the full gallery twice each frame. At very close range pull the view
   // model back in perspective so its emitter stays in front of the wall.
   const rangeHint=laser?focusRange:2.4;
   const fit=laser?Math.max(.44,Math.min(1,rangeHint/.82)):1;
   mount.scale.setScalar(fit);
   pos.multiplyScalar(fit);
   end.set(0,0,-Math.max(.30,rangeHint)).sub(pos);
   const yaw=Math.atan2(-end.x,-end.z),pitch=Math.atan2(end.y,Math.hypot(end.x,end.z))-Math.asin(fit*(laser?optic.sightHeight:.09315)/Math.max(.17,end.length()));
   angles.set(pitch+.215*kick-.65*rise,yaw+.026*kick-.28*rise, .055*kick-.32*rise+.013*speed*Math.sin(walk),'YXZ');
   mount.quaternion.copy(cq).multiply(rotation.setFromEuler(angles));
   mount.position.copy(pos).applyQuaternion(cq).add(eye);
   drum.rotation.z+=(turn-drum.rotation.z)*(1-Math.exp(-dt*23));
   trigger.rotation.x=-.38*pull;
   hammer.rotation.x=.49*(1-Math.min(1,Math.max(0,(.245-age)/.115)));
   spill.intensity=2.6*Math.max(0,1-age/.095)**2;
   mount.updateMatrixWorld(true);
   muzzle.getWorldPosition(tip);effects.update(dt,tip);
   if(held){
     // A late truck or lantern has joined the projectile registry. Update
     // the sight's flat receiver list once, without traversing every frame.
     if(laser&&zone==='desert'&&surfaceCount!==desert.surfaces.length){
       kit.setScene(desert);surfaceCount=desert.surfaces.length
     }
     const contact=kit.update();
     if(laser&&lift===1&&kick<.05){
       const distance=contact?Math.max(.18,-end.copy(contact.point).applyMatrix4(camera.matrixWorldInverse).z):sightRange;
       const ease=distance<.59&&rangeHint>.83?1:1-Math.exp(-dt*38);
       focusRange=1/((1-ease)/focusRange+ease/distance)
     }else if(!laser)focusRange=12
   }
   shotTime+=dt;paint(range)
 }
 function pickupAt(x=0,y=0){
   if(!active||paused||locked()||pickupRange()>2.15||!aimed(x,y,.18))return false;
   key({code:'KeyG'});return true
 }
 function dispose(){
   leave();controls.removeEventListener('click',mouse);motion.reset();sound.dispose();
   effects.dispose();layer.removeFromParent();kit.dispose();desert.dispose();barrel.dispose();shadeTex.dispose();shadeMat.dispose();shade.geometry.dispose();world.removeFromParent()
 }
 world.visible=layer.visible=false;
 return {enter,leave,pause,dispose,update,fire,key,pickupAt,get active(){return active},get drawn(){return drawn()&&!paused&&!locked()},
   get carrying(){return active&&(motion.state==='held'||motion.state==='lifting')},
   status:()=>({sight:optic.sight,shots,onBarrel,focused,zone,held:motion.state,drawn:drawn(),lift,paused,...kit.state(),contact:kit.marker.visible})}
}
