"""python -I c2.py: TNM C-1869 (ColBase), four true views: background and base board removed, demons kept, same body height, soles aligned, same brightness."""
import numpy as np;from PIL import Image,ImageDraw;from scipy import ndimage as N;from pathlib import Path
out=Path('tn/cut');out.mkdir(exist_ok=True);q=600/1162
C={'front':((180,1130),[(225,185),(240,205),(200,208),(165,212),(138,235),(122,290),(138,350),(146,400),(155,428),(215,431),(290,431),(380,438),(430,425),(455,395),(478,402),(485,430),(520,448),(555,454),(590,445),(598,405),(602,385),(640,340),(690,290),(740,272),(755,310),(780,350),(800,395),(820,418),(860,415),(890,425),(920,405),(935,378),(965,380),(990,378),(1002,350),(1006,290),(990,240),(965,205),(950,186)]),
'left':((240,1050),[(188,335),(200,362),(215,387),(250,412),(285,406),(207,440),(207,460),(215,475),(270,481),(310,482),(318,490),(275,520),(275,535),(290,560),(320,570),(380,565),(395,582),(440,577),(480,591),(530,582),(565,570),(572,547),(585,541),(650,532),(665,550),(720,558),(780,551),(820,536),(855,545),(885,552),(905,555),(935,550),(942,525),(935,505),(942,480),(925,450),(890,445),(870,440),(878,400),(874,350),(860,322)]),
'back':((280,1130),[(140,212),(135,290),(140,320),(165,336),(200,346),(235,338),(250,342),(220,370),(220,428),(235,446),(290,452),(400,440),(450,425),(480,406),(540,408),(600,405),(625,385),(648,367),(665,370),(690,400),(740,402),(800,390),(850,378),(900,360),(922,335),(925,320),(955,320),(970,300),(985,240),(990,200)]),
'right':((290,1090),[(147,216),(150,288),(183,290),(135,345),(135,365),(145,380),(188,402),(223,422),(238,446),(278,459),(328,455),(353,424),(398,441),(428,471),(488,485),(588,492),(668,487),(688,451),(728,426),(768,391),(782,316),(768,276),(735,240)])}
crown={'front':91,'left':69,'back':70,'right':83};sole={'front':745,'left':700,'back':635,'right':708}                # rows in the 600-wide sheet
res={}
for k,((x0,y0),L) in C.items():
    a=np.asarray(Image.open(f'tn/{k}.png').convert('RGB')).astype(float);e=np.load(f'tn/{k}.npz')['e'].astype(float);h,w=e.shape;L=[(x0+x*q,y0+y*q) for x,y in L]
    i=Image.new('L',(w,h));ImageDraw.Draw(i).polygon([(0,0),(0,L[0][1]),*L,(w-1,L[-1][1]),(w-1,0)],fill=1);g=a.mean(2);m=(N.gaussian_filter(e,.8)>11)&(np.asarray(i)>0)&(g<215)
    pale=(g>105)&((a.max(2)-a.min(2))<16);m&=~N.binary_opening(pale,iterations=1)|(N.binary_erosion(m,iterations=9))
    m=N.binary_opening(m,iterations=1);l,n=N.label(m);m=l==1+np.argmax(N.sum(m,l,range(1,n+1)));ho=N.binary_fill_holes(m)&~m;l,n=N.label(ho)
    if n: z=N.sum(ho,l,range(1,n+1));ee=N.mean(e,l,range(1,n+1));m|=np.isin(l,1+np.nonzero((z<40)|(np.array(ee)>25))[0])
    m=N.binary_erosion(m,iterations=2);al=np.clip(N.gaussian_filter(m.astype(float),.9)*1.5-.35,0,1);d,ix=N.distance_transform_edt(~N.binary_erosion(m,iterations=2),return_indices=True);col=np.where((d>0)[...,None],a[ix[0],ix[1]],a)
    res[k]=(col,al,m,w/600)
T=np.median([np.log(res[k][0].mean(2)[res[k][2]]+4).mean() for k in res])
S=Image.new('RGB',(2400,1000),'white')
for j,k in enumerate(('front','left','back','right')):
    col,al,m,f=res[k];g=col.mean(2,keepdims=True)/255;ex=np.exp(T-np.log(col.mean(2)[m]+4).mean());gg=np.clip(g*ex,1e-3,1);lit=np.clip(col/255*ex*(gg**.58/gg),0,1);y0,y1=crown[k]*f,sole[k]*f
    im=Image.fromarray(np.dstack([lit*255,al*255]).astype('uint8'),'RGBA');s=1560/(y1-y0);im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS);bb=im.getchannel('A').getbbox();c=Image.new('RGBA',(2048,2048),'white')
    c.alpha_composite(im.crop(bb),((2048-(bb[2]-bb[0]))//2,round(130+bb[1]-y0*s)));c=c.convert('RGB');c.save(out/f'{k}.png');print(k,'scale %.2f'%s,'bbox',bb,'bottom',round(130+bb[3]-y0*s),'exposure %.2f'%ex);S.paste(c.resize((1000,1000),Image.LANCZOS).crop((200,0,800,1000)),(600*j,0))
S.save(out/'sheet.jpg',quality=93)
