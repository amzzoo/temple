from rig import *
TEX3=np.array(Image.open('monk3-color.png').convert('RGB'))
NC,NR=26,9; isl=np.load('isl.npy'); tri=m.idx.reshape(-1,3)
low=np.isin(isl,[3,4])&(m.pos[:,1]<.50); drop=np.isin(isl,[2,5])|low
keep=~drop[tri].any(1)
nv=len(m.pos); grid=lambda r,c: nv+r*(NC+1)+c
rt=[]
for r in range(NR-1):
    for c in range(NC): a,b,d,e=grid(r,c),grid(r,c+1),grid(r+1,c),grid(r+1,c+1); rt+=[(a,d,b),(b,d,e)]
IDX=np.concatenate([tri[keep],np.array(rt)]).ravel()
th=np.linspace(0,2*np.pi,NC+1); vr=np.linspace(0,1,NR)
UV=np.concatenate([m.uv,np.array([[(5+334*c/NC)/1024,(105+334*v)/1024] for v in vr for c in range(NC+1)])])
def gnorm(G):
    dc=np.roll(G[:,:-1],-1,1)-np.roll(G[:,:-1],1,1); dc=np.concatenate([dc,dc[:,:1]],1); dr=np.gradient(G,axis=0); n=np.cross(dc,dr); return n/np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-9)
def belt(p):   # 腰带下沿那一圈：中心和两个半径
    l,r,f,b=p[173],p[684],p[648],p[1019]; c=(l+r)/2; mid=(f+b)/2; cc=np.array([c[0],(l[1]+r[1]+f[1]+b[1])/4+.004,mid[2]]); return cc,np.linalg.norm(r-l)/2*.985,np.linalg.norm(f-b)/2*.985
def robe_stand(WR,P,p,hem=.13):
    R=WR[0]@RR[0].T; c0,bx,bz=belt(p)
    G=np.zeros((NR,NC+1,3)); chain={s:[P[ID[s+'UpLeg']],P[ID[s+'Leg']],P[ID[s+'Foot']]] for s in('Left','Right')}
    def at(s,y):
        a,b,c=chain[s]
        if y>a[1]: return a
        if y>b[1]: return a+(b-a)*(a[1]-y)/max(1e-6,a[1]-b[1])
        return b+(c-b)*min(1,(b[1]-y)/max(1e-6,b[1]-c[1]))
    fwd=R@np.array([0,0,1.]); fwd[1]=0; fwd/=np.linalg.norm(fwd); rt_=np.array([fwd[2],0,-fwd[0]])
    top=c0[1]
    for r,v in enumerate(vr):
        y=top+(hem-top)*v; L,Q=at('Left',y),at('Right',y); k=min(1,v/.22); k=k*k*(3-2*k)
        rx=np.interp(v,[0,.12,.3,.7,1],[bx,.139,.108,.096,.108]); rz=np.interp(v,[0,.12,.3,.7,1],[bz,.114,.118,.110,.122])
        for c in range(NC+1):
            cs,sn=math.cos(th[c]),math.sin(th[c]); w=np.clip(.5+.75*cs,0,1); w=w*w*(3-2*w)
            leg=Q+(L-Q)*w; cen=c0*(1-k)+leg*k; rip=1+(.045*math.cos(7*th[c]+.6)+.03*math.cos(11*th[c]+2.3))*smooth(.15,.9,v)
            g=cen+rt_*cs*rx*rip+fwd*sn*rz*rip; g[1]=y; G[r,c]=g
    return G
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def robe_sit(WR,P,p):
    R=WR[0]@RR[0].T; c0,bx,bz=belt(p); G=np.zeros((NR,NC+1,3)); top=c0[1]
    for c in range(NC+1):
        cs,sn=math.cos(th[c]),math.sin(th[c])
        # 盘腿的外形：两膝在侧前方，前面是交叠的小腿，后面收到臀部
        knee=math.exp(-((math.atan2(sn,abs(cs))-.42)/.42)**2); foot=.170+.205*knee+.030*max(0,sn)**2-.015*max(0,-sn)
        kh=.122+.040*knee-.045*max(0,sn)**3
        rows=[(0,bx,bz,top),(.12,bx*1.10,bz*1.16,top-.06),(.27,None,.50,max(kh+.045,.17)),(.42,None,.74,kh+.022),(.56,None,.91,kh-.012),(.70,None,.995,kh-.055),(.84,None,1.0,.030),(1,None,.93,.0)]
        vs=[q[0] for q in rows]
        pts=[]
        for q in rows:
            if q[1]: pts.append((q[1]*cs,q[3],q[2]*sn))
            else: pts.append((foot*q[2]*cs,q[3],foot*q[2]*sn))
        pts=np.array(pts)
        for r,v in enumerate(vr):
            G[r,c]=[np.interp(v,vs,pts[:,0])+c0[0],np.interp(v,vs,pts[:,1]),np.interp(v,vs,pts[:,2])+c0[2]*.6]
            rip=.006*math.cos(9*th[c]+1)*smooth(.2,.6,v); G[r,c]+=[rip*cs,rip*.6*(v<.95),rip*sn]
    return G
