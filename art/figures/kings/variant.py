"""python variant.py <east|south|west>: hi0.npz（重新上色前的细模）→ s_<名>.npz（只改了脸和头发，给 paint.py 上色）、hi_<名>.npz（再换手臂、转头、左右翻、改夜叉）。
单位：千分之一，x 前、y 像的左手边、z 上。uv 不动，所以换过来的手臂照用原来那只的贴图。"""
import sys,numpy as np;from scipy.spatial import cKDTree
from face import EY,UP,LO,lid
key=sys.argv[1];d=dict(np.load('hi0.npz'));v=d['v']*1000;f=d['f'];uv=d['uv'];lab=d['lab'];nm=open('names.txt').read().split();I={x:i for i,x in enumerate(nm)}
def verts(*ls): m=np.zeros(len(v),bool);m[f[np.isin(lab,[I[l] for l in ls])].ravel()]=1;return m
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));G=lambda x,c,w:np.exp(-((x-c)/w)**2)
# ---- 脸：眼睛照 face.py 睁开，眉、嘴、须各不相同
sk=verts('skin');F=sk&(v[:,0]>(0 if key=='east' else 14))&(v[:,2]>790)&(abs(v[:,1]-7)<50);h,z,x=v[F,1].copy(),v[F,2].copy(),v[F,0].copy();dz=np.zeros(len(h));dx=np.zeros(len(h));dh=np.zeros(len(h))
wide=dict(east=1.45,south=1.0,west=.80)[key];brow=dict(east=.8,south=.8,west=-.35)[key]
for e in EY:
    u,z0,W=lid(e,h);s=z-z0;W=W*((u>0)&(u<1));lo=LO*W;up=UP*wide
    dz+=np.where(s>0,up*W*np.exp(-np.maximum(s,0)/4.5),up*W*np.clip(1+s/np.maximum(lo,.3),0,1));t=np.clip((s+lo)/np.maximum(lo,.3),0,1);ball=(s<=.1)&(s>-lo);dx+=np.where(ball,.9*wide*W*np.sin(np.pi*t),0)
    m=e[0]+(e[2]-e[0])*.30;zb=858. if e[0]<7 else 857.;dz+=brow*(-2.4*G(h,m,6.5)*G(z,zb,4.2));dx+=max(brow,0)*(1.6*G(h,m,8)*G(z,zb-1,3.2));m=e[0]+(e[2]-e[0])*.95;dz+=(1.5*max(brow,0)+(1.2 if key=='west' else 0))*G(h,m,6)*G(z,862,4)
for e in EY:                                                                                                 # 眉骨：里低外高，一条棱
    if brow>0: q=np.clip((h-e[0])/(e[2]-e[0]),-.35,1.3);zr=853.5+9.5*q;dx+=2.6*G(z,zr,3.4)*st(q,-.35,0)*st(-q,-1.3,-.8);dx+=-1.4*G(z,zr-5.5,2.6)*st(q,-.3,.1)*st(-q,-1.2,-.7)
if brow>0: dx+=-.9*brow*(G(h,3.5,1.3)+G(h,10.5,1.3))*G(z,857,4.5)
# 颧骨、下颌：东方宽下巴，南方颧骨高，西方脸窄一点
dx+=dict(east=1.6,south=2.4,west=.4)[key]*(G(h,-22,9)+G(h,36,9))*G(z,836,7);dx+=dict(east=3.,south=1.8,west=0)[key]*G(h,7,13)*G(z,800,6)
dh+=-(h-7)*dict(east=.02,south=.09,west=.12)[key]*st(-z,-856,-815)*st(x,14,34)
UM=(h-6.9)/14.5;zm=814.9-1.7*np.abs(np.clip(UM,-1,1))**2.6;Wm=np.sqrt(np.clip(1-UM**2,0,1))
if key=='east':                                                                                           # 开口现忿怒相
    band=1.5;s=z-zm;up,dn=3.0*Wm,8.5*Wm;g=np.where(s>band,up*np.exp(-(s-band)/7),np.where(s<-band,-dn*np.exp(-(-s-band)/16),np.where(s>0,s/band*up,s/band*dn)));dz+=g;dx+=np.where(abs(s)<band,-7*Wm*np.sqrt(np.clip(1-(s/band)**2,0,1)),0);dx+=1.3*Wm*(G(s,band+1.6,1.5)+G(s,-band-1.6,1.6));dz+=1.6*(G(h,-9,4)+G(h,23,4))*G(z,818,4);dx+=1.6*(G(h,-14,3.5)+G(h,28,3.5))*G(z,822,8)
