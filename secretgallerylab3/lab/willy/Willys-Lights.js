import {buildGun} from './Willys-Revolver.js?v=25'

// No listeners or render loops are installed. Call handleKey from the site's
// existing keyboard router, then update after the scene and prop transforms.
export function createRevolver(T,{
  laserWhen='drawn',holstered=true,maxDistance=8,probeBack=0,
  setFlashlight=()=>{}
}={}){
  if(!['holstered','drawn'].includes(laserWhen))throw new Error('Invalid laserWhen');
  if(!Number.isFinite(maxDistance)||maxDistance<=0)throw new Error('Set a finite local distance');
  const model=buildGun(T);
  const fx=createContact(T,model,maxDistance,probeBack);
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
function createContact(T,model,maxDistance,probeBack){
  const halo=model.getObjectByName('hologram');
  const uniforms=halo.children.find(m=>m.material.name==='Continuous jade').material.uniforms;
  const line=uniforms.spine.value;
  const tip=line[line.length-1];
  const work=new T.Vector3(),origin=new T.Vector3(),axis=new T.Vector3();
  const caster=new T.Raycaster(),hits=[];
  const roles=new Map(),list=[];
  let sight;
  const marker=new T.Group();
  marker.name="Willy's Revolver / light on surface";
  const point=new T.Mesh(new T.SphereGeometry(.0028,14,10),
    new T.MeshBasicMaterial({color:0x82ffbf,toneMapped:false,depthWrite:false}));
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
  function setScene({surfaces=[],windows=[],stops=[],sight:next}={}){
    sight=next;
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
    // Catch near planes even on a fast turn, before the view model has
    // had a frame to pull back. Lengths still begin at the jade emitter.
    const back=probeBack*scale;
    origin.addScaledVector(axis,-back);
    caster.set(origin,axis);caster.near=0;caster.far=maxDistance+back;
    caster.layers.enableAll();
    hits.length=0;
    if(!sight)for(const m of list){
      const role=roles.get(m);
      if(role==='surface'){
        let n=m;while(n&&n.visible)n=n.parent;
        if(n)continue;
      }
      m.updateWorldMatrix(true,false);
      caster.intersectObject(m,false,hits);
    }
    const hit=sight?sight(origin,axis,maxDistance+back):hits[0];
    const kind=hit&&(roles.get(hit.object)||'surface');
    const stop=kind==='stop'||hit?.object?.material?.userData?.sightStop;
    // Keep the light continuous through the carriage and sky. A miss fades
    // away without inventing a bright dot on the painted horizon. For a close
    // hit the vertex shader compresses the rails to meet the actual surface.
    const span=(hit?Math.max(.0001,hit.distance-back):maxDistance)/scale;
    tip.z=-span;
    uniforms.lengthLocal.value=span;
    uniforms.miss.value=!hit||stop?1:0;
    halo.visible=true;
    if(!hit||stop)return null;
    const backoff=Math.min(hit.distance*.08,.001*scale+.00023*hit.distance);
    marker.position.copy(hit.point).addScaledVector(axis,-backoff);
    if(marker.parent)marker.parent.worldToLocal(marker.position);
    marker.scale.setScalar(Math.min(3.6,1+.116*hit.distance));
    marker.visible=true;
    return {kind,object:hit.object,point:hit.point,distance:Math.max(0,hit.distance-back)};
  }
  return {marker,setScene,update,clear};
}