def full(p,n,G): return np.concatenate([p,G.reshape(-1,3)]),np.concatenate([n,gnorm(G).reshape(-1,3)])
def ry(a): return Rotation.from_euler('y',a,degrees=True).as_matrix()
def rx(a): return Rotation.from_euler('x',a,degrees=True).as_matrix()
HIPY=.742
def folded(WR,hip):   # 叉手：两手叠在小腹前
    P=fk(WR,hip); c=P[ID['Spine']]; f=(WR[ID['Spine']]@RR[ID['Spine']].T)
    for s,sg,dz in (('Right',-1,.155),('Left',1,.180)):
        w=c+f@np.array([sg*.085,.045+(.012 if s=='Left' else 0),dz-.02]); arm(WR,hip,s,w,f@np.array([sg*.55,-1.,-.75]),f@np.array([-sg*1.,-.12,.12]),f@np.array([0,.0,-1.]))
def narrow(WR,a=3.4):
    for s,sg in (('Left',1),('Right',-1)):
        R=Rotation.from_euler('z',-sg*a,degrees=True).as_matrix()
        for q in ('UpLeg','Leg'): WR[ID[s+q]]=R@WR[ID[s+q]]
def stand():
    WR=RR.copy(); hip=np.array([0,HIPY,0.]); narrow(WR)
    
    WR[ID['Head']]=rx(7)@RR[ID['Head']]; folded(WR,hip); P=fk(WR,hip); p,n=skin(WR,P); used=np.unique(IDX[IDX<nv]); dy=p[used,1].min(); p[:,1]-=dy; P[:,1]-=dy; return full(p,n,robe_stand(WR,P,p))
CALM=.62
def walk(ph):
    WR=rotof('walk.001',2.375*ph%2.375); base=RR
    for k in range(len(N)):   # 经行走得慢、步子小：往站姿收一些
        q=Rotation.from_matrix(WR[k]@RR[k].T).as_rotvec(); f=CALM if 'Leg' in N[k] or 'Foot' in N[k] or 'Toe' in N[k] else .5; WR[k]=Rotation.from_rotvec(q*f).as_matrix()@RR[k]
    narrow(WR); WR[ID['Head']]=rx(7)@RR[ID['Head']]; hip=np.array([0,HIPY,0.]); folded(WR,hip); P=fk(WR,hip); p,n=skin(WR,P)
    used=np.unique(IDX[IDX<nv]); dy=p[used,1].min(); p[:,1]-=dy; P[:,1]-=dy; return full(p,n,robe_stand(WR,P,p))
