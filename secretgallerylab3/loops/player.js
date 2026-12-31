// Ordinary walks register original files directly. The optional comparison
// can still switch between single clips and packed walls or rooms.
window.makeLoopPlayer=function(mode,makeTexture,phone){
  const all=window.LoopSheets;
  const individual=!all&&mode==='clips';
  if(!individual&&(!all||!['clips','full','half'].includes(mode)))return null;
  const agent=window.navigator?.userAgent||'';
  const safari=/Safari/i.test(agent)&&!/(Chrome|Chromium|Android)/i.test(agent);
  const maxClips=(phone||safari)?5:8;
  const rooms=individual?null:window.RoomSheets;
  const requested=new URLSearchParams(location.search).get('pack');
  const split=rooms?.split?.length===2?rooms.split:null;
  let pack=rooms&&['room','split'].includes(requested)?requested:'wall';
  if(pack==='split'&&(!split||mode!=='full'))pack='room';
  const panel=new Map(), bindings=new Map(), streams=new Map();
  const failed=new Set(), wanted=new Set();
  const flow={opened:0,resumed:0,released:0,peak:0};
  let picks=[],selected=new Map(),listener=null,idle=true;
  const identity=[0,0,1,1];
  for(const group of all?.full||[]){
    const half=all.half.find(x=>x.key===group.key);
    const wall={key:group.key,budget:group.wallKey||group.key,full:group,half,members:[]};
    for(const t of group.tiles)panel.set(t.orig,{wall,id:t.id});
  }
  if(rooms)for(const group of rooms.full){
    const room={key:group.key,full:group,half:rooms.half.find(x=>x.key===group.key),members:[]};
    for(const t of group.tiles)panel.get(t.orig).room=room;
  }
  // Only green gallery art changes in Split. Singles (including Juggle &
  // Cut) and the other rooms continue to share their regular room bindings.
  for(const sheet of split||[]){
    const group={key:sheet.key,full:sheet,members:[]};
    for(const tile of sheet.tiles)panel.get(tile.orig).split=group;
  }
  function groupFor(m){
    if(m.wall.original||pack==='wall'||mode==='clips')return m.wall;
    return pack==='split'&&m.split?m.split:m.room;
  }
  function bind(v,path,draw,original=false){
    if(individual&&!original&&!panel.has(path)){
      // Register originals directly. No packed metadata or wall grouping is needed.
      panel.set(path,{id:path,wall:{key:path,budget:path,members:[]}});
    }
    // A relocated film can be part of a legacy comparison sheet. Bind its
    // new print independently so no other room can start its decoder.
    const info=original?{id:path,wall:{key:path,budget:path,original:true,members:[]}}:panel.get(path);
    if(!info)throw Error('No loop tile for '+path);
    const item={...info,v,path,draw,source:null};
    bindings.set(v,item);info.wall.members.push(item);info.room?.members.push(item);info.split?.members.push(item);
  }
  function rect(sheet,tile){
    const [x,y,w,h]=tile.rect;
    if(sheet.tiles.length===1)return identity;
    // The packer uses upper left coordinates. Three flips the texture vertically.
    return [(x+.5)/sheet.width,1-(y+h-.5)/sheet.height,(w-1)/sheet.width,(h-1)/sheet.height];
  }
  function desired(wall){
    // Full never pulls a second, lower-resolution sheet. On a decoder
    // error use just the visible original clips at their native dimensions.
    const sheet=mode==='clips'?null:wall[mode];
    return sheet&&!failed.has(sheet.src)?sheet:null;
  }
  function dispose(s){
    if(!streams.delete(s.path))return;
    flow.released++;
    const v=s.video;
    clearTimeout(s.timer);v.onplaying=v.onloadeddata=v.onerror=null;
    for(const member of s.members){
      if(member.source===s){member.source=null;member.draw(null,identity)}
    }
    v.pause();v.removeAttribute('src');v.load();v.remove();s.texture?.dispose();
  }
  function acquire(path,members,sheet,now,gesture){
    wanted.add(path);
    let s=streams.get(path);
    if(!s){
      const v=document.createElement('video');
      Object.assign(v,{muted:true,defaultMuted:true,loop:true,playsInline:true,disablePictureInPicture:true,preload:'auto'});
      v.setAttribute('muted','');v.setAttribute('playsinline','');v.setAttribute('aria-hidden','true');
      v.style.cssText='position:fixed;width:1px;height:1px;top:1px;left:1px;opacity:0;pointer-events:none';
      document.body.appendChild(v);
      s={video:v,path,members,sheet,born:now,last:now,retry:0,attached:false,busy:false};
      streams.set(path,s);flow.opened++;flow.peak=Math.max(flow.peak,streams.size);
      function fail(){
        if(streams.get(path)!==s)return;
        failed.add(path);dispose(s);
      }
      function attach(){
        if(!wanted.has(path)||streams.get(path)!==s||v.readyState<2)return;
        if(sheet&&(sheet.width!==v.videoWidth||sheet.height!==v.videoHeight)){fail();return}
        clearTimeout(s.timer);
        const texture=s.texture??=makeTexture(v);
        s.attached=true;
        for(const m of members){
          if(m.source===s)continue;
          const uv=sheet?rect(sheet,sheet.tiles.find(t=>t.id===m.id)):identity;
          m.source=s;m.draw(texture,uv);
        }
      }
      s.attach=attach;v.onloadeddata=v.onplaying=attach;v.onerror=fail;
      s.timer=setTimeout(()=>{if(!s.attached&&wanted.has(path)&&!s.blocked)fail()},16000);
      v.src=window.__walkAsset?.(path)||path;
    }
    s.last=now;s.layout=pack;s.quality=mode;
    const video=s.video;
    if(video.paused&&!s.busy&&(gesture||now>s.retry)){
      s.retry=now+1500;
      // An interrupted play() is normal on a fast turn. It shouldn't
      // block playback for 1.5 s when the visitor turns back.
      const reject=e=>{s.blocked=e?.name==='NotAllowedError';if(e?.name==='AbortError')s.retry=0;s.busy=false};
      try{
        if(s.attached)flow.resumed++;
        s.busy=true;
        Promise.resolve(video.play()).then(()=>{
          // Throttle failed autoplay attempts only. Turning away and back
          // must resume a cached stream even inside the retry window.
          s.blocked=false;s.busy=false;s.retry=0;
          if(!wanted.has(path))video.pause()
        },reject);
      }catch(e){reject(e)}
    }
    if(!s.attached||s.members.some(m=>m.source!==s))s.attach();
  }
  function sync(now,gesture){
    wanted.clear();
    const groups=mode!=='clips'&&pack!=='wall'?new Set([...selected.keys()].map(groupFor)):picks;
    for(const wall of groups){
      if(individual||wall.original){
        if(!failed.has(wall.key))acquire(wall.key,wall.members,null,now,gesture);
        continue;
      }
      const sheet=desired(wall);
      if(sheet)acquire(sheet.src,wall.members,sheet,now,gesture);
      else for(const m of wall.members)if(selected.has(m)&&!failed.has(m.path))acquire(m.path,[m],null,now,gesture);
    }
    // Only the most recently seen large sheet gets a return window.
    // Don't pin a second large buffer after changing quality or pack.
    let recent;
    for(const s of streams.values())if(!wanted.has(s.path)&&s.attached&&s.sheet?.tiles.length>3&&
      s.layout===pack&&s.quality===mode&&(!recent||s.last>recent.last))recent=s;
    for(const s of streams.values())if(!wanted.has(s.path)){
      if(!s.video.paused)s.video.pause();
      // Keep a paused frame on a visible panel until its replacement
      // has a decoded frame. Do not extend the cache for off-screen art.
      if(s.attached&&now-s.last<16000&&s.members.some(m=>m.source===s&&selected.has(m)&&!failed.has(m.path)))continue;
      const keep=s.sheet?.tiles.length>3&&s!==recent?350:s.attached?(phone?2200:5200):700;
      if(now-s.last>keep||streams.size>(phone?4:7))dispose(s);
    }
  }
  function tick(rows,now,gesture){
    idle=false;
    const chosen=[],visible=new Map(),walls=new Set();
    // The same projected-area and centre ranking drives all three modes.
    // Only admit an extra wall if a meaningful part of it is in frame.
    for(const row of rows){
      const m=bindings.get(row.v);if(!m)continue;
      if(individual||m.wall.original){
        if(!chosen.includes(m.wall)){
          if(chosen.length>=maxClips)continue;
          chosen.push(m.wall);
        }
        visible.set(m,true);
        continue;
      }
      if(!chosen.includes(m.wall)){
        // A native insert and its neighbouring tiles share one sightline.
        // Only open the extra stream when the insert itself is in view.
        if(!walls.has(m.wall.budget)){
          if(walls.size>=(phone?1:2))continue;
          if(walls.size&&!row.focus&&row.area<.003)continue;
          walls.add(m.wall.budget);
        }
        chosen.push(m.wall);
      }
      visible.set(m,true);
    }
    picks=chosen;selected=visible;sync(now,gesture);return new Set([...visible.keys()].map(m=>m.v));
  }
  function pause(){
    if(idle)return;
    idle=true;wanted.clear();picks=[];selected.clear();
    for(const s of streams.values())s.video.pause();
  }
  function setPack(value){
    if(individual||!rooms||!['wall','room','split'].includes(value))return;
    if(value==='split'){
      if(!split)return;
      mode='full';
    }
    pack=value;updateChoice();
  }
  function select(value){
    if(individual||!['clips','half','full'].includes(value))return;
    if(value===mode){if(!idle)sync(performance.now(),true);return}
    if(pack==='split'&&value!=='full')pack='room';
    mode=value;updateChoice();
  }
  function updateChoice(){
    failed.clear();
    const url=new URL(location.href);url.searchParams.set('loops',mode);
    if(pack==='wall')url.searchParams.delete('pack');else url.searchParams.set('pack',pack);
    history.replaceState(history.state,'',url.href);
    if(!idle)sync(performance.now(),true);
    listener?.();
  }
  function stats(){
    const s=[...streams.values()].filter(x=>wanted.has(x.path));
    const targets=[...selected.keys()].map(groupFor);
    return {...flow,attempted:streams.size,ready:[...streams.values()].filter(x=>x.attached).length,
      mode,pack,visible:selected.size,walls:[...new Set(picks.map(w=>w.budget))],
      playing:s.filter(x=>x.attached&&!x.video.paused).length,
      waiting:s.some(x=>!x.attached),blocked:s.some(x=>x.blocked),
      fallback:targets.some(w=>!w.original&&mode!=='clips'&&desired(w)!==w[mode]),
      error:[...selected.keys()].some(m=>failed.has(m.path)&&!desired(groupFor(m))),
      paths:s.map(x=>x.path),bound:bindings.size,retained:streams.size};
  }
  function installHUD(allowed){
    const bar=document.createElement('aside');
    bar.id='sheetControls';bar.hidden=true;bar.setAttribute('aria-label','Loop Sheet comparison');
    bar.innerHTML='<a href="/calebslain.comv4/secretgallerylab3/loops/" aria-label="All Loop Sheets">↖</a><div></div><output></output>';
    const cluster=bar.children[1],readout=bar.children[2];
    const packing=document.createElement('button');
    const toggleRoom=()=>setPack(pack==='wall'?'room':'wall');
    const toggleSplit=()=>setPack(pack==='split'?'room':'split');
    const splitButton=document.createElement('button');
    if(split){
      splitButton.type='button';splitButton.id='sheetSplit';
      splitButton.innerHTML='<kbd>5</kbd>Split';
      splitButton.title='Split the green gallery into two Full sheets';
      splitButton.setAttribute('aria-label',splitButton.title);
      splitButton.onclick=()=>{toggleSplit();splitButton.blur()};
    }
    if(rooms){
      packing.id='sheetPack';packing.type='button';packing.title='Switch between wall and whole-room sheets';
      packing.onclick=()=>{toggleRoom();packing.blur()};
      bar.insertBefore(packing,cluster);
    }
    let times=[],start=0,last=0,frames=0,fps=0;
    function reset(){
      times=[];start=last=frames=fps=0;
      for(const b of cluster.children)b.setAttribute('aria-pressed',String(b===splitButton?pack==='split':mode===b.dataset.size));
      const byRoom=pack!=='wall';
      packing.innerHTML='<kbd>4</kbd>'+(byRoom?'Room ⇄':'Wall ⇄');
      packing.setAttribute('aria-label',byRoom?'Switch to wall sheets':'Switch to whole room sheets');
      const q=new URLSearchParams(location.search);
      bar.firstChild.href='/calebslain.comv4/secretgallerylab3/loops/?at='+encodeURIComponent(q.get('at')||'documentary')+'&loops='+(mode==='half'?'half':'full')+(byRoom?'&pack='+pack:'');
      readout.value='Measuring…';
    }
    for(const [i,key] of ['clips','full','half'].entries()){
      const button=document.createElement('button');
      button.type='button';button.dataset.size=key;
      button.innerHTML='<kbd>'+(i+1)+'</kbd>'+key;
      button.onclick=()=>{select(key);button.blur()};
      cluster.appendChild(button);
    }
    if(split)cluster.insertBefore(splitButton,cluster.firstChild);
    listener=reset;reset();
    for(const ev of ['pointerdown','mousedown','touchstart','touchend','click'])bar.addEventListener(ev,e=>e.stopPropagation());
    (document.getElementById?.('actions73')||document.body).appendChild(bar);
    window.addEventListener('keydown',e=>{
      if(!allowed()||bar.hidden||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.repeat)return;
      if(!/^Digit[12345]$/.test(e.code)||(e.code==='Digit5'&&!split)||/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(e.code==='Digit4'){toggleRoom();return}
      if(e.code==='Digit5'){toggleSplit();return}
      select(['clips','full','half'][Number(e.code.at(-1))-1]);
    },true);
    // Measure displayed frame intervals on the gallery's own animation loop.
    return (now)=>{
      const enabled=allowed();
      if(bar.hidden===enabled){bar.hidden=!enabled;reset()}
      if(!enabled)return;
      if(!start){start=last=now;return}
      const dt=now-last;last=now;
      if(dt>0){times.push(dt);frames++}
      if(now-start<1100)return;
      const report=stats();
      fps=Math.round(frames*1000/(now-start));
      const p95=Math.round(times.sort((a,b)=>a-b)[Math.max(0,Math.ceil(times.length*.95)-1)]||0);
      const state=report.error?'Unavailable':report.blocked?'Tap to play':report.waiting?'Loading…':
        report.playing+' feed'+(report.playing===1?'':'s')+(report.fallback?' · fallback':'');
      const label=fps+' fps · '+p95+' ms · '+state;
      if(readout.value!==label)readout.value=label;
      readout.title='Frames per second · 95th percentile frame time · active wall videos';
      frames=0;start=now;times.length=0;
    };
  }
  function monitor(){
    document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();listener?.()}});
    window.addEventListener('pagehide',()=>{pause();for(const s of streams.values())dispose(s)});
  }
  return {bind,tick,pause,stats,select,setPack,installHUD,flow,monitor};
};
