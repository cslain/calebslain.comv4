  /* ----- Orson's whole film: titles, sound and credits, from his finished room (/magnificent-vr/, Rev 20). Its microphone, ON AIR sign and beam
     of light are that room's set and stay there. The picture is silent and is the clock; all sound follows it (orson-stage.js) ----- */
  const ORSON=KIT.findIndex(k=>k.real&&k.real.stage),OK_=KIT[ORSON],MG=u=>(window.__MG||"https://media.slainfilms.com/magnificent/")+u;
  const TT={on:!1,open:!1,t0:null,last:-1,wait:!1},PRE=7.8,END_LEN=18,CREDITS_AT=242.7;let STG=null,credited=!1,over=!1,oAsked=!1,ld=0,gReel=null,leadG=null,reelRaw=null,leadRaw=null,reelBuf=null,reelSrc=null,leadSrc=null;
  const ss_=(t,a,b)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)};
  /* asked for when his marble is lifted: about 16 MB of sound, the lettering and the titles' grain */
  function oLoad(){if(oAsked)return;oAsked=!0;STG=soundStage({base:MG("film/")});
    reelRaw=fetch(MG("film/reel.mp3")).then(r=>r.ok?r.arrayBuffer():Promise.reject());leadRaw=fetch(MG("film/lead-r17.mp3?2")).then(r=>r.ok?r.arrayBuffer():Promise.reject());reelRaw.catch(()=>{}),leadRaw.catch(()=>{});
    if(window.FontFace&&document.fonts)for(const[n,f,w]of[["OBC","barlow-condensed",700],["OBC","barlow-condensed",500],["OBS","barlow-semi-condensed",400],["OB","barlow",600]])
      new FontFace(n,"url("+MG("fonts/"+f+"-latin-"+w+"-normal.woff2")+")",{weight:w+""}).load().then(f=>{document.fonts.add(f);TT.last=-1},()=>{});
    const v=TT.v=document.createElement("video");v.crossOrigin="anonymous";v.muted=v.loop=v.playsInline=!0;v.preload="auto";v.addEventListener("playing",()=>{const t=new mo(v);t.wrapS=t.wrapT=1e3;t.generateMipmaps=!1;t.minFilter=1006;TU.grain.value=t;TU.real.value=1},{once:!0});v.src=MG("film/grain16.mp4")}
  /* everything he sounds goes through k.fg, which the deck already opens and shuts with the film, the mute and the distance */
  function oWire(k){actx=vp();if(!actx||k.wired||actx.state!=="running"||!STG)return;k.wired=!0;k.pan=null;k.fg=actx.createGain();k.fg.gain.value=0;k.fg.connect(actx.destination);
    const m=actx.createGain(),l=actx.createDynamicsCompressor();m.gain.value=2.95;l.threshold.value=-2,l.knee.value=0,l.ratio.value=20,l.attack.value=.003,l.release.value=.12;m.connect(l),l.connect(k.fg);STG.wire(actx,m);
    gReel=actx.createGain();gReel.gain.value=0;const p=gReel.pan_=actx.createPanner();p.panningModel="HRTF",p.rolloffFactor=0,p.distanceModel="linear";gReel.connect(p),p.connect(k.fg);leadG=actx.createGain();leadG.gain.value=0;leadG.connect(k.fg);
    reelRaw.then(b=>actx.decodeAudioData(b.slice(0))).then(b=>{reelBuf=b}).catch(()=>{})}
  const hush=s=>{if(!gReel)return;const t=actx.currentTime;for(const g of[gReel,leadG])g.gain.cancelScheduledValues(t),g.gain.setTargetAtTime(0,t,s);for(const q of[reelSrc,leadSrc])if(q)try{q.stop(t+s*6)}catch(e){}};
  /* the projector under the titles, behind you where a booth would be, and under the opening a chord that swells into the song */
  function reel(open,tries=0){if(!OK_.wired||!reelBuf){tries<60&&TT.on&&TT.open===open&&setTimeout(()=>{oWire(OK_);reel(open,tries+1)},80);return}
    const t=actx.currentTime,g=gReel.gain,v=open?2:.55,p=Mn.position;try{reelSrc&&reelSrc.stop()}catch(e){}reelSrc=actx.createBufferSource();reelSrc.buffer=reelBuf;reelSrc.connect(gReel);setPos(gReel.pan_,p.x+Math.sin(et.yaw)*.8,p.y+.1,p.z+Math.cos(et.yaw)*.8);
    g.cancelScheduledValues(t),g.setValueAtTime(0,t),g.linearRampToValueAtTime(v,t+.15);open||(g.setValueAtTime(v,t+END_LEN-2.5),g.linearRampToValueAtTime(0,t+END_LEN+1.5));reelSrc.start(t,.62);open||reelSrc.stop(t+END_LEN+2);
    if(open)leadRaw.then(b=>actx.decodeAudioData(b.slice(0))).then(d=>{const late=actx.currentTime-t;if(!TT.on||!TT.open||late>7)return;leadG.gain.cancelScheduledValues(0),leadG.gain.setValueAtTime(1,actx.currentTime);leadSrc=actx.createBufferSource();leadSrc.buffer=d;leadSrc.connect(leadG);leadSrc.start(actx.currentTime,late)}).catch(()=>{})}
  const OPENC=[[2.2,6.6,{kind:"title",a:"MAGNIFICENT VR",b:"TEST SHOOT"}]];
  const ENDC=[[1.2,6.2,{kind:"cast",dir:"CALEB SLAIN",rows:[["DAVID HENRY GERSON","ORSON WELLES"],["MICHAEL JUDE MURPHY","BOB WISE"],["TIM REDMOND","LYNN SHORES"]]}],
    [6.6,11.4,{kind:"crew",rows:[["DIRECTOR OF PHOTOGRAPHY","DREW DAWSON"],["PRODUCTION DESIGNER","TRAE KING"],["SET DECORATOR","CLARE KUTSKO"],["STYLIST","CHRISTOPHER ORRELL"],["HAIR AND MAKEUP","LAURIE HALLAK"],["GAFFER","JOSH DAY"],["KEY GRIP","DAVE HOFFMAN"],["SOUND MIXER","LANDON ORSILLO"]]}],
    [11.8,16.4,{kind:"credit",rows:[["PRODUCED BY","JENNETTE MacLACHLAN"],["EXECUTIVE PRODUCER","RHEA SCOTT"],["PRODUCTION COMPANY","LITTLE MINX"]]}]];
  const tcan=document.createElement("canvas");tcan.width=1600,tcan.height=1000;const tg=tcan.getContext("2d"),ttex=new oi(tcan);ttex.generateMipmaps=!0,ttex.minFilter=1008;ttex.userData.live=!0;
  function drawCard(c){
    tg.fillStyle="#000",tg.fillRect(0,0,1600,1000),tg.fillStyle="#f2f0ea",tg.textAlign="center",tg.textBaseline="alphabetic";if(!c)return;
    if(c.kind==="title"){tg.font="700 196px OBC",tg.letterSpacing="0.04em",tg.fillText(c.a,800,520),tg.fillRect(470,566,660,4),tg.font="400 64px OBS",tg.letterSpacing="0.42em",tg.fillText(c.b,814,672)}
    else if(c.kind==="credit"){const n=c.rows.length,top=500-(n-1)*120;c.rows.forEach(([k,v],i)=>{const y=top+i*240;tg.font="400 44px OBS",tg.letterSpacing="0.32em",tg.fillStyle="#bdbab2",tg.fillText(k,806,y-46);tg.font="600 78px OB",tg.letterSpacing="0.08em",tg.fillStyle="#f2f0ea",tg.fillText(v,800,y+36)})}
    else if(c.kind==="cast"){
      tg.font="400 40px OBS",tg.letterSpacing="0.32em",tg.fillStyle="#bdbab2",tg.fillText("DIRECTED BY",806,150),tg.font="700 104px OBC",tg.letterSpacing="0.05em",tg.fillStyle="#f2f0ea",tg.fillText(c.dir,803,252);
      tg.font="400 40px OBS",tg.letterSpacing="0.32em",tg.fillStyle="#bdbab2",tg.fillText("STARRING",806,392);
      c.rows.forEach(([a,b],i)=>{const y=482+i*166;tg.font="600 66px OB",tg.letterSpacing="0.06em",tg.fillStyle="#f2f0ea",tg.fillText(a,802,y),tg.font="500 44px OBC",tg.letterSpacing="0.2em",tg.fillStyle="#bdbab2",tg.fillText("AS "+b,804,y+54)})}
    else{const role=()=>{tg.font="400 38px OBS",tg.letterSpacing="0.2em",tg.fillStyle="#bdbab2"},name=()=>{tg.font="600 50px OB",tg.letterSpacing="0.06em",tg.fillStyle="#f2f0ea"};
      let wl=0,wr=0;for(const[k,v]of c.rows)role(),wl=Math.max(wl,tg.measureText(k).width-7.6),name(),wr=Math.max(wr,tg.measureText(v).width-3);const x=800+(wl-wr)/2;
      c.rows.forEach(([k,v],i)=>{const y=196+i*88;tg.textAlign="right",role(),tg.fillText(k,x-31+7.6,y),tg.textAlign="left",name(),tg.fillText(v,x+31,y+2)});tg.textAlign="center"}
    tg.letterSpacing="0px"}
  const TU={map:{value:ttex},grain:{value:U.grain.value},real:{value:0},goff:{value:new Se},bright:{value:0},weave:{value:new Se},dust:{value:0},seed:{value:0}};
  /* the card is thrown on the sphere itself: 53 by 33 degrees, raised 20 so it clears the deck. Written in the linear light the finishing chain expects */
  const CW=.93,CH=CW/1.6,UP=.35,card=new nt(new Vt(R-.04,64,40,1.5*Math.PI-CW/2,CW,Math.PI/2-CH/2-UP,CH),new pt({uniforms:TU,transparent:!0,depthWrite:!1,blending:2,side:1,
    vertexShader:"varying vec2 vUv;void main(){vUv=vec2(1.-uv.x,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`uniform sampler2D map,grain;uniform float bright,dust,seed,real;uniform vec2 goff,weave;varying vec2 vUv;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5453);}
 void main(){vec2 uv=vUv+weave;vec3 t=mix(texture2D(map,uv).rgb,texture2DLodEXT(map,uv,1.2).rgb,.5);
  vec2 q=(vUv-.5)*vec2(2.,1.6);float glow=1.-smoothstep(.15,.95,length(q));
  vec3 h1=texture2DLodEXT(map,uv,3.5).rgb,h2=texture2DLodEXT(map,uv,5.5).rgb;
  float g=texture2D(grain,vUv*vec2(1.1,.69)+goff).r-.5,g2=texture2D(grain,vUv*vec2(.55,.34)+goff.yx).r-.5;
  float gg=g*.75+g2*.65;if(real>.5)gg=(texture2D(grain,vUv).r-.5)*4.6;
  vec3 L=t*(.78+gg*1.45)+gg*.35*t;vec3 hal=h1*.45+h2*.4;
  vec3 base=L+hal*(.85+gg*.9)+vec3(.045)*glow*(1.+gg*2.2);
  float sp=step(.9998,h(floor(vUv*vec2(900.,560.))))*dust,sw=step(.99993,h(floor(vUv*vec2(700.,440.))+3.1))*dust;
  base+=(sw*.9-sp*.7)*glow*(1.-real);
  gl_FragColor=vec4(pow(clamp(base*bright,0.,1.),vec3(2.2))*1.25,1.);}`}));
  card.renderOrder=3,card.visible=!1,card.position.copy(center),G.add(card);
  function titles(open){TT.on=!0;TT.open=open;TT.t0=null;TT.last=-1;TT.wait=TT.skip=!1;let y=et.yaw;if(!open){const d=Math.atan2(Math.sin(y),Math.cos(y));Math.abs(d)<1.1&&(y=0)}card.rotation.y=y;card.visible=!0;TT.v&&TT.v.play().catch(()=>{});oWire(OK_);reel(open);cdirty=!0}
  function titlesOff(){TT.wait=!1;if(!TT.on)return;TT.on=!1;card.visible=!1;TT.v&&TT.v.pause();hush(.12);credited=!1;cdirty=!0}
  /* the film and its credits are done: back to the start of the bar, as the other films do */
  function oEnd(){titlesOff();const k=OK_;over=!1;credited=!1;k.video.pause();k.cold=!0;playing=!1;open=!0;k.done=!0;scrub=null;U.fade.value=0;U.dk.value=0;cdirty=!0}
  const oStop=()=>{titlesOff();STG&&STG.tick(0,!1,!1,0)};
  function oTick(dt,now){const k=OK_,v=k.video;if(KIT[at]!==k){U.dk.value=1;U.sh.value.z=0;U.bld.value=0;return}
    oLoad();
    if(TT.on){if(TT.t0===null)TT.t0=now;const q=now-TT.t0,len=TT.open?PRE:END_LEN,ft=Math.floor(now*24);
      /* a thin bar while his first sounds are still on their way. On a quick line they are here before it would show */
      const wt=TT.open&&q>.8&&!STG.ok&&!STG.bad;ld=wt?ld+(STG.part-ld)*Math.min(1,dt*4):0;
      if(ft!==TT.last){TT.last=ft;const c=(TT.open?OPENC:ENDC).find(x=>q>=x[0]&&q<x[1]);drawCard(c&&c[2]);if(wt)tg.fillStyle="#7d7b75",tg.fillRect(500,796,600,4),tg.fillStyle="#f2f0ea",tg.fillRect(500,790,600*ld,16);ttex.needsUpdate=!0;
        const inC=c?Math.min(1,(q-c[0])/.5,(c[1]-q)/.6):0,lead=TT.open&&q<2?(Math.random()<.5?.9:.15)*Math.min(1,q/.4):0,fd=wt?1:q>len-1.2?Math.max(0,(len-q)/1.2):1;
        TU.bright.value=Math.max(lead,wt?1:.45+inC*.55)*(.9+Math.random()*.12)*fd*Math.min(1,q/.25);TU.weave.value.set((Math.random()-.5)*.0025,(Math.random()-.5)*.004+(Math.random()<.03?.012:0));TU.goff.value.set(Math.random(),Math.random());TU.seed.value=Math.random()*100;TU.dust.value=Math.random()<.6?1:0}
      /* the film waits for its first sounds */
      if((q>=len||TT.skip)&&(!TT.open||STG.ok||STG.bad)){if(TT.open){TT.on=!1;card.visible=!1;TT.v&&TT.v.pause();TT.wait=!0}else oEnd()}}
    const vt=v.currentTime,run=playing&&!(TT.on&&TT.open)&&!k.cold&&!scrub,on=run&&!v.paused&&v.readyState>=2;
    if(run&&!v.seeking){if(vt<CREDITS_AT-.4){if(credited&&TT.on)titlesOff();credited=!1}else if(vt>=CREDITS_AT&&!credited)credited=!0,titles(!1);
      /* after a jump along the bar a browser may never say the film ended */if(vt>=k.real.seconds-.3){over=!0;v.paused||v.pause();TT.on||oEnd()}}
    /* the sphere goes black for the titles, and the film comes up out of it */
    if(TT.wait&&on){TT.wait=!1;U.fade.value=1;if(reelSrc&&actx){const t=actx.currentTime;gReel.gain.cancelScheduledValues(t),gReel.gain.setTargetAtTime(0,t+.3,1);try{reelSrc.stop(t+7)}catch(e){}}}
    const dark=TT.on&&TT.open||TT.wait||over,end=run?1-ss_(vt,240.5,245.1):1;U.dk.value=dark?Math.max(0,U.dk.value-dt/.9):Math.min(end,U.dk.value+dt/(U.fade.value>.99?2.4:1.2));
    /* 2:03 to 2:10, a shadow closes over him and hides the 2015 edit's hard cut. Scene 4's grain thickens */
    if(run&&vt>123.2&&vt<130)U.sh.value.set(-.06+.447*ss_(vt,123.2,125.42),.10+.337*ss_(vt,123.2,125.36),1);else U.sh.value.z=0;U.bld.value=run?ss_(vt,196,238):0;
    RED.copy(k.tint).multiplyScalar(1-.2*NIGHT.value);
    k.wired||playing&&oWire(k);const go=run&&!over&&!v.paused&&!v.seeking;STG.tick(vt,go&&v.readyState>=3,go,-et.yaw/(Math.PI/2))}
