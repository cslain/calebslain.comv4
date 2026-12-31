'use strict';
// Keep each ambience label with its own room when changing display order.
const rooms=[
 ['carriage','Traincar','Wood & track rhythm','Rail rhythm'],
 ['peabody-library','Peabody Library','Whispers in the stacks','Whispers'],
 ['grand-central','Grand Central','Footsteps in the concourse','Station crowd'],
 ['beach','Beach','Distant ocean swells','Ocean & gulls'],
 ['ice-shelf','Ice Shelf','Singing lake ice','Singing ice'],
 ['subway','Subway Station','Tile & distant voices','Distant voices'],
 ['inchindown','Inchindown','Long tank echoes','Tank delay'],
 ['glass-choir','Glass Choir','Airy harmonics','Glass harmonics'],
 ['event-horizon','Event Horizon','Low, shifting drone','Low drone'],
 ['wire-room','Wires','Strings & cave echoes','Cave delay']
];
const tapes=[
 ['Clean','Warm body, soft attacks, no added hiss','#63f2b0'],
 ['Light','Leaner body, fine tape hiss','#8fdbed'],
 ['Worn','Dark, steady tape with grain','#f1c588'],
 ['Warped','Slow pitch bends, trailing echoes','#c4b5fa'],
 ['Frayed','Mono piano, grit and dropouts','#ff927a']
];
const $=id=>document.getElementById(id);
const bars=$('bars'),ctx=bars.getContext('2d'),seek=$('seek'),D=Deck.duration;
const still=matchMedia('(prefers-reduced-motion: reduce)'),reels=document.querySelectorAll('.reel');
const params=new URLSearchParams(location.search);
let room=Math.max(0,rooms.findIndex(([id])=>params.get('room')===id));
let tape=Math.max(0,tapes.findIndex(([name])=>params.get('tape')===name.toLowerCase()));
let audio,rack,active=null,playing=false,matched=true,loop=true,seeking=false;
let pos=0,anchor=0,lastUpdate=-1,frame=0,suspendTimer,failed=false,exporting=false;
let loaded=null,pending=-1,ticket=0,decoder;
const cache=new Map(),bytes=new Map(),preparing=new Map();
const personal=Deck.personal;
const mixBank=personal?PianoMix.decode(personal.mix):PianoMix.open(PianoMix.draft);
$('exportRooms').onclick=()=>RoomExport.download(RoomExport.profile(mixBank,personal?'Recording mix':'Current Piano Lab'));
const currentChoice=()=>pending>=0?pending:room;
const mixId=()=>rooms[currentChoice()][0];
const pianoLink=()=>{
 const url=new URL('/calebslain.comv4/secretgallerylab3/mist/',location.href);
 url.search=new URLSearchParams({at:'piano',room:mixId(),tape:tapes[tape][0].toLowerCase(),mix:PianoMix.encode(mixBank),rev:'lab59'});
 return url.href
};
const sliders=[['reverb','wet'],['ambience','air'],['mic','mic']];
const micStops=[0,25,50,75,100];
for(const mic of micStops){
  $('mic'+mic).onclick=()=>{
    commitChange({...mixBank.get(mixId()),mic});remember()
  }
}
let clearFeedback;
function feedback(button,label){
 const el=$(button);
 el.textContent=label;$('feedback').textContent=label;
 clearTimeout(clearFeedback);
 clearFeedback=setTimeout(clearNotice,2500)
}
function clearNotice(){
 clearTimeout(clearFeedback);
 $('copy').textContent=personal?'Export MIDI':'Copy piano link';
 $('apply').textContent=personal?'Save as new tape':'Apply to piano';
 $('feedback').textContent=''
}
const chooser=$('tracks');
for(const [key,name] of Object.entries(Deck.takes)){
 const item=document.createElement('option');
 item.value=key;item.textContent=name+' · '+(key==='night'?'0:29':'1:12');
 chooser.append(item)
}
chooser.value=Deck.piece;
chooser.onchange=()=>{
 const take=chooser.value;
 if(!Object.hasOwn(Deck.takes,take)||take===Deck.piece)return;
 remember();
 location.search='?'+new URLSearchParams({v:'59',take,room:mixId(),tape:tapes[tape][0].toLowerCase(),mix:PianoMix.encode(mixBank)})
};
window.addEventListener('pageshow',()=>{chooser.value=Deck.piece});
function refreshMix(){
 const id=mixId(),values=mixBank.get(id);
 const [,name,,airName]=rooms[currentChoice()];
 $('mixName').textContent=name+' mix';
 $('airName').textContent=airName;
 $('airTitle').textContent=PianoMix.airTitle(id);
 $('ambience').setAttribute('aria-label',PianoMix.airTitle(id)+' · '+airName);
 for(const [element,key] of sliders){
   const control=$(element),value=values[key];
   control.value=value;
   control.style.setProperty('--pct',(key==='mic'?value:value/2)+'%');
   const label=key==='mic'?PianoMix.micLabel(value):value+'%';
   control.setAttribute('aria-valuetext',label);
   $(element+'Val').textContent=label
 }
 for(const step of micStops)$('mic'+step).setAttribute('aria-pressed',String(values.mic===step));
 if(!personal)$('piano').href=pianoLink();
 $('manual').hidden=true
}
let changed=false;
function commitChange(values){
 changed=true;
 const id=mixId();
 mixBank.set(id,values);
 if(active&&rooms[active.room][0]===id)active.mix(values);
 $('saveMix').hidden=true;
 clearNotice();refreshMix()
}
function remember(){
 if(!personal&&changed&&PianoMix.save(PianoMix.draft,mixBank))changed=false
}
if(!personal){
 const prior=$('previousMix'),original=PianoMix.originals(),restored=PianoMix.recovery;
 if(restored||original.some(Boolean)){
   prior.hidden=false;
   if(restored)prior.querySelector('summary').textContent=restored.detail;
   const snapshot=new Map(mixBank);
   const seen=new Set();
   for(const [index,bank] of [snapshot,...original].entries()){
     if(!bank)continue;
     const id=PianoMix.encode(bank);
     if(seen.has(id))continue;
     seen.add(id);
     const key=document.createElement('button');key.type='button';
     key.textContent=['This visit','Prior Lab','Prior piano'][index]+' · '+bank.get('event-horizon').wet+'%';
     key.onclick=()=>{
       changed=false;
       for(const [id,values] of bank)mixBank.set(id,values);
       if(active)active.mix(mixBank.get(rooms[active.room][0]));
       clearNotice();refreshMix();
       for(const k of prior.querySelectorAll('button'))k.setAttribute('aria-pressed',String(k===key))
     };
     prior.appendChild(key)
   }
   if(seen.size===1){
     prior.querySelector('div').textContent='Use Copy piano link to keep all ten rooms.';
     prior.querySelector('button').remove()
   }
 }
}
for(const [element] of sliders){
 const slider=$(element);
 slider.oninput=()=>commitChange({wet:$('reverb').valueAsNumber,air:$('ambience').valueAsNumber,mic:$('mic').valueAsNumber});
 slider.onchange=remember
}
window.addEventListener('pagehide',remember);
$('resetMix').onclick=()=>{commitChange(PianoMix.defaults(mixId()));remember()};
function applyToPiano(){
 changed=true;remember();
 return PianoMix.save(PianoMix.piano,mixBank)
}
$('apply').onclick=()=>{
 clearNotice();
 if(applyToPiano())feedback('apply','All 10 applied ✓');
 else feedback('apply','Use Play piano ↗')
};
$('piano').onclick=()=>{applyToPiano()};
$('copy').onclick=async()=>{
 clearNotice();const url=pianoLink();
 try{
   await navigator.clipboard.writeText(url);
   feedback('copy','Link copied ✓')
 }catch{
   const field=$('manual');
   field.hidden=false;field.value=url;field.focus();field.select();field.setSelectionRange(0,url.length);
   feedback('copy','Select & copy ↓')
 }
};

