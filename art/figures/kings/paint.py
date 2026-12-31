"""python paint.py <Tripo 贴图夹> <east|south|west>：照 duowen-001 的 paint.py 重新上色，另三位各自的身色、衣色、甲色、眉须嘴 → hi_{base,mr,nor}_<名>.png"""
import sys,glob,numpy as np;from PIL import Image;from scipy import ndimage as N,sparse as sp;from scipy.sparse.csgraph import dijkstra;from face import EY,UP,LO,lid
R=4096;g=lambda k:np.asarray(Image.open(glob.glob(sys.argv[1]+f'/*{k}.jpg')[0]).convert('RGB').resize((R,R))).astype(np.float32)/255
KEY=sys.argv[2];d=np.load(f's_{KEY}.npz');v,f,uv,lab=d['v'],d['f'],d['uv'],d['lab'];nm=open('names.txt').read().split();I={x:i for i,x in enumerate(nm)};n=len(v);nl=len(nm)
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
# 身色、开口闭口、衣色、发色：《般若守护十六善神王形体》（T21 no.1293）；甲色、花边、夜叉的颜色是设计
MORE=dict(
 east=dict(skin=S(98,152,132),hair=S(74,40,92),gold=S(214,160,66),mail=S(44,92,74),guard=S(196,142,58),cape=S(186,40,30),hang=S(204,58,38),stole=S(222,104,44),sleeve=S(236,214,170),frill=S(196,48,36),band=S(36,96,78),petal=S(228,180,84),sash=S(222,104,44),panel=S(44,96,78),trouser=S(230,206,160),tail=S(150,30,30),hip=S(176,36,30),knee=S(196,60,40),boot=S(52,60,58),shoe=S(40,38,42),cord=S(238,196,96),lining=S(110,30,34),demA=S(150,120,70),demB=S(74,110,70),loin=S(176,54,40),dhairA=S(60,40,36),dhairB=S(190,96,34)),
 south=dict(skin=S(146,80,112),hair=S(30,42,76),gold=S(186,194,204),mail=S(66,82,104),guard=S(176,186,198),cape=S(226,232,236),hang=S(214,226,236),stole=S(118,172,206),sleeve=S(150,192,218),frill=S(234,238,240),band=S(60,104,150),petal=S(210,214,220),sash=S(118,172,206),panel=S(70,112,156),trouser=S(222,228,232),tail=S(74,124,170),hip=S(216,226,234),knee=S(96,148,190),boot=S(44,58,84),shoe=S(34,38,54),cord=S(196,60,60),lining=S(52,80,112),demA=S(168,120,64),demB=S(96,86,120),loin=S(60,110,130),dhairA=S(210,196,170),dhairB=S(40,40,50)),
 west=dict(skin=S(232,184,146),hair=S(150,46,24),gold=S(178,58,34),mail=S(196,128,40),guard=S(170,52,32),cape=S(30,110,70),hang=S(48,136,84),stole=S(226,182,74),sleeve=S(40,120,76),frill=S(228,190,96),band=S(150,40,28),petal=S(226,178,80),sash=S(226,182,74),panel=S(28,96,64),trouser=S(112,160,84),tail=S(26,86,62),hip=S(36,116,78),knee=S(176,58,36),boot=S(86,52,34),shoe=S(52,36,32),cord=S(30,84,66),lining=S(24,64,48),demA=S(176,150,140),demB=S(70,84,120),loin=S(150,44,40),dhairA=S(40,34,40),dhairB=S(170,120,60)))[KEY]
GOLD=C['gold'].copy();C.update(MORE);TWO=dict(east=[S(226,150,60),S(36,120,96),S(240,206,120),S(60,20,24)],south=[S(54,104,158),S(236,240,244),S(60,110,160),S(30,50,90)],west=[S(214,92,40),S(232,196,90),S(196,70,40),S(20,60,44)])[KEY]
col=np.stack([C[k] for k in nm])[L];metal=np.zeros(len(T),np.float32);rough=np.full(len(T),.72,np.float32);is_=lambda *k:np.isin(L,[I[q] for q in k])
gold=GOLD;white=S(238,230,210)
def put(m,c,a=1.,me=None):
    a=(m*a).astype(np.float32);col[:]=col*(1-a[:,None])+c*a[:,None]
    if me is not None: metal[:]=metal*(1-a)+me*a;rough[:]=rough*(1-a)+(.38 if me>.5 else .7)*a
