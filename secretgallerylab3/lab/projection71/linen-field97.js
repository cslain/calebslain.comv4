// Shared by the worker, the small immediate ignition and the synchronous fallback.
function grain(i,j){
 let h=Math.imul(5851,i)^Math.imul(839147,j)
 h=Math.imul(h^(h>>>16),0x7feb352d)
 return ((h^(h>>>15))>>>0)/4294967296-.5
}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),a=grain(i,j),b=grain(i,j+1)
 x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y)
 return (a+(grain(i+1,j)-a)*x)*(1-y)+(b+(grain(i+1,j+1)-b)*x)*y
}

// Evaluate only the addressed rectangle. Coordinates are always in the full
// weave, even when the worker owns just the cropped transfer buffer.
export function paintFibre(job,values,stride,offset=0,box=job){
  const {left,right,bottom,top}=box
  const {now,r,dx,dy,cx,cy,uv,q,duration}=job
  // Heat rises along the warp. Long narrow fibres hold briefly between
  // faster, broader tongues. Neighbouring burns share the earlier front.
  const seed=uv.x*97+uv.y*615
  const limit=(1.52+.055/r)**2
  for(let j=bottom;j<top;j++)for(let i=left;i<right;i++){
   const k=(offset+stride*j+i)*2
   if(values[k+1]>=1&&now>=values[k])continue
   const x=(i-cx)*dx/r,y=(j-cy)*dy/r
   const square=x*x+y*y*(y>0?.61:1.62)
   if(square>limit)continue
   const length=Math.sqrt(square)
   const wind=noise(x*3+seed,y*1.66)
   const wick=noise(x*11+seed,y*2.4)
   const fray=.009*grain(i,j)+.013*grain(i,j>>3)+.018*noise(i*.27,j*.19)
   const spread=length-Math.min(1,length*1.9)*(.39*wind+.14*noise(x*7,y*8+seed)+wick*(.16+.26*Math.max(0,y)))
   const band=1+((1-spread)*r+fray)/(.03+.041*q)
   if(band<=0)continue
   const arrival=now+.017+duration*Math.max(0,Math.min(1,spread*.8+length*.2)-.049)
   const old=values[k+1]
   if(!old||old<1&&band>=1||old>=1&&band>=1&&arrival<values[k])values[k]=arrival
   values[k+1]=Math.max(old,Math.min(1.1,band))
  }
}
