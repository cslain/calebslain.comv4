// Four performances. Same Lab tape path for playback and export.
const Deck=(()=>{
'use strict';
const query=new URLSearchParams(location.search);
const takes={passing:'Passing Notes',moon:'The Moon Missed Its Stop',night:'Night Service'};
const take=query.get('take');
// The parent supplies a local performance only for a take in this session.
const personal=(()=>{try{return take==='local'&&window.frameElement?.pianoTake||null}catch{return null}})();
const piece=personal?'local':Object.hasOwn(takes,take)?take:'passing';
const longTake=piece!=='night';
const title=personal?personal.title:takes[piece];
const rate=48000,length=personal?Math.max(1,Math.round(rate*personal.duration)):rate*(longTake?72:29),Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
// Freeze the noise beds for repeatable switches, including after reload.
function randomSource(seed){
 const lib=Object.create(globalThis.Math);
 lib.random=()=>((seed=(lib.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 return lib
}
const __tapeProfiles=[
 // Keep the numeric recording IDs stable for tapes that are already saved.
 {name:'Light',detail:'Lean stereo · fine hiss',
  roll:25,eq:[-.55,-.42,.07],lag:0,wow:[],
  bias:.041,drive:.42,echo:[],contour:[15,-.15,.18,18200],hiss:.15,level:.78},
 {name:'Worn',detail:'Dark oxide · steady pitch',
  roll:34,eq:[2.1,-1.35,.85],lag:.011,wow:[[.506,.00043],[.823,.00018],[5.67,.000045],[8.71,.000015]],
  threshold:-17,ratio:1.91,bias:.13,drive:1.52,echo:[[.096,1830,.125],[.182,1250,.034]],
  contour:[24,1.5,-4.32,5480],hiss:.60,level:.67},
 // Frayed keeps its original mono head, slap, narrow bandwidth and pressure dips.
 {name:'Frayed',detail:'Grainy mono · soft flicker',
  roll:110,eq:[1,-.1,3.65],lag:.006,wow:[[.68,.00021],[8.13,.000089],[13.4,.000048]],
  threshold:-23,ratio:3.15,bias:.23,drive:6.35,echo:[[.067,1640,.12]],
  contour:[96,3.45,-6.5,2540],hiss:1.02,level:.62},
 {name:'Warped',detail:'Slow pitch bends · drifting echoes',
  roll:26,eq:[1.5,-.76,.45],lag:.035,wow:[[.213,.0092],[.376,.0035],[.096,.0032],[4.22,.000032]],
  threshold:-15,ratio:1.65,bias:.095,drive:1.1,echo:[[.226,3100,.26],[.333,1730,.11]],
  contour:[20,.95,-1.28,8730],hiss:.29,level:.68},
 // Warm head and soft attack from the previous Light. No added noise.
 {name:'Clean',detail:'Warm body · soft attack',
  roll:24,eq:[1.46,.28,.15],lag:.005,wow:[[.497,.00068],[.81,.00022],[5.5,.000028]],
  threshold:-15,ratio:1.57,attack:.0038,bias:.087,drive:1.04,echo:[[.037,3570,.083]],
  contour:[18,1.06,-1.67,10900],hiss:0,level:.72}
];
// Both outputs leave the quiet and middle range linear. Send one quarter
// of the signal to the curve so peaks up to +12 dB fit in its input.
function __pianoGuard(ac,live=false){
 const guard=ac.createWaveShaper(),limit=new Float32Array(4097);
 const knee=live ? .73 : .64,span=.16;
 for(let i=0;i<limit.length;i++){
   const x=(i/2048-1)*4,a=Math.abs(x);
   limit[i]=a<=knee?x:Math.sign(x)*(knee+span*Math.tanh((a-knee)/span))
 }
 guard.curve=limit;guard.oversample='2x';
 return guard
}

const order=[4,0,1,3,2], duration=length/rate;
const trims={"carriage": [0.881766, 1.078557, 0.888763, 0.923437, 0.785906], "subway": [0.849587, 0.984528, 0.902931, 0.890225, 0.736047], "ice-shelf": [0.982713, 1.215979, 0.988237, 1.035564, 0.798205], "beach": [0.973849, 1.203621, 0.987145, 1.020791, 0.832881], "peabody-library": [0.808251, 0.980761, 0.833863, 0.842866, 0.717706], "glass-choir": [0.896894, 1.087042, 0.916997, 0.935556, 0.753847], "inchindown": [0.774008, 1.022375, 0.744492, 0.809906, 0.633157], "event-horizon": [0.876145, 1.128688, 0.8706, 0.919962, 0.697304], "wire-room": [0.891881, 1.074015, 0.910867, 0.923238, 0.755587], "grand-central": [0.944135, 1.175145, 0.959416, 1.005073, 0.800403]};
const headDelay=p=>p.lag+(p.ratio ? .006 : 0);
const latency=Math.max(...__tapeProfiles.map(headDelay));
function connect(ac,__tapeBus,sink,index){
 const Math=randomSource(101+index*31),__tapeWear=index;
  function wire(s){
   const ac=s.ac;
   const add=n=>(s.nodes.push(n),n);
   const source=n=>(s.sources.push(n),add(n));
   function gain(v){const g=add(ac.createGain());g.gain.value=v;return g}
   function filter(type,freq,db=0,q=.6){
     const n=add(ac.createBiquadFilter());
     n.type=type;n.frequency.value=freq;n.gain.value=db;n.Q.value=q;
     return n
   }
   function delay(time){
     const n=add(ac.createDelay(.34));n.delayTime.value=time;return n
   }
   function modulate(hz,depth,param){
     const osc=source(ac.createOscillator());osc.frequency.value=hz;
     osc.connect(gain(depth)).connect(param);
   }
   // The player always hears the live instrument. Take a separate feed off
   // the piano limiter. Only that copy runs through the machine and encoder.
   const wear=s.wear=Number.isInteger(__tapeWear)&&__tapeProfiles[__tapeWear]?__tapeWear:0;
   const p=__tapeProfiles[wear],now=ac.currentTime,frayed=wear===2;
   const input=s.recInput=filter('highpass',p.roll,0,-2);
   if(frayed){input.channelCount=1;input.channelCountMode='explicit'}
   const eq=input.connect(filter('peaking',178,p.eq[0],.85))
        .connect(filter('peaking',470,p.eq[1],.9))
        .connect(filter('peaking',930,p.eq[2],.74));
   const motion=p.lag?eq.connect(delay(p.lag)):eq;
   for(const [hz,depth] of p.wow)modulate(hz,depth,motion.delayTime);
   let feed=motion;
   if(p.ratio){
     const compression=add(ac.createDynamicsCompressor());
     compression.threshold.value=p.threshold;
     compression.knee.value=14;compression.attack.value=p.attack??.009;
     compression.release.value=.19;compression.ratio.value=p.ratio;
     motion.connect(compression);
     for(const [t,hz,amount] of p.echo){
       motion.connect(delay(t)).connect(filter('lowpass',hz,0,-3)).connect(gain(amount)).connect(compression)
     }
     feed=compression
   }
   // Leave 12 dB of input headroom in the transfer table so a hot
   // transient does not hit the WaveShaper's +/-1 input boundary.
   const head=add(ac.createWaveShaper());
   if(frayed)feed.connect(head);else feed.connect(gain(.25)).connect(head);
   const curve=new Float32Array(4097),{bias,drive}=p,zero=Math.tanh(bias);
   const slope=drive*(1-zero*zero);
   for(let i=0;i<curve.length;i++){
     const x=(i/2048-1)*(frayed?1:4);
     curve[i]=(Math.tanh(drive*x+bias)-zero)*(frayed ? .268:1/slope)
   }
   head.curve=curve;head.oversample='2x';
   const contact=gain(1),out=s.out=gain(0);
   const [low,body,shelf,cut]=p.contour;
   const bandwidth=filter('lowpass',Math.min(cut,.44*ac.sampleRate),0,-1);
   head.connect(filter('highpass',low,0,-2))
       .connect(filter('peaking',215,body,.89)).connect(filter('highshelf',864,shelf))
       .connect(bandwidth).connect(contact).connect(out);
   if(wear===1||wear===2){
     const fray=wear===2;
     modulate(.74,fray ? .055 : .044,contact.gain);modulate(4.94,fray ? .032 : .013,contact.gain);
     // The pressure trace is a smoothed control signal, never a hard cut.
     const spool=source(ac.createBufferSource()),rub=ac.createBuffer(1,96000,8000);
     const trace=rub.getChannelData(0);
     const damage=fray?
       [[.67,.058,.18],[.763,.045,.27],[1.15,.14,.43],
       [2.43,.084,.29],[2.57,.05,.17],[3.16,.158,.32],[3.943,.112,.41],[4.147,.043,.28],
       [5.31,.087,.35],[6.18,.15,.34],[6.49,.116,.19],[7.815,.126,.39],
       [8.58,.046,.21],[8.73,.054,.28],[9.13,.12,.23],[10.89,.158,.41],[11.55,.068,.17]]:
       [[1.86,.126,.19],[3.943,.066,.31],[4.047,.023,.124],[6.18,.235,.17],[8.93,.093,.27],[11.55,.075,.145]];
     for(const [time,len,depth] of damage){
       for(let i=0;i<len*8000;i++)trace[Math.floor(time*8000)+i]=-depth*Math.sin(Math.PI*i/(len*8000))**2
     }
     spool.buffer=rub;spool.loop=true;spool.connect(contact.gain);
     if(fray)spool.connect(gain(2610)).connect(bandwidth.frequency);
     else spool.connect(gain(-.00018)).connect(motion.delayTime)
   }
   // Hiss stays on the recording and repeats exactly on playback.
   if(p.hiss>0){
     const hiss=source(ac.createBufferSource()),bed=gain(1.76);
     const buf=ac.createBuffer(2,Math.ceil(ac.sampleRate*2.73),ac.sampleRate);
     for(let c=0;c<2;c++){
       const a=buf.getChannelData(c);let speck=0,grain=0,fleck=0;
       for(let i=0;i<a.length;i++){
         if(Math.random()<(frayed?23:13)/ac.sampleRate)speck=(Math.random()-.5)*(frayed ? .095 : .021);
         speck*=.924;fleck+=.09*(speck-fleck);grain+=.019*(Math.random()-.5-grain);
         a[i]=p.hiss*((Math.random()-.5)*.017+grain*.095+(frayed?speck:fleck))
       }
     }
     hiss.buffer=buf;hiss.loop=true;
     hiss.connect(filter('highpass',470,0,-1)).connect(filter('lowpass',6150,0,-3)).connect(bed).connect(out);
     modulate(.37,.42,bed.gain);modulate(1.51,.07,bed.gain);
   }
   // Leave headroom for the encoder after EQ and hiss. The old mono
   // deck has a much lower fixed ceiling of its own.
   if(frayed)out.connect(s.sink);
   else out.connect(gain(.25)).connect(add(__pianoGuard(ac))).connect(s.sink);
   __tapeBus.connect(input);s.wired=true;
   for(const n of s.sources)n.start(now);
   out.gain.setValueAtTime(0,now).linearRampToValueAtTime(p.level,now+.035);
 }

 const state={ac,nodes:[],sources:[],sink};
 wire(state);
 return state
}
// Room, instrument and field are synchronized before the Lab compressor.
// Print mode uses the same gain staging as the live piano's recorder.
function roomBus(ac,destination){
 const bus=ac.createDynamicsCompressor();
 bus.threshold.value=-10;bus.ratio.value=4;bus.attack.value=.004;bus.release.value=.2;
 bus.connect(destination);
 return bus
}
// The longer performance shares ONE high-resolution piano track between all
// ten spaces. Rebuild the direct path from each Lab room's filter values.
// The short take already has these filters and its original width printed.
const profiles={
 "glass-choir": {
  "dry": 0.76,
  "high": 0.0,
  "body": 0.0,
  "roll": 32.0
 },
 "wire-room": {
  "dry": 0.8,
  "high": 0.0,
  "body": 0.0,
  "roll": 32.0
 },
 "ice-shelf": {
  "dry": 0.709,
  "high": 2.15,
  "body": -0.45,
  "roll": 54.0
 },
 "event-horizon": {
  "dry": 0.664,
  "high": -2.05,
  "body": 0.28,
  "roll": 46.0
 },
 "carriage": {
  "dry": 1.0
 },
 "peabody-library": {
  "dry": 0.747,
  "high": -0.17,
  "body": -0.38,
  "roll": 57.0
 },
 "grand-central": {
  "dry": 0.65,
  "high": -0.2,
  "body": -0.62,
  "roll": 64.0
 },
 "beach": {
  "dry": 0.863,
  "width": 0.81,
  "high": 0.55,
  "body": -0.65,
  "roll": 48.0
 },
 "subway": {
  "dry": 0.578,
  "high": 4.15,
  "body": 0.28,
  "roll": 106.0
 },
 "inchindown": {
  "dry": 0.566,
  "high": -0.54,
  "body": -0.7,
  "roll": 66.0
 }
};
function direct(ac,input,output,id,space){
 const room=profiles[id]||profiles.carriage;
 let signal=input;
 if(room.roll){
   for(const [type,hz,gain] of [['highpass',personal&&id==='subway'?67:room.roll,0],['peaking',960,room.body],['highshelf',1460,room.high]]){
     const f=ac.createBiquadFilter();
     f.type=type;f.frequency.value=hz;f.gain.value=gain;f.Q.value=type==='highpass'?-3:.81;
     signal=signal.connect(f)
   }
 }
 return window.PianoMix.microphone(ac,signal,output,room.width,space||id)
}

function stems(ac,tracks,values,output,loop,ended){
 const profile=profiles[tracks.room]||profiles.carriage;
 let position;
 const gain=ac.createGain();
 gain.connect(output);
 const levels=tracks.map(()=>ac.createGain());
 const echo=window.PianoMix.echoes(ac,tracks.space||tracks.room,levels[0],gain);
 const sources=tracks.map((buffer,i)=>{
   const src=ac.createBufferSource();
   src.buffer=buffer;src.loop=loop;src.loopStart=0;src.loopEnd=duration;
   if(i===0)position=direct(ac,src,levels[i],tracks.room,tracks.space);
   else src.connect(levels[i]);
   levels[i].connect(gain);
   return src
 });
 const group={
   gain,
   mix({wet,air,mic},immediate=false){
     const late=position(mic,immediate,wet),pad=1/Math.sqrt(Math.max(1,wet/100));
     if(echo)echo(air,immediate);
     const ratios=[profile.dry*pad,wet/100*late*pad,echo?0:air/100*1.24/3];
     levels.forEach((g,i)=>{
       if(immediate)g.gain.value=ratios[i];
       else g.gain.setTargetAtTime(ratios[i],ac.currentTime,i===2?.045:.021)
     })
   },
   fadeAir(){if(levels[2])levels[2].gain.setTargetAtTime(0,ac.currentTime,.025)},
   loop(value){sources.forEach(src=>src.loop=value)},
   start(when,offset){sources.forEach(src=>src.start(when,offset))},
   stop(when){sources.forEach(src=>{try{src.stop(when)}catch{}})}
 };
 if(ended){
   let left=sources.length;
   sources.forEach((src,i)=>src.onended=()=>{
     src.disconnect();levels[i].disconnect();
     if(!--left){gain.disconnect();ended(group)}
   })
 }
 group.mix(values,true);
 return group
}

// Share one source between heads. Delay-compensate each output so the attack
// stays on the same sample when the listener changes the tape. Leave flutter,
// echo, wear and drifting pitch untouched. Pause suspends the audio graph.
function rack(ac){
 const input=ac.createGain(),out=ac.createGain();
 const channels=order.map(index=>{
   const head=ac.createDelay(.08),trim=ac.createGain();
   head.delayTime.value=latency-headDelay(__tapeProfiles[index]);
   trim.gain.value=0;
   head.connect(trim).connect(out);
   connect(ac,input,head,index);
   return trim
 });
 out.gain.value=0;out.connect(ac.destination);
 return {input:roomBus(ac,input),out,channels}
}
async function record(tracks,values,i,match=false){
 const ac=new Offline(2,length+Math.round(.08*rate),rate),index=order[i];
 const sink=ac.createGain(),state=connect(ac,sink,ac.destination,index);
 const bus=roomBus(ac,sink);
 const group=stems(ac,tracks,values,bus,false);
 group.start(0,0);
 const result=await ac.startRendering();
 for(const n of state.nodes)n.disconnect();
 const level=personal&&match?trims[tracks.space][i]:1;
 const offset=Math.round(rate*(.006+headDelay(__tapeProfiles[index])));
 for(let ch=0;ch<2;ch++){
   const samples=result.getChannelData(ch);
   samples.copyWithin(0,offset,offset+length);
   for(let j=0;j<length;j++)samples[j]*=level*Math.min(1,j/480,(length-j-1)/(personal?Math.min(2400,length/8):12000))
 }
 return result
}
return {personal,rate,duration,length,title,piece,takes,longTake,trims,latency,rack,record,stems,decoder:()=>new Offline(2,128,rate)}
})();
