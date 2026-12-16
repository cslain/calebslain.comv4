// runs inside __alpineInit's scope (eval). Returns raw strips, base64.
(async()=>{
 const P=__BAKE_PARAMS__;
 const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(s)};
 gl.setClearColor(0,0);gl.autoClear=false;
 uniform('rngA',new T.Vector2());uniform('rngS',new T.Vector2());
 const skyMat=post(`uniform vec2 rngA,rngS; void main(){float th=mix(rngA.x,rngA.y,tc.x),s=mix(rngS.x,rngS.y,tc.y);vec3 dir=normalize(vec3(sin(th),s,-cos(th)));gl_FragColor=storeRGB(skyCol(dir));}`);
 const copy=post(`void main(){gl_FragColor=texture(source,tc);}`);
 const out={sky:[],layers:[],info:{quality,index,settings:{...settings}}};
 settings.mist=1;lighting(quality,0);put('u_eye',vec(0,0,0));put('u_reflecting',0);
 for(const s of P.sky){
  const rt=target(s.w,s.h,0,false);U.rngA.value.set(s.a0,s.a1);U.rngS.value.set(s.s0,s.s1);
  pass(skyMat,rt);const buf=new Uint8Array(s.w*s.h*4);gl.readRenderTargetPixels(rt,0,0,s.w,s.h,buf);rt.dispose();
  out.sky.push({...s,data:b64(buf)});
 }
 skyBox.visible=false;const wm0=water.material,wo0=water.renderOrder;water.material=new T.ShaderMaterial({vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}',colorWrite:false});water.renderOrder=-10;
 for(const Ly of P.layers){
  settings.mist=Ly.mist;
  const k=Ly.k,W=Ly.w,H=Ly.h,ms=target(k,H,4,true),flat2=target(k,H,0,false),strip=new Uint8Array(W*H*4),buf=new Uint8Array(k*H*4);
  const t0=performance.now();
  for(let i=0;i<W/k;i++){
   const t=(i*k+k/2)/W-.5;const pos=lighting(quality,t);
   for(const [g,dist] of tiles)if((dist===410)!==(Ly.near))g.visible=false;
   water.visible=true;camera.position.set(pos,P.eyeY||0,0);camera.rotation.set(0,Ly.sign>0?Math.PI:0,0);camera.updateMatrixWorld(true);
   const n=1,r=(k*L/W/2)/Ly.D*n;
   camera.projectionMatrix.makePerspective(-r,r,Ly.s1*n,Ly.s0*n,n,1150);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
   drawWorld(camera,ms,false);put('source',ms.texture);pass(copy,flat2);
   gl.readRenderTargetPixels(flat2,0,0,k,H,buf);
   for(let y=0;y<H;y++)for(let c=0;c<k;c++){const sc=Ly.sign>0?k-1-c:c,o=(y*W+i*k+c)*4,q=(y*k+sc)*4;strip[o]=buf[q];strip[o+1]=buf[q+1];strip[o+2]=buf[q+2];strip[o+3]=buf[q+3]}
  }
  ms.dispose();flat2.dispose();
  out.layers.push({...Ly,ms:Math.round(performance.now()-t0),data:b64(strip)});
 }
 settings.mist=1;skyBox.visible=true;water.material=wm0;water.renderOrder=wo0;
 return out;
})()
