"""手里的东西、盔、冠：gear(名, 档, 细模) → Blender 物件，坐标同 hi_<名>.npz（一尊 = 1，z 上，x 前）。尺寸写千分之一。
持物照《陀罗尼集经》卷十一四天王像法：东 左手垂下把刀、右手仰掌着宝；南 左手把刀、右手执矟；西 左手执矟、右手把赤索。样子（环首、莲座、缨、盔、冠）是设计。"""
import bpy,bmesh,math,numpy as np;from mathutils import Vector as V,Matrix
MY=3.
def mats(key):
    def m(n,c,met,ro):
        k=bpy.data.materials.new(n);k.use_nodes=True;p=k.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*[(x/255)**2.2 for x in c],1);p.inputs['Metallic'].default_value=met;p.inputs['Roughness'].default_value=ro;return k
    T=dict(east=(206,52,36),south=(176,40,44),west=(36,120,80))[key]
    return dict(gold=m('gold',(230,178,86),1,.34),old=m('gold-dark',(168,115,51),1,.5),steel=m('steel',(196,204,212),1,.26),wood=m('shaft',(74,34,26) if key!='west' else (34,44,40),0,.5),tuft=m('tuft',T,0,.8),jewel=m('jewel',dict(east=(226,244,238),south=(60,130,190),west=(200,44,40))[key],0,.12),grip=m('grip',dict(east=(60,30,34),south=(40,60,92),west=(60,40,30))[key],0,.75),plate=m('plate',(150,162,178),1,.38),rope=m('rope',(196,34,28),0,.7))
class B:
    def __init__(s): s.b=bmesh.new();s.m=[]
    def mi(s,m):
        if m not in s.m: s.m.append(m)
        return s.m.index(m)
    def rings(s,R,m,cap=(True,True),closed=True):
        W=[[s.b.verts.new(V(p)/1000) for p in r] for r in R];n=len(R[0]);k=s.mi(m);F=[]
        for i in range(len(W)-1):
            for j in range(n if closed else n-1): F.append(s.b.faces.new((W[i][j],W[i][(j+1)%n],W[i+1][(j+1)%n],W[i+1][j])))
        if closed and cap[0]: F.append(s.b.faces.new(W[0][::-1]))
        if closed and cap[1]: F.append(s.b.faces.new(W[-1]))
        for f in F: f.material_index=k
        if closed: bmesh.ops.recalc_face_normals(s.b,faces=F)
    def lathe(s,P,n,m,M=None,sx=1,sy=1,cap=(True,True),wave=0):
        M=M or (lambda p:p);s.rings([[M(V(((r:=r0*(1-wave*(j%2)))*sx*math.cos(2*math.pi*(j+.5)/n),r*sy*math.sin(2*math.pi*(j+.5)/n),z))) for j in range(n)] for r0,z in P],m,cap)
    def plate(s,O,t,m,M=None,bev=.35):                                                                     # 薄片：O 在 y-z 面里，厚在 x
        M=M or (lambda p:p);c=V((0,sum(p[0] for p in O)/len(O),sum(p[1] for p in O)/len(O)));I=[V((0,*p)).lerp(c,bev) for p in O]
        s.rings([[M(V((-t,q.y,q.z))) for q in I],[M(V((-t*.12,*p))) for p in O],[M(V((t*.12,*p))) for p in O],[M(V((t,q.y,q.z))) for q in I]],m)
    def tube(s,P,r,n,m,cap=True):
        R=[];up=V((1,0,0))
        for i,p in enumerate(P):
            t=(V(P[min(i+1,len(P)-1)])-V(P[max(i-1,0)])).normalized();a=t.cross(up);a=a.normalized() if a.length>1e-3 else V((0,1,0));b=t.cross(a);q=r(i/(len(P)-1)) if callable(r) else r;R.append([V(p)+a*q*math.cos(2*math.pi*j/n)+b*q*math.sin(2*math.pi*j/n) for j in range(n)])
        s.rings(R,m,(cap,cap))
    def done(s,name,ang=40):
        bmesh.ops.triangulate(s.b,faces=[f for f in s.b.faces if len(f.verts)>3]);me=bpy.data.meshes.new(name);s.b.to_mesh(me);[me.materials.append(m) for m in s.m];o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(ang));return o
def frame(g,up,side):                                                                                     # 局部 z 沿 up，y 沿 side
    z=V(up).normalized();y=(V(side)-z*V(side).dot(z)).normalized();x=y.cross(z);return lambda p:V(g)+x*p.x+y*p.y+z*p.z
