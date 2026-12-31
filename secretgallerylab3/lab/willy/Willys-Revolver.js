// CALEBSLAIN.COM  /  LAB.1  /  Willy's Revolver
// Original gallery prop. ES module for the host's Three.js r170 WebGL renderer.
export function buildGun(THREE) {
  const T=THREE, pi=Math.PI;
  const root=new T.Group();
  root.name="Willy's Revolver";
  const scale=.00345;
  const [ox,oy]=[29,-17];
  const point = (u,v,w=0) => new T.Vector3(w*scale,(v-oy)*scale,(u-ox)*scale);
  const alloy = new T.MeshStandardMaterial({name:'Patina',vertexColors:true,metalness:.74,roughness:.34});
  const satin = new T.MeshStandardMaterial({name:'Satin',vertexColors:true,metalness:.08,roughness:.54});
  const ink=0x1a1b1e, rim=0x404146, coal=0x101113;
  alloy.metalness=.89;
  alloy.roughness=.385;
  alloy.envMapIntensity=.68;
  satin.envMapIntensity=.58;
  // Preserve the fine patina in object space.
  for (const mat of [alloy,satin]) mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 labPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlabPosition=position;');
    shader.fragmentShader = `
      varying vec3 labPosition;
      float labRand(vec3 p) {
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float labNoise(vec3 p) {
        vec3 i=floor(p), t=fract(p); t=t*t*(3.-2.*t);
        vec3 x=vec3(1.,0.,0.),y=x.zxy,z=x.yzx;
        return mix(mix(mix(labRand(i),labRand(i+x),t.x),mix(labRand(i+y),labRand(i+x+y),t.x),t.y),
          mix(mix(labRand(i+z),labRand(i+z+x),t.x),mix(labRand(i+z+y),labRand(i+z+x+y),t.x),t.y),t.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 lp = labPosition;
      float fleck = labNoise(lp*980.)-.5;
      float age = labNoise(lp*123.)-.5;
      diffuseColor.rgb *= 1.+.19*fleck+.10*age;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.071*fleck+.043*age,.18,.88);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      // A grazing edge picks up the gallery green as the visitor looks
      // at the bluing. The grip and the held model have zero emission.
      float edgeLight=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      totalEmissiveRadiance*=.19+.81*edgeLight*edgeLight;
    `);
  };
  const batches = new Map();
  function group(name,u,v) {
    const g=new T.Group(); g.name=name; g.position.copy(point(u,v)); root.add(g); return g;
  }
  // Batch static surfaces by node and finish, preserving independent scene nodes.
  function add(geo, color=ink, node=root, material=alloy) {
    if(!batches.has(node)) batches.set(node,new Map());
    const map=batches.get(node);
    if(!map.has(material)) map.set(material,{p:[],n:[],c:[],i:[]});
    const b=map.get(material), start=b.p.length/3, {position:p, normal:n}=geo.attributes;
    const tint=new T.Color(color);
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const v=point(z,y,x).sub(node.position);
      b.p.push(v.x,v.y,v.z); b.n.push(n.getX(j),n.getY(j),n.getZ(j));
      const k=(1+.055*Math.sin(3*x+1.3*z+4*y));
      b.c.push(tint.r*k,tint.g*k,tint.b*k);
    }
    for(let j=0;j<(geo.index?.count??p.count);j++) b.i.push(start+(geo.index?geo.index.getX(j):j));
    geo.dispose();
  }
  function panel(path,depth,bevel,color=ink,node=root,x=0,material=alloy,tilt=0,center=0) {
    const shape=new T.Shape(path.map(p=>new T.Vector2(...p)));
    const geo=new T.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelEnabled:bevel>0,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:3});
    geo.translate(0,0,bevel-depth/2).rotateY(-pi/2).translate(x,0,0);
    if(tilt) geo.rotateZ(tilt).translate(0,center,0);
    add(geo,color,node,material);
  }
  function spun(a,b,h,r,bev,color=ink,node=root,count=20,material=alloy) {
    const section=[[0,a],[r-bev,a],[r,a+bev],[r,b-bev],[r-bev,b],[0,b]];
    const geo=new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),count);
    geo.rotateX(pi/2).rotateZ(pi/count).translate(0,h,0);
    add(geo,color,node,material);
  }
  function stud(u,v,w,r,color=rim) {
    add(new T.CylinderGeometry(r,r,2*w,12).rotateZ(pi/2).translate(0,v,u),color);
  }
  function stroke(path,r,color=ink,node=root,steps=14,sides=7) {
    const curve=new T.CatmullRomCurve3(path.map(([u,v])=>new T.Vector3(0,v,u)));
    add(new T.TubeGeometry(curve,steps,r,sides,false),color,node);
  }
  const hammer=group('hammer',25,9);
  const trigger=group('trigger',14,-9);
  {
    const drum=group('cylinder',8,4.8);
    spun(-44,1,10,3.65,.23,ink,root,28);
    spun(-6,0,10,4.22,.23);
    panel([[-33,6.7],[-4,7],[-3,-2],[-8,1],[-14,3],[-22,5]],3.5,.15);
    spun(-31,-4,6.15,1.2,.14,rim,root,12);
    panel([[-5,13],[-2,16],[0,16.8],[17,16.8],[20,16],[23,10],[26,5],[31,3],[30,-14],[20,-13],[19,-11],[16,-5],[20,1],[17,11],[16,14.5],[1,14.5],[-.6,12],[-.6,-4],[0,-5],[17,-5],[19,-11],[15,-10],[-3,-9],[-5,-7]],6.6,.23);
    spun(-.25,15.4,4.8,9.15,.4,ink,drum,36);
    spun(15.35,16.15,4.8,8.85,.17,rim,drum,24);
    add(new T.SphereGeometry(1,20,10).scale(3.4,9.2,9.25).translate(0,4.8,17.5),ink,drum);
    for(let i=0;i<6;i++) {
      const path=[[.55,-2],[8,-2]];
      for(let k=-3;k<=4;k++)path.push([8+2*Math.cos(k*pi/8),2*Math.sin(k*pi/8)]);
      path.push([.55,2]);
      panel(path,.34,.08,coal,drum,-9.05,alloy,i*pi/3+.16,4.8);
    }
    panel([[21,7],[22,13],[25,11],[27,11.2],[30,14.8],[32,16],[35,16],[36.5,14.9],[33,14.3],[29,9.2],[26,6],[26,2]],3.2,.26,rim,hammer);
    panel([[26,2],[32,2],[32,-4],[32.6,-9],[34,-14],[36,-18],[42,-26],[43,-29],[42,-30],[26,-32],[25,-31],[21,-19],[18,-15],[15,-12],[16,-7],[26,-8]],6.8,.45);
    panel([[26,1],[30.8,1],[31,-6],[32,-12],[35,-19],[41,-26.5],[41.6,-28.8],[26.4,-30.6],[22.1,-18],[18.3,-13.5],[19,-12],[23,-12],[25,-10],[26,-8]],9.4,.57,0x141416,root,0,satin);
    stud(30,-18,4.78,1.35,ink); stud(30,-18,4.88,.66);
    stroke([[4,-9],[6,-16],[9,-19],[15,-19.2],[20,-16],[20,-12]],.77,ink,root,22,8);
    stroke([[14.5,-9],[12.3,-12],[12.8,-15],[14.7,-16.4]],.72,rim,trigger,10);
    for(const [u,v] of [[-2,-6],[15,-7.5],[22,-10],[-2,1]]) stud(u,v,3.38,.76);
    // Bevelled black cradle. The low silver edges pick up the silhouette
    // of the folded light, keeping the dark shape intact with the glow off.
    panel([[8.5,16.46],[11.84,17.44],[14.36,18.64],[16.42,18.4],[19.93,16.5]],5.82,.12,coal);
    panel([[11.86,17.14],[14.05,19.03],[15.34,19.06],[18.37,17.1]],2.34,.12,ink);
    for(const sign of [-1,1]){
      panel([[10.28,16.95],[13.84,18.75],[14.36,19.47],[15.01,19.47],[17.97,16.95]],.62,.1,ink,root,2.49*sign);
      panel([[11.08,17.31],[13.8,18.79],[14.38,19.58],[14.93,19.58],[14.51,18.99]],.37,.046,rim,root,2.49*sign);
    }
    panel([[-42.24,13.23],[-40.52,14.27],[-37.13,14.27],[-34.82,13.23]],2.47,.12,ink);
    panel([[-41.23,13.93],[-40.15,18.14],[-39.43,19.08],[-38.96,19.08],
           [-38.18,17.83],[-37.61,15.31],[-35.53,13.84]],1.48,.09,ink);
    for(const sign of [-1,1]) {
      panel([[-40.15,18.11],[-39.44,19.16],[-38.98,19.16],[-38.12,17.8],
             [-38.95,18.6],[-39.46,18.6]],.22,.043,rim,root,.71*sign);
    }
  }
  const marker=new T.Object3D();
  marker.name='muzzle';marker.position.copy(point(-44,10));root.add(marker);
  for(const [node, finishes] of batches) for(const [mat,b] of finishes) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
    g.setIndex(b.i); g.computeBoundingSphere();
    const mesh=new T.Mesh(g,mat);
    mesh.name=node.name+' / '+mat.name;
    mesh.castShadow=mesh.receiveShadow=true;
    node.add(mesh);
  }
  mountSight(T,group('hologram',14.55,19.07),scale);
  return root;
}