L[(L==I['skin'])&(z<600)&(y<-99)&(y>-125)]=I['guard'];col=np.stack([C[k] for k in nm])[L];M=is_('gold','guard','petal');metal[M]=dict(east=.85,south=.9,west=.25)[KEY];rough[M]=dict(east=.36,south=.34,west=.42)[KEY]
back=x<-20;flat=is_('cape','hip')|(is_('tail')&back)|(is_('gold')&back)|is_('skin')|(is_('hang')&back)
band=lambda a,b:np.clip((ds-a)/.35,0,1)*np.clip((b-ds)/.35,0,1)                                          # line from a to b away from the edge
# old gold leaf that still shows on the statue
put(is_('mail','band','trouser','sleeve','boot','panel','knee')*np.clip(gk*1.5,0,1),gold,.9,.8)
# hems
put(is_('cape','hang','tail','sash','panel','sleeve','stole','hip','band','knee','trouser')*band(-1,1.7),gold,.95,.8)
put(is_('cape','hip')*band(2.3,4.8),TWO[0],1.,0);put(is_('tail','sleeve')*band(2.3,5.0),TWO[1],1.,0);put(is_('hang','panel')*band(2.3,3.9),TWO[2],1.,0);put(is_('sash','stole')*band(2.3,3.6),TWO[2],1.,0)
put(is_('cape','hip','tail')*band(5.4,6.2),gold,.95,.8);put(is_('frill')*band(-1,1.3),white,.95,0);put(is_('frill')*band(1.9,2.8),gold,.9,.8)
put(is_('shoe','boot')*band(-1,1.3),gold,.9,.8)
# round flowers in gold on the large cloths: centres on a staggered net, seen from the back / side
nx=np.abs(bar(vn[:,0].astype(np.float32)))
def flowers(m,st,r,h,zz,c2,c3):                                                                          # round lotus medallions, eight petals inside a double ring
    a=np.round(zz/(st*.866));o=(a%2)*.5;b=np.round(h/st-o);dh=h-(b+o)*st;dz=zz-a*st*.866;q=np.hypot(dh,dz);an=np.arctan2(dz,dh);w=lambda s:np.clip(.5+s/.4,0,1)
    m=m*(ds>6.5)*np.clip((nx-.35)/.15,0,1);pet=r*(.42+.30*np.abs(np.cos(4*an)));put(m*w(r-q),c3,.55,0);put(m*w(.45-abs(q-r)),gold,.95,.8);put(m*w(pet-q),gold,.95,.8);put(m*w(pet-.8-q),c2,1.,0);put(m*w(r*.24-q),gold,1.,.8)
flowers(is_('hip')*1.,46,13.,y-3,z-14,TWO[0],TWO[3]);flowers(is_('tail')*(x<0)*1.,44,11.,y-3,z-4,TWO[1],TWO[3]);flowers(is_('cape')*(x<-45)*1.,44,10.,y-3,z+8,TWO[0],TWO[3])
# shade from the carving
k=np.where(flat,1+(hp-1)*.0,1+(hp-1)*.55);k=np.where(M|is_('hair','demA','demB','dhairA','dhairB','horn'),1+(hp-1)*.35,k);k=np.where(M&back,1,k)
hol=np.clip(cv,0,1);rid=np.clip(-cv,0,1);sk=is_('skin');dk=np.where(sk,.18,.52);col*=(k*(1-dk*hol))[:,None];tint=np.where(M[:,None],dict(east=S(120,58,24),south=S(52,62,84),west=S(70,16,14))[KEY],col*.6);col+=(tint-col)*(hol*np.where(M,.55,.12))[:,None]
hi=rid*np.where(sk,.04,.30);col+=(np.minimum(col*1.45+.08,1)-col)*hi[:,None]
# face
fc=sk&(x>18)&(z>800);h=y;red=lambda cx,cz,rx,rz:np.exp(-((h-cx)/rx)**2-((z-cz)/rz)**2);put(fc*np.maximum(red(-17,832,11,8),red(31,832,11,8)),dict(east=S(70,120,112),south=S(166,68,88),west=S(226,140,108))[KEY],.38)
WI=dict(east=1.45,south=1.0,west=.80)[KEY];HAIR=C['hair']*.8
def soft(d,w=.35): return np.clip(.5+d/w,0,1)
for e in EY:
    u,z0,W=lid(e,h);inn=(u>.0)&(u<1);top=z0+UP*WI*W;bot=z0-LO*W;o=soft(np.minimum(top-z,z-bot))*inn*fc;put(o,S(244,240,228),1.,0);cx=e[0]+(e[2]-e[0])*.47;cz=z0*0+(e[1]+(e[3]-e[1])*.47)+(UP*WI-LO)/2+.5;q=np.hypot(h-cx,z-cz)
    put(o*soft(3.45-q),S(58,32,20),1.,0);put(o*soft(2.9-q),S(122,70,30),.9,0);put(o*soft(1.75-q),S(12,8,8),1.,0);put(o*soft(.55-np.hypot(h-cx+1.1,z-cz-1.3)),S(255,255,255),1.,0);put(o*np.clip((z-top+2.0)/2.,0,1),S(90,70,64),.45,0)
    o2=((u>-.0)&(u<1))*fc;put(o2*soft(.62-abs(z-top-.15)),S(26,18,20),1.,0);put(o2*soft(.28-abs(z-bot)),S(110,44,32),.8,0);rough[o>.5]=.25
    ub=(h-(e[0]+(e[2]-e[0])*-.06))/((e[2]-e[0])*1.24);zb=dict(east=853.2+12*ub,south=852.8+12*ub-1.5*ub**2,west=856.6+7.5*ub-4.*ub**2)[KEY]+(.0 if e[0]<7 else -.3);th=np.interp(ub,[0,.08,.45,1],dict(east=[1.2,3.0,2.6,.5],south=[1.,2.5,2.1,.3],west=[.6,1.5,1.4,.2])[KEY]);put(((ub>0)&(ub<1))*fc*soft(th-abs(z-zb),.8),HAIR,.95,0)
