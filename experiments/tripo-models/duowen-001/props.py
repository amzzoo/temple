"""blender -b --factory-startup --python props.py -- <out folder> [preview.png]
Pagoda and halberd for the northern king (#785). Unit: the king from crown to sole = 1, measured on Cleveland 1959.135. Pagoda origin = middle of its foot (on the palm); halberd origin = middle of the grip, point up."""
import bpy,bmesh,sys,math,pathlib
from mathutils import Vector,Matrix
a=sys.argv[sys.argv.index('--')+1:];out=pathlib.Path(a[0]).resolve();out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
def mat(n,c,met,ro):
    m=bpy.data.materials.new(n);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*[x**2.2 for x in c],1);p.inputs['Metallic'].default_value=met;p.inputs['Roughness'].default_value=ro;return m
gold=mat('gold',(.90,.70,.34),1,.34);old=mat('gold-dark',(.66,.45,.20),1,.5);red=mat('cinnabar',(.60,.17,.12),0,.6);blue=mat('jewel-blue',(.13,.33,.52),0,.15);wood=mat('shaft',(.27,.13,.09),0,.45);cord=mat('cord',(.13,.23,.22),0,.85)
class B:
    def __init__(s): s.b=bmesh.new();s.m=[]
    def mi(s,m):
        if m not in s.m: s.m.append(m)
        return s.m.index(m)
    def rings(s,R,m,cap=(True,True)):
        V=[[s.b.verts.new(p) for p in r] for r in R];n=len(R[0]);k=s.mi(m);F=[]
        for i in range(len(V)-1):
            for j in range(n): F.append(s.b.faces.new((V[i][j],V[i][(j+1)%n],V[i+1][(j+1)%n],V[i+1][j])))
        if cap[0]: F.append(s.b.faces.new(V[0][::-1]))
        if cap[1]: F.append(s.b.faces.new(V[-1]))
        for f in F: f.material_index=k
        bmesh.ops.recalc_face_normals(s.b,faces=F);return V
    def lathe(s,P,n,m,rot=0,x=0,y=0,cap=(True,True)): return s.rings([[(x+r*math.cos(rot+2*math.pi*j/n),y+r*math.sin(rot+2*math.pi*j/n),z) for j in range(n)] for r,z in P],m,cap)
    def plate(s,O,t,m,bev=.35):                                              # flat blade in the x-z plane: thin edge, thick middle
        c=Vector((sum(p[0] for p in O)/len(O),0,sum(p[1] for p in O)/len(O)));I=[Vector((p[0],0,p[1])).lerp(c,bev) for p in O]
        s.rings([[(q.x,-t,q.z) for q in I],[(p[0],-t*.12,p[1]) for p in O],[(p[0],t*.12,p[1]) for p in O],[(q.x,t,q.z) for q in I]],m)
    def done(s,name,ang):
        bmesh.ops.triangulate(s.b,faces=[f for f in s.b.faces if len(f.verts)>4]);me=bpy.data.meshes.new(name);s.b.to_mesh(me);[me.materials.append(m) for m in s.m];o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(ang));me.calc_loop_triangles();print(name,'triangles',len(me.loop_triangles),'size',[round(x,4) for x in o.dimensions]);return o
# ---- pagoda
b=B();C=math.pi/4
def sq(w,z,cut=.0): 
    P=[]
    for i in range(4):
        q=C+i*math.pi/2;x,y=w*math.copysign(1,math.cos(q)),w*math.copysign(1,math.sin(q));u=Vector((x,y,0));t=Vector((-math.copysign(1,y) if x*y>0 else 0,0,0))
        e0=Vector((x,y*(1-cut),z)) if x*y>0 else Vector((x*(1-cut),y,z));e1=Vector((x*(1-cut),y,z)) if x*y>0 else Vector((x,y*(1-cut),z));P+=[e0,e1]
    return P
b.lathe([(.0118,0),(.0134,.0010),(.0134,.0085),(.0120,.0100),(.0095,.0108)],8,gold,math.pi/8)                 # eight-sided foot, as on the statue
b.lathe([(.0095,.0108),(.0135,.0128),(.0195,.0178),(.0195,.0190)],12,old)
for i in range(12):                                                                                             # lotus petals under the platform
    t=2*math.pi*i/12;R=Matrix.Rotation(t,3,'Z');k=b.mi(gold);P=[(.0100,0,.0112),(.0150,-.0040,.0140),(.0150,.0040,.0140),(.0200,-.0050,.0176),(.0200,.0050,.0176),(.0218,0,.0198),(.0168,0,.0136),(.0208,0,.0174)];V=[b.b.verts.new(R@Vector(p)) for p in P]
    for f in((0,1,6),(0,6,2),(1,3,7),(1,7,6),(6,7,4),(6,4,2),(3,5,7),(7,5,4)): b.b.faces.new([V[j] for j in f]).material_index=k
