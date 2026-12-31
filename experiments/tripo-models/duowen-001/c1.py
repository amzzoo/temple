import sys,numpy as np;from PIL import Image,ImageDraw;from scipy import ndimage as N
R=sys.argv[1]+'/bishamon/C1869_C00703';F=dict(front='48',left='50',back='51',right='52');out=[];st=[]
for k,f in F.items():
    im=Image.open(R+f+'.jpg').convert('RGB');W,H=im.size;s=im.resize((W//2,H//2),Image.LANCZOS);a=np.asarray(s).astype(np.float32);h,w=a.shape[:2];q=np.asarray(im.resize((W//16,H//16),Image.BOX)).astype(float);hh,ww=q.shape[:2];Y,X=np.mgrid[0:hh,0:ww];x=X/ww*2-1;y=Y/hh*2-1
    A=np.stack([x**i*y**j for i in range(5) for j in range(6) if i+j<6],-1);ok=(y<.50)&(abs(x)>.02);ok[(abs(x)<.62)&(y>-.85)]=False
    for it in range(12):
        c=np.linalg.lstsq(A[ok],q[ok],rcond=None)[0];r=np.abs(q-A@c).max(-1);ok=(r<max(4,16-it))&(y<.52);ok=~N.binary_dilation(~ok)|((y<-.85)&(r<8))
    bg=np.stack([N.zoom((A@c)[...,i],(h/hh,w/ww),order=1)[:h,:w] for i in range(3)],-1);e=np.sqrt(((a-bg)**2).mean(2));np.savez_compressed(f'tn/{k}.npz',e=e.astype(np.float16));s.save(f'tn/{k}.png')
    m=N.gaussian_filter(e,1)>9;print(k,a.shape,'residual',r[ok].mean().round(2));v=a.copy();v[~m]=(255,0,255);v=Image.fromarray(v.astype('uint8'));out.append(v.resize((600,round(600*h/w))));st.append((k,v))
S=Image.new('RGB',(2400,950));[S.paste(i,(600*k,0)) for k,i in enumerate(out)];S.save('tn/m1.jpg',quality=92)
S=Image.new('RGB',(2400,1640))
B=dict(front=(180,1130),left=(240,1050),back=(280,1130),right=(290,1090))
for i,(k,v) in enumerate(st):
    x0,y0=B[k];g=v.crop((x0,y0,x0+600,y0+410)).resize((1200,820),Image.LANCZOS);g=g.point(lambda t:int(255*(t/255)**.55));d=ImageDraw.Draw(g)
    for t in range(0,600,50): d.line((t*2,0,t*2,820),fill=(80,80,255));d.text((t*2+2,1),str(x0+t),fill='yellow')
    for t in range(0,410,50): d.line((0,t*2,1200,t*2),fill=(80,80,255));d.text((2,t*2+1),str(y0+t),fill='yellow')
    S.paste(g,(1200*(i%2),820*(i//2)))
S.save('tn/base.jpg',quality=92)
