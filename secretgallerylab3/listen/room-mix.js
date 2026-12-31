// Portable v2 settings. Read v1 links with their original mic position. This order is a file format, independent of display order.
window.PianoMix=(()=>{
 'use strict';
 const ids=['carriage','subway','ice-shelf','beach','peabody-library','glass-choir','inchindown','event-horizon','wire-room','grand-central'];
 const hasEcho=id=>id==='wire-room'||id==='inchindown';
 const airTitle=id=>hasEcho(id)?'Echoes':'Ambience';
 const defaults=id=>({wet:100,air:id==='grand-central'?55:hasEcho(id)||['beach','subway','ice-shelf','peabody-library'].includes(id)?100:0,mic:50});
 const piano='slain:piano:rooms:v1',draft='slain:listen:rooms:v1';
 const encode=map=>'2.'+ids.flatMap(id=>{
   const m=map.get(id)||defaults(id);
   return [m.wet,m.air,m.mic??50]
 }).join('.');
 function decode(s){
   if(typeof s!=='string'||s.length>121)return;
   const size=/^1(?:\.\d{1,3}){20}$/.test(s)?2:/^2(?:\.\d{1,3}){30}$/.test(s)?3:0;
   if(!size)return;
   const v=s.split('.').slice(1).map(Number);
   if(v.some((n,j)=>n>(j%size===2?100:200)))return;
   return new Map(ids.map((id,i)=>{
     const k=size*i;
     return [id,{wet:v[k],air:v[k+1],mic:size===3?v[k+2]:50}]
   }))
 }
 // Virtual stereo pair moving normal to a 1.44 m soundboard. Four equal
 // slider intervals double distance. Persist the original 0..100 format.
 const metres=(value=50)=>.5*2**(Math.min(100,Math.max(0,Number.isFinite(value)?value:50))/25);
 const micLabel=value=>metres(value).toFixed(2)+' m';
 // Artistic room models, not measurements. Effective mid-band decay time
 // (s), relative reflected pressure at 2 m used only to trim close takes,
 // high cut for scattered arrivals, then first-order image planes:
 // [offset of mirror source in m, effective pressure reflection, lateral
 // component]. Floor and overhead images have zero lateral component.
 // Reflection weights leave room for the scatter already in each print.
 const fields={
   carriage:         [1.00,.21,4900,[[2.28,.18,0],[2.61,.22,-1],[3.29,.19,1]]],
   subway:           [1.74,1.4,10200,[[2.28,.26,0],[3.42,.32,-1],[8.18,.32,1]]],
   'ice-shelf':      [2.15,.72,9400,[[2.28,.27,0],[9.3,.22,-1],[15.6,.19,1]]],
   beach:            [0,.20,3250,[[2.28,.16,0],[8.9,.15,-1]]],
   'peabody-library':[3.61,1.2,6900,[[2.28,.25,0],[6.6,.19,-1],[9.0,.18,1]]],
   'glass-choir':    [2.90,.84,9250,[[2.28,.17,0],[7.5,.24,-1],[11.9,.21,1]]],
   inchindown:       [28.8,1.5,6200,[[2.28,.23,0],[6.8,.30,-1],[11.2,.30,1]]],
   'event-horizon':  [3.10,1.0,3900,[[3.2,.13,0],[12.4,.14,-1],[17.3,.14,1]]],
   'wire-room':      [3.15,.79,5900,[[2.28,.19,0],[8.8,.24,-1],[15.5,.23,1]]],
   'grand-central':  [4.50,1.3,8200,[[2.28,.25,0],[12.7,.24,-1],[19.1,.22,1]]]
 };
 // Mean-square pressure from independent radiators across the board:
 // integral[-a,a] dx/(r²+x²) / (2a). Finite near-field correction,
 // asymptotically inverse distance for pressure, inverse square for energy.
 const a=.72,ref=2,speed=343;
 const intensity=r=>Math.atan(a/r)/(a*r);
 const pressure=r=>Math.sqrt(intensity(r)/intensity(ref));
 function capture(id,value,wet=100){
   const [rt,returnRatio,,images]=fields[id]||fields.carriage;
   const r=metres(value),p=pressure(r),amount=wet/100;
   // Integrate a diffuse field decaying by 60 dB/RT60 from the new
   // arrival time. Outdoor scattering is a distant bank, no enclosed tail.
   const tail=rt?Math.exp(-Math.log(1000)*(r-ref)/(speed*rt)):Math.hypot(9,ref)/Math.hypot(9,r);
   // A linked virtual preamp protects close strikes without changing D/R.
   // Never turn the mic up as it recedes or move the ambient fader.
   const w=returnRatio*Math.min(1,amount);
   const trim=r<ref?Math.min(1,Math.sqrt((1+w*w)/(p*p+(tail*w)**2))*(1+.12*(1-r/ref))):1;
   // Relative width of the direct pair from the projected half angle.
   // Limit widening of the already stereo samples at close range.
   const width=Math.min(1.12,Math.hypot(ref,a)/Math.hypot(r,a));
   // First-order image sources (Allen & Berkley, JASA 65, 943). Reference
   // arrivals to the direct strike to keep keys responsive and tapes in sync.
   const paths=images.map(([offset,beta,side])=>{
     const length=Math.hypot(r,offset);
     return {delay:(length-r)/speed,gain:beta*pressure(length),pan:.82*side*offset/length}
   });
   return {r,paths,width,direct:p*trim,early:trim*amount,late:trim*tail}
 }
 function microphone(ac,source,out,nativeWidth=1,id='carriage'){
   const stereo=ac.createGain(),center=ac.createGain();
   center.channelCountMode='explicit';center.channelCount=1;center.channelInterpretation='speakers';
   // Two shelves approximate the change in atmospheric loss at 20 °C,
   // 50% RH, 1 atm (ISO 9613-1: ~0.030, 0.105, 0.221 dB/m at 4, 8, 12 kHz).
   const air=[3950,10700].map(f=>{
     const n=ac.createBiquadFilter();n.type='highshelf';n.frequency.value=Math.min(f,ac.sampleRate*.44);return n
   });
   source.connect(air[0]).connect(air[1]);
   air[1].connect(stereo).connect(out);air[1].connect(center).connect(out);
   const [,,cut,images]=fields[id]||fields.carriage;
   const scatter=ac.createBiquadFilter(),early=ac.createGain();
   scatter.type='lowpass';scatter.frequency.value=Math.min(cut,.44*ac.sampleRate);scatter.Q.value=-3;
   scatter.channelCountMode='explicit';scatter.channelCount=1;
   source.connect(scatter);early.connect(out);
   // Never sweep the read head of an audible delay. Two fixed heads
   // crossfade over 48 ms. Fast drags update only the next silent bank.
   function bank(){
     const level=ac.createGain();level.gain.value=0;level.connect(early);
     const heads=images.map(()=>{
       const delay=ac.createDelay(.08),amp=ac.createGain(),pan=ac.createStereoPanner();
       scatter.connect(delay).connect(amp).connect(pan).connect(level);
       return [delay.delayTime,amp.gain,pan.pan]
     });
     return {gain:level.gain,place(paths,time){
       paths.forEach((v,i)=>{
         const [delay,amp,pan]=heads[i];
         delay.setValueAtTime(v.delay,time);amp.setValueAtTime(v.gain,time);pan.setValueAtTime(v.pan,time)
       })
     }}
   }
   const banks=[bank()],fade=.048;
   let front=0,until=0,queued=false,prior;
   function move(paths,now,fast){
     if(fast){
       banks[front].place(paths,now);banks[front].gain.value=1;
       return
     }
     if(queued&&now>=until){front=1-front;until+=fade;queued=false}
     const at=Math.max(until,now),next=1-front;
     banks[next]??=bank();
     banks[next].place(paths,at);
     if(queued)return;
     banks[front].gain.setValueAtTime(1,at).linearRampToValueAtTime(0,at+fade);
     banks[next].gain.setValueAtTime(0,at).linearRampToValueAtTime(1,at+fade);
     if(at>now)queued=true;
     else{front=next;until=at+fade}
   }
   let reflection=0,boost=1;
   function position(value=50,fast=false,wet=100){
     const pose=capture(id,value,wet),now=ac.currentTime;
     const set=(param,n)=>{if(fast)param.value=n;else param.setTargetAtTime(n,now,.036)};
     const width=nativeWidth*pose.width;
     set(stereo.gain,pose.direct*width);
     set(center.gain,pose.direct*(1-width));
     set(air[0].gain,.045*(ref-pose.r));set(air[1].gain,.235*(ref-pose.r));
     reflection=pose.early;
     set(early.gain,reflection*boost);
     if(prior!==pose.r||fast)move(pose.paths,now,fast);
     prior=pose.r;
     return pose.late
   }
   position.boost=(multiple,fast)=>{
     if(multiple===boost)return;
     boost=multiple;
     if(fast)early.gain.value=reflection*boost;
     else early.gain.setTargetAtTime(reflection*boost,ac.currentTime,.021)
   };
   return position
 }
 // An audition link may temporarily unmute the new track for an old
 // zero-ambience mix. Autosaving other rooms must preserve that saved zero.
 // The Lab draft and applied instrument are separate, browser-local banks.
 // Archive before recovery, even when a shared link already replaced one.
 const horizon='event-horizon', archive=piano+':before59',high=piano+':horizon200';
 let recovery=null;
 const stamp=k=>k+':edited';
 const freshBank=()=>new Map(ids.map(id=>[id,defaults(id)]));
 function store(key,map){
   const value=encode(map),prior=localStorage.getItem(key);
   if(prior===value)return true;
   // Keep the last complete bank as we leave 200%. Never do a storage
   // write for every individual audio frame.
   const before=decode(prior);
   if(before?.get(horizon).wet===200&&map.get(horizon).wet!==200){
     try{localStorage.setItem(high,JSON.stringify({mix:prior,at:Number(localStorage.getItem(stamp(key)))||0}))}catch{}
   }
   localStorage.setItem(key,value);
   try{localStorage.setItem(stamp(key),String(Date.now()))}catch{}
   return true
 }
 function recover(){
   const choices=[];
   const count=bank=>ids.filter(id=>{
     const m=bank.get(id),d=defaults(id);
     return m.wet!==d.wet||m.air!==d.air||m.mic!==d.mic
   }).length;
   function consider(source,raw,at){
     const bank=decode(raw);
     if(bank)choices.push({bank,source,at:Number(at)||0,custom:count(bank),match:bank.get(horizon).wet===200})
   }
   let original,backup,stored=false;
   try{
     original=[draft,piano].map(k=>[localStorage.getItem(k),localStorage.getItem(stamp(k))]);
     original.forEach(([raw,at],i)=>consider(i?'Piano':'Lab',raw,at));
     const last=JSON.parse(localStorage.getItem(high)||'null');
     if(last)consider('Backup',last.mix,last.at);
     backup=JSON.parse(localStorage.getItem(archive)||'null');
     if(Array.isArray(backup))backup.forEach(([raw,at])=>consider('Backup',raw,at));
   }catch{}
   // Legacy banks have no timestamps. Prefer more dialled rooms, then the
   // Lab draft. The original two banks stay available for a manual choice.
   choices.sort((a,b)=>Number(b.match)-Number(a.match)||Number(!!b.custom)-Number(!!a.custom)||b.at-a.at||b.custom-a.custom);
   const hit=choices[0],bank=hit?.bank||freshBank();
   if(!hit?.match)bank.get(horizon).wet=200;
   try{
     if(original){
       if(!backup)localStorage.setItem(archive,JSON.stringify(original));
       store(piano,bank);store(draft,bank);
       stored=true
     }
   }catch{}
   const detail=hit?.match?'200% mix found · '+hit.source:
     hit?.custom?'Kept saved settings · Set Event Horizon to 200%':'Only Event Horizon restored · 200%';
   recovery={detail:detail+(stored?'':' · This tab only'),matched:!!hit?.match,stored};
   return bank
 }
 function originals(){
   try{
     const pair=JSON.parse(localStorage.getItem(archive)||'null');
     if(Array.isArray(pair))return pair.map(([raw])=>decode(raw))
   }catch{}
   return []
 }
 const previews=new WeakMap();
 function save(key,map){
   for(const [name,value] of map){
     const preview=previews.get(value);
     if(preview?.key===key)map=new Map(map).set(name,preview.saved)
   }
   try{return store(key,map)}catch{return false}
 }
 function read(key){
   try{return decode(localStorage.getItem(key))}catch{}
 }
 function open(key){
   const query=new URLSearchParams(location.search);
   const link=decode(query.get('mix'));
   if(!link&&query.get('restore')==='eh200'){
     const restored=recover();
     if(recovery.stored)try{
       const url=new URL(location.href);url.searchParams.delete('restore');
       history.replaceState(history.state,'',url.href)
     }catch{}
     return restored
   }
   if(link){
     if(save(key,link)){
       try{
         const url=new URL(location.href);
         url.searchParams.delete('mix');history.replaceState(history.state,'',url.href)
       }catch{}
     }
     return link
   }
   const map=read(key)||read(piano)||new Map(ids.map(id=>[id,defaults(id)]));
   const args=new URLSearchParams(location.search),room=args.get('room'),saved=map.get(room);
   const audition=(room==='ice-shelf'&&args.get('icePreview')==='1')||
     ((hasEcho(room)||room==='peabody-library'||room==='grand-central')&&args.get('audition')==='1');
   // Let a direct comparison sample the quieter concourse without changing a saved mix.
   const stationDemo=room==='grand-central'&&args.get('audition')==='1'&&args.get('v')==='44';
   if(saved&&(stationDemo||(audition&&saved.air===0))){
     const demo={...saved,air:defaults(room).air};
     previews.set(demo,{key,saved});
     map.set(room,demo)
   }
   return map
 }
 // The existing air slot now controls a finite sequence of piano reflections
 // in two rooms. Fixed delays keep pitch stable while the fader moves.
 function echoes(ac,id,source,output){
   if(!hasEcho(id))return null;
   const tank=id==='inchindown';
   const times=tank?[.361,.704,1.067,1.384,1.806,2.297]:[.213,.389,.609,.861,1.117,1.412];
   const sides=tank?[-.21,.29,-.36,.24,.13,-.19]:[.32,-.46,.26,-.21,-.38,.22];
   const hp=ac.createBiquadFilter();
   hp.type='highpass';hp.frequency.value=tank?95:128;hp.Q.value=-3;
   source.connect(hp);
   // A single chain of short delay sections. Each return loses some top
   // end, and only the audible taps are panned. No feedback path.
   let feed=hp;
   const taps=times.map((time,i)=>{
     const offset=time-(times[i-1]||0);
     const delay=ac.createDelay(offset+.02),tone=ac.createBiquadFilter();
     const level=ac.createGain(),pan=ac.createStereoPanner();
     delay.delayTime.value=offset;
     tone.type='lowpass';tone.frequency.value=(tank?5200:4400)*.84**i;tone.Q.value=-3;
     feed=feed.connect(delay).connect(tone);
     level.gain.value=0;pan.pan.value=sides[i];
     feed.connect(level).connect(pan).connect(output);
     return level.gain
   });
   return function setEcho(amount=0,fast=false){
     const x=Math.min(2,Math.max(0,amount*.01)),now=ac.currentTime;
     const decay=(tank?.42:.36)+x*.185;
     taps.forEach((param,i)=>{
       const value=x*(tank?.235:.22)*decay**i;
       if(fast)param.value=value;
       else param.setTargetAtTime(value,now,.024)
     })
   }
 }
 const fieldPath=id=>hasEcho(id)?null:'/calebslain.comv4/secretgallerylab3/media/sound/'+id+'-field'+(id==='grand-central'?44:id==='peabody-library'?42:id==='ice-shelf'?53:id==='subway'?40:35)+'.mp3';
 return {piano,draft,defaults,encode,decode,save,read,open,originals,get recovery(){return recovery},microphone,metres,micLabel,capture,fieldPath,echoes,airTitle}
})();