b.rings([sq(.0188,.0190,.25),sq(.0192,.0196,.25),sq(.0192,.0232,.25),sq(.0184,.0238,.25),sq(.0166,.0240,.25),sq(.0166,.0258,.25),sq(.0160,.0264,.25)],gold)
def storey(z,w,h):                                                                                              # body with a niche on each side
    b.rings([sq(w,z,.2),sq(w*1.01,z+h*.35,.2),sq(w*.95,z+h*.75,.2),sq(w*.84,z+h,.2)],gold)
    for i in range(4):
        R=Matrix.Rotation(i*math.pi/2,3,'Z');q=w*1.03;W=w*.42;N=[(-W,.08)]+[(W*math.cos(math.pi*(1-j/4)),.50+.28*math.sin(math.pi*j/4)) for j in range(5)]+[(W,.08)]
        inn=[R@Vector((x*.8,-q-.0003,z+h*(.12+(s-.08)*.88))) for x,s in N];ou=[R@Vector((x,-q-.0008,z+h*s)) for x,s in N];bk=[R@Vector((x*1.12,-q+.0016,z+h*s*1.03)) for x,s in N];b.rings([bk,ou,inn],old,(False,False));V=[b.b.verts.new(p) for p in inn];f=b.b.faces.new(V);f.normal_update();f.material_index=b.mi(red)
        if f.normal.dot(R@Vector((0,-1,0)))<0: f.normal_flip()
def roof(z,w,h,t):                                                                                              # square roof with lifted corners
    n=4
    prof=[(1.0,0),(.99,.10),(.70,.32),(.45,.63),(.30,1.0)];R=[]
    def ring(k,zz,lift):
        P=[]
        for i in range(4):
            Rm=Matrix.Rotation(i*math.pi/2,3,'Z')
            for j in range(n):
                u=-1+2*j/n;P.append(Rm@Vector((u*w*k,-w*k*(1-.05*(1-u*u)),zz+lift*abs(u)**3)))
        return P
    R=[ring(.45,z-.0002,0),ring(.93,z+t*.1,h*.20),ring(1.0,z+t*.5,h*.26)]+[ring(k,z+t+(h-t)*s,h*.26*max(0,(k-.3)/.7)**2) for k,s in prof[1:]]
    b.rings(R,gold)
    for i in range(4):                                                                                          # ridges and a jewel at each corner
        Rm=Matrix.Rotation(i*math.pi/2,3,'Z');L=[Vector((-w*k,-w*k,z+t+(h-t)*s+h*.26*max(0,(k-.3)/.7)**2)) for k,s in prof[1:]];sd=Vector((1,-1,0)).normalized()*w*.035
        b.rings([[Rm@(p-sd),Rm@(p+Vector((0,0,w*.05))),Rm@(p+sd)] for p in L],old)
        e=Rm@(L[0]+Vector((-.0004,-.0004,0)));b.lathe([(.0002,e.z-.0035),(.0011,e.z-.0024),(.0011,e.z-.0014),(.0002,e.z-.0004)],6,blue,0,e.x,e.y)
z=.0264
for w,h,rw,rh in((.0125,.0150,.0290,.0098),(.0092,.0080,.0215,.0078),(.0068,.0062,.0158,.0066)):
    storey(z,w,h);z+=h;b.rings([sq(w*.9,z-.0008,.1),sq(rw*.52,z+.0006,.1),sq(rw*.52,z+.0014,.1)],old);z+=.0010;roof(z,rw,rh,.0016);z+=rh-.0004
b.rings([sq(.0050,z-.0006,.1),sq(.0056,z+.0004,.1),sq(.0056,z+.0018,.1),sq(.0044,z+.0024,.1)],gold);z+=.0024
b.lathe([(.0040,z),(.0038,z+.0016),(.0014,z+.0030),(.0012,z+.0165)],10,gold);z+=.0030
for i in range(5): r=.0040-.00045*i;b.lathe([(.0010,z+i*.0024),(r,z+i*.0024+.0003),(r,z+i*.0024+.0011),(.0010,z+i*.0024+.0014)],8,gold)
z+=.0126;b.lathe([(.0010,z),(.0034,z+.0012),(.0030,z+.0020)],8,old);b.lathe([(.0012,z+.0014),(.0027,z+.0030),(.0029,z+.0043),(.0020,z+.0062),(.0008,z+.0078),(.0001,z+.0092)],10,blue);print('pagoda height %.4f'%(z+.0092))
P=b.done('pagoda',38)
# ---- halberd: z measured from the grip; the statue's own proportions
b=B();top=.206;s=1/1150/4                                                                                      # close-up pixels -> units; tip at pixel y=108, axis x=268
X=lambda x:(x-268)*s
Z=lambda y:top-(y-108)*s
b.lathe([(.0058,-.928),(.0064,-.924),(.0064,-.40),(.0064,Z(950))],10,wood);b.lathe([(.0030,-.940),(.0074,-.934),(.0080,-.900),(.0066,-.896)],10,old)
R=[]
for i in range(8): y=950-i*13.5;R+=[(.0066,Z(y)),(.0073,Z(y-6.7))]
b.lathe(R,8,cord)
b.lathe([(.0066,Z(846)),(.0088,Z(838)),(.0088,Z(806)),(.0074,Z(798)),(.0074,Z(792)),(.0088,Z(786)),(.0088,Z(764)),(.0066,Z(754)),(.0062,Z(700)),(.0066,Z(622)),(.0086,Z(612)),(.0098,Z(592)),(.0098,Z(562)),(.0080,Z(545)),(.0060,Z(538))],12,gold)
b.lathe([(.0056,Z(540)),(.0060,Z(500)),(.0088,Z(455)),(.0080,Z(425)),(.0062,Z(400)),(.0062,Z(350)),(.0052,Z(320)),(.0066,Z(268)),(.0046,Z(255)),(.0048,Z(200)),(.0040,Z(180))],8,gold,math.pi/8)
b.plate([(X(270),Z(100)),(X(290),Z(145)),(X(330),Z(193)),(X(296),Z(190)),(X(268),Z(198)),(X(240),Z(190)),(X(206),Z(188)),(X(246),Z(145))],.0042,gold,.45)
def arc(P,n): 
    o=[]
    for i in range(n+1): t=i/n;o.append(tuple((1-t)**2*P[0][q]+2*t*(1-t)*P[1][q]+t*t*P[2][q] for q in(0,1)))
    return o