// One indexed mesh. Each silhouette is a range in that mesh, so changing
// the sight needs neither a new shader nor a second pass.
function mountSight(T,halo,scale){
  const level=6.82, reach=8.4, fork=(53.71-reach)*scale;
  const offset=new T.Vector3(0,level*scale,-reach*scale);
  const run=.80-scale*(29-14.55+reach);
  const toe=new T.Vector3(0,0,-fork), tip=new T.Vector3(0,0,-run);
  const material=new T.ShaderMaterial({
    name:'Continuous jade',transparent:true,depthWrite:false,toneMapped:false,
    side:T.DoubleSide,forceSinglePass:true,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{
      offset:{value:offset}, fork:{value:fork}, lengthLocal:{value:run},
      spine:{value:[new T.Vector3(),toe,tip]}, miss:{value:0}
    },
    vertexShader:`
      attribute vec3 prevPoint,nextPoint;
      attribute vec4 stroke;
      uniform float fork,lengthLocal;
      uniform vec3 offset;
      varying vec4 ink;
      vec4 projectSight(vec3 p){
        // A close hit shortens the paired rails to their common tip.
        // The flight segment starts at that exact point, even at zero length.
        float endZ=max(lengthLocal,0.);
        if(p.z < -fork-.0001) p.z=-endZ;
        else if(p.z < 0.) p.z*=min(endZ/fork,1.);
        return projectionMatrix*modelViewMatrix*vec4(p+offset,1.);
      }
      vec2 unitDir(vec2 d){return d*inversesqrt(max(dot(d,d),1e-16));}
      void main(){
        vec4 p=projectSight(position);
        ink=stroke;
        if(stroke.w==1.){
          // Extrude each 3D centre line at projected pixel aspect. The
          // neighbouring segments share the miter, including along a curve.
          vec4 a=projectSight(prevPoint),b=projectSight(nextPoint);
          vec2 aspect=vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
          vec2 before=unitDir((p.xy*a.w-a.xy*p.w)*aspect);
          vec2 after=unitDir((b.xy*p.w-p.xy*b.w)*aspect);
          vec2 along=unitDir(before+after);
          float join=max(dot(along,before),dot(along,after));
          vec2 normal=vec2(-along.y,along.x)/max(.58,join);
          float width=.015*p.w;
          p.xy+=normal*stroke.x*width/aspect;
          // Linear across the screen, including the distant end of the ray.
          ink.xyz*=p.w;
        }
        gl_Position=p;
      }`,
    fragmentShader:`
      varying vec4 ink;
      uniform float miss;
      void main(){
        vec3 jade=vec3(.034,1.,.426), radiance;
        if(ink.w<.5){
          radiance=ink.rgb;
        }else if(ink.w<1.5){
          vec3 path=ink.xyz*gl_FragCoord.w;
          float d=path.x;
          float px=length(vec2(dFdx(d),dFdy(d)));
          float r=sqrt(.0064+.22*px*px);
          float core=exp(-d*d/(r*r));
          float haze=.18*exp(-18.*d*d)+.047*exp(-4.8*abs(d));
          float fade=1.-miss*smoothstep(.23,1.,path.z);
          radiance=(vec3(.185,1.14,.614)*core+jade*haze)*path.y*fade;
        }else{
          // A cut lozenge in the curved sight, a pinpoint in the wedge.
          float d=ink.w<2.5?dot(abs(ink.xy),vec2(1.)):length(ink.xy);
          float f=max(.03,.5*fwidth(d));
          float hard=1.-smoothstep(.29-f,.29+f,d);
          radiance=vec3(.51,1.24,.83)*hard+jade*.39*exp(-6.4*d*d);
        }
        gl_FragColor=vec4(radiance,1.);
      }`
  });
  const points=[],prev=[],next=[],style=[],index=[],ranges={};
  const P=(x,h,z)=>new T.Vector3(x,h-level,z+reach).multiplyScalar(scale);
  function vertex(p,info,a=p,b=p){
    points.push(...p.toArray());prev.push(...a.toArray());next.push(...b.toArray());
    style.push(...info);
    return points.length/3-1
  }
  function thread(path,power=1,beam=false){
    const start=points.length/3,closed=path[0]===path.at(-1);
    for(let i=0;i<path.length;i++){
      const p=path[i],alpha=typeof power==='function'?power(i/(path.length-1)):power;
      const a=path[i-1]||(closed?path.at(-2):p),b=path[i+1]||(closed?path[1]:p);
      for(const k of [-1,1]) vertex(p,[k,alpha,beam&&i===path.length-1?1:0,1],a,b);
      const j=start+2*i;
      if(i)index.push(j-2,j-1,j,j,j-1,j+1)
    }
  }
  function glass(a,b,c,k){
    const tint=[.039*k,k,.52*k,0];
    index.push(vertex(a,tint),vertex(b,tint),vertex(c,tint))
  }
  function jewel(center,w,h,mode){
    const j=points.length/3;
    for(let v of [-1,1])for(let u of [-1,1]){
      const p=center.clone();p.x+=w*u*scale;p.y+=h*v*scale;
      vertex(p,[u,v,0,mode])
    }
    index.push(j,j+1,j+2,j+1,j+2,j+3)
  }
  // Quill. A cut heel opens into two long shoulders. The upper tangents
  // flatten where the filament merges, keeping the negative space intact.
  const heel=P(0,.05,.34),heart=P(0,2.97,.9),wings=[];
  for(const side of [-1,1]){
    const rail=new T.CubicBezierCurve3(
      P(side*2.46,2.50,-.04),P(side*2.45,6.30,-3.1),
      P(side*1.86,level,-12.4),P(side*1.19,level,-23.7)
    ).getPoints(13);
    const ribbon=new T.CubicBezierCurve3(
      rail.at(-1),P(side*.58,level,-34.1),P(0,level,-43.8),toe
    ).getPoints(7);
    wings.push([...rail,...ribbon.slice(1)]);
    glass(heel,heart,rail[0],side<0?.128:.068);
    for(let i=0;i<rail.length-1;i++){
      glass(heart,rail[i],rail[i+1],(side<0?.036:.073)*(1-i/12)**2)
    }
  }
  thread([...wings[0].reverse(),heel,...wings[1]],t=>.94-.41*T.MathUtils.smoothstep(Math.abs(2*t-1),.64,1.));
  jewel(heart,1.28,2.49,2);
  thread([toe,tip],t=>1.-.26*t,true);
  ranges.quill=[0,index.length];

  // Wedge uses the centre of its rear aperture as the emitter. Five
  // strands meet on the optical axis, then only the centreline continues.
  const halfW=2.08*scale,halfH=(level-.49)*scale*.5;
  const wedgeEye=new T.Vector3(0,.49*scale+halfH,.08*scale);
  const dot=new T.Vector3(),meeting=new T.Vector3(0,0,-.385);
  const rear=[];
  for(const side of [-1,1]){
    const high=new T.Vector3(side*halfW,halfH+side*.52*scale,0),low=new T.Vector3(side*halfW,-halfH,0);
    rear.push({high,low});
    // Dim at the common vertex so the additive strands don't burn white.
    thread([high,meeting],t=>(side<0?.75:.61)*(1.-.93*t));
    thread([low,meeting],t=>(side<0?.64:.53)*(1.-.93*t));
    glass(high,low,meeting,side<0?.032:.014)
  }
  thread([rear[0].high,rear[1].high,rear[1].low,rear[0].low,rear[0].high],.78);
  glass(rear[0].high,rear[1].high,meeting,.024);
  jewel(dot,1.33,1.33,3);
  thread([dot,meeting,tip],t=>t===0?1.09:t<1?.98:.74,true);
  ranges.wedge=[ranges.quill[1],index.length-ranges.quill[1]];

  const geo=new T.BufferGeometry();
  for(const [attr,data,size] of [['position',points,3],['prevPoint',prev,3],['nextPoint',next,3],['stroke',style,4]])
    geo.setAttribute(attr,new T.Float32BufferAttribute(data,size));
  geo.setIndex(index);
  const mesh=new T.Mesh(geo,material);
  mesh.name='hologram / Continuous jade';mesh.renderOrder=2;mesh.frustumCulled=false;
  halo.add(mesh);
  halo.userData.setSight=value=>{
    const key=value==='wedge'?'wedge':'quill';
    const wedge=key==='wedge',u=material.uniforms;
    u.offset.value=wedge?wedgeEye:offset;
    u.fork.value=wedge?-meeting.z:fork;
    u.spine.value[1]=wedge?meeting:toe;
    halo.userData.sightHeight=halo.position.y+u.offset.value.y;
    geo.setDrawRange(...ranges[key]);halo.userData.sight=key;
    return key
  };
  halo.userData.setSight('quill');
  halo.visible=false;
}
