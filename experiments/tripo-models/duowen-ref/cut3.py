"""python cut3.py <out folder>: Cleveland 1959.135 (CC0), four views: background, plinth, spear and pagoda removed; what they hid on the body is filled from the texture next to it."""
import sys,numpy as np;from PIL import Image,ImageDraw;from scipy import ndimage as N;from pathlib import Path;from concurrent.futures import ProcessPoolExecutor
out=Path(sys.argv[1]) if len(sys.argv)>1 else Path('kv/cut')
low={'front':((210,1365),[(130,310),(133,440),(160,455),(215,460),(230,490),(300,510),(345,540),(430,549),(500,535),(600,515),(690,510),(730,525),(830,530),(905,520),(930,540),(1010,546),(1090,535),(1119,505),(1121,465),(1200,460),(1400,463),(1500,478),(1630,490),(1680,478),(1690,440),(1690,330),(1672,236),(1720,235),(1825,200),(1825,60)]),
'fr':((220,1385),[(110,310),(115,440),(150,463),(215,460),(250,440),(310,440),(370,480),(450,485),(560,498),(620,498),(675,488),(690,455),(760,418),(890,418),(960,385),(1000,396),(1110,398),(1128,375),(1128,290),(1250,276),(1340,273),(1400,256),(1428,200),(1428,100),(1405,0)]),
'fl':((270,1370),[(75,230),(80,320),(95,345),(150,355),(250,360),(350,363),(395,400),(465,408),(480,440),(560,451),(640,443),(660,410),(663,390),(760,398),(890,408),(930,453),(1010,493),(1080,511),(1130,506),(1163,460),(1173,425),(1290,418),(1343,395),(1366,310),(1368,200),(1368,0)]),
'back':((210,1350),[(125,120),(165,166),(255,135),(250,300),(247,370),(270,403),(310,418),(395,438),(410,480),(450,513),(540,525),(640,519),(780,528),(870,520),(960,510),(1290,510),(1400,498),(1530,478),(1600,460),(1700,463),(1740,453),(1751,420),(1751,325),(1640,328),(1606,250),(1606,180)])}
boots={'front':[(335,1325,485,1435),(575,1320,695,1425)],'fr':[(345,1325,480,1440),(470,1300,630,1405)],'fl':[(335,1300,530,1395),(545,1325,660,1425)],'back':[(355,1345,470,1400)]}
fist={'front':(300,353,1392),'fr':(281,337,1412),'fl':(285,341,1322),'back':(326,359,1216)}
tower={'front':[(743,566),(765,566),(770,578),(790,593),(790,603),(773,607),(784,622),(783,635),(768,640),(766,636),(758,636),(750,640),(748,636),(742,640),(738,662),(731,658),(729,638),(722,630),(722,621),(735,616),(734,602),(716,590),(719,581),(738,577)],
'fr':[(735,528),(822,528),(822,573),(807,598),(797,606),(795,622),(790,630),(762,630),(757,622),(755,612),(750,600),(746,590),(735,574)],
'fl':[(507,550),(526,550),(529,565),(560,579),(558,589),(545,593),(548,612),(547,626),(534,630),(530,640),(524,650),(510,652),(502,640),(502,626),(489,624),(489,611),(497,607),(497,594),(475,589),(475,579),(505,565)]}
def poly(P,w,h): i=Image.new('L',(w,h));ImageDraw.Draw(i).polygon([tuple(p) for p in P],fill=1);return np.asarray(i).astype(bool)
hand={'front':(712,604,792,692),'fl':(468,606,585,692)}                         # never used as a source
def fill(a,hole,ok,use,R=70,p=5):                                               # exemplar filling, strongest edges first
    a=a.copy();hole=hole.copy();src0=N.binary_erosion(ok&~hole&use,np.ones((2*p+1,)*2));conf=(ok&~hole).astype(float);g=np.arange(-p,p+1)
    while hole.any():
        rim=hole&N.binary_dilation(ok&~hole)
        if not rim.any(): rim=hole
        gy,gx=np.gradient(a.mean(2));ny,nx=np.gradient(N.gaussian_filter(hole.astype(float),2));Y,X=np.nonzero(rim);C=N.uniform_filter(conf,2*p+1)
        D=N.maximum_filter(np.where(hole|~ok,0,abs(-gx*ny+gy*nx)),2*p+1);k=np.argmax(C[Y,X]*(D[Y,X]+.05));y,x=Y[k],X[k]
        yy,xx=np.ix_(y+g,x+g);T=a[yy,xx];K=(~hole&ok)[yy,xx];y0,x0=max(y-R,p),max(x-R,p);S=np.argwhere(src0[y0:y+R,x0:x+R])+[y0,x0]
        if len(S)>6000: S=S[np.random.default_rng(len(S)).permutation(len(S))[:6000]]
        if not len(S): break
        ky,kx=np.nonzero(K);V=a[S[:,:1]+g[ky],S[:,1:]+g[kx]];d=((V-T[ky,kx])**2).mean((1,2))+.02*((S-[y,x])**2).sum(1);s=S[np.argmin(d)]
        H=hole[yy,xx];sy,sx=np.ix_(s[0]+g,s[1]+g);T=T.copy();T[H]=a[sy,sx][H];a[yy,xx]=T;c=conf[yy,xx];c[H]=C[y,x];conf[yy,xx]=c;hole[yy,xx]=False
    return a