for sg in(1,-1):
    G=lambda L:[(sg*(X(x)),Z(y)) for x,y in(L if sg<0 else L)]
    M=lambda x,y:(-sg*abs(X(x)),Z(y))
    up=arc((M(146,252),M(196,300),M(168,352)),6)+arc((M(168,352),M(130,385),M(78,330)),6)[1:]+arc((M(78,330),M(135,322),M(146,252)),6)[1:-1]
    dn=arc((M(168,335),M(192,420),M(84,502)),8)+arc((M(84,502),M(118,440),M(132,360)),6)[1:]
    b.plate(up,.0036,gold,.4);b.plate(dn,.0036,gold,.45)
    for y0,y1 in((332,350),(408,432)):                                                                           # two bars to each side blade
        L=[];
        for q,(x,hh) in enumerate(((262,18),(225,12),(195,9),(160,11))):
            c=Vector((-sg*abs(X(x)),0,Z((y0+y1)/2-(6 if y0<400 else -4)*q/3)));r=hh*s;L.append([c+Vector((0,r*.8*math.cos(t),r*math.sin(t))) for t in[2*math.pi*k/6 for k in range(6)]])
        b.rings(L,gold)
Hb=b.done('halberd',40);print('halberd z',round(min(v.co.z for v in Hb.data.vertices),3),round(max(v.co.z for v in Hb.data.vertices),3))
for o,n in((P,'pagoda'),(Hb,'halberd')):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.export_scene.gltf(filepath=str(out/f'{n}.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_texcoords=False);print(n,(out/f'{n}.glb').stat().st_size//1024,'KB')
if len(a)>1:
    import numpy as np
    sc.render.engine='CYCLES';sc.cycles.samples=48;sc.render.threads_mode='FIXED';sc.render.threads=6;sc.view_settings.view_transform='Standard';w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;nt=w.node_tree;g=nt.nodes.new('ShaderNodeTexGradient');tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(0,math.pi/2,0);cr=nt.nodes.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].color=(.75,.78,.82,1);cr.color_ramp.elements[1].color=(.22,.2,.18,1)
    nt.links.new(tc.outputs['Generated'],mp.inputs[0]);nt.links.new(mp.outputs[0],g.inputs[0]);nt.links.new(g.outputs[0],cr.inputs[0]);nt.links.new(cr.outputs[0],nt.nodes['Background'].inputs[0]);l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN'));l.data.energy=3;l.data.angle=.2;l.rotation_euler=(.8,.35,0);sc.collection.objects.link(l)
    c=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(c);sc.camera=c;c.data.type='ORTHO';c.data.clip_start=.001;R=[]
    for t,s_,yaw,pit,w_,hide in(((0,0,.055),.125,18,8,700,Hb),((0,0,.055),.125,60,-10,700,Hb),((0,0,.13),.17,0,0,500,P),((0,0,.13),.17,40,0,400,P),((0,0,-.36),1.18,0,0,200,P)):
        hide.hide_render=True;v=Matrix.Rotation(math.radians(yaw),3,'Z')@Vector((0,-math.cos(math.radians(pit)),math.sin(math.radians(pit))));c.location=Vector(t)+v*2;c.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=s_;sc.render.resolution_x=w_;sc.render.resolution_y=900;f=str(out/'_t.png');sc.render.filepath=f;bpy.ops.render.render(write_still=True);i=bpy.data.images.load(f);R.append(np.array(i.pixels[:]).reshape(900,w_,4));bpy.data.images.remove(i);hide.hide_render=False
    pathlib.Path(f).unlink();q=np.concatenate(R,1);i=bpy.data.images.new('o',q.shape[1],900);i.pixels=q.ravel().tolist();i.filepath_raw=str(pathlib.Path(a[1]).resolve());i.file_format='PNG';i.save()
