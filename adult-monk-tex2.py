from base import *
from scipy.ndimage import gaussian_filter, binary_dilation
isl=np.load('isl.npy'); H=1024
def posmap(ids):
    M=np.full((H,H,3),np.nan); t=m.idx.reshape(-1,3); 
    for a,b,c in t[np.isin(isl[t[:,0]],ids)]:
        A,B_,C=[m.uv[i]*H for i in (a,b,c)]; x0,x1=int(max(0,min(A[0],B_[0],C[0])-2)),int(min(H-1,max(A[0],B_[0],C[0])+2)); y0,y1=int(max(0,min(A[1],B_[1],C[1])-2)),int(min(H-1,max(A[1],B_[1],C[1])+2))
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); det=(B_[1]-C[1])*(A[0]-C[0])+(C[0]-B_[0])*(A[1]-C[1])
        if abs(det)<1e-9: continue
        s=((B_[1]-C[1])*(X-C[0])+(C[0]-B_[0])*(Y-C[1]))/det; q=((C[1]-A[1])*(X-C[0])+(A[0]-C[0])*(Y-C[1]))/det; r=1-s-q
        ok=(np.minimum(np.minimum(s,q),r)>-.04); P=s[...,None]*m.pos[a]+q[...,None]*m.pos[b]+r[...,None]*m.pos[c]
        sub=M[y0:y1+1,x0:x1+1]; w=ok&np.isnan(sub[...,0]); sub[w]=P[w]
    return M
T=TEX.astype(float).copy()
pm=posmap([8,13])
for u,v in [(852,622),(830,622),(875,622),(852,600),(852,645),(803,625),(721,820),(719,870),(695,815),(745,820),(935,645),(700,735)]: print((u,v),pm[v,u].round(3),TEX[v,u])
np.save('pm.npy',pm)
# --- 布料换色
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
mx=T.max(2); mn=T.min(2); body_fix=1; sat=(mx-mn)/np.maximum(mx,1); hue=60*(T[...,1]-T[...,2])/np.maximum(mx-mn,1)
body=np.zeros((H,H),bool); bm=posmap([3,4]); other=~np.isnan(posmap([0,1,6,7,8,9,10,11,12,13,14,15])[...,0]); body=binary_dilation(~np.isnan(bm[...,0]),iterations=26)&~other
for cx,cy,r in [(632,545,26),(300,880,30),(460,424,10),(508,396,60)]:
    yy,xx=np.mgrid[0:H,0:H]; body&=~((xx-cx)**2+(yy-cy)**2<r*r)
body[376:426,392:470]=True; body[972:,98:245]=False; body[900:,0:98]=True; cloth=smooth(.68,.78,sat)*body; trim=smooth(27,33,hue)
ROBE=np.array([126,36,32.]); TRIM=np.array([158,92,34.])
k=(mx/235.)[...,None]; new=(ROBE*(1-trim[...,None])+TRIM*trim[...,None])*np.clip(k,0,1.1)
T=T*(1-cloth[...,None])+new*cloth[...,None]
# 腰带的蝴蝶结（小孩的样子）盖掉：照旁边的布和腰带
def patch(x0,x1,y0,y1,dx):
    w=np.zeros((H,H)); w[y0:y1,x0:x1]=1; w=gaussian_filter(w,2.5)[...,None]; return T*(1-w)+np.roll(T,-dx,axis=1)*w
T=patch(70,152,556,704,90); T=patch(70,140,700,756,84)
# --- 脸
def inpaint(T,mask):
    out=T.copy(); out[mask]=np.nan; ok=~mask&~np.isnan(pm[...,0])
    W=ok.astype(float); V=np.where(ok[...,None],T,0)
    res=T.copy(); todo=mask.copy()
    for s in (3,6,12,24,48):
        g=gaussian_filter(W,s); a=np.stack([gaussian_filter(V[...,c],s) for c in range(3)],-1)/np.maximum(g,1e-9)[...,None]; w=todo&(g>.12); res[w]=a[w]; todo&=~w
    soft=gaussian_filter(mask.astype(float),3)[...,None]; bl=np.stack([gaussian_filter(res[...,c],5) for c in range(3)],-1)
    return np.where(mask[...,None],bl,res)