if key=='south':                                                                                          # 闭唇：嘴角压下，下唇顶起
    for c in (-7.,20.8): dz+=-3.4*G(h,c,4.5)*G(z,814.8,3.4)
    dz+=1.2*G(h,7,7)*G(z,812,2.5);dx+=1.6*G(h,7,8)*G(z,809,3);dx+=1.2*(G(h,-13,3)+G(h,27,3))*G(z,818,8)
if key=='west':                                                                                           # 微笑：嘴角往上
    for c in (-8.,21.8): dz+=2.7*G(h,c,4.5)*G(z,814.8,3.6);dx+=-.8*G(h,c,2)*G(z,816.5,2)
    dx+=1.7*(G(h,-15,7)+G(h,29,7))*G(z,826,6)
beard=np.zeros(len(v))
if key=='east':                                                                                           # 络腮胡：下巴一圈推出来，一缕一缕
    q=st(-(z+dz),-812,-800)*st(-abs(h-7),-46,-38)*st(x,2,12);q=np.maximum(q,st(abs(h-7)+np.clip(826-(z+dz),0,30)*.55,25,31)*st(-(z+dz),-842,-826)*st(x,2,12)*(abs(h-7)<49));dx+=q*(5+1.5*np.sin(h*1.15+.25*z));dz+=-q*5*G(h,7,16);b=np.zeros(len(v));b[F]=q;beard=b
v[F,1]+=dh;v[F,2]+=dz;v[F,0]+=dx
# ---- 头发
H=verts('hair')&(v[:,2]>780);T=H|(verts('gold')&(v[:,2]>905));z=v[:,2]
if key=='east': k=T*st(z,912,985);a=np.arctan2(v[:,1]-4,v[:,0]+10);v[:,2]+=k*(26+7*np.cos(5*a));v[:,1]+=k*(v[:,1]-4)*.20*np.cos(5*a);v[:,0]+=k*(v[:,0]+10)*.20*np.cos(5*a)
if key=='west': k=T*st(z,908,985);v[:,2]-=k*34;v[:,1]+=k*(v[:,1]-4)*.35;v[:,0]+=k*((v[:,0]+10)*.30-10)
np.savez(f's_{key}.npz',v=v/1000,f=f,uv=uv,lab=lab,beard=beard)
# ---- 手臂：低的拳头那只（像的右手）是好手，左边需要拳头时翻一只过去
v0=v.copy();c=v[f].mean(1);AR=[I[l] for l in('sleeve','frill','guard','hang','skin')];arm=np.isin(lab,AR)&(abs(c[:,1])>50)&(c[:,2]>380)&(c[:,2]<790);MY=3.;out_=(abs(c[:,1]-MY)>78)&(c[:,2]>430)&(c[:,2]<792)&~np.isin(lab,[I[l] for l in('stole','cape','tail','hip')]);R=(arm|out_)&(c[:,1]<0);L=(arm|out_)&(c[:,1]>0);L&=~((lab==I['gold'])&(c[:,2]>692)&(c[:,0]<10))&~((lab==I['hang'])&(c[:,2]>425)&(c[:,2]<560)&(c[:,0]<20)); # 左肩后面的甲、贴着臀侧的垂布留着，不留洞
src=np.arange(len(v))
def forearm(P,ang,out,hold=0):                                                                                   # 抬起右前臂：绕手肘
    e=np.array([-8.,-146.,583.]);t=np.array([77.5,-80.5,552.])-e;n=np.linalg.norm(t);u=t/n;s=((P-e)@u);w=st(s,-6,34);hand=st(s,84,100);ax=np.cross(u,[0,0,1.]);ax/=np.linalg.norm(ax);q=P-e
    def turn(q,a): co,si=np.cos(a)[:,None],np.sin(a)[:,None];return q*co+np.cross(ax,q)*si+ax*((q@ax)[:,None])*(1-co)
    wr=u*92;q=wr+turn(q-wr,np.radians(hold)*hand);q=turn(q,np.radians(ang)*w)                                 # hold：手腕转回来，拳头里的杆是直的
    b=np.radians(out)*w;cb,sb=np.cos(b),np.sin(b);q=np.stack([q[:,0]*cb-q[:,1]*sb,q[:,0]*sb+q[:,1]*cb,q[:,2]],1);return e+q,w
