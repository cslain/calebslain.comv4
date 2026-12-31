// Night Service. The original Traincar performance with the updated Clean and Light heads.
const Studio=(()=>{
'use strict';
const rate=48000,length=rate*29,Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
// Freeze the noise beds for repeatable switches, including after reload.
function randomSource(seed){
 const lib=Object.create(globalThis.Math);
 lib.random=()=>((seed=(lib.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 return lib
}
// Night Service. One performance for every deck. Notes are [MIDI, velocity,
// optional offset in milliseconds]. Release times include the pedal.
function performanceScore(){
 const notes=[];
 const hit=(t,hold,...keys)=>keys.forEach(([key,level,ms=0])=>{
   notes.push({key,level,start:t+ms/1000,release:t+hold})
 });
 // A0 to the high, open ninth. Leave the first hammer exposed.
 hit(.18,3.12,[21,.95],[33,.68,13],[40,.35,48]);
 hit(.98,2.31,[45,.52],[52,.42,19],[55,.39,30],[60,.57,51],[64,.47,67],[71,.77,101]);
 hit(2.16,.94,[76,.57]);hit(2.63,.47,[71,.43]);hit(3.04,.45,[72,.51]);
 // Fmaj9, then Cmaj9. Carry E in the upper voice.
 hit(3.58,3.03,[29,.88],[36,.62,16],[41,.52,27]);
 hit(3.68,2.74,[48,.46],[57,.54,8],[60,.41,18],[64,.55,32],[67,.56,43],[76,.76,67]);
 hit(5.17,1.21,[60,.44],[67,.43,12],[72,.61,28]);hit(5.96,.6,[69,.35]);
 hit(6.98,3.0,[24,1],[36,.75,15],[43,.5,36]);
 hit(7.17,2.52,[52,.63],[55,.48,9],[59,.49,20],[62,.62,34],[67,.73,49],[74,.75,68]);
 hit(8.61,1.04,[76,.48]);hit(9.06,.74,[79,.49]);hit(9.5,.37,[76,.34]);
 // A wide, suspended dominant, then a late inner resolution to B.
 hit(10.26,2.96,[31,.9],[38,.72,16],[43,.54,32],[50,.45,44],[55,.5,51],[57,.4,62],[62,.53,68],[69,.48,87],[74,.76,106]);
 hit(10.37,1.33,[60,.6]);hit(11.78,1.46,[59,.49],[67,.4,22],[71,.52,42]);
 // A much quieter reflection of the opening phrase.
 hit(13.77,2.95,[21,.64],[40,.3,156]);
 hit(14.55,1.73,[60,.37],[64,.34,29],[71,.47,71]);
 hit(15.25,.93,[81,.35]);hit(15.72,.68,[76,.24]);hit(16.15,.39,[72,.27]);
 // D minor ninth — E7 flat nine. The heaviest two-handed strikes.
 hit(16.98,3.05,[26,1],[38,.8,11],[45,.62,26],[53,.5,62],[57,.68,69],[60,.57,81],[65,.69,86],[69,.6,95],[76,.81,111]);
 hit(18.43,1.49,[48,.57],[53,.45,25],[57,.53,34],[64,.51,62],[69,.57,74],[72,.66,96]);
 hit(20.26,2.48,[28,.97],[35,.77,11],[40,.55,24],[47,.48,55],[56,.55,71],[62,.56,74],[65,.57,86],[71,.69,96],[76,.78,111]);
 hit(21.52,1.11,[64,.43],[68,.47,23],[74,.55,47]);
 // The silence before the low A is part of the take.
 hit(23.64,3.47,[21,1],[33,.8,9],[40,.51,29],[45,.48,67],[52,.57,116],[55,.44,155],[60,.61,189],[64,.54,221],[71,.71,263]);
 hit(24.81,2.33,[76,.46]);hit(25.53,1.65,[72,.33]);hit(26.01,1.24,[69,.42]);
 return notes
}

const __tapeProfiles=[
 {name:'Light',detail:'Lean stereo · fine hiss',
  roll:25,eq:[-.55,-.42,.07],lag:0,wow:[],
  bias:.041,drive:.42,echo:[],contour:[15,-.15,.18,18200],hiss:.15,level:.78},
 {name:'Worn',detail:'Warm saturation · soft flutter',
  roll:34,eq:[2.1,-1.35,.85],lag:.011,wow:[[.506,.00142],[.823,.00059],[5.67,.000049],[8.71,.000017]],
  threshold:-17,ratio:1.91,bias:.13,drive:1.52,echo:[[.142,2180,.19],[.293,1440,.076]],
  contour:[24,1.35,-3.8,5950],hiss:.57,level:.67},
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
async function capture(progress){
 const ac=new Offline(2,length,rate),Math=randomSource(983253);
 const __soft=1,__psD=new Map(),__psFetch=()=>{},__psDecode=()=>{},__pianoRooms={note(){},colourVoice(){}};
 var __pw=new Map;
// Per-sample attack trims for the bundled piano, A0..C8 in minor thirds.
// Partial leveling only, with a +6 dB ceiling. Use the sample that actually
// plays, including the nearby fallback on a cold start. No live analysis.
const __sampleTrim=[.85,.882,.833,.799,.946,.988,.854,.843,.978,.865,.830,1.332,1.669,.853,1.026,
 1,1.218,1.963,1.544,1.142,1.507,1.964,1.435,1.995,1.995,1.995,1.995,1.995,1.995,1.995];
function __pianoOn(ac,out,i,n,level=1){
 // A gentle narrowing of the Hijaz augmented second. MIDI keys keep their
 // identity for shared notes, sustain, recording and independent releases.
 const bend=typeof __scores!=='undefined'&&__scores[__minor]?.hijaz
    ? (i%12===3 ? .14 : i%12===6 ? -.14 : 0) : 0;
 __pianoRooms.note(n);__psFetch();// Never let one delayed download or decode split a chord into separate attacks.
 // Borrow a nearby real sample at the correct pitch on a cold key. If the
 // entire register is missing, the built-in piano voice covers this strike.
 let sm=21+3*Math.round((Math.min(108,Math.max(21,i))-21)/3);
 __psDecode(ac,sm);
 let sb=__psD?.get(sm);
 if(!sb&&__psD){
   let best=8;
   for(const [m,b] of __psD){
     const distance=Math.abs(m-i);
     if(b&&distance<best){sm=m;sb=b;best=distance}
   }
 }
 if(sb){let rel=ac.createGain(),v={amp:rel,oscs:[]},go=(b,t)=>{let src=ac.createBufferSource(),g=ac.createGain();src.buffer=b,src.playbackRate.value=Math.pow(2,(i+bend-sm)/12),g.gain.value=(__soft===2?1.19:__soft?1.6:3)*level*(__sampleTrim[(sm-21)/3]??1);if(__soft){let f=ac.createBiquadFilter();f.type="lowpass",f.frequency.value=Math.max(__soft===2?950:1800,440*2**((i+bend-69)/12)*(__soft===2?1.22:1.35)),f.Q.value=__soft===2?-2:.5,src.connect(f),f.connect(g);v.feed=f}else{src.connect(g);v.feed=g}
   v.key=i;v.root=sm;v.start=t;g.connect(rel);src.start(t);v.oscs.push(src);
   __pianoRooms.colourVoice(v,t,i+bend,level,g.gain.value)
 };rel.connect(out);go(sb,n);return v}let f=440*Math.pow(2,(i+bend-69)/12),x=Math.min(1,Math.max(0,(i-21)/87)),w=__pw.get(i);if(!w){let c=Math.max(2,Math.min(40,Math.floor(9e3/f))),p=.6+1.2*x,im=new Float32Array(c+1);for(let k=1;k<=c;k++)im[k]=(.25+.75*Math.abs(Math.sin(k*Math.PI/7.5)))/Math.pow(k,p)*Math.min(1,k*f/170);w=ac.createPeriodicWave(new Float32Array(c+1),im),__pw.set(i,w)}
let tau=2.4*Math.pow(.1,x),peak=.5+.25*Math.max(0,1-x*3),env=ac.createGain(),rel=ac.createGain(),lp=ac.createBiquadFilter(),hi=Math.min(11e3,f*14+1500),end=n+.45+tau*7,oscs=[];
if(__soft===2){hi=Math.min(hi,Math.max(950,f*1.22));level*=.74}
rel.gain.value=level;env.gain.setValueAtTime(0,n),env.gain.linearRampToValueAtTime(peak,n+.005),env.gain.setTargetAtTime(peak*.45,n+.005,.1),env.gain.setTargetAtTime(0,n+.45,tau);
lp.type="lowpass",lp.Q.value=.4,lp.frequency.setValueAtTime(hi,n),lp.frequency.setTargetAtTime(Math.min(hi,Math.max(500,f*5)),n+.01,.3+.5*(1-x));
for(let d of[-1.3,1.3]){let o=ac.createOscillator(),g=ac.createGain();o.setPeriodicWave(w),o.frequency.value=f,o.detune.value=d*(1+x),g.gain.value=.5,o.connect(g),g.connect(lp),o.start(n),o.stop(end),oscs.push(o)}
lp.connect(env);env.connect(rel);rel.connect(out);
 const fallback={amp:rel,oscs,end};
 __pianoRooms.colourVoice(fallback,n,i+bend,level);
 return fallback
}
function __pianoOff(ac,v,e){let n=ac.currentTime;v.releaseHalo?.(Math.min(.12,e*.4));if(v.tail)__dampTail(v);v.amp.gain.setTargetAtTime(0,n,e/3);for(let o of v.oscs)try{o.stop(n+2.5*e+.05)}catch{}}
  function carriage(sr){
   // Retain the original carriage hall, including browser normalization.
   const L=Math.floor(sr*3),ir=ac.createBuffer(2,L,sr);
   for(let c=0;c<2;c++){
     const d=ir.getChannelData(c);let y=0,env=1;
     // Interpolate the original envelope in 64-sample spans.
     for(let k=0;k<L;){
       const end=Math.min(L,k+64),target=Math.pow(1-end/L,2.6),step=(target-env)/(end-k);
       for(;k<end;k++,env+=step){
         const a=.25+.7*k/L;
         y+=(1-a)*((Math.random()*2-1)-y);
         d[k]=k<sr*.02?0:y*env
       }
     }
   }
   return ir
 }
 const notes=performanceScore(),roots=new Map();
 for(const n of notes){
   n.root=21+3*Math.round((n.key-21)/3);
   const duration=(n.release-n.start+.89)*2**((n.key-n.root)/12);
   roots.set(n.root,Math.max(roots.get(n.root)||0,duration))
 }
 // Only retain the portion of each stereo recording used by the score.
 // Start network requests together. Limit concurrent decoders so large
 // buffers from the full-length samples do not all coexist on phones.
 const queue=Array.from(roots,([m,duration])=>{
   const path='/calebslain.comv4/secretgallerylab3/media/piano/'+['C','Ds','Fs','A'][m%12/3]+(Math.floor(m/12)-1)+'.mp3';
   const bytes=fetch(path).then(res=>{
     if(!res.ok)throw Error('Cannot load '+path);
     return res.arrayBuffer()
   }).catch(()=>null);
   return {m,duration,path,bytes}
 });
 let loaded=0;
 async function load(){
   while(queue.length){
     const {m,duration,path,bytes}=queue.shift(),data=await bytes;
     if(!data)throw Error('Cannot load '+path);
     const decoded=await ac.decodeAudioData(data);
     const frames=Math.min(decoded.length,Math.ceil(duration*rate));
     const b=ac.createBuffer(decoded.numberOfChannels,frames,rate);
     for(let ch=0;ch<b.numberOfChannels;ch++)b.getChannelData(ch).set(decoded.getChannelData(ch).subarray(0,frames));
     __psD.set(m,b);progress(++loaded/roots.size)
   }
 }
 await Promise.all([load(),load(),load()]);
 const piano=ac.createGain(),wet=ac.createGain(),cv=ac.createConvolver(),bus=ac.createDynamicsCompressor();
 piano.gain.value=.55;wet.gain.value=.32;cv.normalize=true;cv.buffer=carriage(rate);
 bus.threshold.value=-10;bus.ratio.value=4;bus.attack.value=.004;bus.release.value=.2;
 piano.connect(bus).connect(ac.destination);piano.connect(cv).connect(wet).connect(bus);
 for(const {start,release,key,level} of notes){
   const voice=__pianoOn(ac,piano,key,start,level);
   __pianoOff({currentTime:release},voice,.30)
 }
 const buffer=await ac.startRendering();
 __psD.clear();return buffer
}
async function record(master,index){
 const Math=randomSource(101+index*31),ac=new Offline(2,length+.08*rate,rate);
 const __tapeWear=index,__tapeBus=ac.createGain(),src=ac.createBufferSource();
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
     else spool.connect(gain(-.00048)).connect(motion.delayTime)
   }
   // Hiss stays on the recording and repeats exactly on playback.
   if(p.hiss>0){
     const hiss=source(ac.createBufferSource()),bed=gain(1.76);
     const buf=ac.createBuffer(2,Math.ceil(ac.sampleRate*2.73),ac.sampleRate);
     for(let c=0;c<2;c++){
       const a=buf.getChannelData(c);let speck=0,grain=0;
       for(let i=0;i<a.length;i++){
         if(Math.random()<(frayed?23:13)/ac.sampleRate)speck=(Math.random()-.5)*(wear===2 ? .095 : .067);
         speck*=.924;grain+=.019*(Math.random()-.5-grain);
         a[i]=p.hiss*((Math.random()-.5)*.017+grain*.095+speck)
       }
     }
     hiss.buffer=buf;hiss.loop=true;
     hiss.connect(filter('highpass',470,0,-1)).connect(filter('lowpass',6150,0,-3)).connect(bed).connect(out);
     modulate(.37,.42,bed.gain);modulate(1.51,.07,bed.gain);
   }
   s.meter=add(ac.createAnalyser());s.meter.fftSize=1024;
   s.at=-1;s.buf=new Uint8Array(1024);s.levels=[];
   // Summarize the player's performance on the shelf. A passing train or
   // unattended waves alone must never qualify a recording for the list.
   s.meterSource=(s.acoustic==='beach'||s.acoustic==='subway')?Rh:out;
   s.meterSource.connect(s.meter);
   // Leave headroom for the encoder after EQ and hiss. The old mono
   // deck has a much lower fixed ceiling of its own.
   if(frayed)out.connect(s.sink);
   else out.connect(gain(.25)).connect(add(__pianoGuard(ac))).connect(s.sink);
   __tapeBus.connect(input);s.wired=true;
   for(const n of s.sources)n.start(now);
   out.gain.setValueAtTime(0,now).linearRampToValueAtTime(p.level,now+.035);
 }
 const s={ac,acoustic:'carriage',nodes:[],sources:[],sink:ac.destination};
 wire(s);
 src.buffer=master;src.connect(__tapeBus);src.start(0);
 const result=await ac.startRendering();
 for(const n of s.nodes)n.disconnect();
 const p=__tapeProfiles[index];
 // Remove only the fixed head spacing and compressor latency. The
 // flutter and the deliberately drifting heads stay in the print.
 const offset=Math.round(rate*(p.lag+(p.ratio ? .006 : 0)));
 return analyse(result,p,offset)
}
function analyse(result,p,offset=0){
 if(result.numberOfChannels!==2||result.length<length||result.sampleRate!==rate)throw Error('Unexpected tape format');
 let peak=0,power=0;
 const envelope=new Float32Array(290),meters=new Float32Array(length/480);
 for(let ch=0;ch<2;ch++){
   const a=result.getChannelData(ch);
   if(offset){a.copyWithin(0,offset,offset+length);a.fill(0,length)}
   let x1=0,x2=0,y1=0,y2=0,h1=0,h2=0;
   // Frequency-weighted energy of this identical performance at 48 kHz.
   for(let i=0;i<length;i++){
     if(offset)a[i]*=Math.min(1,i/480,(length-i-1)/12000);
     const x=a[i];
     const y=1.53512486*x-2.69169619*x1+1.19839281*x2+1.69065929*y1-.73248077*y2;
     const h=y-2*y1+y2+1.99004745*h1-.99007225*h2;
     power+=h*h;h2=h1;h1=h;y2=y1;y1=y;x2=x1;x1=x;
     peak=Math.max(peak,Math.abs(x));envelope[Math.floor(i/4800)]+=x*x;meters[Math.floor(i/480)]+=Math.abs(x);
   }
 }
 if(!Number.isFinite(power)||peak<1e-4)throw Error('Empty audio');
 return {buffer:result,peak,rms:Math.sqrt(power/(2*length)),envelope,meters,level:1,name:p.name}
}
function match(prints){
 const target=Math.min(...prints.map(p=>.88*p.rms/p.peak),prints[0].rms);
 for(const p of prints)p.level=target/p.rms
}
// 48 kHz PCM prints, compressed losslessly. Fall back
// to the same signal chain on platforms without FLAC decoding.
const order=[4,0,1,3,2];
async function loadPrint(i,decoder){
 const p=__tapeProfiles[order[i]];
 const response=await fetch(p.name.toLowerCase()+'.flac'+(i<2?'?v=37':''));
 if(!response.ok)throw Error('Tape download failed');
 return analyse(await decoder.decodeAudioData(await response.arrayBuffer()),p)
}
return {rate,length,duration:length/rate,record,capture,match,order,loadPrint,decoder:()=>new Offline(2,128,rate)}
})();
