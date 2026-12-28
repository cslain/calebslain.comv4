// Five door styles for the locked east door of the 4.0 train, all built in code (geometry and canvas textures, no downloads).
// 4.0's door group (window.__WXD, `Fe` in the train code) holds the leaf: 0.76 m wide, 1.962 m high, 3 cm thick, centred at
// (0, .989, .38) in the group, its face toward the aisle along -x. Each style is a group built in the leaf's own frame
// (x across the leaf toward the handle side, y up, z out of its face) and turned onto the door. Showing a style hides 4.0's own leaf.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import GMETA from './glyphs/glyphs.js';
// The alien glyph atlas (glyphs/atlas.webp): white glyphs on clear, tinted once per colour on first use
const GLY=await new Promise(res=>{const i=new Image();i.onload=()=>res({img:i,meta:GMETA,tints:{}});i.onerror=()=>{console.warn('glyph atlas failed to load');res(null)};i.src='lab/worx/glyphs/atlas.webp'});
function glyphTint(col){if(!GLY)return null;if(!GLY.tints[col]){const c=document.createElement('canvas');c.width=GLY.img.width;c.height=GLY.img.height;const x=c.getContext('2d');x.drawImage(GLY.img,0,0);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,c.width,c.height);GLY.tints[col]=c}return GLY.tints[col]}
function drawGlyph(x,set,i,cx,cy,size,col='#1eea8c'){if(x===NOOP)return;const s=GLY?.meta.sets[set];if(!s)return;const j=s.start+((i%s.count)+s.count)%s.count,C=GLY.meta.cell,cols=GLY.meta.cols;x.drawImage(glyphCell(col,j),cx-size/2,cy-size/2,size,size)}
/* Dec 16 (phone crash): one glyph cell tinted at a time and kept (96 px, 36 KB each). glyphTint made a 3072 x 4032 canvas (50 MB) per colour and kept it for the visit */
const GCELL={};function glyphCell(col,j){const k=col+'|'+j;let c=GCELL[k];if(!c){const C=GLY.meta.cell,cols=GLY.meta.cols;c=document.createElement('canvas');c.width=c.height=C;const x=c.getContext('2d');x.drawImage(GLY.img,(j%cols)*C,Math.floor(j/cols)*C,C,C,0,0,C,C);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,C,C);GCELL[k]=c}return c}

const W=.76,H=1.962,T=.03,DH=.1693;   // TALL DOOR build: the portal doors are DH taller, growing upward, so the main mandala's centre meets a 1.66 m eye
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]};
/* Dec 17: every texture this file makes is listed in MADE, so the phone start-up can send them to the graphics card a few at a time (warmSteps) instead of all on the first draw */
const MADE=[];
const tex=(c,srgb=true)=>{if(c.pk!=null)return packTex(c);const t=new THREE.CanvasTexture(c);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;MADE.push(t);return t};
/* Dec 16 (phone crash): a painted canvas drawn once is not needed once the graphics card has it. freeUploaded() shrinks each registered canvas to 1 px after the texture's first upload (no version bump, so nothing is sent again) */
const FREE=[];const freeAfterUpload=t=>(FREE.push(t),t);
function freeUploaded(ren){for(let i=FREE.length;i--;){const t=FREE[i],p=ren.properties.has(t)?ren.properties.get(t):null;if(p&&t.version>0&&p.__version===t.version){FREE.splice(i,1);const c=t.image;if(c&&c.width>1){c.width=c.height=1}}}}
/* Test (Dec 28, ?astc=1, phones): the door's still pictures come ready made from lab/worx/baked/door.bin (made by tools/bake-door.py) in the graphics chip's own compressed form (ASTC, about a ninth of the memory), and are not painted at all.
   While the door is built (PK.on) a canvas for a still picture is a stand-in: it takes every drawing call and does nothing, and tex() hands out the ready picture. They are asked for in the same order on every build, so the order is their name.
   The one picture redrawn every frame (the belts) and what is drawn into it stay real canvases. window.__BAKE (the baking tool only) keeps the real canvases and collects them */
const PK={on:false,n:0,pack:null,bake:window.__BAKE},NOOP=new Proxy(()=>{},{get:(t,k)=>k==='measureText'?()=>({width:0}):k===Symbol.toPrimitive?()=>0:NOOP,set:()=>true,apply:()=>NOOP});
export const usePack=p=>{PK.pack=p;if(!p)for(const t of MADE)if(t.isCompressedTexture)for(const m of t.mipmaps)m.data=null/* the graphics card has them */};
const pcanvas=(w,h)=>{if(!PK.on||!(PK.pack||PK.bake))return canvas(w,h);if(PK.bake){const r=canvas(w,h);r[0].pk=-1;return r}return [{pk:-1,width:w,height:h},NOOP]};
function packTex(c){const n=PK.n++;if(PK.bake){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;MADE.push(t);PK.bake.push([n,c.width,c.height,c.toDataURL()]);return t}return packed(n,c.width,c.height)}
function packed(n,w,h){const e=PK.pack.list[n];if(!e||e.w!==w||e.h!==h)throw new Error('door pack: picture '+n+' is '+(e?e.w+'x'+e.h:'missing')+', the door wants '+w+'x'+h);
 const t=new THREE.CompressedTexture(e.mips.map(m=>({data:PK.pack.data.subarray(m[0],m[0]+m[1]),width:m[2],height:m[3]})),w,h,THREE[e.fmt],THREE.UnsignedByteType);t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=8;t.needsUpdate=true;MADE.push(t);return t}
let seed=7;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;

// a carving layer drawn twice: once as colour, once as a height map (white high, black cut)
function carve(x,draw){x.save();draw(x);x.restore()}

function runeRow(x,cx,cy,n,size,ang=0){   // straight-stroke glyphs in the manner of runes, each one different
 x.save();x.translate(cx,cy);x.rotate(ang);
 for(let i=0;i<n;i++){const gx=(i-(n-1)/2)*size*.9;x.beginPath();x.moveTo(gx,-size*.45);x.lineTo(gx,size*.45);
  const k=Math.floor(rnd()*6);
  if(k===0){x.moveTo(gx,-size*.45);x.lineTo(gx+size*.3,-size*.2)}
  if(k===1){x.moveTo(gx,-size*.1);x.lineTo(gx+size*.3,-size*.4);x.moveTo(gx,size*.1);x.lineTo(gx+size*.3,size*.4)}
  if(k===2){x.moveTo(gx-size*.3,-size*.2);x.lineTo(gx+size*.3,size*.2)}
  if(k===3){x.moveTo(gx,-size*.45);x.lineTo(gx+size*.3,-size*.15);x.lineTo(gx,size*.1)}
  if(k===4){x.moveTo(gx-size*.3,-size*.3);x.lineTo(gx,-size*.05);x.lineTo(gx+size*.3,-size*.3)}
  if(k===5){x.moveTo(gx-size*.25,0);x.lineTo(gx+size*.25,0)}
  x.stroke()}
 x.restore()}

function leafBox(mat,depth=T,bevel=.004){const g=new THREE.BoxGeometry(W,H,depth);return new THREE.Mesh(g,mat)}

// 1. Etched walnut: one plain leaf, carved with a ring of glyphs, constellations, moon phases, a serpent and a line of text
function etched(lit){
 const [c,x]=canvas(512,1322),[b,y]=canvas(512,1322);
 // walnut grain
 for(let i=0;i<512;i++){const k=.55+.25*Math.sin(i*.09+Math.sin(i*.013)*6)+.12*rnd();x.fillStyle=`rgb(${132*k|0},${82*k|0},${44*k|0})`;x.fillRect(i,0,1,1322)}
 for(let i=0;i<260;i++){x.fillStyle=`rgba(30,15,6,${.05+.08*rnd()})`;const gx=rnd()*512;x.fillRect(gx,0,1+rnd()*2,1322)}
 y.fillStyle='#c8c8c8';y.fillRect(0,0,512,1322);
 const both=f=>{x.save();f(x,'#f0cc80','rgba(10,4,1,.92)');x.restore();y.save();f(y,'#303030','#303030');y.restore()};
 // border channel with runes
 both((g,gold,cut)=>{g.strokeStyle=cut;g.lineWidth=5;g.strokeRect(22,22,468,1278);g.lineWidth=2;g.strokeRect(36,36,440,1250);
  g.lineWidth=2.4;g.strokeStyle=cut;seed=11;for(let r=0;r<13;r++)runeRow(g,29,90+r*95,1,22,0),runeRow(g,483,90+r*95,1,22,0);
  seed=12;for(let r=0;r<10;r++)runeRow(g,256-200+r*44,29,1,20,Math.PI/2),runeRow(g,256-200+r*44,1293,1,20,Math.PI/2)});
 // the ring of glyphs and the eye at its centre
 both((g,gold,cut)=>{g.translate(256,430);g.strokeStyle=cut;g.lineWidth=4;
  for(const r of [175,150,92]){g.beginPath();g.arc(0,0,r,0,6.283);g.stroke()}
  g.lineWidth=3;seed=21;if(g===x)g.strokeStyle=gold;for(let i=0;i<24;i++){g.save();g.rotate(i/24*6.283);runeRow(g,0,-162,1,18,0);g.restore()}g.strokeStyle=cut;
  for(let i=0;i<12;i++){g.save();g.rotate(i/12*6.283);g.beginPath();g.moveTo(0,-92);g.lineTo(0,-148);g.stroke();g.restore()}
  g.beginPath();g.ellipse(0,0,62,30,0,0,6.283);g.stroke();g.beginPath();g.arc(0,0,20,0,6.283);g.fillStyle=g===x?gold:cut;g.fill();
  g.lineWidth=1.6;for(let i=0;i<16;i++){g.save();g.rotate(i/16*6.283);g.beginPath();g.moveTo(0,-36);g.lineTo(0,-54);g.stroke();g.restore()}});
 // constellations: gilded dots joined by fine cuts
 both((g,gold,cut)=>{seed=31;for(const [cx,cy] of [[120,760],[392,760],[256,880]]){const p=[];for(let i=0;i<6;i++)p.push([cx+(rnd()-.5)*150,cy+(rnd()-.5)*110]);
  g.strokeStyle=cut;g.lineWidth=1.6;g.beginPath();p.forEach(([a,b2],i)=>i?g.lineTo(a,b2):g.moveTo(a,b2));g.stroke();
  for(const [a,b2] of p){g.beginPath();g.arc(a,b2,5,0,6.283);g.fillStyle=g===x?gold:cut;g.fill()}}});
 // moon phases
 both((g,gold,cut)=>{for(let i=0;i<7;i++){const cx=76+i*60,cy=1000;g.strokeStyle=cut;g.lineWidth=2.2;g.beginPath();g.arc(cx,cy,20,0,6.283);g.stroke();
  g.fillStyle=g===x?gold:cut;g.beginPath();g.arc(cx,cy,20,-Math.PI/2,Math.PI/2,i<3);g.ellipse(cx,cy,Math.abs(3-i)*6.6,20,0,Math.PI/2,-Math.PI/2,i<3);g.fill()}});
 // the serpent eating its tail, and the inscription
 both((g,gold,cut)=>{g.strokeStyle=cut;g.lineWidth=7;g.beginPath();g.arc(256,1160,70,.35,6.1);g.stroke();g.lineWidth=2;g.beginPath();g.arc(256,1160,62,.4,6.0);g.stroke();
  g.fillStyle=cut;g.beginPath();g.ellipse(256+70*Math.cos(.3),1160+70*Math.sin(.3),15,9,.3+Math.PI/2,0,6.283);g.fill();
  g.fillStyle=g===x?gold:cut;g.font='600 26px "Cormorant Garamond",Georgia,serif';g.textAlign='center';
  g.fillText('WHAT YOU SEEK',256,1110-40-10);g.font='600 22px "Cormorant Garamond",Georgia,serif';g.fillText('IS SEEKING YOU',256,1166);});
  const m=lit({map:tex(c),bumpMap:tex(b,false),bumpScale:3,roughness:.5,metalness:0,envMapIntensity:.6,emissive:new THREE.Color(0x3a2406),emissiveMap:tex(c),emissiveIntensity:.35});
 const g=new THREE.Group();g.add(leafBox(m));
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.05,.01,10,28),lit({color:0x6b4a26,roughness:.6,metalness:.4}));ring.position.set(.29,-.02,.03);g.add(ring);
 return {g}}

// 2. Forged gold, enchanted: a gilded leaf hammered in a sunburst, a slow sigil breathing in its centre
function gilded(lit){
 const [b,y]=canvas(512,1322);y.fillStyle='#808080';y.fillRect(0,0,512,1322);
 y.save();y.translate(256,560);for(let i=0;i<72;i++){y.rotate(6.283/72);y.fillStyle=i%2?'#a0a0a0':'#707070';y.beginPath();y.moveTo(0,0);y.lineTo(-14,-560);y.lineTo(14,-560);y.fill()}y.restore();
 y.strokeStyle='#f0f0f0';y.lineWidth=14;y.strokeRect(14,14,484,1294);y.lineWidth=6;y.strokeStyle='#d8d8d8';
 for(const r of [230,200,120]){y.beginPath();y.arc(256,560,r,0,6.283);y.stroke()}
 for(let i=0;i<14;i++){const yy=60+i*90;y.fillStyle='#ffffff';y.beginPath();y.arc(40,yy,9,0,6.283);y.arc(472,yy,9,0,6.283);y.fill()}
 // filigree scrolls in the lower panel
 y.strokeStyle='#e8e8e8';y.lineWidth=5;for(let k=0;k<4;k++){const yy=880+k*105;for(const s of [-1,1]){y.beginPath();y.moveTo(256,yy);y.bezierCurveTo(256+s*90,yy-60,256+s*180,yy+40,256+s*120,yy+30);y.bezierCurveTo(256+s*80,yy+20,256+s*110,yy-10,256+s*140,yy);y.stroke()}}
 const [e,z]=canvas(512,1322);z.fillStyle='#000';z.fillRect(0,0,512,1322);z.translate(256,560);z.strokeStyle='#fff';z.lineWidth=5;
 z.beginPath();z.arc(0,0,92,0,6.283);z.stroke();for(let i=0;i<7;i++){const a=i/7*6.283,a2=(i+3)/7*6.283;z.beginPath();z.moveTo(92*Math.sin(a),-92*Math.cos(a));z.lineTo(92*Math.sin(a2),-92*Math.cos(a2));z.stroke()}
 z.lineWidth=3;seed=51;for(let i=0;i<16;i++){z.save();z.rotate(i/16*6.283);runeRow(z,0,-110,1,14,0);z.restore()}
 const glow=tex(e,false);
 const m=lit({color:0xd9a441,metalness:1,roughness:.36,bumpMap:tex(b,false),bumpScale:2.2,envMapIntensity:2.2,emissive:new THREE.Color(0xffb24a),emissiveMap:glow,emissiveIntensity:0});
 const g=new THREE.Group();g.add(leafBox(m,.04));
 const knob=new THREE.Mesh(new THREE.SphereGeometry(.035,20,14),lit({color:0xe0b050,metalness:1,roughness:.4,envMapIntensity:2}));knob.position.set(.28,-.02,.045);g.add(knob);
 return {g,update(t){m.emissiveIntensity=.55+.45*Math.sin(t*.9)}}}

// 3. Brutalist vault: a thick blackened-steel slab proud of the frame, bands, rivets, hinges and a vault wheel
function vault(lit){
 const [c,x]=canvas(256,660);x.fillStyle='#7a8086';x.fillRect(0,0,256,660);seed=61;
 for(let i=0;i<900;i++){x.fillStyle=`rgba(${rnd()<.5?20:120},${rnd()<.5?22:110},${rnd()<.5?24:100},${.05+.1*rnd()})`;x.fillRect(rnd()*256,rnd()*660,1+rnd()*6,1+rnd()*3)}
 x.fillStyle='rgba(90,55,30,.25)';for(let i=0;i<40;i++)x.fillRect(rnd()*256,rnd()*660,2,10+rnd()*40);
 x.fillStyle='#c9a227';for(let i=0;i<12;i++){x.save();x.translate(128,600);x.beginPath();x.rect(-110+i*20,-12,10,24);x.restore();}
 x.save();x.translate(18,588);for(let i=0;i<12;i++){x.fillStyle=i%2?'#141414':'#c9a227';x.beginPath();x.moveTo(i*19,0);x.lineTo(i*19+19,0);x.lineTo(i*19+9,24);x.lineTo(i*19-10,24);x.fill()}x.restore();
 x.fillStyle='#d8d4cc';x.font='700 20px "IBM Plex Mono",monospace';x.textAlign='center';x.fillText('NO ENTRY',128,560);x.font='700 16px sans-serif';x.fillText('立入禁止',128,538);
 // low metalness: the carriage's reflections are dialled down, and full metal would read black
 const steel=lit({map:tex(c),color:0xffffff,metalness:.1,roughness:.7,envMapIntensity:.8,emissive:new THREE.Color(0x14181c),emissiveIntensity:1});
 const dark=lit({color:0x6a7078,metalness:.15,roughness:.6,envMapIntensity:.8,emissive:new THREE.Color(0x0c0e10),emissiveIntensity:1});
 const g=new THREE.Group();const slab=new THREE.Mesh(new THREE.BoxGeometry(W+.04,H+.02,.12),steel);slab.position.z=.045;g.add(slab);
 const bands=[];for(const yy of [-.72,-.36,.36,.72])bands.push(new THREE.BoxGeometry(W+.06,.07,.03).translate(0,yy,.12));
 const rivets=[];for(const yy of [-.72,-.36,.36,.72])for(let i=0;i<7;i++)rivets.push(new THREE.SphereGeometry(.013,8,6).translate(-.33+i*.11,yy,.138));
 const hinges=[];for(const yy of [-.7,0,.7])hinges.push(new THREE.CylinderGeometry(.04,.04,.24,16).translate(-.4,yy,.06));
 g.add(new THREE.Mesh(mergeGeometries([...bands,...rivets,...hinges]),dark));
 const wheel=new THREE.Group();wheel.position.set(0,.05,.16);
 const parts=[new THREE.TorusGeometry(.17,.018,12,40),new THREE.CylinderGeometry(.045,.045,.06,24).rotateX(Math.PI/2)];
 for(let i=0;i<6;i++)parts.push(new THREE.BoxGeometry(.016,.17,.016).translate(0,.085,0).rotateZ(i/6*Math.PI*2));
 for(let i=0;i<6;i++)parts.push(new THREE.SphereGeometry(.022,10,8).translate(0,.19,0).rotateZ(i/6*Math.PI*2));
 wheel.add(new THREE.Mesh(mergeGeometries(parts),dark));g.add(wheel);
 return {g}}

// 4. calebslain.com 3.5: black glass, falling green glyphs, neon tubes round the edge, a glowing slit for a handle
function neon(lit){
 const [c,x]=canvas(256,662);const glyphs='アカサタナハマヤラワイキシチニヒミリウクスツヌフムユルエケセテネヘメレオコソトノホモヨロヲン0123456789';
 const cols=16,drops=Array.from({length:cols},()=>Math.random()*40);
 const t=tex(c);
 const draw=()=>{x.fillStyle='rgba(0,0,0,.18)';x.fillRect(0,0,256,662);x.font='15px "IBM Plex Mono",monospace';
  for(let i=0;i<cols;i++){const ch=glyphs[Math.random()*glyphs.length|0];const yy=drops[i]*16;x.fillStyle='#b8ffd9';x.fillText(ch,i*16+2,yy);x.fillStyle='#1eea8c';x.fillText(glyphs[Math.random()*glyphs.length|0],i*16+2,yy-16);
   if(yy>662&&Math.random()>.96)drops[i]=0;drops[i]+=.5}
  x.fillStyle='rgba(0,0,0,.25)';for(let yy=0;yy<662;yy+=3)x.fillRect(0,yy,256,1);t.needsUpdate=true};
 x.fillStyle='#000';x.fillRect(0,0,256,662);for(let i=0;i<60;i++)draw();
 const m=lit({color:0x050806,roughness:.18,metalness:.2,envMapIntensity:1.2,emissive:new THREE.Color(0x1eea8c),emissiveMap:t,emissiveIntensity:.9});
 const tube=new THREE.MeshBasicMaterial({color:new THREE.Color(0x1eea8c).multiplyScalar(1.8),toneMapped:true});
 const g=new THREE.Group();g.add(leafBox(m));
 const e=.012,inner=[];const hw=W/2-.03,hh=H/2-.03;
 inner.push(new THREE.BoxGeometry(2*hw,e,e).translate(0,hh,.02),new THREE.BoxGeometry(2*hw,e,e).translate(0,-hh,.02),new THREE.BoxGeometry(e,2*hh,e).translate(hw,0,.02),new THREE.BoxGeometry(e,2*hh,e).translate(-hw,0,.02));
 inner.push(new THREE.BoxGeometry(.012,.34,.012).translate(.28,0,.025));
 g.add(new THREE.Mesh(mergeGeometries(inner),tube));
 let last=0;return {g,update(tt){if(tt-last>.05){last=tt;draw()}}}}

// 5. Random inspiration (Wikipedia's random article): Spinelli Kilcollin, the jewellers whose rings are linked into one piece.
// A dark stone leaf; its lock is seven linked rings of gold, rose gold and silver, joined by small bars, turning slowly against each other.
function linked(lit){
 const [c,x]=canvas(256,660);x.fillStyle='#45424c';x.fillRect(0,0,256,660);seed=81;
 for(let i=0;i<1400;i++){x.fillStyle=`rgba(${150+rnd()*80|0},${150+rnd()*80|0},${160+rnd()*80|0},${.02+.05*rnd()})`;x.fillRect(rnd()*256,rnd()*660,1+rnd()*2,1)}
 x.strokeStyle='rgba(235,205,140,.7)';x.lineWidth=1.5;for(let i=0;i<5;i++){x.beginPath();let px=rnd()*256,py=0;x.moveTo(px,py);while(py<660){px+=(rnd()-.5)*30;py+=20+rnd()*30;x.lineTo(px,py)}x.stroke()}
 const stone=lit({map:tex(c),roughness:.32,metalness:0,envMapIntensity:1});
 const g=new THREE.Group();g.add(leafBox(stone,.05));
 const metals=[0xf0c060,0xf0a888,0xe4e4ec].map(col=>lit({color:col,metalness:.55,roughness:.38,envMapIntensity:2.2,emissive:new THREE.Color(col),emissiveIntensity:.08}));
 const lock=new THREE.Group();lock.position.set(0,.08,.06);g.add(lock);const rings=[];
 for(let i=0;i<7;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(.12+i*.016,.011,10,56),metals[i%3]);r.rotation.set(i*.42,i*.9,0);lock.add(r);rings.push(r)}
 const bars=[];for(let i=0;i<6;i++)bars.push(new THREE.BoxGeometry(.008,.024,.008).translate(0,.15+i*.016,0).rotateZ(i*1.05));
 lock.add(new THREE.Mesh(mergeGeometries(bars),metals[0]));
 return {g,update(t){rings.forEach((r,i)=>{r.rotation.x=i*.42+t*(.05+i*.012);r.rotation.y=i*.9+t*(.04-i*.009)})}}}


// ---- Green neon family: five takes on the 3.5 look that avoid falling code ----
const GREEN='#1eea8c';
const glassLeaf=(lit,emap,k=1,col=0xffffff,base=0x050806)=>lit({color:base,roughness:.2,metalness:.2,envMapIntensity:1.1,emissive:new THREE.Color(col),emissiveMap:emap,emissiveIntensity:k});
const faceOnly=(lit,front)=>{const side=lit({color:0x040605,roughness:.55,metalness:.25,envMapIntensity:.4});return [side,side,side,side,front,side]};
const camLocal=(g,cam)=>cam?g.worldToLocal(cam.getWorldPosition(new THREE.Vector3())):null;   // the visitor in the leaf's frame (x across, z out of the face)

// a. Departure board: a green LED dot-matrix destination sign. Real stops, then ones the train shouldn't have.
function board(lit){
 const lw=72,lh=186,[lo,lx]=canvas(lw,lh),[c,x]=canvas(lw*5,lh*5),[mk,mx]=canvas(lw*5,lh*5);
 mx.fillStyle='#fff';for(let j=0;j<lh;j++)for(let i=0;i<lw;i++){mx.beginPath();mx.arc(i*5+2.5,j*5+2.5,2,0,6.283);mx.fill()}
 const t=tex(c);const rows=['TATEYAMA 21:07','SAPPORO  23:40','KYOTO    00:15','R34L17Y  --:--','DEMON    04:44','▒▒▒▒▒▒▒  ??:??','ENOUGH.  06:00','THE END  NEVER'];
 const odd='ᚠᚢᚦᚨᚱᚲ⟁⟟⌬⍜⏃⏁',mq='  DOORS DO NOT OPEN ON THIS SIDE  ·  WHAT YOU SEEK IS SEEKING YOU  ·  PLEASE MIND THE GAP BETWEEN WORLDS  ·';
 let off=0,glitch=-1,last=0;
 const draw=tt=>{lx.fillStyle='#000';lx.fillRect(0,0,lw,lh);lx.font='bold 9px monospace';lx.textBaseline='top';
  lx.fillStyle='#ffb020';lx.fillText('行先  DEST',2,2);lx.fillStyle=GREEN;lx.fillRect(0,13,lw,1);
  rows.forEach((r,i)=>{let s=r;if(i===glitch)s=[...r].map(ch=>ch===' '?' ':odd[Math.random()*odd.length|0]).join('');
   const y=18+i*19;lx.fillStyle=i===5?'#ff4060':GREEN;lx.save();lx.translate(2,y);lx.scale(.62,1);lx.fillText(s.slice(0,9),0,0);lx.restore();
   lx.fillStyle='#9fffd0';lx.save();lx.translate(2,y+9);lx.scale(.62,1);lx.fillText(s.slice(9),0,0);lx.restore()});
  lx.fillStyle=GREEN;lx.fillRect(0,172,lw,1);lx.save();lx.translate(-off,175);lx.scale(.7,1);lx.fillText(mq+mq,0,0);lx.restore();
  x.globalCompositeOperation='source-over';x.imageSmoothingEnabled=false;x.clearRect(0,0,lw*5,lh*5);x.drawImage(lo,0,0,lw*5,lh*5);
  x.globalCompositeOperation='destination-in';x.drawImage(mk,0,0);x.globalCompositeOperation='destination-over';x.fillStyle='#020302';x.fillRect(0,0,lw*5,lh*5);t.needsUpdate=true};
 draw(0);
 const g=new THREE.Group();g.add(leafBox(glassLeaf(lit,t,1.5)));
 const frame=lit({color:0x15181a,metalness:.3,roughness:.5});g.add(new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(W,.02,.03).translate(0,H/2-.01,.02),new THREE.BoxGeometry(W,.02,.03).translate(0,-H/2+.01,.02)]),frame));
 return {g,update(tt){if(tt-last<.08)return;last=tt;off=(off+.9)%(mq.length*4.3);if(Math.random()<.02)glitch=Math.random()*rows.length|0;else if(Math.random()<.1)glitch=-1;draw(tt)}}}

// b. Phosphor oscilloscope: Lissajous traces with fading phosphor; as the visitor comes close the trace settles into an eye
function scope(lit){
 const [c,x]=canvas(256,660),[gr,gx]=canvas(256,660);const t=tex(c);
 gx.strokeStyle='rgba(30,234,140,.16)';gx.lineWidth=1;for(let i=0;i<=8;i++){gx.beginPath();gx.moveTo(i*32,0);gx.lineTo(i*32,660);gx.stroke()}for(let j=0;j<=20;j++){gx.beginPath();gx.moveTo(0,j*33);gx.lineTo(256,j*33);gx.stroke()}
 x.fillStyle='#000';x.fillRect(0,0,256,660);
 const g=new THREE.Group();g.add(leafBox(glassLeaf(lit,t,1.6)));let near=0;
 return {g,update(tt,cam){const p=camLocal(g,cam);if(p){const dd=Math.hypot(p.x,p.z);near+=((1-Math.min(1,Math.max(0,(dd-.8)/2.5)))-near)*.05}
  x.fillStyle='rgba(0,0,0,.16)';x.fillRect(0,0,256,660);x.drawImage(gr,0,0);
  x.strokeStyle='#b8ffd9';x.shadowColor=GREEN;x.shadowBlur=8;x.lineWidth=2;x.beginPath();
  const a=3+2*(1-near),b=2+2*(1-near),ph=tt*.7;
  for(let i=0;i<=220;i++){const s=i/220*6.283+tt*.4;let px=Math.sin(a*s+ph),py=Math.sin(b*s);
   const ex=Math.cos(s),ey=Math.sin(s)*.45*(Math.sin(s)>0?1:1);px=px*(1-near)+ex*near;py=py*(1-near)+ey*near;
   const X=128+px*100,Y=250+py*100;i?x.lineTo(X,Y):x.moveTo(X,Y)}x.stroke();
  if(near>.5){x.beginPath();x.arc(128,250,18*near,0,6.283);x.fillStyle='rgba(184,255,217,'+(near-.5)+')';x.fill()}
  x.beginPath();for(let i=0;i<=128;i++){const X=i*2,v=Math.exp(-((i-((tt*40)%160))**2)/18)*-60+Math.sin(i*.3+tt*3)*4;i?x.lineTo(X,500+v):x.moveTo(X,500+v)}x.stroke();x.shadowBlur=0;t.needsUpdate=true}}}

// c. Living circuit board: copper traces on green solder mask; pulses of light run along them to a chip-shaped lock
function circuit(lit){
 const [c,x]=canvas(512,1322),[e,y]=canvas(256,661);seed=91;
 x.fillStyle='#0b3a22';x.fillRect(0,0,512,1322);
 const paths=[];const chip=[256,600];
 for(let k=0;k<26;k++){let px,py;const side=k%4;if(side===0){px=20;py=60+rnd()*1200}else if(side===1){px=492;py=60+rnd()*1200}else if(side===2){px=40+rnd()*432;py=20}else{px=40+rnd()*432;py=1300}
  const pts=[[px,py]];let tx=chip[0]+(rnd()-.5)*120,ty=chip[1]+(rnd()-.5)*160;
  for(let s=0;s<5;s++){if(s%2===0)px+=(tx-px)*(.4+rnd()*.5);else py+=(ty-py)*(.4+rnd()*.5);pts.push([px,py])}pts.push([tx,py]);pts.push([tx,ty]);paths.push(pts)}
 x.strokeStyle='#b87333';x.lineWidth=5;x.lineJoin='round';for(const p of paths){x.beginPath();p.forEach(([a,b2],i)=>i?x.lineTo(a,b2):x.moveTo(a,b2));x.stroke();x.fillStyle='#d4a050';x.beginPath();x.arc(p[0][0],p[0][1],7,0,6.283);x.fill()}
 x.fillStyle='#111';x.fillRect(196,520,120,160);x.strokeStyle='#c9c9c9';x.lineWidth=3;for(let i=0;i<10;i++){x.beginPath();x.moveTo(196,532+i*15);x.lineTo(182,532+i*15);x.moveTo(316,532+i*15);x.lineTo(330,532+i*15);x.stroke()}
 x.fillStyle='#e8e8e8';x.font='12px monospace';x.fillText('U1  SLAIN-LOCK',200,700);x.fillText('REV 3.5',220,716);x.font='9px monospace';
 for(let i=0;i<40;i++){x.fillText(['R','C','D','Q'][i%4]+(i+1),30+rnd()*440,40+rnd()*1240)}x.fillText('WHAT YOU SEEK IS SEEKING YOU',140,1290);
 x.fillStyle='#d4a050';for(let i=0;i<120;i++){x.beginPath();x.arc(30+rnd()*452,30+rnd()*1262,3,0,6.283);x.fill()}
 const lens=paths.map(p=>{let L=0;for(let i=1;i<p.length;i++)L+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return L});
 const at=(p,d)=>{for(let i=1;i<p.length;i++){const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(d<=l){const f=d/l;return[p[i-1][0]+(p[i][0]-p[i-1][0])*f,p[i-1][1]+(p[i][1]-p[i-1][1])*f]}d-=l}return p[p.length-1]};
 const t=tex(e);const m=lit({map:tex(c),roughness:.45,metalness:.1,envMapIntensity:.8,bumpMap:tex(c,false),bumpScale:.6,emissive:new THREE.Color(0xffffff),emissiveMap:t,emissiveIntensity:1.8});
 const g=new THREE.Group();g.add(leafBox(m));
 return {g,update(tt){y.fillStyle='#000';y.fillRect(0,0,256,661);const flash=Math.max(0,Math.sin(tt*.9))**40;
  y.strokeStyle=`rgba(30,234,140,${.15+.6*flash})`;y.lineWidth=2.5;for(const p of paths){y.beginPath();p.forEach(([a,b2],i)=>i?y.lineTo(a/2,b2/2):y.moveTo(a/2,b2/2));y.stroke()}
  y.fillStyle='#c8ffe4';y.shadowColor=GREEN;y.shadowBlur=10;paths.forEach((p,i)=>{const d=((tt*(120+i*7)+i*97)%lens[i]);const [a,b2]=at(p,d);y.beginPath();y.arc(a/2,b2/2,3.2,0,6.283);y.fill()});
  y.shadowBlur=0;y.fillStyle=`rgba(30,234,140,${.25+.5*flash})`;y.fillRect(98,260,60,80);t.needsUpdate=true}}}

