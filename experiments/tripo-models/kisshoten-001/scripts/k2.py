"""python k2.py: TNM C-488 (ColBase) Kisshoten, four true views: background, halo and lotus seat removed; same height, hems aligned."""
import numpy as np;from PIL import Image,ImageDraw;from scipy import ndimage as N;from cut3 import fill
from concurrent.futures import ProcessPoolExecutor
C={'front':(120,1040,[(28,112),(28,136),(50,150),(75,157),(100,155),(150,155),(195,158),(207,165),(255,165),(265,155),(300,158),(345,155),(380,150),(420,152),(455,138),(490,137),(515,125),(522,108)]),
's562':(80,1030,[(143,108),(145,135),(158,158),(185,163),(190,182),(215,191),(240,187),(255,191),(285,200),(340,203),(400,198),(440,190),(470,165),(476,130),(462,112)]),
'back':(100,1030,[(42,112),(45,146),(80,156),(110,160),(200,164),(300,165),(400,158),(470,146),(530,136),(546,115),(542,90)]),
's564':(60,1030,[(98,124),(105,155),(120,172),(170,184),(200,193),(260,198),(320,195),(350,190),(385,180),(402,166),(412,160),(410,118)])}
def one(k):
    a=np.asarray(Image.open(f'kj/{k}.png').convert('RGB')).astype(float);e=np.load(f'kj/{k}.npz')['e'].astype(float);h,w=e.shape;x0,y0,L=C[k];L=[(x0+x,y0+y) for x,y in L];Y,X=np.mgrid[0:h,0:w]
    i=Image.new('L',(w,h));ImageDraw.Draw(i).polygon([(0,0),(0,L[0][1]),*L,(w-1,L[-1][1]),(w-1,0)],fill=1);m=(N.gaussian_filter(e,.7)>8)&(np.asarray(i)>0);warm=(a[...,0]-a[...,2]>22);ink=np.zeros_like(m)
    if k=='front':
        m|=(Y>228)&(Y<258)&(X>365)&(X<435)&(a.mean(2)<90)                    # dark hair on a dark ground
        i2=Image.new('L',(w,h));ImageDraw.Draw(i2).polygon([(612,445),(629,455),(628,463),(623.5,480),(612,480)],fill=1);m|=np.asarray(i2)>0
        m&=~((abs(np.hypot(X-395.7,Y-221)-141)<14)&(Y<352)&(Y>270)&warm)
        m&=~((abs(np.hypot(X-395.7,Y-221)-141)<7)&(Y<350)&~((a.mean(2)<62)&~warm))
    if k=='back':
        yy=(Y-193)*149/154.5;rho=np.hypot(X-398.7,yy)+1e-6;ring=abs(rho-149)<6.5;m0=(m&~ring).astype(float)
        def at(q,r): return N.map_coordinates(q,[193+yy/rho*r*154.5/149,398.7+(X-398.7)/rho*r],order=1,mode='nearest')
        t=np.clip((rho-142)/14,0,1);mi,mo=at(m0,141.5),at(m0,156.5);on=(mi*(1-t)+mo*t)>.5
        for c in range(3): u,v=at(a[...,c],141.5),at(a[...,c],156.5);g=(u*mi*(1-t)+v*mo*t)/np.maximum(mi*(1-t)+mo*t,1e-3);a[...,c]=np.where(ring&on,g,a[...,c])
        m=np.where(ring,on&(Y>262),m)&~((abs(rho-149)<16)&(X>472+(Y-278)*.235)&(Y>262)&(Y<354));s=(X>377)&(X<393)&(Y>338)&(Y<367);u=np.clip((X-377)/16,0,1)
        for c in range(3): a[...,c]=np.where(s,a[...,c][:,[376]]*(1-u)+a[...,c][:,[394]]*u,a[...,c])
    if k=='s562': r=np.hypot((X-430)/23.,(Y-230)/151.);b=(abs(r-1)*23<6)|((abs(Y-230)>125)&(abs(r-1)<.09));dk=(a.mean(2)<78)&~warm&(X>380)&(X<434)&(Y>236)&(Y<382);dk=N.binary_opening(dk,iterations=2);m=(m&~(b&(Y<384)&(X>403)))|dk
    if k=='s564': m&=~((X>254)&(X<271)&(Y<392)&(warm|(X<268)))
    J={'front':[(604,395),(630,392),(650,395),(650.5,412),(651,431),(630,432.5),(607,433)],'s562':[(256.5,404),(262,394),(279,392),(298,400),(304,420),(298,432),(290,425),(282,423.5),(274,424),(270,429),(273,436),(263,434.5),(258,428)],'back':[(160.5,408),(168,392),(180,388),(195,392),(203,410),(201,428),(180,425.5),(161.5,421.5)],'s564':[(396,440),(410,432),(424,431),(441,441),(442.5,455),(441,467),(420,467.5),(400,466.5)]}[k]
    i=Image.new('L',(w*4,h*4));ImageDraw.Draw(i).polygon([(4*x,4*y) for x,y in J],fill=255);m&=np.asarray(i.resize((w,h),Image.BOX))<128                                     # the jewel is made separately
    m=N.binary_opening(m);l,n=N.label(m);m=l==1+np.argmax(N.sum(m,l,range(1,n+1)));ho=N.binary_fill_holes(m)&~m;l,n=N.label(ho)
    if n: z=N.sum(ho,l,range(1,n+1));ee=N.mean(e,l,range(1,n+1));m|=np.isin(l,1+np.nonzero((z<25)|(np.array(ee)>12))[0])
    ink&=m;nk=int(ink.sum())
    if nk:
        l,n=N.label(N.binary_dilation(ink,iterations=8))
        for q in N.find_objects(l):
            s=(slice(max(q[0].start-40,0),q[0].stop+40),slice(max(q[1].start-40,0),q[1].stop+40));g=ink[s];a[s]=np.where(g[...,None],fill(a[s],g,m[s],np.ones_like(g),p=4),a[s])
    m=N.binary_erosion(m);al=np.clip(N.gaussian_filter(m.astype(float),.8)*1.6-.4,0,1);d,ix=N.distance_transform_edt(~N.binary_erosion(m),return_indices=True);col=np.where((d>0)[...,None],a[ix[0],ix[1]],a)
    r=np.nonzero(m.any(1))[0];mid=N.uniform_filter(m.astype(float),3);return k,np.dstack([col,al*255]).clip(0,255).astype('uint8'),r[0],max(p[1] for p in L),nk
if __name__=='__main__':
    top={'front':133,'s562':152,'back':129,'s564':164}                       # tip of the crown jewel
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(one,C))
    S=Image.new('RGB',(2400,1000),'white');name={'front':'front','s562':'left','back':'back','s564':'right'}
    for j,(k,A,r0,bot,nk) in enumerate(R):
        im=Image.fromarray(A,'RGBA');lit=im.point(lambda v:v);s=1800/(bot-top[k]);im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS);bb=im.getchannel('A').getbbox();c=Image.new('RGBA',(2048,2048),'white');c.alpha_composite(im.crop(bb),((2048-bb[2]+bb[0])//2,round(120+bb[1]-top[k]*s)));c=c.convert('RGB');c.save(f'kj/cut/{name[k]}.png');c.save(f'kj/cut/{name[k]}.jpg',quality=95,subsampling=0);print(name[k],'top row',r0,'bottom',bot,'scale %.3f'%s,'filled',nk);S.paste(c.resize((1000,1000),Image.LANCZOS).crop((200,0,800,1000)),(600*j,0))
    S.save('kj/cut/sheet.jpg',quality=93)
