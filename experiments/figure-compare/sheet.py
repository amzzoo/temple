import sys
from PIL import Image, ImageDraw, ImageFont
d,*N=sys.argv[1:]; V=['front','q','side','back','face']
s=.62; w,h=int(440*s),int(760*s); f=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',26)
o=Image.new('RGB',(w*5,(h+36)*len(N)),(235,235,235)); dr=ImageDraw.Draw(o)
for r,n in enumerate(N):
    dr.text((12,r*(h+36)+4),n.capitalize(),fill=(30,30,30),font=f)
    for c,v in enumerate(V): o.paste(Image.open(f'{d}/{n}-{v}.png').convert('RGB').resize((w,h),Image.LANCZOS),(c*w,r*(h+36)+36))
o.save(f'{d}/compare.jpg',quality=88); print(o.size)
