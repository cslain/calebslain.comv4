#!/usr/bin/env python3
"""Pack the lock door's still pictures for phones (?astc=1): lab/worx/baked/door.bin.gz and door.json.
usage: bake-door.py bake.json [block, default 6]     (pip install astc-encoder-py pillow numpy)
bake.json is window.__BAKE from a phone-profile load with window.__BAKE=[] set before the page's scripts: [[name, w, h, png data url], ...].
Run it again whenever lab/worx/doors.js paints anything differently: the page refuses a pack whose sizes do not fit."""
import sys,json,base64,io,gzip,os
import numpy as np
from PIL import Image
from astc_encoder import *
B=int(sys.argv[2]) if len(sys.argv)>2 else 6
out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../lab/worx/baked');os.makedirs(out,exist_ok=True)
lin=lambda v:np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4);srgb=lambda v:np.where(v<=.0031308,v*12.92,1.055*np.maximum(v,1e-9)**(1/2.4)-.055)
cfg=ASTCConfig(ASTCProfile.LDR_SRGB,B,B,1,float(os.environ.get('Q','98')));ctx=ASTCContext(cfg);sw=ASTCSwizzle.from_str('RGBA')
def enc(a):
    h,w=a.shape[:2];return ctx.compress(ASTCImage(ASTCType.U8,w,h,1,a.tobytes()),sw)
data=bytearray();lst={}
for name,w,h,url in json.load(open(sys.argv[1])):
    a=np.asarray(Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA'))[::-1]   # stored bottom row first, as WebGL wants it
    f=a.astype(np.float32)/255;f[...,:3]=lin(f[...,:3]);mips=[];cur=f
    while True:
        u=cur.copy();u[...,:3]=srgb(u[...,:3]);b=enc((np.clip(u,0,1)*255+.5).astype(np.uint8).copy());mips.append([len(data),len(b),cur.shape[1],cur.shape[0]]);data+=b
        H,W=cur.shape[:2]
        if H==1 and W==1:break
        nh,nw=max(1,H//2),max(1,W//2);c=cur[:nh*2 if H>1 else 1,:nw*2 if W>1 else 1]
        c=c.reshape(nh,H>1 and 2 or 1,nw,W>1 and 2 or 1,4).mean((1,3));cur=c
    lst[str(name)]=dict(w=w,h=h,fmt=f'RGBA_ASTC_{B}x{B}_Format',mips=mips)
open(out+'/door.bin.gz','wb').write(gzip.compress(bytes(data),9));json.dump(lst,open(out+'/door.json','w'),separators=(',',':'))
print(len(lst),'pictures',round(len(data)/1048576,1),'MB on the card,',round(os.path.getsize(out+'/door.bin.gz')/1048576,2),'MB to download')