def one(k):
    e=np.load(f'kv/{k}.npz')['e'].astype(float);a=np.asarray(Image.open(f'kv/{k}.png').convert('RGB')).astype(float);h,w=e.shape;f=np.load(f'kv/{k}_m.npz')['f'];f=np.array([-.092,480.2]) if k=='fr' else f
    g=a.mean(2);sd=np.sqrt(np.maximum(N.uniform_filter(g*g,7)-N.uniform_filter(g,7)**2,0));ch=N.uniform_filter(a.max(2)-a.min(2),5);y=np.arange(h)[:,None]
    m=N.gaussian_filter(e,.8)>6.5;flat=(sd<2.3)&(ch<17)&(g>62);lo=np.broadcast_to(y>.755*h,m.shape);m=np.where(lo,(~flat)&(N.gaussian_filter(e,.8)>5)&((ch>22)|(sd>3.2)|(g<78)),m)
    for x0,y0,x1,y1 in boots[k]:
        b=np.zeros_like(m);b[y0:y1,x0:x1]=((~flat)&((sd>2.8)|(g<82)))[y0:y1,x0:x1];m|=N.binary_opening(N.binary_closing(b,iterations=4),iterations=2)
    (ox,oy),L=low[k];L=[(ox+q[0]/3.077,oy+q[1]/3.077) for q in L];m&=poly([(0,0),(0,L[0][1]),*L,(w-1,L[-1][1]),(w-1,0)],w,h)
    m=N.binary_closing(m,iterations=2);ho=N.binary_fill_holes(m)&~m;l,n=N.label(ho)
    if n: z=N.sum(ho,l,range(1,n+1));ff=N.mean(flat,l,range(1,n+1));m|=np.isin(l,1+np.nonzero((z<4000)&((np.array(ff)<.45)|(z<50)))[0])
    X=np.arange(w)[None];dx=abs(X-np.polyval(f,y));t,b,end=fist[k];ink=np.zeros_like(m);cutm=np.zeros_like(m)
    cutm|=(y<t)&(dx<55);band=(dx<=11)&(y>=b)&(y<=end)
    if k=='back': band&=(y<441)|(y>604)
    if k=='fl': cutm|=(dx<=17)&(y>=342)&(y<400)&(X<np.polyval(f,y)+10)
    body=m&~band&~cutm
    if k in tower:
        q=poly(tower[k],w,h);air=np.ones_like(m) if k=='fr' else (X>769+(y-570)*.12) if k=='front' else np.zeros_like(m);cutm|=q&air;ink|=q&~air;body&=~q
    for r in range(b,end+1):
        x=np.nonzero(band[r])[0]
        if len(x) and k!='back' and body[r,max(x[0]-7,0):x[0]].mean()>.6 and body[r,x[-1]+1:x[-1]+8].mean()>.6: ink[r,x]=True
    ink=N.binary_closing(ink,np.ones((9,1)))&(band|ink);m=(m&~band&~cutm)|ink;near=N.binary_dilation(band,np.ones((3,7)));sm=N.gaussian_filter(m.astype(float),7)>.5;new=near&sm&~m;m=np.where(near,sm|(m&~band),m);ink|=new   # round off the steps the shaft left
    grey=N.gaussian_filter((flat&(ch<16)&((e<9)|((y>.74*h)&(g>84)))).astype(float),1)>.5;rimz=N.binary_dilation(~m,iterations=2);l,n=N.label(grey&m);tch=np.unique(l[rimz&(l>0)]);z=N.sum(grey,l,range(n+1));m&=~(np.isin(l,[q for q in tch if z[q]>40])&~ink)
    m=N.binary_opening(m,iterations=2);l,n=N.label(m);z=N.sum(m,l,range(1,n+1));m=l==1+np.argmax(z);ink&=m;nk=ink.sum();ink0=ink.copy()
    for _ in range(14):                                                     # peel the grey floor off the lower edge
        rim=m&N.binary_dilation(~m,iterations=2)&(y>.74*h)&(ch<17)&(sd<9)&(g>84)&~ink
        if not rim.any(): break
        m&=~rim
    m=N.binary_opening(m,iterations=2);l,n=N.label(m);m=l==1+np.argmax(N.sum(m,l,range(1,n+1)));ink&=m
    use=np.ones_like(m)
    if k in hand: q=hand[k];use[q[1]:q[3],q[0]:q[2]]=False
    l,n=N.label(N.binary_dilation(ink,iterations=12))                         # each hidden patch in its own small window
    for q in N.find_objects(l):
        for r0 in range(q[0].start,q[0].stop,90):                             # long shaft strips in pieces
            s=(slice(max(r0-60,0),min(r0+150,h)),slice(max(q[1].start-60,0),min(q[1].stop+60,w)));i=ink[s].copy();i[:max(r0-s[0].start,0)]=False;i[r0+90-s[0].start:]=False
            if i.any(): z=fill(a[s],i,m[s]&(~ink[s]|i),use[s]);a[s]=np.where(i[...,None],z,a[s]);ink=ink.copy();ink[s]&=~i
    m=N.binary_erosion(m);al=np.clip(N.gaussian_filter(m.astype(float),.8)*1.6-.45,0,1)
    if k in tower or k=='front':                                            # behind the pagoda, and the dark lining: plain, no invented detail
        z=ink0&(poly(tower[k],w,h)|((y>1235)&(k=='front'))) if k!='fr' else np.zeros_like(m);z=N.binary_dilation(z,iterations=2)&m;src=m&~z&use
        if z.any():
            v=np.where(src[...,None],a,0);W=src.astype(float);c=v.copy();q=W.copy()
            for s in(3,6,12,24,48):                                          # pull colour in from the rim, nearest first
                u=N.gaussian_filter(W,s);o=np.dstack([N.gaussian_filter(v[...,i],s) for i in range(3)])/np.maximum(u,1e-9)[...,None];g_=z&(q==0)&(u>.12);c[g_]=o[g_];q[g_]=1
            c[z&(q==0)]=o[z&(q==0)];S_=np.dstack([N.gaussian_filter(np.where(m,c[...,i],0),5)/np.maximum(N.gaussian_filter(m.astype(float),5),1e-6) for i in range(3)])
            a=np.where(z[...,None],S_+np.random.default_rng(1).normal(0,2.5,(h,w,1)),a)
    n,idx=N.distance_transform_edt(~N.binary_erosion(m,iterations=2),return_indices=True);col=np.where((n>0)[...,None],a[idx[0],idx[1]],a)       # no grey fringe
    im=Image.fromarray(np.dstack([col,al*255]).clip(0,255).astype('uint8'),'RGBA');im=im.crop(Image.fromarray((al*255).astype('uint8')).getbbox());return k,im,int(nk)
if __name__=='__main__':
    out.mkdir(exist_ok=True,parents=True)
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(one,low))
    S=Image.new('RGB',(2400,1000),(255,255,255))
    for i,(k,im,n) in enumerate(R):
        s=1880/im.height;q=im.resize((round(im.width*s),1880),Image.LANCZOS);c=Image.new('RGBA',(2048,2048),(255,255,255,255));c.alpha_composite(q,((2048-q.width)//2,84));c.convert('RGB').save(out/f'{k}.png');im.save(out/f'{k}-alpha.png');print(k,im.size,'filled px',n)
        S.paste(c.convert('RGB').resize((1000,1000),Image.LANCZOS).crop((200,0,800,1000)),(600*i,0))
    S.save(out/'sheet.jpg',quality=93)
