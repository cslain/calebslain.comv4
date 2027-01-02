/* From Orson's finished room (src/stage.js in its artifact, Rev 20), unchanged but for the fallback in get(). Keep the two in step. */
/* ----- the sound stage: the whole film, on one clock -----
   Music is plain stereo. Turning your head never changes its level or its tone.
   Voices are clean mono objects at a place in the picture. A plain head model puts them there: the far ear hears a voice up to .66 ms
   later, quieter and duller, and the near ear hears it untouched. Look away and the direct voice steps back about 4 dB and loses a
   little top, while the room it stands in comes up around it, so it moves off without going missing.
   Scene 1's voices travel round you on the path of the 2015 corner mix, over its sound design in four corners.
   In scene 2 each man is whole in his own room. In the other room he is in the receiver, at the place of the man holding it.
   Every piece is decoded whole and laid on a single clock that follows the picture, so no two sounds can slide against each other.
   Shared by the radio room and the 360 player. o: {base} */
function soundStage(o){
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),cl=(a,b,x)=>Math.max(a,Math.min(b,x)),ss=(a,b,x)=>{x=cl(0,1,(x-a)/(b-a));return x*x*(3-2*x)},dB=x=>10**(x/20);
  /* The newest six files of his room sit beside its page on calebslain.com, where another site may not read them. Each is asked for in the bucket first;
     until it is there, the bucket's own earlier copy of the same piece plays. "?2": a browser that asked before they were uploaded (Jan 2, 2027) keeps its "not found" for hours */
  const OLD={"s2-os-r18.mp3":"s2-os-r7.mp3","s2-wp-r18.mp3":"s2-wp-r7.mp3","s2-ph-r18.mp3":"s2-ph-r7.mp3","mus3-r18.mp3":"mus3-r9.mp3","rad3-front-r18.mp3":"rad3-front-r9.mp3","rad3-back-r18.mp3":"rad3-back-r9.mp3"};
  const get=async u=>{o.ask=(o.ask||0)+1;const b=await get_(u);o.got=(o.got||0)+1;return b},get_=async u=>{if(OLD[u]){try{const r=await fetch(o.base+u+"?2");if(r.ok)return await r.arrayBuffer()}catch(e){}u=OLD[u];o.old=(o.old||0)+1}for(let k=0;;k++){try{const r=await fetch(o.base+u);if(!r.ok)throw new Error(u);return await r.arrayBuffer()}catch(e){if(k>=12)throw e;await wait(Math.min(8e3,600*2**k))}}};
  const OA=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  /* where each voice stands: [film second, how far across the picture]. .5 is the middle, .75 a quarter turn to the right, 1 behind */
  const VOICE1=[[9.5,0.69],[10.3,0.653],[11.1,0.656],[11.9,0.708],[12.7,0.75],[16.7,0.762],[17.5,0.813],[18.3,0.85],[19.1,0.874],[19.9,0.908],[20.7,0.954],[22.3,0.965],[23.1,1.32],[23.9,1.337],[24.7,1.326],[25.5,1.295],[26.3,1.255],[27.1,1.224],[27.9,1.194],[28.7,1.156],[29.5,1.127],[30.3,1.113],[31.1,1.07],[31.9,1.047],[32.7,1.029],[33.5,1.018],[35.1,1.065]],
    ORSON=[[42,.44],[77,.455],[84,.445],[93,.46],[96,.455],[98,.405],[101,.33],[103,.315],[118,.33],[121,.295]],
    SHORES=[[78,.41],[84,.40],[87,.5],[90,.555],[99,.56],[103,.52],[107,.47],[121,.5]],WISE=[[42,.80]],FRONT=[[0,.5]],FACE=[[0,.588]];
  const at=(K,t)=>{if(t<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(t<K[i][0]){const a=K[i-1],b=K[i];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}return K[K.length-1][1]};
  /* f0: the film second a piece's file starts on. music: this zone is score, played as it is. */
  const Z=[{t0:0,end:43.8,f0:0,files:["v1-r6.mp3","d1-front-r6.mp3","d1-back-r6.mp3"]},
    {t0:42,end:126.5,f0:42,files:["s2-os-r18.mp3","s2-wp-r18.mp3","s2-ph-r18.mp3","s2-rio-r7.mp3","s2-booth-r7.mp3"]},
    {t0:126.2,end:193.6,f0:125.95,files:["v3-r6.mp3"]},{t0:193.6,end:251.4,f0:193.35,files:["v4-r7.mp3"]},
    {t0:0,end:48,f0:0,music:1,files:["mus1-r7.mp3"]},{t0:48,end:126.2,f0:47.75,music:1,files:["mus2-r7.mp3"]},
    {t0:126.2,end:193.6,f0:125.95,music:1,files:["mus3-r18.mp3"]},{t0:193.6,end:251.4,f0:193.35,music:1,files:["mus4-r9.mp3"]},
    /* scene 3: the music as a broadcast, from four places round the hall. It takes over from the plain score with his voice and hands back as he signs off */
    {t0:126.2,end:193.6,f0:125.95,hall:1,files:["rad3-front-r18.mp3","rad3-back-r18.mp3"]}];
  const z1=Z[0],z2=Z[1],z3=Z[2],z4=Z[3],m1=Z[4],C={on:!1,t:0,v:0,rate:1,d:0,seen:0,jump:0,jumps:0,pv:0};
  const S={ok:!1,bad:!1,zones:Z,clock:C,w:0,get part(){return(o.got||0)/Math.max(1,o.ask||1)}};
  for(const z of Z)Object.assign(z,{bytes:null,buf:null,busy:!1,src:null,shut:!1,pts:[],L:[],R:[]});
  let ctx,out,rooms=null,irs=null;
  const decode=(x,rate)=>new Promise((y,n)=>{const p=new OA(2,1,rate).decodeAudioData(x.slice(0),y,n);p&&p.catch&&p.catch(n)});
  /* the rooms, simulated from their size and walls: the void, Orson's hotel room, Wise's projection booth */
  S.wire=(c,to)=>{ctx=c;out=to;rooms=[0,1,2].map(()=>{const g=c.createGain();g.gain.value=1;return g});
    irs=irs||Promise.all(["ir-void.wav","ir-rio.wav","ir-booth.wav"].map(get));
    irs.then(b=>Promise.all(b.map(x=>decode(x,c.sampleRate)))).then(b=>b.forEach((h,i)=>{const v=c.createConvolver();v.normalize=!1;v.buffer=h;rooms[i].connect(v);v.connect(to)})).catch(()=>{irs=null})};
  const fetchZ=z=>z.bytes||(z.bytes=Promise.all(z.files.map(get)).catch(e=>{z.bytes=null;throw e}));
  const need=async z=>{if(z.buf||z.busy)return;z.busy=!0;try{const b=await fetchZ(z),rate=ctx?ctx.sampleRate:48e3;z.buf=await Promise.all(b.map(x=>decode(x,rate)))}catch(e){await wait(3e3);if((z===z1||z===m1)&&!S.ok)S.bad=!0}z.busy=!1};
  S.ready=OA?Promise.all([need(z1),need(m1)]).then(()=>{S.ok=!!(z1.buf&&m1.buf);(async()=>{for(const z of Z)await fetchZ(z).catch(()=>{})})()}):Promise.resolve(S.bad=!0);
  const gain=(v,to)=>{const g=ctx.createGain();g.gain.value=v;to&&g.connect(to);return g},shelf=f=>{const n=ctx.createBiquadFilter();n.type="highshelf";n.frequency.value=f;return n};
  function stop(z){if(!z.src)return;const t=ctx.currentTime,g=z.env.gain;g.cancelScheduledValues(t+.05);g.setTargetAtTime(0,t+.05,.018);for(const s of z.src)try{s.stop(t+.2)}catch(e){}z.src=null}   /* a little ahead of now, so a busy page never turns a fade into a cut */
  /* a voice at a place. wet: how much of the room it carries when you face it, in dB */
  function point(z,K,to,wet){
    const g=gain(0),dry=gain(1),air=shelf(3200),mg=ctx.createChannelMerger(2),send=gain(0,z.wetEnv[to||0]);g.connect(dry);dry.connect(air);g.connect(send);
    const ear=[0,1].map(ch=>{const d=ctx.createDelay(.01),h=shelf(1700),e=gain(1);air.connect(d);d.connect(h);h.connect(e);e.connect(mg,0,ch);return{d:d.delayTime,h:h.gain,e:e.gain}});
    mg.connect(z.env);const p={g:g.gain,in:g,K,wet,dry:dry.gain,air:air.gain,send:send.gain,ear};z.pts.push(p);return p}
  function placeAll(z,vt,yaw,t){
    const set=(p,v,k)=>z.fresh?p.setValueAtTime(v,t):p.setTargetAtTime(v,t,k||.04);
    for(const p of z.pts){const th=2*Math.PI*(at(p.K,vt)-.5)-yaw*Math.PI/2,s=Math.sin(th),a=Math.pow((1-Math.cos(th))/2,1.25),f=Math.asin(s),itd=.000255*(f+s);
      set(p.dry,dB(-4.2*a));set(p.air,-3.5*a);set(p.send,dB(p.wet+8*a));
      p.ear.forEach((e,c)=>{const far=c?-s:s,k=Math.max(0,far);set(e.d,.001+(far>0?Math.abs(itd):0),.06);set(e.h,-11*Math.pow(k,1.3));set(e.e,dB(far>0?-3*k:1.2*-far))})}}
  /* one corner: a channel that each ear picks up by the way you face */
  const corner=(z,mg,from,ch,k)=>{const l=gain(0),r=gain(0);from.connect(l,ch);from.connect(r,ch);l.connect(mg,0,0);r.connect(mg,0,1);z.L[k]=l.gain;z.R[k]=r.gain};
  /* c: the film second the sound clock is on at context time t */
  function start(z,c,t){
    const early=c+.07<z.t0,v0=early?Math.max(z.f0,z.t0-.03):c+.07,when=t+(v0-c)/C.rate,g=z.env=ctx.createGain(),e=g.gain,seam=t+(z.t0-c)/C.rate;e.value=0;g.connect(out);
    e.setValueAtTime(0,t);early?(e.setValueAtTime(0,Math.max(t,seam-.01)),e.linearRampToValueAtTime(1,seam+.01)):(e.setValueAtTime(0,when),e.linearRampToValueAtTime(1,when+.03));
    z.src=z.buf.map(b=>{const s=ctx.createBufferSource();s.buffer=b;s.playbackRate.value=C.rate;return s});z.pts=[];
    const split=n=>{const sp=ctx.createChannelSplitter(2);z.src[n].connect(sp);return sp};
    if(z.music)z.src[0].connect(g);
    else{z.wetEnv=z===z2?[rooms[1],rooms[2]]:[rooms[0]];
      if(z===z1){z.src[0].connect(point(z,VOICE1,0,-11).in);const mg=ctx.createChannelMerger(2),f=split(1),b=split(2);mg.connect(g);corner(z,mg,f,0,0);corner(z,mg,f,1,1);corner(z,mg,b,0,2);corner(z,mg,b,1,3)}
      else if(z===z2){const os=split(0),wp=split(1);
        z.orson=point(z,ORSON,0,-12.5);z.shores=point(z,SHORES,0,-10);z.inO=point(z,ORSON,0,-19);z.wise=point(z,WISE,1,-11);z.inW=point(z,WISE,1,-19);
        os.connect(z.orson.in,0);os.connect(z.shores.in,1);wp.connect(z.wise.in,0);wp.connect(z.inO.in,1);z.src[2].connect(z.inW.in);
        z.rio=gain(0,g);z.src[3].connect(z.rio);z.booth=gain(0,g);z.src[4].connect(z.booth);
        z.rioFar=point(z,[[0,.42]],0,-14);z.src[3].connect(z.rioFar.in);z.boothFar=point(z,[[0,.8]],1,-14);z.src[4].connect(z.boothFar.in)}   /* the other room, small and over there */
      else if(z.hall){const f=split(0),b=split(1);[[f,0,.375,-10.5],[f,1,.625,-10.5],[b,0,.875,-6.5],[b,1,1.125,-6.5]].forEach(([s,c,u,w])=>s.connect(point(z,[[0,u]],0,w).in,c))}
      else z.src[0].connect(point(z,z===z3?FRONT:FACE,0,z===z3?-16:-14).in)}
    for(const s of z.src)s.start(when,v0-z.f0);z.fresh=!0;z.shut=!1}
  /* vt: the picture's time. run: is it moving. stalled: it stopped by itself. yaw: quarter turns to the right of the picture's middle */
  S.tick=(vt,run,stalled,yaw)=>{
    if(!ctx)return;const t=ctx.currentTime,want=vt+(ctx.outputLatency||0)+(ctx.baseLatency||0);
    for(const z of Z){if(vt>z.t0-25&&vt<z.end)need(z);else if(z!==z1&&z!==m1&&z.buf&&!z.src&&(vt<z.t0-40||vt>z.end+8))z.buf=null}
    if(!run&&stalled&&vt>C.pv&&vt-C.pv<.5)run=!0;C.pv=vt;                    /* the picture is still moving, whatever the player reports */
    if(run)C.seen=t;else if(C.on&&stalled&&t-C.seen<.3)return;            /* a hiccup under a third of a second does not break the sound */
    if(!run){if(C.on)for(const z of Z)stop(z);C.on=!1;return}
    if(!C.on)Object.assign(C,{on:!0,t,v:want,rate:1,d:0});
    else{C.v+=(t-C.t)*C.rate;C.t=t;const e=C.v-want;C.d+=(e-C.d)*.05;
      if(Math.abs(e)>.35||Math.abs(C.d)>.055&&t-C.jump>2){for(const z of Z)stop(z);C.v=want;C.d=0;C.rate=1;C.jump=t;C.jumps++}
      else{const q=Math.abs(C.d)>.025?1-Math.sign(C.d)*.005:Math.abs(C.d)<.006?1:C.rate;if(q!==C.rate){C.rate=q;for(const z of Z)if(z.src)for(const s of z.src)s.playbackRate.setValueAtTime(q,t)}}}
    const c=C.v;
    for(const z of Z){
      if(z.src&&(c>=z.end+.06||c<z.t0-.3))z.shut?z.src=null:stop(z);
      if(!z.src){if(!z.buf||c<z.t0-.25||c>z.end-.12)continue;start(z,c,t)}
      if(!z.shut&&c>z.end-.2){z.shut=!0;const te=t+(z.end-c)/C.rate,g=z.env.gain;g.setValueAtTime(1,Math.max(t,te-.01));g.linearRampToValueAtTime(0,te+.01);for(const s of z.src)s.stop(te+.05)}
      if(z.music){z.fresh=!1;continue}
      const set=(p,v)=>z.fresh?p.setValueAtTime(v,t):p.setTargetAtTime(v,t,.04);
      if(z===z2){let u=(.5+yaw/4)%1;u<0&&(u+=1);u<.3&&(u+=1);const w=S.w=ss(.55,.735,u)*(1-ss(.955,1.185,u));   /* 0 in Orson's room, 1 in Wise's */
        const h=ss(.22,.78,w);   /* voices change hands in the middle of the turn, rooms take the whole of it */
        set(z.orson.g,1-h);set(z.shores.g,1-h);set(z.inO.g,1-h);set(z.wise.g,h);set(z.inW.g,h);
        set(z.rio.gain,Math.cos(w*Math.PI/2));set(z.booth.gain,Math.sin(w*Math.PI/2));set(z.rioFar.g,.2*w);set(z.boothFar.g,.2*(1-w))}
      else{if(z===z1){const w=j=>{let a=(yaw-j)%4;a=a>2?a-4:a<-2?a+4:a;return Math.abs(a)<1?Math.cos(a*Math.PI/2):0};for(let k=0;k<4;k++){set(z.L[k],w(k));set(z.R[k],w(k-1))}}
        for(const p of z.pts)set(p.g,1)}
      placeAll(z,vt,yaw,t);z.fresh=!1}};
  S.slip=vt=>ctx&&C.on?C.v+(ctx.currentTime-C.t)*C.rate-vt-(ctx.outputLatency||0)-(ctx.baseLatency||0):0;
  return S}
