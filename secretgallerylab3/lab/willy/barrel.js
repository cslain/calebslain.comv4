// Bill's barrel. Two batches, one local atlas. Coordinates are metres from the floor.
const tau=Math.PI*2,staves=24,spans=[[.038,.042],[.154,.031],[.292,.025],[.62,.025],[.758,.031],[.874,.042]];
const rad=y=>.32-.037*Math.abs((y-.456)/.456)**1.49;
function cooperage(T){
 const sheet=document.createElement('canvas');sheet.width=sheet.height=768;
 const c=sheet.getContext('2d');
 let seed=1034;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function ring(x,y,r,ink,width){
   c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=ink;c.lineWidth=width;c.stroke();
 }
 function boards(x,y,w,n,head){
   for(let i=0;i<n;i++){
     // Mirror six individual stave cuts under the shared wear layer.
     if(!head&&i>5){
       c.save();
       c.translate(x+(i+.5)*w,y+192);
       c.scale(i%3===1?1:-1, i%4>0?-1:1);
       c.drawImage(sheet,x+((i+Math.floor(i/4)*2)%6)*w,y,w,384,-w*.5,-192,w,384);
       c.fillStyle=i%2?'#441d081f':'#fff8b405';c.fillRect(-w*.5,-192,w,384);
       c.restore();continue;
     }

     const b=.82+rand()*.31,a=rand()*8,j=rand()*4,drift=(rand()-.5)*7;
     const knot=rand()<.36,ky=26+rand()*324,kx=w*(.24+rand()*.5);
     c.save();c.translate(x+i*w,y);
     c.beginPath();c.rect(0,0,w,384);c.clip();
     const glow=head?11:0;
     const bg=c.createLinearGradient(0,0,w,0);
     for(const [f,g] of [[0,.35],[.031,.62],[.06,1.15],[.125,.97],[.68,1.05],[.94,.89],[1,.52]]){
       bg.addColorStop(f,'rgb('+[(145+glow)*b*g,(108+glow)*b*g,(75+glow)*b*g].join(',')+')');
     }
     c.fillStyle=bg;c.fillRect(0,0,w,384);
     // Grain curls around the occasional pin knot. Each piece has its own cut and sweep.
     for(let k=-3;k<w+4;k+=.88+rand()*1.02){
       const weight=rand();
       c.strokeStyle=weight<.48?'rgba(48,24,15,'+(.04+rand()*.25)+')':'rgba(245,209,150,'+(.02+rand()*.17)+')';
       c.lineWidth=.32+rand()*1.17;
       c.beginPath();
       for(let z=-8;z<414;z+=18){
         const kn=knot?Math.max(0,1-Math.abs(z-ky)/42)**2:0;
         const u=k+drift*(z/384-.5)+Math.sin(a+z*.03+k*.06)*1.34+Math.sin(j+z*.013+k*.23)*1.66+rand()*.45;
         c.lineTo(u+kn*6.5*Math.sign(k-kx)*Math.max(0,1-Math.abs(k-kx)/17),z);
       }
       c.stroke();
     }
     for(let k=0;k<w*2;k++){
       c.fillStyle=rand()<.5?'#2e190e36':'#f8ce932d';
       c.fillRect(rand()*w,rand()*384,.48+rand(),1+rand()**3*41);
     }
     if(knot){
       c.save();c.translate(kx,ky);c.rotate(.085*(rand()-.5));c.scale(.51,1.25);
       for(let j=0;j<6;j++)ring(0,0,3+j*1.84,'#4927136e',.42+rand()*1.6);
       c.fillStyle='#381d0b9e';c.beginPath();c.arc(0,0,4.1,0,tau);c.fill();c.restore();
     }
     if(!head){
       for(let j=0;j<2;j++){
         const xx=w*rand(),from=j?384:0;
         c.fillStyle='#2b180fa0';c.beginPath();c.moveTo(xx,from);c.lineTo(xx+.9,from);
         c.lineTo(xx+.56,from+(j?-1:1)*(4+rand()**2*58));c.fill();
       }
     }
     c.restore();
   }
 }
 boards(0,0,32,staves,false);
 boards(0,384,48,8,true);
 // A water-stained inset head and traces of the cooper's compass.
 const shadow=c.createRadialGradient(192,576,24,192,576,182);
 for(const [r,ink] of [[0,'#bc8c5007'],[.72,'#76401d12'],[.91,'#54291429'],[.982,'#1a0c0778'],[1,'#130c07d8']])shadow.addColorStop(r,ink);
 c.fillStyle=shadow;c.fillRect(0,384,384,384);
 for(const r of [151,154,171])ring(192,576,r,'#4b2c2055',1.4);
 ring(123,489,47,'#2b0e0a38',2.9);ring(122,489,43.5,'#47321930',1.9);
 for(let i=0;i<88;i++){
   c.fillStyle=rand()<.5?'#431d136b':'#ffe9b23b';c.fillRect(26+rand()*330,412+rand()*320,1,2+rand()*6);
 }
 // Ink driven into the grain. Kept off the lid to leave a clean silhouette for the prop.
 c.save();c.translate(384,192);c.rotate(-.036);c.scale(1,.99);
 c.fillStyle='#25160dec';c.textAlign='center';c.textBaseline='middle';
 c.font='bold 23px Georgia,serif';c.fillText('WHISKEY',0,1,116);
 for(const w of [38,29]){
   c.fillRect(-w,-15-(w===29?3:0),2*w,1.3);c.fillRect(-w,14+(w===29?3:0),2*w,1.3);
 }
 for(const side of [-1,1]){
   c.beginPath();c.moveTo(side*44,-26);c.lineTo(side*67,-11);c.lineTo(side*67,11);c.lineTo(side*44,26);
   c.strokeStyle='#291609be';c.lineWidth=1.75;c.stroke();
 }
 c.font='bold 8px Georgia,serif';c.fillText('Nº   7',0,25);
 c.beginPath();for(let j=0;j<=10;j++){
   const a=-Math.PI*.5+j*tau/10,r=j%2?2.9:7;c.lineTo(Math.cos(a)*r,Math.sin(a)*r-27);
 }
 c.fill();for(let j=0;j<280;j++){c.fillStyle=rand()<.5?'#d7b38053':'#c98e5474';c.fillRect(rand()*134-67,rand()*58-29,.75+rand(),.7+rand()**2*5)}
 c.restore();
 for(const [y,w] of spans){
   const z=380-y*376/.912,h=w*376/.912;
   const g=c.createLinearGradient(0,z-h*.5-9,0,z+h*.5+11);
   for(const [f,color] of [[0,'#200c0000'],[.27,'#130700aa'],[.69,'#090400c0'],[1,'#32180800']])g.addColorStop(f,color);
   c.fillStyle=g;c.fillRect(0,z-h*.5-9,768,h+20);
   for(let j=0;j<36;j++){c.fillStyle='#64230742';c.fillRect(rand()*768,z,rand()*3,8+rand()**3*29)}
 }
 // Oxidised hoop stock. Fine horizontal wear and broad, mottled scale.
 c.fillStyle='#414145';c.fillRect(384,384,384,384);
 for(let k=0;k<900;k++){
   c.fillStyle=['#64545144','#14141570','#a0653841','#84848c6a'][k%4];
   c.fillRect(384+rand()*384,384+rand()*384,1+rand()*67,.23+rand()**3*5);
 }
 const dust=document.createElement('canvas');dust.width=dust.height=128;
 const dc=dust.getContext('2d'),image=dc.createImageData(128,128);
 for(let i=0;i<image.data.length;i+=4){
   const v=rand()*255;
   image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255;
 }
 dc.putImageData(image,0,0);
 c.globalCompositeOperation='overlay';c.fillStyle=c.createPattern(dust,'repeat');
 for(const [sx,sy,alpha] of [[1,1,.25],[2.5,5,.16],[.65,22,.17],[31,39,.17]]){
   c.setTransform(sx,0,0,sy,0,0);c.globalAlpha=alpha;c.fillRect(0,0,768/sx,768/sy);
 }
 const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
 return tex;
}

