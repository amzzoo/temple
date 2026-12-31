"""python face.py: hi0.npz -> hi.npz; eyes opened, inner brows lowered, mouth corners lowered. Units: thousandths, front view (y right, z up)."""
import numpy as np
EY=[(-1.,845.,-24.,851.6),(15.2,844.4,38.2,851.8)];UP,LO=2.3,5.3                                      # inner corner, outer corner
def lid(e,h): u=np.clip((h-e[0])/(e[2]-e[0]),0,1);return u,e[1]+(e[3]-e[1])*u,np.sin(np.pi*u**.85)**.8
if __name__=='__main__':
    d=dict(np.load('hi0.npz'));v=d['v']*1000;nm=open('names.txt').read().split();sk=np.zeros(len(v),bool);sk[d['f'][d['lab']==nm.index('skin')].ravel()]=1;F=sk&(v[:,0]>18)&(v[:,2]>800)&(abs(v[:,1]-7)<48);h,z=v[F,1].copy(),v[F,2].copy();x=v[F,0].copy();dz=np.zeros(len(h));dx=np.zeros(len(h))
    for e in EY:
        u,z0,W=lid(e,h);s=z-z0;in_=(u>0)&(u<1);W=W*in_;lo=LO*W
        g=np.where(s>0,UP*W*np.exp(-np.maximum(s,0)/4.5),UP*W*np.clip(1+s/np.maximum(lo,.3),0,1));dz+=g
        t=np.clip((s+lo)/np.maximum(lo,.3),0,1);ball=(s<=.1)&(s>-lo);dx+=np.where(ball,.9*W*np.sin(np.pi*t),0)
        m=e[0]+(e[2]-e[0])*.30;zb=858. if e[0]<7 else 857.;dz+=-2.4*np.exp(-((h-m)/6.5)**2-((z-zb)/4.2)**2);dx+=1.0*np.exp(-((h-m)/7)**2-((z-zb+2)/3)**2)
        m=e[0]+(e[2]-e[0])*.95;dz+=1.5*np.exp(-((h-m)/6)**2-((z-862)/4)**2)
    dx+=-.7*(np.exp(-((h-3.5)/1.3)**2)+np.exp(-((h-10.5)/1.3)**2))*np.exp(-((z-857)/4.5)**2)              # frown lines
    for c in (-7.,20.8): dz+=-2.0*np.exp(-((h-c)/4)**2-((z-814.8)/3.2)**2)
    v[F,2]+=dz;v[F,0]+=dx;d['v']=v/1000;np.savez('hi.npz',**d);print('face vertices',F.sum(),'max dz',dz.max().round(2),dz.min().round(2))
