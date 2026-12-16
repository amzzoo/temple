from base import *
from publish_sit import world as nodeworld
N=[m.g['nodes'][j]['name'].split(':')[-1] for j in m.joints]; ID={n:i for i,n in enumerate(N)}
RW=np.linalg.inv(m.ibm); RP=RW[:,:3,3].copy(); RR=RW[:,:3,:3].copy()
for k in range(len(RR)):
    u,_,v=np.linalg.svd(RR[k]); RR[k]=u@v
PAR=[m.joints.index(m.parents[j]) if m.parents[j] in m.joints else -1 for j in m.joints]
ORDER=[];
def _o(k):
    ORDER.append(k); [ _o(c) for c in range(len(N)) if PAR[c]==k ]
_o(0)
# (粗细, 长, 粗细) 按骨头自己的轴，y 沿骨头
S=np.ones((len(N),3))
def sc(names,t,l,t2=None):
    for n in names: S[ID[n]]=(t,l,t2 or t)
sc(['Hips'],1.28,1.5,1.5)
sc(['Spine'],1.24,1.5,1.48); sc(['Spine1'],1.22,1.5,1.50); sc(['Spine2'],1.2,1.35,1.46)
sc(['Neck'],1.0,1.35); 
sc(['LeftShoulder','RightShoulder'],1.25,1.5)
sc(['LeftArm','RightArm'],1.3,2.15); sc(['LeftForeArm','RightForeArm'],1.2,1.95); sc(['LeftHand','RightHand'],1.25,1.2)
for n in N:
    if 'Hand' in n and n[-1].isdigit(): S[ID[n]]=(1.2,1.2,1.2)
sc(['LeftUpLeg','RightUpLeg'],1.2,1.95); sc(['LeftLeg','RightLeg'],1.15,1.65); sc(['LeftFoot','RightFoot','LeftToeBase','RightToeBase'],1.22,1.22)
HEAD=.80; sc(['Head'],HEAD,HEAD)
# 头在原始姿势里先改形：孩子的大额头、低耳朵 → 成年的脸
def head_shape(p):
    p=p.copy(); t=np.clip((p[:,1]-.757)/.243,0,1); isle=np.load('isl.npy'); h=np.isin(isle,[8,13,9,14])
    t2=np.interp(t,[0,.43,1],[-.06,.46,1]); w=np.interp(t,[0,.18,.45,.75,1],[1.12,1.08,.95,.88,.86]); d=np.interp(t,[0,.2,.5,1],[1.05,1.0,.92,.9])
    q=p.copy(); cz=.006; q[:,1]=.757+.243*t2; q[:,0]*=w; q[:,2]=cz+(p[:,2]-cz)*d
    ear=np.isin(isle,[9,14]); sgn=np.sign(p[:,0]); q[ear,0]=(sgn*.086+(p[:,0]-sgn*.086)*.55*1.0)[ear]
    inner=np.abs(p[:,0])<.0; 
    return np.where(h[:,None],q,p)
BP=head_shape(m.pos)
def rotof(clip,t):
    d={k:v.copy() for k,v in m.defaults.items()}
    for i,k,typ,ts,vs in m.channels[clip]:
        if k!='rotation': continue
        j=max(0,min(int(np.searchsorted(ts,t,side='right')-1),len(ts)-1)); a=vs[j].astype(float)
        if j+1<len(ts):
            f=float(np.clip((t-ts[j])/(ts[j+1]-ts[j]),0,1)); b=vs[j+1].astype(float); b=b if a@b>=0 else -b; a=(1-f)*a+f*b; a/=np.linalg.norm(a)
        d[k][i]=a
    w=nodeworld(m,d)[m.joints][:,:3,:3].copy()
    for k in range(len(w)):
        u,_,v=np.linalg.svd(w[k]); w[k]=u@v
    return w
def fk(WR,hip):
    P=np.zeros((len(N),3)); P[0]=hip
    for k in ORDER[1:]:
        p=PAR[k]; P[k]=P[p]+WR[p]@(S[p]*(RR[p].T@(RP[k]-RP[p])))
    return P
def skin(WR,P):
    M=np.zeros((len(N),3,3)); NM=np.zeros_like(M)
    for k in range(len(N)): M[k]=WR[k]@np.diag(S[k])@RR[k].T; NM[k]=WR[k]@np.diag(1/S[k])@RR[k].T
    out=np.zeros_like(BP,dtype=float); no=np.zeros_like(out)
    for c in range(4):
        k=m.j[:,c]; w=m.w[:,c:c+1]
        out+=w*(P[k]+np.einsum('nij,nj->ni',M[k],BP-RP[k])); no+=w*np.einsum('nij,nj->ni',NM[k],m.norm)
    return out,no/np.maximum(np.linalg.norm(no,axis=1,keepdims=True),1e-9)
def frame(y,hint):
    y=y/np.linalg.norm(y); h=hint-(hint@y)*y; h/=np.linalg.norm(h); return np.stack([np.cross(y,h),y,h],1)
def aim(k,dr,hr,d,h):  # 把原始姿势里的方向 dr / hr 转到 d / h
    return frame(np.array(d,float),np.array(h,float))@frame(np.array(dr,float),np.array(hr,float)).T@RR[k]
def arm(WR,hip,side,wrist,pole,fing,palm):
    """两节手臂：手腕放到 wrist，手肘朝 pole，手指朝 fing、手心朝 palm"""
    s=1 if side=='Left' else -1; a,b,h=ID[side+'Arm'],ID[side+'ForeArm'],ID[side+'Hand']
    P=fk(WR,hip); A=P[a]; l1=np.linalg.norm(S[a]*(RR[a].T@(RP[b]-RP[a]))); l2=np.linalg.norm(S[b]*(RR[b].T@(RP[h]-RP[b])))
    v=np.array(wrist,float)-A; D=min(np.linalg.norm(v),(l1+l2)*.999); v/=np.linalg.norm(v); c=(l1*l1+D*D-l2*l2)/(2*l1*D); q=np.array(pole,float); q-=(q@v)*v; q/=np.linalg.norm(q)
    E=A+v*l1*c+q*l1*math.sqrt(max(0,1-c*c)); W=A+v*D
    nrm=np.cross(E-A,W-E); nrm=nrm/np.linalg.norm(nrm)
    up=(E-A); fo=(W-E); elbow_out=q
    # 原始姿势：手臂沿 ±x，手肘向后（-z）、手背向上
    WR[a]=aim(a,RP[b]-RP[a],[0,0,-1],up,elbow_out); WR[b]=aim(b,RP[h]-RP[b],[0,0,-1],fo,elbow_out*.5-np.cross(np.array(fing,float),np.array(palm,float))*.0+elbow_out*.5)
    WR[h]=aim(h,[s,0,0],[0,-1,0],fing,palm); R=WR[h]@RR[h].T
    for k in range(len(N)):
        if N[k].startswith(side+'Hand') and k!=h: WR[k]=R@RR[k]
    return l1+l2,D
