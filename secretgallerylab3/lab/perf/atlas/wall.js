'use strict';
const el = id=>document.getElementById(id);
const canvas=el('screen'), gl=canvas.getContext('webgl2',{alpha:false,antialias:false});
const frame=el('frame'), play=el('play'), statusBox=el('status');
let data, mode, loaded=false, playing=false, token=0, clips=[], program, uDst, uSrc, animation, dirty=true;
const fps=24000/1001;
function init(){
  if (!gl) throw Error('This comparison needs WebGL 2.');
  const shader=(type,src)=>{
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);gl.compileShader(sh);
    if (!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
  };
  program=gl.createProgram();
  shader(gl.VERTEX_SHADER,`#version 300 es
    uniform vec4 dst,src;
    out vec2 uv;
    void main(){
      vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);
      uv=src.xy+src.zw*p;
      gl_Position=vec4((dst.xy+p*dst.zw)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform sampler2D video;
    in vec2 uv;
    out vec4 color;
    void main(){color=texture(video,uv);}`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);uDst=gl.getUniformLocation(program,'dst');uSrc=gl.getUniformLocation(program,'src');
  gl.clearColor(36/255,41/255,37/255,1);
}
function draw(){
  if(!loaded) return;
  const vertical=innerWidth<=650;
  const width=Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2));
  const height=Math.round(width*(vertical?1.74:.238));
  if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;dirty=true;}
  if(!dirty&&!clips.some(c=>c.newFrame)) return;
  dirty=false;gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT);
  for (const c of clips){
    if(!c.newFrame) continue;
    gl.bindTexture(gl.TEXTURE_2D,c.tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c.video);
    c.newFrame=false;c.uploads++;
  }
  const dst=vertical ? [[0,0,1,.32328],[0,.33836,1,.32328],[0,.67672,1,.32328]]
                     : [[0,.169,.28,.662],[.29,.004,.42,.992],[.72,.169,.28,.662]];
  for(let i=0;i<3;i++){
    const c=clips[mode==='atlas'?0:i];
    const {videoWidth:w,videoHeight:h}=c.video;
    const [x,y,tw,th]=mode==='atlas'?data.rects[i]:[0,0,w,h];
    // Interpolate between texel centers so linear filtering cannot sample the neighboring tile.
    gl.bindTexture(gl.TEXTURE_2D,c.tex);
    gl.uniform4f(uSrc,(x+.5)/w,(y+.5)/h,(tw-1)/w,(th-1)/h);
    gl.uniform4fv(uDst,dst[i]);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
}
function paint(){
  for(const c of clips) c.newFrame=true;
  draw();
}
function time(n){
  frame.value=Math.max(0,Math.min(115,n));
  el('clock').textContent=(+frame.value+1)+' / 116';
}
function tick(){
  if(!playing) return;
  for(const c of clips) if(!c.video.requestVideoFrameCallback)c.newFrame=true;
  time(Math.floor(clips[0].video.currentTime*fps));
  draw();animation=requestAnimationFrame(tick);
}
function stop(){
  playing=false;cancelAnimationFrame(animation);play.textContent='Play';
  for(const c of clips)c.video.pause();
}
async function start(){
  if(!loaded)return;
  const original=token;
  statusBox.textContent='';
  try{
    await Promise.all(clips.map(c=>c.video.play()));
    if(token!==original || clips.some(c=>c.video.paused))return;
    playing=true;play.textContent='Pause';cancelAnimationFrame(animation);tick();
  }catch(e){if(token===original){stop();statusBox.textContent='Playback was blocked. Tap Play to try again.';}}
}
function seek(){
  stop();time(+frame.value);
  for(const c of clips)c.video.currentTime=(+frame.value+.25)/fps;
}
function dispose(){
  stop();loaded=false;
  for(const c of clips){
    if(c.watch)c.video.cancelVideoFrameCallback(c.watch);
    c.video.removeAttribute('src');c.video.load();gl.deleteTexture(c.tex);
  }
  clips=[];
}
async function select(next, run){
  const id=++token;
  dispose();mode=next;
  play.disabled=frame.disabled=true;statusBox.textContent='Loading previews…';
  for(const m of ['matched','atlas'])el(m).setAttribute('aria-pressed',m===mode);
  const group=data[mode];
  el('streams').textContent=group.files.length;el('bytes').textContent=(group.bytes/1e6).toFixed(2)+' MB';
  el('pps').textContent=group.nominalMPs.toFixed(2)+' million';
  const tasks=group.files.map(file=>new Promise((resolve,reject)=>{
    const video=document.createElement('video');
    video.muted=video.loop=video.playsInline=true;video.preload='auto';
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const c={video,tex,newFrame:true,uploads:0};clips.push(c);
    video.onerror=()=>reject(Error('Cannot read '+file.file+'. Serve the folder over HTTP with its MP4 files.'));
    video.onloadeddata=()=>{
      if(id!==token)return;
      if(video.videoWidth!==file.width||video.videoHeight!==file.height)return reject(Error('Unexpected preview size.'));
      const watch=()=>{if(id!==token)return;c.newFrame=true;c.watch=video.requestVideoFrameCallback(watch);};
      if(video.requestVideoFrameCallback)watch();
      video.onseeked=()=>{if(id===token){c.newFrame=true;draw();resolve();}};
      if(+frame.value>0) video.currentTime=(+frame.value+.25)/fps;
      else resolve();
    };
    video.src=file.file;
  }));
  try{
    await Promise.all(tasks);
    if(id!==token)return;
    loaded=true;play.disabled=frame.disabled=false;statusBox.textContent='';paint();
    if(run)await start();
  }catch(e){if(id===token){dispose();statusBox.textContent=e.message;}}
}
play.onclick=()=>{if(playing)seek();else start();};
frame.oninput=seek;
for(const m of ['matched','atlas']) el(m).onclick=()=>{if(data && (mode!==m || !loaded))select(m,playing);};
addEventListener('resize',()=>{dirty=true;draw();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
(async()=>{
  try{
    init();data=await (await fetch('measurements.json')).json();await select('atlas',true);
  }catch(e){statusBox.textContent=e.message+' Open the comparison through a local web server.';}
})();
