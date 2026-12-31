"""python paint.py <folder of the Tripo textures>: repaints the 4K atlas part by part -> hi_base.png hi_mr.png hi_nor.png"""
import sys,glob,numpy as np;from PIL import Image;from scipy import ndimage as N,sparse as sp;from scipy.sparse.csgraph import dijkstra;from face import EY,UP,LO,lid
R=4096;g=lambda k:np.asarray(Image.open(glob.glob(sys.argv[1]+f'/*{k}.jpg')[0]).convert('RGB').resize((R,R))).astype(np.float32)/255
d=np.load('hi.npz');v,f,uv,lab=d['v'],d['f'],d['uv'],d['lab'];nm=open('names.txt').read().split();I={x:i for i,x in enumerate(nm)};n=len(v);nl=len(nm)
E=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);E=np.r_[E,E[:,::-1]];le=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1);A=sp.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n)).tocsr();A.data[:]=1;D=sp.diags(1/np.asarray(A.sum(1)).ravel())@A;ml=np.bincount(E[:,0],le,n)/np.bincount(E[:,0],minlength=n)
fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);vn=np.stack([np.bincount(f.ravel(),np.repeat(fn[:,i],3),n) for i in range(3)],1);vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-15
c1=((D@v-v)*vn).sum(1)/ml;w=v
for _ in range(10): w=D@w
c2=((w-v)*vn).sum(1)/.004;c1=D@c1;cav=np.clip(1.6*c1+.9*c2,-1,1)                                            # + hollow, - ridge
O=sp.coo_matrix((np.ones(3*len(f)),(f.ravel(),np.repeat(lab,3))),shape=(n,nl)).tocsr();O=sp.diags(1/np.asarray(O.sum(1)).ravel())@O;edge=np.asarray((O>0).sum(1)).ravel()>1;O=(D@O*.5+O*.5).toarray().astype(np.float32)
Wg=sp.coo_matrix((le,(E[:,0],E[:,1])),shape=(n,n)).tocsr();Wg.data=np.maximum(Wg.data/np.maximum(A[Wg.nonzero()].A1 if hasattr(A[Wg.nonzero()],'A1') else 1,1),1e-7);dist=dijkstra(Wg,indices=np.nonzero(edge)[0],min_only=True,limit=.03);dist=np.minimum(dist,.03)
# raster of the atlas
P=uv.copy();P[...,0]*=R;P[...,1]=(1-P[...,1])*R;P-=.5;lo=np.floor(P.min(1)).astype(int);sz=(np.ceil(P.max(1)).astype(int)-lo).max(1)+1;tid=np.full(R*R,-1,np.int32);bc=np.zeros((R*R,3),np.float32)
for a,b in ((0,4),(4,8),(8,16),(16,32),(32,64),(64,128),(128,512)):
    q=np.nonzero((sz>a)&(sz<=b))[0];G=np.stack(np.meshgrid(np.arange(b),np.arange(b)),-1).reshape(-1,2)
    for k in range(0,len(q),max(1,4000000//(b*b))):
        t=q[k:k+max(1,4000000//(b*b))];X=lo[t][:,None]+G[None];p0,p1,p2=(P[t,i][:,None] for i in range(3));cr=lambda u,w:u[...,0]*w[...,1]-u[...,1]*w[...,0];ar=cr(p1-p0,p2-p0);ar=np.where(abs(ar)<1e-9,1e-9,ar);b1=cr(X-p0,p2-p0)/ar;b2=cr(p1-p0,X-p0)/ar;b0=1-b1-b2;ok=(np.minimum(np.minimum(b0,b1),b2)>-.04)&(X>=0).all(-1)&(X<R).all(-1);i,j=np.nonzero(ok);ix=X[i,j,1]*R+X[i,j,0];tid[ix]=t[i];bc[ix]=np.stack([b0[i,j],b1[i,j],b2[i,j]],1)
T=np.nonzero(tid>=0)[0];print('covered',round(len(T)/R/R,3));B=bc[T];V3=f[tid[T]];bar=lambda a:sum((B[:,k] if a.ndim==1 else B[:,k,None])*a[V3[:,k]] for k in range(3))
L=np.empty(len(T),np.int16)
for k in range(0,len(T),1000000): s=slice(k,k+1000000);L[s]=sum(B[s,j,None]*O[V3[s,j]] for j in range(3)).argmax(1)
p=bar(v)*1000;x,y,z=p.T;cv=bar(cav.astype(np.float32));ds=bar(dist.astype(np.float32))*1000
base=g('basecolor');lum=base@np.array([.3,.59,.11],np.float32);hp=lum/np.maximum(N.gaussian_filter(lum,14),.03);yel=(base[...,0]-base[...,2])/np.maximum(base.max(2),.15);gk=(N.gaussian_filter(yel*lum,1.0)-N.gaussian_filter(yel*lum,22))*9;hp=np.clip(hp.ravel()[T],.55,1.6);gk=np.clip(gk.ravel()[T],0,1)
S=lambda *c:np.array(c,np.float32)/255
C=dict(skin=S(229,178,140),hair=S(23,28,42),gold=S(232,178,72),cape=S(28,84,152),mail=S(30,70,140),cord=S(200,48,34),stole=S(36,150,118),sleeve=S(206,58,36),frill=S(74,164,120),guard=S(214,158,62),hang=S(38,104,170),band=S(176,38,32),petal=S(236,190,92),sash=S(36,140,96),panel=S(30,84,150),trouser=S(214,96,48),tail=S(188,52,36),lining=S(40,96,84),knee=S(44,146,110),boot=S(110,40,34),shoe=S(74,46,48),hip=S(28,126,108),demA=S(46,78,100),demB=S(158,74,52),loin=S(206,160,80),dhairA=S(150,46,28),dhairB=S(120,34,26),horn=S(228,210,168))
col=np.stack([C[k] for k in nm])[L];metal=np.zeros(len(T),np.float32);rough=np.full(len(T),.72,np.float32);is_=lambda *k:np.isin(L,[I[q] for q in k])
gold=C['gold'];white=S(238,230,210)
def put(m,c,a=1.,me=None):
    a=(m*a).astype(np.float32);col[:]=col*(1-a[:,None])+c*a[:,None]
    if me is not None: metal[:]=metal*(1-a)+me*a;rough[:]=rough*(1-a)+(.38 if me>.5 else .7)*a
L[(L==I['skin'])&(z<600)&(y<-99)&(y>-125)]=I['guard'];
Q=[(-5.6,868),(-5,857),(-6,850),(-3.7,844.4),(1.2,842.9),(6.2,846.2),(10,850.6),(13.1,857.5),(16.2,863.7),(17.5,868)];ins=np.zeros(len(T),bool)   # lock of hair before the left ear
for (xa,za),(xb,zb_) in zip(Q,Q[1:]+Q[:1]): ins^=((za>z)!=(zb_>z))&(x<(xb-xa)*(z-za)/(zb_-za+1e-9)+xa)
L[(L==I['skin'])&ins&(y>50)]=I['hair'];col=np.stack([C[k] for k in nm])[L];M=is_('gold','guard','petal');metal[M]=.85;rough[M]=.36
back=x<-20;flat=is_('cape','hip')|(is_('tail')&back)|(is_('gold')&back)|is_('skin')|(is_('hang')&back)
band=lambda a,b:np.clip((ds-a)/.35,0,1)*np.clip((b-ds)/.35,0,1)                                          # line from a to b away from the edge
# old gold leaf that still shows on the statue
put(is_('mail','band','trouser','sleeve','boot','panel','knee')*np.clip(gk*1.5,0,1),gold,.9,.8)
# hems
put(is_('cape','hang','tail','sash','panel','sleeve','stole','hip','band','knee','trouser')*band(-1,1.7),gold,.95,.8)
put(is_('cape','hip')*band(2.3,4.8),S(196,52,36),1.,0);put(is_('tail','sleeve')*band(2.3,5.0),S(30,120,104),1.,0);put(is_('hang','panel')*band(2.3,3.9),S(74,170,140),1.,0);put(is_('sash','stole')*band(2.3,3.6),S(214,92,52),1.,0)
put(is_('cape','hip','tail')*band(5.4,6.2),gold,.95,.8);put(is_('frill')*band(-1,1.3),white,.95,0);put(is_('frill')*band(1.9,2.8),gold,.9,.8)
put(is_('shoe','boot')*band(-1,1.3),gold,.9,.8)
# round flowers in gold on the large cloths: centres on a staggered net, seen from the back / side
nx=np.abs(bar(vn[:,0].astype(np.float32)))
def flowers(m,st,r,h,zz,c2,c3):                                                                          # round lotus medallions, eight petals inside a double ring
    a=np.round(zz/(st*.866));o=(a%2)*.5;b=np.round(h/st-o);dh=h-(b+o)*st;dz=zz-a*st*.866;q=np.hypot(dh,dz);an=np.arctan2(dz,dh);w=lambda s:np.clip(.5+s/.4,0,1)
    m=m*(ds>6.5)*np.clip((nx-.35)/.15,0,1);pet=r*(.42+.30*np.abs(np.cos(4*an)));put(m*w(r-q),c3,.55,0);put(m*w(.45-abs(q-r)),gold,.95,.8);put(m*w(pet-q),gold,.95,.8);put(m*w(pet-.8-q),c2,1.,0);put(m*w(r*.24-q),gold,1.,.8)
flowers(is_('hip')*1.,46,13.,y-3,z-14,S(206,66,44),S(18,84,84));flowers(is_('tail')*(x<0)*1.,44,11.,y-3,z-4,S(40,140,120),S(140,30,30));flowers(is_('cape')*(x<-45)*1.,44,10.,y-3,z+8,S(206,66,44),S(20,54,110))
# shade from the carving
k=np.where(flat,1+(hp-1)*.0,1+(hp-1)*.55);k=np.where(M|is_('hair','demA','demB','dhairA','dhairB','horn'),1+(hp-1)*.35,k);k=np.where(M&back,1,k)
hol=np.clip(cv,0,1);rid=np.clip(-cv,0,1);sk=is_('skin');dk=np.where(sk,.18,.52);col*=(k*(1-dk*hol))[:,None];tint=np.where(M[:,None],S(150,62,26),col*.6);col+=(tint-col)*(hol*np.where(M,.55,.12))[:,None]
hi=rid*np.where(sk,.04,.30);col+=(np.minimum(col*1.45+.08,1)-col)*hi[:,None]
# face
fc=sk&(x>18)&(z>800);h=y;red=lambda cx,cz,rx,rz:np.exp(-((h-cx)/rx)**2-((z-cz)/rz)**2);put(fc*np.maximum(red(-17,832,11,8),red(31,832,11,8)),S(224,138,108),.38)
def soft(d,w=.35): return np.clip(.5+d/w,0,1)
for e in EY:
    u,z0,W=lid(e,h);inn=(u>.0)&(u<1);top=z0+UP*W;bot=z0-LO*W;o=soft(np.minimum(top-z,z-bot))*inn*fc;put(o,S(244,240,228),1.,0);cx=e[0]+(e[2]-e[0])*.47;cz=z0*0+(e[1]+(e[3]-e[1])*.47)+(UP-LO)/2+.5;q=np.hypot(h-cx,z-cz)
    put(o*soft(3.45-q),S(58,32,20),1.,0);put(o*soft(2.9-q),S(122,70,30),.9,0);put(o*soft(1.75-q),S(12,8,8),1.,0);put(o*soft(.55-np.hypot(h-cx+1.1,z-cz-1.3)),S(255,255,255),1.,0);put(o*np.clip((z-top+2.0)/2.,0,1),S(90,70,64),.45,0)
    o2=((u>-.0)&(u<1))*fc;put(o2*soft(.62-abs(z-top-.15)),S(26,18,20),1.,0);put(o2*soft(.28-abs(z-bot)),S(110,44,32),.8,0);rough[o>.5]=.25
    ub=(h-(e[0]+(e[2]-e[0])*-.06))/((e[2]-e[0])*1.24);zb=853.6+10.5*ub-1.0*ub**2+(.0 if e[0]<7 else -.3);th=np.interp(ub,[0,.08,.45,1],[.7,1.7,1.5,.15]);put(((ub>0)&(ub<1))*fc*soft(th-abs(z-zb),.8),S(30,26,34),.92,0)
um=(h-6.9)/13.2;ml_=814.9-1.7*np.abs(um)**2.6;up_=ml_+(2.6*(1-um**2)**.8 if False else 2.5*np.sqrt(np.clip(1-um**2,0,1))-.7*np.exp(-(um/.16)**2));lw=ml_-4.6*np.sqrt(np.clip(1-(um*1.12)**2,0,1));mm=(abs(um)<1)*fc
put(mm*soft(np.minimum(up_-z,z-lw),.6),S(190,84,68),.8,0);put(mm*soft(.32-abs(z-ml_)),S(84,22,22),.9,0)
demeye=0
# spread over the seams
def full(a,fill): F=np.zeros((R*R,)+a.shape[1:],np.float32);F[T]=a;return F.reshape((R,R)+a.shape[1:])
mask=(tid>=0).reshape(R,R);dd,ix=N.distance_transform_edt(~mask,return_indices=True);sp_=lambda F:F[ix[0],ix[1]]
Image.fromarray((np.clip(sp_(full(col,0)),0,1)*255).astype('uint8')).save('hi_base.png',compress_level=1);mr=np.stack([np.ones_like(rough),rough,metal],1);Image.fromarray((np.clip(sp_(full(mr,0)),0,1)*255).astype('uint8')).save('hi_mr.png',compress_level=1)
nr=g('normal').reshape(-1,3);a=np.where(flat|(M&back),0,.8)[:,None];nt=np.array([.5,.5,1],np.float32);nr[T]=nt+(nr[T]-nt)*a;nr=nr.reshape(R,R,3);Image.fromarray((sp_(nr)*255).astype('uint8')).save('hi_nor.png',compress_level=1);print('done')
