import numpy as np
from pathlib import Path
from PIL import Image
def load(folder):
    v=[];vt=[];F=[];T=[]
    for l in next(Path(folder).rglob('*.obj')).read_text(errors='replace').splitlines():
        p=l.split()
        if not p: continue
        if p[0]=='v': v.append(p[1:4])
        elif p[0]=='vt': vt.append(p[1:3])
        elif p[0]=='f':
            c=[q.split('/') for q in p[1:]]
            for k in range(1,len(c)-1): F.append([int(c[i][0])-1 for i in(0,k,k+1)]);T.append([int(c[i][1])-1 for i in(0,k,k+1)])
    return np.array(v,float),np.array(vt,float),np.array(F),np.array(T)
def texpos(v,vt,F,T,S,keep=None):
    """3D position of every texel: S x S x 3, nan where unused"""
    out=np.full((S,S,3),np.nan)
    for f,t in zip(F,T):
        if keep is not None and not keep(v[f].mean(0)): continue
        a=vt[t]*[S,S];a[:,1]=S-a[:,1];lo=np.floor(a.min(0)-1).astype(int).clip(0,S-1);hi=np.ceil(a.max(0)+1).astype(int).clip(0,S-1)
        X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1));px=X+.5;py=Y+.5
        d=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(d)<1e-9: continue
        w0=((a[1,1]-a[2,1])*(px-a[2,0])+(a[2,0]-a[1,0])*(py-a[2,1]))/d;w1=((a[2,1]-a[0,1])*(px-a[2,0])+(a[0,0]-a[2,0])*(py-a[2,1]))/d;w2=1-w0-w1
        m=(w0>-.15)&(w1>-.15)&(w2>-.15)
        out[Y[m],X[m]]=w0[m][:,None]*v[f[0]]+w1[m][:,None]*v[f[1]]+w2[m][:,None]*v[f[2]]
    return out
