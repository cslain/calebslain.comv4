// A length of exposed print blisters in the gate. Precompute the time at
// which each part of the emulsion gives way, so the edge doesn't boil at rest.
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>(x=clamp(x),x*x*(3-2*x))
const W=512,H=216
function* makeStock(){
 const field=new Float32Array(W*H),stock=new Uint8Array(W*H)
 let seed=79
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296-.5)
 for(const size of [48,19,8,3]){
  const stride=Math.ceil(W/size)+1,grid=Float32Array.from({length:stride*(Math.ceil(H/size)+1)},rand)
  for(let y=0;y<H;y++){
   if(y%12===0)yield
   const fy=ease(y%size/size),row=Math.floor(y/size)*stride
   for(let x=0;x<W;x++){
    const i=row+Math.floor(x/size),fx=ease(x%size/size)
    const a=grid[i]+(grid[i+1]-grid[i])*fx,b=grid[i+stride]+(grid[i+stride+1]-grid[i+stride])*fx
    field[y*W+x]+=(a+(b-a)*fy)*size*.0038
   }
  }
 }
 for(let y=0;y<H;y++){
  if(y%5===0)yield
  for(let x=0;x<W;x++){
   const i=y*W+x,u=x/W-.5,v=(y/H-.5)*.53,grain=rand()
   const edge=Math.min(y,H-1-y),sprocket=Math.abs((x+8)%22-11)
   const r=Math.min(Math.sqrt(u*u+v*v),.17+Math.sqrt((u+.265)**2+(v-.09)**2)*1.24,.25+Math.sqrt((u-.333)**2+(v+.12)**2)*1.3)
   field[i]=.065+1.37*r+field[i]+grain*.028
   const hole=edge>=5&&edge<=12&&sprocket<=5&&sprocket+Math.abs(edge-8.5)<8.5
   stock[i]=hole?247:edge<17?38:edge===18||x===13||x===W-14?142:92-70*(u*u+v*v)+grain*21
  }
 }
 return {field,stock}
}
// Spread the setup over the last few seconds of playback. A short or skipped
// screening can finish the work synchronously without waiting on a callback.
let stockData,building,scheduled=false
function advance(){
 if(stockData)return
 building??=makeStock()
 const part=building.next()
 if(part.done){stockData=part.value;building=null}
}
export function prepareLeader(){
 if(scheduled||stockData||!globalThis.requestAnimationFrame)return
 scheduled=true
 function next(){
  const stop=performance.now()+1.5
  for(let i=0;i<4&&!stockData;i++){
   advance()
   if(performance.now()>=stop)break
  }
  if(!stockData)requestAnimationFrame(next)
 }
 requestAnimationFrame(next)
}
export function leader(){
 const sheet=document.createElement('canvas')
 sheet.width=W;sheet.height=H
 const g=sheet.getContext('2d'),image=g.createImageData(W,H)
 while(!stockData)advance()
 const {field,stock}=stockData
 let frame=-1
 const palette=new Uint8ClampedArray(1024*3)
 function paint(age){
  const tick=Math.floor(age*24)
  if(tick===frame)return false
  frame=tick
  // Preheat just the first blister. The stock emerges from black underneath
  // it, then rejoins the original exposure curve by the sixth frame.
  const t=tick/24,tail=1-ease((t-.86)/.24)
  const gain=(.79+.21*ease(t/.115))*tail,print=ease(t/.148)*tail
  const exposure=t+.126*Math.pow(Math.max(0,1-t/.21),1.5)
  for(let i=0;i<1024;i++){
   const d=(i-512)/420
   const edge=Math.exp(-Math.abs(d)*17),ember=Math.exp(-Math.abs(d)*77)
   // Green halation, then a much narrower mint-white core. Keep the
   // outward spread, serrated rim and perforation mask of the same print.
   palette[i*3]=gain*(edge*23+ember*291)
   palette[i*3+1]=gain*(edge*344+ember*204)
   palette[i*3+2]=gain*(edge*148+ember*192)
  }
  const px=image.data
  for(let i=0,j=0;i<field.length;i++,j+=4){
   const d=field[i]-exposure+.05
   const index=Math.max(0,Math.min(1023,512+Math.floor(d*420)))*3
   const light=stock[i]*print*clamp(d*32)
   px[j]=palette[index]+light*.20
   px[j+1]=palette[index+1]+light
   px[j+2]=palette[index+2]+light*.61
   px[j+3]=255
  }
  g.putImageData(image,0,0)
  return true
 }
 return {sheet,paint}
}

