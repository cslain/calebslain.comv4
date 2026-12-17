import {buildGun} from './Willys-Revolver.js'

// No listeners or render loops are installed. Call handleKey from the site's
// existing keyboard router, then update after the scene and prop transforms.
export function createRevolver(T,{
  laserWhen='drawn',holstered=true,maxDistance=8,
  setFlashlight=()=>{}
}={}){
  if(!['holstered','drawn'].includes(laserWhen))throw new Error('Invalid laserWhen');
  if(!Number.isFinite(maxDistance)||maxDistance<=0)throw new Error('Set a finite local distance');
  const model=buildGun(T);
  const fx=createContact(T,model,maxDistance);
  const body=[];
  model.traverse(node=>{if(node.isMesh&&node.parent.name!=='hologram')body.push(node)});
  function setBodyVisible(value){for(const node of body)node.visible=!!value}
  let on=false,disposed=false;
  const isLaser=()=>holstered===(laserWhen==='holstered');
  const state=()=>({holstered,mode:isLaser()?'laser':'flashlight',on});
  function power(value){
    if(disposed)return;
    on=!!value;
    fx.clear();
    setFlashlight(on&&!isLaser());
  }
  function setHolstered(next){
    if(!!next===holstered)return;
    power(false);holstered=!!next;
  }
  function handleKey(e){
    if(disposed||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||
       (e.code!=='KeyL'&&e.key?.toLowerCase()!=='l')||
       e.target?.isContentEditable||e.target?.closest?.('input,textarea,select,[role="textbox"]'))return false;
    e.preventDefault?.();
    if(!e.repeat)power(!on);
    return true;
  }
  function update(){
    return fx.update(!disposed&&on&&isLaser());
  }
  function dispose(){
    if(disposed)return;
    power(false);disposed=true;fx.setScene();
    const mats=new Set();
    for(const node of [model,fx.marker]){
      node.removeFromParent();
      node.traverse(m=>{if(m.isMesh){m.geometry.dispose();mats.add(m.material)}});
    }
    mats.forEach(mat=>mat.dispose());
  }
  power(false);
  return {model,setBodyVisible,marker:fx.marker,setScene:fx.setScene,setHolstered,state,power,handleKey,update,dispose};
}

// Register only meshes in the current playable space. A window can be a
// double-sided transparent mesh or an invisible proxy with colorWrite=false.
function createContact(T,model,maxDistance){
  const halo=model.getObjectByName('hologram');
  const uniforms=halo.children.find(m=>m.material.name==='Continuous jade').material.uniforms;
  const line=uniforms.spine.value;
  const fork=uniforms.fork.value,tip=line[line.length-1];
  const work=new T.Vector3(),origin=new T.Vector3(),axis=new T.Vector3();
  const caster=new T.Raycaster(),hits=[];
  const roles=new Map(),list=[];
  const marker=new T.Group();
  marker.name="Willy's Revolver / light on surface";
  const point=new T.Mesh(new T.SphereGeometry(.0028,14,10),
    new T.MeshBasicMaterial({color:0xd6fff0,toneMapped:false,depthWrite:false}));
  const glow=new T.Mesh(new T.PlaneGeometry(.14,.14),new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 uv0;
    void main(){
      uv0=uv*2.-1.; vec4 pt=modelViewMatrix*vec4(0.,0.,0.,1.);
      pt.xy+=position.xy;gl_Position=projectionMatrix*pt;
    }`,
    fragmentShader:`varying vec2 uv0;
    void main(){
      float d=length(uv0);
      float a=.97*exp(-d*d*920.)+.66*exp(-d*12.)+.23*exp(-d*4.);
      gl_FragColor=vec4(.34,1.,.74,a*(1.-smoothstep(.6,1.,d)));
    }`
  }));
  glow.renderOrder=4;
  marker.add(point,glow);
  marker.visible=false;
  function clear(){
    marker.visible=false;halo.visible=false;
  }
  function setScene({surfaces=[],windows=[],stops=[]}={}){
    clear();roles.clear();list.length=0;
    for(const [kind,meshes] of [['surface',surfaces],['window',windows],['stop',stops]]){
      for(const mesh of meshes){
        if(!mesh?.isMesh)throw new TypeError('Pass individual local meshes or window proxies.');
        roles.set(mesh,kind);
      }
    }
    list.push(...roles.keys());
  }
  function update(enabled){
    clear();
    if(!enabled)return null;
    for(let a=model;a;a=a.parent)if(!a.visible)return null;
    halo.updateWorldMatrix(true,false);
    origin.copy(uniforms.offset.value).applyMatrix4(halo.matrixWorld);
    axis.set(0,0,-1).transformDirection(halo.matrixWorld);
    const scale=work.setFromMatrixColumn(halo.matrixWorld,2).length();
    if(!(scale>0))return null;
    // The receiver list is deliberately flat. No sky or background traversal.
    caster.set(origin,axis);caster.near=0;caster.far=maxDistance;
    caster.layers.enableAll();
    hits.length=0;
    for(const m of list){
      const role=roles.get(m);
      if(role==='surface'){
        let n=m;while(n&&n.visible)n=n.parent;
        if(n)continue;
      }
      m.updateWorldMatrix(true,false);
      caster.intersectObject(m,false,hits);
    }
    const hit=hits[0],limit=hit?hit.distance/scale:fork;
    // A surface inside the sculpted fold cannot display a full arc.
    // Hide the effect rather than letting the curve extend through it.
    if(limit<fork-1e-7)return null;
    const stop=hit&&roles.get(hit.object)==='stop';
    const span=stop?fork:Math.max(fork,limit);
    tip.z=-span;uniforms.lengthLocal.value=span;
    halo.visible=true;
    if(!hit||stop)return null;
    marker.position.copy(hit.point).addScaledVector(axis,-.0007*scale);
    if(marker.parent)marker.parent.worldToLocal(marker.position);
    marker.scale.setScalar(scale);
    marker.visible=true;
    return {kind:roles.get(hit.object),object:hit.object,point:hit.point,distance:hit.distance};
  }
  return {marker,setScene,update,clear};
}
