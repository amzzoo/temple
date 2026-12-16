import sys; sys.path.insert(0,r'C:/Users/User/.claude/jobs/aa8ed493/tmp/bake/experiments/temple-prototype/monk-handoff-v6.7.28/tools')
from bake_monk import *
from publish_sit import corrected
B=r'C:/Users/User/.claude/jobs/aa8ed493/tmp/bake/experiments/temple-prototype/monk-handoff-v6.7.28/'
m=Model(B+'assets/monk-1000mesh.glb')
TEX=np.array(Image.open(io.BytesIO(m.image)).convert('RGB'))
def shot(p,n,az,size=420,ppu=330,tex=TEX,base=.93,phi=math.radians(6)):
    th=math.radians(az); r=np.array([math.cos(th),0,-math.sin(th)]); u=np.array([-math.sin(th)*math.sin(phi),math.cos(phi),-math.cos(th)*math.sin(phi)])
    xy=np.column_stack((size/2+ppu*(p@r),size*base-ppu*(p@u)))
    im=Image.fromarray(raster(xy*2,p@np.cross(r,u),m.uv,n,m.idx,tex,size*2)).resize((size,size),Image.Resampling.BOX)
    bg=Image.new('RGBA',(size,size),(205,200,188,255)); bg.alpha_composite(im); return bg.convert('RGB')
def sheet(rows,out):
    w,h=rows[0][0].size; s=Image.new('RGB',(w*len(rows[0]),h*len(rows)))
    for y,r in enumerate(rows):
        for x,i in enumerate(r): s.paste(i,(x*w,y*h))
    s.save(out)
if __name__=='__main__':
    poses=[m.pose('wait.001',0),m.pose('walk.001',.6),corrected(m,2.5)]
    print([ (p.min(0).round(3),p.max(0).round(3)) for p,n in poses])
    sheet([[shot(p,n,a) for a in (0,45,90,180)] for p,n in poses],'old.png')
    Image.fromarray(TEX).save('tex.png')
