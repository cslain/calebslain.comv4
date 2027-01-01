  /* ----- the three projects. One room, one film loaded at a time ----- */
  const KIT=[
    {slot:1,id:"driverless",orb:[0],wide:[0,.12,.86,.57],tall:[0,.10,.56,1.53],rest:"driverless-rest.png",name:"Driverless VR",dur:14,tilt:-.12,gain:1.25,tint:[.282,.069,.074]},
    {slot:0,id:"orson",orb:[0],wide:[0,-.02,1.25,.80],tall:[0,.02,.90,2.45],rest:"orson-rest-u.jpg",v:"-u",look:1,name:"Orson Welles VR",dur:14,tilt:.42,gain:1.5,house:1,tint:[.44,.44,.44]},
    {slot:2,id:"marshall",orb:[-.25],wide:[-.30,.10,.86,.57],tall:[-.70,.12,.44,1.21],rest:"marshall-rest-16.jpg",name:"Marshall VR",note:"Coming soon",soon:1,img:"marshall-soon-16.jpg",tilt:.06,gain:1.3,tint:[.10,.21,.60]}];
  /* the real films' home. null: every world plays its short clip (a Claude artifact cannot load from Cloudflare) */
  const REAL=/*REALBASE*/null;
  const FILMS={driverless:{dir:"sphere/",start:21,seconds:290.03,/* name, parts, bytes, type, sharp, and the second of film each part begins on (read from the files) */
    list:[["hevc2",19,183119768,'video/mp4; codecs="hvc1.1.6.L150.90, mp4a.40.2"',1,[20,30,44,62,77,87,97,114,136,158,170,177,184,205,213,219,225,231,240]],["avc2",19,189471097,'video/mp4; codecs="avc1.640033, mp4a.40.2"',1,[20,30,43,58,74,86,97,113,129,143,160,170,178,187,206,214,222,230,238]],["lite2",8,74454341,'video/mp4; codecs="avc1.640028, mp4a.40.2"',0,[0,30,66,98,133,168,204,233]]]}};
  const N=KIT.length,wrap=i=>(i%N+N)%N;
  for(const k of KIT){
    if(REAL&&FILMS[k.id]){const q=k.real={...FILMS[k.id],load:"idle",gen:0,loaded:0,total:0,bad:new Set};k.cold=!0;q.srcs=q.list.map(([name,n,bytes,mime,hi,t])=>({name,hi:!!hi,mime,bytes,t,parts:Array.from({length:n},(e,i)=>REAL+q.dir+"film-"+name+"-"+i+".mp4")}))}
    k.tint=new W(...k.tint);
    const c=document.createElement("canvas");c.width=c.height=2;k.still=new oi(c);k.still.minFilter=1008,k.still.anisotropy=4;
    const im=new Image;im.onload=()=>{k.still.dispose();k.still.image=im;k.still.needsUpdate=!0;Rn.initTexture(k.still);k.ready=!0;ready++};im.onerror=()=>{k.lost=!0;cdirty=!0};im.src="f/"+k.rest;
    const v=k.video=document.createElement("video");v.playsInline=!0,v.muted=!0,v.preload="none";
    const w=k.sv=document.createElement("video");w.playsInline=!0,w.muted=!0,w.loop=!0,w.preload="none";k.small=k.img?k.still:new mo(w);k.img||(k.small.minFilter=1008,k.small.magFilter=1006,k.small.generateMipmaps=!0,k.small.anisotropy=4);
    /* the full loop: the sphere at rest, and the marble as it comes to the eye. The small one is for marbles in the bowl */
    const h=k.hv=document.createElement("video");h.playsInline=!0,h.muted=!0,h.loop=!0,h.preload="none";k.hi=k.img?new oi(c):new mo(h);k.hi.minFilter=1008,k.hi.magFilter=1006,k.hi.generateMipmaps=!0,k.hi.anisotropy=8;k.hm=0;k.hf=!1;
    if(h.requestVideoFrameCallback){const f=()=>{k.hf=!0;h.requestVideoFrameCallback(f)};h.requestVideoFrameCallback(f)}else h.addEventListener("timeupdate",()=>{h.seeking||(k.hf=!0)});
    k.tex=new mo(v);k.tex.minFilter=1008,k.tex.magFilter=1006,k.tex.generateMipmaps=!0,k.tex.anisotropy=4;
    v.addEventListener("error",()=>{v.getAttribute("src")&&(k.lost=!0,cdirty=!0)});
    for(const e of["playing","pause","waiting"])v.addEventListener(e,()=>{cdirty=!0});
  }
  let ready=0,cdirty=!0,at=0,playing=!1,hot=null;
