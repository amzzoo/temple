import numpy as np;from scipy import sparse as sp;from scipy.sparse.csgraph import dijkstra
d=np.load('k.npz');v,f,s=d['v'],d['f'],d['s'];n=len(v);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);ar=np.linalg.norm(fn,axis=1)+1e-15;fu=fn/ar[:,None];c=v[f].mean(1)
E=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1);F=np.tile(np.arange(len(f)),3);o=np.lexsort((E[:,1],E[:,0]));E,F=E[o],F[o];k=np.nonzero((E[1:]==E[:-1]).all(1))[0];a,b=F[k],F[k+1]
dc=c[b]-c[a];L=np.linalg.norm(dc,axis=1)+1e-9;conc=((fu[a]*dc).sum(1)-(fu[b]*dc).sum(1))/L/2                       # >0 where the surface folds inward
el=np.linalg.norm(v[E[k,0]]-v[E[k,1]],axis=1);conc=np.clip(conc,0,1);w=L*(1+400*np.clip(conc-.06,0,1)**1.0)+1e-7
G=sp.coo_matrix((np.r_[w,w],(np.r_[a,b],np.r_[b,a])),shape=(len(f),)*2).tocsr();D,_,src=dijkstra(G,indices=np.unique(s[:,0]),min_only=True,return_predecessors=True)
m={};[m.setdefault(i,l) for i,l in s];lab=np.array([m.get(x,-1) for x in src]);un=lab<0;print('triangles not reached',un.sum())
if un.any():
    from scipy.spatial import cKDTree;t=cKDTree(c[~un]);lab[un]=lab[~un][t.query(c[un])[1]]
A=sp.coo_matrix((np.r_[el,el],(np.r_[a,b],np.r_[b,a])),shape=(len(f),)*2).tocsr()
for it in range(6):                                                                       # straighten the borders
    O=sp.csr_matrix((np.ones(len(f)),(np.arange(len(f)),lab)),shape=(len(f),lab.max()+1));sc=(A@O)+O.multiply(sp.csr_matrix(np.full((len(f),1),el.mean()*.5)));lab=np.asarray(sc.argmax(1)).ravel()
np.save('lab.npy',lab);nm=open('names.txt').read().split();rng=np.random.default_rng(3);P=dict(skin=(.95,.75,.6),hair=(.1,.1,.2),gold=(.95,.75,.1),cape=(.1,.6,.3),mail=(.3,.4,.8),cord=(.8,.1,.1),stole=(.2,.5,.95),sleeve=(.9,.4,.2),frill=(.5,.9,.4),guard=(.6,.45,.1),hang=(.8,.2,.6),band=(.6,.1,.1),petal=(1,.9,.5),sash=(.1,.8,.7),panel=(.2,.2,.7),trouser=(.9,.6,.8),tail=(.7,.3,.1),lining=(.4,.4,.4),knee=(.5,.7,.2),boot=(.3,.2,.1),shoe=(.05,.05,.05),demA=(.3,.6,.6),demB=(.7,.35,.3),loin=(1,1,1),dhairB=(1,.3,0),dhairA=(1,.5,0),horn=(1,1,.8),hip=(.45,.25,.6))
np.save('lab_c.npy',np.array([P[x] for x in nm]));print({x:int((lab==i).sum()) for i,x in enumerate(nm)})
