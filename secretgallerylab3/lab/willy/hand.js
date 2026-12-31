// Right glove. All profiles here are in millimetres relative to Willy's grip.
export function createHand(T) {
  const root=new T.Group();root.name="Willy's glove";
  const material=new T.MeshStandardMaterial({name:"Saddle leather",vertexColors:true,metalness:.018,roughness:.61,envMapIntensity:.65});
  // Fine leather pores and broader weathering, fixed in object coordinates.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 clothP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothP=position;');
    shader.fragmentShader=`
      varying vec3 clothP;
      float pore(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float patina=pore(floor(clothP*1430.))-.5;
      float crease=.035*sin(dot(clothP,vec3(54.,78.,184.))+2.1*sin(123.*clothP.y));
      diffuseColor.rgb*=1.+.25*patina+crease;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor+=.12*patina;
    `);
  };
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),tau=Math.PI*2;
  const leather=0x362b23,welt=0x211b17,edge=0x5a4333,cord=0x8c6442,sleeve=0x252626;
  let p=[],c=[],idx=[];
  function finish(name,pivot=V()){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();
    g.translate(-pivot.x,-pivot.y,-pivot.z).scale(.001,.001,.001);
    const node=new T.Mesh(g,material);
    node.name=name;node.position.copy(pivot).multiplyScalar(.001);
    root.add(node);p=[];c=[];idx=[];return node;
  }
  // Parallel-transport the section down the finger, keeping the joint ridges soft.
  function loft(path,color,N=12,ref=V(0,1,0),fold=.0,track=null,dir=null){
    let u=ref.clone();const rgb=new T.Color(color),v=V(),a=V();
    const rows=path.map(k=>V(...k));
    for(let j=0;j<rows.length;j++){
      const [, , ,w,h=w,tone=1]=path[j],start=p.length/3;
      const tangent=dir||rows[Math.min(j+1,rows.length-1)].clone().sub(rows[Math.max(j-1,0)]).normalize();
      v.crossVectors(tangent,u).normalize();u.crossVectors(v,tangent);
      for(let i=0;i<N;i++){
        const theta=i/N*tau,x=Math.cos(theta),y=Math.sin(theta);
        const ripple=1+fold*(.76*Math.sin(theta*4+j*.87)+.41*Math.sin(theta*7-j*2.04));
        a.copy(rows[j]).addScaledVector(u,x*w*ripple).addScaledVector(v,y*h*ripple);
        if(track)track(a,i,j);
        p.push(a.x,a.y,a.z);
        const k=tone*(.87+.13*x+.052*Math.sin(j*2.1+theta*7)+.04*Math.cos(j*.8+i));
        c.push(rgb.r*k,rgb.g*k,rgb.b*k);
        if(j){const other=(i+1)%N;idx.push(start-N+i,start-N+other,start+i,start+i,start-N+other,start+other)}
      }
    }
  }
  // Palm around the backstrap. First radii sit transversely across the glove.
  loft([[33,-5,-32,.3],[34,-5,-29,19,7,.72],[33,-3,-22,29,12],
    [31,-6,-12,34,14],[27,-7,1,38,16],[21,-6,14,41,22],[19,-7,26,40,29],
    [17,-8,37,38,34,1.07],[17,-11,47,34,33],[20,-15,59,32,33,.9],
    [25,-19,72,30,32,.84],[29,-20,89,27,28],[31,-21,93,.1]],leather,20,V(0,1,0),.024);
  // Curled remaining fingers and rolled edge seams.
  for(let f=0;f<3;f++){
    const y=-9-17*f,z=5.5*f,r=[10.4,10.1,9.1][f];
    const pts=[[33,y,1+z,.3],[36,y,-14+z,r],[33,y,-26+z,r+1],[28,y,-32+z,r],
      [23,y,-35+z,r-.8,r,.69],[19,y,-37+z,r+1],[9,y,-39+z,r],
      [1,y,-39+z,r-.8,r,.64],[-5,y,-38+z,r+.2],[-16,y+1,-34+z,r],
      [-21,y+2,-28+z,r-.5],[-24,y+3,-21+z,r-.9,r-.9,.76],
      [-24,y+5,-10+z,r-.8],[-23,y+6,-3+z,r*.87],[-21,y+7,1+z,r*.57],[-20,y+7,3+z,.1]];
    loft(pts,leather,12,V(0,1,0),.018);

  }
  // The web bridges the rounded grip and turns into the thumb along the left side.
  const seam=[];
  loft([[15,-15,49,.2],[9,-10,43,25,18],[3,-2,37,29,19],[-3,8,34,30,21],
    [-10,21,23,23,18],[-11,31,15,17,16],[-14,35,8,15,15],
    [-16,36,3,14,14],[-17,35,0,13.6,13.5,.71],[-17,35,-3,14,14],
    [-18,34,-7,13.5,13.8,.87],[-19,32,-12,13.6,13.5,1.15],[-20,30,-20,12.6,12.4],
    [-21,26,-29,11.1,11.8],[-21,24,-34,9.2,9.4],[-20,23,-38,7.4,7.6],
    [-19,22,-40,.6]],leather,20,V(0,1,0),.017,(a,i,j)=>{
      if(i===16 && j>2)seam.push([a.x,a.y,a.z,j===3?.12:.8]);
    });
  loft(seam,welt,7);
  loft(seam.map(([x,y,z,r])=>[x-.36,y+.5,z,r*.56]),edge,6);
  // Soft creases near the wrist and a double welt on the gauntlet.
  loft([[19,-12,38,26,31],[22,-13,47,31,34,.8],[24,-15,51,33,34],[25,-16,53,31,33,.53],
    [26,-17,57,33,35],[27,-18,61,31,33,.64],[28,-19,67,34,36],[30,-20,71,34,35,.7],
    [33,-21,83,34,37],[37,-22,95,36,38,.52],[39,-22,99,33,36,.4]],leather,24,V(0,1,0),.05);
  loft([[27,-19,59,30,32,.4],[27,-19,61,35,38],[28,-19,62,37,39.5,1.25],[28.5,-19,63.7,37.5,39.9,.78],
    [29,-19.5,66,37.3,39.8,.93],[29.25,-19.5,66.6,37.6,40,2.4],[29.45,-19.5,67.2,37.2,39.8,.85],
    [34,-21.6,83.5,37.9,41,.86],[34.25,-21.7,84,38.4,41.2,2.4],[34.45,-21.8,84.5,37.9,41,.86],
    [35,-22,87,38,41.2],[35.4,-22,88,38.5,41.6,1.21],[36,-22,90,36,40,.69],
    [37,-22,94,34,37,.39]],welt,24,V(0,1,0),0,null,V(.32,-.12,1).normalize());
  // Antique brass snap recessed into the cuff.
  loft([[-6,1,83,6.4],[-7,2,83,6.3,6.3,.48],[-8,3,83,5.4],[-8.7,3.7,83,4.6,4.6,1.56],
        [-9,4,83,3.8,3.8,.71],[-9.6,4.6,83,1.2],[-9.7,4.7,83,.05]],cord,14,V(0,0,1));
  // Broken twill outline under the rolled coat sleeve.
  loft([[36,-21,78,32,34,.64],[37,-22,83,36,39],[38,-23,88,41,43],[40,-24,94,43,44],
      [42,-25,97,39,40,.45],[43,-26,100,42,44],[45,-27,106,44,44],
      [47,-28,114,40,42,.53],[50,-30,126,43,46],[52,-31,131,48,49],
      [55,-33,138,45,45,.52],[64,-37,164,48,52],[82,-47,218,54,61],[114,-86,315,61,68]],sleeve,24,V(0,1,0),.08);
  finish('Glove and sleeve');
  // Index finger flexes as a separate batch around its knuckle.
  loft([[33,12,-7,.1],[35,13,-12,8],[35,13,-20,11],[32,13,-29,10],[30,13,-34,9,10,.72],
    [29,13,-39,10],[28,13,-47,10],[22,13,-56,10.8],[13,13,-61,9],
    [7,13,-62,8.6,9,.73],[-1,13,-63,9.2],[-7,13,-62,8.8],[-12,13,-61,6],[-15,13,-60,.2]],leather,12,V(0,1,0),.015);
  const index=finish('Index finger',V(34,13,-22));
  return {root,update(t=0){index.rotation.y=.116*Math.min(1,Math.max(0,t))},
    dispose(){root.removeFromParent();root.children.forEach(m=>m.geometry.dispose());material.dispose()}}
}