um=(h-6.9)/13.2;ml_=814.9+dict(east=-1.7,south=-3.8,west=1.9)[KEY]*np.abs(um)**2.6;up_=ml_+(2.6*(1-um**2)**.8 if False else 2.5*np.sqrt(np.clip(1-um**2,0,1))-.7*np.exp(-(um/.16)**2));lw=ml_-4.6*np.sqrt(np.clip(1-(um*1.12)**2,0,1));mm=(abs(um)<1)*fc

if KEY!='east': put(mm*soft(np.minimum(up_-z,z-lw),.6),dict(south=S(120,38,48),west=S(198,92,72))[KEY],.8,0);put(mm*soft(.32-abs(z-ml_)),S(64,16,20),.9,0)
else:                                                                                                    # 开着的嘴：唇、上下牙、舌
    um=(h-6.9)/14.5;Wm=np.sqrt(np.clip(1-um**2,0,1));zz=814.9-1.7*np.clip(abs(um),0,1)**2.6;up_=zz+3.*Wm;lw=zz-8.5*Wm;a=np.sqrt(np.clip(1-((h-6.9)/17.)**2,0,1));put((abs(h-6.9)<17)*fc*soft(np.minimum(zz+6.*a-z,z-(zz-11.6*a)),.8),S(124,44,46),.9,0);i_=(abs(um)<1)*fc*soft(np.minimum(up_-z,z-lw),.6)
    put(i_,S(58,12,16),1.,0);put(i_*soft(z-(up_-2.6),.4),S(240,232,212),1.,0);put(i_*soft(2.2-np.hypot((h-6.9)/2.6,z-(lw+2.6)),.5),S(176,60,60),.9,0)
    be=bar(d['beard'].astype(np.float32));put(sk*soft(be-.42,.25)*(1-i_)*(abs(h-6.9)+abs(z-812)*1.3>15),HAIR*(1+.35*np.sin(h*1.15+.25*z))[:,None],.95,0)
if KEY!='south':                                                                                         # 上唇的须：东方浓，西方细而上翘
    t=(abs(h-6.9)-1.5)/dict(east=24.,west=19.)[KEY];zc=(823.2-6*np.clip(t,0,2)**1.6 if KEY=='east' else 820.8-4.2*np.sin(np.pi*np.clip(t,0,1)*.8)+6.*np.clip(t,0,1)**2.5);th=np.interp(t,[0,.25,1],[1.4,2.6,.4] if KEY=='east' else [.5,1.15,.12]);put(((t>0)&(t<1))*fc*soft(th-abs(z-zc),.7),HAIR,.95,0)

demeye=0
# spread over the seams
def full(a,fill): F=np.zeros((R*R,)+a.shape[1:],np.float32);F[T]=a;return F.reshape((R,R)+a.shape[1:])
mask=(tid>=0).reshape(R,R);dd,ix=N.distance_transform_edt(~mask,return_indices=True);sp_=lambda F:F[ix[0],ix[1]]
Image.fromarray((np.clip(sp_(full(col,0)),0,1)*255).astype('uint8')).save(f'hi_base_{KEY}.png',compress_level=1);mr=np.stack([np.ones_like(rough),rough,metal],1);Image.fromarray((np.clip(sp_(full(mr,0)),0,1)*255).astype('uint8')).save(f'hi_mr_{KEY}.png',compress_level=1)
nr=g('normal').reshape(-1,3);a=np.where(flat|(M&back),0,.8)[:,None];nt=np.array([.5,.5,1],np.float32);nr[T]=nt+(nr[T]-nt)*a;nr=nr.reshape(R,R,3);Image.fromarray((sp_(nr)*255).astype('uint8')).save(f'hi_nor_{KEY}.png',compress_level=1);print('done')
