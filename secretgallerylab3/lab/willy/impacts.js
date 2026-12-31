// One small procedural atlas shared by the marks, grit, smoke and muzzle flare.
function atlas(T) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d'),tau=Math.PI*2;
  let seed=37281;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function glow(x,y,r,colors){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    for(const [t,col] of colors)g.addColorStop(t,col);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function ring(x,y,r,n,paint) {
    c.beginPath();
    for(let i=0;i<n;i++) {
      const t=i*tau/n,d=r*(.79+.41*random());
      c.lineTo(x+d*Math.cos(t),y+d*Math.sin(t));
    }
    c.closePath();c.fillStyle=paint;c.fill();
  }
  // Four independent blast edges. Preserve the direction of the chipped lip.
  for(let i=0;i<4;i++){
    c.save();c.translate(i*128+64,64);
    glow(0,0,59,[[0,'#0e0805e8'],[.32,'#241c15ca'],[.66,'#38261931'],[1,'#28170200']]);
    for(let j=0;j<8;j++){
      c.save();c.rotate((j+random())*tau/8);
      const len=21+random()*32;
      c.beginPath();c.moveTo(12,1.6);
      for(let k=1;k<=6;k++)c.lineTo(12+(len-12)*k/6,random()*4-2);
      c.lineTo(14,-1.8);c.fillStyle='#1b100da0';c.fill();c.restore();
    }
    for(let j=0;j<65;j++){
      const t=random()*tau,r=17+random()**2*29;
      ring(Math.cos(t)*r,Math.sin(t)*r,.4+random()*1.9,4,random()<.4?'#dfc0987c':'#25171091');
    }
    const rim=c.createLinearGradient(0,-21,-6,23);
    rim.addColorStop(0,'#534137dc');rim.addColorStop(.47,'#998871dd');rim.addColorStop(1,'#f4daaada');
    ring(0,0,22,36,rim);
    ring(0,-.7,18,32,'#32231cf8');ring(.4,-.6,15,33,'#100b08');
    ring(0,.35,12.5,27,'#030201');c.restore();
  }
  c.save();c.translate(128,256);c.globalCompositeOperation='lighter';
  glow(0,0,125,[[0,'#ffa64dec'],[.14,'#ff7715ac'],[.46,'#f65a102c'],[1,'#e75b0600']]);
  // Ragged flame tongues with a hot core and fine sparks, no hard circle.
  for(let j=0;j<26;j++){
    c.save();c.rotate((j+random())*tau/26);
    const reach=24+random()*50+(j%5===0?37:0),w=2+random()*12;
    const g=c.createLinearGradient(0,0,reach,0);
    g.addColorStop(0,'#fffddcff');g.addColorStop(.33,'#ffc15aca');
    g.addColorStop(.75,'#ff7a1565');g.addColorStop(1,'#ff4d0900');
    c.fillStyle=g;c.beginPath();c.moveTo(0,w);c.lineTo(reach*.48,w*.41);
    c.lineTo(reach*.36,w*.09);c.lineTo(reach,-3);c.lineTo(reach*.55,-w*.36);
    c.lineTo(reach*.48,-w*.84);c.lineTo(0,-w);c.fill();c.restore();
  }
  for(let j=0;j<45;j++){
    c.rotate(random()*tau);
    glow(42+random()*65,0,.8+random()*2,[[0,'#ffe68ac8'],[1,'#ff500900']]);
  }
  glow(0,0,36,[[0,'#fffefb'],[.37,'#ffed9e'],[1,'#ff970000']]);c.restore();
  c.save();c.translate(320,192);
  for(let j=0;j<40;j++){
    const a=random()*tau,d=random()*32;
    glow(d*Math.cos(a),d*Math.sin(a),9+random()*21,[[0,'#ffffff6a'],[1,'#ffffff00']]);
  }
  c.restore();ring(448,192,44,7,'#ffffff');
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

// Clip each stamp to the actual surface triangles. World-space projection keeps
// a circular mark circular under nonuniform scale. Store in local coordinates
// afterwards so it stays on the same point of a moving or instanced prop.
function stamp(T,hit,eye,world) {
  const geom=hit.object.geometry,pos=geom?.attributes?.position;
  if(!pos||!hit.face?.normal||!hit.point)return;
  const inv=world.clone().invert(),n=hit.face.normal.clone().transformDirection(inv.clone().transpose());
  const aim=eye.clone().sub(hit.point),dist=aim.length();aim.normalize();
  const flip=n.dot(aim)<0?-1:1;n.multiplyScalar(flip);
  const winding=world.determinant()<0?-flip:flip;
  const x=new T.Vector3().crossVectors(Math.abs(n.y)<.98?new T.Vector3(0,1,0):new T.Vector3(0,0,1),n).normalize();
  const y=new T.Vector3().crossVectors(n,x);
  const size=(.086+Math.min(.052,dist*.008))*(.95+Math.random()*.1);
  const tilt=1-n.dot(aim);
  if(tilt>.48){
    x.copy(aim).addScaledVector(n,-n.dot(aim)).normalize();
    y.crossVectors(n,x);
  }
  x.multiplyScalar(size*(1+tilt*tilt*.65));y.multiplyScalar(size*.96);n.multiplyScalar(size*.32);
  const basis=new T.Matrix4().makeBasis(x,y,n).setPosition(hit.point);
  const local=inv.clone().multiply(basis),project=basis.clone().invert().multiply(world);
  const vert=[],uv=[],patch=Math.floor(Math.random()*4);
  const v=[new T.Vector3(),new T.Vector3(),new T.Vector3()],u=new T.Vector3(),w=new T.Vector3();
  // A merged rock batch gives us the precise range of just the struck rock.
  const idx=geom.index,range=hit.decalRange||geom.drawRange;
  const first=range.start,stop=Math.min(first+range.count,idx?idx.count:pos.count);
  const center=hit.point.clone().applyMatrix4(inv),e=local.elements;
  const extent=k=>Math.abs(e[k])+Math.abs(e[k+4])+Math.abs(e[k+8]);
  const dx=extent(0),dy=extent(1),dz=extent(2);
  const a=v[0],b=v[1],c=v[2];
  const outside=(lo,hi,x,y,z)=>(x<lo&&y<lo&&z<lo)||(x>hi&&y>hi&&z>hi);
  function emit(p){
    uv.push((128*patch+64+62*p.x)/512,(448+62*p.y)/512);
    u.copy(p).applyMatrix4(local).toArray(vert,vert.length);
  }
  const read=j=>idx?idx.getX(j):j;
  // Test a local bounding box before transforming any candidate triangles.
  for(let i=first;i<stop&&vert.length<128*9;i+=3){
    a.fromBufferAttribute(pos,read(i));b.fromBufferAttribute(pos,read(i+1));c.fromBufferAttribute(pos,read(i+2));
    if(outside(center.x-dx,center.x+dx,a.x,b.x,c.x)||outside(center.y-dy,center.y+dy,a.y,b.y,c.y)||
       outside(center.z-dz,center.z+dz,a.z,b.z,c.z))continue;
    for(const p of v)p.applyMatrix4(project);
    u.subVectors(b,a).cross(w.subVectors(c,a));
    if(u.z*winding<.0000001)continue;
    let poly=v;
    for(const k of ['z','x','y']){
      for(const sign of [1,-1]){
        if(!poly.length)break;
        const clipped=[];
        let last=poly[poly.length-1],s=1-sign*last[k];
        for(const p of poly){
          const d=1-sign*p[k];
          if((d<0)!==(s<0))clipped.push(last.clone().lerp(p,s/(s-d)));
          if(d>=0)clipped.push(p);
          last=p;s=d;
        }
        poly=clipped;
      }
    }
    for(let j=1;j<poly.length-1&&vert.length<128*9;j++){
      emit(poly[0]);emit(poly[winding>0?j:j+1]);emit(poly[winding>0?j+1:j]);
    }
  }
  return vert.length?{object:hit.object,id:hit.instanceId,vert,uv,world:world.clone(),normal:n.normalize()}:null;
}

export function createImpacts(T,scene,foreground=scene) {
  const tex=atlas(T),marks=[],maxMarks=48,particles=[];
  function batch(name,count,colors,opts,where=scene){
    const g=new T.BufferGeometry();
    const attr=(key,n)=>g.setAttribute(key,new T.BufferAttribute(new Float32Array(n*count),n).setUsage(T.DynamicDrawUsage));
    attr('position',3);attr('uv',2);if(colors)attr('color',4);
    const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,vertexColors:colors,...opts});
    const mesh=new T.Mesh(g,m);
    mesh.name=name;mesh.visible=false;mesh.frustumCulled=false;mesh.raycast=()=>{};
    mesh.userData.cast=mesh.userData.receive=false;where.add(mesh);
    const {position,uv,color}=g.attributes;
    function commit(n){
      mesh.visible=n>0;g.setDrawRange(0,n);
      if(n)for(const attr of Object.values(g.attributes)){
        attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
      }
    }
    return {mesh,position,uv,color,commit};
  }
  const scars=batch('Demon / impacts',maxMarks*128*3,false,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,alphaTest:.015});
  const grit=batch('Demon / grit',32*6,true,{});
  const blaze=batch('Demon / flash',6,true,{depthTest:false,toneMapped:false,fog:false,blending:T.AdditiveBlending},foreground);
  scars.mesh.renderOrder=1;grit.mesh.renderOrder=7;blaze.mesh.renderOrder=999;
  const M=new T.Matrix4(),inst=new T.Matrix4(),scratch=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3();
  const eye=new T.Vector3(),origin=new T.Vector3();
  let camera,angle,age=1,first=false,dirty=false;
  function getWorld(obj,id){
    M.copy(obj.matrixWorld);
    if(id!=null&&obj.isInstancedMesh){obj.getMatrixAt(id,inst);M.multiply(inst)}
    return M;
  }
  function redraw(){
    for(const mark of marks){
      let p=mark.object;while(p&&p.visible)p=p.parent;
      const on=!p;
      if(mark.on!==on){mark.on=on;dirty=true}
      const w=getWorld(mark.object,mark.id);
      if(!mark.world.equals(w)){mark.world.copy(w);dirty=true}
    }
    if(!dirty)return;
    let n=0;
    for(const m of marks){
      if(!m.on)continue;
      scars.uv.array.set(m.uv,n*2);
      for(let i=0;i<m.vert.length;i+=3){
        scratch.fromArray(m.vert,i).applyMatrix4(m.world);
        scars.position.setXYZ(n++,scratch.x,scratch.y,scratch.z);
      }
    }
    scars.commit(n);dirty=false;
  }
  const sx=[-1,1,1,-1,1,-1],sy=[-1,-1,1,-1,1,1];
  function quad(buf,index,p,r,a,u,v,k,red,green,blue,alpha){
    const sn=Math.sin(a)*r,cs=Math.cos(a)*r;
    for(let j=0;j<6;j++){
      scratch.copy(p).addScaledVector(right,sx[j]*cs-sy[j]*sn).addScaledVector(up,sy[j]*cs+sx[j]*sn);
      const i=index+j;
      buf.position.setXYZ(i,scratch.x,scratch.y,scratch.z);
      buf.uv.setXY(i,(u+k*sx[j])/512,(512-v+k*sy[j])/512);
      buf.color.setXYZW(i,red,green,blue,alpha);
    }
  }
  function puff(p,v,r,t,kind){
    if(particles.length>=32)particles.shift();
    particles.push({p,v,r,t,elapsed:0,kind,a:Math.random()*6.283});
  }
  function fire(muzzleWorld,hit,cam){
    camera=cam;camera.getWorldPosition(eye);
    age=0;angle=Math.random()*6.283;first=true;origin.copy(muzzleWorld);
    const rand=()=>Math.random()-.5;
    for(let i=0;i<3;i++)puff(origin.clone(),origin.clone().sub(eye).normalize().multiplyScalar(.12+Math.random()*.37)
      .add(new T.Vector3(rand()*.25,.11+Math.random()*.22,rand()*.18)),.075+Math.random()*.076,.32+Math.random()*.29,2);
    if(hit?.kind==='headlamp'){
      // Reuse the existing chip atlas and particle budget. Glass catches
      // one last warm flash, tumbles silver, then drops into the sand.
      const out=eye.clone().sub(hit.point).normalize();
      for(let j=0;j<23;j++){
        const v=new T.Vector3(rand()*2.65,rand()*2.62+.52,rand()*2.65).addScaledVector(out,.55+Math.random()*1.52);
        puff(hit.point.clone().addScaledVector(out,.06),v,.016+Math.random()*.043,.4+Math.random()*.48,3)
      }
    }else if(hit?.object&&hit.point&&(!hit.kind||hit.kind==='surface')){
      hit.object.updateWorldMatrix(true,false);
      const mark=stamp(T,hit,eye,getWorld(hit.object,hit.instanceId));
      if(mark){
        if(marks.length>=maxMarks)marks.shift();
        marks.push(mark);dirty=true;
        const n=mark.normal;
        for(let i=0;i<14;i++){
          const chip=i>=5;
          const vel=new T.Vector3(rand(),rand()+.25,rand()).multiplyScalar(chip?2.1:.68);
          vel.addScaledVector(n,Math.max(0,-vel.dot(n))+Math.random()*(chip?1.75:.42));
          puff(hit.point.clone().addScaledVector(n,.014),vel,chip?.004+Math.random()*.009:.08+Math.random()*.13,.2+Math.random()*.34,chip?1:0);
        }
      }
    }
    update(0);
  }
  function update(dt,muzzleWorld){
    redraw();
    if(!camera||(!particles.length&&age>=.092))return;
    dt=Math.min(.1,Math.max(0,dt||0));
    camera.updateWorldMatrix(true,false);
    right.setFromMatrixColumn(camera.matrixWorld,0).normalize();
    up.setFromMatrixColumn(camera.matrixWorld,1).normalize();
    if(age<.092){
      if(muzzleWorld)origin.copy(muzzleWorld);
      if(!first)age+=dt;
      if(dt>0)first=false;
      const t=Math.min(1,age/.092);
      if(t<1){
        quad(blaze,0,origin,.153*(1-.42*t),angle+.23*t,128,256,126,3.3,2.2,1.55,(1-t)**1.75);
        blaze.commit(6);
      }else blaze.commit(0);
    }
    let count=0;
    for(let j=particles.length-1;j>=0;j--){
      const p=particles[j],f=(p.elapsed+=dt)/p.t;
      if(f>=1){particles.splice(j,1);continue}
      p.p.addScaledVector(p.v,dt);
      if(p.kind===3){
        p.v.y-=9.81*dt;
        if(p.p.y<.012){particles.splice(j,1);continue}
        const hot=4*Math.exp(-f*17),glint=.26+Math.abs(Math.cos(p.a+f*13))**6*1.7;
        quad(grit,count,p.p,p.r,p.a+f*9,448,192,60,hot+glint*.72,hot*.78+glint*.84,hot*.39+glint,1-f*f);
      }else if(p.kind===1){
        p.v.y-=6*dt;
        quad(grit,count,p.p,p.r,p.a+f*6,448,192,60,.33,.215,.13,1-f*f);
      }else{
        p.v.multiplyScalar(Math.exp(-dt*2.7));
        const smoke=p.kind===2;
        quad(grit,count,p.p,p.r*(.34+f),p.a+f,320,192,62,smoke?.4:.55,smoke?.42:.395,smoke?.45:.23,(smoke?.22:.52)*(1-f)**1.4);
      }
      count+=6;
    }
    grit.commit(count);
  }
  function clear(){
    marks.length=particles.length=0;dirty=false;camera=null;age=1;
    for(const b of [scars,grit,blaze])b.commit(0);
  }
  function dispose(){
    clear();
    for(const {mesh} of [scars,grit,blaze]){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose()}
    tex.dispose();
  }
  return {fire,update,clear,dispose};
}
