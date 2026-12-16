from robe import *
from PIL import ImageDraw, ImageFont
import base
F=lambda n: ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',n)
K=.94  # 整体大小：成年僧人约 1.73 米，访客约 1.27 米（同一个比例）
def cell(p,n,az,w,h,ppu,by,tri=IDX,uv=UV,tex=TEX3,el=6,cx=0):
    t=math.radians(az); phi=math.radians(el); r=np.array([math.cos(t),0,-math.sin(t)]); u=np.array([-math.sin(t)*math.sin(phi),math.cos(phi),-math.cos(t)*math.sin(phi)]); vw=np.cross(r,u); size=max(w,h)
    xy=np.column_stack((size/2+cx+ppu*(p@r),size-(h-by)-ppu*(p@u)))*2; k=np.array([-.45,.75,.6]); k/=np.linalg.norm(k); L=k[0]*r+k[1]*np.array([0,1,0])+k[2]*vw
    g=np.clip(.66+.40*np.clip(n@L,0,1)+.10*n[:,1],.4,1.1); im=raster(xy,p@vw,uv,n,tri,tex,size*2); sh=rast_scalar(xy,p@vw,g,tri,size*2); a=im.astype(float); a[...,:3]=np.clip(a[...,:3]*sh[...,None],0,255)
    im=Image.fromarray(a.astype('u1')).resize((size,size),Image.Resampling.BOX); return im.crop(((size-w)//2,size-h,(size+w)//2,size))
def grounded(p,n): return p*K,n
W,H_=1500,1120; bg=Image.new('RGBA',(W,H_),(214,208,194,255)); d=ImageDraw.Draw(bg)
P0=m.pose('walk.001',.6); vp=P0[0].copy(); vp[:,2]-=vp[:,2].mean(); vp[:,1]-=vp[:,1].min()
items=[('现在的访客（其中一款）',vp,P0[1],25,m.idx,m.uv,TEX),('成年僧人 · 站着',*grounded(*stand()),0,None,None,None),('站着（侧前方）',*grounded(*stand()),40,None,None,None),('经行',*grounded(*walk(.25)),50,None,None,None),('经行（背后）',*grounded(*walk(.7)),160,None,None,None)]
for i,(lab,p,n,az,t,u,x) in enumerate(items):
    c=cell(p,n,az,300,560,370,530,*( (t,u,x) if t is not None else (IDX,UV,TEX3))); bg.alpha_composite(c,(i*300,10)); d.text((i*300+150,586),lab,font=F(22),fill=(60,50,44),anchor='mm')
for i,(lab,p,n,az) in enumerate([('打坐',*grounded(*sit()),0),('打坐（侧前方）',*grounded(*sit()),40),('打坐（侧面）',*grounded(*sit()),90)]):
    c=cell(p,n,az,360,400,440,375); bg.alpha_composite(c,(i*360,650)); d.text((i*360+180,1076),lab,font=F(22),fill=(60,50,44),anchor='mm')
p,n=grounded(*stand()); c=cell(p-np.array([0,1.02,0]),n,18,400,400,1050,390,el=3); bg.alpha_composite(c,(1090,650)); d.text((1290,1076),'脸（放大）',font=F(22),fill=(60,50,44),anchor='mm')
bg.convert('RGB').save('monk-adult-1.png')