// Give a screening on the project page the same physical end of reel.
// The projector itself wakes up when the visitor returns to the room.
export function closePrint(video){
 const {paint,sheet}=leader(),start=performance.now()
 const frame=video.parentNode
 frame.style.position='relative'
 sheet.style.cssText='position:absolute;top:0;left:0;width:100%;pointer-events:none;mix-blend-mode:screen'
 sheet.setAttribute('aria-hidden','true')
 frame.append(sheet)
 function expose(){
  const age=(performance.now()-start)/1000
  if(age>1.1||!video.isConnected||!video.ended||document.hidden){sheet.remove();return}
  sheet.style.height=video.offsetHeight+'px'
  paint(age);requestAnimationFrame(expose)
 }
 expose()
}

// Green fragments of the print wind into the moving lens. The resulting
// green pulse and sparks are tied to the gun, even with no wall in range.
export function drawIgnition(ctx,w,h,tip,aim,age,reduce){
 const x=(1+tip.x)*w/2,y=(1-tip.y)*h/2,z=Math.min(w,h)/760
 const dx=((1+aim.x)*w/2-x)/z,dy=((1-aim.y)*h/2-y)/z
 const heat=ease(age/.86),after=age-1.12,fire=ease((age-.77)/.35)*(1-ease(after/.49))
 const fade=(.18+.82*ease(age/.39))*(1-ease(after/.72))
 ctx.save()
 ctx.translate(x,y);ctx.scale(z,z);ctx.globalCompositeOperation='lighter'
 function glow(r,s,tint,alpha){
  ctx.save();ctx.globalAlpha=clamp(alpha);ctx.scale(1,s)
  const g=ctx.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,'#defff0');g.addColorStop(.09,tint+'be');g.addColorStop(.42,tint+'32');g.addColorStop(1,tint+'00')
  ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
 }
 glow(66+heat*40+33*fire,1,'#1efda1',fade*(reduce?.45:.85))
 if(!reduce){
  // One short anamorphic streak as the focus barrel seats.
  glow(70+210*fire,.024,'#71ffbd',fire*.83)
  const hash=i=>{const n=Math.sin(i*774.34)*632.7;return n-Math.floor(n)}
  for(let i=0;i<78;i++){
   const t=(age-.06-.63*hash(i+4))/.5
   if(t<=0||t>=1)continue
   const u=1-t,arc=t*u*3.25,a=i*2.4+t*2.2
   const ox=(hash(i+12)-.5)*314,oy=(hash(i+22)-.5)*141
   const px=u*(dx+ox)+arc*(38+62*hash(i+30))*Math.cos(a)
   const py=u*(dy+oy)+arc*65*Math.sin(a)
   ctx.save();ctx.translate(px,py);ctx.rotate(a+i+age*7)
   ctx.globalAlpha=Math.sin(t*Math.PI)*(.42+.51*hash(i-1))
   ctx.fillStyle=i%3?'#48ffad':'#dcfffc'
   ctx.fillRect(-.8,-1,1.5+1.8*hash(i+57),2+5*hash(i+40))
   ctx.restore()
  }
  if(after>0)for(let i=0;i<54;i++){
   const t=after-.072*hash(i+99),a=2.4*i,v=55+177*hash(i)
   if(t<=0)continue
   const alpha=1-t/(.29+hash(i+9)*.61)
   if(alpha<=0)continue
   const path=s=>[Math.cos(a)*v*s,(Math.sin(a)*v-38)*s+160*s*s]
   ctx.globalAlpha=alpha;ctx.strokeStyle=i%4?'#5fffc0':'#dcfffc';ctx.lineWidth=.8+hash(i+33)
   ctx.beginPath();ctx.moveTo(...path(Math.max(0,t-.036)));ctx.lineTo(...path(t));ctx.stroke()
  }
 }
 ctx.restore()
}