// d. Kowloon sign stack: hand-bent neon on black lacquer, one tube dying, one buzzing awake; green with one amber and one pink
function kowloon(lit){
 const [c,x]=canvas(256,660);const t=tex(c);seed=101;
 const glyph=(cx,cy,s)=>{const st=[];const n=3+(rnd()*3|0);for(let i=0;i<n;i++){const a=[cx+(rnd()-.5)*s,cy+(rnd()-.5)*s],b=[cx+(rnd()-.5)*s,cy+(rnd()-.5)*s];st.push([a,b])}return st};
 const vert=[];for(let i=0;i<5;i++)vert.push(...glyph(70,90+i*70,46));
 const arrow=[[[150,140],[230,140]],[[230,140],[205,118]],[[230,140],[205,162]],[[150,140],[150,250]]];
 const bar=[[[150,330],[150,380]],[[150,330],[180,330]],[[180,330],[180,355]],[[150,355],[180,355]],[[195,330],[195,380]],[[195,330],[225,330]],[[225,330],[225,380]],[[195,355],[225,355]]];
 const eye=[];for(let i=0;i<24;i++){const a1=i/24*6.283,a2=(i+1)/24*6.283;eye.push([[128+70*Math.cos(a1),520+34*Math.sin(a1)],[128+70*Math.cos(a2),520+34*Math.sin(a2)]])}
 const signs=[{s:vert,col:GREEN,k:()=>1},{s:arrow,col:'#ffa63c',k:tt=>Math.sin(tt*31)>.2||Math.sin(tt*.7)>-.6?1:.08},{s:bar,col:'#ff4fa0',k:tt=>{const p=(tt%9)/9;return p<.15?(Math.random()<.5?1:.1):1}},{s:eye,col:GREEN,k:tt=>.55+.45*Math.sin(tt*1.3)}];
 const g=new THREE.Group();g.add(leafBox(glassLeaf(lit,t,1.6,0xffffff,0x0a0607)));
 const wire=lit({color:0x0c0c0c,roughness:.6});const wires=[];for(let i=0;i<6;i++)wires.push(new THREE.CylinderGeometry(.003,.003,.4+rnd()*.6,5).translate(-.3+rnd()*.6,-.5+rnd()*.6,.02));
 g.add(new THREE.Mesh(mergeGeometries(wires),wire));
 let last=0;return {g,update(tt){if(tt-last<.03)return;last=tt;x.fillStyle='#050304';x.fillRect(0,0,256,660);x.lineCap='round';
  for(const sg of signs){const k=sg.k(tt);x.globalAlpha=k;x.strokeStyle=sg.col;x.shadowColor=sg.col;x.shadowBlur=14*k;x.lineWidth=5;for(const [a,b] of sg.s){x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()}
   x.shadowBlur=0;x.strokeStyle='#fff';x.globalAlpha=k*.7;x.lineWidth=1.6;for(const [a,b] of sg.s){x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()}}
  x.globalAlpha=1;t.needsUpdate=true}}}

// e. Plasma core: smoked glass, a plasma ball for a lock, arcs crawling to the edge nearest the visitor
function plasma(lit){
 const [c,x]=canvas(256,660);const t=tex(c);
 const [m0,mx]=canvas(256,660);mx.strokeStyle='rgba(30,234,140,.07)';mx.lineWidth=1;for(let i=-660;i<660;i+=14){mx.beginPath();mx.moveTo(i,0);mx.lineTo(i+660,660);mx.moveTo(i+660,0);mx.lineTo(i,660);mx.stroke()}
 const g=new THREE.Group();g.add(leafBox(glassLeaf(lit,t,1.5,0xffffff,0x070a09)));
 const ball=new THREE.Mesh(new THREE.SphereGeometry(.09,32,20),new THREE.MeshPhysicalMaterial({color:0x0a1410,roughness:.05,transmission:0,transparent:true,opacity:.35,metalness:0}));ball.position.set(0,.06,.09);g.add(ball);
 const core=new THREE.Mesh(new THREE.SphereGeometry(.022,16,12),new THREE.MeshBasicMaterial({color:new THREE.Color(0xc8ffe4).multiplyScalar(2)}));core.position.copy(ball.position);g.add(core);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.1,.008,10,40),lit({color:0x1a1d1f,metalness:.3,roughness:.4}));ring.position.copy(ball.position).setZ(.05);g.add(ring);
 let last=0,aim=0;
 return {g,update(tt,cam){if(tt-last<.06)return;last=tt;const p=camLocal(g,cam);if(p)aim+=((Math.max(-1,Math.min(1,p.x/1.5)))-aim)*.3;
  x.fillStyle='#000';x.fillRect(0,0,256,660);x.drawImage(m0,0,0);const cx=128,cy=330-.06*(660/H);
  x.lineCap='round';for(let k=0;k<7;k++){let ang=(Math.random()-.5)*2.6+(aim>0?0:Math.PI)+(Math.random()<.3?Math.random()*6.28:0);let px=cx,py=cy;
   const pts=[[px,py]];const L=120+Math.random()*260;for(let s=0;s<14;s++){ang+=(Math.random()-.5)*.9;px+=Math.cos(ang)*L/14;py+=Math.sin(ang)*L/14*1.4;pts.push([px,py])}
   for(const [w,a,col] of [[6,.18,GREEN],[2,1,'#d8ffec']]){x.strokeStyle=col;x.globalAlpha=a;x.lineWidth=w;x.beginPath();pts.forEach(([a1,b1],i)=>i?x.lineTo(a1,b1):x.moveTo(a1,b1));x.stroke()}}
  x.globalAlpha=1;const gr=x.createRadialGradient(cx,cy,2,cx,cy,60);gr.addColorStop(0,'rgba(200,255,228,.9)');gr.addColorStop(1,'rgba(30,234,140,0)');x.fillStyle=gr;x.beginPath();x.arc(cx,cy,60,0,6.283);x.fill();
  core.scale.setScalar(.85+.3*Math.random());t.needsUpdate=true}}}


// ---- Round two, riffing on the green neon door (Slain, 15:03): Blade Runner, abstract, cosmic secret, hum and suck, cryptographic mystery ----
const tubeMat=(col,k=1.8)=>new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(k)});
/* Slain 18:40: the frame's corners were notched: each bar ended on the other's centre line, so the upright stuck out half a tube past the end of the top bar and the top bar
   stood half a tube above the upright. The top and bottom bars now run the full width and the uprights fit between them. sx, sy: the stretch the door will be given
   (the vault's face is stretched to its opening), so all four bars come out the same thickness */
function tubeGeo(inset=.03,e=.012,HH=H,sx=1,sy=1){const hw=W/2-inset,hh=HH/2-inset,ex=e/sx,ey=e/sy;return mergeGeometries([new THREE.BoxGeometry(2*hw+ex,ey,e).translate(0,hh,.02),new THREE.BoxGeometry(2*hw+ex,ey,e).translate(0,-hh,.02),new THREE.BoxGeometry(ex,2*hh-ey,e).translate(hw,0,.02),new THREE.BoxGeometry(ex,2*hh-ey,e).translate(-hw,0,.02)])}
function tubeFrame(col,k,inset=.03,e=.012,HH=H){const fm=new THREE.Mesh(tubeGeo(inset,e,HH),tubeMat(col,k));fm.userData.tubeBase=fm.material.color.clone();return fm}
function neonDoor(lit,cw=256,ch=662,k=1){const [c,x]=canvas(cw,ch),t=tex(c),g=new THREE.Group();g.add(leafBox(faceOnly(lit,glassLeaf(lit,t,k,0xffffff,0x030504))));return {c,x,t,g}}

// ---- Round three (Slain, 15:12): the cipher wheels grow into three machines; hum and suck becomes seven drafts, each more refined, slower and more hypnotic than the last ----
const TAU=Math.PI*2,G='#1eea8c',PALE='#b8ffd9',WHITE='#eafff4',S=1.5,IN=12.5,VX=128,VY=290;
const sm=(a,b,v)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k)};
const wrap=a=>{a=(a+Math.PI)%TAU;return (a<0?a+TAU:a)-Math.PI};
// Everything is drawn in 256 x 662 door units and clipped to the inside of the neon tube, so nothing shows past the outline
function paint(x,s,draw){x.setTransform(s,0,0,s,0,0);x.save();x.beginPath();x.rect(IN,IN,256-2*IN,662-2*IN);x.clip();draw();x.restore();
 x.globalAlpha=1;x.globalCompositeOperation='source-over';x.fillStyle='#010201';x.fillRect(0,0,256,IN);x.fillRect(0,662-IN,256,IN);x.fillRect(0,0,IN,662);x.fillRect(256-IN,0,IN,662)}
const nearOf=(g,cam,d0,span)=>{const p=camLocal(g,cam);return p?1-Math.min(1,Math.max(0,(Math.hypot(p.x,p.z)-d0)/span)):0};

// One shared mains hum for every hum door: 50 Hz and harmonics, with a detuned 50.4 Hz voice that beats slowly against it. Browsers allow sound only after a click.
const HUM={ac:null,gn:null,target:0,
 start(){if(this.ac)return;try{const ac=new AudioContext(),gn=ac.createGain(),lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=420;gn.gain.value=0;gn.connect(lp).connect(ac.destination);
  for(const [f,a] of [[50,.45],[50.4,.3],[100,.22],[150,.08],[200,.04]]){const o=ac.createOscillator(),og=ac.createGain();o.frequency.value=f;og.gain.value=a;o.connect(og).connect(gn);o.start()}
  this.ac=ac;this.gn=gn}catch{}},
 apply(){if(this.ac)this.gn.gain.setTargetAtTime(this.target,this.ac.currentTime,.25)}};
addEventListener('pointerdown',()=>HUM.start(),{once:true});

// ---------- the cipher machines ----------
const LAT='ABCDEFGHIJKLMNOPQRSTUVWXYZ',KATA='アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロ',GRK='ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ',DIG='0123456789';
function glyph(x,id,sz){seed=id*7919+13;const P=[[-.5,-.5],[0,-.5],[.5,-.5],[-.5,0],[0,0],[.5,0],[-.5,.5],[0,.5],[.5,.5]];x.beginPath();x.moveTo(0,-.5*sz);x.lineTo(0,.5*sz);
 const k=1+(rnd()*3|0);for(let i=0;i<k;i++){const a=P[rnd()*9|0],b=P[rnd()*9|0];x.moveTo(a[0]*sz*.8,a[1]*sz);x.lineTo(b[0]*sz*.8,b[1]*sz)}x.stroke()}
// A ring is drawn once to its own canvas, then only rotated each frame
function ringSprite(sp){const RS=sp.res||S,R=sp.r+sp.w,size=Math.ceil((2*R+4)*RS),[c,x]=(sp.kind==='text'?canvas:pcanvas)(size,size);x.setTransform(RS,0,0,RS,size/2,size/2);
 x.strokeStyle=sp.col||G;x.fillStyle=sp.col||G;x.lineWidth=.8;
 if(sp.edge!==false){const g0=sp.gap?Math.PI/2+sp.gap/2:0,g1=sp.gap?Math.PI/2-sp.gap/2+TAU:TAU;x.beginPath();x.arc(0,0,sp.r,g0,g1);x.stroke();x.beginPath();x.arc(0,0,R,g0,g1);x.stroke();if(sp.gap)for(const a of [g0,g1]){x.beginPath();x.moveTo(Math.cos(a)*sp.r,Math.sin(a)*sp.r);x.lineTo(Math.cos(a)*R,Math.sin(a)*R);x.stroke()}}
 const n=sp.n,mid=sp.r+sp.w/2;
 for(let i=0;i<n;i++){if(sp.gap){const a=i/n*TAU;if(Math.abs(a-Math.PI)<sp.gap/2+.6/mid)continue}x.save();x.rotate(i/n*TAU);x.translate(0,-mid);
  if(sp.kind==='text'){x.font=`${sp.w*.7}px monospace`;x.textAlign='center';x.textBaseline='middle';x.fillText(sp.set[i%sp.set.length],0,.5)}
  else if(sp.kind==='glyph')drawGlyph(x,sp.set,i+(sp.off||0),0,0,sp.w*.86,sp.col||G)
  else if(sp.kind==='ticks'){const M=i%sp.major===0;x.lineWidth=M?1:.55;x.beginPath();x.moveTo(0,sp.w/2);x.lineTo(0,sp.w/2-(M?sp.w:sp.w*.45));x.stroke()}
  else if(sp.kind==='rune'){x.lineWidth=.75;glyph(x,i+sp.seed,sp.w*.66)}
  else if(sp.kind==='dots'){seed=i*31+sp.seed;for(let k=0;k<6;k++)if(rnd()<.45){x.beginPath();x.arc((k%2-.5)*2.6,((k/2|0)-1)*2.4,.75,0,TAU);x.fill()}}
  x.restore()}
 return {c,R,n,u:size/RS,a:sp.a??1}}
const drawRing=(x,s,cx,cy,ang)=>{x.save();x.globalAlpha*=s.a;x.translate(cx,cy);x.rotate(ang);x.drawImage(s.c,-s.u/2,-s.u/2,s.u,s.u);x.restore()};
// Mechanical stepping: each ring holds still, then clicks one glyph on with a short ease
const stepAng=(t,per,n,dir,off=0)=>{const u=t/per+off,k=Math.floor(u);return -dir*(k+sm(.8,1,u-k))*TAU/n};
// Every 26 s the stepping stops and all rings swing to zero, hold, and let go; stepping time is frozen through the hold so nothing jumps
const alignClock=t=>{const k=Math.floor(t/26),c=t-k*26;return {ts:k*20+Math.min(c,20),m:sm(20,21.6,c)*(1-sm(24.4,26,c))}};

// k. Rotor stack: eight rings of letters, katakana, ticks, glyphs, braille and Greek clicking at their own rates past a reading slot, with two satellite dials wired to the core
function cipherStack(lit){
 const {x,t,g}=neonDoor(lit,384,993,1.3);g.add(tubeFrame(0x1eea8c,1,.03,.008));
 const CX=128,CY=330;
 const rings=[{r:16,w:11,kind:'text',set:DIG,n:10,per:2.3,dir:1},{r:28,w:13,kind:'text',set:LAT,n:26,per:3.1,dir:-1},{r:42,w:8,kind:'ticks',n:60,major:5,per:1.7,dir:1,a:.7},
  {r:51,w:13,kind:'text',set:KATA,n:30,per:4.3,dir:1},{r:65,w:12,kind:'rune',n:32,seed:300,per:2.9,dir:-1},{r:78,w:8,kind:'dots',n:40,seed:77,per:5.7,dir:1,a:.8},
  {r:87,w:13,kind:'text',set:GRK,n:24,per:3.7,dir:-1},{r:101,w:9,kind:'ticks',n:120,major:10,per:7.1,dir:1,a:.7}].map(s=>({...s,sp:ringSprite(s)}));
 const sats=[[CX,118],[CX,548]].map(([cx,cy],j)=>({cx,cy,rings:[{r:9,w:10,kind:'text',set:LAT,n:13,per:3.3+j,dir:1},{r:20,w:8,kind:'rune',n:20,seed:900+j*50,per:2.1+j,dir:-1},{r:29,w:7,kind:'ticks',n:48,major:4,per:5.3,dir:1,a:.7}].map(s=>({...s,sp:ringSprite(s)}))}));
 // schematic traces from the core to each satellite
 const traces=[-1,1].flatMap(sg=>[-26,0,26].map(dx=>{const p=new Path2D(),y0=CY+sg*112,y1=sats[sg<0?0:1].cy-sg*37;p.moveTo(CX+dx,y0);p.lineTo(CX+dx,(y0+y1)/2+sg*dx*.4);p.lineTo(CX+dx*.4,(y0+y1)/2+sg*Math.abs(dx)*.6+sg*12);p.lineTo(CX+dx*.4,y1);return p}));
 let last=-1;
 return {g,update(tt){if(tt-last<.033)return;last=tt;const {ts,m}=alignClock(tt);
  paint(x,S,()=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
   // faint radial hairlines behind the rings
   x.strokeStyle=G;x.lineWidth=.5;x.globalAlpha=.09;x.beginPath();for(let k=0;k<24;k++){const a=k/24*TAU;x.moveTo(CX+Math.cos(a)*14,CY+Math.sin(a)*14);x.lineTo(CX+Math.cos(a)*112,CY+Math.sin(a)*112)}x.stroke();
   x.globalAlpha=.35;x.setLineDash([2,9]);x.lineDashOffset=-tt*9;x.lineWidth=.8;for(const p of traces)x.stroke(p);x.setLineDash([]);
   x.globalAlpha=.9;for(const r of rings)drawRing(x,r.sp,CX,CY,wrap(stepAng(ts,r.per,r.n,r.dir))*(1-m));
   x.globalAlpha=.8;for(const s of sats)for(const r of s.rings)drawRing(x,r.sp,s.cx,s.cy,wrap(stepAng(ts,r.per,r.n,r.dir,.3))*(1-m));
   // reading slot, pointer and the flare when everything lines up
   x.globalAlpha=.75+.25*m;x.strokeStyle=m>.5?WHITE:PALE;x.lineWidth=1+m;x.strokeRect(CX-5,CY-111,10,95);
   x.beginPath();x.moveTo(CX,CY-116);x.lineTo(CX-5,CY-124);x.lineTo(CX+5,CY-124);x.closePath();x.fillStyle=x.strokeStyle;x.fill();
   if(m>0){x.globalAlpha=.22*m;x.fillStyle=WHITE;x.fillRect(CX-5,CY-111,10,95);for(const s of sats)x.fillRect(s.cx-4,s.cy-37,8,28);
    x.globalAlpha=.5*m;x.strokeStyle=WHITE;x.lineWidth=1;x.beginPath();x.arc(CX,CY,112+6*m,0,TAU);x.stroke()}
  });t.needsUpdate=true}}}

// l. Volvelle: three overlapping paper-wheel ciphers in the medieval manner, each with a cut window showing the wheel beneath and a thread pointer; they drift by hand-turned degrees and now and then pull into one line
function volvelle(lit){
 const {x,t,g}=neonDoor(lit,384,993,1.3);g.add(tubeFrame(0x1eea8c,1,.03,.008));
 const W3=[{cx:126,cy:210,rings:[{r:22,w:12,kind:'text',set:LAT,n:26},{r:36,w:9,kind:'ticks',n:72,major:6,a:.7},{r:47,w:13,kind:'text',set:GRK,n:24},{r:62,w:11,kind:'rune',n:30,seed:40},{r:75,w:9,kind:'dots',n:36,seed:5,a:.8},{r:86,w:12,kind:'text',set:KATA,n:30}],sp:.05,win:[47,74,.38]},
  {cx:146,cy:372,rings:[{r:18,w:11,kind:'text',set:DIG,n:10},{r:31,w:12,kind:'text',set:LAT,n:26},{r:45,w:8,kind:'ticks',n:60,major:5,a:.7},{r:55,w:12,kind:'rune',n:28,seed:120},{r:69,w:12,kind:'text',set:GRK,n:24}],sp:-.07,win:[31,57,.45]},
  {cx:112,cy:528,rings:[{r:18,w:12,kind:'text',set:KATA,n:20},{r:32,w:9,kind:'dots',n:28,seed:9,a:.8},{r:43,w:12,kind:'text',set:LAT,n:26},{r:57,w:8,kind:'ticks',n:96,major:8,a:.7},{r:67,w:12,kind:'rune',n:34,seed:610}],sp:.04,win:[18,44,.5]}];
 for(const w of W3){w.rings=w.rings.map(s=>({...s,sp:ringSprite(s)}));w.R=w.rings.at(-1).r+w.rings.at(-1).w+3}
 let last=-1;
 return {g,update(tt){if(tt-last<.033)return;last=tt;const {ts,m}=alignClock(tt+9);
  paint(x,S,()=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);
   W3.forEach((w,j)=>{const ang=wrap(ts*w.sp+.6*Math.sin(ts*.05+j*2)+j)*(1-m),wa=-Math.PI/2+ang,[r1,r2,ww]=w.win;
    // the wheel's paper, with the window cut out of it, hides what lies beneath
    const hole=new Path2D();hole.arc(0,0,w.R,0,TAU);hole.moveTo(Math.cos(wa-ww/2)*r2,Math.sin(wa-ww/2)*r2);hole.arc(0,0,r2,wa-ww/2,wa+ww/2);hole.arc(0,0,r1,wa+ww/2,wa-ww/2,true);hole.closePath();
    x.save();x.translate(w.cx,w.cy);x.globalCompositeOperation='source-over';x.fillStyle='rgba(1,3,2,.94)';x.fill(hole,'evenodd');x.clip(hole,'evenodd');
    x.globalCompositeOperation='lighter';x.globalAlpha=.85;x.translate(-w.cx,-w.cy);w.rings.forEach((r,i)=>drawRing(x,r.sp,w.cx,w.cy,ang*(i%2?1.6:1)));x.restore();
    x.save();x.translate(w.cx,w.cy);x.globalCompositeOperation='lighter';x.strokeStyle=PALE;x.globalAlpha=.8;x.lineWidth=1;
    x.beginPath();x.arc(0,0,r2,wa-ww/2,wa+ww/2);x.arc(0,0,r1,wa+ww/2,wa-ww/2,true);x.closePath();x.stroke();
    x.beginPath();x.arc(0,0,w.R,0,TAU);x.stroke();x.beginPath();x.arc(0,0,3,0,TAU);x.fillStyle=PALE;x.fill();
    // thread pointer with a bead that slides along it
    const nx=W3[(j+1)%3],tp=Math.atan2(nx.cy-w.cy,nx.cx-w.cx),pa=wa+Math.PI*.7+.4*Math.sin(tt*.09+j);const pd=pa+wrap(tp-pa)*m;
    x.globalAlpha=.5+.5*m;x.strokeStyle=m>.5?WHITE:PALE;x.lineWidth=.7+m;x.beginPath();x.moveTo(0,0);x.lineTo(Math.cos(pd)*w.R*1.05,Math.sin(pd)*w.R*1.05);x.stroke();
    const bd=w.R*(.35+.3*(.5+.5*Math.sin(tt*.21+j*1.7)));x.beginPath();x.arc(Math.cos(pd)*bd,Math.sin(pd)*bd,2.2,0,TAU);x.fillStyle=WHITE;x.fill();x.restore()});
   if(m>0){x.globalCompositeOperation='lighter';x.globalAlpha=.45*m;x.strokeStyle=WHITE;x.lineWidth=1.2;x.beginPath();W3.forEach((w,i)=>i?x.lineTo(w.cx,w.cy):x.moveTo(w.cx,w.cy));x.closePath();x.stroke()}
  });t.needsUpdate=true}}}

// m. Rotor tower: five cipher drums seen face on, each clicking at its own rate; every keypress sends a current up from the keyboard, through the drums, round the reflector and back out to a lamp
function tower(lit){
 const {x,t,g}=neonDoor(lit,384,993,1.3);g.add(tubeFrame(0x1eea8c,1,.03,.008));
 const ROWS=['QWERTZUIO','ASDFGHJK','PYXCVBNML'],DX=[44,86,128,170,212],CY=300,RD=92,ST=.3,per=[1.9,4.7,8.3,12.9,19.3],HW=15;
 const keyAt=(c,y0)=>{for(let r=0;r<3;r++){const i=ROWS[r].indexOf(c);if(i>=0)return [128+(i-(ROWS[r].length-1)/2)*24,y0+r*24]}return [128,y0]};
 const hash=(a,b,c)=>((Math.imul(a*73856093^b*19349663^c*83492791,2654435761)>>>0)/4294967296);
 const yr=r=>CY+RD*Math.sin(r*ST);
 seed=4242;const sockets=Array.from({length:26},(_,i)=>[24+(i%13)*17.3,578+(i/13|0)*20]);const cables=[[0,17],[3,22],[5,14],[8,25],[10,15],[12,19]].map(([a,b])=>{const p=new Path2D(),[x0,y0]=sockets[a],[x1,y1]=sockets[b];p.moveTo(x0,y0);p.bezierCurveTo(x0,y0+30+rnd()*14,x1,y1+30+rnd()*14,x1,y1);return p});
 let last=-1,k0=-1,path=null,pT=0,inL='A',outL='A',plen=600;
 return {g,update(tt){if(tt-last<.033)return;last=tt;
  const pos=per.map((p,i)=>{const u=tt/p+i*.37,k=Math.floor(u);return k+sm(.82,1,u-k)});
  const k=Math.floor(tt/per[0]);
  if(k!==k0){k0=k;pT=tt;inL=LAT[hash(k,1,2)*26|0];outL=LAT[(LAT.indexOf(inL)+1+(hash(k,5,9)*25|0))%26];
   const p=new Path2D(),[kx,ky]=keyAt(inL,450);let r=0;p.moveTo(kx,ky-8);p.lineTo(kx,430);p.lineTo(DX[0]-HW-4,430);p.lineTo(DX[0]-HW-4,yr(0));
   const hop=(d,dir)=>{const r2=Math.round(hash(k,d+dir*7,r)*6)-3,xa=DX[d]-dir*HW,xb=DX[d]+dir*HW;p.lineTo(xa,yr(r));p.bezierCurveTo(DX[d],yr(r),DX[d],yr(r2),xb,yr(r2));r=r2};
   for(let d=0;d<5;d++){hop(d,1);if(d<4)p.lineTo(DX[d+1]-HW,yr(r))}
   const r3=r>0?r-3:r+3;p.lineTo(236,yr(r));p.bezierCurveTo(244,yr(r),244,yr(r3),236,yr(r3));r=r3;p.lineTo(DX[4]+HW,yr(r));
   for(let d=4;d>=0;d--){hop(d,-1);if(d>0)p.lineTo(DX[d-1]+HW,yr(r))}
   const [lx,ly]=keyAt(outL,62);p.lineTo(DX[0]-HW-9,yr(r));p.lineTo(DX[0]-HW-9,160);p.lineTo(lx,160);p.lineTo(lx,ly+8);path=p}
  const age=tt-pT,fl=Math.exp(-age*1.3);
  paint(x,S,()=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';x.textAlign='center';x.textBaseline='middle';
   // lampboard above, keyboard below
   for(const [y0,lamp] of [[62,1],[450,0]])for(let r=0;r<3;r++)for(let i=0;i<ROWS[r].length;i++){const c=ROWS[r][i],[cx,cy]=keyAt(c,y0),on=lamp?c===outL:c===inL;
    x.globalAlpha=on?.35+.65*(lamp?sm(.15,.5,age)*fl+.25*fl:fl):.45;x.strokeStyle=on?WHITE:G;x.lineWidth=lamp?.8:1.3;x.beginPath();x.arc(cx,cy,8,0,TAU);x.stroke();
    if(on){x.globalAlpha*=.35;x.fillStyle=lamp?WHITE:G;x.fill();x.globalAlpha=1}
    x.fillStyle=on?WHITE:PALE;x.font='8px monospace';x.fillText(c,cx,cy+.5)}
   // the drums
   x.font='11px monospace';
   DX.forEach((dx,d)=>{const p=pos[d],f=p-Math.floor(p),b=Math.floor(p);
    x.globalAlpha=.55;x.strokeStyle=G;x.lineWidth=.8;x.beginPath();x.moveTo(dx-HW,yr(-4.4));x.lineTo(dx-HW,yr(4.4));x.moveTo(dx+HW,yr(-4.4));x.lineTo(dx+HW,yr(4.4));x.stroke();
    x.beginPath();x.ellipse(dx,yr(-4.4),HW,2.5,0,0,TAU);x.ellipse(dx,yr(4.4),HW,2.5,0,0,TAU);x.stroke();
    for(let r=-5;r<=5;r++){const ph=(r-f)*ST;if(Math.abs(ph)>1.4)continue;const c=Math.cos(ph),y=CY+RD*Math.sin(ph);
     x.globalAlpha=c*c*(Math.abs(r-f)<.5?1:.7);x.fillStyle=Math.abs(r-f)<.5?WHITE:G;x.save();x.translate(dx,y);x.scale(1,c);x.fillText(LAT[((b+r)%26+26)%26],0,.5);x.restore();
     // teeth on the drum edge turn with it
     x.globalAlpha=c*.5;x.strokeStyle=G;x.beginPath();x.moveTo(dx-HW,y-RD*Math.sin(ST/2)*c*.5);x.lineTo(dx-HW-3,y-RD*Math.sin(ST/2)*c*.5);x.stroke()}});
   x.globalAlpha=.7;x.strokeStyle=PALE;x.lineWidth=.8;x.strokeRect(24,CY-9,212,18);
   // reflector, and the current through the machine
   x.globalAlpha=.5;x.strokeStyle=G;x.beginPath();x.arc(236,CY,RD*.95,-1.25,1.25);x.stroke();
   if(path){x.strokeStyle=G;x.lineWidth=1;x.globalAlpha=.15+.5*fl;x.stroke(path);
    x.strokeStyle=WHITE;x.lineWidth=1.6;x.globalAlpha=Math.min(1,fl*1.5);x.setLineDash([18,4000]);x.lineDashOffset=-age*700+18;x.stroke(path);x.setLineDash([])}
   // plugboard
   x.globalAlpha=.5;x.strokeStyle=G;x.lineWidth=.8;for(const [sx,sy] of sockets){x.beginPath();x.arc(sx,sy,3,0,TAU);x.stroke()}
   x.globalAlpha=.35;x.lineWidth=1.4;for(const c of cables)x.stroke(c);
  });t.needsUpdate=true}}}

// ---------- hum and suck, seven drafts ----------
// Shared door: the outline breathes slowly instead of flickering, the hum rises as you come near, and the pull speeds up gently with proximity
function humDoor(lit,draw,{k=1.4,frameK=1.3,hum=.16,d0=.6,span=3.2,setup}={}){
 const {x,t,g}=neonDoor(lit,384,993,k);const fr=tubeFrame(0x1eea8c,frameK);g.add(fr);const st=setup?setup():{};
 let near=0,last=-1,clock=0;
 return {g,update(tt,cam){near+=(nearOf(g,cam,d0,span)-near)*.03;HUM.target=hum*near*near;
  const br=Math.max(1.3,frameK*1.12)+.18*Math.sin(tt*TAU*.11);fr.material.color.setRGB(.118*br,.918*br,.549*br);
  if(tt-last<.033)return;const dt=last<0?0:Math.min(.1,tt-last);last=tt;clock+=dt*(1+.9*near);
  paint(x,S,()=>draw(x,clock,tt,near,st));t.needsUpdate=true}}}
function vent(x,r){const v=x.createRadialGradient(VX,VY,0,VX,VY,r);v.addColorStop(0,'rgba(0,0,0,1)');v.addColorStop(.6,'rgba(0,0,0,.85)');v.addColorStop(1,'rgba(0,0,0,0)');x.globalCompositeOperation='source-over';x.globalAlpha=1;x.fillStyle=v;x.beginPath();x.arc(VX,VY,r,0,TAU);x.fill()}
// door-shaped frames receding toward the vent, so the door seems to fall away into itself
function tunnel(x,c,{n=16,speed=.045,twist=0,L=3.4,w=1.1,a=.8,heavy=0,col=G}={}){
 for(let i=0;i<n;i++){const u=((i/n+c*speed)%1+1)%1,s=Math.exp(-u*L),cx=VX+(128-VX)*s,cy=VY+(331-VY)*s,hw=112*s,hh=316*s;
  x.globalAlpha=a*Math.min(1,u*9)*(1-u)**.7;x.strokeStyle=col;x.lineWidth=w*Math.sqrt(s)*(heavy&&i%heavy===0?2.2:1);
  x.save();x.translate(cx,cy);x.rotate(twist*u);x.strokeRect(-hw,-hh,2*hw,2*hh);x.restore()}}
// streamlines from the outline into the vent, bent by a slow swirl, computed once
function streams(n,sw,sy=1.6){const P=[],per=2*(231+637);for(let i=0;i<n;i++){let s=(i+.5)/n*per,px,py;
 if(s<231){px=12.5+s;py=13}else if((s-=231)<637){px=243;py=12.5+s}else if((s-=637)<231){px=243.5-s;py=649}else{s-=231;px=13;py=649.5-s}
 const p=new Path2D();p.moveTo(px,py);for(let k=0;k<700;k++){const dx=px-VX,dy=(py-VY)/sy,r=Math.hypot(dx,dy);if(r<9)break;const q=sw*60/(r+30);
  let vx=-dx/r-q*dy/r,vy=(-dy/r+q*dx/r)*sy;const m=Math.hypot(vx,vy);px+=vx/m*2;py+=vy/m*2;p.lineTo(px,py)}P.push(p)}return P}
function iris(x,ap,R,n,rot,a){x.save();x.beginPath();x.arc(VX,VY,R,0,TAU);x.clip();x.strokeStyle=PALE;x.lineWidth=.9;x.globalAlpha=a;x.beginPath();
 for(let k=0;k<n;k++){const th=rot+k*TAU/n,px=VX+ap*Math.cos(th),py=VY+ap*Math.sin(th),dx=-Math.sin(th),dy=Math.cos(th);x.moveTo(px-dx*4,py-dy*4);x.lineTo(px+dx*R*2,py+dy*R*2)}x.stroke();x.restore();
 x.globalAlpha=a;x.strokeStyle=G;x.lineWidth=1.4;x.beginPath();x.arc(VX,VY,R,0,TAU);x.stroke()}

// Hum 1 · slow drain: the original idea slowed right down; rings sink into the vent and leave soft trails
const hum1=lit=>humDoor(lit,(x,c,tt,near)=>{x.globalCompositeOperation='source-over';x.globalAlpha=1;x.fillStyle='rgba(1,3,2,.2)';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
 const n=12;for(let i=0;i<n;i++){const f=((i/n-c*.07)%1+1)%1,r=f*f*250;x.strokeStyle=G;x.globalAlpha=(.1+.55*f)*Math.min(1,(1-f)*8);x.lineWidth=.6+1.8*f;x.beginPath();x.ellipse(VX,VY,r*.55,r,0,0,TAU);x.stroke()}
 vent(x,28)});

// Hum 2 · tunnel: door-shaped frames recede into the vent with a slight twist; the door seems to fall away into itself
const hum2=lit=>humDoor(lit,(x,c,tt,near)=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
 tunnel(x,c,{n:18,speed:.04,twist:.5,w:1.2,a:.85});vent(x,16)});

// Hum 3 · moiré: two families of fine rings around centres that slowly orbit each other; the interference swims and draws the eye in
const hum3=lit=>humDoor(lit,(x,c,tt,near)=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';x.strokeStyle=G;x.lineWidth=.8;
 const e=5+3*Math.sin(tt*.13),o=tt*.09;
 for(const f of [1,-1]){const cx=VX+f*e*Math.cos(o),cy=VY+f*e*Math.sin(o)*1.6;for(let j=0;j<46;j++){const r=(((j-c*.55)%46+46)%46)*5.6+5;x.globalAlpha=.36*Math.min(1,(r-5)/30)*Math.min(1,(262-r)/50);x.beginPath();x.ellipse(cx,cy,r*.58,r,0,0,TAU);x.stroke()}}
 vent(x,20)});

