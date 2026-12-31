"""python -I fix_stubble.py <script folder> <obj folder> <out folder>: lighten the Tang monk's stubble in the base colour texture (#785)."""
import sys,shutil;sys.path.insert(0,sys.argv[1])
import numpy as np;from uvmap import *
src,out=Path(sys.argv[2]),Path(sys.argv[3]);shutil.copytree(src,out,dirs_exist_ok=True)
v,vt,F,T=load(src);p=next(src.rglob('*basecolor*'));im=np.asarray(Image.open(p).convert('RGB')).astype(float);S=im.shape[0]
P=texpos(v,vt,F,T,S,lambda c:c[1]>.87 and abs(c[2])<.08);x,y=P[...,0],P[...,1]
with np.errstate(invalid='ignore'):
    zone=(~np.isnan(x))*np.clip((y-.893)/.012,0,1)
    face=np.clip((x-.036)/.010,0,1)*np.clip((.972-y)/.006,0,1)      # brows, eyes, nose stay
zone=np.nan_to_num(zone*(1-np.nan_to_num(face)))
sat=(im.max(2)-im.min(2))/(im.max(2)+1);t=np.clip((.40-sat)/.17,0,1)*zone
B=lambda a:sum(np.roll(np.roll(a,i,0),j,1) for i in range(-3,4) for j in range(-3,4))/49
ok=~np.isnan(x);t=B(t*ok)/np.maximum(B(ok*1.),1e-6)*(zone>0)              # blur inside the island only
used=~np.isnan(texpos(v,vt,F,T,S)[...,0])
for _ in range(10):                                                        # carry colour and mask into the unused gutter around the seams
    n=[(np.roll(t*ok,s,a),np.roll(ok,s,a),np.roll(im*ok[...,None],s,a)) for s in(1,-1) for a in(0,1)]
    w=sum(q[1]*1. for q in n);g=(~ok)&(~used)&(w>0)
    im=im.copy();im[g]=(sum(q[2] for q in n)[g])/w[g][:,None];t=t.copy();t[g]=sum(q[0] for q in n)[g]/w[g];ok=ok|g
k=(.68*t)[...,None];new=im*(1-k)+np.array([166,134,113.])*k
print('texels changed',int((t>.02).sum()),'hair mean',im[t>.8].mean(0).round(),'->',new[t>.8].mean(0).round())
Image.fromarray(new.clip(0,255).astype('uint8')).save(out/p.name,quality=95,subsampling=0)
