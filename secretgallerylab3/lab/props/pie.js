// Free Pie. Bake the cue once, on the first bite. No downloads, timers or
// continuously running generators. Each subsequent bite plays one short buffer.
function __pieSound(ac,out){
  if(!ac)return;
  const pie=__pieSound;
  if(!pie.clip){
    const sr=24000,n=Math.ceil(1.525*sr),buf=ac.createBuffer(2,n,sr);
    const l=buf.getChannelData(0),r=buf.getChannelData(1),tau=2*Math.PI;
    let seed=86161;
    function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
    const sine=new Float32Array(2049);
    for(let i=0;i<=2048;i++)sine[i]=Math.sin(i*tau/2048)
    // Short, filtered pressure bursts: from the rustle of crust to a
    // closed mouth. Damping and staggered contact points keep it organic.
    function puff(start,attack,decay,bottom,top,amp,side=0){
      const p=1-Math.exp(-tau*bottom/sr),q=1-Math.exp(-tau*top/sr);
      const a=Math.round(start*sr),b=Math.min(n,a+Math.ceil(6*decay*sr));
      const k=Math.exp(-1/(decay*sr)),rise=1/(attack*sr);
      let air=0,body=0,s=seed;const left=1-side,right=1+side;
      for(let i=a;i<b;i++){
        s^=s<<13;s^=s>>>17;s^=s<<5;
        const x=(s>>>0)/2147483648-1;air+=q*(x-air);body+=p*(x-body);
        const v=(air-body)*amp*Math.min(1,(i-a)*rise);
        l[i]+=v*left;r[i]+=v*right;amp*=k
      }
      seed=s
    }
    // A damped mode. Its pressure wave starts at zero and its pitch
    // slides towards the final frequency as an air cavity changes shape.
    function ring(start,f0,f1,bend,decay,amp,side=0,attack=.0005){
      const a=Math.round(start*sr),b=Math.min(n,a+Math.ceil(7*decay*sr));
      const base=2048*f1/sr,fall=Math.exp(-1/(bend*sr)),k=Math.exp(-1/(decay*sr));
      let d=2048*(f0-f1)/sr,phase=0;
      const rise=1/(attack*sr),left=1-side,right=1+side;
      for(let i=a;i<b;i++){
        const j=phase|0,p=sine[j]+(sine[j+1]-sine[j])*(phase-j);
        const v=p*amp*Math.min(1,(i-a)*rise);
        l[i]+=v*left;r[i]+=v*right;
        phase+=base+d;if(phase>=2048)phase-=2048;
        d*=fall;amp*=k
      }
    }
    function bite(t,amp,amount){
      puff(t,.019,.029,360,2300,.29*amp);
      ring(t+.027,255,119,.019,.036,.21*amp,0,.004);
      puff(t+.028,.003,.046,130,1140,.70*amp);
      // A few large fractures followed by a shower of finer flakes.
      for(let j=0;j<amount;j++){
        const f=rand(),u=rand(),a=amp*(.38+.82*f)*(1-.77*u);
        const when=t+.023+.127*u*u,pan=(rand()-.5)*.44;
        const hz=850+rand()*1780;
        puff(when,.00024,.0018+.005*f,hz*.52,4100+3200*f,.29*a,pan);
        ring(when,hz,hz*.83,.004,.0012+.002*f,.086*a,pan);
        if(j%3===0)puff(when+.0017,.00012,.0025,2900,9600,.155*a,-pan)
      }
      // The filling compresses just after the crust breaks.
      ring(t+.103,900,385,.006,.008,.124*amp);
      puff(t+.107,.005,.024,240,1850,.49*amp);
      ring(t+.128,375,735,.011,.014,.111*amp);
      ring(t+.152,630,1230,.004,.006,.059*amp);
      puff(t+.161,.003,.017,650,3550,.14*amp)
    }
    bite(0,1,27);bite(.248,.74,16);
    // A lip seal, the little upward intake, and the weight of the gulp.
    puff(.478,.021,.04,180,1100,.37);
    ring(.5,425,815,.02,.019,.111,0,.006);
    ring(.524,510,1005,.006,.006,.081);
    ring(.549,272,453,.013,.026,.159,0,.005);
    puff(.549,.002,.019,120,1800,.30);
    ring(.584,484,146,.034,.051,.273,0,.008);
    ring(.586,927,310,.028,.033,.109,0,.006);
    puff(.599,.015,.045,120,980,.49);
    ring(.646,232,94,.024,.046,.159,0,.005);
    ring(.671,370,654,.008,.012,.079);
    puff(.679,.003,.023,250,1800,.26);
    // A small glassy sixth, with a pair of offset, quieter overtones.
    function glint(t,f,g,s){
      ring(t,f*1.011,f,.005,.097,g,s,.003);
      ring(t,f*2.004,f*2.004,.003,.052,g*.28,-s,.002);
      ring(t,f*3.12,f*3.12,.003,.018,g*.17,s,.001);
      ring(t+.016,f*.997,f*.997,.003,.084,g*.17,-2*s,.012)
    }
    glint(.804,587.33,.088,-.12);glint(.936,987.77,.102,.12);
    // Soft-knee peak ceiling before the destination. Preserve the last
    // few milliseconds of silence for browsers that resample the cue.
    for(let i=0;i<n;i++){
      const gain=.74*Math.min(1,(n-1-i)/360);
      l[i]=l[i]*gain/Math.sqrt(1+3.8*l[i]*l[i]);
      r[i]=r[i]*gain/Math.sqrt(1+3.8*r[i]*r[i])
    }
    pie.clip=buf
  }
  const now=ac.currentTime;
  if(pie.last&&pie.last.src.context===ac){
    const old=pie.last;
    old.gain.gain.setTargetAtTime(0,now,.007);
    try{old.src.stop(now+.04)}catch{}
  }
  const src=ac.createBufferSource(),gain=ac.createGain();
  src.buffer=pie.clip;src.connect(gain);gain.connect(out||ac.destination);
  src.onended=()=>{src.disconnect();gain.disconnect();if(pie.last?.src===src)pie.last=null};
  pie.last={src,gain};src.start(now);return src
}
import * as T from 'three';
import {mergeGeometries} from '/calebslain.comv4/secretgallerylab3/vendor/utils/BufferGeometryUtils.js';
export function displayPie(cake){
 const root=new T.Group();root.name='The last slice';
 const table=new T.Group(),left=new T.Group(),plate=new T.Group();
 const brass=new T.MeshStandardMaterial({color:0xe2ac59,metalness:.75,roughness:.36,emissive:0x331c07});
 const wood=new T.MeshStandardMaterial({color:0x48211a,roughness:.54,emissive:0x100602});
 const foil=new T.MeshStandardMaterial({color:0x949585,roughness:.38,metalness:.68,side:T.DoubleSide,emissive:0x221e1a});
 const metal=new T.MeshStandardMaterial({color:0xede1b8,metalness:.62,roughness:.28,emissive:0x463529});
 const jam=new T.MeshStandardMaterial({color:0x730d13,roughness:.17,metalness:.04,emissive:0x210106});
 const crumb=new T.MeshStandardMaterial({color:0xe19c53,roughness:.84,emissive:0x391609});
 const bin=new Map();
 function add(g,m,parent,x=0,y=0,z=0){
   const obj=new T.Mesh(g,m);obj.position.set(x,y,z);parent.add(obj);return obj
 }
 function bake(p){
   bin.clear();
   for(const o of p.children){
     o.updateMatrix();
     const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
     g.applyMatrix4(o.matrix);g.deleteAttribute('uv');
     if(!bin.has(o.material))bin.set(o.material,[]);bin.get(o.material).push(g)
   }
   p.clear();for(const [m,gs] of bin)add(mergeGeometries(gs),m,p)
 }
 function ring(p,r,h,rad,m){add(new T.TorusGeometry(r,rad,7,76),m,p,0,h).rotation.x=Math.PI/2}
 // Carved walnut pedestal with a brass gallery rail.
 const turn=(p,points,m)=>add(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),64),m,p);
 turn(table,[[.001,-1.029],[.24,-1.029],[.24,-.99],[.19,-.98],[.16,-.95],[.09,-.925],[.05,-.83],[.046,-.25],[.09,-.135],[.26,-.072],[.294,-.062],[.307,-.04],[.304,-.012],[.285,0],[.001,0]],wood);
 for(const [r,h,w] of [[.24,-.996,.007],[.165,-.954,.005],[.055,-.83,.009],[.054,-.25,.007],[.286,-.062,.005],[.304,-.021,.005],[.281,0,.003],[.252,0,.0013]])ring(table,r,h,w,brass);
 for(let i=0;i<10;i++){let a=i*Math.PI/5;add(new T.CylinderGeometry(.003,.003,.53,5),brass,table,.048*Math.sin(a),-.534,.048*Math.cos(a))}
 const contact=document.createElement('canvas');contact.width=contact.height=96;
 const ctx=contact.getContext('2d'),halo=ctx.createRadialGradient(48,48,8,48,48,48);
 halo.addColorStop(0,'rgba(0,0,0,.92)');halo.addColorStop(.55,'rgba(0,0,0,.62)');halo.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=halo;ctx.fillRect(0,0,96,96);
 const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),depthWrite:false,transparent:true});
 for(const [width,y] of [[.92,-1.025],[.59,.001]])add(new T.PlaneGeometry(width,width),shade,root,0,y).rotation.x=-Math.PI/2;
 // Corrugated foil, rolled rim and the pressed circles beneath the pastry.
 turn(plate,[[.00001,.004],[.121,.004],[.153,.032],[.166,.033],[.166,.036],[.151,.036],[.119,.007],[.00001,.007]],foil);
 for(const a of [.046,.09,.114,.121])ring(plate,a,.007,.0008,foil);
 ring(plate,.164,.036,.0024,metal);
 for(let i=0;i<80;i++){
   const a=i*2*Math.PI/80;
   const crease=add(new T.CylinderGeometry(.0016,.0009,.039,4),foil,plate,.137*Math.sin(a),.02,.137*Math.cos(a));
   crease.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(Math.sin(a),.9,Math.cos(a)).normalize())
 }
 cake.position.y=.007;cake.rotation.y=Math.PI;
 cake.traverse(o=>{if(o.material){if(o.material.name.startsWith('Shortcrust'))o.material.color.multiplyScalar(.53);o.material.emissive.copy(o.material.color);o.material.emissiveIntensity=o.material.map ? .16 : .08;o.material.emissiveMap=o.material.map||null}});
 // Baked clusters of pastry and glossy cherry streaks in the empty tin.
 let state=4619;function rand(){state=state*16807%2147483647;return state/2147483647}
 for(const [a,r,len] of [[.14,.094,.84],[3.64,.073,1.32],[1.3,.033,.65],[4.12,.109,.62]]){
   for(let i=0;i<21;i++){
     let p=a+len*i/20,rr=r+rand()*.005,w=(.004+.009*rand())*(.18+.82*Math.sin(Math.PI*i/23));
     const o=add(new T.SphereGeometry(1,8,5),jam,left,rr*Math.sin(p),.008,rr*Math.cos(p));o.scale.set(w,.001+rand()*.002,w*.78)
   }
 }
 for(let k=0;k<125;k++){
   const a=6.283*rand(),r=.112*Math.sqrt(rand()),w=.001+Math.pow(rand(),3)*.005;
   const bit=add(new T.IcosahedronGeometry(w,0),rand()<.22?jam:crumb,left,r*Math.sin(a),.008+.39*w,r*Math.cos(a));
   bit.rotation.set(a,k,k*.23);bit.scale.set(1,.76,.9+rand())
 }
 bake(table);bake(plate);bake(left);plate.add(cake,left);left.visible=false;plate.scale.setScalar(1.39);
 root.add(table,plate);root.position.set(0,1.03,11);
 const box=new T.Box3(new T.Vector3(-.237,1.028,10.763),new T.Vector3(.237,1.16,11.237));
 const ray=new T.Raycaster(),point=new T.Vector3();
 let eaten=false;
 const hint={trainArt:true,pie:true,anc:new T.Vector3(0,1.25,11),title:'PIE THAT IS FREE',pre:'',sub:'Eat',pending:false};
 return {root,hit(camera,xy){
   if(eaten||camera.position.z<7.8||Math.abs(camera.position.x)>3.5)return null;
   ray.setFromCamera(xy,camera);
   return ray.ray.intersectBox(box,point)&&point.distanceTo(camera.position)<3.45?hint:null
 },eat(ac){
   if(eaten)return false;
   eaten=true;cake.visible=false;left.visible=true;
   if(ac)try{__pieSound(ac,ac.destination)}catch(e){console.warn('Pie sound unavailable',e)}
   return true
 }}
}
