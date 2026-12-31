// A shared brush for the test plate and the live, camera-projected afterimages.
export const names=['Fork lightning','Glass pulse','Ion trail','Aurora']
const {sin,cos,PI}=Math, cap=t=>Math.max(0,Math.min(1,t))
export function brush(c,type,age,x,y,X,Y,seed=1,power=1,amber=false,tier='half',solid=true,pixelScale=1){
 const L=Math.hypot(X-x,Y-y)
 if(L<1||age<0||age>1.45)return
 c.save();c.translate(x,y);c.rotate(Math.atan2(Y-y,X-x))
 // A pin flash is already the narrowest style. Further scaling it by
 // length and power left a 0.24-pixel core at common viewport sizes.
 const u=tier==='tap'?1:Math.min(1.4,Math.max(.5,L/415))*power
 c.scale(1,u);c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round'
 const fade=cap(1-age/1.45),flick=Math.floor(age*23)
 function hash(i){const z=sin(i*76.73+seed*7.1)*5654.3;return z-Math.floor(z)}
 function glow(x,y,r,color,a,stretch=1){
  if(a<=.003)return
  c.save();c.translate(x,y);c.scale(stretch,1)
  const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,color);g.addColorStop(.24,color+'8a');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.globalAlpha=cap(a);c.fillRect(-r,-r,r*2,r*2);c.restore()
 }
 function stroke(pts,color,width,a){
  if(a<=.002)return
  c.beginPath();c.moveTo(...pts[0]);for(let j=1;j<pts.length;j++)c.lineTo(...pts[j])
  c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=cap(a);c.stroke()
 }
 function thread(p,a,w=1){
  stroke(p,(amber?'#a23602':'#007942'),20*w,.155*a);stroke(p,(amber?'#ff7109':'#00d969'),8*w,.32*a)
  stroke(p,(amber?'#ffc45a':'#71ff8b'),3*w,.81*a);stroke(p,(amber?'#fffffd':'#edfff8'),1.26*w,a)
 }
 if(tier==='tap'){
  const a=cap(1-age/.19)
  thread([[0,0],[L,0]],a*.85,Math.max(.85,1/(1.26*pixelScale)))
  glow(0,0,23,'#65ffbf',a)
  glow(L,0,19,'#49ff9b',cap(1-age/.25))
  glow(L,0,5,'#f4fffd',a)
  c.restore();return
 }
 if(amber){
  const hot=cap(power-1),flash=cap(1-age*4)
  glow(0,0,44+hot*35,'#ff9b22',flash,.9)
  glow(0,0,17+hot*17,'#fffbea',flash*hot,1.6)
 }
 const axis=[[0,0],[L,0]],run=cap(age/.39)
 glow(0,0,72,(amber?'#ff9618':'#21ff8a'),cap(1-age*4));glow(0,0,16,(amber?'#fff8da':'#ebfff1'),cap(1-age*4))
 if(type===0){
  const burst=cap(1-age*2.2),p=[]
  for(let j=0;j<=44;j++){
   const t=j/44,step=Math.min(4,flick)
   const h=(sin(17*t+seed+step)*10+sin(41*t+seed*2)*6+(hash(j+step*77)-.5)*16)*sin(PI*t)
   p.push([t*L,h-age*11*sin(PI*t)])
   if(j%5===2){
    let b=[p[j]]
    for(let k=1;k<=7;k++)b.push([t*L+k*7,k*(hash(j)*8+2)*(j%2?1:-1)+h+8*hash(k*j)])
    thread(b,burst*.73,.37)
   }
  }
  thread(p,.15*fade**4+burst*(.69+.31*cos(age*65)),1.16)
  stroke(p,(amber?'#fff0ba':'#88ffcb'),.87,fade**4)
 }else if(type===1){
  thread(axis,cap(1-age*5),.86);const d=L*run
  thread([[0,0],[d,0]],fade**3,.84)
  for(let j=0;j<10;j++)glow(d-j*7,0,16-j,(amber?'#ff8a12':'#16f879'),.35*fade,2)
  glow(d,0,42,(amber?'#ffd36c':'#abff75'),fade,1.45);glow(d,0,8,(amber?'#fffff9':'#efffee'),fade*2,3)
  for(let j=0;j<5;j++){
   const t=age-j*.065;if(t<0||t>.7)continue
   c.beginPath();c.ellipse(L*j*.166+L*.12,0,2+t*8,4+t*44,0,0,PI*2)
   c.lineWidth=1.6-t;c.strokeStyle=(amber?'#ffe4ac':'#86ffc8');c.globalAlpha=cap(1-t*1.5)*.75;c.stroke()
  }
 }else if(type===2){
  thread(axis,cap(1-age*4),.51)
  for(let i=0;i<146;i++){
   const q=hash(i),t=age-q*.12
   if(t<0)continue
   const a=cap(1-t/(.43+hash(i+89)))*(.23+.77*hash(i+33))
   const px=L*q+sin(t*6+i)*t*17,py=(hash(i-2)-.5)*(12+68*t)-t*18
   if(i%5===0)glow(px,py,22,i%2?(amber?'#ffaf32':'#55ed63'):(amber?'#ff7420':'#2199d4'),.48*a,1.5)
   stroke([[px,py],[px+2+hash(i+13)*10,py+t*4*cos(i)]],i%4?(amber?'#ffce61':'#93ff95'):(amber?'#fffadb':'#b2edff'),.6+hash(i)*1.45,a)
  }
 }else{
  for(let j=0;j<22;j++){
   const p=[],s=hash(j),b=hash(j-9)
   for(let k=0;k<=55;k++){
    const t=k/55
    p.push([t*L,(sin(10*t-age*6+s*2)+.36*sin(21*t+age*8+b))*sin(t*PI)*(6+age*34)+(b-.5)*(14+age*30)-age*age*20])
   }
   stroke(p,[(amber?'#d75b0c':'#139788'),(amber?'#ffd869':'#a8ff45'),(amber?'#ff9525':'#1efa86'),(amber?'#ffefcf':'#31a4ec')][j%4],1+5*b,fade**2*.16)
  }
  thread(axis,cap(1-age*2.5),1.45)
 }
 if(power>1){
  const q=power-1,blast=cap(1-age/(.22+.28*q))
  for(let j=0;j<2+q*5;j++){
   const line=[[0,0]]
   for(let n=1;n<=31;n++){
    const t=n/31,h=sin(PI*t)*(sin(t*13+seed+j+flick)*21+sin(t*33+j*4)*6+19*(hash(n+j*52+flick)-.5))
    line.push([t*L,h])
    if(n%9===3){
     const fork=[[t*L,h]],dir=hash(j*n+flick)>.5?1:-1
     for(let k=1;k<=7;k++)fork.push([t*L+4*k+hash(n*k)*9,h+dir*k*(3+4*hash(j+k))])
     thread(fork,blast*.59*q,.34)
    }
   }
   stroke(line,(amber?'#ff7413':'#157efe'),6,blast*q*.13);thread(line,blast*q*.71,.48)
  }
  glow(L,0,78,(amber?'#ffd590':'#56dcff'),blast*q,.94)
 }
 if(tier==='full'){
  // Persistent seeds keep the hot flecks on continuous paths across frames.
  for(let i=0;i<31;i++){
   const dt=age-.105*hash(i+401)
   if(dt<0)continue
   const progress=.06+.88*hash(i+80),side=i%2?1:-1
   const px=L*progress+dt*29,py=side*(2+dt*(14+hash(i+200)*54))
   const alpha=cap(1-dt/(.26+.48*hash(i+90)))
   stroke([[px,py],[px+2,py+side*1.2]],i%3?'#8effc2':'#c1faff',1,alpha)
   if(i%4===0)glow(px,py,6,'#19faab',alpha*.5)
  }
  if(solid)for(let i=0;i<12;i++){
   const dt=age-.04*hash(i+52),a=2.4*i,v=54+hash(i+8)*112
   if(dt<0)continue
   const path=t=>[L+cos(a)*v*t,sin(a)*v*t*.58+t*t*92]
   const alpha=cap(1-dt/(.34+.29*hash(i+8)))
   stroke([path(Math.max(0,dt-.036)),path(dt)],'#fff5c0',1,alpha)
   glow(...path(dt),4,'#ffb759',alpha*.67)
  }
 }
 const hit=age
 if(hit>=0){
  glow(L,0,58,(amber?'#ff9224':'#00dc7a'),cap(1-hit*1.7));glow(L,0,13,(amber?'#fffff5':'#edffcc'),cap(1-hit*3))
  for(let j=0;j<(tier==='full'?5:21);j++){
   const a=j*2.4,r=(15+hash(j)*80)*hit
   stroke([[L+r*cos(a),r*sin(a)+hit*hit*29],[L+1.17*r*cos(a),r*1.17*sin(a)+hit*hit*29]],(amber?'#ffd697':'#9affa8'),1.3,cap(1-hit*1.55))
  }
 }
 c.restore()
}
// Camera-space corona circles the moving muzzle. One small canvas regardless of viewport.
export function corona(display){
 const pane=document.createElement('canvas'),c=pane.getContext('2d')
 pane.width=pane.height=360
 const show=display(pane)
 return (p,q,t,amber=false,height=innerHeight)=>{
  if(!p){show(false);return}
  show(true,p,Math.min(254,height*.32))
  c.setTransform(1,0,0,1,180,180);c.clearRect(-180,-180,360,360)
  c.globalCompositeOperation='lighter'
  const r=28+97*q,g=c.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,amber?'#fff8e3':'#efffff');g.addColorStop(.1,amber?'#ffe2a0':'#89ffde');g.addColorStop(.3,amber?'#ff821867':'#12f99370');g.addColorStop(1,amber?'#ed591000':'#0389ff00')
  c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r)
  for(let j=0;j<5+q*9;j++){
   let a=j*2.4+t*(j%2?2:-2),len=r*(.32+.78*Math.random())
   c.beginPath();c.moveTo(0,0)
   for(let k=1;k<10;k++){
    a+=.29*(Math.random()-.34)
    let d=len*k/10
    c.lineTo(d*cos(a)+Math.random()*8,d*sin(a)+Math.random()*8)
   }
   c.strokeStyle=amber?'#f7953029':'#0fffa129';c.lineWidth=5;c.stroke()
   c.strokeStyle=amber?(j%3?'#ffd194df':'#ffe4bbc4'):j%3?'#abffdede':'#82caffbf';c.lineWidth=.7+q*.66;c.stroke()
  }
 }
}

