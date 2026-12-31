"""python kpaint.py <Tripo texture folder>: keeps the statue's own painting; skin evened, half-open eyes, gold made metal, colours lifted -> hi_base/mr/nor.png, hi.npz"""
import sys,glob,numpy as np;from PIL import Image;from scipy import ndimage as N
R=4096;g=lambda k:np.asarray(Image.open(glob.glob(sys.argv[1]+f'/*{k}.jpg')[0]).convert('RGB').resize((R,R))).astype(np.float32)/255
d=dict(np.load('k.npz'));v,f,uv=d['v'],d['f'],d['uv'];np.savez('hi.npz',v=v,f=f,uv=uv,lab=np.zeros(len(f),int));open('names.txt','w').write('all')
P=uv.copy();P[...,0]*=R;P[...,1]=(1-P[...,1])*R;P-=.5;lo=np.floor(P.min(1)).astype(int);sz=(np.ceil(P.max(1)).astype(int)-lo).max(1)+1;tid=np.full(R*R,-1,np.int32);bc=np.zeros((R*R,3),np.float32)
for a,b in ((0,4),(4,8),(8,16),(16,32),(32,64),(64,128),(128,512)):
    q=np.nonzero((sz>a)&(sz<=b))[0];G=np.stack(np.meshgrid(np.arange(b),np.arange(b)),-1).reshape(-1,2);st=max(1,4000000//(b*b))
    for k in range(0,len(q),st):
        t=q[k:k+st];X=lo[t][:,None]+G[None];p0,p1,p2=(P[t,i][:,None] for i in range(3));cr=lambda u,w:u[...,0]*w[...,1]-u[...,1]*w[...,0];ar=cr(p1-p0,p2-p0);ar=np.where(abs(ar)<1e-9,1e-9,ar);b1=cr(X-p0,p2-p0)/ar;b2=cr(p1-p0,X-p0)/ar;b0=1-b1-b2;ok=(np.minimum(np.minimum(b0,b1),b2)>-.04)&(X>=0).all(-1)&(X<R).all(-1);i,j=np.nonzero(ok);ix=X[i,j,1]*R+X[i,j,0];tid[ix]=t[i];bc[ix]=np.stack([b0[i,j],b1[i,j],b2[i,j]],1)
T=np.nonzero(tid>=0)[0];B=bc[T];V3=f[tid[T]];x,y,z=(sum(B[:,k]*v[V3[:,k],i].astype(np.float32) for k in range(3))*1000 for i in range(3));print('covered',round(len(T)/R/R,3))
raw=g('basecolor');base=raw.reshape(-1,3)[T];S=lambda *c:np.array(c,np.float32)/255;mx,mn=base.max(1),base.min(1);sat=(mx-mn)/np.maximum(mx,.05);lum=raw@np.array([.3,.59,.11],np.float32);hp=np.clip((lum/np.maximum(N.gaussian_filter(lum,20),.05)).ravel()[T],.7,1.2)
col=np.clip(base,0,1)**(1/1.5);gr=col.mean(1,keepdims=True);col=np.clip(gr+(col-gr)*1.28,0,1);metal=np.zeros(len(T),np.float32);rough=np.full(len(T),.62,np.float32)
def put(m,c,a=1.): a=(m*a).astype(np.float32);col[:]=col*(1-a[:,None])+c*a[:,None]
hair=(x<45)&(z>765)&(z<872)&(abs(y+10)<105)&(sat>.28)&(base[:,0]>base[:,2]+.06)&(mx<.8)&(x<10);put(hair,S(38,38,46))
gold=(sat>.40)&(mx>.36)&(base[:,0]>base[:,1])&(base[:,1]>base[:,2]*1.18)&(base[:,1]>base[:,0]*.66)&((z>876)|((abs(y+8)<112)&(z<760)&(z>300)&(sat>.5)));put(gold,np.stack([col[:,0]*1.12,col[:,1]*1.06,col[:,2]*.8],1).clip(0,1));metal[gold]=.75;rough[gold]=.38
pale=(mn>.36)&(sat<.36);face=(x>30)&(z>753)&(z<866)&(y>-62)&(y<41);neck=(z>690)&(z<785)&(abs(y+10)<36)&(sat<.45)&(mx>.3);nape=(x<-5)&(z>752)&(z<785)&(abs(y+10)<34)&(mx>.2);ax=62+(z-530)*.145;arm=(y>132)&(z>528)&(sat<.34)&((abs(x-ax)<31)|(z>672));hand=(y<-108)&(y>-222)&(z>275)&(z<491)&(x>0)
sk=(face&(mn>.22)&(sat<.6))|(neck&(x>-5))|nape|(arm&(mn>.25))|(hand&pale);q=np.zeros(R*R,bool);q[T]=sk;q=N.binary_closing(q.reshape(R,R),iterations=7).ravel()[T];sk|=q&(((y<-108)&(y>-222)&(z>280)&(z<491)&(x>0))|((y>150)&(z>560)&(x>38))|((x>30)&(z>755)&(z<862)&(abs(y+11)<46)));q=np.zeros(R*R,np.float32);q[T]=sk;skf=np.maximum(N.gaussian_filter(q.reshape(R,R),1.6).ravel()[T],sk*.5);skin=S(243,214,188);put(skf,skin);col[sk]*=(1+(hp[sk]-1)*.08)[:,None];rough[sk]=.55
h=y;red=lambda cx,cz,rx,rz:np.exp(-((h-cx)/rx)**2-((z-cz)/rz)**2);F=sk&(x>40)&(z>755)&(z<866);put(F*np.maximum(red(-34,806,11,8),red(13,806,11,8)),S(240,150,128),.30)
def soft(q,w=.35): return np.clip(.5+q/w,0,1)
ff=(x>40)&(z>755)&(z<866)&(y>-62)&(y<41)
for e,s in ((-17.5,-1),(-.5,1)):                                                             # eyes: inner corner and direction; brows
    u=np.clip((h-e)*s/28,0,1);ln=821+1.0*u+7.2*u**2.3;W=np.clip(np.sin(np.pi*np.clip(u,0,1)**.9),0,1)**.7;i=(u>.01)&(u<.985)&ff;top=ln+.55*W+.1;bot=ln-2.9*W;o=soft(np.minimum(top-z,z-bot))*i
    put(o,S(246,242,234));cx=e+s*13.2;q=np.hypot(h-cx,z-(822.0-.2));put(o*soft(2.7-q),S(40,26,22));put(o*soft(2.2-q),S(74,46,32),.9);put(o*soft(1.25-q),S(10,8,10));put(o*soft(.42-np.hypot(h-cx+.8,z-822.7)),S(255,255,255));put(o*np.clip((z-top+1.3)/1.3,0,1),S(90,74,70),.4);rough[o>.5]=.25
    put(i*soft(.42*(.5+W*.5)-abs(z-top-.1)),S(28,22,26));put(i*soft(.16-abs(z-bot)),S(150,96,84),.7)
    ub=(h-(e+s*4.6 if False else (-14.5 if s<0 else -4.5)))*s/36;ub=np.clip(ub,0,1);zb=833.8+11.0*np.sin(np.pi*.5*np.clip(ub/.66,0,1))-5.*np.clip((ub-.66)/.34,0,1)**1.7;put(((ub>.0)&(ub<1))*ff*soft(np.interp(ub,[0,.15,.55,1],[.25,.75,.95,.1])-abs(z-zb),.5),S(36,34,42),.95)
lips=face&(base[:,0]>base[:,1]*1.45)&(z<797)&(z>770);put(lips,S(206,72,66));put(ff&(abs(h+11)<13)&(z>770)&(z<797)&~lips&~sk,skin)
def full(a): F=np.zeros((R*R,)+a.shape[1:],np.float32);F[T]=a;return F.reshape((R,R)+a.shape[1:])
mask=(tid>=0).reshape(R,R);ix=N.distance_transform_edt(~mask,return_distances=False,return_indices=True);sv=lambda A,n:Image.fromarray((np.clip(A[ix[0],ix[1]],0,1)*255).astype('uint8')).save(n,compress_level=1)
sv(full(col),'hi_base.png');sv(full(np.stack([np.ones_like(rough),rough,metal],1)),'hi_mr.png');nr=g('normal').reshape(-1,3);k=np.where(face,.25,.8)[:,None];n0=np.array([.5,.5,1],np.float32);nr[T]=n0+(nr[T]-n0)*k;sv(nr.reshape(R,R,3),'hi_nor.png');print('done')