export function createBarrel(T){
 const root=new T.Group(),top=.9,radius=.32;
 root.name="Bill's whiskey barrel";
 const map=cooperage(T);
 const batches=[];
 function batch(iron){
   const p=[],uv=[],colors=[],indices=[];
   function vertex(x,y,z,u,v,t=1){
     const id=p.length/3;p.push(x,y,z);uv.push(u/768,1-v/768);colors.push(t,t,t);return id;
   }
   function ring(a,y,r,u,v,t){return vertex(Math.sin(a)*r,y,Math.cos(a)*r,u,v,t)}
   function join(a,b,c,d){indices.push(a,b,c);if(d!==a&&d!==c)indices.push(a,c,d)}
   function bridge(prev,next){
     if(prev)for(let i=0;i<prev.length-1;i++)join(prev[i],prev[i+1],next[i+1],next[i]);
     return next;
   }
   function bake(){
     const geo=new T.BufferGeometry();
     for(const [key,data,n] of [['position',p,3],['uv',uv,2],['color',colors,3]])geo.setAttribute(key,new T.Float32BufferAttribute(data,n));
     geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
     const mat=new T.MeshStandardMaterial({map,vertexColors:true,roughness:iron?.57:.91,metalness:iron?.62:.015,
       emissiveMap:map,emissive:iron?0xd1d4e2:0xffdabb,emissiveIntensity:iron?.048:.073,envMapIntensity:iron?.69:.4});
     const mesh=new T.Mesh(geo,mat);mesh.name=iron?'Hammered iron hoops':'Oak staves and head';
     mesh.castShadow=mesh.receiveShadow=false;mesh.userData.cast=mesh.userData.receive=false;
     root.add(mesh);batches.push(mesh);
   }
   return {vertex,ring,join,bridge,bake};
 }
 // A recessed bevel at each stave, a hand-cut rim, and a separate inset head.
 const oak=batch(false);
 for(let j=0;j<staves;j++){
   let last;const cut=.912-.0012*(.5+.5*Math.sin(j*6.63));
   function row(y,r,dark,texY){
     const edge=[0,.068,.932,1].map((f,i)=>{
       const u=(j+f)/staves,seam=i===0||i===3;
       return oak.ring((u-.5)*tau,y,r-(seam?.0023:0),Math.max(.7,Math.min(767.3,u*768)),texY??380-y*376/.912,dark*(seam?.48:1));
     });
     last=oak.bridge(last,edge);
   }
   for(const y of [0,.024,.116,.21,.309,.39,.456,.56,.637,.74,.825,.893,cut-.003])row(y,rad(y),y<.01?.32:y<.1?.68:1);
   row(cut,.28,1.3,6);row(cut,.272,1.17,10);row(cut-.002,.269,.88,12);row(top-.002,.269,.39,14);
 }
 const mid=oak.vertex(0,top,0,192,576);
 let prev;
 for(let i=0;i<=staves*3;i++){
   const a=tau*i/(staves*3);
   const v=oak.ring(a,top,.271,192+181*Math.sin(a),576+181*Math.cos(a),1);
   if(i)oak.join(mid,prev,v,mid);prev=v;
 }
 oak.bake();
 const iron=batch(true);
 let q=0;
 for(const [y,w] of spans){
   let row;
   for(const [f,off,value] of [[-.5,-.004,.42],[-.47,.004,.76],[-.38,.005,1.47],[.38,.005,.93],[.46,.004,1.9],[.5,-.004,1.2]]){
     const line=[],h=y+f*w;
     for(let k=0;k<=48;k++){
       const a=tau*k/48;
       line.push(iron.ring(a,h,rad(h)+off,388+k*7.64,419+q*56-f*41,value));
     }
     row=iron.bridge(row,line);
   }
   // Small peened heads on the overlap of each blackened strap.
   for(const side of [-.64,2.55])for(const dx of [0,.089]){
     const a=side+dx+.078*Math.sin(q*3.9),r=rad(y)+.005,s=Math.sin(a),c=Math.cos(a);
     const size=Math.min(w*.249,.0082);
     function cap(k,scale,depth,lum){
       const f=k*tau/8,off=Math.cos(f)*size*scale;
       return iron.vertex((r+depth)*s+off*c,y+size*Math.sin(f)*scale,(r+depth)*c-off*s,652+12*Math.cos(f),426+q*56+12*Math.sin(f),lum);
     }
     let old;
     for(const [s,d,l] of [[1.18,-.001,.52],[1,.0008,1.9],[.61,.0021,3.2]]){
       const ring=Array.from({length:9},(_,j)=>cap(j,s,d,l));old=iron.bridge(old,ring);
     }
     const center=cap(0,0,.0025,2.6);
     for(let j=0;j<8;j++)iron.join(old[j],old[j+1],center,center);
   }
   q++;
 }
 iron.bake();
 function dispose(){root.removeFromParent();for(const m of batches){m.geometry.dispose();m.material.dispose()}map.dispose()}
 return {root,top,radius,dispose};
}
