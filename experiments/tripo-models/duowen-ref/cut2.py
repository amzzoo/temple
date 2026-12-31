import numpy as np;from PIL import Image,ImageDraw;from scipy import ndimage as N
rows={'front':(370,640),'fr':(180,300),'fl':(350,700),'back':(390,680)}
for k,(r0,r1) in rows.items():
    e=np.load(f'kv/{k}.npz')['e'].astype(float);a=np.asarray(Image.open(f'kv/{k}.png').convert('RGB')).astype(float);h,w=e.shape
    m=N.gaussian_filter(e,.8)>6.5;c=a.max(2)-a.min(2);y=np.arange(h)[:,None]/h
    m&=(y<.775)|(c>34)|((a.mean(2)<np.where(y<.86,100,70))&(y<.93));m=N.binary_closing(m,iterations=2);l,n=N.label(m);z=N.sum(m,l,range(1,n+1));m=l==1+np.argmax(z)
    ho=N.binary_fill_holes(m)&~m;l,n=N.label(ho);z=N.sum(ho,l,range(1,n+1));m|=np.isin(l,1+np.nonzero(z<500)[0])
    P=[]
    for r in range(int(r0*1.7),int(r1*1.7)):
        x=np.nonzero(np.diff(np.r_[0,m[r].astype(int),0]))[0].reshape(-1,2)
        t=[q for q in x if 5<=q[1]-q[0]<=26]
        if t: q=t[0] if k!='back' else t[-1];P.append((r,(q[0]+q[1]-1)/2,q[1]-q[0]))
    P=np.array(P)
    for _ in range(5):
        f=np.polyfit(P[:,0],P[:,1],1);d=abs(np.polyval(f,P[:,0])-P[:,1]);P=P[d<=max(2,np.median(d)*3)]
    print(k,(w,h),'shaft x=%.4f*y%+.1f'%tuple(f),'rows',len(P),'width',np.median(P[:,2]),'err',d.max().round(1));np.savez_compressed(f'kv/{k}_m.npz',m=m,f=f)
    v=a.copy();v[~m]=(255,0,255);Image.fromarray(v.astype('uint8')).save(f'kv/{k}_v.png')
def crop(boxes,o):
    S=Image.new('RGB',(2400,800))
    for i,(k,(x,y,s)) in enumerate(boxes.items()):
        g=Image.open(f'kv/{k}_v.png').crop((x,y,x+s,y+int(s*800/600))).resize((600,800),Image.LANCZOS);d=ImageDraw.Draw(g)
        for t in range(0,s,50):
            p=t*600/s;d.line((p,0,p,8),fill='yellow');d.text((p+2,8),str(x+t),fill='yellow')
        for t in range(0,int(s*4/3),50):
            p=t*600/s;d.line((0,p,8,p),fill='yellow');d.text((10,p-5),str(y+t),fill='yellow')
        S.paste(g,(600*i,0))
    S.save(o,quality=92)



def strip(L,o):
    S=Image.new('RGB',(2000,1240))
    for i,(k,x,y) in enumerate(L):
        g=Image.open(f'kv/{k}_v.png').crop((x,y,x+650,y+200)).resize((2000,615),Image.LANCZOS);g=Image.fromarray((255*(np.asarray(g)/255.)**.7).astype('uint8'));d=ImageDraw.Draw(g)
        for t in range(0,650,25): d.line((t*2000/650,0,t*2000/650,615),fill=(90,90,200));d.text((t*2000/650+2,0),str(x+t),fill='yellow')
        for t in range(0,200,25): d.line((0,t*3.077,2000,t*3.077),fill=(90,90,200));d.text((2,t*3.077),str(y+t),fill='yellow')
        S.paste(g,(0,620*i))
    S.save(o,quality=92)
strip([('front',210,1365),('fr',220,1385)],'kv/b1.jpg');strip([('fl',270,1370),('back',210,1350)],'kv/b2.jpg')