// The gallery owns the clock and the shot list. Draw the two reference
// additive layers in its existing frame, with the held prop still to come.
export function createBeamPass(T,drawIgnition){
 const rays=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const c=document.createElement('canvas'),ctx=c.getContext('2d')
 const a=new T.Vector3(),b=new T.Vector3(),size=new T.Vector2()
 let w,h
 function plane(source){
  const map=new T.CanvasTexture(source)
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  mesh.position.z=-.5;mesh.visible=false;mesh.frustumCulled=false;rays.add(mesh)
  let priorW,priorH
  return (visible,p,width,height=width)=>{
   mesh.visible=visible
   if(!visible)return
   if(p){mesh.position.set(p.x,p.y,-.5);mesh.scale.set(width/w,height/h,1)}
   else{mesh.position.set(0,0,-.5);mesh.scale.set(1,1,1)}
   // WebGL2 texture storage is immutable. Resize only when changing
   // backing size, never while simply following the moving lens.
   if(priorW&&(priorW!==source.width||priorH!==source.height))map.dispose()
   priorW=source.width;priorH=source.height
   map.needsUpdate=true
  }
 }
 const show=plane(c),glow=corona(plane)
 const centre=new T.Vector2()
 // Only the lens and the short path from the reticle to it light up
 // during the transformation. Keep the original brush in CSS pixels
 // and move a bounded texture with it instead of copying the viewport.
 function ignition(tip,aim,age,reduce,d){
  const z=Math.min(w,h)/760,x=(1+tip.x)*w/2,y=(1-tip.y)*h/2
  const ax=(1+aim.x)*w/2,ay=(1-aim.y)*h/2
  // Include the 280-unit anamorphic streak, the bending paths of the
  // print flecks and the full ballistic fall of the last few sparks.
  const left=Math.max(0,Math.min(x-284*z,ax-168*z))
  const right=Math.min(w,Math.max(x+284*z,ax+168*z))
  const top=Math.max(0,Math.min(y-146*z,ay-135*z))
  const bottom=Math.min(h,Math.max(y+380*z,ay+135*z))
  const cw=Math.min(960,Math.ceil(w*d)),ch=Math.min(640,Math.ceil(h*d))
  if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
  const scale=Math.min(d,cw/Math.max(1,right-left),ch/Math.max(1,bottom-top))
  const cx=(left+right)/2,cy=(top+bottom)/2
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cw,ch)
  ctx.setTransform(scale,0,0,scale,cw/2-cx*scale,ch/2-cy*scale)
  drawIgnition(ctx,w,h,tip,aim,age,reduce)
  show(true,centre.set(cx*2/w-1,1-cy*2/h),cw/scale,ch/scale)
 }
 // White surfaces leave little headroom for additive light. Lay a soft
 // emerald stroke under just the pin, using a few triangles in pixel
 // coordinates. The existing additive core and impact stay on top.
 const rims=[],pixels=new T.Group()
 rays.add(pixels)
 function rim(slot,x,y,X,Y,age,d){
  const dx=X-x,dy=y-Y,len=Math.hypot(dx,dy)
  if(len<1)return
  let mesh=rims[slot]
  if(!mesh){
   const g=new T.PlaneGeometry(1,1,1,8),colors=[]
   for(const alpha of [0,.16,.64,.94,1,.94,.64,.16,0]){
    colors.push(1,1,1,alpha,1,1,1,alpha)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
   const mat=new T.MeshBasicMaterial({color:0x005c41,vertexColors:true,transparent:true,
    depthTest:false,depthWrite:false,toneMapped:false})
   mesh=rims[slot]=new T.Mesh(g,mat)
   mesh.name='Pin penumbra';mesh.frustumCulled=false;mesh.renderOrder=-1
   pixels.add(mesh)
  }
  mesh.position.set((x+X-w)/2,(h-y-Y)/2,-.5)
  mesh.rotation.z=Math.atan2(dy,dx)
  mesh.scale.set(len,Math.max(7,7/d),1)
  mesh.material.opacity=.8*cap(1-age/.19)
  mesh.visible=true
 }
 function pass(gl,cam,tip,aim,shots,q,now,white,age,reduce){
  if(gl.getSize)gl.getSize(size)
  else gl.getDrawingBufferSize(size)
  w=size.x;h=size.y
  if(!w||!h)return
  let used=0
  for(const mesh of rims)mesh.visible=false
  pixels.scale.set(2/w,2/h,1)
  // Don't upload an empty full-screen texture for another 1.2 s
  // after the last pin flash has faded.
  const beam=shots.some(s=>s.white===white&&now-s.time<1.45&&
   (s.tier!=='tap'||s.tapStart==null||now-s.tapStart<.25))
  const visible=age>=0||beam
  if(visible){
   const d=Math.min(1.6,globalThis.devicePixelRatio||1,Math.sqrt(1700000/(w*h)))
   if(!beam){
    ignition(tip,aim,age,reduce,d)
    glow(null,0,now,false,h)
    gl.render(rays,flat)
    return
   }
   if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){
    c.width=Math.round(w*d);c.height=Math.round(h*d)
   }
   ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
   for(const s of shots){
    if(s.white!==white||now-s.time>=1.45)continue
    a.copy(s.from).project(cam);b.copy(s.to).project(cam)
    if(a.z< -1||b.z< -1||a.z>1||b.z>1||Math.abs(a.x)+Math.abs(a.y)>6)continue
    // A busy impact frame can outlast the entire 190 ms pin beam.
    // Keep discharge, sound, burn and cooldown on the input clock; only
    // the short visible envelope starts with its first presentation.
    const elapsed=s.tier==='tap'?now-(s.tapStart??=now):now-s.time
    if(s.tier==='tap'&&elapsed>=.25)continue
    const x=(1+a.x)*w/2,y=(1-a.y)*h/2,X=(1+b.x)*w/2,Y=(1-b.y)*h/2
    if(white&&s.tier==='tap'&&elapsed<.19)rim(used++,x,y,X,Y,elapsed,d)
    brush(ctx,s.style,elapsed,x,y,X,Y,
     s.seed,s.power,false,s.tier,s.solid,d)
   }
   if(age>=0)drawIgnition(ctx,w,h,tip,aim,age,reduce)
  }
  show(visible)
  glow(q>0?tip:null,q,now,false,h)
  if(visible||q>0)gl.render(rays,flat)
 }
 pass.dispose=()=>{
  rays.traverse(mesh=>{
   if(!mesh.isMesh)return
   mesh.material.map?.dispose();mesh.material.dispose();mesh.geometry.dispose()
  })
  rims.length=0
  rays.clear()
 }
 return pass
}