const roomButtons=rooms.map(([id,name,details],i)=>{
 const el=document.createElement('button');el.type='button';el.className='choice room';
 el.setAttribute('aria-label',name);
 el.innerHTML='<img alt="" src="../'+id+'.webp"><span>'+name+'<small>'+details+'</small></span>';
 el.onclick=()=>chooseRoom(i);$('rooms').append(el);return el
});
const tapeButtons=tapes.map(([name,details,color],i)=>{
 const el=document.createElement('button');el.type='button';el.className='choice tape';
 el.setAttribute('aria-label',name);el.setAttribute('aria-keyshortcuts',String(i+1));el.title=details;
 el.style.setProperty('--accent',color);
 el.innerHTML='<svg viewBox="0 0 38 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="1" y="1" width="36" height="22" rx="3"/><path d="m7 23 2-5h20l2 5M14 7h10M14 13h10"/><circle cx="11" cy="10" r="4"/><circle cx="27" cy="10" r="4"/></svg>'+name;
 el.onclick=()=>chooseTape(i);$('tapes').append(el);return el
});
// playing is the listener's request. Pending audio is not yet a performance.
let playAttempt=0,wakeTimer,needsTap=false,retryRoom=-1;
function status(){
 const sounding=!!(playing&&active&&audio?.state==='running');
 const waking=playing&&!sounding&&!seeking;
 const busy=(pending>=0||waking)&&!needsTap&&!failed;
 const msg=exporting?'Mastering…':failed?(sounding?'Retry room':'Tap to retry'):needsTap?'Tap play':
   pending>=0?(personal?'Mastering…':'Loading…'):seeking?'Seeking…':
   sounding?'Playing':waking?'Starting…':pos>0?'Paused':'Ready';
 if($('status').textContent!==msg)$('status').textContent=msg;
 $('play').setAttribute('aria-pressed',String(sounding));
 $('play').setAttribute('aria-busy',String(busy&&!sounding&&playing));
 $('play').setAttribute('aria-label',sounding?'Pause':busy&&playing?'Waiting for audio':'Play');
 const blocked=exporting||!loaded||pending>=0;
 $('download').disabled=blocked;
 if(personal){
   $('apply').disabled=blocked||failed;
   $('piano').setAttribute('aria-disabled',String(blocked||failed))
 }
 $('download').setAttribute('aria-label','Download '+rooms[room][1]+' · '+tapes[tape][0]+' WAV')
}
function selection(){
 roomButtons.forEach((el,i)=>{
   el.setAttribute('aria-pressed',String(i===(playing&&active?room:currentChoice())));
   el.setAttribute('aria-busy',String(i===pending))
 });
 tapeButtons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===tape)));
 document.documentElement.style.setProperty('--tint',tapes[tape][2]);
 $('printed').textContent=tapes[tape][0].toUpperCase()+'  /  TAPE';$('tapeId').textContent='0'+(tape+1);
 $('roomLabel').textContent=rooms[room][1].toUpperCase();
 refreshMix();
 status();draw(pos)
}
function time(t){return Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0')}
seek.max=String(D);
$('total').textContent=time(D);
$('piece').textContent=Deck.title;
$('takeName').textContent=Deck.title+(Deck.piece==='terra'?' · Nobuo Uematsu':'');
$('performance').setAttribute('aria-label',Deck.title+' · piano performance');
document.title=Deck.title+' · Piano Lab';
if(Deck.piece==='moon'){
 $('piece').setAttribute('font-size','34');
 $('piece').setAttribute('textLength','377');
 $('piece').setAttribute('lengthAdjust','spacingAndGlyphs')
}
function draw(t){
 const w=bars.width,h=bars.height,bins=loaded?.envelope;
 ctx.clearRect(0,0,w,h);
 const count=Math.min(276,Math.round(bars.clientWidth/2.6)),width=w/count;
 for(let k=0;k<count;k++){
   const x=k/count;
   let amp=.012;
   if(bins)for(let j=Math.floor(x*bins.length);j<(k+1)*bins.length/count;j++)amp=Math.max(amp,bins[j]);
   const height=Math.max(2,h*amp*.92);
   ctx.fillStyle=x<=t/D?tapes[tape][2]:'#658c7b';
   ctx.fillRect(k*width,(h-height)/2,width*.64,height)
 }
}
function update(t){
 pos=t;
 const frac=Math.max(0,Math.min(1,t/D));
 if($('now').textContent!==time(t))$('now').textContent=time(t);
 $('wave').style.setProperty('--position',(frac*100)+'%');
 if(!seeking)seek.value=t;
 seek.setAttribute('aria-valuetext',time(t)+' of '+time(D));
 draw(t);
 if(!still.matches){
   reels[0].style.setProperty('--angle',(-2260*frac*(.8+.2*frac))+'deg');
   reels[1].style.setProperty('--angle',(-2260*frac*(1.2-.2*frac))+'deg');
   $('supply').setAttribute('r',Math.sqrt(12100-6920*frac));
   $('takeup').setAttribute('r',Math.sqrt(5180+6920*frac))
 }
}
function fit(){
 const dpr=Math.min(devicePixelRatio||1,2);
 bars.width=Math.round(bars.clientWidth*dpr);bars.height=Math.round(bars.clientHeight*dpr);draw(pos)
}
window.addEventListener('resize',fit);
let sharedTrack;
async function fetchBytes(path){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
 try{
   const r=await fetch(path,{signal:controller.signal});
   if(!r.ok)throw Error('Room audio unavailable');
   return await r.arrayBuffer()
 }finally{clearTimeout(timer)}
}
async function getBytes(i){
 if(!bytes.has(i)){
   const id=rooms[i][0];
   const rev=id==='grand-central'?'?v=43':id==='beach'?'?v=36':'';
   const path=PianoMix.fieldPath(id);
   const task=Promise.all([
     Deck.longTake?null:fetchBytes(id+'-dry.flac'+rev),
     personal?null:fetchBytes((Deck.longTake?Deck.piece+'/':'')+id+'-wet.flac'+rev),
     path?fetchBytes(path):null
   ]).catch(err=>{bytes.delete(i);throw err});
   bytes.set(i,task);
   if(bytes.size>4)bytes.delete(bytes.keys().next().value)
 }
 return bytes.get(i)
}
// Cache the common instrument once. Only the room reflections and the
// atmosphere need to change when auditioning the longer performance.
function instrument(){
 if(personal){
   if(!sharedTrack)sharedTrack=personal.render(null,null).catch(err=>{sharedTrack=null;throw err});
   return sharedTrack
 }
 if(!sharedTrack)sharedTrack=fetchBytes(Deck.piece+'/piano.flac')
   .then(bin=>decoder.decodeAudioData(bin)).then(b=>edge(b))
   .catch(err=>{sharedTrack=null;throw err});
 return sharedTrack
}
let fieldDecoder;
function warm(){
 if(personal)return;
 if(navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||''))return;
 const next=(room+1)%rooms.length;
 if(!bytes.has(next)&&!cache.has(next))getBytes(next).catch(()=>{});
}
function edge(buffer,release=.28){
 const n=Deck.length;
 if(buffer.numberOfChannels!==2||buffer.length!==n)throw Error('Unexpected piano recording');
 const tail=Math.round(release*Deck.rate);
 for(let ch=0;ch<2;ch++){
   const pcm=buffer.getChannelData(ch);
   for(let j=0;j<480;j++)pcm[j]*=j/480;
   for(let j=0;j<tail;j++)pcm[n-j-1]*=j/tail
 }
 return buffer
}
async function decodeField(bytes){
 let source;
 try{
   const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
   fieldDecoder??=new Offline(2,128,24000);
   source=await fieldDecoder.decodeAudioData(bytes.slice(0))
 }catch{source=await decoder.decodeAudioData(bytes.slice(0))}
 const rate=source.sampleRate,n=Math.max(1,Math.round(rate*D));
 if(source.duration<28.9)throw Error('Short field recording');
 const period=Math.min(source.length,Math.round(source.duration)*rate);
 const out=source.length===n&&source.numberOfChannels===2?source:decoder.createBuffer(2,n,rate);
 for(let ch=0;ch<2;ch++){
   const buf=out.getChannelData(ch);
   if(out!==source){
     const pcm=source.getChannelData(Math.min(ch,source.numberOfChannels-1));
     for(let j=0;j<n;j+=period)buf.set(pcm.subarray(0,Math.min(period,n-j)),j)
   }
   const fade=Math.min(Math.round(.24*rate),Math.floor(n/3));
   for(let j=0;j<fade;j++){
     const weight=Math.sin(j/fade*Math.PI/2)**2;
     buf[j]*=weight;buf[n-j-1]*=weight
   }
 }
 return out
}
// Serialize large decodes to bound peak memory on phones when swiping fast.
let decoding=Promise.resolve();
async function load(i){
 if(cache.has(i)){const entry=cache.get(i);cache.delete(i);cache.set(i,entry);return entry}
 if(preparing.has(i))return preparing.get(i);
 const job=(async()=>{
   decoder??=Deck.decoder();
   const [raw,[dry,wet,field]]=await Promise.all([Deck.longTake?instrument():null,getBytes(i)]);
   if(i!==pending)return null;
   const task=decoding.then(async()=>{
     if(i!==pending)return null;
     if(cache.size>(personal?0:1))cache.delete(cache.keys().next().value);
     const id=rooms[i][0];
     const tracks=await Promise.all([
       raw||decoder.decodeAudioData(dry.slice(0)).then(b=>edge(b)),
       personal?personal.render(id,raw):decoder.decodeAudioData(wet.slice(0)).then(b=>edge(b,id==='inchindown'?.92:.35)),
       ...(field?[decodeField(field)]:[])
     ]);
     if(i!==pending)return null;
     tracks.space=id; // Geometry applies to both, even when EQ and width were printed.
     if(Deck.longTake)tracks.room=id;
     const envelope=new Float32Array(Math.max(1,Math.ceil(D*10)));
     for(let c=0;c<2;c++){
       const a=tracks[0].getChannelData(c),b=tracks[1].getChannelData(c);
       for(let j=0;j<a.length;j+=8)envelope[Math.floor(j*10/tracks[0].sampleRate)]+=(a[j]+b[j])**2
     }
     const top=Math.max(...envelope)||1;
     for(let j=0;j<envelope.length;j++)envelope[j]=Math.pow(envelope[j]/top,.42);
     const result={tracks,envelope};
     cache.set(i,result);
     return result
   });
   decoding=task.then(()=>{},()=>{});
   return task
 })();
 preparing.set(i,job);
 try{return await job}finally{preparing.delete(i)}
}
function clock(){
 if(!active)return pos;
 const t=Math.max(0,audio.currentTime-anchor);
 return loop?t%D:Math.min(t,D)
}
function tick(){
 frame=0;
 if(!active||seeking)return;
 const t=clock();
 if(!loop&&t>=D){pause(0);return}
 if(audio.currentTime-lastUpdate>.032||t<pos){lastUpdate=audio.currentTime;update(t)}
 frame=requestAnimationFrame(tick)
}
function ramp(g,value,t,dt){
 const p=g.gain;
 if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);
 else {const v=p.value;p.cancelScheduledValues(t);p.setValueAtTime(v,t)}
 p.linearRampToValueAtTime(value,t+dt)
}
function blend(dt=.036){
 if(!rack)return;
 const now=audio.currentTime;
 rack.channels.forEach((g,j)=>ramp(g,j===tape?(matched?Deck.trims[rooms[room][0]][j]:1):0,now,dt))
}
function retire(dt){
 if(!active)return;
 const old=active;active=null;
 ramp(old.gain,0,audio.currentTime,dt);old.stop(audio.currentTime+dt+.003)
}
function launch(t,cross=false){
 if(!playing||!loaded||seeking)return;
 if(t>=D)t=0;
 const now=audio.currentTime,dt=cross ? .065 : .009;
 // Switching rooms retains a single audio clock, even when crossing the loop boundary.
 if(cross&&active)t=(now-anchor)%D;else anchor=now-t;
 retire(dt);
 const group=Deck.stems(audio,loaded.tracks,mixBank.get(rooms[room][0]),rack.input,loop,done=>{
   if(active===done)pause(0)
 });
 const gain=group.gain;
 gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(1,now+dt);
 group.room=room;active=group;
 blend(dt);ramp(rack.out,1,now,.012);group.start(now,t);
 if(!frame)frame=requestAnimationFrame(tick);
 update(t);status();warm()
}
function pause(t=clock()){
 ++playAttempt;clearTimeout(wakeTimer);needsTap=false;
 playing=false;cancelAnimationFrame(frame);frame=0;
 if(rack){
   ramp(rack.out,0,audio.currentTime,.014);retire(.015);
   clearTimeout(suspendTimer);
   suspendTimer=setTimeout(()=>{if(!playing)audio.suspend().catch(()=>{})},130)
 }
 update(t);status()
}
function recoverAudio(){
 const id=++playAttempt,context=audio;
 clearTimeout(wakeTimer);needsTap=false;
 if(context.state==='running'){status();return}
 // Safari may keep resume() pending until a new gesture. Never let a
 // previous attempt change a later playback request or a manual pause.
 const check=()=>{
   if(id!==playAttempt||!playing||audio!==context)return;
   needsTap=context.state!=='running';status()
 };
 wakeTimer=setTimeout(check,1600);
 try{context.resume().then(check,check)}catch{check()}
 status()
}
function start(){
 try{
   clearTimeout(suspendTimer);
   if(!audio||audio.state==='closed'){
     try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
     const Device=window.AudioContext||window.webkitAudioContext;
     try{audio=new Device({latencyHint:'playback',sampleRate:48000})}
     catch{audio=new Device()}
     rack=null;active=null;
     const context=audio;
     context.onstatechange=()=>{
       if(audio!==context||!playing)return;
       if(context.state==='running'){
         clearTimeout(wakeTimer);needsTap=false
       }else if(!document.hidden)needsTap=true;
       status()
     }
   }
   playing=true;
   recoverAudio();
   if(!rack)rack=Deck.rack(audio);
   if(!active&&pending<0)launch(pos)
 }catch(err){console.warn(err);pause();needsTap=true;status()}
}
async function requestRoom(i){
 const id=++ticket;
 if(active&&i!==room)active.fadeAir();
 failed=false;pending=i;selection();
 try{
   const result=await load(i);
   if(id!==ticket)return;
   if(!result)throw Error('Room preparation interrupted');
   loaded=result;room=i;pending=-1;
   if(playing)launch(clock(),!!active);
   selection()
 }catch(err){
   if(id!==ticket)return;
   console.warn(err);pending=-1;failed=true;retryRoom=i;bytes.delete(i);
   active?.mix(mixBank.get(rooms[room][0]));
   // A thrown graph constructor must not re-enter the same failing launch.
   if(!loaded||!active&&pending<0&&playing)pause();
   selection()
 }
}
function chooseRoom(i){
 $('saveMix').hidden=true;
 if(i===room&&loaded){++ticket;pending=-1;failed=false;active?.mix(mixBank.get(rooms[room][0]));selection()}
 else requestRoom(i);
 if(!playing||audio?.state!=='running')start();else if(!active&&pending<0)launch(pos)
}
function chooseTape(i){
 $('saveMix').hidden=true;
 tape=i;selection();blend();
 if(!loaded&&pending<0)requestRoom(room);
 if(!playing||audio?.state!=='running')start()
}
function toggle(){
 if(playing&&active&&audio?.state==='running'){pause();return}
 if(failed&&pending<0&&retryRoom>=0)requestRoom(retryRoom);
 else if(!loaded&&pending<0)requestRoom(room);
 start()
}
$('play').onclick=toggle;$('cassette').onclick=toggle;
$('restart').onclick=()=>{if(playing&&loaded)launch(0);else{update(0);if(!playing)toggle()}};
$('loop').onclick=()=>{
 const t=clock();loop=!loop;$('loop').setAttribute('aria-pressed',String(loop));
 if(active){anchor=audio.currentTime-t;active.loop(loop)}
};
$('match').onclick=()=>{
 matched=!matched;$('match').setAttribute('aria-checked',String(matched));blend(.05)
};
seek.addEventListener('input',()=>{
 if(!seeking){seeking=true;retire(.012);if(rack)ramp(rack.out,0,audio.currentTime,.012)}
 update(seek.valueAsNumber)
});
function finishSeek(){if(seeking){seeking=false;if(playing)launch(seek.valueAsNumber)}}
for(const ev of ['change','blur','pointercancel','pointerup'])seek.addEventListener(ev,finishSeek);
window.addEventListener('keydown',e=>{
 if((personal&&exporting)||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.repeat||e.target===chooser||e.target===$('manual'))return;
 if(e.target?.type==='range'&&e.key.startsWith('Arrow'))return;
 if(e.code==='Space'&&(['apply','copy','resetMix','labReturn'].includes(e.target?.id)||e.target?.parentElement===$('micStops')))return;
 if(/^[1-5]$/.test(e.key)){e.preventDefault();chooseTape(Number(e.key)-1)}
 else if(e.code==='Space'){e.preventDefault();toggle()}
 else if(e.target!==seek&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();chooseRoom(((pending<0?room:pending)+(e.key==='ArrowLeft'?-1:1)+rooms.length)%rooms.length)
 }
});
function pauseForTab(){
 const t=seeking?seek.valueAsNumber:clock();
 seeking=false;
 if(playing)pause(t)
}
window.addEventListener('pagehide',pauseForTab);
// The audio clock runs independently of animation frames in a hidden tab.
// Finish a pending scrub once. Never restart a manually paused performance.
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){finishSeek();return}
 if(playing&&audio&&(audio.state==='interrupted'||audio.state==='suspended')){
   if(typeof recoverAudio==='function')recoverAudio();
   else audio.resume().catch(()=>{})
 }
});

