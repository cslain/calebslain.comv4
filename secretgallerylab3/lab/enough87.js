// The six Night Crossing 54 entrance studies, loaded only from the designer's
// panel or V. Reuse the live gallery's geometry classes, paper, police lights,
// wall transform and hinged carrier. Neither a second scene nor a new renderer.
export function doorStudy87({scene,pivot,stock,old,frame,door,news,edition},
 {Ni,nt,On,Kt,fn,Nt,Tt,Ae,Pg,Je,en,Mt,An,pa,ei,Xn,da,Ot,rn,zt,fs,Ke,Vt,Hd,ot,oi,Yt}){
function __mansionLight(m,glass){
 m.customProgramCacheKey=()=>glass?'SirenGlass6':'SirenStone6';
 m.onBeforeCompile=s=>{
  s.uniforms.mRed=On.red;s.uniforms.mBlue=On.blue;
  s.vertexShader='varying vec3 mLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmLocal=position;');
  s.fragmentShader='varying vec3 mLocal;uniform float mRed,mBlue;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 qM=mLocal;
    float xM=qM.x,yM=qM.y;
    vec3 flashM=vec3(1.,.019,.009)*mRed*exp(-.71*pow(abs(xM+.79),2.)-.6*pow(abs(yM-1.89),2.))
              +vec3(.013,.145,1.)*mBlue*exp(-.83*pow(abs(xM-.66),2.)-.55*pow(abs(yM-2.29),2.));
    ${glass?`
      diffuseColor.rgb=diffuseColor.rgb*.32+flashM*(.18+diffuseColor.g*3.8);
    `:`
      float edgeM=exp(-3.4*abs(abs(xM)-.87))+.49*exp(-4.*abs(yM-2.4));
      diffuseColor.rgb*=vec3(.84,.93,1.)*(.044+.12*smoothstep(.04,4.,yM))+flashM*(.11+.73*edgeM);
    `}
  `)
 }
}

function __doorDesign(id,news,stills){
 function batch(){
   const bins=new Map();
   return {add(g,m){if(!bins.has(m))bins.set(m,[]);bins.get(m).push(g)},build(root){for(const [m,gs] of bins){
     const geom=gs.length===1?gs[0]:Ni(gs,false),mesh=new nt(geom,m);mesh.castShadow=mesh.receiveShadow=false;root.add(mesh)
   }}}
 }
 const pi=Math.PI,{cos,sin,sqrt}=Math,rd=Kt(44),sides=[-1,1],fix=batch(),leaf=batch(),frame=new fn,door=new fn;
 const shade=new Nt({vertexColors:true,side:Tt}),ink=(color,boost=1)=>{const c=new Ae(color);c.multiplyScalar(boost);return c};
 const mat=(map,gain=1)=>{let m=new Nt({map,side:Tt});m.color.setScalar(gain);return m};
 const add=(g,c,mobile=false)=>{
   g=Pg(g);const p=g.attributes.position,n=g.attributes.normal;
   if(!c.isMaterial){
    const a=new Float32Array(p.count*3),k=c.isColor?c:new Ae(c);
    for(let j=0;j<p.count;j++){
     const h=p.getY(j),x=p.getX(j),y=n.getY(j),u=n.getX(j),z=n.getZ(j);
     const l=(.44+.22*z+.33*y-.14*u+.15*Math.max(0,y+.48*z))*(.67+.33*Math.min(h,1))*(.97+.03*cos(h*4+x));
     a[j*3]=k.r*l;a[j*3+1]=k.g*l;a[j*3+2]=k.b*l
    }
    g.setAttribute("color",new Je(a,3));c=shade
   }
   (mobile?leaf:fix).add(g,c)
 };
 const box=(x,y,z,w,h,d,c,m=false)=>add(new en(w,h,d).translate(x,y,z),c,m);
 const plate=(x,y,z,w,h,c,m=false)=>add(new Mt(w,h).translate(x,y,z),c,m);
 const line=(x,y,u,v,z,r,c,m=false)=>add(new en(r,Math.hypot(x-u,y-v),r).rotateZ(Math.atan2(x-u,v-y)).translate((x+u)/2,(y+v)/2,z),c,m);
 const ring=(r,w,y,z,c,span=pi,m=false)=>add(new An(r,w,8,80,span).translate(0,y,z),c,m);
 const arch=(r,w,z,d,c)=>{
   const a=pa(ei[0],r-1.08,60),b=pa(ei[0],r+w-1.08,60).reverse();
   add(Xn(da([...a,...b]),d,.002).translate(0,0,z),c)
 };
 const paint=(w,h,draw,gain=1)=>{
   const cv=Ot(w,h),ctx=cv.getContext('2d');draw(ctx,w,h);return mat(rn(cv,{repeat:false,aniso:8}),gain)
 };
 const glass=(colors,pattern=0)=>paint(512,768,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,0,h);
   colors.forEach((t,i)=>g.addColorStop(i/(colors.length-1),t));c.fillStyle=g;c.fillRect(0,0,w,h);
   if(pattern)for(let i=0;i<w;i+=9){c.fillStyle='#ecffff1c';c.fillRect(i,0,2,h);c.fillStyle='#00122344';c.fillRect(i+3,0,2,h)}
   for(let i=0;i<9000;i++){c.fillStyle=rd()<.5?'#ffffff11':'#07192112';c.fillRect(rd()*w,rd()*h,1+rd()*2,1+rd()*3)}
 });
 const black=0x101417,brass=0xcf9956,red=0xb61521,porcelain=0xd6c7ae,blue=0x173548;
 const face=[0,blue,black,0x251f1d,0x122b39][id];
 const metal=id===3?red:id===2?0xb6b6b1:brass;
 const glow=ink(0xffd496,2.45);
 const pane=glass(id===1?['#1b1e23','#434549','#222529']:id===4?['#092337','#649bae','#fff2ce']:['#131922','#53616b','#16191e'],id!==4);
 if(id===1){__mansionLight(shade,false);__mansionLight(pane,true)}
 // Aperture and leaf share the original 1.10 m opening and right-hand hinge.
 box(0,.022,.28,3.34,.044,.66,face);
 box(0,.044,.56,3.27,.012,.026,metal);
 arch(.996,.099,.034,.138,face);
 box(0,2.35,.04,2.015,.10,.15,face);
 let cap=new zt;cap.moveTo(-1,0);cap.absarc(0,0,1,pi,0,true);cap.closePath();
 const fan=new fs(cap,60),a=fan.attributes.position;
 for(let j=0;j<a.count;j++)fan.attributes.uv.setXY(j,.5+.5*a.getX(j),a.getY(j));
 add(fan.translate(0,2.396,.032),pane);
 for(let s of sides){
   box(.59*s,1.15,.03,.08,2.30,.145,face);
   box(.82*s,.245,.03,.40,.49,.107,face);
   plate(.82*s,1.39,.02,.398,1.84,pane);
   box(.826*s,.49,.08,.413,.04,.052,metal);
   box(.584*s,1.165,.106,.016,2.29,.019,metal);
 }
 box(0,1.16,.029,1.094,2.27,.088,face,true);
 for(let s of sides)box(.492*s,1.161,.084,.029,2.18,.023,metal,true);
 for(let y of [.09,2.229])box(0,y,.084,1.007,.027,.021,metal,true);
 if(id===1){
  // Palladian portico, neutral fanlight, dentils, blue lacquer.
  arch(1.085,.269,.106,.216,porcelain);arch(1.102,.035,.237,.04,brass);
  arch(1.275,.051,.218,.086,0xffedcd);
  for(let j=1;j<12;j++){let t=pi*j/12;line(.187*cos(t),2.395+.187*sin(t),.99*cos(t),2.395+.99*sin(t),.093,.022,blue)}
  for(let r of [.19,.58,.966])ring(r,.019,2.395,.099,brass);
  for(let s of sides){
   const x=1.432*s;
   add(new Ke(.127,.174,2.89,32).translate(x,1.846,.284),porcelain);
   for(let j=0;j<18;j++){let a=j*pi/9;line(x+.17*cos(a),.445,x+.127*cos(a),3.22,.284+.135*sin(a),.016,0xdfd7c7)}
   for(let [y,w,h]of [[.21,.477,.34],[.405,.43,.066],[.46,.39,.063],[3.246,.345,.075],[3.316,.394,.063],[3.385,.448,.088]])box(x,y,.27,w,h,w,porcelain);
   for(let h of [.52,3.203])add(new Ke(.172,.178,.048,32).translate(x,h,.284),brass);
   for(let y of [1.08,1.698])box(.82*s,y,.08,.37,.034,.041,blue);
   box(.82*s,1.393,.081,.02,1.79,.03,brass);
   box(s*1.174,1.935,.321,.095,.586,.109,0x626264);
   for(let y of [1.62,2.25])box(s*1.174,y,.313,.145,.065,.177,black);
   line(0,4.126,s*1.814,3.662,.32,.104,porcelain)
  }
  for(let [w,y,h] of [[3.44,3.481,.121],[3.547,3.58,.086],[3.68,3.669,.072]])box(0,y,.24,w,h,.57,porcelain);
  for(let j=-16;j<=16;j++)box(j*.102,3.527,.537,.047,.086,.06,0xf9e7c4);
  add(Xn(da([[-1.641,3.68],[0,4.083],[1.641,3.68]]),.115).translate(0,0,.191),blue);
  ring(.114,.017,3.857,.279,brass,2*pi);
  for(let y of [.453,1.531])for(let s of sides){
   box(.223*s,y,.084,.379,y<1?.545:1.211,.055,0x40596b,true);
   box(.223*s,y,.117,.335,y<1?.498:1.166,.035,blue,true)
  }
  ring(.077,.013,1.438,.162,brass,2*pi,true);
  add(new Vt(.032,16,8).translate(0,1.51,.158),brass,true)
 }
 if(id===2){
   arch(1.081,.36,.098,.182,0x202122);arch(1.432,.022,.19,.053,0x969992);
   const film=mat(stills,.94);
   function still(col,x,y,w,h,z,m=false){
    let g=new Mt(w,h),a=g.attributes.uv;
    for(let j=0;j<4;j++)a.setXY(j,(col%5+.17+.66*a.getX(j))/5,(1-Math.floor(col/5)+.025+.95*a.getY(j))/2);
    add(g.translate(x,y,z),film,m)
   }
   for(let s of sides){
    box(1.36*s,1.67,.134,.524,3.3,.162,black);
    for(let j=0;j<10;j++)still((j+(s<0?0:5))%10,1.36*s,.239+j*.316,.413,.288,.219);
    for(let j=0;j<46;j++)for(let t of sides)box(1.36*s+t*.236,.117+j*.0686,.222,.029,.038,.005,0xcecdc1);
    for(let j=0;j<8;j++)box(.821*s,.57+j*.23,.064,.38,.032,.079,black)
   }
   for(let j=0;j<31;j++){const a=j*pi/30;add(new en(.043,.081,.012).rotateZ(a-pi/2).translate(1.26*cos(a),2.35+1.26*sin(a),.205),0xc4c5bd)}
   for(let r of [.725,.635,.59])ring(r,.016,2.395,.108,0xe6e5d9);
   line(0,2.398,0,3.366,.097,.017,0xe6e5d9);
   still(5,0,1.626,.864,.849,.091,true);
   for(let j=0;j<12;j++)box(0,.246+.07*j,.092,.815,.011,.02,0x525451,true);
   box(0,1.126,.114,.884,.024,.04,ink(0xea1724,2),true)
 }
 if(id===3){
   // Dislocated layers of printed pages stack around the arch.
   const paper=mat(news,.87);
   arch(1.082,.319,.061,.147,black);
   for(let i=0;i<5;i++){
    const r=1.117+i*.103;
    arch(r,.09,.271-i*.038,.063,i===0?red:i%2?0xafa390:0x6d6a62);
   }
   for(let j=0;j<55;j++){
    let a=pi*(j+.48)/55,r=1.35+rd()*.22;
    let g=new Mt(.166+rd()*.09,.44+rd()*.22);
    g.rotateZ(a-pi/2+(rd()-.5)*.16).translate(r*cos(a),2.35+r*sin(a),.224+rd()*.052);add(g,paper)
   }
   for(let s of sides){
     for(let i=0;i<17;i++){
      const g=new Mt(.45+rd()*.31,.43+rd()*.15);
      g.rotateZ((rd()-.5)*.29).translate(s*(1.447+rd()*.065),.297+i*.125,.203+.003*i);add(g,paper)
     }
     box(s*.812,1.4,.078,.31,1.776,.05,black);
     for(let i=0;i<26;i++)box(.806*s, .58+i*.065,.116,.278,.019,.03,i===13?red:0x8b887d)
   }
   plate(0,1.16,.103,.95,2.094,paper,true);
   const title=paint(768,220,(c,w,h)=>{c.fillStyle='#ac0010';c.fillRect(0,0,w,h);c.fillStyle='#fff7da';c.textAlign='center';c.font='bold 168px Arial';c.fillText('enough.',w/2,153)});
   plate(0,1.464,.119,.965,.279,title,true);
   for(let j=0;j<9;j++)box(-.098+.05*cos(j),.374+j*.084,.123,.43+rd()*.28,.043,.01,black,true);
   for(let j=0;j<3;j++)ring(.43+.135*j,.021,2.398,.09,black)
 }
 if(id===4){
   const sun=ink(0xffcc81,3.3),ice=ink(0x6abfe8,1.34);
   arch(1.08,.441,.094,.175,0x112632);
   for(let j=0;j<9;j++)arch(1.08+.059*j,.021,.232-.014*j,.07,j===0?ice:j===8?brass:0x355260);
   for(let j=0;j<15;j++){
    let r=1.605+j*.015;
    for(let s of sides)box(r*s,1.15,.113,.011,2.24,.083,j%3?blue:brass)
   }
   const sky=glass(['#062433','#215972','#559abe','#ecc29b','#89422d','#09263b']);
   plate(0,1.169,.084,.938,2.084,sky,true);
   for(let j=-8;j<=8;j++){
     let x=j*.052;box(x,1.16,.105,.012,2.057,.019,0x213741,true)
   }
   ring(.321,.016,1.305,.139,sun,2*pi,true);
   add(new Ke(.288,.288,.022,72).rotateX(pi/2).translate(0,1.304,.138),0x0c1722,true);
   for(let s of sides){
    for(let j=0;j<8;j++)line(.66*s,.676+j*.19,.973*s,.771+j*.19,.078,.033,metal);
    for(let j=0;j<2;j++)line(.645*s,1.298+j*.085,1.763*s,1.713+j*.085,.32,.029,brass);
    line(.58*s,1.27,1.763*s,1.71,.349,.009,sun)
   }
   for(let j=0;j<4;j++)ring(.68+j*.081,.011,2.397,.073,blue)
 }
 for(let s of sides){
  box(-.417,1.033,.03+s*.093,.061,.265,.021,metal,true);
  add(new Vt(.04,18,10).translate(-.417,1.04,.03+s*.138),metal,true)
 }
 fix.build(frame);leaf.build(door);
 return {frame,door}
}

 const initial={frame,door}, cache=new Map([[5,initial]]);
 let current=5;
 const names=['Original','The Mansion','Contact Sheet','The Record','Blue Hour','Last Edition'];
 function prepare(index){
  if(cache.has(index))return cache.get(index);
  let pair;
  if(index===0){
   const original=new fn;
   original.add(...old);
   pair={frame:stock,door:original}
  }else{
   let strip;
   if(index===2){
    const image=new Image;
    strip=new oi(image);strip.colorSpace=Yt;strip.anisotropy=4;
    image.onload=()=>{strip.needsUpdate=true};
    image.onerror=()=>{strip.image=news.image;strip.needsUpdate=true};
    image.src='/calebslain.comv4/secretgallerylab3/lab/enough-strip87.jpg'
   }
   pair=__doorDesign(index,news,strip);
   pair.frame.matrixAutoUpdate=false;
   pair.frame.matrix.copy(Hd('e')).multiply(new ot().makeTranslation(ei[0].x,0,0));
   pair.frame.matrixWorldNeedsUpdate=true;
   pair.door.position.set(.55,0,.03);pair.door.rotation.y=Math.PI
  }
  pair.frame.name='Enough / '+names[index];pair.door.name=pair.frame.name+' / leaf';
  cache.set(index,pair);return pair
 }
 function select(index){
  if(!Number.isInteger(index))return current;
  const next=(index%6+6)%6;
  if(next===current)return current;
  const pair=prepare(next),previous=cache.get(current);
  scene.remove(previous.frame);pivot.remove(previous.door);
  scene.add(pair.frame);pivot.add(pair.door);
  edition.value=next===5?1:0;
  current=next;return current
 }
 return {select,names,get selected(){return current}}
}

export function mountDock87(study,walk){
 const dock=document.createElement('aside');
 dock.id='enoughStudy87';dock.hidden=true;
 dock.setAttribute('aria-label','Enough entrance studies');
 const css=document.createElement('style');
 css.textContent=`
 body.enoughStudy87 #resume,body.enoughStudy87 #bar,body.enoughStudy87 #tip,body.enoughStudy87 #arthint{display:none!important}
 #enoughStudy87{--g:#1eea8c;position:fixed;z-index:63;bottom:max(30px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);box-sizing:border-box;width:max-content;max-width:96vw;padding:12px;border:1px solid #1eea8c70;background:#020c09ec;font:500 12px/1.4 var(--mono);color:var(--g);letter-spacing:.12em;pointer-events:auto}
 #enoughStudy87[hidden]{display:none!important}
 #enoughStudy87 header,#enoughStudy87 nav{display:flex;flex-wrap:wrap;gap:6px}
 #enoughStudy87 header{justify-content:space-between;align-items:center;margin:0 0 9px 5px}
 #enoughStudy87 kbd{font:inherit;color:#8bbeaa;border:none;background:none}
 #enoughStudy87 button{padding:9px 12px;border:1px solid #1eea8c50;background:#071812;color:#c1f4dd;font:inherit;letter-spacing:.045em;cursor:pointer;touch-action:manipulation}
 #enoughStudy87 button:hover,#enoughStudy87 button:focus-visible{border-color:var(--g)}
 #enoughStudy87 button[aria-pressed=true]{background:var(--g);color:#061610}
 #enoughStudy87 header button{color:var(--g);padding:5px 11px}
 @media(max-width:780px){#enoughStudy87{bottom:max(10px,env(safe-area-inset-bottom));padding:8px}#enoughStudy87 kbd{display:none}#enoughStudy87 nav{display:grid;grid-template-columns:repeat(3,1fr)}#enoughStudy87 button{font-size:11px;padding:8px 3px}}
 @media(max-width:430px){#enoughStudy87 nav{grid-template-columns:repeat(2,1fr)}}`;
 document.head.append(css);
 dock.innerHTML='<header>ENOUGH <kbd>[ ] &nbsp; SWITCH</kbd><button type="button">WALK IN</button></header>';
 const nav=document.createElement('nav');dock.append(nav);
 const buttons=study.names.map((name,i)=>{
  const b=document.createElement('button');b.type='button';
  b.textContent='0'+i+' '+name;b.onclick=()=>show(i);
  nav.append(b);return b
 });
 function hide(){
  document.body.classList.remove('enoughStudy87');dock.hidden=true;
  if(dock.contains(document.activeElement))document.activeElement.blur()
 }
 function show(index){
  const selected=study.select(index);
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
  document.body.classList.add('enoughStudy87');dock.hidden=false
 }
 dock.querySelector('button').onclick=()=>{hide();walk()};
 for(const type of ['pointerdown','mousedown','mouseup','click','touchstart','touchend','wheel']){
  dock.addEventListener(type,e=>e.stopPropagation())
 }
 document.body.append(dock);
 return {show,hide,get open(){return !dock.hidden}}
}
