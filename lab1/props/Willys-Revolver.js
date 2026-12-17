// LAB.1 edit note (Dec 17): one line added after the onBeforeCompile loop gives Patina and Satin their own customProgramCacheKey (project code rule). Everything else is as delivered.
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
    `);
  };
  for (const mat of [alloy,satin]) mat.customProgramCacheKey = () => 'willys-revolver-' + mat.name;   // LAB.1 edit
  // One additive material for the glass and the entire luminous thread.
  const reach=8.4, steps=40, tailSteps=18;
  const start=scale*(14.55-29-reach);
  const z=scale*(14.55-29-53.71);
  const y=scale*(19.07+17+6.82);
  const run=start+.80;
  const offset=new T.Vector3(0,y,start).sub(point(14.55,19.07));
  const spine=[];
  const jade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,vertexColors:true,name:'Continuous jade',
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{lengthLocal:{value:run},fork:{value:start-z},spine:{value:spine},offset:{value:offset}},
    vertexShader:`
      varying vec3 surface,eye; varying vec4 tint;
      uniform vec3 offset;
      uniform float lengthLocal;
      void main(){
        tint=color;
        surface=position-offset;
        if(color.a<-.5 && surface.z<0.) surface.z=-lengthLocal-.045;
        eye=inverse(modelViewMatrix)[3].xyz-offset;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(surface+offset,1.);
      }`,
    fragmentShader:`
      varying vec3 surface,eye; varying vec4 tint;
      uniform float fork;
      uniform vec3 spine[${steps+tailSteps+3}];
      uniform mat4 modelViewMatrix,projectionMatrix;
      uniform vec3 offset;
      // Find the nearest point on the projected curve. All segments contribute
      // to one distance field so neither the glow nor the core doubles at joins.
      void segment(vec3 r, vec3 p, vec3 q, inout vec3 hit){
        vec3 v=q-p, a=p-eye;
        vec3 u=v-r*dot(r,v);
        float t=clamp(-dot(a,u)/max(dot(u,u),1e-15),0.,1.);
        vec3 d=a+v*t;
        float depth=dot(d,r);
        vec3 off=d-depth*r;
        float ds=dot(off,off);
        if(ds<hit.x && depth>0.) hit=vec3(ds,depth,-mix(p.z,q.z,t));
      }
      void nearest(vec3 r, float signX, bool nearFold, inout vec3 hit){
        vec3 flip=vec3(signX,1.,1.);
        if(nearFold){
          segment(r,spine[0],spine[1]*flip,hit);
          // Skip blocks whose projected bounds miss the sample.
          for(int i=1;i<=${steps};i+=5){
            vec3 p=spine[i]*flip, q=spine[i+5]*flip;
            vec3 mid=.5*(p+q)-eye;
            if(length(cross(mid,r))>.5*length(q-p)+min(.019,sqrt(hit.x)))continue;
            for(int j=1;j<=5;j++){
              vec3 v=spine[i+j]*flip;
              segment(r,p,v,hit);p=v;
            }
          }
        }
        vec3 p;
        for(int i=${steps+1};i<=${steps+tailSteps};i+=3){
          p=spine[i]*flip;
          vec3 q=spine[i+3]*flip;
          vec3 mid=.5*(p+q)-eye;
          if(length(cross(mid,r))>.5*length(q-p)+min(.019,sqrt(hit.x)))continue;
          for(int j=1;j<=3;j++){
            vec3 v=spine[i+j]*flip;
            segment(r,p,v,hit);p=v;
          }
        }
      }
      vec3 profile(float d,float s,float px){
        float core=mix(.00034,.00053,smoothstep(0.,fork*.85,s));
        core=max(core,.54*px);
        float w=sqrt(core*core+.23*px*px);
        float a=exp(-d*d/(w*w))*min(1.,core/w+.19);
        float glow=.29*exp(-d*d/(5.*w*w))+.104*exp(-d/.0021)+.019*exp(-d/.006);
        float ease=smoothstep(-.014,.030,s);
        glow*=mix(.55,1.,ease);
        return mix(vec3(.14,.89,.54),vec3(.39,1.02,.75),ease)*a+vec3(.05,1.,.64)*glow;
      }
      void main(){
        // The jade folds use nonnegative alpha. The field shell uses -1.
        if(tint.a>-.5){
          gl_FragDepth=gl_FragCoord.z;
          gl_FragColor=tint;
          #include <colorspace_fragment>
          return;
        }
        vec3 ray=normalize(surface-eye);
        float footprint=max(length(dFdx(ray)),length(dFdy(ray)));
        vec3 hit=vec3(1.,0.,0.);
        segment(ray,spine[${steps+tailSteps+1}],spine[${steps+tailSteps+2}],hit);
        vec3 rel=vec3(0.,-.010,.015)-eye;
        bool closeToFold=length(cross(rel,ray))<.040;
        if(closeToFold || length(cross(eye,ray))<fork+.030){
          nearest(ray,-1.,closeToFold,hit);
          nearest(ray, 1.,closeToFold,hit);
        }
        float d=hit.y;
        vec3 result=profile(sqrt(hit.x),hit.z,max(.00001,footprint*d));
        if(result.g<.001)discard;
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(offset+eye+ray*d,1.);
        gl_FragDepth=.5+.5*clip.z/clip.w;
        gl_FragColor=vec4(result,1.);
      }`
  });
  const batches = new Map();
  function group(name,u,v) {
    const g=new T.Group(); g.name=name; g.position.copy(point(u,v)); root.add(g); return g;
  }
  // Batch static surfaces by node and finish, preserving independent scene nodes.
  function add(geo, color=ink, node=root, material=alloy, alpha=1) {
    if(!batches.has(node)) batches.set(node,new Map());
    const map=batches.get(node);
    if(!map.has(material)) map.set(material,{p:[],n:[],c:[],i:[]});
    const b=map.get(material), start=b.p.length/3, {position:p, normal:n}=geo.attributes;
    const tint=new T.Color(color);
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const v=point(z,y,x).sub(node.position);
      b.p.push(v.x,v.y,v.z); b.n.push(n.getX(j),n.getY(j),n.getZ(j));
      const k=material===jade?1:(1+.055*Math.sin(3*x+1.3*z+4*y));
      b.c.push(tint.r*k,tint.g*k,tint.b*k);
      if(material===jade) b.c.push(Array.isArray(alpha)?alpha[j]:alpha);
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
  const u=14.55,v=19.07;
  const halo=group('hologram',u,v);
  {
    // The glow is geometry and works without a bloom pass.
    const P=(x,y,z=0)=>new T.Vector3(x,v+y,u+z);
    const mint=0x48ffa9, ice=0xc2ffe5, deep=0x0de699;
    function gem(pos,w,h,shade=ice) {
      for(const [s,f] of [[1,1],[1.7,.096],[2.55,.025]])
        add(new T.OctahedronGeometry().scale(w*s,h*s,w*s).translate(...pos.toArray()),shade,halo,jade,f);
    }
    // Translucent facets are two-sided, with smooth opacity along their length.
    function facet(a,b,c,alpha,shade=deep) {
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute([...a.toArray(),...b.toArray(),...c.toArray()],3));
      g.setIndex([0,1,2,2,1,0]);g.computeVertexNormals();
      add(g,shade,halo,jade,alpha);
    }
    // A quartic with three collinear end controls flattens continuously
    // into the original beam. Both edges and the translucent faces use it.
    const base=P(0,.04,.31), heart=P(0,2.72,.84);
    const height=6.82, end=P(0,height,-53.71);
    const corner=P(1.46,height,-reach);
    const ctrl=[P(2.56,2.58,-.1),P(2.31,4.53,-.64),
      corner.clone().lerp(end,-.135),corner.clone().lerp(end,-.068),corner];
    const edge=Array.from({length:steps+1},(_,i)=>{
      const t=i/steps,k=1-t;
      return ctrl[0].clone().multiplyScalar(k**4)
        .addScaledVector(ctrl[1],4*k**3*t).addScaledVector(ctrl[2],6*k*k*t*t)
        .addScaledVector(ctrl[3],4*k*t**3).addScaledVector(ctrl[4],t**4);
    });
    for(const a of [base,...edge])spine.push(a.clone().sub(corner).add(new T.Vector3(1.46,0,0)).multiplyScalar(scale));
    for(let i=1;i<=tailSteps;i++){
      const k=1-i/tailSteps;
      spine.push(new T.Vector3(scale*1.46*k*T.MathUtils.smoothstep(k,0,.52),0,(z-start)*(1-k)));
    }
    spine.push(new T.Vector3(0,0,-run));
    for(const side of [-1,1]){
      const rail=edge.map(p=>new T.Vector3(side*p.x,p.y,p.z));
      facet(base,heart,rail[0],side<0?.19:.09,mint);
      for(let i=0;i<steps;i++){
        const soft=1-T.MathUtils.smoothstep((i+.5)/steps,.34,.97);
        facet(rail[i],rail[i+1],heart,(side<0?.058:.14)*soft,deep);
      }
    }
    facet(edge[steps],P(-1.46,height,-reach),heart,[0,0,.065],deep);
    gem(heart,.33,.68);
    // The field is shaded from inside the shell. Reverse winding so the
    // folded glass and the shell share a material and a single draw.
    const box=new T.BoxGeometry(.088,.08,run+.09).translate(0,0,-run*.5);
    const buf=batches.get(halo).get(jade), first=buf.p.length/3;
    const p=box.attributes.position;
    for(let i=0;i<p.count;i++) {
      buf.p.push(p.getX(i)+offset.x,p.getY(i)+offset.y,p.getZ(i)+offset.z);
      buf.n.push(0,1,0);buf.c.push(0,0,0,-1);
    }
    const ix=box.index.array;
    for(let j=0;j<ix.length;j+=3)buf.i.push(first+ix[j],first+ix[j+2],first+ix[j+1]);
    box.dispose();
  }
  for(const [node, finishes] of batches) for(const [mat,b] of finishes) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.c,mat===jade?4:3));
    g.setIndex(b.i); g.computeBoundingSphere();
    const mesh=new T.Mesh(g,mat);
    mesh.name=node.name+' / '+mat.name;
    mesh.castShadow=mesh.receiveShadow=mat!==jade;
    if(mat===jade) {
      mesh.renderOrder=2;
      // The shell is extended in the vertex shader. Its static sphere
      // cannot determine visibility once its endpoint changes.
      mesh.frustumCulled=false;
    }
    node.add(mesh);
  }
  halo.visible=false;
  return root;
}
