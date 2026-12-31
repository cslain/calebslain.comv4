// The gallery owns the context, master compressor and mute. Keep its original trim.
import {speaker} from './speaker.js?v=94'
const level=.29
const sounds=['ignition','shutter','pin','storm','ember','rainbow']
export function transport({audio,bus,soundOn,film}){
 let audioCtx,shotGain,sound,generation=0,muted=false,disposed=false
 const bank=Object.create(null),voices=new Set(),controller=new AbortController()
 const fx=name=>bank[name]??=(async()=>{
  const ctx=audioCtx,url=new URL(name+'.mp3',import.meta.url)
  const r=await fetch(url,{signal:controller.signal})
  if(!r.ok)throw Error(name+' HTTP '+r.status)
  return ctx.decodeAudioData(await r.arrayBuffer())
 })().catch(error=>{
  delete bank[name]
  if(!disposed)console.warn('Cineblaster sample unavailable',name,error)
  return null
 })
 function connect(){
  if(disposed||!soundOn())return false
  const ctx=audio?.()
  if(!ctx)return false
  if(!audioCtx){
   audioCtx=ctx
   shotGain=ctx.createGain()
   shotGain.gain.value=level
   shotGain.connect(bus?.()||ctx.destination)
  }
  if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume()?.catch(()=>{})
  sync()
  return true
 }
 function sync(){
  const off=!soundOn()
  film.muted=off
  if(off!==muted&&shotGain)shotGain.gain.setTargetAtTime(off?0:level,audioCtx.currentTime,.015)
  muted=off
 }
 function prime(){
  try{
   if(!connect())return false
   for(const name of sounds)fx(name)
   return true
  }catch(error){console.warn('Cineblaster audio unavailable',error);return false}
 }
 function start(drive,projecting){
  if(disposed)return
  try{
   if(prime()){
    if(projecting&&!sound)sound=speaker(audioCtx,shotGain,film)
    if(projecting)film.volume=1
    drive.start(audioCtx,projecting?sound.motor:shotGain,projecting,film)
    return
   }
  }catch(error){console.warn('Cineblaster audio fallback',error)}
  if(projecting)film.volume=Math.min(1,level*1.65)
  drive.start(undefined,undefined,projecting,film)
 }
 function play(node,when){
  node.onended=()=>{voices.delete(node);node.disconnect()}
  node.start(when)
  voices.add(node)
 }
 async function pulse(tier,hit){
  const id=++generation
  const current=()=>!disposed&&id===generation&&soundOn()&&!document.hidden
  try{
   if(!prime())return
   const selected=await fx(tier==='ignite'?'ignition':tier==='tap'?'pin':tier==='full'?'storm':'shutter')
   if(!current())return
   const source=audioCtx.createBufferSource()
   if(selected)source.buffer=selected
   source.playbackRate.value=.982+.036*Math.random()
   const now=audioCtx.currentTime
   if(hit==='rainbow'){
    // Duck only this shot. A subsequent shot never shares this envelope.
    const beam=audioCtx.createGain()
    const floor=tier==='full'?.42:tier==='tap'?.84:.54
    beam.gain.setValueAtTime(1,now)
    beam.gain.setTargetAtTime(floor,now+.046,.112)
    source.connect(beam);beam.connect(shotGain)
    const sizzle=await fx('ember')
    if(!current())return
    if(sizzle){
     const ember=audioCtx.createBufferSource(),heat=audioCtx.createGain()
     ember.buffer=sizzle
     ember.playbackRate.value=.91
     heat.gain.setValueAtTime(0,now+.025)
     heat.gain.linearRampToValueAtTime(tier==='tap'?.85:1.25,now+.044)
     heat.gain.setTargetAtTime(0,now+.14,.095)
     ember.connect(heat);heat.connect(shotGain)
     play(ember,now+.025)
    }
    for(const [hz,amp,delay,length] of [[1320,.043,.11,2.05],[1760,.027,.155,1.74],[2640,.012,.21,1.16]]){
     const ring=audioCtx.createOscillator(),env=audioCtx.createGain(),t=now+delay
     ring.frequency.setValueAtTime(hz*1.006,t)
     ring.frequency.exponentialRampToValueAtTime(hz,t+.24)
     ring.frequency.exponentialRampToValueAtTime(hz*.992,t+length)
     env.gain.setValueAtTime(0,t)
     env.gain.linearRampToValueAtTime(amp,t+.048)
     env.gain.exponentialRampToValueAtTime(.00005,t+length)
     ring.connect(env);env.connect(shotGain)
     play(ring,t);ring.stop(t+length)
    }
   }else source.connect(shotGain)
   if(selected)play(source,now)
   if(hit==='rainbow'||hit==='normal'||hit===true){
    const impact=await fx(hit==='rainbow'?'rainbow':'ember')
    if(!impact||!current())return
    const zap=audioCtx.createBufferSource()
    zap.buffer=impact
    zap.playbackRate.value=hit==='rainbow'?1:.965+.069*Math.random()
    const effect=audioCtx.createGain()
    effect.gain.value=hit==='rainbow'?1.26:1
    zap.connect(effect);effect.connect(shotGain)
    play(zap,now+(hit==='rainbow'?.083:.012))
   }
  }catch(error){if(!disposed)console.warn('Cineblaster sound failed',tier,error)}
 }
 function dispose(){
  if(disposed)return
  disposed=true;generation++;controller.abort()
  for(const node of voices){
   node.onended=null
   try{node.stop()}catch{}
   node.disconnect()
  }
  voices.clear()
  for(const name of sounds)delete bank[name]
  sound?.dispose();shotGain?.disconnect()
  sound=shotGain=audioCtx=null
 }
 return {prime,start,pulse,dispose,update(cam,white){
  sync()
  if(!film.paused&&sound)sound.update(cam,white)
 },cancel(){generation++}}
}
