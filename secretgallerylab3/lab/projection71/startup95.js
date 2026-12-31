// One mechanical cue sheet, in seconds of the actual print. The lamp draws
// the current and the claw follows it. No timers tied to a key or to loading.
const step=(t,a,b)=>{
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
 return u*u*(3-2*u)
}
export const firstStrike=t=>step(t,.05,.145)*(1-step(t,.20,.33))
export const secondStrike=t=>step(t,.32,.50)*(1-step(t,.58,.745))
export const continuous=t=>step(t,.704,1.145)

// 20 frames in one revolution of the existing clatter sample. The two
// catches get progressively further, coast almost to rest, then find speed.
// End on the original 24 fps and running level well before first picture.
const hz=100,run=1.2,level=.111
export const startupEnd=1.35
const knots=[{t:0,rate:0,gain:0,frames:0}]
for(let i=1;i<=startupEnd*hz;i++){
 const t=i/hz,a=firstStrike(t),b=secondStrike(t),c=continuous(t)
 const strain=.035*Math.sin(56*t)+.016*Math.sin(83*t)
 const dragging=step(t,.025,.09)*(.065+.056*step(t,.32,.50))
 const rate=(dragging+.54*a+.82*b)*(1-c)*(1+strain)+run*c
 const gain=(.018*step(t,.025,.09)+.137*a+.150*b)*(1-c)+
  c*(level+.033*(1-step(t,1.08,startupEnd)))
 const prior=knots[i-1],frames=prior.frames+10*(rate+prior.rate)/hz
 knots.push({t,rate,gain,frames})
}
// Integrate the same linear ramps scheduled on the audio thread. The reel
// angle stays continuous even if the host skips a draw or restarts mid-cue.
export function travel(t){
 if(t>=startupEnd)return knots.at(-1).frames+24*(t-startupEnd)
 const i=Math.min(knots.length-2,Math.floor(Math.max(0,t)*hz))
 const a=knots[i],b=knots[i+1],dt=t-a.t
 return a.frames+20*dt*(a.rate+.5*(b.rate-a.rate)*dt*hz)
}
export function driveAt(t,k){
 if(t>=startupEnd)return knots.at(-1)[k]
 const i=Math.min(knots.length-2,Math.floor(Math.max(0,t)*hz))
 return knots[i][k]+(knots[i+1][k]-knots[i][k])*(t*hz-i)
}
export function crank(source,volume,at,pos){
 const rate=source.playbackRate
 rate.setValueAtTime(driveAt(pos,'rate'),at)
 volume.setValueAtTime(0,at)
 // A resume fades in at the current point, never a new cold start.
 const join=Math.min(startupEnd,pos+.015)
 if(pos>0)volume.linearRampToValueAtTime(driveAt(join,'gain'),at+(join-pos))
 for(const k of knots){
  if(k.t<=pos)continue
  rate.linearRampToValueAtTime(k.rate,at+(k.t-pos))
  if(!pos||k.t>join)volume.linearRampToValueAtTime(k.gain,at+(k.t-pos))
 }
}
