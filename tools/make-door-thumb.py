import json,numpy as np
from PIL import Image
import sys,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));S=os.environ.get('THUMB_BAKE',R+'/tests/.out/door-thumb-bake')+'/'
c=json.load(open(S+'corners.json'));im=Image.open(S+'raw.png').convert('RGB');k=im.width/c['w']
src=[(x*k,y*k) for x,y in c['out']]   # TL TR BR BL of the leaf, in the shot
W,H=366,1024
dst=[(0,0),(W,0),(W,H),(0,H)]
A=[];B=[]
for (x,y),(u,v) in zip(dst,src):
    A.append([x,y,1,0,0,0,-u*x,-u*y]);B.append(u)
    A.append([0,0,0,x,y,1,-v*x,-v*y]);B.append(v)
co=np.linalg.solve(np.array(A,float),np.array(B,float))
big=im.transform((W,H),Image.PERSPECTIVE,tuple(co),Image.BICUBIC)
out=big.resize((183,512),Image.LANCZOS)
out.save(S+'thumb.png');out.save(R+'/lab/worx/door-thumb.webp','WEBP',quality=88,method=6)
print(os.path.getsize(R+'/lab/worx/door-thumb.webp'))
