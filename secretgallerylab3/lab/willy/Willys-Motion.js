// Willy's Revolver | optional Y-up floor animation for Three.js r170.
// The host supplies the floor height for the chosen, unobstructed landing.
export function createDropMotion(T,kit,world){
  const m=kit.model, pivot=new T.Vector3(0,.06,-.065);
  const home=new T.Object3D(), held=new T.Object3D();
  const V=()=>new T.Vector3(), Q=()=>new T.Quaternion();
  const origin=V(),rest=V(),center=V(),axis=V(),temp=V(),scale=V();
  const start=Q(),end=Q(),q=Q(),spin=Q(),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
  const vertices=[], local=V(), matrix=new T.Matrix4();
  let state='held',elapsed=0,plane=0,flight=0,gravity=9.81,reach=0;
  const smooth=t=>T.MathUtils.smootherstep(t,0,1);
  function sampleBody(){
    vertices.length=0;
    m.updateWorldMatrix(true,true);
    const inv=m.matrixWorld.clone().invert();
    m.traverse(child=>{
      if(!child.isMesh||child.parent.name==='hologram')return;
      matrix.multiplyMatrices(inv,child.matrixWorld);
      const p=child.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        local.fromBufferAttribute(p,i).applyMatrix4(matrix).sub(pivot).multiply(scale);
        vertices.push(local.x,local.y,local.z);
      }
    });
  }
  function clearance(rotation){
    axis.copy(Y).applyQuaternion(spin.copy(rotation).invert());
    let min=0;
    for(let i=0;i<vertices.length;i+=3)
      min=Math.min(min,axis.x*vertices[i]+axis.y*vertices[i+1]+axis.z*vertices[i+2]);
    return -min+.00015*scale.x;
  }
  function place(){
    m.quaternion.copy(q);
    m.position.copy(center).sub(temp.copy(pivot).multiply(scale).applyQuaternion(q));
    m.updateMatrixWorld(true);
  }
  function drop({floorY,forward=.105,yaw=.33,g=9.81}={}){
    if(state!=='held'||kit.state().holstered||!m.parent||!Number.isFinite(floorY)||!(g>0))return false;
    m.updateWorldMatrix(true,true);
    home.position.copy(m.position);home.quaternion.copy(m.quaternion);home.scale.copy(m.scale);
    m.parent.add(home);world.attach(m);
    scale.copy(m.scale);start.copy(m.quaternion);sampleBody();
    origin.copy(pivot).multiply(scale).applyQuaternion(start).add(m.position);
    axis.set(0,0,-1).applyQuaternion(start);axis.y=0;
    if(axis.lengthSq()<.00001)axis.set(0,0,-1);
    axis.normalize();
    const heading=Math.atan2(-axis.x,-axis.z);
    end.setFromAxisAngle(Y,heading+yaw).multiply(spin.setFromAxisAngle(new T.Vector3(1,0,0),.113)).multiply(spin.setFromAxisAngle(Z,-Math.PI/2));
    if(origin.y<=floorY+Math.max(clearance(start),clearance(end))){restore();return false}
    plane=floorY;gravity=g;reach=forward;
    rest.copy(origin).addScaledVector(axis.set(0,0,-1).applyAxisAngle(Y,heading),reach);
    rest.y=plane+clearance(end);
    flight=Math.sqrt(2*(origin.y-rest.y)/gravity);
    kit.power(false);kit.setHolstered(true);kit.setBodyVisible(true);
    elapsed=0;state='falling';return true;
  }
  function pickUp(){
    if(state!=='grounded')return false;
    kit.power(false);elapsed=0;state='lifting';return true;
  }
  function restore(){
    if(!home.parent)return;
    home.parent.add(m);
    m.position.copy(home.position);m.quaternion.copy(home.quaternion);m.scale.copy(home.scale);
    home.removeFromParent();m.updateMatrixWorld(true);
    state='held';kit.setHolstered(false);kit.setBodyVisible(true);
  }
  function update(dt){
    if(state==='held'||state==='grounded')return;
    elapsed+=Math.max(0,dt);
    if(state==='lifting'){
      const u=Math.min(1,elapsed/.61),k=smooth(u);
      home.updateWorldMatrix(true,false);world.updateWorldMatrix(true,false);
      matrix.copy(world.matrixWorld).invert().multiply(home.matrixWorld);
      matrix.decompose(held.position,held.quaternion,held.scale);
      temp.copy(pivot).multiply(held.scale).applyQuaternion(held.quaternion).add(held.position);
      center.lerpVectors(rest,temp,k);center.y+=.068*scale.x*Math.sin(Math.PI*k);
      q.slerpQuaternions(end,held.quaternion,smooth((u-.12)/.8));
      q.multiply(spin.setFromAxisAngle(Y,-.14*Math.sin(Math.PI*k)));
      center.y=Math.max(center.y,plane+clearance(q));
      place();if(u>=1)restore();return;
    }
    const tau=elapsed-flight;
    if(tau<0){
      const u=elapsed/flight;
      center.lerpVectors(origin,rest,.91*u);
      center.y=origin.y-.5*gravity*elapsed*elapsed;
      q.slerpQuaternions(start,end,u);
      q.multiply(spin.setFromAxisAngle(Y,-.20*Math.sin(Math.PI*u)));
      center.y=Math.max(center.y,plane+clearance(q));
    }else{
      const first=.41*flight,second=.16*flight,settle=first+second;
      const a=tau<first?tau:tau-first,d=tau<first?first:second;
      const u=Math.min(1,tau/settle),rock=tau<first?.125:-.043;
      center.lerpVectors(origin,rest,1-.09*(1-u)**2);
      q.copy(end).multiply(spin.setFromAxisAngle(Z,rock*Math.sin(Math.PI*Math.min(1,a/d))));
      center.y=plane+clearance(q)+.5*gravity*a*Math.max(0,d-a);
      if(tau>=settle){q.copy(end);center.copy(rest);state='grounded'}
    }
    place();
  }
  // Use the pickup animation from the barrel too. Reserve the home
  // mount first so drawing and dropping always use the very same model.
  function stage(x,y,z,yaw){
    if(state!=='held'||!m.parent)return;
    home.position.copy(m.position);home.quaternion.copy(m.quaternion);home.scale.copy(m.scale);
    m.parent.add(home);world.attach(m);scale.copy(m.scale);sampleBody();
    end.setFromAxisAngle(Y,yaw).multiply(spin.setFromAxisAngle(new T.Vector3(1,0,0),.113)).multiply(spin.setFromAxisAngle(Z,-Math.PI/2));
    plane=y;q.copy(end);rest.set(x,y+clearance(q)+.0006,z);center.copy(rest);place();
    kit.power(false);kit.setHolstered(true);kit.setBodyVisible(true);state='grounded';
  }
  return {stage,drop,pickUp,update,reset:restore,get state(){return state}};
}
