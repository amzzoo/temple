import sys,glob,numpy as np;from PIL import Image,ImageDraw;from scipy import ndimage as N
R=sys.argv[1]+'/tennyo/C488-kissho_C00815';F=dict(front='60',s562='62',back='63',s564='64');out=[];st=[]
for k,f in F.items():
    im=Image.open(R+f+'.jpg').convert('RGB');W,H=im.size;s=im.resize((W//2,H//2),Image.LANCZOS);a=np.asarray(s).astype(np.float32);h,w=a.shape[:2];q=np.asarray(im.resize((W//16,H//16),Image.BOX)).astype(float);hh,ww=q.shape[:2];Y,X=np.mgrid[0:hh,0:ww];x=X/ww*2-1;y=Y/hh*2-1
    A=np.stack([x**i*y**j for i in range(5) for j in range(6) if i+j<6],-1);ok=(y<.60);ok[(abs(x)<.72)&(y>-.93)]=False
    for it in range(12):
        c=np.linalg.lstsq(A[ok],q[ok],rcond=None)[0];r=np.abs(q-A@c).max(-1);ok=(r<max(4,16-it))&(y<.62);ok=~N.binary_dilation(~ok)|((y<-.9)&(r<8))
    bg=np.stack([N.zoom((A@c)[...,i],(h/hh,w/ww),order=1)[:h,:w] for i in range(3)],-1);e=np.sqrt(((a-bg)**2).mean(2));np.savez_compressed(f'kj/{k}.npz',e=e.astype(np.float16));s.save(f'kj/{k}.png')
    m=N.gaussian_filter(e,1)>9;print(k,a.shape,'residual',r[ok].mean().round(2));v=a.copy();v[~m]=(255,0,255);v=Image.fromarray(v.astype('uint8'));st.append(v)
def grid(boxes,o):
    S=Image.new('RGB',(2400,1200))
    for i,(v,(x0,y0,s)) in enumerate(zip(st,boxes)):
        g=v.crop((x0,y0,x0+s,y0+s)).resize((600,600),Image.LANCZOS);d=ImageDraw.Draw(g)
        for t in range(0,s,50): p=t*600//s;d.line((p,0,p,600),fill=(90,90,255));d.text((p+1,1),str(x0+t),fill='yellow');d.line((0,p,600,p),fill=(90,90,255));d.text((1,p+1),str(y0+t),fill='yellow')
        S.paste(g,(600*i,0))
    S.crop((0,0,2400,600)).save(o,quality=92)
grid([(120,1040,600),(80,1030,600),(100,1030,600),(60,1030,600)],'kj/base.jpg');grid([(220,60,400),(160,60,400),(200,30,400),(160,60,400)],'kj/top.jpg')
S=Image.new('RGB',(2400,1200));[S.paste(v.resize((600,round(600*v.height/v.width))),(600*i,0)) for i,v in enumerate(st)];S.save('kj/m1.jpg',quality=90)