GR=np.array([77.5,-80.5,552.]);AX=GR-np.array([90.,-113.,100.]);AX/=np.linalg.norm(AX);grip={}
def arm_v(ang=0,out=0,hold=0):
    P=v.copy()
    if ang:
        Q,w=forearm(P,ang,out,hold);g=forearm(np.array([GR,GR+AX*6,GR-AX*6]),ang,out,hold)[0];grip['raised']=np.stack([g[0],(g[1]-g[2])/np.linalg.norm(g[1]-g[2])]);sel=np.zeros(len(v),bool);sel[f[R&np.isin(lab,[I['guard'],I['skin']])].ravel()]=1;hg=np.zeros(len(v),bool);hg[f[R&(lab==I['hang'])].ravel()]=1;keep=np.where(sel,1.,np.where(hg,st(v[:,2],470,560)*.8,0.))[:,None];P=P+(Q-P)*keep
    return P
DEM=np.isin(lab,[I[l] for l in('demA','demB','loin','dhairA','dhairB','horn')]);TOP=np.isin(lab,[I['hair'],I['gold']])&(c[:,2]>908);HORN=lab==I['horn']
U_=(c[:,1]<MY-45)&(c[:,2]>400)&(c[:,2]<806)&~R&(lab!=I['stole']);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);vn=np.stack([np.bincount(f.ravel(),np.repeat(fn[:,i],3),len(v)) for i in range(3)],1);vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-12;under=v-vn*3.   # 右半边翻过去垫在底下，补手臂拿走后的洞
def flip(P): Q=P.copy();Q[:,1]=2*MY-Q[:,1];return Q
def build(parts):                                                                                         # [(顶点, 哪些面, 翻不翻)] → 一个网格
    V,F_,U,L_,V0=[],[],[],[],[];n=0
    for P,m,fl in parts:
        ff=f[m];uu=uv[m];ids=np.unique(ff);mp=np.full(len(v),-1);mp[ids]=np.arange(len(ids))+n;q=P[ids];ff=mp[ff]
        if fl:
            q=flip(q)
            if m is R:                                                                                    # 翻过去的那半边：边上贴到原来的身子，不留缝
                e=np.sort(np.concatenate([ff[:,[0,1]],ff[:,[1,2]],ff[:,[2,0]]])-n,1);uq,ct=np.unique(e,axis=0,return_counts=True);bd=np.unique(uq[ct==1]);keep=np.unique(f[~L]);t=cKDTree(v[keep]);dd,ii=t.query(q[bd]);ok=(dd<13)&(q[bd,2]>430)&(q[bd,2]<800);bd=bd[ok];off=v[keep][ii[ok]]-q[bd];dd,jj=cKDTree(q[bd]).query(q,k=6);ww=np.exp(-dd/6)+1e-9;q=q+(off[jj]*ww[...,None]).sum(1)/ww.sum(1)[:,None]*np.exp(-(dd[:,:1]/14)**2)
        if fl: ff=ff[:,::-1];uu=uu[:,::-1]
        V.append(q);F_.append(ff);U.append(uu);L_.append(lab[m]);V0.append(v0[ids]);n+=len(ids)
    return [np.concatenate(a) for a in(V,F_,U,L_,V0)]
allf=np.ones(len(f),bool)
if key=='east': P=v.copy();out=build([(P,allf,False)])
if key=='south': out=build([(arm_v(58,-42,-50),~L&~DEM&~TOP,False),(v,R,True),(under,U_,True),(v,DEM,True)])
if key=='west': out=build([(v,~L&~R&~HORN,False),(v,R,True),(under,U_,True),(arm_v(84,-16,-30),R,False)])
V,FF,U,LL,V0=out
# ---- 转头：脖子以上一起转
yaw,tilt=dict(east=(14,4),south=(-16,3),west=(12,-3))[key];w=st(V0[:,2],772,806)*(np.isin(np.arange(len(V)),np.unique(FF[np.isin(LL,[I['skin'],I['hair'],I['gold']])])))*(V0[:,2]>770)*(abs(V0[:,1])<70);a=np.radians(yaw)*w;b=np.radians(tilt)*w;p=V-[-8,4,790];x=p[:,0]*np.cos(a)-p[:,1]*np.sin(a);y=p[:,0]*np.sin(a)+p[:,1]*np.cos(a);z=p[:,2];V=np.stack([x*np.cos(b)+z*np.sin(b),y,-x*np.sin(b)+z*np.cos(b)],1)+[-8,4,790]
if key=='east':                                                                                           # 整尊左右翻：右手向前仰掌，左手垂下
    V[:,1]=2*MY-V[:,1];FF=FF[:,::-1];U=U[:,::-1]
g=np.stack([GR,AX]);low=g.copy();low[0,1]=2*MY-low[0,1];low[1,1]*=-1
np.savez(f'hi_{key}.npz',v=V/1000,f=FF,uv=U,lab=LL,v0=V0/1000,low=low,raised=grip.get('raised',g),head=np.array([yaw,tilt]));print(key,len(V),len(FF))