ax=np.abs(pm[...,0]); y=pm[...,1]; z=pm[...,2]; front=(z>.02)
eye=front&(((ax-.047)/.034)**2+((y-.851)/.034)**2<1); brow=front&(ax>.016)&(ax<.092)&(y>.876)&(y<.922)
T=inpaint(T,np.nan_to_num(eye|brow).astype(bool))
def paint(T,a,col): a=np.nan_to_num(a)[...,None]; return T*(1-a)+np.array(col,float)*a
def band(d,w,f): return 1-smooth(w-f,w+f,np.abs(d))
# 肤色晒深一点；剃过的头皮发青；下巴淡淡的胡茬
skin=1-cloth[...,None]*1.0; tan=np.array([.87,.78,.70]); T=T*(1-skin)+T*tan*skin
hair=.925-.05*smooth(.04,.085,ax)-.055*smooth(.02,-.05,z); hl=smooth(-.012,.022,y-hair)
T=paint(T,.34*hl,(104,92,84)); T=paint(T,.10*front*smooth(.795,.775,y),(96,74,62))
u=(ax-.047)/.0205; inside=1-smooth(.92,1.08,np.abs(u))
lid=.8515-.0075*(1-np.clip(u,-1,1)**2)-.0015*np.clip(u,-1,1)
T=paint(T,.16*front*inside*(y>lid)*(1-smooth(.012,.020,y-lid)),(120,70,48))
T=paint(T,.45*front*inside*band(y-lid-.0145,.0006,.0012),(110,62,42))
slit=front*inside*band(y-lid+.0012,.0026*(1-.55*np.clip(u,-1,1)**2),.0010); T=paint(T,.95*slit,(40,24,18))
T=paint(T,.28*front*inside*band(y-lid+.0095,.0007,.0016),(120,70,50))
b=(ax-.050)/.029; bi=1-smooth(.80,1.05,np.abs(b)); by=.8835+.0055*(1-np.clip(b-.15,-1.2,1)**2)
T=paint(T,.80*front*bi*band(y-by,.0030*(1-.35*np.clip(b,0,1)),.0022),(58,42,34))
# 法令纹
n=(y-.800)/.018; T=paint(T,.26*front*(1-smooth(.75,1.1,np.abs(n)))*band(ax-(.034-.006*n),.0007,.0020),(120,68,46))
# 新下裙的布：借裤子空出来的那一块 (4..340, 104..440)；u 绕一圈，v 从腰到下摆
U0,U1,V0,V1=4,340,104,440; h,w=V1-V0,U1-U0; vv,uu=np.mgrid[0:h,0:w]; vv=vv/h; uu=uu/w; rng=np.random.default_rng(7)
fold=sum(a*np.cos(2*np.pi*(k*uu+p+.03*np.sin(5*vv))) for k,a,p in [(7,.35,.1),(11,.3,.37),(17,.22,.7),(23,.13,.2)]); fold*=.25+.75*smooth(.02,.5,vv)
shade=1+.17*fold-.10*smooth(.75,1,vv); cl=ROBE*.97*shade[...,None]
seam=np.zeros_like(uu)
for k in range(9): seam=np.maximum(seam,band((uu*9-k-.5),.02,.02))
for r_ in (.36,.66): seam=np.maximum(seam,band(vv-r_-.02*np.cos(2*np.pi*3*uu),.004,.004))
seam=np.maximum(seam,band(vv-.925,.004,.004)); cl=cl*(1-.30*seam[...,None]); cl+=rng.normal(0,1.6,cl.shape)
T[V0:V1,U0:U1]=cl
Image.fromarray(np.clip(T,0,255).astype('u1')).save('monk3-color.png'); Image.fromarray(np.clip(T,0,255).astype('u1')).save('t0.png')
