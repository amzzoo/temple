"""Fast CPU views of a textured OBJ (point-splat z-buffer, no browser, no GPU).
python -I render_hd.py <obj folder> <out.png> <front yaw> [cx cy cz half-height deg]...   (repeat 5 numbers per close-up)
Centres are in the turned model frame: x right, y up (0 feet..1 head), z to the viewer when seen from the front."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
folder=Path(sys.argv[1]);out=sys.argv[2];yaw=float(sys.argv[3]);ex=[float(a) for a in sys.argv[4:]]
v=[];vt=[];F=[];T=[]
for l in next(folder.rglob('*.obj')).read_text(errors='replace').splitlines():
    p=l.split()
    if not p: continue
    if p[0]=='v': v.append(p[1:4])
    elif p[0]=='vt': vt.append(p[1:3])
    elif p[0]=='f':
        c=[q.split('/') for q in p[1:]]
        for k in range(1,len(c)-1): F.append([int(c[i][0])-1 for i in(0,k,k+1)]);T.append([int(c[i][1])-1 for i in(0,k,k+1)])
v=np.array(v,float);vt=np.array(vt,float);F=np.array(F);T=np.array(T)
im=[p for p in folder.rglob('*') if p.suffix.lower() in('.jpg','.jpeg','.png','.webp')]
print([p.name for p in im])
b=[p for p in im if not any(k in p.name.lower() for k in('normal','rough','metal'))] or im
tex=np.asarray(Image.open(max(b,key=lambda p:p.stat().st_size)).convert('RGB'))/255.
print('faces',len(F),'verts',len(v),'min',v.min(0).round(3),'max',v.max(0).round(3),'tex',tex.shape)
lo,hi=v.min(0),v.max(0);v=(v-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])/(hi[1]-lo[1])
def rot(p,d):
    a=np.radians(d);c,s=np.cos(a),np.sin(a);return p@np.array([[c,0,-s],[0,1,0],[s,0,c]]).T
v=rot(v,yaw)
fn=np.cross(v[F[:,1]]-v[F[:,0]],v[F[:,2]]-v[F[:,0]]);vn=np.zeros_like(v)
for k in range(3): np.add.at(vn,F[:,k],fn)
# weld normals over UV seams
_,inv=np.unique(v.round(5),axis=0,return_inverse=True);inv=inv.ravel();s=np.zeros((inv.max()+1,3));np.add.at(s,inv,vn);vn=s[inv];vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
def shot(cx,cy,cz,h,deg,W,H):
    r=rot(v-[cx,cy,cz],deg);n=rot(vn,deg);S=H/2/h
    X=W/2+r[:,0]*S;Y=H/2-r[:,1]*S;Z=r[:,2];P=np.stack([X,Y],1)[F]
    keep=(P[:,:,0].max(1)>0)&(P[:,:,0].min(1)<W)&(P[:,:,1].max(1)>0)&(P[:,:,1].min(1)<H);f=F[keep];t=T[keep];P=P[keep]
    L=np.maximum.reduce([np.linalg.norm(P[:,i]-P[:,j],axis=1) for i,j in((0,1),(1,2),(2,0))]);N=np.clip(np.ceil(L*1.6),1,400).astype(int)
    img=np.full((H*W,3),.93);zb=np.full(H*W,-1e9)
    for q in np.unique(N):
        g=np.nonzero(N==q)[0];i,j=np.meshgrid(np.arange(q+1),np.arange(q+1));m=i+j<=q;w=np.stack([i[m],j[m],q-i[m]-j[m]],1)/q
        for c in range(0,len(g),max(1,3000000//len(w))):
            G=g[c:c+max(1,3000000//len(w))];ff=f[G]
            x=(X[ff]@w.T).ravel();y=(Y[ff]@w.T).ravel();z=(Z[ff]@w.T).ravel();uv=np.einsum('fkc,wk->fwc',vt[t[G]],w).reshape(-1,2);nn=np.einsum('fkc,wk->fwc',n[ff],w).reshape(-1,3)
            ok=(x>=0)&(x<W)&(y>=0)&(y<H);x,y,z,uv,nn=x[ok].astype(int),y[ok].astype(int),z[ok],uv[ok],nn[ok];k=y*W+x
            o=np.argsort(z);k,uv,nn,z=k[o],uv[o],nn[o],z[o];u,ix=np.unique(k[::-1],return_index=True);ix=len(k)-1-ix;ix=ix[z[ix]>zb[u]];u=k[ix]
            zb[u]=z[ix];a=uv[ix]%1;col=tex[((1-a[:,1])*(tex.shape[0]-1)).astype(int),(a[:,0]*(tex.shape[1]-1)).astype(int)]
            nr=nn[ix];nr=nr/(np.linalg.norm(nr,axis=1,keepdims=True)+1e-9);sh=.55+.5*np.clip(nr@np.array([.35,.6,.72]),0,1);img[u]=np.clip(col*sh[:,None],0,1)
    return img.reshape(H,W,3)
rows=[np.concatenate([shot(0,.5,0,.54,d,1000 if d in(0,180) else 420,900) for d in(0,-90,180,90)],1)]
if ex:
    c=[shot(*ex[i:i+5],700,700) for i in range(0,len(ex),5)];r=np.concatenate(c,1);W=max(r.shape[1],rows[0].shape[1])
    rows=[np.pad(a,((0,0),(0,W-a.shape[1]),(0,0)),constant_values=.93) for a in(rows[0],r)]
Image.fromarray((np.concatenate(rows,0)*255).astype('uint8')).save(out,quality=90)
