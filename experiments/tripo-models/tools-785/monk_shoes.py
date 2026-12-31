"""blender -b --factory-startup --python monk_shoes.py -- <rigged fbx> <texture folder from monk_colour.py> <out.blend>
Cuts the boots off, lifts the skirt hem to four fingers above the ankle, adds low cloth shoes and socks skinned to leg, foot and toe."""
import bpy,bmesh,sys,json,math,pathlib
import numpy as np
from mathutils import Vector,Matrix
fbx,tex,out=map(lambda q:pathlib.Path(q).resolve(),sys.argv[sys.argv.index('--')+1:]);box=json.loads((tex/'patches.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=str(fbx))
m=next(o for o in bpy.data.objects if o.type=='MESH');arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
bpy.ops.object.select_all(action='DESELECT');m.select_set(True);bpy.context.view_layer.objects.active=m
if m.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
for i in bpy.data.images:
    for k in('basecolor','normal','roughness','metallic'):
        if i.name.lower().split('.')[0].endswith(k):
            cs=i.colorspace_settings.name;i.filepath=str(next(tex.rglob('*%s*'%k)));i.reload();i.colorspace_settings.name=cs;i.pack()
W=m.matrix_world.copy();Wi=W.inverted();G={g.name.split(':')[-1]:g.index for g in m.vertex_groups}
H=lambda n:arm.matrix_world@next(b for b in arm.data.bones if b.name.endswith(':'+n)).head_local
b=bmesh.new();b.from_mesh(m.data);b.transform(W);bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-6)
old=np.array([v.co[:] for v in b.verts if v.co.z<.03])
st=[v for v in b.verts if v.co.z<.03];boot=set(st)
while st:
    for e in st.pop().link_edges:
        for q in e.verts:
            if q not in boot and q.co.z<.115: boot.add(q);st.append(q)
foot={}
for s,n in((1,'Left'),(-1,'Right')):
    q=old[old[:,1]*s>0];d=(H(n+'ToeBase')-H(n+'Foot'));d.z=0;d.normalize();u=q[:,0]*d.x+q[:,1]*d.y;w=-q[:,0]*d.y+q[:,1]*d.x
    foot[n]=(d,u.min(),u.max(),(w.min()+w.max())/2,(w.max()-w.min())/2);print(n,'old sole length %.3f width %.3f'%(u.max()-u.min(),w.max()-w.min()))
n0=len(b.verts);bmesh.ops.delete(b,geom=list(boot),context='VERTS');print('boot vertices cut',n0-len(b.verts))
low=min(v.co.z for v in b.verts)
for v in b.verts:
    if v.co.z<.2: v.co.z=.2-(.2-v.co.z)*(.2-.094)/(.2-low)
print('hem %.3f -> %.3f'%(low,min(v.co.z for v in b.verts)))
def finish(b,o):
    b.transform(Wi);b.to_mesh(o.data);o.data.update()
    for p in o.data.polygons: p.use_smooth=True
finish(b,m);shell=m.data.copy();b.free();b=None
DETAIL={'near':(16,12,20,28,6),'mid':(9,6,10,12,3),'far':(5,4,6,0,0)}                  # along the foot, across, sock sides, opening edge
def grid(R,part,wt,cap0=True,cap1=True):                                      # rings of points -> closed skin; uv inside the part's patch
    V=[[b.verts.new(p) for p in r] for r in R];N=len(R[0]);x0,y0,x1,y1=box[part];fs=[]
    for r in V:
        for v in r:
            ws=wt(v.co)
            for g,x in ws.items():
                if x>0: v[dl][G[g]]=x
    for i in range(len(V)-1):
        for j in range(N):
            k=(j+1)%N;f=b.faces.new((V[i][j],V[i][k],V[i+1][k],V[i+1][j]));fs.append(f)
            for l,(a,c) in zip(f.loops,((i,j),(i,j+1),(i+1,j+1),(i+1,j))): l[uvl].uv=(x0+(x1-x0)*c/N,y0+(y1-y0)*a/(len(V)-1))
    for on,r in((cap0,V[0]),(cap1,V[-1])):
        if on:
            f=b.faces.new(r);fs.append(f)
            for l in f.loops: q=l.vert.co;l[uvl].uv=((x0+x1)/2+(q.x-r[0].co.x)*.05,(y0+y1)/2+(q.y-r[0].co.y)*.05)
    bmesh.ops.recalc_face_normals(b,faces=fs);bmesh.ops.triangulate(b,faces=[f for f in fs if len(f.verts)>3])
ease=lambda t:t*t*(3-2*t)
for lv,(nu,na,ns,nr,nt) in DETAIL.items():
    so=m.copy();so.data=shell.copy();so.name='shoes-'+lv;bpy.context.scene.collection.objects.link(so);b=bmesh.new();b.from_mesh(so.data);bmesh.ops.delete(b,geom=list(b.verts),context='VERTS')
    uvl=b.loops.layers.uv.active;dl=b.verts.layers.deform.active
    for n,(d,u0,u1,wc,hw) in foot.items():
        L=u1-u0;e=Vector((-d.y,d.x,0));side=1 if n=='Left' else -1;hw=min(hw,.0235)
        P=lambda u,w,z:d*(u0+u*L)+e*(wc+w)+Vector((0,0,z))
        prof=np.array([(0,.55),(.02,.68),(.08,.84),(.2,.88),(.38,.84),(.55,.92),(.70,1),(.82,.97),(.91,.82),(.965,.58),(1,.30)])     # half width along the foot
        hw_=lambda u:hw*float(np.interp(u,prof[:,0],prof[:,1]));shift=lambda u:-side*.0025*math.sin(math.pi*min(max((u-.3)/.7,0),1))                 # slight inward swing
        lift=lambda u:.0065*max(0,(u-.72)/.28)**2                                                                                            # toe spring
        top=lambda u:float(np.interp(u,[0,.03,.12,.30,.46,.60,.74,.86,.95,1],[.027,.031,.031,.030,.036,.033,.0265,.021,.0165,.011]))
        ankle=H(n+'Foot');ub=((ankle.x*d.x+ankle.y*d.y)-u0)/L;tb=((H(n+'ToeBase').x*d.x+H(n+'ToeBase').y*d.y)-u0)/L
        def wf(c):
            u=((c.x*d.x+c.y*d.y)-u0)/L;t=ease(min(max((u-tb+.08)/.16,0),1));k=ease(min(max((c.z-.045)/.03,0),1));return {n+'Leg':k,n+'Foot':(1-k)*(1-t),n+'ToeBase':(1-k)*t}
        US={16:[0,.012,.04,.09,.16,.25,.35,.45,.55,.65,.74,.82,.89,.94,.975,1],9:[0,.03,.16,.35,.55,.74,.87,.96,1],5:[0,.05,.5,.86,1]}[nu]
        out_=[(u,hw_(u)) for u in US];ring=lambda z,g,bot=False:[P(u+(g*.02*(u-.5)),shift(u)+w*(1+g*.06),z+lift(u)) for u,w in out_]+[P(u+(g*.02*(u-.5)),shift(u)-w*(1+g*.06),z+lift(u)) for u,w in out_[::-1]]
        grid([ring(0,1),ring(.0062,1)] if lv=='far' else [ring(0,.4),ring(.0012,1),ring(.0058,1),ring(.0066,.3)],'sole',wf)                                                             # layered cloth sole
        A=[math.pi*k/na for k in range(na+1)];R=[]
        for u in US:                                                                                                                       # upper: a half ellipse across the foot, squarer at the heel
            w=hw_(u)*1.0;h=top(u);p=.62 if u<.4 else .62+.3*min((u-.4)/.3,1);R.append([P(u,shift(u)+w*math.copysign(abs(math.cos(a))**p,math.cos(a)),.006+lift(u)+(h-.006)*math.sin(a)**p) for a in A]+[P(u,shift(u)-w*.6,.0055+lift(u)),P(u,shift(u)+w*.6,.0055+lift(u))])
        grid(R,'shoe',wf)
        c0=P(.27,0,0);leg=Vector((ankle.x,ankle.y,0));Z=[(.140,0,.0205,.0225),(.115,0,.0195,.0215),(.090,0,.0175,.0195),(.070,.05,.0165,.0190),(.056,.25,.0165,.0205),(.046,.6,.0168,.0245),(.038,.9,.0172,.0300),(.031,1,.0172,.0335),(.022,1,.0165,.0330)]
        if lv!='near': Z=[Z[i] for i in((0,2,4,6,8) if lv=='mid' else (0,3,7))]
        R=[]
        for z,k,rw,rl in Z:                                                                                                                # sock: shaft leaning into the instep
            c=leg.lerp(c0,k*.5)+d*(.006*k);c=Vector((c.x,c.y,z));R.append([c+d*(rl*math.cos(t)*(1.12 if math.cos(t)>0 else .88))+e*(rw*math.sin(t)) for t in [2*math.pi*q/ns for q in range(ns)]])
        grid(R,'sock',wf,cap0=False)
        c=leg.lerp(c0,.5)+d*.006;R=[]
        for q in range(nr):                                                                                                                # bound edge of the opening
            t=2*math.pi*q/nr;f=(1.12 if math.cos(t)>0 else .88);o=d*(math.cos(t)*f)+e*math.sin(t);p=c+d*(.0338*math.cos(t)*f)+e*(.0176*math.sin(t));u=((p.x*d.x+p.y*d.y)-u0)/L;u=min(max(u,0),1);cs=min(abs((p-P(u,shift(u),p.z)).dot(e))/hw_(u),.97)**(1/.62);z=.006+(top(u)-.006)*math.sqrt(1-cs*cs)**.62
            R.append([Vector((p.x,p.y,z))+o.normalized()*(.0021*math.cos(a))+Vector((0,0,.0021*math.sin(a))) for a in [2*math.pi*j/nt for j in range(nt)]])
        if nr: grid(R+[R[0]],'shoe',wf,False,False)
    finish(b,so);print('shoes',lv,len(so.data.polygons));b.free()
bpy.ops.wm.save_as_mainfile(filepath=str(out))
