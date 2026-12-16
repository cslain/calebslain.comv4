// LAB.1 edit note (Dec 16): the only change to the module as delivered is one line after the onBeforeCompile loop below that gives
// each of its two patched materials (Patina, Satin) its own customProgramCacheKey (project code rule: every material with
// onBeforeCompile needs one, or the browser shares a program between materials whose shaders differ). Everything else is as delivered.
// CALEBSLAIN.COM  /  LAB.1 Desert  /  Three.js r170
// Two original, static gallery sculptures. No textures, loaders, DOM or render loop.
// Use buildGun(THREE) for 02, or buildGun(THREE, {design:'rifle'}) for 01.
function buildGun(THREE, {design='revolver', hologram=true}={}) {
  const T = THREE, long = design === 'rifle', pi = Math.PI;
  const root = new T.Group();
  root.name = 'LAB1-' + (long ? '01' : '02');
  // Map the side-profile drawing into the gallery's coordinate space.
  const scale = long ? .0102 : .00345;
  const [ox,oy] = long ? [23,0] : [29,-17];
  const point = (u,v,w=0) => new T.Vector3(w*scale,(v-oy)*scale,(u-ox)*scale);
  const alloy = new T.MeshStandardMaterial({name:'Patina',vertexColors:true,metalness:.74,roughness:.34});
  const satin = new T.MeshStandardMaterial({name:'Satin',vertexColors:true,metalness:.08,roughness:.54});
  const jade = new T.MeshBasicMaterial({name:'Jade',vertexColors:true,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const ink=long?0x353a44:0x1a1b1e, rim=long?0x646870:0x404146;
  const coal=long?0x17191e:0x101113, walnut=0x59331e, honey=0xae803e;
  if(!long) {
    alloy.metalness=.89;
    alloy.roughness=.385;
    alloy.envMapIntensity=.68;
    satin.envMapIntensity=.58;
  }
  // Fine patina and wavy grain in object space. Standard vertex colors are
  // also present, so the palette survives export without the shader detail.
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
      if(diffuseColor.r>diffuseColor.g*2.6) {
        vec3 q=lp*vec3(238.,370.,12.);
        q.y+=7.*labNoise(lp*16.)+.48*labNoise(lp*84.);
        float bands=labNoise(q)+.44*labNoise(q*2.25);
        diffuseColor.rgb*=vec3(.24,.23,.25)+.75*bands;
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.071*fleck+.043*age,.18,.88);
    `);
  };
  for (const mat of [alloy,satin]) mat.customProgramCacheKey = () => 'lab1-desert-' + mat.name;   // LAB.1 edit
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
      const grain= color===walnut ? .90+.22*Math.sin(y*5+.38*z+Math.sin(z*.3)+x)+.12*Math.sin(y*13+z*.74) : 1;
      const k=material===jade?1:grain*(1+.055*Math.sin(3*x+1.3*z+4*y));
      b.c.push(tint.r*k,tint.g*k,tint.b*k);
      if(material===jade) b.c.push(alpha);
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
  const hammer=group('hammer',long?16:25,long?4:9);
  const trigger=group('trigger',long?16:14,long?0:-9);
  if (!long) {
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
    // Dark enamel plinth and brushed shoulders for the light sculpture.
    panel([[10,16.5],[11.9,17.96],[18.1,17.96],[20,16.5]],6.42,.14,coal);
    panel([[11.6,17.65],[12.55,18.2],[17.48,18.2],[18.4,17.65]],6.06,.09,ink);
    for(const side of [-1,1]) {
      panel([[12.6,18.1],[13.76,19.04],[15.31,19.04],[16.5,18.1]],.92,.09,rim,root,side*2.53);
    }
    // The metallic silhouette remains visible when the light layer is hidden.
    panel([[-42.2,13.2],[-41.1,14.43],[-37.1,14.43],[-35.7,13.2]],2.88,.12,ink);
    panel([[-41.04,14.28],[-40.26,18.68],[-39.97,18.99],[-38.36,18.99],
           [-37.93,18.6],[-37.93,16.1],[-36.76,14.28]],1.72,.105,ink);
    for(const side of [-1,1]) {
      panel([[-40.28,18.73],[-39.97,19.12],[-38.42,19.12],[-37.95,18.59],
             [-37.95,17.88],[-38.44,18.45],[-39.92,18.45]],.24,.045,rim,root,side*.8);
    }
  } else {
    const lever=group('lever',17,-1);
    spun(-50,3,3.9,1.22,.06,ink,root,8);
    spun(-48.6,-20,2.09,.82,.07,ink,root,14);
    spun(-48.55,-47.35,2.09,.87,.07,rim,root,14);
    spun(-23.7,3.4,2.12,1.83,.32,walnut,root,24,satin);
    spun(-21.05,-20.13,2.12,1.93,.07,honey);
    spun(2.15,3.47,2.12,1.93,.07,rim);
    panel([[2.9,.25],[3,4.94],[4,5.19],[14.6,5.19],[16.6,5.58],[18.8,4.17],[18,-.11],[13.4,-.33],[11.1,.16]],3.86,.15);
    panel([[5.65,.93],[5.65,4.7],[15.4,4.7],[15.55,4.45],[14.87,4.02],[14.45,3.36],[14.34,2.59],[14.52,1.91],[14.91,1.29],[15.82,.61],[15.71,.36],[14.3,.53],[12.9,.1],[11.75,.88]],4.03,.05,honey);
    for(const [u,v] of [[4.48,1.48],[4.48,4.05],[16.7,1.27],[12.93,.66]]) stud(u,v,2.06,u===12.93?.19:.29);
    panel([[18.23,4.57],[20,4.08],[19.25,-.74],[17.58,-.34]],3.78,.12,rim);
    panel([[19.24,4.36],[25,2.91],[28,2.45],[29.1,2.56],[30.81,2.97],[33.34,3.01],[46,2.42],[48.8,2.18],[48.33,-9.98],[44,-8.6],[32,-4.62],[18.6,-.48]],3.69,.48,walnut,root,0,satin);
    panel([[48.02,2.34],[49.34,2.12],[49.97,1.45],[49.36,-9.48],[48.84,-10.22],[47.5,-9.87]],3.91,.17,rim);
    stroke([[11.22,.3],[12.06,-.77],[13.19,-3.65],[15.6,-4.15],[17.42,-2.89],[17.81,-.88],[17.32,.29]],.33,rim,lever,24);
    stroke([[17.64,-1.51],[18.98,-1.68],[24.73,-3.53],[25.8,-4.62],[25.55,-6.02],[24.65,-6.65],[22.55,-6.07],[17.8,-4.39],[17.26,-3.26]],.32,rim,lever,32);
    stroke([[15.81,.01],[16.05,-1.94],[15.3,-3.05]],.21,ink,trigger,10);
    stroke([[15,4.24],[16.12,5.6],[17.54,7.13],[18.81,7.17]],.46,rim,hammer,12);
    panel([[-47.82,4.82],[-47.44,6.01],[-46.18,6.01],[-45.88,4.82]],.73,.06);
    panel([[-10.98,4.91],[-8,5.42],[-6.5,5.4],[-6.14,6.26],[-5.29,6.26],[-5.11,4.91]],1.01,.06);
  }
  const marker=new T.Object3D();
  marker.name='muzzle'; marker.position.copy(long?point(-50,3.9):point(-44,10)); root.add(marker);
  // Two decorative light treatments, each drawn in local space.
  // A translucent outer stroke keeps the glow visible without a bloom pass.
  const u=long?-7:14.55, v=long?6.58:19.07, size=long?.43:1;
  const halo=group('hologram',u,v); halo.visible=hologram;
  function light(curve, radius, steps, strength=1) {
    for(const [width,alpha] of [[1,strength],[2.9,.097*strength],[6,.032*strength]]) {
      const g=new T.TubeGeometry(curve,steps,radius*size*width,5,false);
      add(g,0x1eea8c,halo,jade,alpha);
    }
  }
  if(!long) {
    // A narrow, clipped rectangle with a break in the crown. Each luminous
    // contour starts inside a silver foot, and continues into the filaments.
    const P=(x,y,z=u)=>new T.Vector3(x,y,z);
    const bar=(a,b,r,strength=1)=>light(new T.LineCurve3(a,b),r,1,strength);
    for(const side of [-1,1]) {
      const x=side*2.53;
      const outline=[P(x,v-.15),P(x,v+8.12),P(side*1.94,v+8.71),P(side*.56,v+8.71)];
      for(let k=0;k<outline.length-1;k++)bar(outline[k],outline[k+1],.119);
      for(const corner of outline.slice(1,3)) {
        add(new T.SphereGeometry(.119,8,5).translate(corner.x,corner.y,corner.z),0x1eea8c,halo,jade);
      }
      // Two short returns give the rectangle a small visual base.
      bar(P(x,v+.37),P(side*1.48,v+.37),.092,.9);
      light(new T.CubicBezierCurve3(P(x,v+.37),P(x,v+.32,11.9),
        P(side*.53,19.24,-32),P(side*.33,19.21,-38.19)),.084,12,.74);
    }
    // Three faceted accents share the hologram's visibility and material.
    function diamond(y,z,width,height,color) {
      const gem=new T.OctahedronGeometry().scale(width,height,width*.88).translate(0,y,z);
      add(gem,color,halo,jade);
    }
    diamond(v+8.7,u,.35,.66,0xaaffdb);
    diamond(v+.39,u,.40,.56,0x65ffc1);
    diamond(23.52,-39.16,.30,.44,0x65ffc1);
    // A bright core in the enamel, with a translucent jade edge.
    add(new T.BoxGeometry(.89,.24,1.82).translate(0,19.16,-39.16),0x34ff9c,halo,jade);
    bar(P(0,19.24,-40.05),P(0,19.24,-38.15),.205);
    bar(P(0,17.75,-37.8),P(0,18.99,-37.8),.19);
    add(new T.SphereGeometry(.21,10,6).translate(0,18.91,-37.8),0x64ffb4,halo,jade);
  } else {
    const reach=39.8;
    for (const side of [-1,1]) {
      const arc=[];
      for(let j=0;j<=14;j++){
        const a=.11+2.51*j/14;
        arc.push(new T.Vector3(side*4.65*size*Math.sin(a),v+4.65*size*(1-Math.cos(a)),u));
      }
      light(new T.CatmullRomCurve3(arc),.156,19);
      const thread=new T.CubicBezierCurve3(
        new T.Vector3(side*3.55*size,v+1.62*size,u-.62*size),
        new T.Vector3(side*2.65*size,v+1.07*size,u-.24*reach),
        new T.Vector3(side*.45*size,v-.35*size,u-.68*reach),
        new T.Vector3(side*.16*size,v-.75*size,u-.97*reach));
      light(thread,.093,14,.64);
    }
    const gem=new T.OctahedronGeometry(1).scale(.63*size,1.26*size,.34*size).translate(0,v+8.76*size,u);
    add(gem,0x54ffad,halo,jade);
    light(new T.LineCurve3(new T.Vector3(0,v-.88*size,u-reach),
      new T.Vector3(0,v-.88*size,u-reach+2.4*size)),.19,2);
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
    if(mat===jade) mesh.renderOrder=2;
    node.add(mesh);
  }
  return root;
}
export { buildGun };