// Hum 4 · spiral: ten logarithmic arms turning inward over a fainter counter-spiral, which knit into a sunflower lattice; motes ride the arms down
const hum4=lit=>humDoor(lit,(x,c,tt,near,st)=>{x.globalCompositeOperation='source-over';x.globalAlpha=1;x.fillStyle='rgba(1,3,2,.55)';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
 const b=.2,r0=5,A=10,P=(r,th)=>[VX+r*Math.cos(th)*.62,VY+r*Math.sin(th)];
 for(const [dir,al,sp] of [[1,.5,.11],[-1,.2,-.05]]){x.strokeStyle=G;x.lineWidth=.9;x.globalAlpha=al;x.beginPath();
  for(let a=0;a<A;a++){const off=a*TAU/A+c*sp;for(let th=0;th<30;th+=.1){const r=r0*Math.exp(b*th);if(r>340)break;const [px,py]=P(r,dir*th+off);th?x.lineTo(px,py):x.moveTo(px,py)}}x.stroke()}
 x.fillStyle=PALE;for(const m of st.motes){const q=((m.p+c*.05)%1),r=340*Math.exp(-q*4.2),th=Math.log(r/r0)/b+m.arm*TAU/A+c*.11,[px,py]=P(r,th);x.globalAlpha=.8*Math.min(1,q*6)*(1-q);x.fillRect(px-.8,py-.8,1.6,1.6)}
 vent(x,22)},{setup:()=>{seed=88;return {motes:Array.from({length:70},()=>({p:rnd(),arm:rnd()*10|0}))}}});

// Hum 5 · field lines: the pull drawn as a flow field, like iron filings around a magnet; dashes slide along the lines into the vent while slow pressure rings follow them
const hum5=lit=>humDoor(lit,(x,c,tt,near,st)=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';x.strokeStyle=G;
 x.globalAlpha=.11;x.lineWidth=.6;for(const p of st.P)x.stroke(p);
 x.globalAlpha=.75;x.lineWidth=1.1;x.setLineDash([3,24]);x.lineDashOffset=-c*16;for(const p of st.P)x.stroke(p);x.setLineDash([]);
 for(let i=0;i<5;i++){const f=((i/5-c*.05)%1+1)%1,r=f*f*260;x.globalAlpha=.16*f*Math.min(1,(1-f)*6);x.lineWidth=2.5;x.beginPath();x.ellipse(VX,VY,r*.6,r,0,0,TAU);x.stroke()}
 vent(x,18)},{setup:()=>({P:streams(64,.55)})});

// Hum 6 · iris: the tunnel and the field together, faint, around a mechanical iris that opens as you come close and turns very slowly
const hum6=lit=>humDoor(lit,(x,c,tt,near,st)=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
 tunnel(x,c,{n:14,speed:.035,twist:.35,w:1,a:.5,heavy:4});
 x.strokeStyle=G;x.globalAlpha=.3;x.lineWidth=.9;x.setLineDash([2,26]);x.lineDashOffset=-c*13;for(const p of st.P)x.stroke(p);x.setLineDash([]);
 vent(x,40);x.globalCompositeOperation='lighter';iris(x,8+18*near+2*Math.sin(tt*.4),34,9,tt*.06,.85);
 const core=x.createRadialGradient(VX,VY,0,VX,VY,30);core.addColorStop(0,'rgba(120,255,200,.0)');core.addColorStop(.5,`rgba(120,255,200,${.08+.08*near})`);core.addColorStop(1,'rgba(0,0,0,0)');x.globalAlpha=1;x.fillStyle=core;x.fillRect(VX-30,VY-30,60,60)},
 {setup:()=>({P:streams(48,.7)})});

// Hum 7 · the throat: everything refined into one instrument. A graduated bezel with a highlight circling it at the hum's pace, the field, a tunnel with heavier ribs, a standing wave around the iris that you can almost hear, and dust drifting in
const hum7=lit=>humDoor(lit,(x,c,tt,near,st)=>{x.globalCompositeOperation='source-over';x.globalAlpha=1;x.fillStyle='rgba(1,3,2,.6)';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
 // bezel ticks along the inside of the outline, lit by a slow travelling highlight
 const per=st.ticks.length,h=(tt*.045)%1;x.strokeStyle=PALE;
 for(let i=0;i<per;i++){const [px,py,nx,ny,M]=st.ticks[i];let d=Math.abs(i/per-h);d=Math.min(d,1-d);x.globalAlpha=.12+.7*Math.exp(-d*d*400);x.lineWidth=M?.9:.5;const L=M?7:3.5;x.beginPath();x.moveTo(px,py);x.lineTo(px+nx*L,py+ny*L);x.stroke()}
 x.strokeStyle=G;x.globalAlpha=.07;x.lineWidth=.5;for(const p of st.P)x.stroke(p);
 x.globalAlpha=.4;x.lineWidth=.8;x.setLineDash([1.5,30]);x.lineDashOffset=-c*11;for(const p of st.P)x.stroke(p);x.setLineDash([]);
 tunnel(x,c,{n:20,speed:.03,twist:.28,w:.8,a:.55,heavy:5,L:3.6});
 vent(x,58);x.globalCompositeOperation='lighter';
 // (Slain 15:31: nothing in the centre, the standing wave and iris removed)
 // dust drifting in on long spirals
 x.fillStyle=WHITE;for(const m of st.dust){const q=(m.p+c*.035)%1,r=300*Math.exp(-q*3.6),th=m.a+Math.log(300/r)*1.6;x.globalAlpha=.7*Math.min(1,q*5)*(1-q)**.5;x.fillRect(VX+r*Math.cos(th)*.6-.6,VY+r*Math.sin(th)-.6,1.2,1.2)}
 const core=x.createRadialGradient(VX,VY,0,VX,VY,36);core.addColorStop(0,'rgba(0,0,0,0)');core.addColorStop(.55,`rgba(140,255,210,${.07+.1*near})`);core.addColorStop(1,'rgba(0,0,0,0)');x.globalAlpha=1;x.fillStyle=core;x.fillRect(VX-36,VY-36,72,72)},
 {hum:.18,setup:()=>{seed=707;const ticks=[],a=IN+1,b=256-IN-1,c=IN+1,d=662-IN-1;let i=0;
  for(let s=a;s<b;s+=4.5)ticks.push([s,c,0,1,i++%6===0]);for(let s=c;s<d;s+=4.5)ticks.push([b,s,-1,0,i++%6===0]);for(let s=b;s>a;s-=4.5)ticks.push([s,d,0,-1,i++%6===0]);for(let s=d;s>c;s-=4.5)ticks.push([a,s,1,0,i++%6===0]);
  return {ticks,P:streams(56,.6),dust:Array.from({length:110},()=>({p:rnd(),a:rnd()*TAU}))}}});

// f. Blade Runner (round three): rain on black glass, and a vertical neon sign that fails and catches between three haunting lines
//    苦しみは神の言葉 kurushimi wa kami no kotoba, "suffering is the language of God"
//    日本人にしか読めない nihonjin ni shika yomenai, "only the Japanese can read this"
//    東京に魂を置いてきた Tōkyō ni tamashii o oite kita, "I left my soul in Tokyo"
const BR_LINES=['苦しみは神の言葉','日本人にしか読めない','東京に魂を置いてきた'],JFONT='"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif';
function bladerunner(lit){
 const {x,t,g}=neonDoor(lit,256,662,1.3);g.add(tubeFrame(0x1eea8c,1.2));
 const drops=Array.from({length:80},()=>({x:Math.random()*256,y:Math.random()*662,v:20+Math.random()*80,l:6+Math.random()*24}));
 let last=0;return {g,update(tt){if(tt-last<.033)return;const dt=Math.min(.1,tt-last);last=tt;paint(x,1,()=>{
  x.fillStyle='#020403';x.fillRect(0,0,256,662);
  const cyc=tt/13,li=Math.floor(cyc)%3,f=cyc-Math.floor(cyc);
  let on=Math.sin(tt*23)>-.92?1:.35;if(f>.94)on*=Math.random()<.55?.05:.4;else if(f<.05)on*=Math.random()<.5?.1:.8;
  const chars=[...BR_LINES[li]],n=chars.length,sp=Math.min(56,470/n),fs=sp*.8,y0=58,h=n*sp+26;
  x.save();x.shadowColor='#1eea8c';x.shadowBlur=18;x.fillStyle=`rgba(120,255,190,${.95*on})`;x.font=`bold ${fs}px ${JFONT}`;x.textAlign='center';x.textBaseline='middle';
  chars.forEach((ch,i)=>x.fillText(ch,70,y0+13+sp*(i+.5)));x.restore();
  x.strokeStyle=`rgba(30,234,140,${.7*on})`;x.lineWidth=3;x.strokeRect(34,y0,72,h);
  // a small amber 立入禁止 (no entry) placard, steady while the big sign fails
  x.save();x.fillStyle='#ff9a2a';x.shadowColor='#ff9a2a';x.shadowBlur=9;x.font=`bold 15px ${JFONT}`;x.textAlign='center';['立','入','禁','止'].forEach((ch,i)=>x.fillText(ch,196,470+i*21));x.restore();
  x.strokeStyle='rgba(255,154,42,.6)';x.lineWidth=1.2;x.strokeRect(184,455,24,88);
  x.fillStyle='rgba(30,234,140,.08)';for(let i=0;i<6;i++)x.fillRect(140+Math.sin(tt*.7+i)*20,560+i*14,70,5);
  // the glow smears downward, as on wet glass
  x.globalAlpha=.18;x.drawImage(x.canvas,0,0,256,560,0,30,256,590);x.globalAlpha=1;
  for(const r of drops){r.y+=r.v*dt;if(r.y>700){r.y=-30;r.x=Math.random()*256}const gr=x.createLinearGradient(r.x,r.y-r.l,r.x,r.y);gr.addColorStop(0,'rgba(170,255,220,0)');gr.addColorStop(1,'rgba(170,255,220,.55)');x.strokeStyle=gr;x.lineWidth=1.4;x.beginPath();x.moveTo(r.x,r.y-r.l);x.lineTo(r.x+.5,r.y);x.stroke();x.fillStyle='rgba(200,255,230,.7)';x.fillRect(r.x-1,r.y-1,2,2)}
 });t.needsUpdate=true}}}

// ---------- keypads that belong to the doors ----------
// The wall keypad beside the locked door, redrawn as a small neon panel in each door family's language. Idle, it plays out someone trying a code and being refused.
const KPW=.13,KPH=.22,CODE=[1,9,0,7];
function keypad(lit,kind){
 const [c,x]=canvas(256,434),tx=tex(c),g=new THREE.Group();
 g.add(new THREE.Mesh(new THREE.BoxGeometry(KPW,KPH,.01),faceOnly(lit,glassLeaf(lit,tx,1.25,0xffffff,0x030504))));
 const e=.0035,hw=KPW/2-.005,hh=KPH/2-.005;g.add(new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(2*hw+e,e,e).translate(0,hh,.007),new THREE.BoxGeometry(2*hw+e,e,e).translate(0,-hh,.007),new THREE.BoxGeometry(e,2*hh-e,e).translate(hw,0,.007),new THREE.BoxGeometry(e,2*hh-e,e).translate(-hw,0,.007)]),tubeMat(0x1eea8c,1.2)));   /* square corners, as tubeGeo */
 g.rotation.y=-Math.PI/2;
 const KJ='一二三四五六七八九＊〇＃',KL='123456789*0#',keys=kind==='kanji'?KJ:KL;
 const rings=kind==='cipher'?[{r:12,w:11,kind:'glyph',set:'phaistos',n:9,per:2.9,dir:1},{r:24,w:10,kind:'glyph',set:'lineara',n:16,per:4.1,dir:-1},{r:35,w:11,kind:'glyph',set:'khitan',n:21,per:3.3,dir:1},{r:47,w:7,kind:'ticks',n:48,major:4,per:6.1,dir:-1,a:.7}].map(s=>({...s,sp:ringSprite(s)})):null;
 const drops=kind==='kanji'?Array.from({length:14},()=>({x:Math.random()*128,y:Math.random()*217,v:8+Math.random()*25,l:4+Math.random()*10})):null;
 let last=-1,pad4=null;
 return {g,update(tt,light){if(tt-last<.04)return;const dt=last<0?0:tt-last;last=tt;
  const open=light&&light.g>light.r,cyc=(tt%9),pressed=open?null:cyc<3.2?CODE[Math.floor(cyc/.8)]:null,typed=open?4:cyc<3.2?Math.floor(cyc/.8)+1:cyc<4.4?4:0,refused=!open&&cyc>3.2&&cyc<4.4;   /* Slain 16:04: once the door is solved the pad stops trying and holds the right code, lit */
  const stat=open?'#3dff9a':'#ff3a2a';
  x.setTransform(2,0,0,2,0,0);x.save();x.beginPath();x.rect(5,5,118,207);x.clip();x.fillStyle='#010302';x.fillRect(0,0,128,217);x.globalCompositeOperation='lighter';x.textAlign='center';x.textBaseline='middle';
  // status bar and display window
  x.globalAlpha=refused&&Math.sin(tt*30)>0?1:.8;x.fillStyle=stat;x.fillRect(44,13,40,3);
  x.globalAlpha=.7;x.strokeStyle=G;x.lineWidth=.8;x.strokeRect(16,24,96,20);
  if(kind==='cipher'){// the lock pad in miniature: four concentric rings of numerals, turned one by one to 一九〇七 and refused
   if(!pad4)pad4=[0,1,2,3].map(i=>({a:0,r:13+i*10}));x.textAlign='center';x.textBaseline='middle';const cx=64,cy=124;
   pad4.forEach((g,i)=>{const want=i<typed?CODE[i]:Math.floor(tt*.3+i*2.7)%10,ta=-want*TAU/10;g.a+=wrap(ta-g.a)*.1;const v=((Math.round(-g.a/(TAU/10))%10)+10)%10;
    x.globalAlpha=open?1:.9;x.font=`600 11px ${JFONT}`;x.fillStyle=refused?'#ff5a3a':open?WHITE:PALE;if(open){x.save();x.shadowColor='#3dff9a';x.shadowBlur=6;x.fillText(KNUM[v],37+i*18,34.5);x.restore()}else x.fillText(KNUM[v],37+i*18,34.5);
    x.save();x.translate(cx,cy);x.strokeStyle=G;x.lineWidth=.7;x.globalAlpha=.8;x.beginPath();x.arc(0,0,g.r+9,0,TAU);x.stroke();x.rotate(g.a);
    x.font=`600 ${5+i*.6}px ${JFONT}`;x.fillStyle=G;for(let k=0;k<10;k++){x.save();x.rotate(k/10*TAU);x.globalAlpha=k===v?1:.55;x.fillText(KNUM[k],0,-(g.r+4.5));x.restore()}x.restore()});
   x.globalAlpha=.85;x.strokeStyle=PALE;x.lineWidth=.8;x.strokeRect(cx-4,cy-53,8,40);x.fillStyle=PALE;x.beginPath();x.moveTo(cx,cy-55);x.lineTo(cx-2.5,cy-59);x.lineTo(cx+2.5,cy-59);x.fill();
   x.globalAlpha=.6;x.strokeStyle=G;for(let i=0;i<3;i++){x.beginPath();x.arc(40+i*24,196,5,0,TAU);x.stroke();if(open){x.globalAlpha=.35;x.fillStyle='#3dff9a';x.fill();x.globalAlpha=.6}}}
  else if(kind==='hum'){const cx=64,cy=124;
   for(let i=0;i<6;i++){const f=((i/6-tt*.04)%1+1)%1,r=f*f*34;x.globalAlpha=.4*f*Math.min(1,(1-f)*6);x.strokeStyle=G;x.lineWidth=.6+f;x.beginPath();x.arc(cx,cy,r,0,TAU);x.stroke()}
   const h=(tt*.05)%1;x.font='9px monospace';
   for(let i=0;i<12;i++){const a=-Math.PI/2+i/12*TAU,kx=cx+Math.cos(a)*46,ky=cy+Math.sin(a)*46,dg=(i+1)%10,on=pressed!==null&&dg===pressed;let d=Math.abs(i/12-h);d=Math.min(d,1-d);
    x.globalAlpha=on?1:.35+.5*Math.exp(-d*d*120);x.strokeStyle=on?WHITE:G;x.lineWidth=on?1.3:.8;x.beginPath();x.arc(kx,ky,7,0,TAU);x.stroke();x.fillStyle=on?WHITE:PALE;x.fillText(i<10?String(dg):i===10?'*':'#',kx,ky+.5)}
   x.globalCompositeOperation='source-over';const v=x.createRadialGradient(cx,cy,0,cx,cy,12);v.addColorStop(0,'#000');v.addColorStop(1,'rgba(0,0,0,0)');x.globalAlpha=1;x.fillStyle=v;x.beginPath();x.arc(cx,cy,12,0,TAU);x.fill();x.globalCompositeOperation='lighter'}
  else{x.font=kind==='kanji'?`13px ${JFONT}`:'12px monospace';
   for(let i=0;i<12;i++){const kx=34+(i%3)*30,ky=78+Math.floor(i/3)*32,dg=i<9?i+1:i===10?0:null,on=pressed!==null&&dg===pressed;
    x.globalAlpha=on?1:.55;x.strokeStyle=on?WHITE:G;x.lineWidth=on?1.4:.8;x.beginPath();x.arc(kx,ky,11,0,TAU);x.stroke();if(on){x.globalAlpha=.25;x.fillStyle=G;x.fill();x.globalAlpha=1}
    x.fillStyle=on?WHITE:PALE;x.fillText(keys[i],kx,ky+.5)}}
  // what has been typed so far, or the refusal
  if(kind!=='cipher'){x.globalAlpha=.9;if(refused&&Math.sin(tt*14)>-.3){x.fillStyle='#ff5a3a';x.font=kind==='kanji'?`11px ${JFONT}`:'9px monospace';x.fillText(kind==='kanji'?'拒否':'DENIED',64,34.5)}
   else{x.fillStyle=PALE;for(let i=0;i<4;i++){x.beginPath();x.arc(43+i*14,34,i<typed?2.4:1,0,TAU);x.fill()}}}
  if(drops){x.globalCompositeOperation='lighter';for(const r of drops){r.y+=r.v*dt;if(r.y>230){r.y=-12;r.x=Math.random()*128}x.globalAlpha=.45;x.strokeStyle=PALE;x.lineWidth=.7;x.beginPath();x.moveTo(r.x,r.y-r.l);x.lineTo(r.x+.3,r.y);x.stroke()}}
  x.restore();t_up(tx)}}}
const t_up=t=>{t.needsUpdate=true};


// ---------- rotor stack variations (Slain 15:32: build from the rotor stack) ----------
const STACK=[{r:16,w:11,kind:'text',set:DIG,n:10,per:2.3,dir:1},{r:28,w:13,kind:'text',set:LAT,n:26,per:3.1,dir:-1},{r:42,w:8,kind:'ticks',n:60,major:5,per:1.7,dir:1,a:.7},
 {r:51,w:13,kind:'text',set:KATA,n:30,per:4.3,dir:1},{r:65,w:12,kind:'rune',n:32,seed:300,per:2.9,dir:-1},{r:78,w:8,kind:'dots',n:40,seed:77,per:5.7,dir:1,a:.8},
 {r:87,w:13,kind:'text',set:GRK,n:24,per:3.7,dir:-1},{r:101,w:9,kind:'ticks',n:120,major:10,per:7.1,dir:1,a:.7}];
const build=(list,k=1)=>list.map(s=>{const o={...s,r:s.r*k,w:s.w*k};return {...o,sp:ringSprite(o)}});
const rotorDoor=lit=>{const o=neonDoor(lit,384,993,1.3);o.g.add(tubeFrame(0x1eea8c,1,.03,.008));return o};
function slot(x,cx,cy,r0,r1,m){x.globalAlpha=.75+.25*m;x.strokeStyle=m>.5?WHITE:PALE;x.lineWidth=1+m;x.strokeRect(cx-5,cy-r1,10,r1-r0);
 x.beginPath();x.moveTo(cx,cy-r1-5);x.lineTo(cx-5,cy-r1-13);x.lineTo(cx+5,cy-r1-13);x.closePath();x.fillStyle=x.strokeStyle;x.fill();
 if(m>0){x.globalAlpha=.22*m;x.fillStyle=WHITE;x.fillRect(cx-5,cy-r1,10,r1-r0)}}

// n. Armillary: the same eight rings, each tipped on its own slowly turning axis like an armillary sphere; at the alignment they fold flat to face you and the slot lights
function armillary(lit){const {x,t,g}=rotorDoor(lit),R=build(STACK),CX=128,CY=330;let last=-1;
 return {g,update(tt){if(tt-last<.033)return;last=tt;const {ts,m}=alignClock(tt);
  paint(x,S,()=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
   R.forEach((r,i)=>{const psi=i*.8+tt*.045*(i%2?1:-1),tau=(1-m)*(.25+.6*(.5+.5*Math.sin(tt*.06+i*1.3)));
    x.save();x.translate(CX,CY);x.rotate(psi);x.scale(1,Math.cos(tau));x.rotate(-psi);x.globalAlpha=.55+.4*Math.cos(tau);drawRing(x,r.sp,0,0,wrap(stepAng(ts,r.per,r.n,r.dir))*(1-m));x.restore()});
   x.globalAlpha=.5;x.fillStyle=PALE;x.beginPath();x.arc(CX,CY,2.5,0,TAU);x.fill();
   slot(x,CX,CY,16,111,m)});t.needsUpdate=true}}}

// o. Totem: three smaller stacks one above another on a single reading line that runs the height of the door; the alignment falls through them from top to bottom
function totem(lit){const {x,t,g}=rotorDoor(lit),k=.86,CX=128,YS=[122,331,540];
 const TS=[['tangut','kanji','nushu'],['egyptian','luwian','meroitic'],['cuneiform','lineara','phaistos']],TR=['signwriting','orkhon','szekely'];
 const sets=TS.map((s,j)=>build(STACK.map((r,i)=>r.kind==='text'?{...r,kind:'glyph',set:s[i%3],n:Math.min(r.n,22),per:r.per*(1+.13*j)}:r.kind==='rune'?{...r,kind:'glyph',set:TR[j],n:26,per:r.per*(1+.11*j)}:r.kind==='dots'?{...r,kind:'glyph',set:'pigpen',n:34,per:r.per*(1+.11*j)}:{...r,per:r.per*(1+.11*j)}),k));
 let last=-1;
 return {g,update(tt){if(tt-last<.033)return;last=tt;
  paint(x,S,()=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
   const ms=YS.map((_,j)=>alignClock(tt-j*1.1));
   x.globalAlpha=.35;x.strokeStyle=G;x.lineWidth=.8;x.setLineDash([2,6]);x.lineDashOffset=-tt*6;x.beginPath();x.moveTo(CX,14);x.lineTo(CX,648);x.stroke();x.setLineDash([]);
   YS.forEach((cy,j)=>{const {ts,m}=ms[j];x.globalAlpha=.9;for(const r of sets[j])drawRing(x,r.sp,CX,cy,wrap(stepAng(ts,r.per,r.n,r.dir,j*.21))*(1-m));slot(x,CX,cy,16*k,111*k,m)});
   const all=Math.min(...ms.map(o=>o.m));if(all>0){x.globalAlpha=.6*all;x.strokeStyle=WHITE;x.lineWidth=1.5;x.beginPath();x.moveTo(CX,14);x.lineTo(CX,648);x.stroke()}
  });t.needsUpdate=true}}}

// p. Parallax: the rings sit at four depths behind the glass and shift against each other as you move, so the stack reads as a real well of rotors
function parallax(lit){const {x,t,g}=rotorDoor(lit),CX=128,CY=330,UNIT=256/.76;
 const layers=[{dz:0,rings:build(STACK.slice(5))},{dz:.05,rings:build(STACK.slice(3,5))},{dz:.12,rings:build(STACK.slice(1,3))},{dz:.24,rings:build(STACK.slice(0,1))}];
 let last=-1,px=0,py=0,pz=1.5;
 return {g,update(tt,cam){if(tt-last<.033)return;last=tt;const p=camLocal(g,cam);if(p){px+=(p.x-px)*.2;py+=(p.y-py)*.2;pz+=(Math.max(.2,p.z)-pz)*.2}const {ts,m}=alignClock(tt);
  paint(x,S,()=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
   for(let li=layers.length-1;li>=0;li--){const L=layers[li],f=L.dz/(pz+L.dz),cx=CX+px*f*UNIT,cy=CY-py*f*UNIT;
    x.globalAlpha=.95-li*.13;for(const r of L.rings)drawRing(x,r.sp,cx,cy,wrap(stepAng(ts,r.per,r.n,r.dir))*(1-m));
    // fine struts tie each layer to the one in front
    if(li>0){x.globalAlpha=.18;x.strokeStyle=G;x.lineWidth=.6;const Ln=layers[li-1],fn=Ln.dz/(pz+Ln.dz),nx=CX+px*fn*UNIT,ny=CY-py*fn*UNIT,r0=L.rings.at(-1).r+L.rings.at(-1).w,r1=Ln.rings[0].r;
     x.beginPath();for(let k=0;k<6;k++){const a=k/6*TAU+.3;x.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);x.lineTo(nx+Math.cos(a)*r1,ny+Math.sin(a)*r1)}x.stroke()}}
   slot(x,CX,CY,78,111,m)});t.needsUpdate=true}}}

// q. Gearwork: the stack's outer ring is toothed and drives a train of small gears up and down the door, turning only when the ring clicks
// Slain 14:40: lotus-petal teeth. Each tooth is an ogee petal drawn to a point; each gap is the same petal turned over, so it comes to a point too,
// and a petal of one cog lies in the cusp between two petals of the next (the profile keeps f(u+½)=1-f(u)). Tooth centres stay at 5/8 of a pitch,
// where the old square teeth sat, so the meshing phases (phi0) still hold. lotusVein: a fainter inner line inside each petal
const lotusF=u=>{const a=Math.abs(u);if(a<.25){const s=a/.25;return .5+.5*Math.pow(1-s,1.8)}const s=(.5-a)/.25;return .5-.5*Math.pow(1-s,1.8)};
function gearPathFine(r,teeth,h,vein=0){const p=new Path2D(),P=TAU/teeth,rb=r-h,N=28;let first=true;
 for(let k=0;k<teeth;k++)for(let j=0;j<N;j++){const u=j/N-.5,a=(k+.625)*P+u*P,f=lotusF(u),rr=vein?rb+h*.62*Math.max(0,f-.5)*2-h*.05:rb+h*f;
  if(first){p.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);first=false}else p.lineTo(Math.cos(a)*rr,Math.sin(a)*rr)}p.closePath();return p}
function gearPath(r,teeth,h=2.6){const p=new Path2D();for(let i=0;i<=teeth*2;i++){const a=i/(teeth*2)*TAU,rr=i%2?r:r-h,a2=a+TAU/(teeth*4);p[i?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr);p.lineTo(Math.cos(a2)*rr,Math.sin(a2)*rr)}p.closePath();return p}
function gearwork(lit){const {x,t,g}=rotorDoor(lit),R=build(STACK),CX=128,CY=330,RO=112;
 const outer=gearPath(RO,96,3);
 // a chain of gears above and below; each one's centre sits a mesh distance from the last
 const chain=[];for(const sg of [-1,1]){let px=CX,py=CY,pr=RO,dir=1,ratio=1;for(const [r,ang] of [[26,0],[15,-.9],[34,.35],[18,1.2],[24,-.4]]){const a=-Math.PI/2*sg*-1,th=(sg<0?-Math.PI/2:Math.PI/2)+ang,dd=pr+r-2;const cx=px+Math.cos(th)*dd,cy=py+Math.sin(th)*dd;if(cy<30||cy>632)break;dir=-dir;ratio=ratio*pr/r;chain.push({cx,cy,r,dir,ratio,p:gearPath(r,Math.round(r*.9)),sp:ringSprite({r:r*.45,w:r*.28,kind:'text',set:sg<0?KATA:GRK,n:Math.max(6,Math.round(r*.5)),edge:false})});px=cx;py=cy;pr=r}}
 let last=-1;
 return {g,update(tt){if(tt-last<.033)return;last=tt;const {ts,m}=alignClock(tt);
  paint(x,S,()=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);x.globalCompositeOperation='lighter';
   const outerA=wrap(stepAng(ts,7.1,120,1))*(1-m);
   x.globalAlpha=.9;R.forEach(r=>drawRing(x,r.sp,CX,CY,wrap(stepAng(ts,r.per,r.n,r.dir))*(1-m)));
   x.save();x.translate(CX,CY);x.rotate(outerA);x.strokeStyle=G;x.lineWidth=.9;x.globalAlpha=.7;x.stroke(outer);x.restore();
   for(const c of chain){const a=-outerA*c.ratio*c.dir;x.save();x.translate(c.cx,c.cy);x.rotate(a);x.globalAlpha=.75;x.strokeStyle=G;x.lineWidth=.9;x.stroke(c.p);
    x.globalAlpha=.4;x.beginPath();x.arc(0,0,c.r*.25,0,TAU);x.stroke();for(let k=0;k<5;k++){x.rotate(TAU/5);x.beginPath();x.moveTo(0,c.r*.25);x.lineTo(0,c.r*.42);x.stroke()}x.restore();
    x.globalAlpha=.7;drawRing(x,c.sp,c.cx,c.cy,a*.5);x.globalAlpha=.8;x.fillStyle=PALE;x.beginPath();x.arc(c.cx,c.cy,1.6,0,TAU);x.fill()}
   slot(x,CX,CY,16,111,m)});t.needsUpdate=true}}}

// r. Keyhole: every ring has one gap in it, and behind the rings is light. Out of step, the light leaks through in scattered slivers; at the alignment the gaps line up and a keyhole opens
function keyhole(lit){const {x,t,g}=rotorDoor(lit),CX=128,CY=330,GAP=.2;
 const R=STACK.map(s=>{const sp=ringSprite({...s,n:s.n,gap:GAP});const R2=s.r+s.w,size=Math.ceil((2*R2+6)*S),[c,mx]=canvas(size,size);mx.setTransform(S,0,0,S,size/2,size/2);
  mx.fillStyle='#010302';mx.beginPath();mx.arc(0,0,R2+1.2,Math.PI/2+GAP/2,Math.PI/2-GAP/2+TAU);mx.arc(0,0,s.r-1.2,Math.PI/2-GAP/2+TAU,Math.PI/2+GAP/2,true);mx.closePath();mx.fill();
  return {...s,sp,mask:{c,u:size/S,a:1}}});
 let last=-1;
 return {g,update(tt){if(tt-last<.033)return;last=tt;const {ts,m}=alignClock(tt);
  paint(x,S,()=>{x.fillStyle='#010302';x.fillRect(0,0,256,662);
   // the light behind
   x.globalCompositeOperation='lighter';const L=x.createRadialGradient(CX,CY,0,CX,CY,118);L.addColorStop(0,`rgba(230,255,240,${.75+.25*m})`);L.addColorStop(.5,`rgba(120,255,190,${.45+.4*m})`);L.addColorStop(1,'rgba(30,234,140,.15)');
   x.globalAlpha=1;x.fillStyle=L;x.beginPath();x.arc(CX,CY,114,0,TAU);x.fill();
   const angs=R.map(r=>wrap(stepAng(ts,r.per,r.n,r.dir))*(1-m));
   x.globalCompositeOperation='source-over';R.forEach((r,i)=>drawRing(x,r.mask,CX,CY,angs[i]));
   x.globalCompositeOperation='lighter';x.globalAlpha=.9;R.forEach((r,i)=>drawRing(x,r.sp,CX,CY,angs[i]));
   x.globalAlpha=.6;x.strokeStyle=G;x.lineWidth=.8;x.beginPath();x.arc(CX,CY,114,0,TAU);x.stroke();
   slot(x,CX,CY,16,111,m);
   if(m>0){x.globalAlpha=.35*m;x.strokeStyle=WHITE;x.lineWidth=1;x.beginPath();x.arc(CX,CY,120+6*m,0,TAU);x.stroke()}
  });t.needsUpdate=true}}}


// ---------- the chakra machines (Slain 15:52) ----------
// One slow driver turns a train of meshing cogs. The parallax rotor stack sits at eye level as the main cog; smaller glyph mandalas mesh above and below it,
// so a little cog at the bottom visibly turns everything up to the main stack. The main stack's rings ratchet off the same driver, each with one gap,
// and light sits behind them: every turn some rings line up and slivers leak through; every sixth turn all of them line up and a keyhole opens.
const UNITPM=256/.76;
function maskSprite(s,gap){const R2=s.r+s.w,size=Math.ceil((2*R2+6)*S),[c,mx]=canvas(size,size);mx.setTransform(S,0,0,S,size/2,size/2);mx.fillStyle='#010302';mx.beginPath();
 const a0=gap?Math.PI/2+gap/2:0,a1=gap?Math.PI/2-gap/2+TAU:TAU;mx.arc(0,0,R2+1.2,a0,a1);mx.arc(0,0,Math.max(0,s.r-1.2),a1,a0,true);mx.closePath();mx.fill();return {c,u:size/S,a:1}}
// the driver eases through each turn, rests a moment at each whole turn, and rests longer every sixth, when everything lines up
function driver(t,D=6.5,h=1.2,Hh=5){const SP=6*D+5*h+Hh,k=Math.floor(t/SP);let r=t-k*SP;const u0=k*6;
 for(let c=0;c<6;c++){if(r<D){const f=r/D;return {u:u0+c+f*f*(3-2*f),rest:0,full:0}}r-=D;if(c<5){if(r<h)return {u:u0+c+1,rest:Math.sin(Math.PI*r/h),full:0};r-=h}}
 // Slain 15:43: when everything lines up the glow used to hold, then cut out as the next turn began. It rises quickly and fades away over the second half of the rest
 const x=Math.min(1,r/Hh),fall=1-sm(.45,1,x);return {u:u0+6,rest:fall,full:sm(0,.18,x)*fall}}
const stepped=(v,e=.75)=>{const k=Math.floor(v);return k+sm(e,1,v-k)};
// main stack: k is how many turns of the driver a ring takes to come round, so they all meet every sixth turn
const MAIN_RINGS=[{r:16,w:11,kind:'glyph',set:'phaistos',n:8,k:1,dir:1,dz:.15},{r:28,w:13,kind:'glyph',set:'lineara',n:14,k:2,dir:-1,dz:.15},
 {r:42,w:8,kind:'ticks',n:60,major:5,k:1,dir:1,cont:1,dz:.08,a:.7},{r:51,w:13,kind:'glyph',set:'medefaidrin',n:22,k:1,dir:1,dz:.08},
 {r:65,w:12,kind:'glyph',set:'cyprominoan',n:26,k:3,dir:-1,dz:.035},{r:78,w:8,kind:'glyph',set:'pigpen',n:34,k:1,dir:1,dz:.035,a:.85},
 {r:87.8,w:11.4,kind:'glyph',set:'lineara',n:34,k:2,dir:-1,dz:0,gapK:.8},{r:101,w:9,kind:'ticks',n:120,major:10,k:6,dir:1,cont:1,dz:0,a:.7}];