function wav(buffer){
 const frames=Deck.length,bytes=frames*4,data=new DataView(new ArrayBuffer(44+bytes));
 const str=(at,x)=>[...x].forEach((c,j)=>data.setUint8(at+j,c.charCodeAt(0)));
 const int=(at,n)=>data.setUint32(at,n,true);
 str(0,'RIFF');int(4,36+bytes);str(8,'WAVEfmt ');int(16,16);
 data.setUint16(20,1,true);data.setUint16(22,2,true);
 int(24,Deck.rate);int(28,Deck.rate*4);data.setUint16(32,4,true);data.setUint16(34,16,true);
 str(36,'data');int(40,bytes);
 for(let c=0;c<2;c++){
   const samples=buffer.getChannelData(c);
   for(let j=0;j<frames;j++)data.setInt16(44+j*4+2*c,Math.max(-32768,Math.min(32767,Math.round(samples[j]*32768))),true)
 }

 return new Blob([data],{type:'audio/wav'})
}
let fileURL='';
$('download').onclick=async()=>{
 if(!loaded||exporting||pending>=0)return;
 const src=loaded.tracks,values={...mixBank.get(rooms[room][0])},which=tape,title=rooms[room][1]+' · '+tapes[tape][0];
 const save=$('saveMix');
 save.hidden=true;exporting=true;
 $('download').lastChild.textContent='…';status();
 try{
   const file=wav(await Deck.record(src,values,which,matched));
   if(fileURL)URL.revokeObjectURL(fileURL);
   fileURL=URL.createObjectURL(file);
   save.href=fileURL;save.download=Deck.title+' - '+title+'.wav';
   save.textContent='Save '+title+' WAV';
   if(navigator.userActivation?.isActive)save.click();
   else save.hidden=false
 }catch(err){console.warn(err);$('status').textContent='Retry WAV'}
 finally{exporting=false;$('download').lastChild.textContent='WAV';status()}
};
if(personal){
 chooser.closest('label').hidden=true;
 // A take opens at recorded gain. Match is an explicit audition choice.
 matched=false;$('match').setAttribute('aria-checked','false');
 const link=$('piano'),apply=$('apply'),midi=$('copy');
 link.href='#';link.dataset.local='';link.textContent='Save mix';
 link.setAttribute('aria-label','Save mix as a new tape and return');
 apply.title=link.title='Keep the original and return with a new local tape';
 midi.title='Download the selected notes as MIDI';
 midi.onclick=()=>personal.midi();
 clearNotice();
 // Freeze the selection while the offline context runs. Back always
 // remains available, and a dismissed frame can never commit a mix.
 link.onclick=apply.onclick=async event=>{
   event.preventDefault();
   if(exporting||pending>=0||!loaded||failed)return;
   const id=rooms[room][0],which=tape,bank=PianoMix.encode(mixBank);
   const src=loaded.tracks,values={...mixBank.get(id)};
   if(playing)pause();
   exporting=true;
   const controls=document.querySelectorAll('main button:not(#labReturn),main input');
   const restore=Array.from(controls,el=>[el,el.disabled]);
   for(const [el] of restore)el.disabled=true;
   clearNotice();status();
   try{
     const file=wav(await Deck.record(src,values,which,matched));
     if(!personal.commit({file,room:id,tape:tapes[which][0].toLowerCase(),mix:bank}))throw Error('Take unavailable')
   }catch(err){
     console.warn(err);
     for(const [el,disabled] of restore)el.disabled=disabled;
     exporting=false;status();
     feedback('apply','Retry save')
   }
 }
}
fit();requestRoom(room);
