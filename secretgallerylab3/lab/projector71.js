// Shared prop, independent of host input and camera control.
import * as T from '../vendor/three.module.min.js'
import { filmURL, storyEnd, atStoryEnd, watchFilm, unlocked, onUnlock } from './day78.js?v=101'
import { projector } from './projection71/model.js?v=95'
import { prepareLeader, leader, drawIgnition } from './projection71/leader79.js?v=84'
import { transport } from './projection71/sound.js?v=95'
import { optics } from './projection71/optics.js?v=101'
import { createBeamPass, names } from './projection71/light.js?v=97'
import { createBurns } from './projection71/cineburn.js?v=101'
import { firstImpact, surfaceKind } from './projection71/impact.js?v=101'

const V=T.Vector3, seconds=()=>performance.now()*.001
function pedestal(scene,{x,z,yaw}){
 const base=new T.Group(),disc=new T.Group()
 base.position.set(x,0,z);base.rotation.y=yaw;scene.add(base)
 // An optician's turntable. The fixed casting and the rotating drum are
 // each one batch. The lettered plate remains an independent film target.
 base.name='Designed Around You · projection stand'
 base.add(disc);disc.position.y=.962
 const mounted={value:1}
 const finish=new T.ShaderMaterial({
  uniforms:{mounted},
  side:T.DoubleSide,toneMapped:false,
  vertexShader:`
   attribute float stock;
   varying vec3 P,N,E;
   varying float K;
   void main(){
    vec4 w=modelMatrix*vec4(position,1.);
    P=position;N=mat3(modelMatrix)*normal;E=cameraPosition-w.xyz;K=stock;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`
   varying vec3 P,N,E;
   varying float K;
   uniform float mounted;
   float band(float d,float width){return exp(-d*d/(width*width));}
   float grain(vec3 p){
    p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
   }
   void main(){
    vec3 n=normalize(N),v=normalize(E);
    if(dot(n,v)<0.)n=-n;
    float speck=grain(floor(P*604.))-.5;
    float patina=sin(P.y*156.+sin(P.x*57.))*cos(P.z*93.+sin(P.y*82.));
    vec3 r=reflect(-v,n);
    float rim=pow(1.-abs(dot(v,n)),3.);
    float sun=max(0.,dot(n,normalize(vec3(.9,.82,-.39))));
    float sky=max(0.,dot(n,normalize(vec3(-.37,.68,.74))));
    // Two narrow window reflections and warm grazing light on worn fillets.
    float cold=(.94*band(r.x+.27,.197)+.26*band(r.x+.27,.042))*band(r.y-.41,.53)*smoothstep(.05,.79,r.z);
    float warm=(.72*band(abs(r.x)-.81,.114)+.21*band(r.x-.36,.045))*band(r.y-.13,.79);
    float line=.71*band(r.y-.61,.073)+.43*band(r.y+.42,.051)+.42*band(r.y-.87,.04);
    float key=.27+.51*sun+.37*sky;
    vec3 gold=vec3(.98,.7,.34),blue=vec3(.58,.78,.93);
    vec3 bounce=blue*(cold+rim*.32)+gold*(warm+line);
    vec3 c;
    if(K<.5){ // blackened iron
     c=vec3(.095,.115,.108)*(key+speck*.25)+bounce*.273+.046*patina*.31;
    }else if(K<1.5){ // hand-polished bronze
     c=vec3(.619,.418,.215)*(key+speck*.097+patina*.054)+vec3(.965,.823,.594)*bounce*.652;
    }else if(K<2.5){ // rubbed walnut
     float wave=sin(31.*P.y+P.z*38.)+sin(9.*P.y+P.x*22.)*1.7;
     float cut=sin(P.x*581.+P.z*175.+wave*1.9)+.37*sin(849.*length(P.xz)+wave);
     c=vec3(.367,.163,.085)*(key+.093*cut+speck*.15)+bounce*.157;
    }else if(K<3.5){ // bottle-green baize
     // Contact and penumbra stay registered to the grip as the table turns.
     vec2 q=P.xz+vec2(.115,0.);
     float shadow=.62*exp(-dot(q*vec2(10.,17.),q*vec2(10.,17.)))+.185*exp(-dot(P.xz,P.xz)*23.);
     c=(vec3(.036,.187,.147)*(key+.35*speck)+.044*rim)*(1.-shadow*mounted);
    }else{
     c=vec3(.99,.747,.391)*(.52+key*.66+speck*.093)+bounce*.54;
    }
    c*=.72+.28*smoothstep(.0,.073,P.y);
    gl_FragColor=sRGBTransferEOTF(vec4(max(vec3(.0),c),1.));
    #include <colorspace_fragment>
   }`
 })
 const iron=0,brass=1,walnut=2,felt=3,polish=4,tau=Math.PI*2
 const vertex=[],normals=[],stock=[],indices=[]
 function add(geo,mat,at=new T.Matrix4()){
  geo.applyMatrix4(at)
  const start=stock.length
  vertex.push(...geo.attributes.position.array);normals.push(...geo.attributes.normal.array)
  for(let j=0;j<geo.attributes.position.count;j++)stock.push(mat)
  for(const i of geo.index.array)indices.push(start+i)
  geo.dispose()
 }
 function batch(parent,name){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('stock',new T.Float32BufferAttribute(stock,1))
  g.setIndex(indices.slice())
  g.computeBoundingBox()
  const m=new T.Mesh(g,finish);m.name=name;m.userData.burnBlocker=true;parent.add(m)
  vertex.length=normals.length=stock.length=indices.length=0
 }
 function turn(material,profile,n=56){
  add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n),material)
 }
 function bead(y,r,w,m=brass){
  const u=w*.72
  turn(m,[[r-u,y-w],[r+u*.56,y-w],[r+w,y],[r+u*.56,y+w],[r-u,y+w]])
 }
 const radial=(a,r,y)=>new V(r*Math.sin(a),y,r*Math.cos(a))
 const at=(v)=>new T.Matrix4().makeTranslation(v.x,v.y,v.z)
 function curl(a,mat,width,points,steps=14,sides=6){
  const curve=new T.CatmullRomCurve3(points.map(([r,y])=>radial(a,r,y)))
  add(new T.TubeGeometry(curve,steps,width,sides,false),mat)
 }
 // Four pierced scrolls with brass shoes, tiny cast bosses and raised fillets.
 for(let k=0;k<4;k++){
  const a=(k+.5)*tau/4
  const leg=[[.099,.217],[.168,.216],[.229,.191],[.266,.139],[.29,.084],[.333,.074],[.349,.103],[.322,.122],[.31,.109]]
  curl(a,iron,.029,leg,22,9)
  curl(a,brass,.006,[[.097,.249],[.17,.244],[.244,.213],[.284,.16],[.304,.148],[.335,.146]],15)
  curl(a,iron,.014,[[.108,.098],[.166,.105],[.191,.148],[.171,.175],[.158,.16],[.166,.149]])
  curl(a,brass,.009,[[.142,.122],[.212,.082],[.265,.091],[.28,.122]])
  add(new T.SphereGeometry(.04,12,7).scale(1.24,.49,1.24),brass,at(radial(a,.315,.036)))
  add(new T.CylinderGeometry(.035,.043,.027,16),iron,at(radial(a,.315,.05)))
  add(new T.SphereGeometry(.024,10,6),polish,at(radial(a,.235,.199)))
  curl(a,iron,.019,[[.091,.596],[.136,.667],[.239,.702],[.247,.76],[.223,.781]])
  curl(a,brass,.009,[[.132,.663],[.182,.723],[.172,.761],[.146,.748],[.157,.724]])
 }
 turn(iron,[[0,.068],[.059,.068],[.087,.098],[.127,.108],[.136,.129],[.104,.149],[.119,.2],[.136,.226],[.123,.25],[0,.256]])
 bead(.117,.132,.007);bead(.233,.136,.007)
 turn(walnut,[[.138,.244],[.159,.255],[.153,.271],[.106,.284],[.091,.305],[.095,.337],[.127,.368],[.134,.413],[.113,.451],[.09,.474],[.078,.5],[.071,.572],[.083,.608],[.115,.634],[.127,.652],[.101,.68],[.095,.725],[.162,.781],[0,.781]])
 for(let i=0;i<16;i++){
  const a=i*tau/16
  curl(a,i%2?walnut:brass,i%2?.008:.0037,[[.096,.341],[.128,.372],[.135,.409],[.113,.451],[.087,.479]],9,5)
 }
 for(const [y,r,w] of [[.259,.158,.005],[.302,.102,.009],[.325,.095,.005],[.487,.089,.006],[.594,.08,.006],[.649,.126,.009],[.669,.115,.005]])bead(y,r,w)
 turn(iron,[[0,.767],[.176,.751],[.228,.763],[.241,.79],[.29,.814],[.31,.859],[.31,.938],[0,.941]])
 turn(walnut,[[.218,.767],[.26,.772],[.267,.785],[.259,.799],[.318,.829],[.321,.87],[.318,.917],[.342,.927],[.353,.941],[.347,.952],[.26,.954]])
 for(const [y,r,w] of [[.785,.265,.006],[.83,.32,.005],[.912,.319,.005],[.943,.353,.004]])bead(y,r,w)
 for(let i=0;i<40;i++){
  const a=tau*i/40
  if(Math.cos(a)>.64)continue
  add(new T.SphereGeometry(.008,6,4).scale(1,3.21,1),brass,at(radial(a,.321,.871)))
 }
 turn(iron,[[0,.946],[.337,.948],[.335,.962],[0,.962]])
 // Tilt the plaque toward the player and carry its outer corners on a
 // shaped walnut apron. Its inset lettering stays legible after pickup.
 const plaqueTransform=new T.Matrix4().makeRotationX(-.655).setPosition(0,.876,.371)
 function platePart(geo,material,x,y,z){
  add(geo,material,plaqueTransform.clone().multiply(new T.Matrix4().makeTranslation(x,y,z)))
 }
 for(const sign of [-1,1]){
  platePart(new T.BoxGeometry(.035,.074,.151),iron,.193*sign,0,-.084)
  platePart(new T.BoxGeometry(.033,.098,.066),brass,.24*sign,0,-.038)
 }
 platePart(new T.BoxGeometry(.582,.153,.036),walnut,0,0,-.023)
 platePart(new T.BoxGeometry(.566,.134,.01),brass,0,0,-.006)
 for(const s of [-1,1]){
  platePart(new T.BoxGeometry(.556,.003,.005),polish,0,s*.063,-.0002)
  for(const t of [-1,1])platePart(new T.SphereGeometry(.0053,8,4),polish,t*.26,s*.044,.001)
 }
 batch(base,'Watchtower · walnut & bronze')
 turn(brass,[[0,0],[.326,0],[.344,.007],[.344,.016],[.329,.021],[0,.022]])
 turn(iron,[[0,.02],[.322,.02],[.334,.029],[.331,.043],[.318,.048],[0,.048]])
 bead(.038,.332,.0028,polish)
 turn(felt,[[0,.046],[.316,.046],[.315,.054],[0,.054]],72)
 for(const r of [.273,.303])bead(.053,r,.0016,brass)
 for(let k=0;k<48;k++){
  const a=tau*k/48
  add(new T.BoxGeometry(k%4?.0025:.004,.0017,k%4?.009:.018),k%4?brass:polish,
   new T.Matrix4().makeRotationY(a).setPosition(radial(a,.288,.054)))
 }
 batch(disc,'Watchtower · graduated turntable')
 const c=document.createElement('canvas')
 c.width=1280;c.height=280
 const g=c.getContext('2d')
 g.fillStyle='#131c19';g.fillRect(0,0,1280,280)
 g.lineWidth=3;g.strokeStyle='#956e3f';g.strokeRect(14,14,1252,252)
 g.lineWidth=1.85;g.strokeStyle='#d6ae6f';g.strokeRect(22,22,1236,236)
 g.textAlign='center'
 g.font='bold 88px Georgia, "Times New Roman", serif'
 g.fillStyle='#050803';g.fillText('DESIGNED AROUND YOU',642,137,1090)
 g.fillStyle='#ffe1a5';g.fillText('DESIGNED AROUND YOU',640,134,1090)
 g.fillStyle='#82ecc5';g.font='bold 40px monospace';g.fillText('▶  P L A Y   F I L M',640,213)
 g.fillStyle='#c29a5d'
 for(const i of [-1,1]){
  g.fillRect(639+355*i-77,195,154,3);g.save();g.translate(639+453*i,196)
  g.rotate(Math.PI/4);g.fillRect(-7,-7,14,14);g.restore()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const plaque=new T.Mesh(new T.PlaneGeometry(.554,.1212),new T.MeshBasicMaterial({map,toneMapped:false}))
 plaque.name='Designed Around You · film plate';plaque.userData.burnBlocker=true
 plaque.applyMatrix4(plaqueTransform);base.add(plaque)
 base.updateMatrixWorld(true)
 return {base,disc,plaque,mounted,zone:new T.Box3(new V(x-.37,.982,z-.37),new V(x+.37,1.67,z+.37))}
}

const profiles=['Auto','Original','Fine','Ash','Soot','Cinder']
const holdLength=1.35, shotInterval=.14, conversion=1.18
export function makeProjector({scene,camera,whiteScene,whiteCamera,inWhite=()=>false,renderer,
 ending='leader',running=()=>false,fire=()=>null,audio,bus,soundOn=()=>true,say=()=>{},openFilm=()=>{},
 standVisible=()=>true,environment=null,position={x:-4.05,z:11.29,yaw:Math.PI}}){
 const stand=pedestal(scene,position),burns=createBurns(T)
 // The gallery streams the room independently of the handheld prop.
 stand.base.visible=standVisible()
 const gate=projector()
 // The pedestal keeps its own transform. Share only immutable mesh data while
 // the display is visible, so pickup never reparents the animated instrument.
 gate.pose(0,0,0,0)
 const display=gate.body.clone(true)
 display.scale.setScalar(.315);display.position.set(0,.32,0)
 stand.disc.add(display)
 const film=document.createElement('video')
 film.playsInline=true;film.preload='none';film.crossOrigin='anonymous'
 const sound=transport({audio,bus,soundOn,film})
 const rig=new T.Scene(),eye=new T.PerspectiveCamera(52,1,.01,4),held=new T.Group()
 rig.add(held)
 const filmTip=new V(),lastPosition=new V()
 const probe=new T.Raycaster(),tip=new V(),anchor=new V(),testPoint=new V(),aim=new T.Vector2(),zero=new T.Vector2()
 let owned=false,equipped=false,ready=false,action='',start=0,draw=0,style=0,charge=0,
     releaseTime=-10,released=0,ignite=-10,token=0,project,flash,texture
 let owner='',mark=0,lastCamera=null,stride=0,sway=0,delta=0,disposed=false,failed=false
 let pending=false,age=-1,flashed=false,leaderFrame,leaderTexture,entryWhite
 const leaderEnding=ending==='leader'
 const trigger=source=>source==='primary'||source==='right'||source==='key'||source==='pad'
 // A screening holds the motor. Only a real, unbroken trigger hold can
 // carry across its end, and only for the single leader pulse.
 let heldAtEnd=''
 const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false
 // A preview may arm this instance without earning the screening.
 let screened=unlocked()
 ready=screened
 const unsubscribe=onUnlock(()=>{
  // A full screening on the pedestal's film page counts immediately too.
  if(screened)return
  screened=ready=true
  pending=action!=='film'
  globalThis.window?.dispatchEvent?.(new CustomEvent('cineblaster-unlocked'))
 })
 const unwatch=watchFilm(film,{
  playing:()=>equipped&&action==='film',
  onEnd:finish,
  onError:unavailable
 })
 const shots=[]
 // A room can bound the stand against a wall. Apply it equally to E
 // and the plaque, without restricting an already equipped projector.
 const blocked=()=>inWhite()||!standVisible()||camera.position.z>(position.maxZ??Infinity)
 const near=()=>!owned&&!blocked()&&camera.position.distanceToSquared(display.getWorldPosition(testPoint))<2.65**2
 const name=()=>ready&&action!=='film'?'CINEBLASTER 3000':'16mm Projector'
 function pick(ndc){
  if(blocked()||camera.position.distanceToSquared(stand.plaque.getWorldPosition(testPoint))>12)return null
  probe.setFromCamera(ndc||zero,camera)
  if(probe.intersectObject(stand.plaque,false).length)return 'poster'
  return near()&&probe.ray.intersectBox(stand.zone,testPoint)?'take':null
 }
 function equip(){
  if(disposed||!owned||equipped)return false
  equipped=true;draw=seconds();lastCamera=null;sway=0
  if(leaderEnding)prepareLeader()
  burns.prime()
  sound.prime()
  return true
 }
 function take(mode='take'){
  if(mode==='poster'){cancel();openFilm();return true}
  if(disposed||owned)return false
  display.visible=false;stand.mounted.value=0;held.add(gate.body)
  gate.body.rotation.y=Math.PI/2;gate.body.scale.setScalar(.194);gate.body.position.set(0,-.03,0)
  owned=true
  return equip()
 }
 function stop(keepLight=false){
  token++;action='';owner='';charge=0
  if(!keepLight)project?.reset()
  gate.drive.stop()
  if(!film.paused)film.pause()
 }
 function clearLeader(){
  if(!leaderTexture)return
  leaderTexture.dispose();leaderTexture=leaderFrame=null
  project?.releaseScreen()
 }
 function endReveal(){
  heldAtEnd=''
  if(age<0)return
  age=-1;clearLeader()
 }
 function cancel(){
  if(action==='film'&&atStoryEnd(film))pending=true
  stop();sound.cancel();endReveal()
 }
 // Lab preview only. This instance can fire, but the film ledger and
 // unlock event belong exclusively to a real screening. Drop any live
 // trigger first so neither its release nor the leader fires a shot.
 function quickActivate(animate=true){
  if(disposed)return false
  if(!owned)take()
  else if(!equipped)equip()
  if(!equipped)return false
  stop();sound.cancel();endReveal()
  ready=true;pending=animate;releaseTime=-10;released=0
  if(animate)reveal(seconds(),true)
  return true
 }
 function holster(){cancel();equipped=false;shots.length=0}
 function finish(){
  heldAtEnd=leaderEnding&&trigger(owner)?owner:''
  stop(leaderEnding)
  // The transport owns the exact end time. A busy frame must not delay
  // ignition. Screenings in the separate project page still wait for pickup.
  pending=true
  reveal(seconds(),equipped)
 }
 function reveal(now,enabled){
  if(!enabled||document.hidden||action){endReveal();return}
  if(pending){
   ignite=now;pending=false;flashed=false;entryWhite=inWhite()
   age=0;sound.pulse('ignite')
  }
  if(age<0)return
  age=now-ignite
  if(age>=(leaderEnding?2.08:conversion)||entryWhite!==inWhite()){endReveal();return}
  if(age>=1.1)clearLeader()
 }
 // The reticle determines the impact. Pull the visible muzzle in as well,
 // including when a jamb catches only the lower-right edge of the rig.
 const clearance=new T.Raycaster()
 function muzzlePoint(world,cam,reach,distance){
  const dir=new V(tip.x,tip.y,0).unproject(cam).sub(cam.position).normalize()
  clearance.set(cam.position,dir)
  clearance.far=Math.min(reach,distance*.8)
  const stop=firstImpact(world,cam,clearance)
  return dir.multiplyScalar(stop?stop.distance*.8:clearance.far).add(cam.position)
 }
 function seal(now){
  // Only a cosmetic mark. Never click, fire at a puzzle, pass through an
  // artwork, or trigger any of the target/award handlers automatically.
  const cam=entryWhite?whiteCamera:camera
  cam.updateWorldMatrix(true,false)
  probe.setFromCamera(aim,cam)
  const hit=firstImpact(entryWhite?whiteScene:scene,cam,probe)
  const kind=surfaceKind(hit)
  if(kind&&kind!=='canvas'&&hit.distance<=27){
   burns.scar(hit,1,1,kind)
   const from=muzzlePoint(entryWhite?whiteScene:scene,cam,.37,hit.distance)
   if(shots.length>=5)shots.shift()
   shots.push({from,to:hit.point.clone(),time:now,white:entryWhite,style:1,power:reduce?.65:1.28,
    tier:reduce?'tap':'full',solid:true,seed:79})
  }
  sound.pulse('half')
 }
 function unavailable(){
  if(action!=='film')return
  failed=true;cancel()
  say('FILM UNAVAILABLE')
 }
 function play(){
  const id=++token
  action='film'
  film.muted=!soundOn()
  sound.start(gate.drive,true)
  try{
   if(film.getAttribute('src')!==filmURL||film.error||failed){
    film.src=filmURL;failed=false;film.load?.()
   }
   film.play()?.catch(()=>{if(id===token)unavailable()})
  }catch{unavailable()}
 }
 // Explicit hold sources pause on matching release. The transport button
 // latches independently so a long screening does not require holding a key.
 function begin(_ndc=null,source='play'){
  if(!equipped||document.hidden||disposed)return false
  if(action==='film'&&owner==='play'){
   // Let someone take over the last few seconds of latched playback.
   if(trigger(source))owner=source
   else pausePrint()
   return true
  }
  if(heldAtEnd)return false
  if(action)return false
  pending=false;endReveal();aim.copy(zero);owner=source
  if(!ready)play()
  else{action='charge';start=seconds();sound.start(gate.drive,false)}
  return true
 }
 function replay(){
  if(!equipped||disposed||document.hidden)return false
  cancel()
  pending=false;owner='play';releaseTime=-10;released=0
  if(film.readyState)film.currentTime=0
  play()
  return true
 }
 function playback(){
  if(!equipped||document.hidden||action==='charge')return false
  if(action==='film'){pausePrint();return true}
  return ready?replay():begin()
 }
 function cycle(){if(equipped&&ready&&action!=='film')style=(style+1)%names.length}
 function profile(){if(equipped&&ready&&action!=='film')mark=(mark+1)%profiles.length}
 function pausePrint(){
  // Close the current played interval before checking the release. Some
  // media stacks publish its endpoint only once the transport is paused.
  if(!film.paused)film.pause()
  const finished=atStoryEnd(film)
  stop(finished&&leaderEnding)
  if(finished){
   heldAtEnd=''
   pending=true
   reveal(seconds(),equipped)
  }
 }
 function release(source='play'){
  if(heldAtEnd&&source===heldAtEnd){heldAtEnd='';return false}
  if(!action||source!==owner)return false
  if(action==='film'){
   if(source!=='play')pausePrint()
   return false
  }
  const now=seconds(),q=T.MathUtils.clamp((now-start)/holdLength,0,1)
  if(!equipped||!ready||document.hidden||now-releaseTime<shotInterval-1e-9){stop();return false}
  const white=inWhite(),cam=white?whiteCamera:camera
  const tier=q<.33?'tap':q<.98?'half':'full'
  cam.updateWorldMatrix(true,false)
  probe.setFromCamera(zero,cam)
  const wall=firstImpact(white?whiteScene:scene,cam,probe)
  let distance=28
  const hit=white?fire(probe.ray,q,wall?.distance,d=>{distance=d}):null
  const kind=surfaceKind(wall)
  if(!hit&&kind)burns.scar(wall,q,mark,kind)
  stop()
  releaseTime=now;released=q;draw=Math.min(draw,now-.42)
  pose(cam,now)
  sound.pulse(tier,hit)
  const from=muzzlePoint(white?whiteScene:scene,cam,.72,hit?distance:wall?.distance??distance)
  const to=(!hit&&wall?.point)||probe.ray.at(distance,new V())
  if(shots.length>=5)shots.shift()
  shots.push({from,to,time:now,white,tier,style,power:tier==='full'?1.68:tier==='half'?1:.67,
   seed:now*1000,solid:!!kind&&!hit})
  return true
 }
 function pose(cam,now){
  const elapsed=now-releaseTime,k=Math.max(0,1-elapsed*5)*(released<.33?.42:1)
  const ramp=(a,b)=>T.MathUtils.smoothstep(age,a,b)
  const opening=age<0?0:Math.max(0,1-age/conversion)
  const projecting=action==='film'
  const lift=!leaderEnding||reduce?0:ramp(0,.68)*(1-ramp(1.12,1.86))
  charge=action==='charge'?T.MathUtils.clamp((now-start)/holdLength,0,1):0
  const progress=Math.min(1,film.currentTime/storyEnd)
  if(leaderEnding&&age>=0){
   const wind=ramp(.08,1.105)*(1-ramp(1.12,1.28))
   const snap=!flashed?0:Math.exp(-13*(age-1.12))
   gate.pose(wind,k+snap,ramp(.11,1.09),1-ramp(1.12,1.8),reduce?0:lift,ramp(.07,1.22))
  }else gate.pose(projecting?.22:action==='charge'?charge:released*Math.max(0,1-elapsed*3.8),
   k+opening**3,projecting||!ready?0:1-opening,ready&&!projecting?null:progress)
  const aspect=cam.aspect,drawAge=now-draw,r=Math.min(1,aspect*1.26)
  if(eye.aspect!==aspect){eye.aspect=aspect;eye.updateProjectionMatrix()}
  held.position.set(.25*Math.min(1,aspect),-.176,-.495+.055*k)
  held.rotation.set(.19+.21*k,.34*Math.min(1,aspect),-.12)
  const walk=reduce?0:sway*(action?.24:1)
  held.rotation.z+=.0075*walk*Math.sin(stride-.52)
  held.rotation.x+=.003*walk*Math.cos(2*stride)
  held.scale.setScalar(.84*r)
  held.rotation.z+=lift*.125
  held.rotation.y+=lift*.11
  gate.meter.getWorldPosition(anchor)
  const right=Math.min(.78,.95-.21*r/aspect)
  held.position.x+=-anchor.z*.488*aspect*right-anchor.x
  held.position.x+=.0041*walk*Math.sin(stride)
  held.position.y+=.0029*walk*Math.sin(2*stride-.68)
  held.position.y+=anchor.z*.488*.705-anchor.y+.018-.25*Math.max(0,1-drawAge*3)**2
  held.rotation.z-=.44*Math.max(0,1-drawAge*2)**2
  held.position.y+=r*(.041*lift+(leaderEnding&&!reduce&&flashed&&age>=1.12?.014*Math.exp(-13*(age-1.12)):0))
  held.position.x-=r*.026*lift
  gate.lens.localToWorld(tip.set(leaderEnding&&age>=0?.78:1.04+.44*Math.max(0,1-aspect),0,0)).project(eye)
  gate.lens.localToWorld(filmTip.set(.58,0,0)).project(eye)
 }
 function tick(dt,time,enabled=true){
  if(disposed)return
  const now=seconds()
  burns.cool(now)
  stand.base.visible=standVisible()
  if(!owned){
   if(stand.base.visible){
    // Start the small, frame-budgeted batches on entering the archive.
    // J can go straight to the leader, with no preceding film playback.
    if(leaderEnding)prepareLeader()
    stand.disc.rotation.y+=dt*.46
    gate.light(environment,display)
   }
   return
  }
  if(!equipped)return
  if((document.hidden||!enabled)&&action)cancel()
  const white=inWhite(),cam=white?whiteCamera:camera
  delta=Math.min(.1,Math.max(0,dt))
  const dx=cam.position.x-lastPosition.x,dz=cam.position.z-lastPosition.z,d=Math.hypot(dx,dz)
  const speed=cam===lastCamera&&d<.62?d/Math.max(.001,delta):0
  lastPosition.copy(cam.position);lastCamera=cam
  stride+=delta*speed*(running()?1.91:2.46)
  sway+=(Math.min(1.29,speed/2.75)-sway)*(1-Math.exp(-delta*11))
  if(action==='film'&&!screened)atStoryEnd(film)
  reveal(now,enabled)
  sound.update(cam,white)
  while(shots.length&&now-shots[0].time>=1.45)shots.shift()
  const pulse=!!heldAtEnd&&!flashed&&age>=1.12
  if(pulse)flashed=true
  pose(cam,now)
  gate.light(environment,gate.body,cam)
  if(pulse)seal(now)
 }
 function render(){
  if(!equipped||document.hidden)return
  const white=inWhite(),cam=white?whiteCamera:camera,world=white?whiteScene:scene
  const prior=renderer.getRenderTarget(),clear=renderer.autoClear
  try{
   renderer.setRenderTarget(null);renderer.autoClear=false
   const ending=leaderEnding&&age>=0&&age<1.1
   if(ending||action==='film'&&film.readyState>=2&&!film.paused){
    if(!project){
     texture=new T.VideoTexture(film);texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter
     project=optics(texture,matchMedia('(pointer:coarse)').matches,storyEnd,reduce)
    }
    if(ending){
     if(!leaderFrame){
      leaderFrame=leader()
      leaderTexture=new T.CanvasTexture(leaderFrame.sheet)
      leaderTexture.colorSpace=T.SRGBColorSpace
     }
     if(leaderFrame.paint(age))leaderTexture.needsUpdate=true
    }
    project.render(renderer,world,cam,filmTip,aim,ending?leaderTexture:null,delta)
    if(project.lamp.y>0)gate.prime(project.lamp.y)
   }else project?.reset()
   if(shots.length||charge>0||leaderEnding&&age>=0){
    if(!flash)flash=createBeamPass(T,drawIgnition)
    flash(renderer,cam,tip,aim,shots,owner==='primary'&&seconds()-start<=.15?0:charge,seconds(),white,leaderEnding?age:-1,reduce)
   }
   renderer.clearDepth()
   renderer.render(rig,eye)
  }finally{renderer.setRenderTarget(prior);renderer.autoClear=clear}
 }
 return {tick,render,pick,take,equip,quickActivate,holster,begin,release,replay,playback,cancel,cycle,profile,
  get near(){return near()},get title(){return name()},get burn(){return profiles[mark]},
  get charge(){return charge},get latched(){return action==='film'&&owner==='play'},
  dispose(){
   if(disposed)return
   disposed=true;equipped=false;unwatch();unsubscribe();cancel();burns.clear();shots.length=0
   flash?.dispose();sound.dispose()
   stand.base.removeFromParent()
   const resources=new Set()
   stand.base.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);if(o.material.map)resources.add(o.material.map)}})
   for(const r of resources)r.dispose()
   project?.dispose();texture?.dispose();film.removeAttribute('src');film.load()
  },
  get revealing(){return age>=0},
  get markCount(){return burns.count},
  get owned(){return owned},get equipped(){return equipped},get ready(){return ready},
  get active(){return !!action},get projecting(){return action==='film'},
  get name(){
   if(action==='film')return owner==='play'?'PAUSE':'PROJECTING'
   return ready?names[style]:film.currentTime>0?'RESUME':'PROJECT'
  }}
}