const CHAKRA_SETS=['siddham','tangut','grantha','egyptian','luwian','nushu','medefaidrin','orkhon','szekely','kikakui','bamum','ogham','signwriting','kanji','hentaigana','soyombo','albanian','glagolitic','brahmi','cuneiform','sharada','devanagari'];


// ---------- the chakra machines, built in real depth (Slain 16:21, 16:35) ----------
// Every ring, cog and seed is its own plane inside a black well behind the glass, at its own depth, so the parallax is the camera's own.
// Textures are drawn once at high resolution and only rotated each frame. The light lives in each ring's gap, so no masks and no black edges.
// The well narrows as it deepens, so it stays clear of the end wall's mouldings just behind the door.
const UPM=.76/256,FACE=.015,RES=6,WELL=.62;
// live dials, set from the panel (main.js) and saved there
export const CHAKRA={frame:1,grain:.4,halation:.6,chroma:.5,vignette:.45,weave:.25,flicker:.2,cycle:6.5,pause:1.2,rest:5,depth:1,rings:1,rims:1,kanji:1,gap:1,pulse:1,belts:1,rain:1,planes:1};
const KANJI=[...'苦しみは神の言葉'];
const addMat=(map,col=0xffffff)=>new THREE.MeshBasicMaterial({map,color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
function plane(c,uw,uh=uw){const tx=freeAfterUpload(tex(c));tx.anisotropy=8;return new THREE.Mesh(new THREE.PlaneGeometry(uw*UPM,uh*UPM),addMat(tx))}
const place=(o,ux,uy,dz)=>{o.position.set((ux-128)*UPM,(331-uy)*UPM+DH/2,FACE-dz);o.userData.dz=dz;return o};
function canvasU(uw,uh=uw,res=RES){const w=Math.ceil(uw*res),h=Math.ceil(uh*res),[c,x]=pcanvas(w,h);x.setTransform(res,0,0,res,w/2,h/2);return {c,x,uw:w/res,uh:h/res}}
let ATLAS_TEX=null;const atlasTex=()=>ATLAS_TEX||(ATLAS_TEX=(()=>{/* Dec 16: tinted straight at the largest size the renderer takes (2048 on phones, where three.js shrank the 3072 x 4032 sheet itself through one more canvas) */const mx=window.__WXG?.rn?.capabilities?.maxTextureSize||16384,k=Math.min(1,mx/Math.max(GLY.img.width,GLY.img.height));if(PK.pack&&mx===2048)return packed('atlas',Math.floor(GLY.img.width*k),Math.floor(GLY.img.height*k));const c=document.createElement('canvas');c.width=Math.floor(GLY.img.width*k);c.height=Math.floor(GLY.img.height*k);{const x=c.getContext('2d');x.drawImage(GLY.img,0,0,c.width,c.height);x.globalCompositeOperation='source-in';x.fillStyle=G;x.fillRect(0,0,c.width,c.height)}if(PK.bake)PK.bake.push(['atlas',c.width,c.height,c.toDataURL()]);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;MADE.push(t);return freeAfterUpload(t)})());
function glyphRing(r,w,set,n,noOuter,gk=.86,gm=.5){const s=GLY.meta.sets[set],C=GLY.meta.cell,cols=GLY.meta.cols,W0=GLY.img.width,H0=GLY.img.height,geo=new THREE.PlaneGeometry(1,1),off=new Float32Array(n*2);
 const mat=new THREE.MeshBasicMaterial({map:atlasTex(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
 mat.onBeforeCompile=sh=>{sh.uniforms.uCell={value:new THREE.Vector2(C/W0,C/H0)};sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 uvOff;uniform vec2 uCell;').replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=uv*uCell+uvOff;')};mat.customProgramCacheKey=()=>'wxGlyphRing';
 const im=new THREE.InstancedMesh(geo,mat,n),M=new THREE.Matrix4(),q=new THREE.Quaternion(),V=new THREE.Vector3(),Z=new THREE.Vector3(0,0,1),S1=new THREE.Vector3(w*gk*UPM,w*gk*UPM,1),mid=(r+w*gm)*UPM;
 for(let i=0;i<n;i++){const a=i/n*TAU;V.set(Math.sin(a)*mid,Math.cos(a)*mid,0);q.setFromAxisAngle(Z,-a);M.compose(V,q,S1);im.setMatrixAt(i,M);
  const j=s.start+(i%s.count);off[i*2]=(j%cols)*C/W0;off[i*2+1]=1-(Math.floor(j/cols)+1)*C/H0}
 geo.setAttribute('uvOff',new THREE.InstancedBufferAttribute(off,2));im.frustumCulled=false;
 // the two edge lines, sharing the glyphs' colour so they fade together
 const gc=document.createElement('canvas');gc.width=gc.height=2;const gx=gc.getContext('2d');gx.fillStyle=G;gx.fillRect(0,0,2,2);const em=new THREE.MeshBasicMaterial({map:tex(gc),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});em.color=mat.color;
 for(const rr of noOuter?[r]:[r,r+w]){const e=new THREE.Mesh(new THREE.RingGeometry((rr-.4)*UPM,(rr+.4)*UPM,Math.min(720,Math.round(rr*3)),1),em);im.add(e)}
 mat.color.setScalar(1);im.userData.R=r+w;return im}
function ringPlane(s){const sp=ringSprite({...s,res:RES});return plane(sp.c,sp.u)}
function gapPlane(s,gap){const R2=s.r+s.w,{c,x,uw}=canvasU(2*R2+4),a0=Math.PI/2-gap/2+.01,a1=Math.PI/2+gap/2-.01;
 const L=x.createRadialGradient(0,0,s.r,0,0,R2);L.addColorStop(0,'rgba(200,255,228,.95)');L.addColorStop(1,'rgba(60,240,160,.75)');x.fillStyle=L;x.beginPath();x.arc(0,0,R2-.4,a0,a1);x.arc(0,0,s.r+.4,a1,a0,true);x.closePath();x.fill();
 const m=plane(c,uw);m.material.opacity=.4;return m}
// a cog, or a smooth grooved pulley; small cogs get a hub and three plain spokes
function rimPlane(n,HT,pulley){const {c,x,uw}=canvasU(2*n.r+4);x.strokeStyle=G;x.lineWidth=2.3;
 if(pulley){x.beginPath();x.arc(0,0,n.r,0,TAU);x.stroke();x.globalAlpha=.55;x.beginPath();x.arc(0,0,n.r-2,0,TAU);x.stroke();x.globalAlpha=.3;for(let k=0;k<n.r*.8;k++){const a=k/(n.r*.8)*TAU;x.beginPath();x.moveTo(Math.cos(a)*(n.r-2),Math.sin(a)*(n.r-2));x.lineTo(Math.cos(a)*(n.r-3.4),Math.sin(a)*(n.r-3.4));x.stroke()}}
 else{x.lineWidth=1;x.lineJoin='miter';x.stroke(n.path);x.globalAlpha=.45;x.lineWidth=.6;x.stroke(gearPathFine(n.r,n.T,HT,1));x.globalAlpha=.4;x.lineWidth=.8;x.beginPath();x.arc(0,0,n.r-HT-1.4,0,TAU);x.stroke()}
 if(!n.rings.length&&!n.main){x.globalAlpha=.75;x.beginPath();x.arc(0,0,3.2,0,TAU);x.stroke();x.beginPath();for(let k=0;k<3;k++){const a=k/3*TAU+.5;x.moveTo(Math.cos(a)*3.2,Math.sin(a)*3.2);x.lineTo(Math.cos(a)*(n.r-HT-1.4),Math.sin(a)*(n.r-HT-1.4))}x.stroke()}
 x.globalAlpha=1;x.fillStyle=PALE;x.beginPath();x.arc(0,0,1.2,0,TAU);x.fill();return plane(c,uw)}
// a glowing kanji: a soft green halo under a bright green core, never white
function kanjiSprite(ch,size,res=RES){const pk0=PK.on;PK.on=false;/* letters are drawn with the visitor's own font, so they stay painted here */const {c,x,uw}=canvasU(size*1.5,size*1.5,res);PK.on=pk0;x.textAlign='center';x.textBaseline='middle';x.font=`600 ${size}px ${JFONT}`;
 x.shadowColor='#1eea8c';x.shadowBlur=size*.35;x.fillStyle='rgba(30,234,140,.9)';x.fillText(ch,0,size*.04);x.shadowBlur=size*.12;x.fillStyle='#8dffc6';x.fillText(ch,0,size*.04);return {c,uw}}
const kanjiPlane=(ch,size)=>{const k=kanjiSprite(ch,size);return plane(k.c,k.uw)};
// the main stack, inner rings deepest
const MAIN_DZ=[.36,.29,.23,.18,.13,.085,.045,.014];
const CORE=[{r:9.8,w:4,kind:'ticks',n:30,major:5,k:1,dir:-1,cont:1,dz:.44,a:.75}];
// the well: open at the front, narrowing toward the back
function wellMesh(){const hw=(W-.07)/2,hh=(H+DH-.07)/2,P=[[-hw,-hh,0],[hw,-hh,0],[hw,hh,0],[-hw,hh,0],[-hw,-hh,-1],[hw,-hh,-1],[hw,hh,-1],[-hw,hh,-1]],F=[[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],pos=[];
 for(const f of F)for(const i of [0,1,2,0,2,3])pos.push(...P[f[i]]);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x010302,side:THREE.DoubleSide}));m.position.z=FACE;return m}
// The door face is a portal. What lies behind it is its own small scene, rendered each frame from your camera into a texture the face shows,
// so it can go metres deep without meeting the carriage's walls, and everything in it moves with your eye like a hologram.
// The face also runs the picture through a film pass, on the door alone: gate weave, chromatic aberration toward the edges,
// red-orange halation round the bright lines, flicker, grain and a soft vignette
const portalMat=rt=>new THREE.ShaderMaterial({uniforms:{map:{value:rt.texture},res:{value:new THREE.Vector2(1,1)},uT:{value:0},uGrain:{value:0},uHal:{value:0},uCA:{value:0},uVig:{value:0},uWeave:{value:0},uFlick:{value:0}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D map;uniform vec2 res;uniform float uT,uGrain,uHal,uCA,uVig,uWeave,uFlick;varying vec2 vUv;
 float h1(float n){return fract(sin(n)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){float fr=floor(uT*24.);vec2 px=1./res;
  vec2 st=gl_FragCoord.xy*px+uWeave*px*vec2(sin(uT*13.1)*.8+sin(uT*3.7)*.6,cos(uT*11.3)*.7+(h1(fr)-.5)*.8)*1.6;
  vec2 dir=(vUv-.5)*vec2(.39,1.);vec2 ca=dir*uCA*10.*px*length(dir)*2.2;
  vec3 c=vec3(texture2D(map,st+ca).r,texture2D(map,st).g,texture2D(map,st-ca).b);
  vec3 hal=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*.5236;vec2 o=vec2(cos(a),sin(a));
   vec3 s1=texture2D(map,st+o*px*5.).rgb,s2=texture2D(map,st+o*px*12.).rgb;hal+=max(s1-.45,0.)*.6+max(s2-.45,0.)*.4;}
  float hl=dot(hal/12.,vec3(.3,.6,.1));c+=vec3(1.,.28,.12)*hl*uHal*1.6;
  c*=1.+uFlick*.09*(h1(fr*1.7)*2.-1.);
  float lum=dot(c,vec3(.3,.6,.1));c+=(h2(gl_FragCoord.xy+fr*vec2(17.,31.))-.5)*uGrain*.14*(.35+.65*smoothstep(0.,.6,lum));
  vec2 q=(vUv-.5)*vec2(1.,.55);c*=1.-uVig*smoothstep(.18,.62,length(q))*.85;
  gl_FragColor=vec4(max(c,0.),1.);}`});
/* Dec 16 (phone crash): the door's depth picture was drawn every frame within 14 m whichever way the visitor faced; now only while its face is in the view */
const PHONE='ontouchstart'in window&&navigator.maxTouchPoints>0&&!matchMedia('(pointer: fine)').matches,FR=new THREE.Frustum(),FM=new THREE.Matrix4();
const spacePts=[];
let spaceView=null;   // set by the stair code in doors(): is the stairwell ceiling in the view while the door is open
/* Dec 29 (?lod=0 turns these off): beyond the door's near range (__wxPipe) the picture behind its glass is drawn at half size */
const LOD=!!window.__LODS?.on;
const PQ=new THREE.Vector3(),PC=new THREE.Vector3(),padNear=(g,cam)=>!cam||cam.getWorldPosition(PC).distanceTo(g.getWorldPosition(PQ))<4;
const viewOf=cam=>{cam.updateMatrixWorld();FM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);FR.setFromProjectionMatrix(FM)};
const faceSeen=(face,cam)=>{viewOf(cam);face.updateWorldMatrix(true,false);return FR.intersectsObject(face)};
/* points on a long thin plane: any one inside the view counts as the plane being in the view (a bounding sphere of the whole stair ceiling reaches into the view from behind the visitor) */
const PV=new THREE.Vector3(),pointsSeen=(pts,mesh,cam)=>{viewOf(cam);mesh.updateWorldMatrix(true,false);for(const p of pts)if(FR.containsPoint(PV.copy(p).applyMatrix4(mesh.matrixWorld)))return true;return false};
/* Dec 17: the door builds in steps (a generator): doorsSteps() yields between the pieces so the phone start-up can run a small step per frame instead of a 600 ms block. doors() and chakraDoor() still run them all at once */
const drain=g=>{let r;do r=g.next();while(!r.done);return r.value};
function* run(r){return r&&typeof r.next==='function'?yield* r:r}
function chakraDoor(lit,cfg){return drain(chakraDoorG(lit,cfg))}
function* chakraDoorG(lit,cfg){
 const g=new THREE.Group(),CX=128,MY=162,PCH=6.6,HT=3.4,GAP=.22,P=CHAKRA;
 const bz=lit({color:0x040605,roughness:.55,metalness:.25,envMapIntensity:.4}),WL=cfg.well||.7,MUL=cfg.dzMul||1;
 const deepScene=new THREE.Scene(),root=new THREE.Group();root.matrixAutoUpdate=false;deepScene.add(root);const well=wellMesh();root.add(well);
 const rt=new THREE.WebGLRenderTarget(4,4,{samples:PHONE?2:4,type:THREE.HalfFloatType})/* Dec 16: 2 samples on phones, as the gallery's own picture there */,face=new THREE.Mesh(new THREE.PlaneGeometry(W-.07,H+DH-.07),portalMat(rt));face.position.z=FACE;g.add(face);
 const HT2=H+DH;for(const [w,h,px,py] of [[W,.035,0,(HT2-.035)/2],[W,.035,0,-(HT2-.035)/2],[.035,HT2,(W-.035)/2,0],[.035,HT2,-(W-.035)/2,0]])g.add(new THREE.Mesh(new THREE.BoxGeometry(w,h,.03).translate(px,py,0),bz));
 g.add(tubeFrame(0x1eea8c,1,.03,.008,HT2));g.userData.tall=1;
 const deep=[];   // every plane that sits in depth, so the depth dial can move it
 const put=(o,ux,uy,dz,abs)=>{place(o,ux,uy,abs?dz:dz*MUL);root.add(o);deep.push(o);return o};
 const gr=r=>{const T=Math.max(9,Math.round(TAU*r/PCH));return {T,r:T*PCH/TAU}};
 const nodes=[],main={...gr(104),cx:CX,cy:MY,lvl:0,main:true,phi0:0,sgn:1};nodes.push(main);
 // geared: a child meshes with its parent, a tooth always meeting a gap. Belted: a child hangs a gap away and a crossed belt links them
 const add=(p,rt,al,o={})=>{const q=cfg.belts?{r:rt,T:0}:gr(rt),d=cfg.belts?p.r+q.r+(o.gap||14):p.r+q.r-HT,n={...q,cx:p.cx+Math.cos(al)*d,cy:p.cy+Math.sin(al)*d,par:p,lvl:p.lvl+1,...o};
  if(n.cx-n.r<13||n.cx+n.r>243||n.cy+n.r>650||n.cy-n.r<12)return null;if(!cfg.belts){const pp=TAU/p.T,pc=TAU/n.T;n.phi0=al+Math.PI-pc*(.75-al/pp)}n.sgn=-p.sgn;nodes.push(n);return n};
 cfg.layout(add,main);
 g.userData.nodes=nodes.map(n=>({u:(n.cx-128)*UPM,s:(H+DH)/2-((331-n.cy)*UPM+DH/2),r:n.r*UPM,main:!!n.main}));
 const Lmax=Math.max(...nodes.map(n=>n.lvl));let si=cfg.setOffset||0;
 for(const n of nodes){n.path=cfg.belts?null:gearPathFine(n.r,n.T,HT);n.rings=[];
  if(n.main){n.rings=[...MAIN_RINGS.map((s,i)=>({...s,r:s.r*.9,w:s.w*.9,dz:MAIN_DZ[i]})),...CORE].map(s=>({...s,gap:GAP*(s.gapK||1)}));n.inner=8;continue}
  const R=n.r-(cfg.belts?3.5:HT+2.5);let inner=R;
  const spec=(r,w,dz)=>({r,w,dz,kind:'glyph',set:CHAKRA_SETS[si++%CHAKRA_SETS.length],n:Math.max(6,Math.round(TAU*(r+w/2)/(w*1.15))),dir:nodes.indexOf(n)%2?1:-1,k:1+(si%2),gap:0});
  if(R>13){const w1=R*.3;n.rings.push(spec(R-w1,w1,.02));inner=R-w1-1.5;if(R>30){const w2=R*.26;n.rings.push(spec(inner-w2,w2,.045));inner-=w2+1.5}}
  n.inner=inner}
 // the seeds spell 苦しみは神の言葉 down the spine: the crown, the bottom of the main well, then each chakra below
 const seeded=nodes.filter(n=>n.main||(n.rings.length&&Math.abs(n.cx-128)<2)).sort((a,b)=>(a.main?main.cy+.5:a.cy)-(b.main?main.cy+.5:b.cy));
 seeded.forEach((n,i)=>{if(i<KANJI.length)n.kanji=KANJI[i]});
 for(const n of nodes){yield;
  for(const r of n.rings){r.mesh=put(ringPlane(r),n.cx,n.cy,r.dz,!n.main);if(r.gap)r.light=put(gapPlane(r,r.gap),n.cx,n.cy,r.dz+.002,!n.main)}
  n.rim=put(rimPlane(n,HT,cfg.belts),n.cx,n.cy,.003)
  if(n.kanji){const z=Math.max(...n.rings.map(r=>r.dz))-.003;n.seed=put(kanjiPlane(n.kanji,n.main?17:n.inner*1.35),n.cx,n.cy,z,!n.main);
   // し sits at the bottom of the main well, so it gets a halo and burns brighter than the rest
   if(n.main){const {c,x,uw}=canvasU(70);const H=x.createRadialGradient(0,0,2,0,0,34);H.addColorStop(0,'rgba(60,255,170,.55)');H.addColorStop(1,'rgba(30,234,140,0)');x.fillStyle=H;x.fillRect(-35,-35,70,70);n.halo=put(plane(c,uw),n.cx,n.cy,z+.002)}}}
 // crossed belts between neighbours: the ida and pingala of the spine, crossing between every chakra, carrying the phrase round and round
 const belts=[];if(cfg.belts){
  for(const n of nodes){if(!n.par)continue;const a=n.par,b=n,dx=b.cx-a.cx,dy=b.cy-a.cy,d=Math.hypot(dx,dy),al=Math.atan2(dy,dx),ga=Math.acos(Math.min(1,(a.r+b.r)/d));
   const pts=[],arc=(c,r,a0,a1,dir)=>{let da=a1-a0;if(dir>0)while(da<0)da+=TAU;else while(da>0)da-=TAU;const k=Math.ceil(Math.abs(da)*r/1.2);for(let i=0;i<=k;i++){const t=a0+da*i/k;pts.push([c.cx+Math.cos(t)*r,c.cy+Math.sin(t)*r])}};
   const p1=s=>[a.cx+Math.cos(al+s*ga)*a.r,a.cy+Math.sin(al+s*ga)*a.r],p2=s=>[b.cx-Math.cos(al+s*ga)*b.r,b.cy-Math.sin(al+s*ga)*b.r];
   pts.push(p1(1));pts.push(p2(1));arc(b,b.r,al+ga+Math.PI,al-ga+Math.PI+TAU,1);pts.push(p1(-1));arc(a,a.r,al-ga,al+ga+TAU*0,-1);
   const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));belts.push({pts,cum,L:cum.at(-1)})}
  // the ribbons themselves are still; only what rides on them moves
  const {c,x,uw,uh}=canvasU(256,662,3);x.translate(-128,-331);x.strokeStyle=G;x.lineJoin='round';
  for(const b of belts)for(const [w,a] of [[3,.07],[.6,.5]]){x.lineWidth=w;x.globalAlpha=a;x.beginPath();b.pts.forEach(([px,py],i)=>i?x.lineTo(px,py):x.moveTo(px,py));x.closePath();x.stroke()}
  put(plane(c,uw,uh),128,331,.008);
  const pk0=PK.on;PK.on=false;const ks=KANJI.map(ch=>kanjiSprite(ch,6,4)),{c:bc,x:bx,uw:bw,uh:bh}=canvasU(256,662,3);const bp=put(plane(bc,bw,bh),128,331,.007);PK.on=pk0;FREE.splice(FREE.indexOf(bp.material.map),1);/* redrawn every frame: keep */
  belts.draw=(s,alpha)=>{bx.setTransform(3,0,0,3,0,0);bx.clearRect(0,0,256,662);bx.globalAlpha=.75*alpha;
   for(const b of belts){const step=8.5,n=Math.floor(b.L/step);let j=0;for(let k=0;k<n;k++){let q=((k*b.L/n+s)%b.L+b.L)%b.L;while(j>0&&b.cum[j]>q)j--;while(j<b.cum.length-2&&b.cum[j+1]<q)j++;
     const [x0,y0]=b.pts[j],[x1,y1]=b.pts[j+1],f=(q-b.cum[j])/((b.cum[j+1]-b.cum[j])||1),px=x0+(x1-x0)*f,py=y0+(y1-y0)*f,an=Math.atan2(y1-y0,x1-x0);
     const sp=ks[k%ks.length];bx.save();bx.translate(px,py);bx.rotate(an+Math.PI/2);bx.drawImage(sp.c,-sp.uw/2,-sp.uw/2,sp.uw,sp.uw);bx.restore()}}
   bp.material.map.needsUpdate=true};belts.mesh=bp}
 // the depth versions: the door opens onto a black void far bigger than the door itself. Layers of script hang metres back and off to the sides,
 // so looking in at an angle you find more of it, and slow droplets cling and slide through the whole volume
 let rain=null;const planes=[],spin=[];
 if(cfg.depths){well.visible=false;seed=1907;const R=rnd,SETS=['tangut','orkhon','meroitic','egyptian','nushu','siddham','cuneiform','phaistos','cyprominoan','lineara','khitan','kanji'];
  const lp=(m,x,y,z,fade)=>{m.position.set(x,y+DH/2,FACE-z);m.userData.dz=z;m.userData.abs=1;m.userData.fade=fade;root.add(m);deep.push(m);planes.push(m);return m};
  // script veils: tall columns of glyphs at seven depths, spreading wider the deeper they go
  if(cfg.depths==='veils')for(let i=0;i<7;i++){const z=.5+Math.pow(i,1.45)*.42,spread=.45+z*.55;
   for(let k=0;k<4+i;k++){const n=8+(R()*14|0),{c,x,uw,uh}=canvasU(14,n*13,3);const set=SETS[(i*3+k)%SETS.length];x.globalAlpha=.85;for(let j=0;j<n;j++)drawGlyph(x,set,j*5+k,0,-n*6.5+6.5+j*13,11,G);
    const m=plane(c,uw,uh);lp(m,(R()*2-1)*spread,(R()*2-1)*(.5+z*.25)+.2,z,1/(1+i*.22));m.userData.drift=(R()-.5)*.03}}
  // halos: great rings of glyphs, each wider and deeper than the last, turning slowly against each other
  if(cfg.depths==='halos')for(let i=0;i<7;i++){const z=.45+Math.pow(i,1.4)*.45,r=(140+i*42)*(1+z*.35),w=12+i*2;
   if(cfg.skipFirst&&i===0)continue;const m=glyphRing(r,w,SETS[i],Math.round(TAU*(r+w/2)/(w*1.25)));
   lp(m,0,(331-MY)*UPM*.6,z,1/(1+i*.2));m.userData.spin=(i%2?1:-1)*(.012+.006*i);spin.push(m)}
  // centred: the realigned version kept as its own door. Sixteen halos on the main stack's own axis, each sized for its depth so that from about 1.2 m away,
  // square on, they read as evenly spaced concentric circles; each fainter, the last about 7 m back
  if(cfg.depths==='centred')for(let i=0;i<16;i++){yield;if(cfg.skipFirst&&i===0)continue;/* Slain 14:43: on Sixteen deep the outer eight (i 8-15) open out deeper, each gap wider than the last, the last about 13 m back, so they don't look stacked from the side */const z=.45+i*(cfg.haloStep||.42)+(cfg.haloStep?0:Math.pow(Math.max(0,i-7),1.5)*.3),k=(1.2+z)/1.2,A=124+i*19,wA=12+i*.6,/* Slain 15:35: the first halo back at its original size and place */r=A*k,w=wA*k;
   const m=glyphRing(r,w,SETS[i%SETS.length],Math.round(TAU*(r+w/2)/(w*1.25)),true,.66,.45);/* Slain 15:38: up close the deeper halo's line slid across the tops of the glyphs (each halo is sized for the 1.2 m view, and nearer than that the deeper ones look smaller). Now every halo draws only its inner line, so there are no double lines, and its glyphs are smaller (0.66 of the band, was 0.86) and sit a little nearer its inner edge, so they stay clear of the next line down to about 0.7 m */lp(m,0,(331-MY)*UPM,z,.95*Math.pow(.84,i));m.userData.spin=(i%2?1:-1)*(.01+.004*(i%5));spin.push(m)}
  // halos on the main stack's own axis
  const AY=(331-MY)*UPM,TIP=Math.max(...main.rings.map(r=>r.dz))*MUL,haloSprite=(r,w,set)=>ringSprite({r,w,kind:'glyph',set,n:Math.round(TAU*(r+w/2)/(w*1.25)),res:Math.min(1.1,1700/(2*(r+w))),edge:true});
  const axisHalo=(i,z,r,w,set,fade,spinv)=>{const m=glyphRing(r,w,set,Math.round(TAU*(r+w/2)/(w*1.25)));lp(m,0,AY,z,fade);m.userData.spin=spinv;spin.push(m);return m};
  // fading, doubled: fourteen halos, each darker than the one before, running about 13 m back
  if(cfg.depths==='fade')for(let i=0;i<14;i++){const z=.5+Math.pow(i,1.35)*.4;axisHalo(i,z,(150+i*26)*(1+z*.32),12+i*1.5,SETS[i%SETS.length],.95*Math.pow(.8,i),(i%2?1:-1)*(.01+.004*i))}
  // mirrored cylinder: past the deep tip of the stack its rings come back, widening, as if the stack met its own reflection; then again, fainter
  const mirrors=[];if(cfg.depths==='mirror'){for(let rep=1;rep<=3;rep++)for(const r of main.rings){const base=r.mesh,m=new THREE.Mesh(base.geometry,base.material.clone());
    const z=rep%2?(rep+1)*TIP-r.dz*MUL:rep*TIP+r.dz*MUL;place(m,128,MY,z);m.userData.dz=z;m.userData.abs=1;root.add(m);deep.push(m);mirrors.push({m,src:r,flip:rep%2,fade:Math.pow(.62,rep)})}
   for(let i=0;i<6;i++){const z=4*TIP+.6+i*.9;axisHalo(i,z,(190+i*40)*(1+z*.3),14,SETS[(i+3)%SETS.length],.5*Math.pow(.78,i),(i%2?1:-1)*.012)}}
  // locked to the ring: halos that grow out of the outer ring, larger and deeper as they go, yet held exactly on it from your eye
  const locked=[];if(cfg.depths==='locked')for(let i=0;i<9;i++){const r=150,w=12+i%3*3,m=glyphRing(r,w,SETS[(i*5)%SETS.length],Math.round(TAU*(r+w/2)/(w*1.25)));root.add(m);locked.push({m,R:r+w,ph:i/9,spin:(i%2?1:-1)*(.02+.01*(i%3))})}
  // serpents: two strands of the phrase winding as a double helix from the tip of the stack down through the halos, fifteen metres into the dark
  let helix=null;if(cfg.depths==='serpent'){for(let i=0;i<11;i++){const z=.8+Math.pow(i,1.32)*.55;axisHalo(i,z,(170+i*30)*(1+z*.33),12+i,SETS[(i*2)%SETS.length],.9*Math.pow(.84,i),(i%2?1:-1)*(.008+.003*i))}
   const K=KANJI.map(ch=>{const k=kanjiSprite(ch,10,3);return new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),addMat(tex(k.c)),260)});K.forEach(k=>{k.frustumCulled=false;root.add(k)});helix={K,n:520}}
  // constellation: single glyphs scattered like stars through a huge volume, a few joined by faint threads
  if(cfg.depths==='stars'){const pts=[];for(let k=0;k<12;k++){const set=SETS[k];
    for(let j=0;j<34;j++){const z=.4+Math.pow(R(),1.3)*5.5,spread=.5+z*.6,x0=(R()*2-1)*spread,y0=(R()*2-1)*(.6+z*.4)+.2,s=6+R()*8;
     const {c,x,uw}=canvasU(s+2,s+2,4);drawGlyph(x,set,j+k*7,0,0,s,G);lp(plane(c,uw),x0,y0,z,1/(1+z*.35));pts.push([x0,y0,FACE-z])}}
   const pos=[];for(let i=0;i<pts.length;i++){let best=-1,bd=1e9;for(let j=0;j<pts.length;j++){if(j===i)continue;const dd=(pts[i][0]-pts[j][0])**2+(pts[i][1]-pts[j][1])**2+(pts[i][2]-pts[j][2])**2;if(dd<bd){bd=dd;best=j}}if(R()<.45&&bd<.6)pos.push(...pts[i],...pts[best])}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));const ln=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x1eea8c,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false}));root.add(ln)}
  // a faint green haze far back
  {const {c,x,uw,uh}=canvasU(256,256,1);const H2=x.createRadialGradient(0,0,4,0,0,128);H2.addColorStop(0,'rgba(30,234,140,.035)');H2.addColorStop(1,'rgba(30,234,140,0)');x.fillStyle=H2;x.fillRect(-128,-128,256,256);const m=plane(c,uw,uh);m.scale.setScalar(6);lp(m,0,.3,7,1)}
  // droplets in the manner of the Blade Runner door: each clings, then slides a little, then clings again, a bright bead under a short trail
  const {c:rc,x:rx}=canvasU(6,64,8);const gd=rx.createLinearGradient(0,-32,0,26);gd.addColorStop(0,'rgba(170,255,220,0)');gd.addColorStop(1,'rgba(170,255,220,.5)');rx.fillStyle=gd;rx.fillRect(-.7,-32,1.4,58);
  rx.fillStyle='rgba(225,255,240,1)';rx.beginPath();rx.arc(0,28,2.2,0,TAU);rx.fill();
  const N=1700,im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),addMat(tex(rc)),N);im.frustumCulled=false;root.add(im);
  const drops=Array.from({length:N},()=>{const z=.08+Math.pow(R(),1.5)*(cfg.depths==='serpent'||cfg.depths==='fade'?11:6),spread=(.5+z*.75)*(.75+.5*R());const top=(.95+z*.45)+.3,bot=5.4+z*.3;/* Slain 15:05 wider and thinner in the middle; 15:35: evenly through the dark to either side, each drop's reach its own, so they no longer line up along an invisible wall */return {x:(R()<.5?-1:1)*spread*(.15+.85*R()),y:top-R()*(top+bot),z,v:.04+R()*.1,ph:R()*TAU,f:.25+R()*.5,top,bot}});   // Slain 11:53: they fall on past the door's foot, all along the ceiling's window
  const M4=new THREE.Matrix4(),col=new THREE.Color();drops.forEach((r,i)=>im.setColorAt(i,col.setScalar(1.7/(1+r.z*.45))));
  rain={im,drops,M4,last:-1};Object.assign(rain,{mirrors,locked,helix})}
 // the reading slot over the main stack, and its flare when everything lines up
 yield;
 const slotP=(()=>{const {c,x,uw}=canvasU(220);x.strokeStyle=PALE;x.lineWidth=1.2;x.strokeRect(-5,-92,10,78);x.beginPath();x.moveTo(0,-97);x.lineTo(-5,-105);x.lineTo(5,-105);x.closePath();x.fillStyle=PALE;x.fill();return put(plane(c,uw),CX,MY,.001)})();
 const flare=(()=>{const {c,x,uw}=canvasU(232);x.fillStyle=WHITE;x.globalAlpha=.3;x.fillRect(-5,-92,10,78);x.globalAlpha=.6;x.strokeStyle=WHITE;x.lineWidth=1;x.beginPath();x.arc(0,0,110,0,TAU);x.stroke();const m=put(plane(c,uw),CX,MY,.001);m.material.opacity=0;return m})();
 let lastBelt=-1;
 g.userData.deepScene=deepScene;
 return {g,rt,face,update(tt,cam,ren){
  const Dv=driver(tt,P.cycle,P.pause,P.rest),u=Dv.u,fr=u-Math.floor(u);
  main.th=u*TAU/6;if(cfg.belts){const s=main.th*main.r;for(const n of nodes)if(!n.main)n.th=n.sgn*s/n.r}else for(const n of nodes)if(!n.main)n.th=-n.par.th*n.par.r/n.r+n.phi0;
  const Pl=Lmax*(1-(Dv.rest>0||Dv.full>0?1:fr)),glow=n=>P.pulse*(n.main?Math.max(Dv.rest,Dv.full):Math.max(Math.exp(-((n.lvl-Pl)**2)*1.6),Dv.full*.8));
  const UK=UNLOCK.k,U1=sm(0,.35,UK),U2=sm(.35,1,UK);
  for(const o of deep)o.position.z=FACE-o.userData.dz*P.depth*(1+3*U2);well.scale.z=WL*P.depth*(1+3*U2);
  for(const m of planes){if(m.userData.drift)m.position.y+=m.userData.drift*.016;if(m.userData.spin)m.rotation.z=tt*m.userData.spin}
  for(const n of nodes){const gl=glow(n);n.rim.rotation.z=-n.th;n.rim.material.color.setScalar(P.rims*(.55+.6*gl));
   for(const r of n.rings){const a=n.main?(r.cont?-r.dir*u*TAU/r.k:-r.dir*stepped(u*r.n/r.k)*TAU/r.n):-r.dir*stepped(u*r.n/r.k)*TAU/r.n;
    const sp=UNLOCK.tEnd!=null?(()=>{const D=tt-UNLOCK.tEnd;return .14*(D-1.8*(1-Math.exp(-D/1.8)))})():0;const aa=a*(1-U1)+(n.main?r.dir*U2*U2*TAU*Math.round(3+r.r/40)-sp:0);r.mesh.rotation.z=-aa;r.mesh.material.color.setScalar(P.rings*(n.main?1:.6+.5*gl));r.mesh.material.opacity=r.a??1;
    if(r.light){r.light.rotation.z=-aa;r.light.material.opacity=P.gap*Math.max(.3+.7*Dv.full+.15*Dv.rest,UK>0?1.4:0)}}
   if(n.seed)n.seed.material.color.setScalar(P.kanji*(n.main?2.4+1.6*gl:.55+1.1*gl)*(1+3*U1));if(n.halo)n.halo.material.color.setScalar(P.kanji*(.8+.8*gl))}
  slotP.material.color.setScalar(.75+.5*Math.max(Dv.full,U1));flare.material.opacity=Math.max(Dv.full,U1*(1-U2*.6));
  if(cfg.belts&&tt-lastBelt>.033){lastBelt=tt;belts.draw(main.th*main.r,1);belts.mesh.material.color.setScalar(P.belts)}
  for(const p of planes)p.material.color.setScalar(P.planes);
  /* Slain 18:24: once the door opens the halos stop fading with depth. A wave of light runs out from the nearest halo to the deepest at 6 m a second; each halo flares
     as it passes and then stays fully lit, so the whole run of rings shows how far back it goes. Closing the door lets them fall back to their fade */
  {const op=window.__WXOPEN||0;if(op>.02){if(openT==null)openT=tt}else openT=null;const W=openT==null?-1:(tt-openT)*6-.3;
   for(const p of planes){const d=p.userData.dz||0,f=p.userData.fade??1,lit=W<0?0:Math.min(1,Math.max(0,(W-d)/1.2)),flare=W<0?0:Math.exp(-(((W-d)/.45)**2));
    p.material.color.setScalar(P.planes*(f+(1.25-f)*lit+1.4*flare))}
   /* Slain Dec 16 00:15: the 18:39 growth is undone (halos metres across read as a different object). Open, the halos keep their size and the run only goes a fifth
      deeper, eased over about six seconds. Closing the door eases them back */
   eK+=((openT==null?0:1)-eK)*Math.min(1,Math.max(0,tt-eLast)*.55);eLast=tt;
   if(cfg.depths==='centred'){const E=eK*eK*(3-2*eK);for(const p of planes)p.position.z=FACE-(p.userData.dz||0)*P.depth*(1+3*U2)*(1+.2*E)}}
  if(rain){const dt=rain.last<0?0:Math.min(.05,tt-rain.last);rain.last=tt;
   rain.drops.forEach((r,i)=>{const s=r.v*(.08+2.2*Math.max(0,Math.sin(tt*r.f+r.ph))**6);   /* Slain 15:05: the gusts stay (the steady fall looked worse) */r.y-=s*dt;if(r.y<-(r.bot??r.top)){r.y=r.top;r.x=-r.x}
    rain.M4.makeScale(.004+r.z*.0025,(.018+s*.5)*(1+r.z*.3),1).setPosition(r.x,r.y,FACE-r.z*P.depth);rain.im.setMatrixAt(i,rain.M4)});
   rain.im.instanceMatrix.needsUpdate=true;rain.im.material.color.setScalar(P.rain)}
  if(rain?.mirrors?.length)for(const q of rain.mirrors){const r=q.src,a=r.mesh.rotation.z;q.m.rotation.z=q.flip?-a:a;q.m.material.color.setScalar(P.rings*q.fade);q.m.material.opacity=r.a??1}
  if(rain?.locked?.length){const eye=camLocal(g,cam);if(eye){const rimZ=FACE-.003*P.depth,O=new THREE.Vector3(0,(331-MY)*UPM+DH/2,rimZ);
    for(const L of rain.locked){const f=((L.ph+tt*.018)%1+1)%1,z=FACE-(.15+f*7.5)*P.depth,t=(eye.z-z)/(eye.z-O.z),s=1.12+f*3.4;
     L.m.position.set(eye.x+(O.x-eye.x)*t,eye.y+(O.y-eye.y)*t,z);L.m.scale.setScalar(s*main.r*t/L.R);L.m.rotation.z=tt*L.spin;
     L.m.material.color.setScalar(P.planes*Math.min(1,f*8)*(1-f)**1.3*.9)}}}
  if(rain?.helix){const H=rain.helix,M=new THREE.Matrix4(),q=new THREE.Quaternion(),S3=new THREE.Vector3(),V=new THREE.Vector3(),cnt=new Array(H.K.length).fill(0),tipZ=Math.max(...main.rings.map(r=>r.dz))*MUL*P.depth,end=15*P.depth,AYc=(331-MY)*UPM+DH/2;
   for(let j=0;j<H.n;j++){const strand=j%2,k=j>>1,f=((k/(H.n/2)+tt*.006)%1),z=tipZ+Math.pow(f,1.6)*(end-tipZ),rad=.05+(z-tipZ)*.16,ang=z*2.1*(1/(1+z*.08))+strand*Math.PI-tt*.05,size=(.022+z*.012),ki=k%H.K.length,im=H.K[ki];
    V.set(Math.cos(ang)*rad,AYc+Math.sin(ang)*rad,FACE-z);M.compose(V,q,S3.setScalar(size));im.setMatrixAt(cnt[ki]++,M);const c=1.25*Math.min(1,f*7)/(1+z*.3);im.setColorAt(cnt[ki]-1,new THREE.Color(c,c,c))}
   H.K.forEach((im,i)=>{im.count=cnt[i];im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.material.color.setScalar(P.belts)})}
  // render what lies behind the face, from this camera, into the texture the face shows
  if(ren&&cam&&(!rt.__drawn||faceSeen(face,cam)||(spaceView&&spaceView(cam)))){rt.__drawn=1;rt.__n=(rt.__n|0)+1;/* Dec 17: on the stairs the open door lies along the ceiling and the stairwell ceiling (the 'space' plane, which shows this picture) runs on past it; the picture is drawn while either is in the view. The Dec 16 test on the visitor's distance from the face never held there (the leaf lies on the slope), and the freeze stayed *//* the first draw always happens: the load-time dry run builds the shaders with it */const s=ren.getDrawingBufferSize(new THREE.Vector2());const k=PHONE||LOD&&!window.__wxPipe?.5:1,rw=Math.max(1,Math.round(s.x*k)),rh=Math.max(1,Math.round(s.y*k));if(rt.width!==rw||rt.height!==rh)rt.setSize(rw,rh);/* Dec 16: half width and height on phones (a quarter of the memory); the film pass reads res (the screen) and normalised coordinates, so it maps the same */face.material.uniforms.res.value.copy(s);const U=face.material.uniforms;U.uT.value=tt;U.uGrain.value=P.grain;U.uHal.value=P.halation;U.uCA.value=P.chroma;U.uVig.value=P.vignette;U.uWeave.value=P.weave;U.uFlick.value=P.flicker;
   g.updateWorldMatrix(true,false);root.matrix.copy(g.matrixWorld);root.matrixWorldNeedsUpdate=true;cam.updateMatrixWorld();
   const prev=ren.getRenderTarget(),cc=ren.getClearColor(new THREE.Color()),ca=ren.getClearAlpha();ren.setRenderTarget(rt);ren.setClearColor(0x000000,1);ren.clear();ren.render(deepScene,cam);ren.setRenderTarget(prev);ren.setClearColor(cc,ca)}
  if(ren)freeUploaded(ren);
 }}}

// layouts
const columnLayout=(add,m)=>{add(m,22,-Math.PI/2);let p=m;const ch=[];for(const r of [32,47,26,38,26,26]){const n=add(p,r,Math.PI/2);if(!n)break;ch.push(n);p=n}
 if(ch[1]){add(ch[1],12,0);add(ch[1],12,Math.PI)}if(ch[3]){add(ch[3],13,0);add(ch[3],13,Math.PI)}};
const beltLayout=(add,m)=>{add(m,18,-Math.PI/2,{gap:9});let p=m;for(const r of [20,28,18,26,18,18]){const n=add(p,r,Math.PI/2,{gap:21});if(!n)break;p=n}};
const chakra=lit=>chakraDoor(lit,{layout:columnLayout});
const chakraSerpents=lit=>chakraDoor(lit,{layout:beltLayout,belts:true,setOffset:5});
const depthVeils=lit=>chakraDoor(lit,{layout:columnLayout,depths:'veils',dzMul:2.2});
const depthHalos=lit=>chakraDoor(lit,{layout:columnLayout,depths:'halos',dzMul:2.2});
const depthStars=lit=>chakraDoor(lit,{layout:columnLayout,depths:'stars',dzMul:2.2});
const halosCentred=lit=>chakraDoor(lit,{layout:columnLayout,depths:'centred',dzMul:2.2,skipFirst:true});
const halosCentredG=lit=>chakraDoorG(lit,{layout:columnLayout,depths:'centred',dzMul:2.2,skipFirst:true});
const halosOriginalLess=lit=>chakraDoor(lit,{layout:columnLayout,depths:'halos',dzMul:2.2,skipFirst:true});
const halosFade=lit=>chakraDoor(lit,{layout:columnLayout,depths:'fade',dzMul:2.2});
const halosMirror=lit=>chakraDoor(lit,{layout:columnLayout,depths:'mirror',dzMul:2.2});
const halosLocked=lit=>chakraDoor(lit,{layout:columnLayout,depths:'locked',dzMul:2.2});
const halosSerpent=lit=>chakraDoor(lit,{layout:columnLayout,depths:'serpent',dzMul:2.2});


// ---------- the lock pad (Slain 20:11): what opens when you click the locked door. Three demos ----------
// Dial: three rings of glyphs you drag round until the right ones sit under the slot. Keypad: kanji numerals. Seeds: eight wheels you turn to spell 苦しみは神の言葉.
let openT=null,eK=0,eLast=0;   /* when the door began to open, for the halos' light-up wave (Slain 18:24), and how far they have opened out (18:39) */
const PAD_CODE={dial:[3,7,11],dials:[1,9,0,7]};const UNLOCK={k:0,t0:null,cb:null};const KNUM=[...'〇一二三四五六七八九'];
// the vault's face (Slain 09:44: "make it the HUM MOIRE"): the moiré door, built on its own for the vault leaf; its hum rises as you come near
export function vaultFace(lit,sx=1,sy=1){const f=hum3(lit);f.g.traverse(o=>{if(o.userData.tubeBase){o.geometry.dispose();o.geometry=tubeGeo(.03,.012,H,sx,sy)}});return f}
/* ---------- the pad's opening (the first beat once ENTER takes the right code). Slain, Dec 17: the old one flipped the pad to white and burst the dial outward, which read as a flash.
   Chosen with PAD_OPENING below, or in the lab with ?padopen=D2 etc. These are the demo's openings (lab/demos/cipher-solve/opening.js, which tells how each looks), kept in
   one IIFE so their short names stay out of the file. Each is opening(s0, t, K): s0 = seconds since ENTER, t = the pad's clock, K = what the pad draws with. It draws the pad's
   exit and returns {hold:true} until the letters let go, then {s} for the real fall. K.hint says whether the pad was showing its code hint, so the exit matches what was on screen. */
const PAD_OPENING='E';   // 'E' glowing ripple (D2's ripple with the ring glowing like the button; ENTER rides down and out with the letters), 'D' slow ripple (ENTER blooms, holds, then slides down and out), 'D2' (the same, ENTER fades where it sits), 'A' held breath, 'B' soft ripple, 'C' key press, 'current' the old white flash
const padOpening=(()=>{const R={drawGlyph,CODE,TAU,G};
const PALE = '#c8ffe4', MINT = '#8dffc6', EY = 545;   // EY: the height of the ENTER pill's centre
const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ss = (a, b, v) => { const k = cl((v - a) / (b - a)); return k * k * (3 - 2 * k); };   // smoothstep
const out3 = v => 1 - Math.pow(1 - cl(v), 3);

// the ring lines and the 36 glyphs that are not the code. o.ringA(ri), o.glyphA(ri, q, px, py) and o.lift(...) (a pale pass over a glyph) give strengths
function dial(K, o) {
  const {x, rings, CXd, CYd} = K, {drawGlyph, CODE, TAU, G} = R, sc = o.scale ?? 1;
  x.save(); x.translate(CXd, CYd); if (sc !== 1) x.scale(sc, sc);
  rings.forEach((g, ri) => {
    const ra = o.ringA(ri);
    if (ra > 0) { x.save(); x.globalAlpha = ra; x.strokeStyle = o.ringStyle || G; x.lineWidth = 1.4; x.shadowColor = G; x.shadowBlur = 10; x.beginPath(); x.arc(0, 0, g.r, 0, TAU); x.stroke(); x.beginPath(); x.arc(0, 0, g.r + g.w, 0, TAU); x.stroke(); x.restore(); }
    for (let q = 0; q < g.n; q++) {
      if (q === CODE[ri]) continue;
      const th = g.a + q / g.n * TAU, rr = g.r + g.w / 2, px = CXd + Math.sin(th) * rr, py = CYd - Math.cos(th) * rr, a = o.glyphA(ri, q, px, py);
      const l = o.lift ? o.lift(ri, q, px, py) : 0; if (a <= 0 && l <= 0) continue;
      x.save(); x.rotate(th); if (a > 0) { x.globalAlpha = a; drawGlyph(x, g.set, g.base + q, 0, -rr, g.w * .66, G); }
      if (l > 0) { x.globalAlpha = l; drawGlyph(x, g.set, g.base + q, 0, -rr, g.w * .66, PALE); }
      x.restore();
    }
  });
  x.restore();
}
// E only. The dial as it stands (ring lines with their glow, and the 36 glyphs that are not the code), drawn once with the same calls as
// above into a picture of its own at the pad's pixel size, then copied to the pad each frame with one drawImage. `veil` is a gradient in
// the card's own colour, laid over the copy and kept to what is already painted (source-atop), which lets the dial go behind the ring.
// This is what makes E's frames cheap: the ring lines' eight large blurred strokes are paid for once instead of on every frame.
let HELD = null;
function heldDial(K, veil) {
  const {x, cv, Wc, Hc, rings, CXd, CYd} = K, {TAU} = R, k = cv.width / Wc, RO = Math.ceil(rings[3].r + rings[3].w) + 16, px = Math.round((CXd - RO) * k), py = Math.round((CYd - RO) * k), n = Math.ceil(2 * RO * k);
  const key = [k, n, ...rings.map(g => g.a.toFixed(4))].join();
  if (!HELD || HELD.key !== key) { const c = document.createElement('canvas'); c.width = c.height = n; const y = c.getContext('2d'); y.setTransform(k, 0, 0, k, -px, -py);
    dial({...K, x: y}, {ringA: () => 1, glyphA: () => .42}); HELD = {key, c}; }
  x.save(); x.beginPath(); x.rect(21, 21, Wc - 42, Hc - 42); x.clip();   // inside the card's inner frame, so the veil cannot dim the frame
  x.drawImage(HELD.c, px / k, py / k, n / k, n / k);
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = veil; x.beginPath(); x.arc(CXd, CYd, RO, 0, TAU); x.fill(); x.restore();
}
// the four code glyphs in the slot. k(i) 0 = as before the solve (green, breathing, dashed ring and brackets), 1 = exactly as the fall's first frame draws them (white, at rest)
function code(K, t, k) {
  const {x, CXd, CG, CY0, cglyph} = K, {drawGlyph, CODE, TAU, G} = R;
  for (let i = 0; i < 4; i++) {
    const g = CG(i), ri = 3 - i, py = CY0(i), kk = cl(k(i)), br = .5 + .5 * Math.sin(t * 4.2 + ri * 1.3), size = g.w * ((K.hint ? .72 * (1.12 + .3 * br) : .66) * (1 - kk) + .74 * kk);
    if (kk < 1 && !K.hint) {   // pad showing no hint: the glyph in the slot is a plain ring glyph (alpha 1, a little glow, ring size) that settles to white
      x.save(); x.globalAlpha = 1 - kk; x.shadowColor = G; x.shadowBlur = 7; drawGlyph(x, g.set, g.base + CODE[ri], CXd, py, g.w * .66 * (1 - kk) + g.w * .74 * kk, G); x.restore();
    } else if (kk < 1) {
      const a = 1 - kk;
      x.save(); x.globalAlpha = a * a; x.translate(CXd, py); x.shadowColor = G; x.shadowBlur = 18 + 22 * br; x.strokeStyle = G; x.lineWidth = 1.6;
      x.setLineDash([4, 3]); x.lineDashOffset = -t * 18; x.beginPath(); x.arc(0, 0, g.w * .62, 0, TAU); x.stroke(); x.setLineDash([]);
      x.lineWidth = 2; x.rotate(t * .9 * (ri % 2 ? 1 : -1)); for (let q = 0; q < 4; q++) { x.rotate(TAU / 4); x.beginPath(); x.arc(0, 0, g.w * .8, -.28, .28); x.stroke(); } x.restore();
      x.save(); x.globalAlpha = a; x.shadowColor = G; for (let n = 0; n < 3; n++) { x.shadowBlur = (14 + 20 * br) * (1 - n * .25); drawGlyph(x, g.set, g.base + CODE[ri], CXd, py, size, G); } x.restore();
    }
    cglyph(i, CXd, py, size, kk, '#ffffff', 16);
  }
}
function slot(K, a, style) {
  if (a <= 0) return; const {x, rings, CXd, CYd} = K, {TAU, G} = R, sw = TAU / 10, ro = rings[3].r + rings[3].w + 5, rin = rings[0].r - 3, a0 = -Math.PI / 2 - sw / 2, a1 = -Math.PI / 2 + sw / 2;
  x.save(); x.translate(CXd, CYd); x.beginPath(); x.arc(0, 0, ro, a0, a1); x.arc(0, 0, rin, a1, a0, true); x.closePath(); x.globalAlpha = .08 * a; x.fillStyle = G; x.fill(); x.globalAlpha = a;
  x.strokeStyle = style || PALE; x.lineWidth = 1.2; x.shadowColor = G; x.shadowBlur = 10; x.lineJoin = 'round'; x.stroke(); x.shadowBlur = 0;
  x.fillStyle = style || PALE; x.beginPath(); x.moveTo(0, -ro - 5); x.lineTo(-6, -ro - 15); x.lineTo(6, -ro - 15); x.closePath(); x.fill(); x.restore();
}
function kanji(K, a) { if (a <= 0) return; const {x, CXd, CYd, glowText} = K; x.save(); x.globalAlpha = a; glowText('錠', CXd, CYd + 1, 30, MINT, 14); x.restore(); }
function rule(K, a, style) { if (a <= 0) return; const {x, Wc} = K; x.save(); x.strokeStyle = style || R.G; x.globalAlpha = a; x.lineWidth = 1; x.beginPath(); x.moveTo(44, 496); x.lineTo(Wc - 44, 496); x.stroke(); x.restore(); }
const pillPath = (x, Wc, grow = 0) => { const bx0 = Wc / 2 - 86 - grow, by0 = 522 - grow, bw = 172 + 2 * grow, bh = 46 + 2 * grow, rr = 23 + grow; x.beginPath(); x.moveTo(bx0 + rr, by0); x.arcTo(bx0 + bw, by0, bx0 + bw, by0 + bh, rr); x.arcTo(bx0 + bw, by0 + bh, bx0, by0 + bh, rr); x.arcTo(bx0, by0 + bh, bx0, by0, rr); x.arcTo(bx0, by0, bx0 + bw, by0, rr); x.closePath(); };
// the ENTER pill. lit 0..1 is the look it has under the pointer; press 0..1 sinks it a little toward its own centre
function pill(K, a, lit = 0, press = 0) {
  if (a <= 0) return; const {x, Wc, glowText} = K, {G} = R, k = 1 - .035 * press;
  x.save(); x.translate(Wc / 2, EY); x.scale(k, k); x.translate(-Wc / 2, -EY);
  x.save(); pillPath(x, Wc); x.globalAlpha = (.08 + .16 * lit) * a; x.fillStyle = G; x.fill(); x.globalAlpha = a; x.strokeStyle = G; x.lineWidth = 1.4 + .6 * lit; x.shadowColor = G; x.shadowBlur = 10 + 12 * lit; x.stroke();
  if (lit > .01) { x.globalAlpha = lit * a; x.strokeStyle = PALE; x.stroke(); } x.restore();
  x.save(); x.globalAlpha = a; glowText('ENTER   入', Wc / 2, 546, 17, MINT, 14 + 6 * lit); if (lit > .01) { x.globalAlpha = lit * a; glowText('ENTER   入', Wc / 2, 546, 17, '#ffffff', 20); } x.restore();
  x.restore();
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The openings. Each is opening(s0, t, K): s0 = seconds since ENTER, t = the pad's own clock (drives the breathing).
// It draws the pad's exit and returns {hold:true} until the letters let go, then {s: s0 - pre} for the real fall.

// A. HELD BREATH. Everything answers together and quietly: the pad dims a little and draws in about two pixels, the dashed rings and
//    brackets round the four code glyphs fade as the glyphs settle from green to white, ENTER sinks and goes. Then it breathes out:
//    the letters start down, and the dial drifts open by a hair and fades in place.
function heldBreath(s0, t, K) {
  const PRE = .3, u = s0 - PRE, k = ss(0, PRE, s0), gone = ss(0, .55, u);
  dial(K, {scale: 1 - .012 * k + .03 * out3(u / 1.1), ringA: () => (1 - .25 * k) * (1 - gone), glyphA: () => (.42 - .14 * k) * (1 - ss(0, .5, u))});
  slot(K, (1 - .2 * k) * (1 - ss(0, .32, u))); kanji(K, (1 - .25 * k) * (1 - ss(0, .36, u))); rule(K, .35 * (1 - ss(.05, .45, u)));
  pill(K, 1 - ss(.1, .4, s0), Math.max(K.hk * (1 - ss(.05, .3, s0)), .8 * Math.sin(Math.PI * cl(s0 / .24))), Math.sin(Math.PI * cl(s0 / .3)));
  if (u < 0) { code(K, t, () => ss(0, PRE - .03, s0)); return {hold: true}; }
  return {s: u};
}
heldBreath.pre = .3;

// B. SOFT RIPPLE. One thin ring of light leaves the ENTER pill and crosses the pad in about a third of a second. Each glyph lifts a
//    little as the ring passes through it and lets go behind it, so the dial clears from the bottom up. When the ring reaches the slot
//    the four code glyphs turn white, and the fall starts as it leaves the top.
const ripple = ({PRE, V, FADE, white, button, soft = false}) => function (s0, t, K) {
  const {x, Wc, Hc, rings, CXd, CYd, CG, CY0} = K, {G, TAU} = R, u = s0 - PRE, rad = s0 * V;
  const tau = (px, py) => s0 - Math.hypot(px - CXd, py - EY) / V;                       // time since the ring passed this point
  const left = (px, py) => 1 - ss(0, FADE, tau(px, py));
  // a stroke style that is untouched ahead of the ring, pale on it, and fades out behind it; (ox, oy) = the pill's centre in the current drawing space
  const wash = (col, ox, oy) => { const r1 = rad + 1, r0 = Math.max(0, rad - FADE * V), g = x.createRadialGradient(ox, oy, r0, ox, oy, r1), span = r1 - r0, at = d => cl(1 - d / span);
    const rgb = col === PALE ? '200,255,228' : '30,234,140'; g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(at(120), `rgba(${rgb},.72)`); g.addColorStop(at(soft ? 70 : 14) , soft ? `rgba(${rgb},.9)` : 'rgba(200,255,228,1)'); if (soft) g.addColorStop(at(16), 'rgba(200,255,228,1)'); g.addColorStop(1, `rgba(${rgb},1)`); return g; };
  // E: the card's own colour, clear ahead of the ring and solid FADE behind it (the same curve as `left`), for heldDial to lay over the dial
  const veil = () => { const r0 = Math.max(0, rad - FADE * V), g = x.createRadialGradient(CXd, EY, r0, CXd, EY, rad + 1); for (const q of [0, .2, .4, .6, .8, 1]) g.addColorStop(cl((r0 ? q : 1 - (1 - q) * FADE * V / (rad + 1))), `rgba(1,4,2,${(1 - q * q * (3 - 2 * q)).toFixed(3)})`); return g; };
  // E stops drawing the dial as soon as the fade behind the ring has cleared its far edge (D and D2 kept drawing it, unseen, until 1.39 s)
  if (rad - FADE * V < (soft ? EY - CYd + rings[3].r + rings[3].w + 16 : 620)) {
    // E: the dial is one kept picture under a veil (heldDial); only the few glyphs the ring is passing are drawn live, pale, as their lift
    if (soft) { heldDial(K, veil()); dial(K, {ringA: () => 0, glyphA: () => 0, lift: (ri, q, px, py) => { const w = tau(px, py); return w > -.2 && w < .4 ? .55 * Math.exp(-((w * V / (w < 0 ? 34 : 80)) ** 2)) * left(px, py) : 0; }}); }
    else dial(K, {ringA: () => 1, ringStyle: wash(G, 0, EY - CYd), glyphA: (ri, q, px, py) => .42 * left(px, py), lift: (ri, q, px, py) => { const w = tau(px, py); return w > -.12 && w < .2 ? .5 * Math.exp(-((w / .055) ** 2)) * left(px, py) : 0; }});
    slot(K, left(CXd, 78), wash(PALE, 0, EY - CYd)); kanji(K, left(CXd, CYd)); rule(K, .35, wash(G, CXd, EY));
  }
  const dy = button(s0, K, u) || 0;
  // the ring itself: one fine line and a faint wide band, kept inside the card's inner frame, thinning out as it travels
  if (soft) glowBand(K, rad);
  const ra = soft ? 0 : .5 * (1 - ss(120, 600, rad));
  if (ra > 0 && rad > 22) { x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.strokeStyle = PALE; x.beginPath(); x.arc(CXd, EY, rad, 0, TAU);
    x.globalAlpha = ra; x.lineWidth = 1; x.stroke(); x.globalAlpha = ra * .14; x.lineWidth = 12; x.stroke(); x.restore(); }
  if (u < 0) { code(K, t, i => ss(white[0], white[1], tau(CXd, CY0(i)))); return {hold: true}; }
  return {s: u};
};

// E's ring: a band of light in the button's own colours, a pale core inside a green glow, with a short lead and a longer trail.
// It is one radial gradient filled once a frame with 'lighter' (no blur). The core is about as wide as the distance the ring travels in
// one frame at 60 a second (12.5 units) and both its edges are soft, so one frame's ring overlaps the next and the eye reads one motion.
const BAND_LEAD = 52, BAND_TRAIL = 120;
const bandAt = d => { const core = .95 * Math.exp(-((d / (d < 0 ? 4 : 10)) ** 2)), e = d < 0 ? -d / BAND_LEAD : d / BAND_TRAIL, halo = .4 * Math.exp(-((e * 2.3) ** 2)) * (1 - e * e), a = core + halo * (1 - core), w = a > 0 ? core / (core + halo) : 0;
  return `rgba(${Math.round(30 + 170 * w)},${Math.round(234 + 21 * w)},${Math.round(140 + 88 * w)},${a.toFixed(3)})`; };
const BAND_D = [BAND_TRAIL, 84, 58, 38, 24, 15, 9, 4, 0, -3, -7, -13, -24, -38, -BAND_LEAD];
function bandGradient(y, cx, cy, rad, colour) {   // colour(d): d = how far behind the ring's front, in pad units (negative = ahead of it)
  const r0 = Math.max(0, rad - BAND_TRAIL), r1 = rad + BAND_LEAD, g = y.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const d of BAND_D) g.addColorStop(cl((rad - d - r0) / (r1 - r0)), colour(d));
  return g;
}
function glowBand(K, rad) {
  const {x, Wc, Hc, CXd} = K, a = 1 - ss(400, 640, rad); if (a <= 0 || rad < 2) return;
  const r0 = Math.max(0, rad - BAND_TRAIL), r1 = rad + BAND_LEAD;   // only the band itself is filled (the circle of r1 less the circle of r0), inside the card's inner frame
  x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = a; x.fillStyle = bandGradient(x, CXd, EY, rad, bandAt);
  x.beginPath(); x.arc(CXd, EY, r1, 0, R.TAU); if (r0 > 0) { x.moveTo(CXd + r0, EY); x.arc(CXd, EY, r0, 0, R.TAU, true); } x.fill(); x.restore();
}
const softRipple = ripple({PRE: .36, V: 1500, FADE: .28, white: [-.08, .05],
  button: (s0, K) => pill(K, 1 - ss(.06, .34, s0), Math.max(K.hk * (1 - ss(.05, .3, s0)), Math.exp(-(((s0 - .05) / .07) ** 2))), Math.sin(Math.PI * cl(s0 / .26)))});
softRipple.pre = .36;

// D and D2. SLOW RIPPLE (Slain, Dec 17: "soft ripple at half speed but make the enter button glow even more after correct press not cut
//    out, but it moves off"). The same ring at half the speed: it takes about 0.63 s to cross the pad and reaches the slot's four glyphs
//    between 0.45 and 0.61 s. Each code glyph turns white just ahead of the ring, and the fall starts at 0.56 s, as the ring arrives at
//    the top of the column (the fall releases all four on one clock, top first, so it cannot be timed glyph by glyph without changing it).
//    ENTER blooms: over the first 0.18 s it lights fully and a wide soft halo comes up round it, it holds that while the ring crosses,
//    and from 0.6 s it leaves over 0.85 s. D: it slides down and out as it fades. D2: it fades where it sits.
//    The halo is one picture made when the pad loads (prewarm) and drawn with one drawImage a frame: no extra blur per frame.
let HALO = null;
const HP = 64;
function prewarm() {
  if (HALO) return; const c = document.createElement('canvas'), w = 172 + 2 * HP, h = 46 + 2 * HP; c.width = w * 2; c.height = h * 2;
  const y = c.getContext('2d'); y.scale(2, 2); y.translate(HP - (230 - 86), HP - 522); pillPath(y, 460);
  y.shadowColor = '#1eea8c'; y.shadowBlur = 64; y.fillStyle = 'rgba(30,234,140,.5)'; y.fill(); y.shadowBlur = 26; y.shadowColor = PALE; y.fillStyle = 'rgba(200,255,228,.3)'; y.fill();
  HALO = {c, w, h};
}
const bloomButton = slide => (s0, K) => {
  const {x, Wc, Hc} = K, T1 = .6, g = ss(0, .18, s0), k = ss(T1, T1 + .85, s0), a = 1 - k; if (a <= 0) return;
  const dy = slide ? 46 * k * k : 0;
  x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.translate(0, dy);
  if (HALO) { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = g * a; x.drawImage(HALO.c, Wc / 2 - 86 - HP, 522 - HP, HALO.w, HALO.h); x.restore(); }
  pill(K, a, Math.max(K.hk, g), Math.sin(Math.PI * cl(s0 / .32)));
  x.restore(); return dy;
};
const slowRipple = ripple({PRE: .56, V: 750, FADE: .56, white: [-.2, -.05], button: bloomButton(true)}); slowRipple.pre = .56;
// E. GLOWING RIPPLE (Slain, Dec 17, on D2: "make the ripple that goes out also glowing like it matches the glowing button, and then make
//    the glowing button move down out of frame as the letter slide down. Also, it looks a little bit low frame"). See the port notes at the top.
const glowButton = (s0, K, u) => {
  const {x, Wc, Hc} = K, g = ss(0, .18, s0), m = K.eMove((u - .06 - .035 * 4) / .72); if (m >= 1) return 190;   // the fall's own start (T0 = .06), stagger (.035 a glyph: ENTER goes as a fifth, after N), length (D = .72) and easing
  const dy = 190 * m;
  x.save(); x.beginPath(); x.rect(19, 19, Wc - 38, Hc - 38); x.clip(); x.translate(0, dy);
  if (HALO) { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = g; x.drawImage(HALO.c, Wc / 2 - 86 - HP, 522 - HP, HALO.w, HALO.h); x.restore(); }
  pill(K, 1, Math.max(K.hk, g), Math.sin(Math.PI * cl(s0 / .32)));
  x.restore(); return dy;
};
const glowRipple = ripple({PRE: .56, V: 750, FADE: .56, white: [-.2, -.05], button: glowButton, soft: true}); glowRipple.pre = .56;
const slowRippleStay = ripple({PRE: .56, V: 750, FADE: .56, white: [-.2, -.05], button: bloomButton(false)}); slowRippleStay.pre = .56;

// C. KEY PRESS. Only ENTER answers: it sinks, lights, and a thin outline leaves it and fades. Everything else stays exactly as it was
//    for a moment. Then the four code glyphs settle to white and start down, and the rings go out one at a time, outermost first,
//    each as its own letter leaves it. Nothing changes size.
function keyPress(s0, t, K) {
  const {x, Wc} = K, PRE = .26, u = s0 - PRE, ring = ri => 1 - ss(0, .38, u - (3 - ri) * .065);
  dial(K, {ringA: ring, glyphA: ri => .42 * ring(ri)});
  slot(K, 1 - ss(0, .34, u)); kanji(K, 1 - ss(.02, .36, u)); rule(K, .35 * (1 - ss(.1, .6, u)));
  const p = Math.sin(Math.PI * cl(s0 / .2));
  pill(K, 1 - ss(.2, .58, s0), Math.max(K.hk * (1 - ss(.1, .4, s0)), ss(0, .05, s0) * (1 - ss(.12, .4, s0))), p);
  const e = out3(s0 / .5); if (s0 > 0 && e < 1) { x.save(); pillPath(x, Wc, 2 + 13 * e); x.strokeStyle = PALE; x.lineWidth = 1; x.globalAlpha = .6 * (1 - e) * ss(0, .04, s0); x.stroke(); x.restore(); }
  if (u < 0) { code(K, t, () => ss(.1, PRE - .02, s0)); return {hold: true}; }
  return {s: u};
}
keyPress.pre = .26;


const TABLE={E:glowRipple,D:slowRipple,D2:slowRippleStay,A:heldBreath,B:softRipple,C:keyPress,current:null};
const pick=()=>{let k=PAD_OPENING;try{if(document.querySelector('base[href]')){const q=new URLSearchParams(location.search).get('padopen');if(q&&q in TABLE)k=q}}catch{}return k};   // ?padopen= is for the lab only
const run=(s,t,K)=>{const f=TABLE[pick()];return f?f(s,t,K):null};run.warm=()=>{if('DE'.includes(pick()[0]))prewarm()};run.release=()=>{HELD=null};run.which=pick;return run})();
export function openLockPad(kind,onClose,onOpen){
 if(kind==='keypad'||kind==='dials')kind='dial';const codeOnWheels=true;if(kind==='dialGlow')kind='dial';
 const ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(0,5,3,.74);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);font:12px ui-monospace,monospace;color:#8dffc6';
 const cv=document.createElement('canvas'),Wc=460,Hc=640,dpr=Math.min(2,devicePixelRatio||1);cv.width=Wc*dpr;cv.height=Hc*dpr;cv.style.cssText=`width:${Wc}px;height:${Hc}px;max-width:94vw;max-height:88vh;object-fit:contain;touch-action:none;cursor:default`;ov.style.touchAction='none';
 const tip=document.createElement('div');tip.style.cssText='position:fixed;bottom:18px;left:0;right:0;text-align:center;opacity:.7';tip.textContent={dial:'Turn each ring until its glowing glyph sits under the slot · Enter · Esc to leave',dials:'Drag, scroll or click each dial · Enter to try · Esc to leave',seeds:'Click a wheel to turn it · spell the line · Esc to leave'}[kind];
 ov.append(cv);/* Slain 13:17: no instruction line; the slot, marker and Enter button carry it */document.body.append(ov);const x=cv.getContext('2d');let open=true,t0=performance.now(),result=null,resT=0,shake=0;
 const close=()=>{if(!open)return;open=false;padOpening.release();ov.remove();removeEventListener('keydown',key,true);onClose?.();if(result===true)onOpen?.()};   /* Slain 18:28: solved, the pad stays up until a click (on it or off it), Enter or Esc; then the door opens */
 const key=e=>{e.stopImmediatePropagation();if(e.key==='Escape')close();if(e.key==='Enter')result===true?close():tryIt()};addEventListener('keydown',key,true);
 /* The canvas is drawn at object-fit:contain inside a box that max-width 94vw (a phone) or max-height 88vh (a short window) can make a different shape from 460x640, so the picture is smaller than
    the box and sits in the middle of it. Map a pointer through that same scale and offset; mapping it over the whole box put the ENTER button's hit area below where it is drawn (Dec 17, Slain: the first taps on ENTER did nothing). */
 const P=e=>{const r=cv.getBoundingClientRect(),k=Math.min(r.width/Wc,r.height/Hc),ox=r.left+(r.width-Wc*k)/2,oy=r.top+(r.height-Hc*k)/2;return [(e.clientX-ox)/k,(e.clientY-oy)/k]};
 const glowText=(s,px,py,size,col='#8dffc6',blur=14)=>{x.save();x.font=`600 ${size}px ${JFONT}`;x.textAlign='center';x.textBaseline='middle';x.shadowColor='#1eea8c';x.shadowBlur=blur;x.fillStyle=col;x.fillText(s,px,py);x.restore()};
 const frame=()=>{x.strokeStyle='#1eea8c';x.lineWidth=2;x.shadowColor='#1eea8c';x.shadowBlur=16;x.strokeRect(10,10,Wc-20,Hc-20);x.shadowBlur=0;x.globalAlpha=.4;x.lineWidth=1;x.strokeRect(18,18,Wc-36,Hc-36);x.globalAlpha=1};
 const verdict=ok=>{result=ok;resT=performance.now();if(!ok){shake=1;pushy=(window.__kpWrong=(window.__kpWrong||0)+1)%5===0}};let pushy=false;   /* every fifth wrong code in a visit says "pushy pushy…" (Slain, Dec 24); the count is shared with the old number pad */
 /* THE HINT (Slain, Dec 17: "the symbols shouldn't be highlighted until all of the clues are found ... set that permanently for outside users"). Before: the four right glyphs (one per ring) were
    always drawn large and breathing, with a dashed green ring and four turning brackets round each, and every other glyph dimmed to 42%. Now that guide shows only once every piece is found, which
    the page announces by un-hiding #codeis ("Door code ####", in the pieces chip). Before that all glyphs are drawn alike, and the right code still opens the door. */
 const allFound=()=>{const e=document.getElementById('codeis');return !!e&&!e.hidden};let hintOn=allFound();padOpening.warm();
 /* leaving the pad: a tap or click outside the drawn picture closes it (Esc, above, on a computer), as does the small cross in the top right corner of the card. A drag that starts on a ring and ends
    outside does not (only a press that starts outside, and lifts outside, close it). Closing leaves the door locked; the next pad starts with new random rings, as every pad does. */
 const inPic=e=>{const [px,py]=P(e);return px>=0&&py>=0&&px<=Wc&&py<=Hc},XC=[Wc-40,40];let offDown=null,hoverX=false,xk=0;
 const onX=e=>{const [px,py]=P(e);return Math.hypot(px-XC[0],py-XC[1])<22};
 ov.addEventListener('pointerdown',e=>{if(e.target===ov&&result===true){close();return}offDown=inPic(e)?null:{id:e.pointerId,x:e.clientX,y:e.clientY}});   /* (a press on the picture itself is the canvas's own handler: it must not see a verdict that press just made) */
 ov.addEventListener('pointerup',e=>{const o=offDown;offDown=null;if(o&&o.id===e.pointerId&&!inPic(e)&&Math.hypot(e.clientX-o.x,e.clientY-o.y)<14)close()});
 ov.addEventListener('pointercancel',()=>{offDown=null});
 const closeMark=()=>{xk+=((hoverX?1:0)-xk)*.22;x.save();x.translate(XC[0],XC[1]);x.globalAlpha=.42+.5*xk;x.strokeStyle=xk>.2?'#c8ffe4':'#1eea8c';x.lineWidth=1.4;x.shadowColor='#1eea8c';x.shadowBlur=6+6*xk;x.lineCap='round';x.beginPath();x.moveTo(-6,-6);x.lineTo(6,6);x.moveTo(6,-6);x.lineTo(-6,6);x.stroke();x.restore()};
 // ----- dial
 // the rings carry the riddle: read down the slot, outer to inner, the code spells O P E N in Cherokee, Old Sogdian, Cypriot and Meroitic, each with its date
 const rings=[{r:46,w:34,set:'lock',base:0,n:10,a:0,lat:'N',script:'Meroitic',when:'2nd c. BC'},{r:84,w:34,set:'lock',base:10,n:10,a:0,lat:'E',script:'Cypriot',when:'c. 800 BC'},{r:122,w:34,set:'lock',base:20,n:10,a:0,lat:'P',script:'Old Sogdian',when:'4th c.'},{r:160,w:36,set:'lock',base:30,n:10,a:0,lat:'O',script:'Cherokee',when:'1821'}];for(const g of rings)g.a=-Math.floor(Math.random()*g.n)*TAU/g.n;
 let drag=null;const CXd=Wc/2,CYd=268;
 // ----- four dials, read left to right, top to bottom
 const D4=[[128,232],[332,232],[128,430],[332,430]].map(([cx,cy])=>({cx,cy,a:-Math.floor(Math.random()*10)*TAU/10,target:null}));const DR=84;let drag4=null;
 const val=g=>((Math.round(-g.a/(TAU/10))%10)+10)%10;
 // ----- seeds
 const PHR=[...'苦しみは神の言葉'],seeds=PHR.map((_,i)=>({i:(i*3+5)%8,spin:0}));
 function tryIt(){if(kind==='dial'){const sel=rings.map(g=>((Math.round(-g.a/(TAU/g.n))%g.n)+g.n)%g.n);verdict(sel.every((v,i)=>v===CODE[i]))}
  else if(kind==='dials')verdict(D4.every((g,i)=>val(g)===PAD_CODE.dials[i]));else verdict(seeds.every((s,i)=>s.i===i))}
 window.__padSolve=()=>{rings.forEach((g,i)=>{g.a=-CODE[i]*TAU/g.n;g.target=null});tryIt()};   // test hook: sets the right combination
 window.__padSet=()=>{rings.forEach((g,i)=>{g.a=-CODE[i]*TAU/g.n;g.target=null});result=null};window.__padState=()=>({open,result,opening:padOpening.which(),hint:hintOn});   // test hooks: the right combination without trying it; whether the pad is up and its verdict
 cv.addEventListener('pointerdown',e=>{const [px,py]=P(e);if(result===true){close();return}if(onX(e)){offDown=null;close();return}
  if(kind==='dial'){const d=Math.hypot(px-CXd,py-CYd),g=rings.find(g=>d>=g.r&&d<=g.r+g.w);if(g){drag={g,a0:Math.atan2(py-CYd,px-CXd),ga:g.a};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'}
   if(py>522&&py<570&&Math.abs(px-Wc/2)<88)tryIt()}
  if(kind==='dials'){const g=D4.find(g=>Math.hypot(px-g.cx,py-g.cy)<DR+8);if(g){result=null;drag4={g,a0:Math.atan2(py-g.cy,px-g.cx),ga:g.a,moved:0};cv.setPointerCapture(e.pointerId)}if(py>540&&py<596&&Math.abs(px-Wc/2)<90)tryIt()}
  if(kind==='seeds')seeds.forEach((s,i)=>{const sx=Wc/2,sy=86+i*62;if(Math.hypot(px-sx,py-sy)<27){s.i=(s.i+1)%8;s.spin=1;result=null;if(seeds.every((q,k)=>q.i===k))tryIt()}})});
 let hoverEnter=false,hk=0;   /* hk eases toward the hover state each frame, so ENTER brightens and dims smoothly (Slain 16:01) */   // Slain 15:37: the hand only over the rings; ENTER lights up under the pointer
 cv.addEventListener('pointermove',e=>{hoverX=onX(e);if(kind==='dial'&&!drag){const [px,py]=P(e),d=Math.hypot(px-CXd,py-CYd),onRing=rings.some(g=>d>=g.r&&d<=g.r+g.w);hoverEnter=result!==true&&py>522&&py<570&&Math.abs(px-Wc/2)<88;cv.style.cursor=hoverEnter||hoverX?'pointer':onRing?'grab':'default'}
  if(drag4){const [px,py]=P(e),g=drag4.g,na=drag4.ga+(Math.atan2(py-g.cy,px-g.cx)-drag4.a0);drag4.moved+=Math.abs(na-g.a);g.a=na;return}if(!drag)return;const [px,py]=P(e);drag.g.a=drag.ga+(Math.atan2(py-CYd,px-CXd)-drag.a0)});
 cv.addEventListener('pointerleave',()=>{hoverEnter=false;hoverX=false});
 cv.addEventListener('pointerup',()=>{if(drag4){const g=drag4.g,st=TAU/10;g.target=drag4.moved<.05?Math.round(g.a/st)*st-st:Math.round(g.a/st)*st;drag4=null;return}if(!drag)return;const g=drag.g,st=TAU/g.n;g.target=Math.round(g.a/st)*st;drag=null;cv.style.cursor='grab'});
 cv.addEventListener('wheel',e=>{if(kind!=='dials')return;e.preventDefault();const [px,py]=P(e),g=D4.find(g=>Math.hypot(px-g.cx,py-g.cy)<DR+8);if(g){result=null;const st=TAU/10;g.target=Math.round((g.target??g.a)/st)*st+(e.deltaY>0?-st:st)}},{passive:false});
 /* THE SOLVE (Slain, Dec 16 08:50: "I like the one on the right", the column, after four rounds: 00:11 the dissolve was abrupt; 00:28 fast, chic, cinematic;
    01:03 the symbols moving to complete the design, no rules for what is shown; 01:12 refine it, more sophisticated). Once the code is right the dial rushes past as if
    the camera pushed through it, the slot's column of four glyphs draws down the card into a vertical title (script and date to the left, the letter it stands for to
    the right: O P E N), and a seal with the open character closes it. About 1.5 s, three beats on one curve: the code is accepted (a flare on the four glyphs), the move,
    the resolve. It then holds until a click, as before. Nothing here makes a canvas or keeps anything between frames */
 const cl=v=>v<0?0:v>1?1:v,eo=v=>{v=cl(v);return v>=1?1:1-Math.pow(2,-10*v)},sg=(a,b,v)=>cl((v-a)/(b-a)),RO=rings[3].r+rings[3].w,PALE='#c8ffe4';
 /* a CSS-style cubic-bezier easing, solved for y at x */
 const bez=(x1,y1,x2,y2)=>v=>{v=cl(v);if(v<=0||v>=1)return v;let u=v;for(let q=0;q<8;q++){const w=1-u,f=3*w*w*u*x1+3*w*u*u*x2+u*u*u-v,d=3*w*w*x1+6*w*u*(x2-x1)+3*u*u*(1-x2);if(Math.abs(d)<1e-6)break;u=cl(u-f/d)}const w=1-u;return 3*w*w*u*y1+3*w*u*u*y2+u*u*u},eMove=bez(.62,0,.12,1),eSoft=bez(.33,0,.15,1);
 const CG=i=>rings[3-i],CY0=i=>CYd-(CG(i).r+CG(i).w/2);   /* glyph i (0 to 3 = O P E N, outer ring to inner): its ring, and its height in the slot */
 const cglyph=(i,px,py,size,a,col='#ffffff',blur=14)=>{if(a<=0)return;const g=CG(i);x.save();x.globalAlpha=a;x.shadowColor=G;x.shadowBlur=blur;drawGlyph(x,g.set,g.base+CODE[3-i],px,py,size,col);x.restore()};
 const fDial=(la,lcol,lw,ga,ca)=>{x.save();x.translate(CXd,CYd);
  if(la>0){x.strokeStyle=lcol;x.lineWidth=lw;x.globalAlpha=la;x.shadowColor=G;x.shadowBlur=lw>1?10:0;for(const g of rings){x.beginPath();x.arc(0,0,g.r,0,TAU);x.stroke();x.beginPath();x.arc(0,0,g.r+g.w,0,TAU);x.stroke()}}
  x.shadowBlur=0;rings.forEach((g,ri)=>{for(let q=0;q<g.n;q++){const code=q===CODE[ri],a=code?ca:ga;if(a<=0)continue;x.save();x.rotate(g.a+q/g.n*TAU);x.globalAlpha=a;x.shadowColor=G;x.shadowBlur=code?16:8;drawGlyph(x,g.set,g.base+q,0,-(g.r+g.w/2),g.w*(code?.74:.66),'#ffffff');x.restore()}});x.restore()};
 const fSlot=a=>{if(a<=0)return;const sw=TAU/10,ro=RO+5,rin=rings[0].r-3,a0=-Math.PI/2-sw/2,a1=-Math.PI/2+sw/2;x.save();x.translate(CXd,CYd);x.beginPath();x.arc(0,0,ro,a0,a1);x.arc(0,0,rin,a1,a0,true);x.closePath();x.globalAlpha=.1*a;x.fillStyle=G;x.fill();x.globalAlpha=a;x.strokeStyle='#ffffff';x.lineWidth=1.2;x.shadowColor=G;x.shadowBlur=10;x.lineJoin='round';x.stroke();x.shadowBlur=0;x.fillStyle='#ffffff';x.beginPath();x.moveTo(0,-ro-5);x.lineTo(-6,-ro-15);x.lineTo(6,-ro-15);x.closePath();x.fill();x.restore()};
 const fKanji=(ch,a,k,size,blur)=>{if(a<=0)return;x.save();x.globalAlpha=a;x.translate(CXd,CYd+2);x.scale(k,k);glowText(ch,0,0,size,'#ffffff',blur);x.restore()};
 const fRule=(y,hw,a,col=G,blur=0)=>{if(a<=0||hw<=0)return;x.save();x.strokeStyle=col;x.lineWidth=1;x.globalAlpha=a;x.shadowColor=G;x.shadowBlur=blur;x.beginPath();x.moveTo(Wc/2-hw,y);x.lineTo(Wc/2+hw,y);x.stroke();x.restore()};
 const fPill=a=>{if(a<=0)return;const bx0=Wc/2-86,by0=522,bw=172,bh=46,rr=23;x.save();x.beginPath();x.moveTo(bx0+rr,by0);x.arcTo(bx0+bw,by0,bx0+bw,by0+bh,rr);x.arcTo(bx0+bw,by0+bh,bx0,by0+bh,rr);x.arcTo(bx0,by0+bh,bx0,by0,rr);x.arcTo(bx0,by0,bx0+bw,by0,rr);x.closePath();x.globalAlpha=.08*a;x.fillStyle='#ffffff';x.fill();x.globalAlpha=a;x.strokeStyle='#ffffff';x.lineWidth=1.4;x.shadowColor='#ffffff';x.shadowBlur=12;x.stroke();x.restore();x.save();x.globalAlpha=a;glowText('ENTER   入',Wc/2,by0+bh/2+1,17,'#ffffff',14);x.restore()};
 const fMono=(str,px,py,a,size=9,align='center',track='1.5px',wt=600)=>{if(a<=0)return;x.save();x.font=`${wt} ${size}px ui-monospace,monospace`;x.textAlign=align;x.textBaseline='middle';x.letterSpacing=track;x.fillStyle='#8dffc6';x.globalAlpha=a;x.fillText(str,px,py);x.restore()};
 function solvedFx(s,t){const __v=padOpening(s,t,{x,cv,Wc,Hc,rings,CXd,CYd,CG,CY0,cglyph,glowText,hk,eMove,hint:hintOn});if(__v){if(__v.hold)return;s=__v.s}   /* an opening (PAD_OPENING) draws the pad's exit, then the fall starts at its clock; null = the old white flash */
  const HW=Wc/2-44,br=Math.sin(t*1.2),hit=__v?0:Math.exp(-(((s-.07)/.06)**2));
  if(!__v){fRule(496,HW,.35*(1-sg(0,.22,s)));fPill(1-sg(0,.18,s));fSlot(1-sg(.02,.2,s))}
  {const Y1=[126,224,322,420],T0=.06,D=.72,zk=1+2.4*eo(s/.9),fa=__v?0:1-sg(.04,.42,s);
   /* the dial rushes past, as if the camera pushed through it: four passes a little apart in scale smear it along the direction of travel */
   if(fa>0){x.save();x.beginPath();x.rect(19,19,Wc-38,Hc-38);x.clip();[.46,.27,.17,.1].forEach((w,q)=>{const k=zk*(1+.045*q*sg(0,.12,s));x.save();x.translate(CXd,CYd);x.scale(k,k);x.translate(-CXd,-CYd);fDial(fa*w,'#ffffff',1.4/k,fa*w,0);x.restore()});x.restore()}
   if(!__v)fKanji('錠',1-sg(0,.18,s),zk,30,14);
   /* the slot's axis runs on down the card as a line of light; as the glyphs arrive it lets go of them and draws in to a point between each pair */
   {const hy=70+(486-70)*eMove((s-.02)/.5),c2=eSoft((s-.66)/.5),seg=(a,b,al)=>{b=Math.min(b,hy);if(b<=a||al<=0)return;x.globalAlpha=al;x.beginPath();x.moveTo(CXd,a);x.lineTo(CXd,b);x.stroke()};
    x.save();x.strokeStyle=PALE;x.lineCap='round';x.lineWidth=1+1.1*c2;x.shadowColor=G;x.shadowBlur=8*(1-c2);const A=.7-.15*c2;
    if(c2<=0)seg(70,486,A);else{seg(70+(Y1[0]-32-70)*c2,Y1[0]-32,A*(1-c2));seg(Y1[3]+32,486-(486-Y1[3]-32)*c2,A*(1-c2));for(let i=0;i<4;i++)seg(Y1[i]-32,Y1[i]+32,A*(1-cl(c2*3)));
     for(let i=0;i<3;i++){const a=Y1[i]+32,b=Y1[i+1]-32,mid=(a+b)/2,h=(b-a)/2*(1-c2)+.6*c2;seg(mid-h,mid+h,A)}}
    x.restore()}
   for(let i=0;i<4;i++){const tt=(s-T0-.035*i)/D,e=eMove(tt),sz0=CG(i).w*.74,py=CY0(i)+(Y1[i]-CY0(i))*e,u=s-T0-.035*i-D,fl=u<0?0:Math.max(0,1-u/.5),w=eSoft((u+.14)/.5);
    cglyph(i,CXd,py,(sz0+(46-sz0)*e)*(1+.06*hit),1,'#ffffff',16+16*hit+10*fl);
    if(w>0){x.save();x.strokeStyle=G;x.globalAlpha=.45;x.beginPath();x.moveTo(CXd+36,py);x.lineTo(CXd+36+20*w,py);x.moveTo(CXd-36,py);x.lineTo(CXd-36-20*w,py);x.stroke();x.restore();
     x.save();x.beginPath();x.rect(CXd+58,py-22,52*w,44);x.clip();x.globalAlpha=w;glowText(CG(i).lat,CXd+80-(1-w)*10,py+1,24,'#ffffff',12);x.restore();
     x.save();x.beginPath();x.rect(CXd-60-124*w,py-18,124*w,36);x.clip();fMono(CG(i).script.toUpperCase(),CXd-66+(1-w)*10,py-6,w,8.5,'right');fMono(CG(i).when,CXd-66+(1-w)*10,py+7,.6*w,8.5,'right','.5px',500);x.restore()}}
   /* the seal: its square draws on from one corner both ways round, the open character settles inside it, and it glows once as it closes */
   const su=(s-1.02)/.42;if(su>0){const e=eSoft(su),ka=eSoft((s-1.14)/.45),pu=Math.exp(-(((s-1.44)/.14)**2));x.save();x.translate(CXd,536);x.strokeStyle=PALE;x.lineWidth=1.2;x.shadowColor=G;x.shadowBlur=10+14*pu+3*br;x.setLineDash([92*e,400]);x.beginPath();x.moveTo(-23,-23);x.lineTo(23,-23);x.lineTo(23,23);x.stroke();x.beginPath();x.moveTo(-23,-23);x.lineTo(-23,23);x.lineTo(23,23);x.stroke();x.setLineDash([]);x.globalAlpha=ka;x.scale(1.08-.08*ka,1.08-.08*ka);glowText('開',0,1,27,'#ffffff',10+8*pu+3*br);x.restore()}}}
 (function draw(){if(!open)return;requestAnimationFrame(draw);if(result!==true)hintOn=allFound();const t=(performance.now()-t0)/1000,since=(performance.now()-resT)/1000;
  x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,Wc,Hc);x.fillStyle='rgba(1,4,2,.94)';x.fillRect(0,0,Wc,Hc);shake*=.9;x.save();x.translate(Math.sin(t*70)*shake*9,0);frame();if(result!==true)closeMark();
  const ok=result===true,bad=result===false&&since<(pushy?2.6:1.4),hi=ok?'#ffffff':bad?'#ff4a3a':'#1eea8c';
  if(kind==='dial'&&ok)solvedFx(since,t);else if(kind==='dial'){for(const g of rings){if(g.target!=null&&!drag){g.a+=(g.target-g.a)*.25;if(Math.abs(g.target-g.a)<1e-3){g.a=g.target;g.target=null}}
    x.save();x.translate(CXd,CYd);x.strokeStyle=hi;x.lineWidth=1.4;x.shadowColor=hi;x.shadowBlur=10;x.beginPath();x.arc(0,0,g.r,0,TAU);x.stroke();x.beginPath();x.arc(0,0,g.r+g.w,0,TAU);x.stroke();x.shadowBlur=0;x.rotate(g.a);
    for(let i=0;i<g.n;i++){x.save();x.rotate(i/g.n*TAU);const under=Math.abs(wrap(g.a+i/g.n*TAU))<TAU/g.n/2;x.globalCompositeOperation='lighter';const isCode=codeOnWheels&&i===CODE[rings.indexOf(g)],pulse=isCode?.5+.5*Math.sin(t*3+rings.indexOf(g)):0;
     // the code glyph on each ring: breathing larger, a dashed green ring turning round it, brackets, and the other glyphs dimmed so it stands out
     const ri=rings.indexOf(g),cy0=-(g.r+g.w/2);x.save();x.globalCompositeOperation='source-over';
     if(isCode&&!ok&&hintOn){const br=.5+.5*Math.sin(t*4.2+ri*1.3),sc=1.12+.3*br;
      x.save();x.translate(0,cy0);x.shadowColor='#1eea8c';x.shadowBlur=18+22*br;x.strokeStyle='#1eea8c';x.lineWidth=1.6;
      x.setLineDash([4,3]);x.lineDashOffset=-t*18;x.beginPath();x.arc(0,0,g.w*.62,0,TAU);x.stroke();x.setLineDash([]);
      x.lineWidth=2;x.rotate(t*.9*(ri%2?1:-1));for(let q=0;q<4;q++){x.rotate(TAU/4);x.beginPath();x.arc(0,0,g.w*.8,-.28,.28);x.stroke()}x.restore();
      x.shadowColor='#1eea8c';for(let k=0;k<3;k++){x.shadowBlur=(14+20*br)*(1-k*.25);drawGlyph(x,g.set,g.base+i,0,cy0,g.w*.72*sc,G)}}
     else{const glow=ok?26:under?7:0;if(glow){x.shadowColor='#1eea8c';x.shadowBlur=glow}x.globalAlpha=ok||under?1:.42;drawGlyph(x,g.set,g.base+i,0,cy0,g.w*.66,G);if(ok){x.shadowBlur=14;drawGlyph(x,g.set,g.base+i,0,cy0,g.w*.66,G)}}
     x.restore();x.restore()}x.restore()}
   // Slain 09:44: the slot is a clean wedge, one glyph wide, through all four rings; the centre holds one character; the four scripts sit along the bottom
   {const sw=TAU/10,ro=rings[3].r+rings[3].w+5,rin=rings[0].r-3,a0=-Math.PI/2-sw/2,a1=-Math.PI/2+sw/2,c2=ok?'#ffffff':'#c8ffe4';x.save();x.translate(CXd,CYd);
    x.beginPath();x.arc(0,0,ro,a0,a1);x.arc(0,0,rin,a1,a0,true);x.closePath();x.globalAlpha=.08;x.fillStyle='#1eea8c';x.fill();x.globalAlpha=1;
    x.strokeStyle=c2;x.lineWidth=1.2;x.shadowColor='#1eea8c';x.shadowBlur=10;x.lineJoin='round';x.stroke();x.shadowBlur=0;
    x.fillStyle=c2;x.beginPath();x.moveTo(0,-ro-5);x.lineTo(-6,-ro-15);x.lineTo(6,-ro-15);x.closePath();x.fill();x.restore()}
   /* Slain 16:01: the change to the solved screen is a slow dissolve: the lock character shrinks and fades, 開 swells in, the ENTER pill fades away and the four scripts rise in one after another */
   if(ok){const a0=1-sm(0,.35,since),a1=sm(.18,.75,since),e1=a1*a1*(3-2*a1);if(a0>0){x.save();x.globalAlpha=a0;x.translate(CXd,CYd+1);x.scale(1-.2*(1-a0),1-.2*(1-a0));glowText('錠',0,0,30,'#8dffc6',14);x.restore()}
    if(a1>0){x.save();x.globalAlpha=a1;x.translate(CXd,CYd+2);const sc=.82+.18*e1;x.scale(sc,sc);glowText('開',0,0,38,'#ffffff',10+16*e1);x.restore()}}
   else if(bad&&pushy){glowText('pushy',CXd,CYd-9,17,'#ff6a5a',14);glowText('pushy…',CXd,CYd+11,17,'#ff6a5a',14)}
   else glowText(bad?'拒否':'錠',CXd,CYd+1,bad?22:30,bad?'#ff6a5a':'#8dffc6',14);
   // bottom: the word and its four scripts once it opens, the Enter button before
   x.save();x.strokeStyle='#1eea8c';x.globalAlpha=.35+(ok?.45*Math.sin(Math.PI*Math.min(1,since/1.2)):0);x.lineWidth=1;x.beginPath();x.moveTo(44,496);x.lineTo(Wc-44,496);x.stroke();x.restore();
   if(ok){const cols=rings.slice().reverse();
    cols.forEach((g,i)=>{const fi=sm(.3+.13*i,.95+.13*i,since);if(fi<=0)return;const cx=Wc/2+(i-1.5)*96;x.save();x.globalAlpha=fi;x.translate(0,(1-fi)*10);x.save();x.shadowColor='#1eea8c';x.shadowBlur=14;drawGlyph(x,g.set,g.base+CODE[rings.indexOf(g)],cx,522,30,G);x.restore();
     glowText(g.lat,cx,566,30,'#ffffff',18);x.font='600 9px ui-monospace,monospace';x.fillStyle='#8dffc6';x.textAlign='center';x.textBaseline='middle';
     x.save();x.letterSpacing='1.5px';x.fillText(g.script.toUpperCase(),cx,596);x.restore();if(g.when){x.save();x.font='500 9px ui-monospace,monospace';x.globalAlpha=.6;x.letterSpacing='.5px';x.fillText(g.when,cx,610);x.restore()}
     if(i){x.save();x.strokeStyle='#1eea8c';x.globalAlpha=.25*fi;x.beginPath();x.moveTo(cx-48,512);x.lineTo(cx-48,614);x.stroke();x.restore()}x.restore()})}
   hk+=((hoverEnter&&!ok?1:0)-hk)*.22;const pa=ok?1-sm(0,.32,since):1;
   if(pa>0){const bx0=Wc/2-86,by0=522,bw=172,bh=46,rr=23;x.save();x.beginPath();x.moveTo(bx0+rr,by0);x.arcTo(bx0+bw,by0,bx0+bw,by0+bh,rr);x.arcTo(bx0+bw,by0+bh,bx0,by0+bh,rr);x.arcTo(bx0,by0+bh,bx0,by0,rr);x.arcTo(bx0,by0,bx0+bw,by0,rr);x.closePath();
    x.globalAlpha=(.08+.16*hk)*pa;x.fillStyle=hi;x.fill();x.globalAlpha=pa;x.strokeStyle=hi;x.lineWidth=1.4+.6*hk;x.shadowColor=hi;x.shadowBlur=10+12*hk;x.stroke();if(hk>.01){x.globalAlpha=hk*pa;x.strokeStyle='#c8ffe4';x.stroke()}x.restore();
    x.save();x.globalAlpha=pa;glowText('ENTER   入',Wc/2,by0+bh/2+1,17,'#8dffc6',14+6*hk);if(hk>.01){x.globalAlpha=hk*pa;glowText('ENTER   入',Wc/2,by0+bh/2+1,17,'#ffffff',20)}x.restore()}}
  if(kind==='dials'){x.strokeStyle='#1eea8c';x.lineWidth=1.2;x.strokeRect(70,54,Wc-140,70);
   D4.forEach((g,i)=>{if(g.target!=null&&!(drag4&&drag4.g===g)){g.a+=(g.target-g.a)*.25;if(Math.abs(g.target-g.a)<1e-3){g.a=g.target;g.target=null}}const v=val(g);
    glowText(KNUM[v],Wc/2-96+i*64,90,30,ok?'#ffffff':bad?'#ff6a5a':'#8dffc6',ok?22:12);
    x.save();x.translate(g.cx,g.cy);x.strokeStyle=hi;x.shadowColor=hi;x.shadowBlur=10;x.lineWidth=1.5;x.beginPath();x.arc(0,0,DR,0,TAU);x.stroke();x.beginPath();x.arc(0,0,DR-30,0,TAU);x.stroke();x.shadowBlur=0;
    x.rotate(g.a);for(let k=0;k<10;k++){x.save();x.rotate(k/10*TAU);const top=k===v;x.globalAlpha=top?1:.75;glowText(KNUM[k],0,-(DR-15),top?20:16,top?(ok?'#ffffff':'#c8ffe4'):'#5fd79f',top?12:4);x.restore()}
    x.globalAlpha=.5;for(let k=0;k<40;k++){x.rotate(TAU/40);x.beginPath();x.moveTo(0,-DR);x.lineTo(0,-DR-(k%4===3?8:4));x.stroke()}x.globalAlpha=1;x.restore();
    x.fillStyle=ok?'#fff':'#c8ffe4';x.beginPath();x.moveTo(g.cx,g.cy-DR-6);x.lineTo(g.cx-7,g.cy-DR-18);x.lineTo(g.cx+7,g.cy-DR-18);x.fill();
    glowText(KNUM[v],g.cx,g.cy+2,40,ok?'#ffffff':bad?'#ff6a5a':'#8dffc6',ok?28:16)});
   if(bad)glowText(pushy?'pushy pushy…':'拒否',Wc/2,515,26,'#ff6a5a');if(ok)glowText('開',Wc/2,515,40,'#fff',26);
   x.strokeStyle=hi;x.lineWidth=1.5;x.strokeRect(Wc/2-90,540,180,56);glowText('ENTER  入',Wc/2,569,20)}
  if(kind==='seeds'){x.strokeStyle='#1eea8c';x.globalAlpha=.3;x.setLineDash([3,6]);x.beginPath();x.moveTo(Wc/2,60);x.lineTo(Wc/2,Hc-60);x.stroke();x.setLineDash([]);x.globalAlpha=1;
   seeds.forEach((s,i)=>{const sx=Wc/2,sy=86+i*62,right=s.i===i;s.spin*=.85;x.save();x.translate(sx,sy);x.rotate(s.spin*TAU/8);
    x.strokeStyle=ok?'#fff':right?'#c8ffe4':'#1eea8c';x.lineWidth=1.4;x.shadowColor='#1eea8c';x.shadowBlur=right?14:6;x.beginPath();x.arc(0,0,27,0,TAU);x.stroke();x.shadowBlur=0;
    for(let k=0;k<24;k++){x.rotate(TAU/24);x.beginPath();x.moveTo(0,-27);x.lineTo(0,-31);x.stroke()}x.restore();
    glowText(PHR[s.i],sx,sy+1,26,ok?'#ffffff':right?'#c8ffe4':'#5fd79f',right?18:8);
    drawGlyph(x,'siddham',i*5,sx-62,sy,20,'#1eea8c');drawGlyph(x,'tangut',i*7,sx+62,sy,20,'#1eea8c')})}
  x.restore()})();
}

export function etchPane(){const E=window.__ETCH;if(!E||!GLY)return false;let pick='lotus';try{pick=localStorage.getItem('train-test-glass')||'lotus'}catch{}if(pick==='vase')return false;
 const c=E.c,S=2,W=384,H=547;   /* Slain 15:52/15:59: the pane is 0.66 x 0.94 m, so the canvas takes its shape (was 384 x 448, which squashed the mandala sideways) */
 c.width=W*S;c.height=H*S;const x=c.getContext('2d');x.setTransform(S,0,0,S,0,0);x.clearRect(0,0,W,H);
 x.fillStyle='rgba(235,235,225,0.16)';x.fillRect(0,0,W,H);
 const art=(LINE,FILL,G1,G2,dx)=>{x.save();x.translate(dx,dx);x.strokeStyle=LINE;x.lineCap='round';x.lineJoin='round';
x.lineCap='round';x.lineJoin='round';
 x.lineWidth=2;x.strokeRect(10,10,W-20,H-20);
 const cx=W/2,cy=236,K=1.05;   // the mandala: the mock's 300 px panel scaled to the pane
 for(const rr of [34,58,84,112]){x.lineWidth=1.3;x.beginPath();x.arc(cx,cy,rr*K,0,TAU);x.stroke()}
 const P=(a,r)=>[cx+Math.sin(a)*r,cy-Math.cos(a)*r],n=24,R0=118*K,h=22*K;
 for(let k=0;k<n;k++){const a=k/n*TAU,a0=a-TAU/n/2,a1=a+TAU/n/2;x.lineWidth=1.6;x.beginPath();x.moveTo(...P(a0,R0));x.bezierCurveTo(...P(a0+.02,R0+h*.7),...P(a-.03,R0+h*.9),...P(a,R0+h));x.bezierCurveTo(...P(a+.03,R0+h*.9),...P(a1-.02,R0+h*.7),...P(a1,R0));x.stroke();
  x.lineWidth=.9;x.beginPath();x.moveTo(...P(a,R0+4));x.lineTo(...P(a,R0+h*.7));x.stroke()}
 x.lineWidth=1.3;x.beginPath();x.moveTo(cx,cy+R0+h);x.lineTo(cx,H-52);x.stroke();for(const rr of [9,16]){x.beginPath();x.arc(cx,H-40,rr,0,TAU);x.stroke()}
 const ring=(set,r,size,n,off=0)=>{for(let k=0;k<n;k++){const a=k/n*TAU+off;x.save();x.translate(...P(a,r));x.rotate(a);drawGlyph(x,set,k*3+1,0,0,size,FILL);x.restore()}};
 x.globalAlpha=G1;ring('siddham',46*K,15*K,10);ring('meroitic',71*K,15*K,16);ring('orkhon',98*K,14*K,22);x.globalAlpha=G2;drawGlyph(x,'bija',0,cx,cy,30*K,FILL);x.globalAlpha=1;
 x.restore()};
 art('rgba(255,255,250,.5)','rgba(255,255,250,1)',.5,.6,0);   /* Slain 16:31: no drop shadow; back to the 15:52 strength now that the draw order is fixed */
 E.tx.dispose();E.tx.needsUpdate=true;
 /* Slain 16:28: the design vanished wherever the lake window, the curtains or the chord cards were behind the pane. The pane writes no depth, so see-through things behind it
    that drew later painted over it. It now draws after every other see-through surface */
 {let top=window.__WXD||window.__DOOR;while(top&&top.parent)top=top.parent;top?.traverse?.(o=>{if(o.isMesh&&o.material&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>m.map===E.tx))o.renderOrder=60})}
 return true}
/* Slain 16:51 (test main.js lockHit): the keypad and the door are separate click targets. A ray from the eye, 2.6 m, against the visible keypad meshes and the
   current door's portal face (inside its neon border; doors without one fall back to the leaf). 4.0's train hint calls this in place of its 30-degree cone. */
const _rc=new THREE.Raycaster(),_o=new THREE.Vector3(),_d=new THREE.Vector3();
const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
function lockHit(pos,dir){const D=window.__WXD,KP=window.__KEYPAD;if(!D)return null;_rc.set(_o.set(pos.x,pos.y,pos.z),_d.set(dir.x,dir.y,dir.z).normalize());_rc.far=2.6;
 const faces=[],leaf=[],pads=[];D.traverse(o=>{if(!o.isMesh||!shown(o))return;if(KP&&KP.g.getObjectById?.(o.id))return;if(o.material?.uniforms?.uVig)faces.push(o);else leaf.push(o)});
 KP&&KP.g.traverse(o=>{if(o.isMesh&&shown(o))pads.push(o)});
 const near=a=>{const h=_rc.intersectObjects(a,false);return h.length?h[0].distance:Infinity};
 const dp=near(pads),dd=faces.length?near(faces):near(leaf);if(dp===Infinity&&dd===Infinity)return null;return dp<dd?'pad':'door'}
/* Dec 17 (Slain, from his iPhone: the door's thin green lines look jagged as he walks away). The neon frame is a bar 3 mm across the face, under a pixel from about 4 m on a phone, so it
   broke into dashes. Every frame its thickness (across the face only, not its depth) is scaled about each bar's own centre line so it never draws thinner than about 1.5 screen pixels:
   a vertex shader on the bars' own material, one uniform (uF, 1 up close, more with distance). The bar a vertex belongs to is the one whose centre line it is nearer to. */
function widenFrame(d,t,bm,hw,hh,FW){const uF={value:1},f5=v=>v.toFixed(5);
 for(const m of [t.material,bm.material]){m.onBeforeCompile=sh=>{sh.uniforms.uF=uF;sh.vertexShader='uniform float uF;\n'+sh.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=vec3(position);if(abs(abs(position.y)-${f5(hh)})<abs(abs(position.x)-${f5(hw)})){float c=sign(position.y)*${f5(hh)};transformed.y=c+(position.y-c)*uF;}else{float c=sign(position.x)*${f5(hw)};transformed.x=c+(position.x-c)*uF;}`)};m.customProgramCacheKey=()=>'doorWiden'+f5(hw)+f5(hh)}
 const v=new THREE.Vector3(),v2=new THREE.Vector2();
 d.widen=(cam,ren)=>{if(!cam||!ren||!d.g.visible)return;d.g.getWorldPosition(v);const dist=Math.max(.3,v.distanceTo(cam.position)),px=FW*ren.getDrawingBufferSize(v2).y/(2*Math.tan(cam.fov*Math.PI/360)*dist);uF.value=Math.min(10,Math.max(1,1.5/Math.max(px,1e-4)))}}
export function doors(lit){return drain(doorsSteps(lit))}
export function* doorsSteps(lit){
 const D=window.__WXD;if(!D)return null;etchPane();yield;const parentBefore=new Set(D.parent?.children||[]),leafBefore=new Set(D.children);window.__wxLockHit=lockHit;
 const original=[...D.children];
 // Slain kept only the green neon door (14:51); the other builders stay in this file for reference but are not offered
 // Slain 15:31 kept these; volvelle, rotor tower and hum drafts 1, 2, 4 and 6 stay in the file for reference but are not offered
 // Slain 15:52: of the ciphers only the totem stays, joined by the chakra machines
 // lab (Slain, Dec 15 14:11): one door only, the one he dialed in on the test page; the other builders stay in this file but are not built
 const make={'Halos: centred, sixteen deep':halosCentredG};
 const KP=window.__KEYPAD,kpOrig=KP?[...KP.g.children]:[],pads={};
 if(KP)for(const k of ['latin','kanji','cipher','hum']){yield;const p=keypad(lit,k);p.g.position.set(...KP.at);p.g.visible=false;KP.g.add(p.g);pads[k]=p}
 const padFor=n=>n==='Green neon (3.5)'?'latin':n.startsWith('Neon: Blade')?'kanji':n.startsWith('Cipher')||n.startsWith('Rotor')||n.startsWith('Halos')?'cipher':n.startsWith('Hum')?'hum':null;
 let pad=null;
 const built={};
 /* Dec 17 (phone memory): one style's build is a function of its own, so a phone can let the door's pictures go while the visitor is far away and build it again on the way back (release and rebuild at the end of this function) */
 const buildOne=function*(k,f){yield;PK.on=true;PK.n=0;let d;try{d=yield* run(f(lit))}finally{PK.on=false}yield;d.tall=!!d.g.userData.tall;d.tubes=[];d.g.traverse(o=>{if(o.userData?.tubeBase&&!k.startsWith('Hum'))d.tubes.push(o)});d.g.rotation.y=-Math.PI/2;d.g.position.set(0,.989+(d.g.userData.tall?DH/2:0),.38);d.g.visible=false;
  d.g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false});D.add(d.g);built[k]=d;
  // Slain 10:28: on a tall door the frame's top and sides stay lit when it lies open (they meet the ceiling's seams); the bottom bar is its own
  // piece and dissolves while the door lifts, so the open ceiling has no line across it
  d.bottoms=[];const FW=.003,FD=.016;if(d.tall)for(const t of d.tubes){const bb=new THREE.Box3().setFromBufferAttribute(t.geometry.attributes.position),e=bb.max.z-bb.min.z,zc=(bb.max.z+bb.min.z)/2;let hw=bb.max.x-e/2,hh=bb.max.y-e/2;
   // Slain 11:38: the neon has depth, not width: a fin 3 mm across the face and 16 mm deep
   {const hwE=W/2-FW/2-.001,dd=hwE-hw;hw=hwE;hh+=dd}t.geometry.dispose();t.geometry=mergeGeometries([new THREE.BoxGeometry(2*hw+FW,FW,FD).translate(0,hh,zc),new THREE.BoxGeometry(FW,2*hh,FD).translate(hw,0,zc),new THREE.BoxGeometry(FW,2*hh,FD).translate(-hw,0,zc)]);
   const bm=new THREE.Mesh(new THREE.BoxGeometry(2*hw+FW,FW,FD).translate(0,-hh,zc),t.material.clone());bm.userData.base=t.userData.tubeBase.clone();t.add(bm);d.bottoms.push(bm);widenFrame(d,t,bm,hw,hh,FW)}};
 for(const [k,f] of Object.entries(make))yield* buildOne(k,f);
 // a dark plate just behind the leaf so no light shows through the gap round the door
 const plate=d=>{const b=new THREE.Mesh(d.tall?new THREE.PlaneGeometry(W-.004,H+DH-.004):new THREE.PlaneGeometry(W+.08,H+.045),new THREE.MeshBasicMaterial({color:0x010201,side:THREE.DoubleSide}));b.position.z=-.022;d.g.add(b)};
 for(const d of Object.values(built))plate(d);let REL=false;
 // the hover glow: a bright outline round the door when you look at it, white or rainbow so it stands apart from the green
 const hov=new THREE.Group();hov.rotation.y=-Math.PI/2;hov.position.set(0,.989+DH/2,.38);D.add(hov);const hw=W/2-.013,hh=(H+DH)/2-.013,e=.009;
 const hgeo=mergeGeometries([new THREE.BoxGeometry(2*hw+e,e,e).translate(0,hh,.034),new THREE.BoxGeometry(2*hw+e,e,e).translate(0,-hh,.034),new THREE.BoxGeometry(e,2*hh,e).translate(hw,0,.034),new THREE.BoxGeometry(e,2*hh,e).translate(-hw,0,.034)]);
 const white=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
 const rainbow=new THREE.ShaderMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,uniforms:{uT:{value:0},uA:{value:0}},
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float uT,uA;varying vec3 vP;vec3 hsv(float h){return clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.);}void main(){float h=fract(atan(vP.y*.39,vP.x)/6.2832+uT*.12);gl_FragColor=vec4(hsv(h)*2.2*uA,1.);}'});
 const hm=new THREE.Mesh(hgeo,white);hov.add(hm);hov.visible=false;let hoverOn=false,hoverA=0,hoverStyle='white';
 const ST=window.__STAIR;let ceilArt=null,openK=0,flow=null,voidMat=null,fitSpace=null,spaceU=null,artPick=0,stNeon=[];
 if(ST){const top=.989+H/2+DH,ol=ST.rise/ST.going,a=Math.atan(ol),theta=Math.PI/2-a,base=D.position.clone(),ca=Math.cos(a),sa=Math.sin(a),off=.04;
  // Slain 01:14: one movement on a hinge. The pivot sits directly above the leaf, on the line the leaf will rest along, so a single
  // turn carries the door from upright to flush under the sloping ceiling; the bottom edge only ever rises
  const yS=xx=>ST.ceil-(xx-ST.ceilX)*ol,C=new THREE.Vector2(base.x,yS(base.x)-off/ca),arm=C.y-top;
  const dir=new THREE.Vector3(ca,-sa,0),nrm=new THREE.Vector3(-sa,-ca,0),A1=new THREE.Vector3(C.x+arm*ca,C.y-arm*sa,ST.ut);
  window.__DOORPOSE=P=>{openK=P;window.__WXOPEN=P;if(!cur?.tall){D.rotation.set(0,0,0);D.position.copy(base);if(ceilArt){ceilArt.material.uniforms.uA.value=0;ceilArt.userData.back.material.opacity=0}fitSpace?.(-1);return false}
   const k=P*P*(3-2*P),f=theta*k,c=Math.cos(f),s=Math.sin(f),bx=base.x-C.x,by=-C.y;
   D.rotation.set(0,0,f);D.position.set(C.x+c*bx-s*by,C.y+s*bx+c*by,base.z);
   if(ceilArt){ceilArt.material.uniforms.uA.value=sm(.7,1,P);ceilArt.userData.back.material.opacity=sm(.6,.95,P)}fitSpace?.(P);return true};
  // one flowing design from the door's cogs to the basement: a constellation that drifts down the slope, and the strands
  const L0=H+DH,sx1=ST.x0+ST.going*ST.n,LT=(sx1-A1.x)/ca,len=LT-L0,res=5,cw=Math.round(256*res/2),chh=Math.round(256*len/W*res/2);
  const [c,x]=canvas(cw,chh),sc=cw/256,Hh=chh/sc;x.setTransform(sc,0,0,sc,0,0);x.lineCap='round';x.strokeStyle=G;
  seed=2026;const nodes=[];for(let yy=60;yy<Hh-50;yy+=150+rnd()*60)nodes.push([128+(rnd()-.5)*60,yy,14+rnd()*16]);
  for(const o of [-Hh,0,Hh])for(const [cx,cy,r] of nodes){x.save();x.translate(cx,cy+o);x.globalAlpha=.55;x.lineWidth=1.6;x.stroke(gearPath(r,Math.max(10,Math.round(TAU*r/6.6))));x.globalAlpha=.35;x.lineWidth=1;x.beginPath();x.arc(0,0,r*.6,0,TAU);x.stroke();x.globalAlpha=.6;
   const n=Math.max(7,Math.round(r*.55));for(let k=0;k<n;k++){x.save();x.rotate(k/n*TAU);drawGlyph(x,CHAKRA_SETS[(k+Math.round(cy))%CHAKRA_SETS.length],k+Math.round(cy),0,-r*.8,r*.34,G);x.restore()}x.restore()}
  const stars=[];for(let k=0;k<220;k++)stars.push([18+rnd()*220,rnd()*Hh]);
  x.globalAlpha=.22;x.lineWidth=.8;x.beginPath();for(const o of [-Hh,0,Hh])stars.forEach(([p,q],i)=>{let b=null,bd=1e9;stars.forEach(([p2,q2],j)=>{const dd=(p-p2)**2+(q-q2)**2;if(j!==i&&dd<bd){bd=dd;b=[p2,q2]}});if(b&&bd<4200){x.moveTo(p,q+o);x.lineTo(b[0],b[1]+o)}});x.stroke();
  for(const o of [-Hh,0,Hh])stars.forEach(([p,q],i)=>{x.globalAlpha=.75;drawGlyph(x,CHAKRA_SETS[i%CHAKRA_SETS.length],i*7,p,q+o,7+(i%3)*3,G)});
  yield;const tx=tex(c);tx.wrapT=THREE.RepeatWrapping;
  ceilArt=new THREE.Mesh(new THREE.PlaneGeometry(W,LT),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
   uniforms:{uT:{value:0},uA:{value:0},uMap:{value:tx},uLT:{value:LT},uL0:{value:L0},uLen:{value:len},uW:{value:W},uO:{value:Array.from({length:8},()=>new THREE.Vector4())},uN:{value:0},uSp:{value:.9}},
   vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform float uT,uA,uLT,uL0,uLen,uW,uSp;uniform int uN;uniform vec4 uO[8];uniform sampler2D uMap;varying vec2 vU;
    const vec3 G=vec3(.118,.918,.549);
    float path(vec4 o,float s,float k){float q=max(s-o.y,0.),A=o.w+(abs(o.x)-o.w)*exp(-q/1.6),ph=6.2832*q/2.6+o.z;
     float sway=.035*sin(1.6*s-uT*.7)*smoothstep(0.,1.,q);return mix(o.x,A*cos(ph-uT*.35),smoothstep(0.,1.4,q))+sway;}
    void main(){float s=(1.-vU.y)*uLT,u=(vU.x-.5)*uW;vec3 c=vec3(0.);
     // the strands: each leaves the edge of a cog on the door and winds into a braid that keeps turning as it runs down to the basement
     for(int i=0;i<8;i++){if(i>=uN)break;vec4 o=uO[i];float k=float(i);if(s<o.y-.002)continue;
      float p=path(o,s,k),dp=(path(o,s+.004,k)-path(o,s-.004,k))/.008,d=abs(u-p)/sqrt(1.+dp*dp);
      float on=smoothstep(o.y-.002,o.y+.05,s)*(1.-smoothstep(uLT-.35,uLT,s));
      float pulse=pow(.5+.5*sin((s-uT*.7)*1.6+k*1.9),18.);
      c+=G*on*((1.-smoothstep(.001,.0032,d))*(.42+1.1*pulse)+exp(-d*d/.00012)*(.035+.22*pulse));}
     // the spine carries on from the last cog on the door, dashes running downhill
     if(s>uSp){float sw=.035*sin(1.6*s-uT*.7)*smoothstep(uSp,uSp+1.,s),d=abs(u-sw),dash=step(.45,fract(s*5.-uT*1.6));c+=G*(1.-smoothstep(.0008,.0025,d))*dash*.5*smoothstep(uSp,uSp+.1,s)*(1.-smoothstep(uLT-.35,uLT,s));}
     // Slain 09:44: no loose edges. Two neon lines run the whole way down both long edges, over the door's sides and on to the end, and one closes the end
     gl_FragColor=vec4(c*uA,1.);}`}));
  ceilArt.matrixAutoUpdate=false;const mid=A1.clone().addScaledVector(dir,LT/2).addScaledVector(nrm,.026);
  ceilArt.matrix.makeBasis(new THREE.Vector3(0,0,1),dir.clone().negate(),nrm).setPosition(mid);ceilArt.frustumCulled=false;
  const back=new THREE.Mesh(new THREE.PlaneGeometry(W,len),new THREE.MeshBasicMaterial({color:0x010402,transparent:true,opacity:0,depthWrite:false}));back.matrixAutoUpdate=false;
  back.matrix.makeBasis(new THREE.Vector3(0,0,1),dir.clone().negate(),nrm).setPosition(A1.clone().addScaledVector(dir,L0+len/2).addScaledVector(nrm,.012));back.renderOrder=-1;ceilArt.userData.back=back;
  // Slain 01:31: past the doorway the stairwell opens into black space. The wood of the walls burns back along a ragged green edge a little way
  // down, the ceiling and the back of the doorway are void from the start, and stars sit at three depths behind every surface so they slide as you move
  {const pe=ST.hw-.002,Un=ST.x0+ST.going*ST.n,At=-ST.rise*ST.n,X0=1.032,yc=xx=>ST.ceil-(xx-ST.ceilX)*ol,GN=Math.max(...Object.values(GLY.meta.sets).map(q=>q.start+q.count)),vm=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uCeil:{value:0},uAtlas:{value:atlasTex()},uAC:{value:new THREE.Vector2(GLY.meta.cell/GLY.img.width,GLY.meta.cell/GLY.img.height)},uACols:{value:GLY.meta.cols},uAN:{value:GN},uDir:{value:dir.clone()},uO:{value:A1.clone()}},
   vertexShader:'attribute float wood,ceil;varying vec3 vP;varying float vW,vC;void main(){vW=wood;vC=ceil;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:`uniform float uT,uACols,uAN;uniform sampler2D uAtlas;uniform vec2 uAC;uniform vec3 uDir,uO;varying vec3 vP;varying float vW,vC;
    float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h1(vec3(i,1.)),b=h1(vec3(i+vec2(1,0),1.)),c=h1(vec3(i+vec2(0,1),1.)),d=h1(vec3(i+1.,1.));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
    float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p*=2.03;a*=.5;}return s;}
    void main(){vec3 c=vec3(.0015,.0025,.0022);
     // the burn line: wood below it stays (the fragment is dropped so 4.0's panelling shows), void beyond it, a thin live green edge between
     if(vW>.5){float e=vP.x-1.2;   // Slain 11:11: a straight neon border at x 1.2, top to bottom, meeting the floor neon and the ceiling edge (it was a ragged tear)if(e<0.)discard;
      vec3 ec=floor(vP*90.);float rim=exp(-e*e/.00012),ember=step(.97,h1(ec))*smoothstep(.3,.05,length(fract(vP*90.)-.5))*exp(-e/.05)*(.5+.5*sin(uT*3.+h1(ec)*30.));c+=vec3(.12,.92,.55)*rim*1.4;}
     // Slain 03:52: stars sit on seven sheets set back behind every surface, 0.5 m to 24 m deep, so they slide past one another as you move,
     // the same from any angle. Each sheet is a fixed field of points (no slicing through cells, so nothing pops), each star kept at least a pixel wide
     vec3 V=normalize(vP-cameraPosition),N=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(N,V)>0.)N=-N;
     vec3 T=normalize(cross(N,abs(N.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),B=cross(N,T);float cosv=max(dot(V,-N),.06);
     for(int k=0;k<7;k++){float fk=float(k),dk=.5*pow(1.9,fk);vec3 P=vP+V*(dk/cosv);vec2 uv=vec2(dot(P,T),dot(P,B));float cell=.2*(1.+dk*.16);
      vec2 g=uv/cell,ci=floor(g),f=fract(g)-.5;float h=h1(vec3(ci,fk*7.1+.5));
      if(h>.6){vec2 o=(vec2(h1(vec3(ci,fk+3.3)),h1(vec3(ci,fk+5.7)))-.5)*.44;float d=length(f-o)*cell,px=length(fwidth(uv))*.6,r=.005*(1.+dk*.1),w=min(max(r,px),.05*cell),e=(r*r)/(w*w),win=smoothstep(.5,.36,max(abs(f.x),abs(f.y)));
       float b=pow((h-.6)/.4,2.5)*e*(.85+.15*sin(uT*(.25+h*.5)+h*90.));vec3 col=mix(vec3(.82,.9,1.),vec3(.35,1.,.7),step(.92,h));col=mix(col,vec3(1.,.82,.62),step(.975,h)*.7);
       c+=col*b*win*(exp(-d*d/(w*w))*2.4+exp(-d/(w*3.))*.07)/(1.+dk*.04);}}
     // far nebula, drifting very slowly: green and a little violet
     {vec3 P=vP+V*(32./cosv);vec2 uv=vec2(dot(P,T),dot(P,B))*.05;float n=fbm(uv+vec2(uT*.004,0.)),m=fbm(uv*2.3+n*1.7-uT*.003);
      c+=(vec3(.004,.03,.022)*smoothstep(.45,.9,n)+vec3(.016,.007,.028)*smoothstep(.6,.95,m))*smoothstep(.06,.4,cosv);}
     gl_FragColor=vec4(c,1.);}`});
   yield;const parts=[];const sh=(pts,z)=>{const s=new THREE.Shape();pts.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));const g=new THREE.ShapeGeometry(s).translate(0,0,z).toNonIndexed();g.deleteAttribute('normal');g.deleteAttribute('uv');g.setAttribute('wood',new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(1),1));g.setAttribute('ceil',new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(0),1));parts.push(g)};
   for(const s of [-1,1])sh([[X0,-.35],[ST.x0,-.35],[Un,At-.35],[Un,yc(Un)+.14],[X0,yc(X0)+.14]],ST.ut+s*pe);
   const q4=(a,b,c2,d2,cl=0)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([a,b,c2,a,c2,d2].flat(),3));g.setAttribute('wood',new THREE.Float32BufferAttribute([0,0,0,0,0,0],1));g.setAttribute('ceil',new THREE.Float32BufferAttribute(new Array(6).fill(cl),1));parts.push(g)};
   const cy=xx=>yc(xx)-.008/ca;q4([X0,cy(X0),ST.ut-pe],[X0,cy(X0),ST.ut+pe],[Un,cy(Un),ST.ut+pe],[Un,cy(Un),ST.ut-pe],1);

   // stringers (Slain 09:44: "fit around the wooden stairs perfect"): each side's board is cut to the steps, its top exactly the treads' and risers' outline,
   // and the neon line follows that outline step by step, from the landing at the door down to the basement floor
   {const sm=lit({color:0x1a120c,roughness:1,metalness:0,envMapIntensity:0}),ln=new THREE.MeshBasicMaterial({color:new THREE.Color(0x1eea8c).multiplyScalar(1.6),vertexColors:true,toneMapped:false}),g=ST.going,r=ST.rise,n=ST.n,x0=ST.x0;
    const prof=[[1.035,0],[1.5,0],[1.5,.012],[x0,.012]];for(let k=1;k<=n;k++){prof.push([x0+g*(k-1),-r*k]);prof.push([x0+g*k,-r*k])}
    // Slain 10:47: the line starts where the wall's burn edge meets the floor (it fades in from 1.22 to 1.36 m), not at the door frame, and climbs the
    // landing block's 1.2 cm lip so it no longer hides under it at the first step
    const lprof=[[1.2,0],[1.5,0],[1.5,.012],[x0,.012]];for(let k=1;k<=n;k++){lprof.push([x0+g*(k-1),-r*k]);lprof.push([x0+g*k,-r*k])}
    const sh=new THREE.Shape();sh.moveTo(1.035,-.3);prof.forEach(([a,b])=>sh.lineTo(a,b));sh.lineTo(Un,At-.35);sh.lineTo(x0,-.35);sh.closePath();
    const ln2=[],lcol=(gm,v)=>{gm.setAttribute('color',new THREE.Float32BufferAttribute(new Array(gm.attributes.position.count).fill(0).flatMap(()=>[v,v,v]),3));return gm};
    for(let k=0;k+1<lprof.length;k++){const [a,b]=lprof[k],[c2,e2]=lprof[k+1],L=Math.hypot(c2-a,e2-b);if(L<1e-4)continue;const ang=Math.atan2(e2-b,c2-a);
     if(k===0&&false){const N=28;for(let j=0;j<N;j++){const t0=j/N,t1=(j+1)/N,xa=a+(c2-a)*t0,xb=a+(c2-a)*t1,v=(q=>q*q*(3-2*q))(Math.min(1,Math.max(0,((xa+xb)/2-1.22)/.14)));if(v<.004)continue;ln2.push(lcol(new THREE.BoxGeometry(xb-xa+.0004,.006,.006).translate((xa+xb)/2,b+.003,0),v))}continue}
     ln2.push(lcol(new THREE.BoxGeometry(L+.006,.006,.006).rotateZ(ang).translate((a+c2)/2,(b+e2)/2+.003,0),1))}
    const lg=mergeGeometries(ln2);
    for(const s of [-1,1]){const zz=ST.ut+s*(ST.hw-.004);const b=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:.02,bevelEnabled:false}).translate(0,0,s>0?-.02:0),sm);b.position.z=zz;stNeon.push(b);   // Slain 11:40: in the wooden stairwell the treads meet 4.0's own walls; the stringer boards sat flush with the treads and flickered, so they go with the neon
     const l=new THREE.Mesh(lg,ln);l.position.z=zz-s*.006;stNeon.push(l)}}
   yield;const void_=new THREE.Mesh(mergeGeometries(parts),vm);void_.material.side=THREE.DoubleSide;void_.frustumCulled=false;voidMat=vm;
   // Slain 10:44/10:45: the open door and the ceiling are one space. A single plane runs the whole ceiling, wall to wall and from the doorway to the
   // basement, just under the door as it lies open; over the last part of the swing it takes the door's place, so there is no line where the door ends.
   // It looks up into one of three works of ordered glyph geometry set in real depth (sheets behind the ceiling, seen along the view ray), the same
   // stars as the walls among them. Its glowing edges are its real edges: the corners with the walls, the doorway, and the end over the basement,
   // where a short face now climbs to the basement ceiling so the stair ceiling no longer hangs in the air
   {const U={uT:{value:0},uP:{value:0},uArt:{value:0},uAtlas:{value:atlasTex()},uAC:{value:vm.uniforms.uAC.value},uACols:{value:GLY.meta.cols},uAN:{value:vm.uniforms.uAN.value},
     uPE:{value:pe},uS0:{value:0},uSE:{value:1},uL0:{value:L0},uMap:{value:null},uRes:{value:new THREE.Vector2(1,1)},uMar:{value:.345},uGrain:{value:0},uHal:{value:0},uWeave:{value:0},uFlick:{value:0},uMs:{value:.6},uMr:{value:.3},uO:{value:new THREE.Vector3()},uDir:{value:dir.clone()},uNrm:{value:nrm.clone()}};spaceU=U;
    const space=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,toneMapped:false,
     vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
     fragmentShader:`uniform float uT,uP,uArt,uACols,uAN,uPE,uS0,uSE,uL0,uMs,uMr,uGrain,uHal,uWeave,uFlick,uMar;uniform vec2 uRes;uniform sampler2D uMap;uniform sampler2D uAtlas;uniform vec2 uAC;uniform vec3 uO,uDir,uNrm;varying vec3 vP;
const vec3 G=vec3(.118,.918,.549);const float TAU=6.2831853;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float sm2(float a,float b,float v){return smoothstep(a,b,v);}
float ln(float d,float w){return exp(-d*d/(w*w));}
// one glyph from the atlas; lp in 0..1 across its cell, gradients for clean mips at every scale
vec3 V;float cosv;
// 0. Door depth: Slain 11:08, the ceiling is a bigger window into the door's own cipher space. The door draws what lies behind its face into a
// picture of the whole screen each frame; the ceiling shows the same picture with the same film treatment, so door and ceiling are one view
float fh1(float n){return fract(sin(n)*43758.5453);}float fh2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 portal(){float fr=floor(uT*24.);vec2 px=1./uRes;
 vec2 st=gl_FragCoord.xy*px+uWeave*px*vec2(sin(uT*13.1)*.8+sin(uT*3.7)*.6,cos(uT*11.3)*.7+(fh1(fr)-.5)*.8)*1.6;
 vec3 c=texture2D(uMap,st).rgb,hal=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*.5236;vec2 o=vec2(cos(a),sin(a));
  vec3 s1=texture2D(uMap,st+o*px*5.).rgb,s2=texture2D(uMap,st+o*px*12.).rgb;hal+=max(s1-.45,0.)*.6+max(s2-.45,0.)*.4;}
 float hl=dot(hal/12.,vec3(.3,.6,.1));c+=vec3(1.,.28,.12)*hl*uHal*1.6;c*=1.+uFlick*.09*(fh1(fr*1.7)*2.-1.);
 float lum=dot(c,vec3(.3,.6,.1));c+=(fh2(gl_FragCoord.xy+fr*vec2(17.,31.))-.5)*uGrain*.14*(.35+.65*smoothstep(0.,.6,lum));return max(c,0.);}
