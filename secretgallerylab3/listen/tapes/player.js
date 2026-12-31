'use strict';
const $=id=>document.getElementById(id);
const copies=[
 ['Clean','Warm body, no added hiss','#63f2b0'],
 ['Light','Leaner body, fine tape hiss','#8fdbd2'],
 ['Worn','Rounded highs, gentle flutter','#f1c588'],
 ['Warped','Slow pitch bends, trailing echoes','#c4b5fa'],
 ['Frayed','Mono piano, grit and dropouts','#ffa088']
];
const controls=copies.map(([name,detail,tint],i)=>{
 const row=document.createElement('button');
 row.className='track';row.type='button';row.style.setProperty('--swatch',tint);
 row.setAttribute('aria-keyshortcuts',String(i+1));
 row.innerHTML='<span class="num">0'+(i+1)+'</span><span><strong>'+name+'</strong><small>'+detail+'</small></span><span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
 row.addEventListener('click',()=>select(i));$('choices').append(row);return row
});
const D=Studio.duration,seek=$('seek'),bars=$('bars'),ctx=bars.getContext('2d');
const prefersStill=matchMedia('(prefers-reduced-motion: reduce)');
const reels=document.querySelectorAll('.reel');
const prints=Array(5).fill(null);
let queued=-1,selected=0,playing=false,looping=true,matched=true,failed=false,seeking=false;
let pos=0,anchor=0,audio=null,active=null,frame=0,loading='Tapes 1/5',meter=[],lastMeter=0;
function time(t){return '0:'+String(Math.floor(t)).padStart(2,'0')}
function tell(){
 const msg=failed?'Tap to retry':queued>=0?'Loading '+copies[queued][0]:loading||(!active&&playing?'Starting…':playing?'Playing':pos===0?'Ready':'Paused');
 if($('status').textContent!==msg)$('status').textContent=msg
}
function selection(){
 controls.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===selected)));
 const [name,,color]=copies[selected];
 document.documentElement.style.setProperty('--tint',color);
 $('printed').textContent=name.toUpperCase()+'  /  TAPE';$('tapeId').textContent='0'+(selected+1);
 $('download').disabled=!prints[selected];
 $('download').setAttribute('aria-label','Download '+name+' tape as WAV');
 meter=controls[selected].querySelectorAll('i');
 update(pos)
}
function draw(t){
 const w=bars.width,h=bars.height,bins=prints[selected]?.envelope;
 ctx.clearRect(0,0,w,h);
 const count=Math.min(276,Math.round(bars.clientWidth/2.5)),width=w/count;
 const max=bins?Math.max(...bins):1;
 for(let k=0;k<count;k++){
   const a=k/count;
   let amplitude=.012;
   if(bins){
     let power=0;
     for(let j=Math.floor(k*bins.length/count);j<(k+1)*bins.length/count;j++)power=Math.max(power,bins[j]);
     amplitude=Math.pow(power/max,.42)
   }
   const height=Math.max(2,h*amplitude*.93);
   ctx.fillStyle=a<=t/D?copies[selected][2]:'#658c7b';
   ctx.fillRect(k*width,(h-height)/2,width*.64,height)
 }
}
function update(t){
 pos=t;
 const frac=Math.max(0,Math.min(1,t/D));
 $('now').textContent=time(t);$('wave').style.setProperty('--position',(frac*100)+'%');
 if(!seeking)seek.value=t;
 seek.setAttribute('aria-valuetext',time(t)+' of 0:29');
 draw(t);
 if(!prefersStill.matches){
   reels[0].style.setProperty('--angle',(-2260*frac*(.8+.2*frac))+'deg');
   reels[1].style.setProperty('--angle',(-2260*frac*(1.2-.2*frac))+'deg');
   $('supply').setAttribute('r',Math.sqrt(12100-6920*frac));$('takeup').setAttribute('r',Math.sqrt(5180+6920*frac));
   const trace=prints[selected]?.meters;
   meter.forEach((b,j)=>{
     let sum=0;
     if(active&&trace)sum=(trace[Math.floor(t*100)+j-2]||0)/15;
     b.style.height=(active?Math.min(23,3+sum*1.4):[3,9,16,7,3][j])+'px'
   })
 }
}
function fit(){
 const dpr=Math.min(devicePixelRatio||1,2);
 bars.width=Math.round(bars.clientWidth*dpr);bars.height=Math.round(bars.clientHeight*dpr);
 draw(pos)
}
window.addEventListener('resize',fit);
function clock(){
 if(!active)return pos;
 const t=audio.currentTime-anchor;
 return looping?(t%D+D)%D:Math.max(0,Math.min(t,D))
}
function tick(){
 frame=0;
 if(!active||seeking)return;
 const t=clock();
 if(!looping&&t>=D){pauseAt(0);return}
 if(audio.currentTime-lastMeter>.032||t<pos){lastMeter=audio.currentTime;update(t)}
 frame=requestAnimationFrame(tick)
}
function level(i){return matched?prints[i].level:1}
function ramp(g,value,t,dt){
 const p=g.gain;
 if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);
 else {const now=p.value;p.cancelScheduledValues(t);p.setValueAtTime(now,t)}
 p.linearRampToValueAtTime(value,t+dt)
}
function retire(dt){
 const old=active;if(!old)return;active=null;
 const t=audio.currentTime;
 ramp(old.gain,0,t,dt);old.node.stop(t+dt+.002)
}
function launch(t){
 if(!playing||!prints[selected]||!audio||seeking)return;
 if(t>=D)t=0;
 const i=selected,now=audio.currentTime,node=audio.createBufferSource(),gain=audio.createGain();
 const dt=active ? .036 : .009;
 retire(dt);
 node.buffer=prints[i].buffer;node.loop=looping;node.loopStart=0;node.loopEnd=D;
 node.connect(gain).connect(audio.destination);
 gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level(i),now+dt);
 node.onended=()=>{node.disconnect();gain.disconnect();if(active?.node===node)pauseAt(0)};
 anchor=now-t;active={node,gain,i};
 node.start(now,t);
 if(!frame)frame=requestAnimationFrame(tick);
 update(t);tell()
}
function state(value){
 playing=value;$('play').setAttribute('aria-pressed',String(value));$('play').setAttribute('aria-label',value?'Pause':'Play');tell()
}
function pauseAt(t){
 retire(.012);cancelAnimationFrame(frame);frame=0;
 if(queued>=0){
   selected=queued;controls[queued].removeAttribute('aria-busy');queued=-1;selection()
 }
 update(t);state(false)
}
function start(){
 try{
   if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
   if(audio.state!=='running')audio.resume().catch(()=>{pauseAt(pos);$('status').textContent='Tap play'});
   state(true);
   if(prints[selected])launch(pos)
 }catch{pauseAt(pos);$('status').textContent='Audio unavailable'}
}
function toggle(){
 if(failed)return location.reload();
 if(playing)pauseAt(clock());else start()
}
function select(i){
 if(failed)return location.reload();
 // Keep the current tape audible until its replacement is ready.
 if(queued>=0){controls[queued].removeAttribute('aria-busy');queued=-1}
 if(active&&playing&&!prints[i]){
   queued=i;controls[i].setAttribute('aria-busy','true');tell();return
 }
 const t=clock();selected=i;selection();tell();
 if(!playing)start();
 else if(!prints[i]){retire(.02);update(t)}
 else if(active?.i!==i)launch(t)
}
function seekTo(t){
 if(playing&&prints[selected])launch(t);
 else update(t)
}
$('play').onclick=toggle;$('cassette').onclick=toggle;
$('restart').onclick=()=>{seekTo(0);if(!playing)start()};
$('loop').onclick=()=>{
 const t=clock();looping=!looping;$('loop').setAttribute('aria-pressed',String(looping));
 if(active)active.node.loop=looping;
 if(!looping&&t===D)pauseAt(0)
};
$('match').onclick=()=>{
 matched=!matched;$('match').setAttribute('aria-checked',String(matched));
 if(active)ramp(active.gain,level(active.i),audio.currentTime,.05)
};
seek.addEventListener('input',()=>{
 if(!seeking){seeking=true;retire(.012)}
 update(seek.valueAsNumber)
});
function finishSeek(){if(seeking){seeking=false;seekTo(seek.valueAsNumber)}}
for(const ev of ['change','blur','pointercancel','pointerup'])seek.addEventListener(ev,finishSeek);
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.repeat)return;
 if(/^[1-5]$/.test(e.key)){e.preventDefault();select(Number(e.key)-1)}
 else if(e.code==='Space'){e.preventDefault();toggle()}
});
window.addEventListener('pagehide',()=>{if(playing)pauseAt(clock())});
$('download').onclick=()=>{
 const p=prints[selected];if(!p)return;
 // A 16-bit PCM copy of the chosen print, before playback level matching.
 const frames=Studio.length,bytes=frames*4,data=new DataView(new ArrayBuffer(44+bytes));
 const str=(at,x)=>[...x].forEach((c,j)=>data.setUint8(at+j,c.charCodeAt(0)));
 const int=(at,n)=>data.setUint32(at,n,true);
 str(0,'RIFF');int(4,36+bytes);str(8,'WAVEfmt ');int(16,16);
 data.setUint16(20,1,true);data.setUint16(22,2,true);
 int(24,Studio.rate);int(28,Studio.rate*4);data.setUint16(32,4,true);data.setUint16(34,16,true);
 str(36,'data');int(40,bytes);
 for(let c=0;c<2;c++){
   const samples=p.buffer.getChannelData(c);
   for(let j=0;j<frames;j++)data.setInt16(44+j*4+2*c,Math.max(-32768,Math.min(32767,Math.round(samples[j]*32768))),true)
 }
 const url=URL.createObjectURL(new Blob([data],{type:'audio/wav'})),a=document.createElement('a');
 a.href=url;a.download='Night-Service-'+p.name+'.wav';document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000)
};
async function prepare(){
 try{
   const decoder=Studio.decoder();
   let master=null,done=0;
   const pending=new Set(prints.map((_,i)=>i));
   async function loadNext(one=false){
    while(pending.size){
     const i=pending.has(queued)?queued:pending.has(selected)?selected:pending.values().next().value;
     pending.delete(i);
     let p;
     try{
       if(!master)p=await Studio.loadPrint(i,decoder);
     }catch{ /* Rebuild from the original piano samples below. */ }
     if(!p){
       if(!master)master=Studio.capture(frac=>{loading='Piano '+Math.round(frac*100)+'%';tell()});
       p=await Studio.record(await master,Studio.order[i])
     }
     prints[i]=p;done++;
     loading='Tapes '+Math.min(done+1,5)+'/5';tell();
     // Provisional matches measured on this score. Re-measure on this
     // device when all five are ready, including platform DSP differences.
     p.level=[1,.9643,.9105,.9234,.7859][i];
     if(i===queued)select(i);
     else if(i===selected){
       $('download').disabled=false;update(pos);
       if(playing&&!active)launch(pos)
     }
     if(one)return
    }
   }
   // Give the first tape all available bandwidth. Cap the number of
   // concurrent decoders at two and any offline rendering at one on fallback.
   await loadNext(true);
   if(master)await loadNext();
   else await Promise.all([loadNext(),loadNext()]);
   Studio.match(prints);
   if(active&&matched)ramp(active.gain,level(active.i),audio.currentTime,.13);
   loading='';tell()
 }catch(err){console.warn('Tape preparation failed',err);failed=true;pauseAt(0);tell()}
}
fit();selection();prepare();