def gear(key,lv,d,HB):
    q={'near':0,'mid':1,'far':2}[lv];n=(10,7,4)[q];M=mats(key);yaw,tilt=[math.radians(a) for a in d['head']];mir=key=='east'
    def head(p):                                                                                          # 和 variant.py 的转头同一套
        x,y,z=p[0]+8,p[1]-4,p[2]-790;x,y=x*math.cos(yaw)-y*math.sin(yaw),x*math.sin(yaw)+y*math.cos(yaw);x,z=x*math.cos(tilt)+z*math.sin(tilt),-x*math.sin(tilt)+z*math.cos(tilt);y+=4;return V((x-8,2*MY-y if mir else y,z+790))
    ray=lambda x,y,z=900.: (lambda h:h[0].z*1000 if h[0] else 0.)(HB.ray_cast(V((x,y,z))/1000,V((0,0,-1))))
    ell=lambda a,k,z,cx=-3.5,cy=4.5,rx=60.,ry=54.: V((cx+rx*k*math.cos(a),cy+ry*k*math.sin(a),z))
    out=[];b=B()
    def dao(g,up,curved):
        F=frame(g,up,(0,1,0));foot=ray(g[0]+4,g[1]) if False else 0;L=-(g[2]-150)/V(up).normalized().z
        O=[(-9,-30)]+([(-12,-120),(-9,-230),(-1,L+22),(9,L),(13,L+30),(17,-230),(15,-120),(11,-30)] if curved else [(-9,-200),(-9,L+26),(9,L),(10,-200),(10,-30)])
        b.plate(O,3.4,M['steel'],F,.42);b.lathe([(5,-33),(15,-30),(16,-26),(6,-23)],n,M['gold'],F,.62,1.25);b.lathe([(5.6,-24),(6.4,10),(5.6,44)],max(4,n-3),M['grip'],F)
        if q<2:
            b.lathe([(6.6,40),(7.4,43),(6.6,47)],n,M['gold'],F)
            if curved: k=12 if q==0 else 8;b.rings([[F(V((2.4*math.cos(t),(10.5+2.4*math.sin(t))*math.cos(a),57+(10.5+2.4*math.sin(t))*math.sin(a)))) for t in[2*math.pi*j/5 for j in range(5)]] for a in[2*math.pi*i/k for i in range(k+1)]],M['gold'],(False,False))
            else: b.lathe([(6,47),(10,53),(9,59),(3,65),(.5,69)],n,M['gold'],F)
    def spear(g,up,top,tuft=True):
        F=frame(g,up,(0,1,0));u=V(up).normalized();h=HB.ray_cast(V(g)/1000-u*.06-V((0,0,.02)),-u);z=0
        for k in range(60,700,6):
            p=V(g)-u*k
            if p.z<=ray(p.x,p.y,min(300.,p.z+60))+1 or p.z<2: z=-k;break
        z=z or -(g[2]-2)/u.z;T=(top-g[2])/u.z;b.lathe([(6,z+8),(6,T-150)],(8,6,3)[q],M['wood'],F)
        if q<2: b.lathe([(3,z),(8,z+5),(8,z+34),(6.2,z+38)],n,M['old'],F);b.lathe([(6,T-172),(9,T-166),(9,T-160),(6.5,T-152)],n,M['gold'],F)
        b.lathe([(7,T-150),(9.5,T-143),(6.2,T-134),(5.4,T-112)],n,M['gold'],F);b.plate([(0,T),(-8,T-28),(-13,T-62),(-10,T-94),(-4,T-116),(4,T-116),(10,T-94),(13,T-62),(8,T-28)],4.6,M['steel'],F,.6)
        if q<2:
            for sg in(1,-1): b.plate([(sg*3,T-124),(sg*24,T-134),(sg*30,T-122),(sg*20,T-118),(sg*3,T-112)][::sg],3,M['gold'],F,.4)
        b.lathe([(6.4,T-151),(12,T-160),(15,T-178),(16.5,T-198),(17,T-216),(3,T-206)],(14,8,4)[q],M['tuft'],F,wave=.16 if q<2 else 0)
    low,ra=d['low'],d['raised']
    if key=='east':
        dao(low[0],low[1],True);p=V((113,2*MY-166,0));z=ray(p.x,p.y,860)-1.5;F=lambda c:V((p.x+c.x,p.y+c.y,z+c.z))
        b.lathe([(7,0),(9,2),(13,7),(19,11),(16,13),(8,13)],n,M['gold'],F);b.lathe([(8,12),(16,17),(20,26),(19.5,34),(14,43),(6,51),(.6,58)],(14,9,5)[q],M['jewel'],F)
        for i in range((9,7,3)[q]):                                                                       # 宝上出光：背后一圈光焰
            k=(9,7,3)[q];a=math.radians(-100+200*i/(k-1));c,s=math.cos(a),math.sin(a);r0,r1=21,40 if i%2 else 50;W=(5.4,6.,9.)[q];P=[(r0,-W),(r0+(r1-r0)*.45,-W*.9),(r1,W*.5),(r0+(r1-r0)*.5,W*.9),(r0,W)];b.plate([(rr*s+w*c,33+rr*c-w*s) for rr,w in P],1.6,M['gold'],lambda c_:F(V((c_.x-9,c_.y,c_.z))),.4)
    if key=='south': dao(low[0],low[1],False);g=ra[0];spear(g,V(g)-V((70,-200,0)),1090)                     # 矟根着地：落在鬼旁边的座面上
    if key=='west':
        spear(low[0],low[1],1085);g=V(ra[0]);u=V(ra[1]).normalized();k=(22,14,8)[q]
        for i,(w,h,dy,dx) in enumerate(((21,62,-3,4),(27,74,4,-3),(17,50,1,9))[:(3,3,1)[q]]): b.tube([g+V((dx*math.sin(t/2)**2+2*i-2,dy*math.sin(t/2)**2+w*math.sin(t),-h*(1-math.cos(t)))) for t in[2*math.pi*j/k for j in range(k)]]+[g+V((2*i-2,0,0))],(3.3,3.4,4.5)[q],(6,5,3)[q],M['rope'],False)
        tail=[g+V((-2,2,4)),g+V((6,-10,26)),g+V((12,-24,18)),g+V((12,-31,-30)),g+V((8,-33,-120)),g+V((6,-27,-196))];b.tube(tail,(3.3,3.4,4.)[q],(6,5,3)[q],M['rope']);e=tail[-1]
        b.lathe([(3.5,6),(7,0),(8,-10),(5,-20),(.6,-30)],n,M['gold'],lambda c:e+c)
    # ---- 头上
    A=lambda k:[2*math.pi*i/k for i in range(k)];N=(28,16,9)[q]
    if key!='south':
        z0=885 if key=='east' else 886;b.rings([[head(ell(a,k,z)) for a in A(N)] for k,z in((1.0,z0-5),(1.055,z0-4),(1.055,z0+4),(1.0,z0+5))],M['gold'],(False,False))
        for a,hh,w in ((0,42,17),(1.0,28,12),(-1.0,28,12)) if key=='east' else ((0,24,15),(.55,14,8),(-.55,14,8))[:(3,3,1)[q]]:
            c=ell(a,1.07,z0-4);nrm=V((math.cos(a),math.sin(a),0));sd=V((-math.sin(a),math.cos(a),0));P=lambda p,c=c,nrm=nrm,sd=sd:head(c+nrm*(p.x+1-.10*p.z)+sd*p.y+V((0,0,p.z)))
            b.plate([(-w*.55,0),(-w*.95,hh*.14),(-w,hh*.34),(-w*.66,hh*.46),(-w*.74,hh*.62),(-w*.34,hh*.76),(0,hh),(w*.34,hh*.76),(w*.74,hh*.62),(w*.66,hh*.46),(w,hh*.34),(w*.95,hh*.14),(w*.55,0)],2.2,M['gold'],P,.35)
            if q<2: b.lathe([(4.2,-1),(4.6,1),(3,3.4),(.6,4.6)],7,M['jewel'],lambda p,P=P,hh=hh:P(V((p.z+1.6,p.x,hh*.36+p.y))))
        if key=='west' and q<2:                                                                            # 冠的两条带子，垂在耳后
            for sg in(1,-1):
                c=ell(sg*1.75,1.06,z0);W=[(0,0,0),(-8,sg*7,-14),(-12,sg*10,-40),(-14,sg*13,-72),(-16,sg*19,-92)];b.rings([[head(c+V(p)+V((s*3,s*sg*4.5,0))) for s in(-1,1)] for p in W],M['tuft'],closed=False)
    else:
        P=[(1.17,879),(1.18,883),(1.10,886),(1.10,896),(1.07,912),(.98,932),(.80,950),(.52,964),(.20,972)];P=P if q<2 else [P[0],P[2],P[4],P[6],P[8]];b.rings([[head(ell(a,k,z)) for a in A(N)] for k,z in P],M['plate'],(False,True));b.rings([[head(ell(a,k,z)) for a in A(N)] for k,z in((1.12,884),(1.135,886),(1.135,894),(1.11,896))],M['gold'],(False,False))
        for a in A((8,6,0)[q] or 1)[:None if q<2 else 0]:                                                   # 盔的筋
            L=[(1.115,896),(1.085,912),(.995,932),(.815,951),(.535,966),(.2,975)];b.rings([[head(ell(a-w/k,k*.985,z)),head(ell(a,k*1.02,z)),head(ell(a+w/k,k*.985,z))] for k,z in L for w in(.05,)],M['gold'],(False,False))
        b.lathe([(11,968),(14,973),(7,978),(9,985),(4,990)],n,M['gold'],lambda p:head(V((p.x-3.5,p.y+4.5,p.z))));b.lathe([(3,986),(10,993),(14,1003),(13,1014),(8,1028),(1,1042)],(14,8,4)[q],M['tuft'],lambda p:head(V((p.x-3.5-(p.z-986)*.18,p.y+4.5,p.z))),wave=.18 if q<2 else 0)
        c=ell(0,1.13,886);b.plate([(-20,0),(-25,12),(-9,16),(0,34),(9,16),(25,12),(20,0)],2.6,M['gold'],lambda p:head(c+V((p.x+1-.12*p.z,p.y,p.z))),.35)
        if q<2: b.lathe([(6,-1),(6.6,1),(4,4),(.6,5.6)],9,M['jewel'],lambda p:head(c+V((p.z+2.4,p.x,12+p.y))))
        rows=((1.09,887,1.24,864),(1.19,868,1.36,842),(1.30,847,1.50,822));a0,a1=1.42,2*math.pi-1.42;k=(18,12,8)[q]
        for i,(r0,z0,r1,z1) in enumerate(rows if q<2 else ((1.09,887,1.50,822),)):                          # 顿项：两侧到脑后三排甲片
            T=[a0+(a1-a0)*j/k for j in range(k+1)];b.rings([[head(ell(a,r0,z0)) for a in T],[head(ell(a,r1,z1)) for a in T]],M['plate'],closed=False);b.rings([[head(ell(a,r1*.995,z1+4)) for a in T],[head(ell(a,r1*1.012,z1+1)) for a in T],[head(ell(a,r1*.998,z1-2)) for a in T]],M['gold'],closed=False)
    o=b.done('gear');print('INFO gear',key,lv,len(o.data.polygons),'top',round(max(p.co.z for p in o.data.vertices),3));return [o]