void main(){V=normalize(vP-cameraPosition);cosv=max(dot(V,-uNrm),.06);
 /* Slain 16:18: from inside the carriage this window into the door's depth showed through the train's side windows. Seen from the carriage it may only show through the doorway: the ray to it must cross the doorway's plane (x .97) inside the opening */
 if(cameraPosition.x<.97){float t=(.97-cameraPosition.x)/max(vP.x-cameraPosition.x,1e-4);vec3 q=cameraPosition+(vP-cameraPosition)*t;if(abs(q.z-uO.z)>.42||q.y>2.2||q.y<-.05)discard;}
 vec3 c=vec3(.0015,.0025,.0022);float s0=dot(vP-uO,uDir);
 c=portal();c=mix(c,vec3(.004,.006,.005),step(uMar,abs(vP.z-uO.z)));   // the door's dark margin inside its tube, carried on
// the edges: corner seams where the ceiling meets the walls, a line where it meets the doorway, a line where it ends over the basement
float u0=vP.z-uO.z,ds=min(min(uPE-abs(u0),s0-uS0),uSE-s0),seam=(1.-smoothstep(.004,.007,ds))*1.3+exp(-ds*ds/.0003)*.2;
 
 // the door is never covered: the ceiling starts 4 cm up its lower edge, where both show the same picture
 float a=step(uL0-.07,s0);
 #ifdef FOOT
 a=smoothstep(.05,.4,uP);   // the door's own patch of ceiling, above it: the window opens there as the door lifts away
 #endif
 gl_FragColor=vec4(c,a);}