/* 2:03 to 2:10. The 2015 edit cuts Orson to black in one frame at 2:05.8 and his shirt breaks up before it. A shadow closes in from the left as he
   walks into it, so he is gone by 2:05.4, and it rests just inside the film's own iris. Sets the shade's dark and clear edges, across the picture */
const SHUT=(v,t)=>{const e=(a,b)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)};t>123.2&&t<130?v.set(-.06+.447*e(123.2,125.42),.10+.337*e(123.2,125.36)):v.set(-2,-1)};
/* The film's pieces were joined with their clocks up to 70 ms off. Every one-second fragment is laid down at its true time instead, counted from
   the start of the film, so picture and sound meet from the first frame to the last. FIRST: each part's first fragment. */
const FIRST=[0,10,42,63,81,98,113,148,171,191,206,223],GOP=1.001;
function fragments(buf,part){
  const b=new Uint8Array(buf),v=new DataView(buf),out=[];let i=0,head=0,k=FIRST[part];
  const type=p=>String.fromCharCode(b[p+4],b[p+5],b[p+6],b[p+7]),size=p=>v.getUint32(p)===1?Number(v.getBigUint64(p+8)):v.getUint32(p)||b.length-p;
  const find=(p,end,name)=>{while(p<end){if(type(p)===name)return p;p+=size(p)}return-1};
  while(i<b.length){const n=size(i),T=type(i);
    if(T==="moof"){const tr=find(i+8,i+n,"traf"),te=tr+size(tr),td=find(tr+8,te,"tfdt"),ru=find(tr+8,te,"trun"),ver=b[td+8];
      const dts=ver?Number(v.getBigUint64(td+12)):v.getUint32(td+12),fl=v.getUint32(ru+8)&0xffffff;let p=ru+16;fl&1&&(p+=4);fl&4&&(p+=4);fl&0x100&&(p+=4);fl&0x200&&(p+=4);fl&0x400&&(p+=4);
      const first=(dts+(fl&0x800?v.getInt32(p):0))/3e4,m=i+n,end=m+size(m);
      const sh=k++*GOP-first+1e-4;out.push({data:buf.slice(head,end),shift:Math.abs(sh)<.5?sh:0});head=i=end;continue}
    i+=n}
  return out}
