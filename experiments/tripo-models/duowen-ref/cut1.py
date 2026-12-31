"""python cut1.py <ref/A folder>: statue against a smooth grey studio background -> soft difference map"""
import sys,numpy as np;from PIL import Image;from scipy import ndimage as N
R=sys.argv[1];F=dict(front='main.jpg',fr='cma1959_alt0.jpg',fl='cma1959_alt1.jpg',back='cma1959_alt2.jpg')
out=[]
for k,f in F.items():
    im=Image.open(f'{R}/{f}').convert('RGB');W,H=im.size;s=im.resize((W//2,H//2),Image.LANCZOS);a=np.asarray(s).astype(np.float32);h,w=a.shape[:2]
    q=np.asarray(im.resize((W//16,H//16),Image.BOX)).astype(float);hh,ww=q.shape[:2];Y,X=np.mgrid[0:hh,0:ww];x=X/ww*2-1;y=Y/hh*2-1
    A=np.stack([x**i*y**j for i in range(5) for j in range(9) if i+j<9],-1);ok=np.ones((hh,ww),bool);ok[int(.05*hh):int(.93*hh),int(.27*ww):int(.72*ww)]=False
    for it in range(14):
        c=np.linalg.lstsq(A[ok],q[ok],rcond=None)[0];r=np.abs(q-A@c).max(-1);ok=r<max(3.0,12-it)
        ok=~N.binary_dilation(~ok,iterations=1)
    bg=np.stack([N.zoom((A@c)[...,i],(h/hh,w/ww),order=1)[:h,:w] for i in range(3)],-1)
    d=a-bg;chroma=(a.max(2)-a.min(2))-(bg.max(2)-bg.min(2));e=np.sqrt((d**2).mean(2))+np.clip(chroma,0,None)*.8
    np.savez_compressed(f'kv/{k}.npz',e=e.astype(np.float16));s.save(f'kv/{k}.png')
    m=N.gaussian_filter(e,1)>7;m=N.binary_closing(m,iterations=3);l,n=N.label(m);z=N.sum(m,l,range(1,n+1));m=l==(1+np.argmax(z));m=N.binary_fill_holes(m)
    print(k,a.shape,'bg residual',r[ok].mean().round(2),'mask',m.mean().round(3));v=a.copy();v[~m]=(255,0,255);out.append(Image.fromarray(v.astype('uint8')).resize((600,1000)))
S=Image.new('RGB',(2400,1000));[S.paste(i,(600*k,0)) for k,i in enumerate(out)];S.save('kv/m1.jpg',quality=92)
