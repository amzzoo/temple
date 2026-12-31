"""python -I monk_colour.py <script folder> <obj folder> <out folder>
Tang monk (#785): magnolia robe (red-brown, dark), darker warm under-robe and skirt, no white collar; the boots' place in the texture becomes patches for shoe, sole and sock."""
import sys,shutil,json;sys.path.insert(0,sys.argv[1])
from uvmap import *
src,out=Path(sys.argv[2]),Path(sys.argv[3]);shutil.copytree(src,out,dirs_exist_ok=True)
v,vt,F,T=load(src);p=next(out.rglob('*basecolor*'));im=np.asarray(Image.open(p).convert('RGB')).astype(float);S=im.shape[0]
par=np.arange(len(v))
def find(a):
    while par[a]!=a: par[a]=par[par[a]];a=par[a]
    return a
low=(v[F][:,:,1]<.115).all(1)
for f in F[low]:
    a=find(f[0])
    for q in f[1:]: par[find(q)]=a
r=np.array([find(i) for i in range(len(v))]);boot=low&np.isin(r[F[:,0]],np.unique(r[v[:,1]<.03]));print('boot faces',boot.sum())
P=texpos(v,vt,F,T,S);x,y,z=P[...,0],P[...,1],P[...,2]
R,G,B_=im[...,0],im[...,1],im[...,2];L=im@[.3,.59,.11];st=lambda a,lo,hi:np.clip((a-lo)/(hi-lo),0,1)
with np.errstate(invalid='ignore'):
    skin=((y>.845)&(abs(z)<.075))|(abs(z)>.40)|((abs(z)>.30)&(R-B_>17))|((y>.80)&(abs(z)<.05)&(R>125))
    skin&=~((y<.845)&(R-B_<14))
    brown=st(R-B_,13,24)*~skin;grey=(1-st(R-B_,13,24))*~skin
    skin|=np.isnan(y)&(R>112)
    white=((y>.76)&(y<.90)&(abs(z)<.09)&(x>-.02)&(L>88)&(R-B_<48)&(y<.862))
u=~np.isnan(y);print('brown',im[(brown>.9)&u].mean(0).round(),'grey',im[(grey>.9)&u&(L<110)].mean(0).round(),'white texels',int(white.sum()))
def to(c,m): t=np.array(c,float);return t*(L/L[m&u].mean())[...,None]
b2=to((86,53,38),brown>.9);g2=to((70,54,49),(grey>.9)&(L<110))
new=im*(1-(brown+grey))[...,None]+b2*brown[...,None]+g2*grey[...,None]
new[white]=(np.array([128,104,86.])*(np.clip(L,110,200)/200)[...,None])[white]
# patches: largest free squares inside the boots' islands
B=texpos(v,vt,F[boot],T[boot],S);free=~np.isnan(B[...,0]);other=~np.isnan(texpos(v,vt,F[~boot],T[~boot],S)[...,0]);free&=~other
box={};rng=np.random.default_rng(3);maps={k:next(out.rglob('*%s*'%k)) for k in('normal','roughness','metallic')};M={k:np.asarray(Image.open(q).convert('RGB')).copy() for k,q in maps.items()}
for name,col,ro in(('shoe',(62,47,40),235),('sock',(150,136,116),240),('sole',(134,114,92),240)):
    d=np.zeros((S+1,S+1),int)
    for i in range(S):                                                    # largest square ending at each texel
        row=free[i];a=np.minimum(d[i,1:],d[i,:-1]);cur=0;o=d[i+1]
        for j in np.nonzero(row)[0]: o[j+1]=min(a[j],o[j])+1
    k=int(d.max());i,j=np.argwhere(d==k)[0];x0,y0=j-k,i-k;free[y0:i,x0:j]=False
    n=rng.normal(0,1,(k,k));w=n+.8*np.sin(np.arange(k)*np.pi/2)[:,None]+.8*np.sin(np.arange(k)*np.pi/2)[None]   # plain weave
    new[y0:i,x0:j]=np.array(col)*(1+.018*w)[...,None];M['normal'][y0:i,x0:j]=(128,128,255);M['roughness'][y0:i,x0:j]=ro;M['metallic'][y0:i,x0:j]=0
    c=6;box[name]=[(x0+c)/S,1-(i-c)/S,(j-c)/S,1-(y0+c)/S];print(name,'patch',k,'px')
Image.fromarray(new.clip(0,255).astype('uint8')).save(p,quality=95,subsampling=0)
for k,q in maps.items(): Image.fromarray(M[k]).save(q,quality=95,subsampling=0)
(out/'patches.json').write_text(json.dumps(box))
