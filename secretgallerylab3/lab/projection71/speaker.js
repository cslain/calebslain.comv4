// More delay briefly pulls the pitch down as the transport catches. Keep
// the film clock untouched and settle to zero delay before the first image.
const pickup=[[0,0],[.21,2.35],[.406,1.03],[.596,2.04],[.78,1.01],[.914,1.41],[1.34,0]]
function openingWow(ctx,film){
 const node=ctx.createDelay(.01),delay=node.delayTime
 const end=pickup[pickup.length-1][0]
 let until=-1
 function stop(){
  const now=ctx.currentTime
  if(now>=until)return
  delay.cancelScheduledValues(now)
  delay.setTargetAtTime(0,now,.006)
  until=-1
 }
 function start(){
  const pos=film.currentTime,now=ctx.currentTime
  if(film.paused||film.seeking||!(pos>=0&&pos<end)){stop();return}
  // Schedule on the audio thread, even when drawing the projection is slow.
  // Each resume starts at the matching point on the curve.
  delay.cancelScheduledValues(now)
  until=now+end-pos
  for(let i=1;i<pickup.length;i++){
   const [a,x]=pickup[i-1],[b,y]=pickup[i]
   if(b<=pos)continue
   const at=t=>{
    const u=(t-a)/(b-a)
    return (x+(y-x)*u*u*(3-2*u))*.001
   }
   if(a<=pos)delay.setValueAtTime(at(pos),now)
   for(let j=1;j<=20;j++){
    const t=j===20?b:a+(b-a)*j/20
    if(t>pos)delay.linearRampToValueAtTime(at(t),now+(t-pos))
   }
  }
 }
 const events=['pause','waiting','seeking','emptied']
 film.addEventListener?.('playing',start)
 for(const key of events)film.addEventListener?.(key,stop)
 return {node,dispose(){
  film.removeEventListener?.('playing',start)
  for(const key of events)film.removeEventListener?.(key,stop)
  stop();node.disconnect()
 }}
}

// The listener stays at the origin. All sound positions are in head space.
export function speaker(ctx,out,film){
 const gain=v=>{const g=ctx.createGain();g.gain.value=v;return g}
 const tone=(type,f,q,db=0)=>{
  const b=ctx.createBiquadFilter()
  b.type=type;b.frequency.value=f;b.Q.value=q;b.gain.value=db;return b
 }
 const mono=gain(1.85),motor=gain(.82),box=gain(1)
 mono.channelCount=1;mono.channelCountMode='explicit'
 const coil=ctx.createWaveShaper()
 coil.curve=Float32Array.from({length:1025},(_,i)=>.79*Math.tanh(1.7*(i/512-1)))
 mono.connect(tone('highpass',330,.79)).connect(tone('peaking',1480,1.3,3.4))
  .connect(coil).connect(tone('lowpass',3800,.75)).connect(box)
 motor.connect(box)
 const direct=ctx.createPanner()
 direct.panningModel='HRTF';direct.refDistance=.85
 direct.setPosition(.33,-.22,-.43)
 box.connect(direct).connect(out)
 // A short, filtered reflection from the nearest side walls.
 const returns=[-1,1].map(side=>{
  const delay=ctx.createDelay(.19),pan=ctx.createStereoPanner(),level=gain(.09)
  delay.delayTime.value=.03
  box.connect(delay).connect(tone('lowpass',2500,.6)).connect(level).connect(pan).connect(out)
  return {delay,pan,level,side}
 })
 const tails=[]
 function tail(seconds,pre){
  const c=ctx.createConvolver(),sr=ctx.sampleRate,ir=ctx.createBuffer(2,Math.ceil(sr*seconds),sr)
  let seed=71
  for(let side=0;side<2;side++){
   const a=ir.getChannelData(side)
   let damp=0
   for(let i=Math.floor(pre*sr);i<a.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    damp+=.38*(seed/2147483648-1-damp)
    const t=i/sr-pre
    a[i]=damp*Math.min(1,t*55)*Math.exp(-6.91*t/seconds)
   }
  }
  c.buffer=ir
  tails.push(c)
  const send=gain(0)
  box.connect(send).connect(c).connect(out)
  return send.gain
 }
 const gallery=tail(1.04,.026),cistern=tail(2.95,.061)
 const source=film?ctx.createMediaElementSource(film):null
 const wow=source&&openingWow(ctx,film)
 if(source)source.connect(wow.node).connect(mono)
 let last=-1
 function update(cam,inWhite){
  const time=ctx.currentTime
  if(time-last<.033)return
  last=time
  // Bring the Waterworks camera back to the chamber-local acoustic coordinates.
  const {x}=cam.position,z=inWhite?cam.position.z+26.73:cam.position.z
  const blend=inWhite?Math.max(0,Math.min(1,(15.1-z)/5)):0
  const set=(param,val)=>param.setTargetAtTime(val,time,.075)
  set(gallery,.235*(1-blend));set(cistern,.45*blend)
  for(const {side,delay,level,pan} of returns){
   const distance=Math.max(.3,inWhite?(z>15?6.1:z>11.2?1.95:13)-side*x:(z<-12?1.55:6.05)-side*x)
   set(delay.delayTime,Math.min(.145,.006+2*distance/343))
   set(level.gain,.24/(1+.16*distance))
   set(pan.pan,side*.84*Math.cos(cam.rotation.y))
  }
 }
 function dispose(){
  source?.disconnect();wow?.dispose()
  mono.disconnect();motor.disconnect();box.disconnect();direct.disconnect()
  for(const {pan} of returns)pan.disconnect()
  for(const c of tails)c.disconnect()
 }
 return {update,motor,mono,dispose}
}
