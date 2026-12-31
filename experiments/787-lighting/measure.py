"""Run beside the original 2000×1129 media JPEGs, or pass their directory."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
cases={
'naga':{'柱脚贴地处':(454,413,530,423),'柱脚前方':(454,438,530,448),'右侧投影':(748,301,903,323),'右侧明地':(748,376,903,398),'主殿阶梯':(266,988,705,1023)},
'borobudur':{'狮座接地':(450,382,490,393),'狮座前方':(450,411,490,422),'左侧石坪':(20,310,260,417),'左上龛带':(48,12,220,80),'前景塔身':(16,623,259,955),'中景塔基':(419,837,552,913),'天空':(414,580,600,612)}}
for name,rects in cases.items():
 img=np.asarray(Image.open(Path(sys.argv[1] if len(sys.argv)>1 else '.')/('787-ground-'+name+'.jpg')).convert('RGB'))
 assert img.shape==(1129,2000,3)
 y=img@[.2126,.7152,.0722]
 for label,(x0,y0,x1,y1) in rects.items():
  def stats(offset):
   region=y[y0:y1,x0+offset:x1+offset]
   a,b,c=np.percentile(region,[10,50,90])
   return [round(float(v),1) for v in (b,c-a,100*(region<16).mean())]
  print(label,stats(0),stats(1004))
 for contact,ground in ([('柱脚贴地处','柱脚前方')] if name=='naga' else [('狮座接地','狮座前方')]):
  for offset in [0,1004]:
   def med(tag,dx,dy):
    x0,y0,x1,y1=rects[tag]
    return np.median(y[y0+dy:y1+dy,x0+offset+dx:x1+offset+dx])
   ds=[med(ground,x,y0)-med(contact,x,y0) for x in range(-3,4) for y0 in range(-3,4)]
   print(name,offset,'gap min/max for +/-3 px:',round(min(ds),1),round(max(ds),1))
