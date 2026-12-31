import sys;from PIL import Image,ImageDraw
p=sys.argv[1]
for part,zc in (('u',765),('l',265)):
    for n,(a,b) in enumerate(((0,90),(180,270))):
        S=Image.new('RGB',(2000,1250))
        for i,az in enumerate((a,b)):
            g=Image.open(f'{p}_{az}{part}.jpg');d=ImageDraw.Draw(g);k=1250/530
            for h in range(-200,201,20): x=500+h*k;d.line((x,0,x,1250),fill=(90,90,200) if h%100 else (200,60,60));d.text((x+2,2),str(h),fill='yellow')
            for z in range(zc-265,zc+266):
                if z%20==0: y=625-(z-zc)*k;d.line((0,y,1000,y),fill=(90,90,200) if z%100 else (200,60,60));d.text((2,y+1),str(z),fill='yellow')
            S.paste(g,(1000*i,0))
        S.save(f'{p}_{part}{n}.jpg',quality=93)