def sit(breath=0):
    WR=RR.copy(); hip=np.array([0,.105,0.])
    for s,sg in (('Left',1),('Right',-1)):   # 大腿往侧前方，小腿收回来（都盖在袍子里）
        WR[ID[s+'UpLeg']]=aim(ID[s+'UpLeg'],[0,-1,0],[0,0,1],[sg*.8,.02,.6],[0,1,0]); WR[ID[s+'Leg']]=aim(ID[s+'Leg'],[0,-1,0],[0,0,1],[-sg*.95,-.05,.25],[0,1,0])
        for q in ('Foot','ToeBase','Toe_End'): WR[ID[s+q]]=WR[ID[s+'Leg']]@RR[ID[s+'Leg']].T@RR[ID[s+q]]
    WR[ID['Head']]=rx(9)@RR[ID['Head']]
    for s,sg,y,z in (('Left',1,.172,.150),('Right',-1,.190,.146)):   # 禅定印：右手叠在左手上，手心向上
        arm(WR,hip,s,[sg*.095,y,z-.01],[sg*.6,-.8,-.7],[-sg*1.,-.06,.14],[0,1.,.05])
    P=fk(WR,hip); p,n=skin(WR,P); legs=np.isin(isl,[0,1,10,11]); p[legs]=[0,.06,.02]
    return full(p,n,robe_sit(WR,P,p))
def shot3(p,n,az,size=560,ppu=360,base=.95,el=6,key=(.45,.75,.55)):
    t=math.radians(az); phi=math.radians(el); r=np.array([math.cos(t),0,-math.sin(t)]); u=np.array([-math.sin(t)*math.sin(phi),math.cos(phi),-math.cos(t)*math.sin(phi)]); vw=np.cross(r,u)
    xy=np.column_stack((size/2+ppu*(p@r),size*base-ppu*(p@u)))*2
    # 法线 → 明暗：主光 + 天光，离线预览用
    k=np.array(key)/np.linalg.norm(key); L=k[0]*r+k[1]*np.array([0,1,0])+k[2]*vw
    g=np.clip(.62+.42*np.clip(n@L,0,1)+.10*n[:,1],.4,1.12)
    n2=np.zeros_like(n); s=np.clip((g/1.0-.90)/.10,-6,1.6)
    im=raster(xy,p@vw,UV,n,IDX,TEX3,size*2); sh=rast_scalar(xy,p@vw,g,IDX,size*2)
    a=im.astype(float); a[...,:3]=np.clip(a[...,:3]*sh[...,None],0,255); im=Image.fromarray(a.astype('u1')).resize((size,size),Image.Resampling.BOX)
    bg=Image.new('RGBA',(size,size),(205,200,188,255)); bg.alpha_composite(im); return bg.convert('RGB')
@njit(cache=True)
def rast_scalar(xy,z,g,idx,size):
    out=np.ones((size,size)); depth=np.full((size,size),-1e20)
    for i in range(0,len(idx),3):
        a,b,c=idx[i],idx[i+1],idx[i+2]; ax,ay=xy[a]; bx,by=xy[b]; cx,cy=xy[c]; det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(det)<1e-9: continue
        for y in range(max(0,int(math.floor(min(ay,by,cy)))),min(size,int(math.ceil(max(ay,by,cy)))+1)):
            for x in range(max(0,int(math.floor(min(ax,bx,cx)))),min(size,int(math.ceil(max(ax,bx,cx)))+1)):
                s=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det; t=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det; r=1-s-t
                if min(s,t,r)<-1e-7: continue
                zz=s*z[a]+t*z[b]+r*z[c]
                if zz<=depth[y,x]: continue
                depth[y,x]=zz; out[y,x]=s*g[a]+t*g[b]+r*g[c]
    return out
if __name__=='__main__':
    print('verts',len(UV),'tris',len(IDX)//3,'used',len(np.unique(IDX)))
    rows=[stand(),walk(.25),sit()]
    for p,n in rows: u=np.unique(IDX); print(p[u].min(0).round(3),p[u].max(0).round(3))
    sheet([[shot3(p,n,a,480,300) for a in (0,40,90,180)] for p,n in rows],'t2.png')
