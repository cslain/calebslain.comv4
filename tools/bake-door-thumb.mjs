// bake the door's still: phone profile, head-on, fov forced to 66, then project the leaf's corners and save raw shot + corner coords
import fs from 'node:fs';
import path from 'node:path';import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const { startServer } = await import(root+'/tests/lib/server.mjs'), { openPage } = await import(root+'/tests/lib/page.mjs');
const OUT=process.env.THUMB_BAKE||path.join(root,'tests/.out/door-thumb-bake');fs.mkdirSync(OUT,{recursive:true});
const srv=await startServer({root});
const env=await openPage({root,base:`http://127.0.0.1:${srv.port}/`,url:'lab/index.html?at=lockdoor&mute=1',mobile:true,hook:true,films:false,label:'thumb-bake'});
const {page}=env;
await page.waitForFunction(()=>window.__gallery&&window.__gallery.ready===true,null,{timeout:900000,polling:1000});
await page.tap('#enter');
await page.waitForFunction(()=>document.getElementById('intro').classList.contains('gone'),null,{timeout:120000});
await page.waitForFunction(()=>!!window.__WX&&!!window.__WX.cur&&window.__wxWarmMs!=null,null,{timeout:900000,polling:1000});
await new Promise(r=>setTimeout(r,8000));
const info=await page.evaluate(()=>{
  const G=window.__WXG,cam=G.ft.camera,g=window.__WX.cur.g;
  Object.defineProperty(cam,'fov',{get:()=>72,set:()=>{},configurable:true});cam.updateProjectionMatrix();
  g.updateWorldMatrix(true,true);
  const P=g.getWorldPosition(g.position.clone()),V=P.clone().set(0,0,1).transformDirection(g.matrixWorld);   // +z of the leaf frame = out of its face
  const e=G.eye();
  return {P:[P.x,P.y,P.z],N:[V.x,V.y,V.z],eye:[e.x,e.y,e.z],camy:cam.position.y};
});
console.log(JSON.stringify(info));
const [px,py,pz]=info.P,[nx,ny,nz]=info.N,D=1.75,cx=px+nx*D,cz=pz+nz*D;
const yaw=Math.atan2(-(px-cx),-(pz-cz)),pitch=Math.atan2(py-info.camy,D)+0.09;
await page.evaluate(a=>window.__gallery.setPose(...a),[cx,cz,yaw,pitch]);
await new Promise(r=>setTimeout(r,15000));
const corners=await page.evaluate(()=>{
  const G=window.__WXG,cam=G.ft.camera,g=window.__WX.cur.g;cam.updateMatrixWorld();cam.updateProjectionMatrix();
  const W=.76,HT=1.962+.1693,out=[];const T=g.position.constructor;
  for(const [sx,sy] of [[-1,1],[1,1],[1,-1],[-1,-1]]){const v=new T(sx*W/2,sy*HT/2,0);g.localToWorld(v);v.project(cam);out.push([(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]);}
  return {out,w:innerWidth,h:innerHeight,fov:cam.fov};
});
console.log(JSON.stringify(corners));
await page.addStyleTag({content:'body>*:not(canvas){visibility:hidden!important}canvas{visibility:visible!important}'});await page.evaluate(()=>{for(const e of document.querySelectorAll('body *'))if(e.tagName!=='CANVAS'&&getComputedStyle(e).position==='fixed')e.style.visibility='hidden'});await new Promise(r=>setTimeout(r,1500));
await page.screenshot({path:OUT+'/raw.png'});
fs.writeFileSync(OUT+'/corners.json',JSON.stringify({...corners,pose:[cx,cz,yaw,pitch]}));
await env.browser.close();await srv.close();
