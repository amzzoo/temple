"""python fix.py: cracks, chips and the spike smoothed away (numpy), writes h0.npz"""
import numpy as np;from scipy import sparse as sp
d=np.load('k.npz');v,f,uv=d['v'].copy(),d['f'],d['uv'];lab=np.load('lab.npy');nm=open('names.txt').read().split();I={x:i for i,x in enumerate(nm)};n=len(v)
E=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);A=sp.coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr();A.data[:]=1;D=sp.diags(1/np.maximum(A.sum(1).A1 if hasattr(A.sum(1),'A1') else np.asarray(A.sum(1)).ravel(),1))@A
def only(l): a=np.zeros(n,bool);b=np.zeros(n,bool);a[f[lab==I[l]].ravel()]=1;b[f[lab!=I[l]].ravel()]=1;return a&~b
def inner(m,k):
    for _ in range(k): m=m&~((A@(~m).astype(float))>0)
    return m
def smooth(m,it,lam=.6):
    global v;w=m.astype(float)
    for _ in range(4): w=np.minimum(w,.5*w+.5*(D@w))
    for _ in range(it): v=v+(lam*w)[:,None]*(D@v-v)
x0=v.copy();back=v[:,0]<-.02
smooth(only('cape')&back,90);smooth(only('hip'),110);smooth(inner(only('gold')&back&(abs(v[:,1])<.10)&(v[:,2]>.59)&(v[:,2]<.72),1),70);smooth(only('tail')&back,22);smooth(only('panel'),14);smooth(inner(only('gold')&(v[:,0]>0)&(v[:,2]>.585)&(v[:,2]<.64)&(v[:,1]<-.02),1),30)
s=(v[:,1]>.1835)&(v[:,2]>.748)&(v[:,2]<.7605);print('spike vertices',s.sum(),v[s][:,1].max());
for _ in range(400): v[s]=(D@v)[s]
print('largest move',np.linalg.norm(v-x0,axis=1).max().round(4),'spike now',v[s][:,1].max().round(4));np.savez('h0.npz',v=v,f=f,uv=uv,lab=lab)