if __name__=='__main__':
    import sys,os;from mathutils.bvhtree import BVHTree
    key,lv,out=sys.argv[sys.argv.index('--')+1:][:3];bpy.ops.wm.read_factory_settings(use_empty=True);d=np.load(f'hi_{key}.npz');HB=BVHTree.FromPolygons(d['v'].tolist(),d['f'].tolist());gear(key,lv,d,HB);me=bpy.data.meshes.new('h');me.from_pydata(d['v'].tolist(),[],d['f'].tolist());me.shade_smooth();o=bpy.data.objects.new('h',me);S=bpy.context.scene;S.collection.objects.link(o)
    k=bpy.data.materials.new('clay');k.diffuse_color=(.62,.6,.56,1);me.materials.append(k)
    for m in bpy.data.materials:
        if m.use_nodes: m.diffuse_color=m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
    S.render.engine='BLENDER_WORKBENCH';sh=S.display.shading;sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_cavity=True;S.world=bpy.data.worlds.new('w');S.view_settings.view_transform='Standard';c=bpy.data.cameras.new('c');c.type='ORTHO';co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;S.render.resolution_x=S.render.resolution_y=800;S.render.image_settings.file_format='JPEG'
    for i,(az,el,h,z,s) in enumerate(((0,0,0,.55,1.15),(35,5,0,.55,1.15),(-60,0,0,.55,1.15),(0,0,0,.9,.3),(130,0,0,.9,.3))):
        a,e=math.radians(az),math.radians(el);w=V((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e)));r=V((-math.sin(a),math.cos(a),0));co.location=r*h+V((0,0,z))+w*3;co.rotation_euler=(-w).to_track_quat('-Z','Y').to_euler();c.ortho_scale=s;S.render.filepath=os.path.abspath(f'{out}_{i}.jpg');bpy.ops.render.render(write_still=True)
