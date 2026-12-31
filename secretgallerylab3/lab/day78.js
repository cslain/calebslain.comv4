// The poster loop and its old completion key are deliberately separate from
// the film. Both the projector and the in-gallery film player use this cut.
export const filmURL='/calebslain.comv4/secretgallerylab3/media/films/designed-around-you-full.mp4'
// A build owns its screening. Never invalidate a different release or
// look at the visitor's query string to decide which unlock to read.
export const projectorBuild='lab101'
const key='cs_projector_day_full_v2:'+projectorBuild
// PTS 2006004 at 24 kHz. Final story frame 2003, black 2004–2039,
// title at 2040. Credits are optional and remain available to watch.
export const storyEnd=2004*1001/24000
const duration=98.890458, edge=.12
const audience=new Set()
let complete=false
export function unlocked(){
 if(complete)return true
 try{return !globalThis.__walkFresh && localStorage.getItem(key)==='1'}catch{return false}
}
function grant(){
 if(complete)return
 complete=true
 if(!globalThis.__walkFresh)try{localStorage.setItem(key,'1')}catch{}
 for(const listener of audience)listener()
}
export function onUnlock(listener){
 audience.add(listener)
 return ()=>audience.delete(listener)
}
globalThis.addEventListener?.('storage',e=>{
 if(!globalThis.__walkFresh&&e.key===key&&e.newValue==='1')grant()
})

// Only the continuous portion from the opening frame counts. HTMLMediaElement
// reports actual played intervals, excluding seeks, load stalls and pauses.
function covered(video){
 let end=0
 const runs=video.played
 for(let i=0;i<runs.length;i++){
  if(runs.start(i)>end+.045)break
  end=Math.max(end,runs.end(i))
 }
 return end
}
function validPrint(video){
 return video.getAttribute('src')===filmURL&&Number.isFinite(video.duration)&&
        Math.abs(video.duration-duration)<=.2
}
// Called synchronously on release too. A quick lift can land between two
// timeupdate events or before the next animation frame on a busy device.
export function atStoryEnd(video){
 if(document.hidden||video.seeking||!(video.currentTime>=storyEnd)||!validPrint(video))return false
 if(unlocked())return true
 // Permit only sub-frame rounding in played, never in the leading clock.
 if(covered(video)<storyEnd-.001)return false
 grant()
 return true
}
export function watchFilm(video,{onEnd=()=>{},onError=()=>{},playing=()=>true}={}){
 const events=new AbortController(),opts={signal:events.signal}
 let done=false
 const pause=()=>{if(document.hidden&&!video.paused)video.pause()}
 const limit=()=>{
  if(unlocked())return
  const through=covered(video)
  if(video.currentTime>through+edge)video.currentTime=through
 }
 const rate=()=>{if(!unlocked()&&video.playbackRate!==1)video.playbackRate=1}
 function ended(){
  if(!video.ended||video.seeking||done||!playing()||document.hidden)return
  if(!validPrint(video)){onError();return}
  const first=!unlocked()
  if(!atStoryEnd(video)){
   video.currentTime=covered(video)
   onError()
   return
  }
  done=true
  onEnd(first)
 }
 const check=()=>{if(!done&&playing())atStoryEnd(video)}
 video.addEventListener('timeupdate',check,opts)
 video.addEventListener('pause',check,opts)
 video.disablePictureInPicture=true
 video.disableRemotePlayback=true
 video.addEventListener('seeking',limit,opts)
 video.addEventListener('ratechange',rate,opts)
 video.addEventListener('playing',()=>{
  done=false;pause()
  // The gallery tracks a discovery separately from a full screening.
  if(!document.hidden&&playing()&&validPrint(video))
   globalThis.window?.dispatchEvent?.(new Event('gallery-day-playing'))
 },opts)
 video.addEventListener('ended',ended,opts)
 video.addEventListener('error',onError,opts)
 document.addEventListener('visibilitychange',pause,opts)
 return ()=>{check();events.abort()}
}