`}));
    space.matrixAutoUpdate=false;space.frustumCulled=false;space.renderOrder=10;space.visible=false;
    // Slain 11:20: a wooden stairwell. The walls and ceiling are the train's own panelling and the only magic is a window in the ceiling, exactly the
    // door's width, that carries the door's depth on down to the basement; its neon is its own edge and lines up with the door's (the door's tubes now
    // sit on the leaf's edge). Beside and above the window the ceiling is wood, flush with it. "Void" keeps the black-space walls with the same window.
    // Slain 11:22: the ceiling sits under the door over the door's length, then rises to the stair ceiling line, so it ends exactly on the basement
    // doorway's lintel (the lintel's underside is the stair ceiling line at the foot of the stairs)
    const side=new THREE.Mesh(new THREE.BufferGeometry(),vm);side.frustumCulled=false;side.visible=false;D.parent.add(side);
    const foot=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.ShaderMaterial({uniforms:U,defines:{FOOT:1},transparent:true,depthWrite:false,toneMapped:false,vertexShader:space.material.vertexShader,fragmentShader:space.material.fragmentShader}));foot.frustumCulled=false;foot.visible=false;foot.renderOrder=9;
    const offs=new Map();let placed=-1,placedWood=null;
    const grid=(rects,offAt,uvW)=>{const P=[],N=[],UV=[],UV2=[];const pt=(ss,u)=>A1.clone().addScaledVector(dir,ss).addScaledVector(nrm,offAt(ss)).add(new THREE.Vector3(0,0,u));
     for(const [u0,u1,sA,sB] of rects){const n=Math.max(1,Math.ceil((sB-sA)/.08));for(let i=0;i<n;i++){const a=sA+(sB-sA)*i/n,b=sA+(sB-sA)*(i+1)/n;
      for(const [ss,u] of [[a,u0],[b,u1],[a,u1],[a,u0],[b,u0],[b,u1]]){const q=pt(ss,u);P.push(q.x,q.y,q.z);N.push(nrm.x,nrm.y,nrm.z);UV.push(u*uvW,ss*uvW);UV2.push(u,ss)}}}
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));
     g.setAttribute('pl',new THREE.Float32BufferAttribute(UV2,2));const c0=new Array(P.length/3).fill(0);g.setAttribute('wood',new THREE.Float32BufferAttribute(c0,1));g.setAttribute('ceil',new THREE.Float32BufferAttribute(c0,1));g.computeBoundingSphere();return g};
    // Slain 11:33: the window's borders are the door's own neon tubes carried on: same material, same thickness, on the same line and at the same
    // depth as the door's side tubes when it lies open, then down the sides and across the end. The window and the wood stop at the tube's edges
    const rim=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial());rim.frustumCulled=false;rim.visible=false;
    // the basement doorway's lintel, deepened: a piece of the frame's own wood under it, as wide and as thick, down to the ceiling's end
    const lintel=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial());lintel.frustumCulled=false;lintel.visible=false;D.parent.add(lintel);
    let FM=null;const frameMat=()=>{if(FM!==null)return FM;FM=false;let root=D;while(root.parent)root=root.parent;const T=new THREE.Vector3(Un+.031,yc(Un),ST.ut+pe+.12),v=new THREE.Vector3(),bb=new THREE.Box3();
     root.traverse(m=>{if(FM||!m.isMesh||!m.material?.isMeshStandardMaterial||m.material.transparent)return;const g=m.geometry;if(!g?.attributes?.position)return;g.boundingBox||g.computeBoundingBox();bb.copy(g.boundingBox).applyMatrix4(m.matrixWorld).expandByScalar(.02);if(!bb.containsPoint(T))return;
      const P=g.attributes.position;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);if(v.distanceToSquared(T)<4e-5){FM=Array.isArray(m.material)?m.material[0]:m.material;break}}});return FM};
    const place=R=>{const te=R.te,tw=R.tw,off=R.td-te/4,hwE=W/2-tw/2-.001,wood=window.__STWOOD!==false,Wd=hwE-tw/2,sTop=(X0-A1.x+sa*off)/ca,sE=(Un-.004-A1.x+sa*off)/ca,
      // Slain 12:08: one flat plane from the doorway to the basement, parallel to the open door, so the borders run dead straight. It ends 4 mm short of
      // the basement lintel's back; the lintel is deepened below (same wood as the frame) to meet the end fin's lower face
      offAt=()=>off,O=A1.clone().addScaledVector(nrm,off),k=window.__SHELLK||1;
     space.geometry.dispose();space.geometry=grid([[-Wd,Wd,0,sE]],offAt,1);space.matrix.identity();spacePts.length=0;for(let i=0;i<=16;i++)for(const zz of [-Wd,0,Wd])spacePts.push(O.clone().addScaledVector(dir,sE*i/16).add(new THREE.Vector3(0,0,zz)));   /* where the picture is seen on the ceiling, for the draw test (spaceView) */
     {const yEnd=A1.y+dir.y*sE+nrm.y*(off+te*.75),Ie=yc(Un),h=Ie-yEnd+.015,fm=frameMat();lintel.visible=h>.004&&!!fm;if(lintel.visible){lintel.material=fm;
       const g=new THREE.BoxGeometry(.034,h,2*pe+.24),P=g.attributes.position,UVa=g.attributes.uv;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);UVa.setXY(i,(Math.abs(y)>h/2-1e-4?x:y)*1.6,z*1.6)}
       g.translate(Un+.014,Ie-h/2,ST.ut);lintel.geometry.dispose();lintel.geometry=g}}
     U.uO.value.copy(O);U.uS0.value=0;U.uSE.value=sE;U.uPE.value=Wd;U.uMar.value=(W-.07)/2;
     // the strands ride the same surface (their own plane hung below the rising end)
     {const g=grid([[-Wd,Wd,0,LT]],offAt,1),pl=g.attributes.pl,uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,pl.getX(i)/W+.5,1-pl.getY(i)/LT);
      for(let i=0;i<g.attributes.position.count;i++){const q=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i).addScaledVector(nrm,.003);g.attributes.position.setXYZ(i,q.x,q.y,q.z)}
      ceilArt.geometry.dispose();ceilArt.geometry=g;ceilArt.matrix.identity();ceilArt.renderOrder=11}
     foot.geometry.dispose();foot.geometry=grid([[-Wd,Wd,0,L0]],()=>-.004,1);
     const sp=pe+.012,so=hwE+tw/2;side.geometry.dispose();
     {const g1=grid([[-sp,-so,sTop,sE],[so,sp,sTop,sE],[-sp,sp,sTop,0]],offAt,k),P=[],N=[],UV=[],n=Math.ceil((sE-sTop)/.08);
      for(const sg of [-1,1])for(let i=0;i<n;i++){const a=sTop+(sE-sTop)*i/n,b=sTop+(sE-sTop)*(i+1)/n,q=(ss,o)=>A1.clone().addScaledVector(dir,ss).addScaledVector(nrm,o).add(new THREE.Vector3(0,0,sg*pe));
       const lo=ss=>-.04+.012,hi=ss=>Math.min(offAt(ss),-.04+.012);for(const [ss,f] of [[a,lo],[b,hi],[b,lo],[a,lo],[a,hi],[b,hi]]){const v=q(ss,f(ss));P.push(v.x,v.y,v.z);N.push(0,0,-sg);UV.push(ss*k,v.y*k)}}
      const g2=new THREE.BufferGeometry();g2.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g2.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g2.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));
      const c0=new Array(P.length/3).fill(0);g2.setAttribute('pl',new THREE.Float32BufferAttribute(new Array(P.length/3*2).fill(0),2));g2.setAttribute('wood',new THREE.Float32BufferAttribute(c0,1));g2.setAttribute('ceil',new THREE.Float32BufferAttribute(c0,1));
      const gs=[g1,g2];
      /* Dec 17 (Slain: "BIG GLITCH WALKING DOWN STAIRS", the star field over the stairs): with wooden walls the ceiling is wood from wall to wall. The window into the door's depth and its green border are not in the scene (voidSet, below); in their place the panelling runs on between the side strips from the open door's lower edge to the foot of the stairs, and a shallow wooden recess (a top and four edges) holds the open door, so nothing shows behind it while it swings */
      if(wood){const sD=L0+.004,up=-.004,P3=[],N3=[],UV3=[],q3=(ss,u,o)=>A1.clone().addScaledVector(dir,ss).addScaledVector(nrm,o).add(new THREE.Vector3(0,0,u)),
        quad=(a,b,c,d,nn,uvf)=>{for(const v of [a,b,c,a,c,d]){P3.push(v.x,v.y,v.z);N3.push(nn.x,nn.y,nn.z);const t=uvf(v);UV3.push(t[0]*k,t[1]*k)}};
       gs.push(grid([[-so,so,sD,sE]],offAt,k),grid([[-so,so,0,sD]],()=>up,k));
       for(const [ss,nn] of [[0,dir],[sD,dir.clone().negate()]])quad(q3(ss,-so,up),q3(ss,so,up),q3(ss,so,off),q3(ss,-so,off),nn,v=>[v.z-ST.ut,v.y]);
       for(const sg of [-1,1])quad(q3(0,sg*so,up),q3(sD,sg*so,up),q3(sD,sg*so,off),q3(0,sg*so,off),new THREE.Vector3(0,0,-sg),v=>[v.x,v.y]);
       const g3=new THREE.BufferGeometry(),n3=P3.length/3,c3=new Array(n3).fill(0);g3.setAttribute('position',new THREE.Float32BufferAttribute(P3,3));g3.setAttribute('normal',new THREE.Float32BufferAttribute(N3,3));g3.setAttribute('uv',new THREE.Float32BufferAttribute(UV3,2));
       g3.setAttribute('pl',new THREE.Float32BufferAttribute(new Array(n3*2).fill(0),2));g3.setAttribute('wood',new THREE.Float32BufferAttribute(c3,1));g3.setAttribute('ceil',new THREE.Float32BufferAttribute(c3,1));gs.push(g3)}
      side.geometry=mergeGeometries(gs)}
     {const parts=[],pt=(ss,u)=>A1.clone().addScaledVector(dir,ss).addScaledVector(nrm,offAt(ss)+te/4).add(new THREE.Vector3(0,0,u)),Zv=new THREE.Vector3(0,0,1),M=new THREE.Matrix4();
      const bar=(a,b)=>{const d=b.clone().sub(a),L=d.length();d.normalize();const x=Math.abs(d.z)>.9?dir.clone():Zv.clone(),z=x.clone().cross(d).normalize();
       M.makeBasis(x,d,z).setPosition(a.clone().add(b).multiplyScalar(.5));parts.push(new THREE.BoxGeometry(tw,L+tw,te).applyMatrix4(M))};
      const s1=L0-.12,n=Math.max(2,Math.ceil((sE-s1)/.08));for(const u of [-hwE,hwE])for(let i=0;i<n;i++){const a=s1+(sE-tw/2-s1)*i/n,b=s1+(sE-tw/2-s1)*(i+1)/n;bar(pt(a,u),pt(b,u))}
      bar(pt(sE-tw/2,-hwE),pt(sE-tw/2,hwE));rim.geometry.dispose();rim.geometry=mergeGeometries(parts)}
     side.material=wood&&window.__SHELLMAT?window.__SHELLMAT:vm;void_.visible=!wood;for(const l of stNeon)l.visible=!wood;ceilArt.visible=false;placed=R;placedWood=wood};   // Slain 11:33: no strands or dashed spine in this build
    // how far the open door reaches below the ceiling line, measured once per door style in its open pose
    const reach=()=>{const k=cur.g.uuid;if(offs.has(k))return offs.get(k);const r0=D.rotation.z,p0=D.position.clone(),f=theta,c=Math.cos(f),s2=Math.sin(f),bx=base.x-C.x,by=-C.y;
     D.rotation.set(0,0,f);D.position.set(C.x+c*bx-s2*by,C.y+s2*bx+c*by,base.z);D.updateMatrixWorld(true);let m=0;const v=new THREE.Vector3();
     cur.g.traverse(o=>{if(!o.isMesh||!o.visible)return;const g=o.geometry;g.boundingBox||g.computeBoundingBox();const b=g.boundingBox;
      for(let i=0;i<8;i++){v.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(o.matrixWorld);const t=v.sub(A1).dot(nrm);if(t>m&&t<.3)m=t}});
     let td=null,te=.008;const t0=cur.tubes?.[0];if(t0){const g=t0.geometry;g.boundingBox||g.computeBoundingBox();const b=g.boundingBox;te=b.max.z-b.min.z;td=b.getCenter(new THREE.Vector3()).applyMatrix4(t0.matrixWorld).sub(A1).dot(nrm)}
     D.rotation.set(0,0,r0);D.position.copy(p0);D.updateMatrixWorld(true);const off=Math.min(.2,Math.max(.03,m+.006)),R={off,td:td??off-.01,te,tw:.003};offs.set(k,R);return R};
    spaceView=cam=>openK>.02&&space.visible&&!!space.parent&&spacePts.length>0&&pointsSeen(spacePts,space,cam);
    /* Dec 17: the black-space stairwell (star walls, its stringer boards and green lines, the ceiling window into the door's depth with its green border, the strands) is one set, and it is in the scene only while the level says "void". With "wood" (levels.json, and the default) none of it is in the scene at any time, open or closed, so no order of start-up, warm-up, opening or closing can show it; before, each piece was only hidden and shown, and the ceiling window was shown with the wooden walls too */
    const VOID=[void_,space,foot,rim,ceilArt,...stNeon],VP=D.parent,voidSet=on=>{for(const o of VOID){if(on){if(o.parent!==VP)VP.add(o)}else if(o.parent)o.parent.remove(o)}};
    window.__STAIRPARTS={void_,space,foot,rim,side,lintel,neon:stNeon,ceilArt,back:ceilArt.userData.back};   // read by tests/stairs-closed.test.mjs
    window.__STAIRWALLS=()=>({void:void_.visible&&!!void_.parent,neon:stNeon.map(l=>l.visible&&!!l.parent),window:space.visible&&!!space.parent,inScene:VOID.filter(o=>o.parent).length,mat:side.material===window.__SHELLMAT?'shell':side.material===vm?'void':'other',side:side.visible});   // read by tests/phone-stair-walls.test.mjs
    fitSpace=P=>{const wd=window.__STWOOD!==false,on=P>=0&&!!cur?.tall;voidSet(!wd);side.visible=on;space.visible=foot.visible=rim.visible=on&&!wd;void_.visible=!wd;for(const l of stNeon)l.visible=!wd;if(!on){lintel.visible=false;return}const off=reach();if(cur.tubes?.[0])rim.material=cur.tubes[0].material;if(off!==placed||placedWood!==wd||side.material!==(wd&&window.__SHELLMAT?window.__SHELLMAT:vm))place(off);U.uP.value=P};voidSet(window.__STWOOD===false)}}
  // Slain 01:47: cut whatever of 4.0 sits in the door's swing or over the open door. Every triangle of the train's meshes is clipped against the
  // block behind the doorway (x 1.032-1.76, above the landing, between the stair walls); the parts inside are dropped. That takes out the carriage's
  // ceiling cove and ledge over the stair head and the bent wall rail at the top step (Slain: "we don't need these rails")
  {const b={x0:1.032,x1:1.76,y0:.05,z0:ST.ut-.449,z1:ST.ut+.449};let root=D;while(root.parent)root=root.parent;const skip=new Set();D.traverse(o=>skip.add(o));
   const W=new THREE.Vector3();let cut=0;
   {const ms=[];root.traverse(o=>ms.push(o));let tY=performance.now();for(const m0 of ms){if(performance.now()-tY>4){yield;tY=performance.now()}yield* (function*(m){if(!m.isMesh||m.isInstancedMesh||skip.has(m)||m===ceilArt||m.material?.isShaderMaterial)return;const g=m.geometry;if(!g?.attributes?.position||g.groups.length>1)return;
    m.updateMatrixWorld(true);const bb=new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(m.matrixWorld);if(bb.max.x<b.x0||bb.min.x>b.x1||bb.max.z<b.z0||bb.min.z>b.z1||bb.max.y<b.y0)return;
    const G=g.index?g.toNonIndexed():g,names=Object.keys(G.attributes),A=names.map(n=>G.attributes[n]),sz=A.map(a=>a.itemSize),N=G.attributes.position.count,out=names.map(()=>[]);let changed=false;
    const vert=i=>{const v=[];A.forEach((a,k)=>{for(let c=0;c<sz[k];c++)v.push(a.array[i*sz[k]+c])});W.fromBufferAttribute(G.attributes.position,i).applyMatrix4(m.matrixWorld);v.w=[W.x,W.y,W.z];return v};
    const lerp=(p,q,t)=>{const v=p.map((x,i)=>x+(q[i]-x)*t);v.w=p.w.map((x,i)=>x+(q.w[i]-x)*t);return v};
    const clip=(poly,ax,val,keepLess)=>{const ins=v=>keepLess?v.w[ax]<val:v.w[ax]>=val,r=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],pi=ins(p),qi=ins(q);if(pi)r.push(p);if(pi!==qi)r.push(lerp(p,q,(val-p.w[ax])/(q.w[ax]-p.w[ax])))}return r};
    const emit=poly=>{for(let i=1;i+1<poly.length;i++)for(const v of [poly[0],poly[i],poly[i+1]]){let o=0;A.forEach((a,k)=>{for(let c=0;c<sz[k];c++)out[k].push(v[o++])})}};
    for(let t=0;t<N;t+=3){if(t%6000===0)yield;const P=[vert(t),vert(t+1),vert(t+2)],xs=P.map(v=>v.w[0]),ys=P.map(v=>v.w[1]),zs=P.map(v=>v.w[2]);
     if(Math.max(...xs)<=b.x0||Math.min(...xs)>=b.x1||Math.max(...zs)<=b.z0||Math.min(...zs)>=b.z1||Math.max(...ys)<=b.y0){emit(P);continue}
     changed=true;let R=P;emit(clip(R,2,b.z0,true));R=clip(R,2,b.z0,false);emit(clip(R,2,b.z1,false));R=clip(R,2,b.z1,true);
     emit(clip(R,0,b.x0,true));R=clip(R,0,b.x0,false);emit(clip(R,0,b.x1,false));R=clip(R,0,b.x1,true);emit(clip(R,1,b.y0,true))}
    if(!changed)return;const ng=new THREE.BufferGeometry();names.forEach((n,k)=>ng.setAttribute(n,new THREE.BufferAttribute(new (A[k].array.constructor)(out[k]),sz[k],A[k].normalized)));
    if(g.groups.length===1)ng.addGroup(0,out[0].length/sz[0],g.groups[0].materialIndex);ng.userData=g.userData;ng.name=g.name;ng.computeBoundingSphere();ng.computeBoundingBox();m.geometry=ng;cut++})(m0)}}
   window.__CUT=cut;
   // Slain 10:28: no reflections on the stairwell's own walls and ceiling. 4.0 builds the stairwell and basement shell as glossy panelling; a copy of
   // its material drops all specular light (lamps and surroundings) on the stair side of the basement wall, x < the foot of the stairs
   {const xe=ST.x0+ST.going*ST.n+.02;const ms2=[];root.traverse(o=>ms2.push(o));let tZ=performance.now();for(const m0 of ms2){if(performance.now()-tZ>4){yield;tZ=performance.now()}yield* (function*(m){if(!m.isMesh||skip.has(m)||!m.material?.isMeshStandardMaterial)return;const g=m.geometry;g.boundingBox||g.computeBoundingBox();
    const bb=g.boundingBox.clone().applyMatrix4(m.matrixWorld);if(bb.min.x<.98||bb.max.x<xe||bb.min.y>-1||bb.max.z<ST.ut-.5||bb.min.z>ST.ut+.5||m.material.metalness>.5)return;
    const o=m.material,c=o.clone(),ob=o.onBeforeCompile,ok=o.customProgramCacheKey?.bind(o);c.onBeforeCompile=(sh,r)=>{ob&&ob.call(c,sh,r);
     sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vStX,vStY,vStNy;').replace('#include <project_vertex>','#include <project_vertex>\nvStX=(modelMatrix*vec4(transformed,1.)).x;vStY=(modelMatrix*vec4(transformed,1.)).y;vStNy=normalize(mat3(modelMatrix)*objectNormal).y;');
     sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vStX,vStY,vStNy;').replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vStX<'+(xe-.025).toFixed(3)+'&&vStNy<-.5&&vStY>'+ST.ceil.toFixed(3)+'-(vStX-'+ST.ceilX.toFixed(3)+')*'+(ST.rise/ST.going).toFixed(5)+'-.03)discard;   // the stair ceiling: ours replaces it').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nif(vStX<'+xe.toFixed(3)+'){reflectedLight.directSpecular=vec3(0.);reflectedLight.indirectSpecular=vec3(0.);}')};
    c.customProgramCacheKey=()=>(ok?ok():'')+'|stMatte';m.material=c;window.__MATTE=(window.__MATTE||0)+1;
    // Slain 11:08: the back of the doorway, seen from the stairs, is part of the train: the band over the opening and the strips beside its posts
    // are cut from the same panelling (same material, its grain at the shell's own scale), so the void starts at the burn line and the ceiling
    if(!window.__DBACK){const P=g.attributes.position,UV=g.attributes.uv;let k=1;if(UV)for(let t=0;t+1<P.count;t++){const dp=Math.hypot(P.getX(t+1)-P.getX(t),P.getY(t+1)-P.getY(t),P.getZ(t+1)-P.getZ(t));if(dp>.2){k=Math.hypot(UV.getX(t+1)-UV.getX(t),UV.getY(t+1)-UV.getY(t))/dp;if(k>.01)break}}
     const pe=ST.hw-.002,X0=1.038,ol2=ST.rise/ST.going,yc=xx=>ST.ceil-(xx-ST.ceilX)*ol2,pos=[],uv=[],nr=[],q=(za,zb,y0,y1)=>{const z0=Math.min(za,zb),z1=Math.max(za,zb);for(const [z,y] of [[z0,y0],[z1,y1],[z1,y0],[z0,y0],[z0,y1],[z1,y1]]){pos.push(X0,y,z);uv.push(z*k,y*k);nr.push(1,0,0)}};
     q(ST.ut-pe,ST.ut+pe,2.166,yc(X0)+.25);for(const sg of [-1,1])q(ST.ut+sg*.41,ST.ut+sg*(pe+.01),-.02,2.2);
     // Slain 11:41: the underside of the doorway's header flickered (the stair-head cut leaves it open at x 1.032); a clean soffit closes it, facing down
     for(const [x,z] of [[.915,ST.ut-.414],[1.04,ST.ut-.414],[1.04,ST.ut+.414],[.915,ST.ut-.414],[1.04,ST.ut+.414],[.915,ST.ut+.414]]){pos.push(x,2.166,z);uv.push(x*k,z*k);nr.push(0,-1,0)}
     const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));bg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));bg.setAttribute('normal',new THREE.Float32BufferAttribute(nr,3));
     const c1=c.clone();c1.onBeforeCompile=c.onBeforeCompile;c1.customProgramCacheKey=c.customProgramCacheKey;c1.side=THREE.FrontSide;const bm=new THREE.Mesh(bg,c1);D.parent.add(bm);window.__DBACK=bm;
     const c2=c.clone();c2.onBeforeCompile=c.onBeforeCompile;c2.customProgramCacheKey=c.customProgramCacheKey;c2.side=THREE.DoubleSide;window.__SHELLMAT=c2;window.__SHELLK=k;if(openK>0)fitSpace?.(openK);/* Dec 17: a door opened before the panelling was found has its walls placed with the void material; place them again now */
     // Slain 12:18: the carriage's carpet stops at the door. A low wood threshold sits under the closed door (its foot is 8 mm up) and the landing
     // behind it is wood, flush with the landing block at the head of the stairs, cut from the stairs' own oak
     {const T=new THREE.Vector3(1.5,.012,ST.ut+ST.hw+.018),v=new THREE.Vector3(),bb=new THREE.Box3();let tm=null;
      root.traverse(o=>{if(tm||!o.isMesh||skip.has(o)||!o.material?.isMeshStandardMaterial)return;const g=o.geometry;if(!g?.attributes?.position)return;g.boundingBox||g.computeBoundingBox();bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld).expandByScalar(.02);if(!bb.containsPoint(T))return;
       const P=g.attributes.position;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);if(v.distanceToSquared(T)<4e-5){tm=o.material;break}}});
      if(tm){const box=(x0,x1,h,w)=>{const g=new THREE.BoxGeometry(x1-x0,h,w),P=g.attributes.position,UV=g.attributes.uv;for(let i=0;i<P.count;i++)UV.setXY(i,(P.getX(i)+(x0+x1)/2)*1.8,P.getZ(i)*1.8);return g.translate((x0+x1)/2,h/2,ST.ut)};
       const fl=new THREE.Mesh(mergeGeometries([box(.95,1.0,.007,.824),box(1.0,1.5,.012,2*(ST.hw-.002))]),tm);fl.receiveShadow=true;D.parent.add(fl);window.__LANDING=fl}}}})(m0)}}}
  // where the strands start: the outer edge of the big cog, then the outer edge of each cog that sits off the spine
  flow=d=>{const U=ceilArt.material.uniforms,ns=d?.g.userData.nodes||[];let n=0;const put=(uu,ss,am)=>{if(n<8)U.uO.value[n++].set(uu,ss,uu<0?Math.PI:0,am)};
   const m=ns.find(q=>q.main);if(m){put(m.r,m.s,.07);put(-m.r,m.s,.07);if(spaceU){spaceU.uMs.value=m.s;spaceU.uMr.value=m.r}}
   for(const q of ns.filter(q=>!q.main&&Math.abs(q.u)>.04).sort((p,q)=>p.s-q.s)){const e=q.u+Math.sign(q.u)*q.r;put(e,q.s,.035+.03*(n%3))}
   U.uN.value=n;U.uSp.value=ns.length?Math.max(...ns.filter(q=>Math.abs(q.u)<.04).map(q=>q.s+q.r)):.9}}
 let cur=null,T0=null;
 /* Dec 17: warm(), for a phone's start-up. Sends this file's textures to the graphics card a few at a time and starts every shader building, one piece per frame (next() waits one
    frame), while the door is still hidden, so the first time it is shown nothing is built or uploaded at once. A shader is built for the screen or for the door's own picture (its render target), whichever draws it */
 const WL=window.__wxWarmLog=[];
 /* shaders: one material at a time (a mesh at a time, a frame whenever that built a new shader or 8 ms have passed); compileAsync starts each building and, where the browser builds in the background (KHR_parallel_shader_compile), does not wait for it */
 const stepCompile=async(ren,cam,next,root,target,rt,tag)=>{const ms=[];root.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine||m.isSprite)ms.push(m)});const seen=new Set(),ps=[];let tf=performance.now();
  for(const m of ms){const mat=m.material;if(!mat||seen.has(mat))continue;seen.add(mat);const n0=ren.info.programs.length,prev=ren.getRenderTarget(),t1=performance.now();if(rt)ren.setRenderTarget(rt);const pr=ren.compileAsync(m,cam,target);if(rt)ren.setRenderTarget(prev);ps.push(pr);
   const made=ren.info.programs.length-n0;if(made>0)WL.push([tag,m.type+':'+(mat.type||'array'),made,Math.round(performance.now()-t1)]);if(made>0||performance.now()-tf>8){await next();tf=performance.now()}}
  await Promise.all(ps)};
 const sendTextures=async(ren,next,list,budget)=>{let b=0;for(const t of list){const pr=ren.properties.get(t);if(pr&&pr.__webglTexture)continue;const im=t.image;ren.initTexture(t);b+=im&&im.width?im.width*im.height*5.3:0;if(b>=budget){b=0;await next()}}};
 const doorObjs=()=>[...D.children.filter(o=>!leafBefore.has(o)),...(D.parent?D.parent.children.filter(o=>!parentBefore.has(o)):[]),...Object.values(pads).map(p=>p.g)];
 const warm=async(ren,cam,scene,next,budget=3e6,out=null)=>{
  await sendTextures(ren,next,MADE,budget);await next();
  for(const d of Object.values(built)){const ds=d.g.userData.deepScene;if(ds)await stepCompile(ren,cam,next,ds,ds,d.rt,'inner')}
  for(const o of doorObjs())await stepCompile(ren,cam,next,o,scene,out,'door')};
 /* prime(): the same for what only the opening door uses: the stairwell's walls, ceiling window and frame take other materials (the train's own panelling, the door's neon) the moment the door starts to open, so they are put in their open state once while the door is still hidden, their textures and shaders sent, and put back */
 const prime=async(ren,cam,scene,next,budget=3e6,out=null)=>{if(!fitSpace)return;const keep=cur;cur=Object.values(built)[0];if(!cur?.tall){cur=keep;return}const t1=performance.now();fitSpace(0);WL.push(['prime','place',0,Math.round(performance.now()-t1)]);
  const objs=doorObjs(),tl=new Set();for(const o of objs)o.traverse(m=>{for(const mt of [].concat(m.material||[]))for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap'])if(mt[k]&&mt[k].isTexture)tl.add(mt[k])});
  await sendTextures(ren,next,[...tl],budget);for(const o of objs)await stepCompile(ren,cam,next,o,scene,out,'prime');
  fitSpace(-1);cur=keep};
 return {chakra:CHAKRA,warm,prime,get rt(){return cur?.rt},get cur(){return cur},get spaceU(){return spaceU},get stairWalls(){return window.__STWOOD===false?'void':'wood'},set stairWalls(v){window.__STWOOD=v!=='void';fitSpace?.(openK)},openPad:(k,cb,open)=>openLockPad(k,cb,()=>{UNLOCK.t0=-1;UNLOCK.cb=open}),relock(){UNLOCK.k=0;UNLOCK.t0=null;UNLOCK.cb=null;UNLOCK.tEnd=null},playOpening(open){UNLOCK.k=0;UNLOCK.t0=-1;UNLOCK.cb=open;UNLOCK.tEnd=null},get unlocking(){return UNLOCK.t0!=null},hover(on){hoverOn=on},set hoverStyle(s){hoverStyle=s;hm.material=s==='rainbow'?rainbow:white},get hoverStyle(){return hoverStyle},names:Object.keys(make),
  /* Phone memory (lab/index.html, __DIET.door): release() takes the door style out of the scene and frees its pictures, its geometry and its own inner picture; 4.0's wooden door stands in its place, as before the
     first start. The painted canvases were already emptied after their first upload, so the pictures cannot simply be sent again: rebuild() paints the style afresh, in the same small steps as the first build
     (the caller then runs warm() and prime() and shows it). Materials are not disposed, so their shaders stay built and the second start builds none. Only textures this file made are freed (the glyph sheet is kept: it is shared). */
  get released(){return REL},
  release(){if(REL||UNLOCK.t0!=null&&UNLOCK.tEnd==null/* the opening is playing */)return false;this.show('');const made=new Set(MADE);for(const k of Object.keys(built)){const d=built[k],tx=new Set();
    const eat=o=>{o.geometry?.dispose?.();if(o.isInstancedMesh)o.dispose();for(const m of [].concat(o.material||[])){for(const v of Object.values(m))if(v&&v.isTexture)tx.add(v);if(m.uniforms)for(const u of Object.values(m.uniforms)){const v=u&&u.value;if(v&&v.isTexture)tx.add(v)}}};
    d.g.traverse(eat);d.g.userData.deepScene?.traverse(eat);D.remove(d.g);
    for(const t of tx){if(t===ATLAS_TEX||!made.has(t))continue;t.dispose();{const c=t.image;if(c&&c.getContext&&c.width>1)c.width=c.height=1}/* a canvas painted for a rebuild that was called off before its upload */let i=MADE.indexOf(t);if(i>=0)MADE.splice(i,1);i=FREE.indexOf(t);if(i>=0)FREE.splice(i,1)}
    d.rt?.dispose();delete built[k]}
   this.cells();REL=true;return true},
  *rebuild(){if(!REL)return;for(const [k,f] of Object.entries(make))yield* buildOne(k,f);for(const d of Object.values(built))plate(d);REL=false},
  /* the tinted glyph cells (96 px canvases, one per glyph and colour, about 19 MB once the door is painted) are only a cache for painting: emptied, each is made again when next drawn */
  /* painted canvases whose picture the graphics card has are emptied in the style's own update, which only runs near the door; this does it from outside */
  free(ren){freeUploaded(ren)},
  cells(){for(const k in GCELL){GCELL[k].width=GCELL[k].height=0;delete GCELL[k]}},
  show(n){cur=built[n]||null;flow?.(cur);const pk=padFor(n);pad=pads[pk]||null;for(const o of kpOrig)o.visible=!pad;for(const [k,p] of Object.entries(pads))p.g.visible=k===pk;for(const o of original)o.visible=!cur;for(const [k,d] of Object.entries(built))d.g.visible=k===n},
  update(t,cam,ren){if(UNLOCK.t0===-1)UNLOCK.t0=t;if(UNLOCK.t0!=null){UNLOCK.k=Math.min(1,(t-UNLOCK.t0)/2.8);if(UNLOCK.k>=.82&&UNLOCK.cb){const f=UNLOCK.cb;UNLOCK.cb=null;f()}if(UNLOCK.k>=1&&UNLOCK.tEnd==null)UNLOCK.tEnd=t}hoverA+=((hoverOn&&hoverStyle!=='off'?1:0)-hoverA)*.15;hov.visible=hoverA>.01;white.color.setScalar(2.4*hoverA);rainbow.uniforms.uA.value=hoverA;rainbow.uniforms.uT.value=t;HUM.target=0;cur?.update?.(t,cam,ren);cur?.widen?.(cam,ren);if(cur){for(const o of cur.tubes)o.material.color.copy(o.userData.tubeBase).multiplyScalar(CHAKRA.frame);const fb=(q=>q*q)(1-sm(.03,.8,openK));/* Slain 12:17: a long, eased fade over the swing, gone before the bar reaches the ceiling */for(const o of cur.bottoms){o.material.color.copy(o.userData.base).multiplyScalar(CHAKRA.frame*fb);o.visible=fb>.002}}T0??=t;if(ceilArt)ceilArt.material.uniforms.uT.value=t-T0+(window.__UTOFF||0);if(voidMat)voidMat.uniforms.uT.value=t-T0;if(spaceU)spaceU.uT.value=t-T0+(window.__UTOFF||0);if(spaceU&&cur?.face){const F=cur.face.material.uniforms,S=spaceU;S.uMap.value=cur.rt.texture;S.uRes.value.copy(F.res.value);S.uGrain.value=F.uGrain.value;S.uHal.value=F.uHal.value;S.uWeave.value=0;S.uFlick.value=F.uFlick.value;S.uT.value=F.uT.value;const lf=1-sm(.6,1,openK);F.uVig.value*=lf;F.uCA.value*=lf;F.uWeave.value*=lf/* Slain 12:06: the film weave rocked the depth while standing still; it lets go as the door opens */}HUM.apply();/* Dec 29: the keypad's screen is painted and sent to the graphics card (5 to 7 ms a time) only for someone near enough to read it, 15 times a second at most */if(pad&&(!LOD||!pad.at||UNLOCK.t0!=null||(padNear(pad.g,cam)&&t-pad.at>.066))){pad.at=t;pad.update(t,KP.light.color)}}};
}
