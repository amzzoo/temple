"""Build the editable mountain landscape and the web meshes, in metres.
Run through build-land.mjs. The modelling helpers use the game's Y-up space.
"""
import bpy, json, sys, random, struct
from pathlib import Path
from math import sin, cos, pi, tau, sqrt
from mathutils import Vector
from contextlib import contextmanager
from array import array

data = json.loads(Path(sys.argv[-1]).read_text())
root = Path(__file__).resolve().parents[1]
random.seed(726)
rand, pick = random.uniform, random.choice
scene = bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.context.preferences.filepaths.save_version = 0
sections, body = [], bytearray()
mats = {}
red, lacquer, oak, wood = 0x9c3922, 0x62231c, 0xb47842, 0x523326
tile, seam, gold, brass, jade = 0x354552, 0x66757a, 0xf1b952, 0xab6a24, 0x246868
stone, chalk, black, fire = 0x9b9786, 0xede0bf, 0x251c1a, 0xffc060
brick, sand, light = 0x965536, 0xca9059, 0xe1ae71
cloth, hem, skin = 0xbb5122, 0xeaa94b, 0xcd9169
flags = {fire:1, cloth:2, hem:3, skin:4, gold:5}

def tint(c, k):
    return sum(max(0,min(255,int(((c>>s)&255)*k)))<<s for s in (0,8,16))

def material(c):
    if c not in mats:
        m = bpy.data.materials.new('%06X'%c)
        m.use_nodes = True
        p = next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        rgb = [(((c>>s)&255)/255)**2.2 for s in (16,8,0)]+[1]
        p.inputs['Base Color'].default_value = m.diffuse_color = rgb
        if c in (gold, brass):
            p.inputs['Metallic'].default_value = .56
            p.inputs['Roughness'].default_value = .32
        if c == fire:
            p.inputs['Emission Color'].default_value = rgb
            p.inputs['Emission Strength'].default_value = 2.3
        mats[c] = m
    return mats[c]

def region(name):
    global col
    col = bpy.data.collections.new(name)
    scene.collection.children.link(col)

# Store positions once per mesh. Each vertex carries an sRGB swatch and a surface tag.
@contextmanager
def part(name, x=0, y=0, z=0, unit=.001):
    global verts, faces, colors, paint
    verts, faces, colors, paint = [], [], [], []
    yield
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(a,-c,b) for a,b,c in verts], [], faces)
    palette = {c:i for i,c in enumerate(dict.fromkeys(paint))}
    for c in palette: mesh.materials.append(material(c))
    mesh.polygons.foreach_set('material_index', array('i',(palette[c] for c in paint)))
    if name in {'head','headFar','robe','sit','wrap','king','seated','maitreya','indra','celestial','attendant','disciple','prince','brahma','lord','naga','teacher','whiskBearer','guardianSeat','hearer','celestialSeat','server','brahmaYouth'} or name.startswith(('singer','dragonQueen','vajra','peacock','parrot','king','arm','leg','hall','peakHall','pineHall','terrain','lha')):
        mesh.polygons.foreach_set('use_smooth',array('b',[1])*len(faces))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = (x,-z,y)
    col.objects.link(obj)
    # Blender's tessellator also handles the caps of turned objects.
    mesh.calc_loop_triangles()
    indices = array('i',[0]) * (len(mesh.loop_triangles)*3)
    mesh.loop_triangles.foreach_get('vertices',indices)
    sections.append([name,x,y,z,unit,len(verts),len(indices)])
    for (a,b,c),color in zip(verts,colors):
        body.extend(struct.pack('<hhhBBBB', round(a/unit), round(b/unit), round(c/unit),
                                color>>16,(color>>8)&255,color&255,flags.get(color,0)))
    body.extend(indices.tobytes())

origin = (0,0,0,1,0,1)
def xyz(x,y,z):
    a,b,c,u,v,s = origin
    return a+s*(u*x+v*z),b+s*y,c+s*(u*z-v*x)

@contextmanager
def at(x=0,y=0,z=0,k=1,angle=0):
    global origin
    old = origin
    u,v = old[3:5]
    co,si = cos(angle),sin(angle)
    origin = (*xyz(x,y,z),u*co-v*si,v*co+u*si,k*old[5])
    yield
    origin = old

def points(ps, c):
    start = len(verts)
    for p in ps:
        verts.append(xyz(*p))
        colors.append(c)
    return start

def face(*ids):
    faces.append(ids)
    paint.append(colors[ids[0]])

def sheet(ps,c):
    i=points(ps,c)
    face(*range(i,i+len(ps)))

def bridge(a,b,n):
    for i in range(n):
        j=(i+1)%n
        face(a+i,b+i,b+j,a+j)

def box(x,y,z,w,h,d,c,top=1):
    a,b=[[(x+u*w*t*.5,y+dy*h,z+v*d*t*.5) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]] for dy,t in [(-.5,1),(.5,top)]]
    sheet(a,c)
    sheet(b[::-1],c)
    for i in range(4):
        j=(i+1)%4
        sheet([a[i],b[i],b[j],a[j]],c)

def lathe(x,y,z,profile,c,n=16,squash=1):
    for j,(h,r) in enumerate(profile):
        i=points([(x+r*cos(tau*k/n),y+h,z+r*sin(tau*k/n)*squash) for k in range(n)],c)
        if j: bridge(i-n,i,n)
        else: face(*range(i,i+n))
    face(*range(i+n-1,i-1,-1))

def pole(x,y,z,r,h,c,n=12,r2=None):
    lathe(x,y,z,[(0,r),(h,r if r2 is None else r2)],c,n)

def ball(x,y,z,w,h,d,c,n=10):
    lathe(x,y,z,[(h*sin(i*pi/6),w*cos(i*pi/6)) for i in (-2.85,-2,-1,0,1,2,2.85)],c,n,d/w)

def rod(p,q,r,c,t=None,n=6):
    a,b=Vector(p),Vector(q)
    v=(b-a).normalized()
    u=v.orthogonal().normalized()
    w=u.cross(v)
    for pos,radius in [(a,r),(b,r if t is None else t)]:
        base=points([pos+radius*(u*cos(tau*j/n)+w*sin(tau*j/n)) for j in range(n)],c)
    bridge(base-n,base,n)
    face(*range(base-n,base))
    face(*range(base+n-1,base-1,-1))

def wheel(x,y,z,r,c,spokes=8):
    for i in range(16):
        def rim(j):
            return (x+r*cos(j*pi/8),y+r*sin(j*pi/8),z)
        rod(rim(i),rim(i+1),r*.078,c,n=5)
        if i%(16//spokes)==0: rod((x,y,z),rim(i),r*.044,c,n=4)
    ball(x,y,z,r*.22,r*.22,r*.13,c,8)

def roof(w,d,y,h,base=tile,edge=seam):
    # Four swept roof planes, raised hip ridges, individual rolls of tile.
    a,b=w/2,d/2
    ridge=max(.03,a-b)
    for side in range(4):
        long=side%2==0
        r0,r1,depth=(a,ridge,b) if long else (b,.01,a)
        with at(angle=side*pi/2):
            def pt(u,t):
                return (u*(r0+(r1-r0)*t),y+h*(.39*t+.61*t*t+.16*abs(u)**4*(1-t)**2),depth-t*b)
            count=max(12,int(r0*6))
            for i in range(count):
                u,v=2*i/count-1,2*(i+1)/count-1
                for j in range(5):
                    t,s=j/5,(j+1)/5
                    p,q=pt(u,t),pt(u,s)
                    sheet([p,pt(v,t),pt(v,s),q],base)
                    if j<4 or long:
                        rod(p,q,.046,edge,.04,4)
                p,q=pt(u,0),pt(v,0)
                rod(p,q,.115,base,n=6)
                rod((p[0],p[1]-.17,p[2]),(q[0],q[1]-.17,q[2]),.10,red,n=4)
            for j in range(6):
                rod(pt(-1,j/6),pt(-1,(j+1)/6),.13,edge,n=8)
            p=pt(-1,0)
            rod(p,(p[0]-.28,p[1]+.32,p[2]+.28),.14,edge,.035)
    box(0,y+h+.08,0,ridge*2+.18,.32,.34,edge)
    if ridge>.5:
        for sign in (-1,1):
            with at(sign*ridge,y+h,0):
                lathe(0,0,0,[(0,.21),(.31,.25),(.53,.14),(.78,.04)],edge,8)
                rod((0,.33,0),(sign*.3,.7,0),.13,edge,.024)
    else: finial(0,y+h,0)

def finial(x,y,z):
    lathe(x,y,z,[(0,.28),(.13,.29),(.21,.17),(.29,.22),(.5,.11),(.63,.14),(.94,.016)],gold)

def lantern(x,y,z,k=1):
    with at(x,y,z,k):
        pole(0,.34,0,.024,.45,wood)
        ball(0,0,0,.34,.45,.34,0xce3820,12)
        for h in (-.39,.34): pole(0,h,0,.20,.065,gold)
        for i in range(8):
            with at(angle=i*pi/4):
                rod((0,-.34,.2),(0,0,.342),.012,0xf88935)
                rod((0,0,.342),(0,.34,.2),.012,0xf88935)
        pole(0,-.76,0,.036,.4,brass)
        pole(0,-.76,0,.058,.21,red,8,.035)

# Facial relief is part of the mesh. The supporting points of the lid, brow
# and lips use the same profile, so they follow the cheeks in a side view.
def portrait(cy,w,h,d,c,style='monk',far=False):
    from math import exp
    bud=style=='buddha'
    stern=style=='guard'
    def radius(v):
        return sqrt(max(.001,1-v*v))*(1-(.122 if stern else .188)*max(0,-v)**1.43+(.015 if stern else 0))
    def relief(u,v):
        x=abs(u)
        def bump(a,b,r,s): return exp(-((x-a)/r)**2-((v-b)/s)**2)
        return (.147*bump(0,-.12,.119,.34)+.181*bump(0,-.267,.129,.112)
                +.119*bump(.135,-.307,.081,.071)-.059*bump(.104,-.345,.048,.034)
                +.073*bump(.44,-.27,.30,.231)-.065*bump(.392,.002,.269,.144)
                +(.064 if stern else .049)*bump(.328,.148,.333,.105)
                +.038*bump(.371,-.059,.175,.098)+.069*bump(0,-.517,.32,.152)
                +.137*bump(0,-.765,.36,.16)-.027*bump(0,-.414,.04,.091))
    def depth(x,v):
        r=radius(v)
        f=sqrt(max(0,1-(x/r)**2))
        return sqrt(max(.001,1-v*v))*f**.77 + relief(x,v)*min(1,f*3)
    N,V=(16,12) if far else (80,54)
    # More samples across the nose, philtrum and rounded chin.
    def angle(i):
        a=tau*i/N
        return a if far else a+.227*sin(2*a)
    for j in range(V+1):
        v=(2*j/V-1)*.999
        row=[]
        for i in range(N):
            a=angle(i)
            x=radius(v)*cos(a)
            z=depth(x,v) if sin(a)>0 else sqrt(1-v*v)*sin(a)*1.09
            row.append((w*x,cy+h*v,d*z))
        k=points(row,c)
        if j:bridge(k-N,k,N)
        else:face(*range(k,k+N))
    face(*range(k+N-1,k-1,-1))
    if far:
        for sign in (-1,1):
            ball(sign*w*.963,cy-h*.13,0,w*.151,h*.27,d*.134,c,6)
            rod((sign*w*.17,cy-.049*h,d*depth(.17,-.049)),(sign*w*.54,cy-.023*h,d*depth(.54,-.023)),h*.027,wood,n=4)
        return
    def line(fn,col,count=18):
        for i in range(count+1):
            t=i/count
            x,y,r,lift=fn(t)
            r*=.062+.938*sin(pi*t)**.54
            k=points([(w*x,cy+h*(y+r*cos(tau*m/7)),d*(depth(x,y+r*cos(tau*m/7))+lift+r*.82*sin(tau*m/7))) for m in range(7)],col)
            if i:bridge(k-7,k,7)
    # A single curved surface between the two eyelids. The pupils are
    # clipped by both lids and share their local curvature, even in profile.
    def patch(nx,ny,fn,reverse=False):
        for i in range(nx+1):
            for j in range(ny+1):
                x,y,lift,col=fn(i/nx,j/ny)
                k=points([(w*x,cy+h*y,d*(depth(x,y)+lift))],col)
                if i and j:
                    quad=(k-ny-2,k-1,k,k-ny-1)
                    face(*(quad[::-1] if reverse else quad))
    brow=0x89562f if bud else 0x53352c if not stern else 0x382528
    for sign in (-1,1):
        def corner(t):
            return -.073+.021*t+(.027*t if stern else 0)
        def lid(t,side):
            rise=(.066 if stern else .053) if side>0 else -.035
            if bud: rise=-.035
            return corner(t)+rise*sin(pi*t)**.86
        def iris(t,q):
            x=.188+.381*t
            y=lid(t,-1)*(1-q)+lid(t,1)*q
            dist=sqrt((x-.374)**2+((y+.043)*h/w)**2)
            color=(0x1d1919 if dist<.033 else 0x5a3929 if dist<.060 else
                   0x352523 if dist<.071 else 0xe7d6bc)
            if q>.82:color=tint(color,.79)
            return sign*x,y,.014+.029*sin(t*pi)*sin(q*pi),color
        if not bud:
            patch(32,10,iris,sign<0)
            x,y,lift,_=iris(.451,.67)
            ball(w*x,cy+h*y,d*(depth(x,y)+lift+.002),w*.009,h*.007,d*.004,0xfff0cf,7)
        line(lambda t:(sign*(.151+.474*t),.124+.006*t+.066*sin(pi*t)+(.065*(t-.39) if stern else 0),.025 if stern else .018,.006),brow)
        line(lambda t:(sign*(.188+.381*t),lid(t,1)+(.048 if bud else .026)*sin(pi*t),.043 if bud else .021,.008),tint(c,1.014))
        line(lambda t:(sign*(.188+.381*t),lid(t,-1)-.014*sin(pi*t),.012,.013),tint(c,.91))
        line(lambda t:(sign*(.188+.381*t),lid(t,1),.009 if bud else .011,.021),brow)
        line(lambda t:(sign*(.068+.086*t),-.335+.013*sin(t*pi),.008,.009),tint(c,.531),10)
        # Folded helix, concha and elongated lobe.
        ear=.385 if bud else .254
        ball(sign*w*.962,cy-h*.137,-.03*d,.191*w,ear*h,.151*d,c,14)
        ball(sign*w*1.019,cy-h*.108,.065*d,.089*w,ear*.617*h,.061*d,tint(c,.806),12)
        for j in range(18):
            def helix(t):
                return (sign*w*(.989+.104*sin(t)),cy+h*(-.118+ear*.807*cos(t)),d*(.097+.036*cos(t)))
            rod(helix(j*.278-.82),helix((j+1)*.278-.82),.022*w,tint(c,1.078),n=7)
        if bud:ball(sign*w*.931,cy-.51*h,-.01*d,.115*w,.21*h,.104*d,c,14)
    # Continuous lip surface, tapered corners and a shallow Cupid's bow.
    def mouth(t,q):
        u=2*t-1
        r=sin(pi*t)**.82
        y=-.548+(.032 if bud else -.012 if stern else .01)*u*u
        y+=.009*exp(-((abs(u)-.29)/.215)**2)
        height=(.051+.014*exp(-((abs(u)-.29)/.19)**2)) if q>.5 else .063
        y+=(q-.5)*2*r*height
        lift=.009+r*(.021+.016*abs(sin(pi*2*q))-.018*(2*q-1)**2)
        color=(0x90552d if bud else 0x7e4038) if q==.5 else (
            (0xc28443 if bud else 0xb96954) if q>.5 else (0xdfa24f if bud else 0xcd826b))
        return u*(.259 if bud else .236),y,lift,c if q in (0,1) else color
    patch(32,12,mouth)
    if bud:ball(0,cy+.178*h,d*depth(0,.178),.043*w,.039*h,.048*d,0xffedbd,12)

def buddha():
    # Seated sculpture, double lotus, nimbus and draped shoulder.
    pole(0,0,0,1.04,.23,brass,24,.90)
    for i in range(16):
        with at(angle=i*pi/8): ball(0,.23,.83,.18,.19,.15,gold,6)
    ball(0,.52,0,.99,.33,.59,gold)
    lathe(0,.55,0,[(0,.56),(.32,.44),(.78,.59),(.89,.54),(1.04,.22)],gold,18,.62)
    for s in (-1,1):
        rod((s*.47,1.38,0),(s*.59,.89,.17),.167,gold,.13,10)
        rod((s*.59,.89,.17),(s*.1,.84,.45),.14,gold,.087,10)
        ball(s*.09,.84,.45,.145,.071,.112,gold)
    pole(0,1.48,0,.19,.2,gold)
    portrait(1.92,.314,.406,.303,gold,'buddha')
    ball(0,2.14,-.05,.36,.26,.34,0x443439,16)
    ball(0,2.39,-.05,.16,.14,.16,0x443439)
    for i in range(32):
        def arc(j): return (.83*cos(tau*j/32),1.87+.83*sin(tau*j/32),-.39)
        rod(arc(i),arc(i+1),.044,gold)

def stairs(width,z,n=6):
    for i in range(n):
        box(0,.085*(i+1),z-.36*i,width,.17*(i+1),.38,tint(stone,1.08 if i%2 else .98))
    for s in (-1,1):
        x=(width*.5+.12)*s
        rod((x,.10,z+.15),(x,1.08,z-2),.19,chalk,n=4)

def hall(bays=7):
    w=bays*3
    box(0,.4,0,w+2,1.04,10,stone)
    box(0,.98,0,w+2.25,.15,10.2,0xc9baa1)
    stairs(5.6,7.06)
    box(0,3.09,-1,w,4.28,6,0x371f1a)  # 顶到天花板为止，不和它叠面
    for i in range(bays):
        x=3*i-(w-3)/2
        if abs(x)<.1:
            with at(0,1.1,2.96,1.39): buddha()
            continue
        box(x,3.27,2.12,2.89,4.4,.24,lacquer)
        box(x,3.64,2.26,2.46,2.54,.10,0xe49d58)
        for j in range(-6,7): box(x+j*.193,3.64,2.34,.069,2.63,.10,wood)
        for j in range(6): box(x,2.42+j*.49,2.35,2.64,.066,.09,wood)
        for j in [-1,1]:
            box(x+j*.65,1.82,2.31,1.16,.94,.1,red)
            box(x+j*1.28,3.61,2.34,.14,3.9,.18,red)
    for s in (-1,1):
        for j in range(bays+1):
            x=j*3-w/2
            with at(x,1,s*4):
                pole(0,0,0,.36,.29,stone)
                pole(0,.28,0,.242,4.32,red,14,.204)
                for y in (.30,4.04): pole(0,y,0,.25,.088,brass)
                for l in range(3):
                    y=4.23+.28*l
                    box(0,y,0,.57+l*.54,.17,.49,oak if l%2 else jade)
                    box(0,y+.13,0,.37,.16,.75+l*.58,lacquer)
                    for m in (-1,1): box(m*(.25+l*.26),y+.13,0,.22,.18,.35,red)
        for y,h,c in [(5.03,.25,lacquer),(5.39,.12,gold),(5.8625,.265,jade),(6.12,.25,red)]:
            box(0,y,4*s,w+.9,h,.39,c)
    box(0,5.73,0,w,1,8,lacquer)
    for x in range(-bays//2+1,bays//2+1):
        if x: lantern(x*3,4.46,4.4,.94)
    box(0,5.25,4.47,3.12,1.12,.18,gold)
    box(0,5.25,4.58,2.99,1,.09,0x192e32)
    roof(w+5,13,6.32,3.85)

def pagoda(n):
    pole(0,0,0,1.42,.38,stone,8,1.26)
    for j in range(n):
        with at(0,.38+1.37*j,0,1-j*.05,pi/4):
            pole(0,0,0,.96,1.61,red,8,.86)
            for i in range(8):
                with at(angle=i*pi/4+pi/8):
                    box(0,.61,.85,.43,.74,.09,black)
                    box(0,.62,.91,.08,.72,.04,gold)
            lathe(0,1,0,[(0,1.02),(.19,1.5),(.3,1.53),(.34,1.14),(.63,.67)],tile,8)
            for i in range(8):
                with at(angle=i*pi/4):
                    rod((0,1.57,.60),(0,1.33,1.58),.046,seam)
                    ball(0,1.21,1.42,.063,.1,.063,gold,6)
    y=.38+1.37*n
    pole(0,y,0,.10,1.55,brass)
    for i in range(6): pole(0,y+i*.19,0,.42-i*.04,.09,gold)
    finial(0,y+1,0)

def gate():
    for s in (-1,1):
        pole(s*2.5,0,0,.34,4.5,red)
        for h in (0,3.5,4.28): pole(s*2.5,h,0,.4,.16,brass)
        lantern(s*1.92,3.16,0)
    box(0,4,0,7,.54,.52,lacquer)
    box(0,4.35,0,7,.18,.62,jade)
    roof(8.2,4.6,4.55,1.56)

def bell_house():
    box(0,.14,0,3.85,.28,3.85,stone)
    for x in (-1.68,1.68):
        for z in (-1.68,1.68):
            pole(x,.26,z,.17,3.85,red)
            pole(x,.26,z,.24,.28,chalk)
        box(x,3.91,0,.27,.4,4.1,wood)
    box(0,3.90,0,4.1,.4,.29,lacquer)
    pole(0,3.07,0,.105,.83,brass)
    lathe(0,.91,0,[(0,.85),(.12,.84),(.21,.71),(1.82,.55),(2,.43),(2.12,.2)],0x49645a,24)
    for h,r in [(1,.84),(1.21,.72),(1.34,.72),(2.35,.63),(2.69,.59)]:
        pole(0,h,0,r,.056,brass,24)
    for j in range(10):
        with at(angle=tau*j/10): ball(0,1.9,.635,.086,.086,.07,gold,6)
    rod((-.9,1.47,1.17),(1.32,1.47,1.17),.147,oak,n=12)
    for x in (-.63,1):
        rod((x,1.5,1.17),(x,4,1.17),.024,brass)
    roof(5.7,5.7,4.15,1.93)

def stone_light():
    lathe(0,0,0,[(0,.29),(.14,.28),(.22,.17),(.88,.105),(.99,.32),(1.09,.29)],stone,6)
    pole(0,1.09,0,.217,.4,fire,6)
    for i in range(6):
        with at(angle=i*pi/3): pole(.21,1.07,0,.028,.48,wood,6)
    lathe(0,1.48,0,[(0,.35),(.06,.42),(.23,.15),(.29,.09),(.35,.11),(.48,.025)],tile,6)

def pool():
    for i in range(30):
        u=tau*i/30
        ball(2.27*cos(u),.05,1.52*sin(u),.36,rand(.15,.29),.27,pick([stone,seam,0x70685a]),6)
    for i in range(19):
        a,r=rand(0,tau),rand(.2,1)
        x,z=1.8*r*cos(a),r*sin(a)
        pole(x,.074,z,rand(.12,.28),.023,0x537943,10)
        if i%4==0:
            pole(x,.09,z,.017,.18,jade)
            for j in range(8):
                with at(x,.26,z,1,j*pi/4): rod((0,0,0),(.11,.14,0),.045,0xfac3b0,.013)

def chorten():
    for i in range(5): box(0,.2+.38*i,0,3.2-i*.33,.38,3.2-i*.33,0xf4ead6)
    lathe(0,1.9,0,[(0,.91),(.34,1.02),(1.06,1.22),(1.3,1.13),(1.63,.72)],0xf8eed8,24)
    box(0,3.64,0,1.53,.28,1.53,brass)
    for j in range(13): pole(0,3.78+j*.14,0,.69-.04*j,.14,gold,16,.58-.04*j)
    pole(0,5.59,0,.57,.17,brass,16,.13)
    finial(0,5.7,0)
    box(0,2.98,1.15,.64,.73,.12,brass)
    box(0,2.97,1.23,.5,.57,.12,lacquer)

def tibetan_house(w,h,levels,c):
    box(0,h*.5-.2,0,w,h+.4,7,c,.92)
    for dy,depth,mat in [(-.6,.76,0x571d25),(-.21,.15,gold),(-.1,.13,black),(.07,.19,chalk)]:
        box(0,h+dy,0,w*.96,depth,6.94,mat)
    for i in range(levels):
        y=h-2.4-2.71*i
        z=3.52-y/h*.28
        n=int(w/2.0)
        for j in range(n):
            x=(j-(n-1)/2)*1.85
            box(x,y,z,1.27,1.83,.21,0x281e21,.78)
            box(x,y,z+.12,.83,1.21,.065,0x4f3431)
            for a in (-.39,0,.39): box(x+a,y,z+.17,.055,1.27,.045,0xd5a150)
            for a in (-.54,.12,.56): box(x,y+a,z+.17,.83,.062,.046,oak)
            box(x,y+.94,z+.13,1.49,.18,.46,red)
            box(x,y+.79,z+.31,1.36,.15,.1,chalk)
    for s in (-1,1): finial(s*(.45*w),h+.14,3)

def flags_line(start,end,n):
    a,b=Vector(start),Vector(end)
    def pos(i): return a.lerp(b,i/n)-Vector((0,1.44*sin(pi*i/n),0))
    for i in range(n):
        p,q=pos(i),pos(i+.9)
        rod(p,pos(i+1),.019,wood,n=4)
        f=Vector((rand(-.12,.12),-.51,rand(.04,.42)))
        sheet([p,p+f,q+f*1.19,q],[0x365da4,chalk,0xcb4232,0x28775c,0xf6bd3c][i%5])

def hut():
    pole(0,-.1,0,2.35,.51,0x927251,16)
    pole(0,.41,0,1.98,2.32,0xd6a870,16)
    for j in range(16):
        with at(angle=j*pi/8): pole(0,.34,1.96,.082,2.5,oak,8)
    for h in (.51,.69,2.48): pole(0,h,0,2.04,.064,wood,16)
    box(0,1.37,2.02,1.04,1.94,.18,black)
    for x in (-.59,.59): box(x,1.36,2.11,.12,2,.18,wood)
    box(0,2.31,2.12,1.35,.17,.19,wood)
    for i in range(3): box(0,.07+i*.123,2.49-i*.18,1.49,.145,.27,stone)
    for i in range(5):
        r=2.66-i*.45
        pole(0,2.53+i*.38,0,r,.63,pick([0xb98341,0x99612e,0xa97336]),24,r-.71)
        for j in range(64):
            with at(angle=tau*j/64):
                rod((0,2.49+i*.38+rand(-.12,.09),r),(.04,3.11+i*.38,r-.65),.046,pick([sand,oak,0xe1b367]),.025,4)
    pole(0,4.41,0,.16,.21,wood,8,.07)

def great_stupa():
    pole(0,0,0,6.82,1.71,brick,48)
    for i in range(17):
        t=i/17; r=6.16*sqrt(1-t*t)
        r1=6.16*sqrt(1-((i+1)/17)**2)
        pole(0,1.69+i*.324,0,r+.06,.329,pick([0xba794b,0xc48b57,0xbf824f]),48,max(.05,r1))
    for i in range(48):
        with at(angle=tau*i/48):
            box(0,1.19,6.87,.91,.23,.29,sand)
            box(0,1.66,6.87,.92,.24,.33,light)
            box(0,2.23,6.87,.24,1.16,.29,sand)
            for h in (1.96,2.26,2.55,2.81): box(0,h,6.87,.94,.13,.15,light)
    box(0,7.25,0,2.28,.63,2.28,sand)
    for i in range(4):
        with at(angle=i*pi/2):
            for j in range(-3,4): box(.43*j,7.65,1.27,.14,.83,.19,light)
            for h in (7.5,7.8,8.05): box(0,h,1.27,2.91,.12,.14,sand)
    pole(0,7.36,0,.12,3.56,brick)
    for i in range(3):
        lathe(0,8.5+i*.83,0,[(0,1.31-i*.23),(.12,1.36-i*.23),(.36,.18)],light,24)
    finial(0,10.72,0)

def torana():
    for s in (-1,1):
        x=s*1.9
        box(x,2,0,.79,4,.82,sand)
        for y in (.16,.44,3.71,4.07,4.86): box(x,y,0,1.04,.21,1.02,light)
        for j in range(4):
            y=.94+j*.75
            box(x,y,.421,.63,.65,.062,brick)
            wheel(x,y,.47,.26,light)
            for a in range(8):
                t=(a+.5)*pi/4
                ball(x+.181*cos(t),y+.181*sin(t),.48,.044,.044,.029,sand,6)
            for d in (-1,1):
                box(x+d*.334,y,.43,.04,.74,.055,light)
                box(x,y+d*.339,.43,.705,.054,.067,light)
        for j in (-1,1):
            ball(x+.29*j,4.47,0,.32,.36,.47,sand)
            ball(x+.39*j,4.51,.37,.29,.28,.23,light)
            rod((x+.41*j,4.44,.5),(x+.53*j,4.06,.62),.09,sand,.058)
    for i in range(3):
        y=5.19+i*1.09
        for j in range(-7,8):
            x=j*.49
            dy=.22*cos(x*.94)
            box(x,y+dy,0,.51,.54,.51,sand)
            box(x,y+dy+.27,0,.51,.065,.54,light)
            box(x,y+dy-.27,0,.51,.055,.53,brick)
            ball(x,y+dy,.27,.15,.15,.067,light,6)
            if i<2 and j in (-4,-2,0,2,4): box(x,y+dy+.52,0,.26,.68,.28,light)
        for j in (-1,1): wheel(3.59*j,y-.18,.32,.34,light)
    wheel(0,8.49,0,.64,light)

def build_temples():
    region('01  静山寺 · 松风入院')
    with part('hall',0,0,-16.55): hall()
    with part('gate',0,0,16.4): gate()
    with part('bell',9,0,7): bell_house()
    with part('pagoda',-9,0,3): pagoda(5)
    with part('pool',-8,0,11): pool()
    for name,x,z in [('L1',-2.4,12.5),('L2',-2.4,8.5),('R1',2.4,12.5),('R2',2.4,8.5)]:
        with part('lantern'+name,x,0,z): stone_light()
    with part('burner',0,0,3):
        pole(0,0,0,.73,.16,stone,8)
        lathe(0,.16,0,[(0,.51),(.13,.43),(.24,.28),(.34,.5),(.74,.68),(.85,.59),(.93,.7)],0x366158,20)
        for h,r in [(1.08,.71),(.52,.55),(.89,.677)]: pole(0,h,0,r,.047,brass,20)
        pole(0,1.12,0,.59,.01,0xb8ada1,20)
        for s in (-1,1):
            rod((s*.57,.78,0),(s*.82,1.21,0),.067,brass)
            rod((s*.82,1.21,0),(s*.56,1.09,0),.048,brass)
    with part('lampstand',-5,0,-5):
        for x in (-1.37,1.37): box(x,.73,0,.15,1.46,.81,lacquer)
        for i in range(4): box(0,.5+.32*i,0,3,.09,.87,brass)
    for s in (-1,1):
        with part('cloister'+str(s),s*19.5,0,.2):
            with at(angle=-s*pi/2,k=.69): hall(7)
        with part('wall'+str(s),s*8.98,0,16.5):
            box(0,1.03,0,11.6,2.24,.44,0xc29160)
            box(0,2.25,0,11.9,.22,.86,tile)
    region('02  终南山意 · 禅院与塔林')
    with part('pineHall',-44,8,-12.55): hall(5)
    with part('garden',-36,8,2):
        box(0,.056,0,2,.16,6,0x6a4a2e)
        for side in (-1,1):
            box(.99*side,.1,0,.1,.25,6.2,oak)
            box(0,.1,3*side,2.1,.25,.1,oak)
        for row in range(10):
            for x in [-.62,0,.62]:
                with at(x,.14,row*.59-2.68):
                    for i in range(9):
                        with at(angle=2.4*i):
                            sheet([(-.13,.1,.14),(0,.27,.29),(.13,.1,.14),(0,0,0)],pick([0x66843b,0x94a847,0x467329]))
        for x in [-.31,.31]:
            box(x,.148,0,.118,.024,5.87,0x543d29)
            for d in [-1,1]: box(x+.073*d,.166,0,.033,.067,5.86,0x99704c)
    for j,(x,y,z) in enumerate([(-2,0,-6.7),(-42,8,-1),(-75,15,-4)]):
        with part('zenMat'+str(j),x,y,z):
            box(0,.014,0,1.07,.032,.91,wood)
            for n in range(22):
                box(0,.035,n*.04-.42,1.01,.019,.038,oak if n%3 else sand)
            for d in [-1,1]:box(.452*d,.046,0,.036,.009,.897,lacquer)
    with part('pineTower',-50,8,3): pagoda(4)
    with part('peakHall',-80,15,-21.65):
        with at(k=.72): hall(5)
    with part('summitTower',-80,15,-7):
        with at(k=1.42): pagoda(7)
    for s in (-1,1):
        with part('villa'+str(s),-80+s*13.4,15,-9):
            with at(k=.46,angle=-s*.33): hall(3)
    region('03  祇园 · 树下讲席')
    for x,z,angle,key in [(34,3,.5,'hutW'),(54,0,-.56,'hutE'),(46,-12,.1,'hutN'),(38,-12,.3,'hutNW'),(53,-12,-.18,'hutNE')]:
        with part(key,x,0,z):
            with at(angle=angle): hut()
    with part('bodhi',41,0,-2):
        pole(0,0,0,2.21,.28,oak,16)
        pole(0,.28,0,1.96,.13,sand,16)
        box(.46,.54,1.29,1.33,.28,.78,wood)
        box(.46,.71,1.29,1.38,.1,.81,0xd37f26)
        for x in (-.92,-1.35):
            lathe(x,.41,1,[(0,.1),(.14,.23),(.36,.21),(.43,.11),(.52,.13)],brick)
    with part('mats',44,0,3):
        for i in range(3):
            for j in range(5):
                x,z=j*1.96-5.8+i*.13, i*1.77-1.3
                pole(x,.012,z,.54,.056,0xb48c4d,16)
                pole(x,.068,z,.45,.012,0xdaa955,16)
    # T1425, fasc. 34 lists a well house and a place to walk. The arrangement
    # beside the northern huts is ours. Solid construction stays beyond z=-9.
    with part('wellHouse',49.52,0,-10.94):
        pole(0,-.14,0,1.65,.24,stone,16)
        pole(0,.1,0,.72,.284,0x24545c,24)
        for i in range(16):
            with at(angle=tau*i/16):
                for h in range(3):
                    with at(angle=h%2*pi/16):
                        box(0,.212+.212*h,.81,.311,.205,.235,[sand,brick,light][(h+i)%3])
        for x in (-1.06,1.06):
            for z in (-1,1):
                pole(x,0,z,.091,2.39,wood,9)
                for y in (.16,2.14):pole(x,y,z,.121,.123,oak,9)
                rod((x,1.73,z),(x,2.23,z*.45),.049,oak)
            rod((x,2.3,-1.43),(x,2.3,1.43),.102,wood)
        for i in range(4):
            pole(0,2.36+i*.28,0,2.11-i*.456,.33,[sand,oak][i%2],28,1.61-i*.456)
        pole(0,3.46,0,.24,.21,wood,9,.08)
        rod((-1.23,2.29,0),(1.23,2.29,0),.087,wood)
        for j in range(6):rod((.03*j,2.29,0),(.03*j+.023,2.29,0),.114,sand)
        rod((.16,2.28,.089),(.16,.45,.089),.018,sand)
        for x in (-.79,.86):
            lathe(x,.10,1.18,[(0,.111),(.12,.211),(.28,.239),(.46,.099),(.52,.132)],brick)
            pole(x,.62,1.18,.103,.005,black)
    with part('walkingLane',42,0,-6.1):
        box(0,-.031,0,13.2,.071,1.46,0xb78453)
        for j in range(42):
            for d in (-1,1):
                box(.31*j-6.35,.011,d*.694,.301,.036,.089,(sand,brick,light)[j%3])
    region('04  桑奇 · 石门覆钵')
    with part('stupa',88,4,-19): great_stupa()
    with part('torana',88,4,-10.7): torana()
    for s in (-1,1):
        with part('votive'+str(s),88+s*17,3,-15):
            with at(k=.34): great_stupa()
    region('05  雪域 · 临湖红白殿')
    for x,z,w,h,n,c in [(141,-15,28,7,2,0xeee5cd),(141,-21,17,14,4,0xaa3927),(132,-23,9,10,3,chalk),(153,-23,10,11,3,chalk)]:
        with part('lha'+str(x)+'_'+str(-z),x,5,z):
            tibetan_house(w,h,n,c)
            if h==14:
                roof(13,6,h+.25,2,gold,brass)
                wheel(0,h+1.11,3.66,.88,gold)
            if h==7:
                box(0,2,3.87,5,4,1,0x561d17)
                box(0,1.9,4.45,3.48,3.81,.24,black)
                for dx in (-2.2,2.2): pole(dx,0,4.75,.21,4.6,red)
                roof(7.45,4,4.55,1.16,gold,brass)
    for x,key in [(134,'chortenW'),(148,'chortenE')]:
        with part(key,x,5,0): chorten()
    with part('wheels',130,5,2):
        for z in (-5,5): pole(0,0,z,.14,2.42,red)
        for y in (.45,2.25): box(0,y,0,.72,.18,10.5,red)
        box(0,2.43,0,1.72,.19,11.34,wood)
        box(0,2.56,0,1.89,.11,11.57,chalk)
        for j in range(29):
            box(0,2.329,j*.386-5.405,1.61,.077,.163,oak)
    for j in range(-5,6):
        with part('drum'+str(j),130,5,2+j*.89):
            pole(0,.48,0,.05,1.74,wood)
            for h in (.54,2.04):pole(0,h,0,.149,.12,brass,10)
            for h in (.665,1.935):pole(0,h,0,.092,.1,gold,10)
            pole(0,.79,0,.351,1.14,brass,14)
            for h in (.8,.96,1.73,1.87): pole(0,h,0,.379,.065,gold)
            for a in range(4):
                with at(0,1.38,0,1,a*pi/2): wheel(0,0,.35,.195,gold)
    with part('banners',141,5,0):
        for s in (-1,1):
            pole(13.7*s,0,6,.078,6.42,wood)
            finial(13.7*s,6.42,6)
            flags_line((13.7*s,6.33,6),(6*s,8,-11.5),36)
            flags_line((13.7*s,6.29,6),(7*s,5.78,0),20)

def ground(x,z):
    return data['grid'][max(0,min(152,round(z)+80))][max(0,min(336,round(x)+128))]

def smooth(t):
    v=min(1,max(0,t))
    return v*v*(3-2*v)

def terrain(x,z):
    y=ground(x,z)-.055
    # Banks below the walking surface and the promontory east of the monastery.
    coast=smooth((x-49)/17)*smooth((z-21-2*abs(sin(x*.16)))/8)
    bay=smooth((x-155-abs(5*sin(z*.15)))/9)*smooth((z+39)/19)
    d=max(0,-z-(31 if 65<x<111 else 24),-x-97,z-23)
    wave=sin(.104*x+.023*z)+sin(.24*z+.16*x)*.44+.32*sin(x*.45+z*.36)
    y += smooth(d/22)*min(1,d/44)*(26+wave*9+max(0,25-x)*.095)
    if x<-15 and x>-69:
        y+=smooth((-z-2)/18)*smooth((-x-15)/6)*smooth((x+69)/6)*smooth((abs(x+44)-10)/5)*6
    y+=smooth((x-58)/6)*smooth((128-x)/9)*smooth((abs(x-88)-14)/8)*smooth((6-z)/11)*(2+wave)
    return y*(1-max(coast,bay)) - 3*max(coast,bay)

def paving(w,d,base,pitch=1):
    box(0,-.18,0,w,.29,d,tint(base,.48))
    for j in range(d):
        for i in range(w):
            # Staggered rectangular flags, with fine recessed joints.
            x=i-w/2+.5
            if j%2: x+=.5
            c=tint(base,pick([.91,.95,.97,1,1.02,1.045,1.07]))
            if abs(x)<2 and pitch: c=tint(c,1.14)
            box(x,-.056,j-d/2+.5,.982,.11,.982,c)
    if pitch:
        for s in (-1,1):
            box(s*2,.003,0,.094,.018,d,tint(base,.73))

def steps(x0,x1,z0,z1,y0,y1,n):
    for j in range(n):
        f=(j+.5)/n
        x,z=x0+(x1-x0)*f,z0+(z1-z0)*f
        h=y0+(y1-y0)*(j+1)/n
        box(x,h-.2,z,abs(x1-x0)/n-.007,.4,4.36,pick([stone,0xb4ab94,0xa29984]))
        for s in (-1,1):
            box(x,h-.01,z+2.22*s,abs(x1-x0)/n,.32,.36,seam)
            if j%5==1:
                pole(x,h,z+2.22*s,.119,.97,stone,8)
                ball(x,h+1,z+2.22*s,.17,.14,.17,chalk,6)
            if j%10==4:
                with at(x,h,z+2.63*s,.83): stone_light()
    for s in (-1,1):
        rod((x0,y0+.9,z0+2.22*s),(x1,y1+.9,z1+2.22*s),.086,oak)

def blade(x,y,z,h,w,c):
    u=rand(0,tau)
    sheet([(x-w*cos(u),y,z-w*sin(u)),(x+w*cos(u),y,z+w*sin(u)),
           (x+h*.58*sin(u),y+h,z-h*.58*cos(u))],c)

def leaves(x,y,z,r,c,broad=False):
    # Irregular sprays along forked boughs, with a darker underside.
    for i in range(7):
        a=i*2.4
        w=r*rand(.37,.69)
        xx,zz=x+cos(a)*r*.53,z+sin(a)*r*.53
        yy=y+rand(-.18,.28)*r
        h=w*(.78 if broad else .44)
        lathe(xx,yy,zz,[(-h*.5,w*.58),(-h*.1,w),(h*.81,w*.54),(h,w*.08)],tint(c,pick([.78,.93,1,1.18])),6)
        for j in range(11):
            theta=tau*j/11
            with at(xx,yy,zz,w,theta):
                sheet([(-.26,.15,.42),(.26,.06,.65),(0,rand(-.39,.1),rand(1.06,1.52))],c)

def tree(h,kind='pine'):
    broad=kind!='pine'
    palette={'pine':[0x234d41,0x36583c,0x54713b],'fig':[0x47752c,0x708537,0x86a345],
             'maple':[0xd95a22,0xb5381c,0xd98522],'gold':[0xe3a430,0xf0bd45,0xbc7b17]}[kind]
    off=rand(-.088,.088)
    def trunk(f): return (h*(off*f+.027*sin(9*f)),h*f,.055*h*f)
    for i in range(5):
        rod(trunk(i/5),trunk((i+1)/5),h*(.043-.007*i),wood,h*(.036-.007*i),8)
        a=i*1.25
        rod(trunk(.17),(h*.13*cos(a),-.16,h*.13*sin(a)),h*.029,wood,h*.01)
    for i in range(10):
        f=.35+i*.065
        a=2.4*i
        r=h*rand(.16,.32)*(1 if broad else (1.36-f))
        p=trunk(f)
        q=(p[0]+cos(a)*r,p[1]+.08*h,p[2]+sin(a)*r)
        rod(p,q,.019*h,wood,.004*h)
        leaves(*q,h*rand(.14,.23)*(1 if broad else .73),pick(palette),broad)

def landscape():
    region('06  林泉 · 草甸 · 湖')
    with part('terrain',unit=.01):
        for z in range(-80,73):
            for x in range(-128,209):
                h=terrain(x,z)
                col=0x696c43 if x<54 else 0x9b9e53
                if x<60 and -9<z<16 and abs(x-44)<14: col=0xaf905c
                if h>21: col=0x5a695a
                if h<-.65: col=0xa8946d
                k=1+.084*sin(x*.43+z*.39)+.08*sin(z*.8)+.045*cos(x*2.151+z)
                i=points([(x,h,z)],tint(col,round(k,1)))
                if x>-128 and z>-80:
                    face(i-338,i-1,i,i-337)
    with part('lake',137,-.86,14,unit=.01):
        sheet([(-85,0,-50),(-85,0,110),(85,0,110),(85,0,-50)],0x248e9d)
    with part('shoreReeds',109,0,21):
        for n in range(90):
            x=17*sin(n*2.399)
            z=1.62+2*abs(sin((x+109)*.16))+.79*sin(1.3*n)
            h=terrain(x+109,z+21)
            ball(x,h-.079,z,.31,.233,.376,[stone,0x82746a,0xbca38d][n%3],7)
            for j in range(8):
                with at(x+.34,h-.121,z,1,tau*j/8):
                    sheet([(-.034,0,0),(.034,0,0),(0,.46+.21*sin(n+j),.23)],0x83883a if j%2 else 0x727c41)
    with part('ridges',25,-7,0,unit=.01):
        for scale in (140,198):
            for j in range(193):
                a=tau*j/192
                hh=rand(17,28)+13*sin(a*9)+7*sin(a*17)+(scale-140)*.45
                for r,h in [(1,0),(.99,hh*.59),(1.03,hh*.85),(1.045,hh)]:
                    i=points([(scale*1.48*r*cos(a),h,scale*r*sin(a))],0xecebe0 if h>51 else (0x61757a if h>32 else 0x425f5e))
                    if j and h!=0: face(i-5,i-4,i,i-1)
    with part('court',0,0,3.5): paving(28,25,0x968f7d)
    with part('entry',0,0,19): paving(6,6,stone)
    with part('mid',-44,8,6): paving(20,22,0x9a9481)
    with part('peak',-80,15,-5.5): paving(20,21,0x938e79)
    with part('platform',88,4,-16.5): paving(28,25,0xbd885d)
    with part('forecourt',141,5,3.5): paving(27,25,0xb1a286)
    with part('ascent',-24,0,13): steps(10,-10,0,0,0,7.988,50)
    with part('pass',-62,8,5): steps(8,-8,5,-6,0,7,40)
    with part('path',unit=.01):
        for i in range(14,129):
            z = 12.64+1.13*sin(i*.18)
            if 30<=i<58: z-=3.2*sin((i-30)*pi/28)
            for j in (-1,0,1):
                h=ground(i,z+j)
                q=ground(i+1,z+j)
                h,q=h+(j+1)*.008,q+(j+1)*.008  # 三行石板相叠的地方错开高低
                zz=z+j*.83+rand(-.09,.09)
                sheet([(i,h,zz-.39),(i,h,zz+.39),(i+.98,q,zz+.39),(i+.98,q,zz-.39)],pick([0xbbad8c,0xc7b592,stone]))
        for i in range(-4,12):
            for x in range(86,90):
                h=ground(x,i)+.024
                top=ground(x,i-1)+.024
                sheet([(x,top,i-1),(x,h,i-.01),(x+.98,h,i-.01),(x+.98,top,i-1)],sand)
    # Close trees are independent so the camera can see past a trunk.
    for j,(x,z,h,c) in enumerate([
        (-12,-8,11,'gold'), (12,-8,10,'maple'),(-13,5,9,'pine'),(13,1,10,'pine'),
        (-12,17,7,'maple'),(12,17,9,'gold'),(-29,9,11,'pine'),(-17,8,9,'pine'),
        (-35,-4,11,'maple'),(-54,0,10,'pine'),(-72,-15,9,'pine'),(-88,-14,10,'gold'),
        (41,-2,10,'fig'),(32,-8,8,'fig'),(57,7,9,'fig'),(56,-7,12,'fig'),
        (38,18,9,'fig'),(52,17,9,'fig'),(23,7,8,'gold'),(68,4,8,'fig'),
        (76,-28,8,'fig'),(99,-26,7,'gold')]):
        with part('tree'+str(j),x,ground(x,z)-.19,z): tree(h,c)
    for a in range(-110,114,28):
        with part('forest'+str(a),a,0,0,unit=.005):
            for i in range(18):
                x=a+rand(0,28)
                z=rand(-47,-26) if i<12 else rand(24,42)
                if x>48 and z>0: continue
                h=terrain(x,z)
                with at(x-a,h-.49,z,rand(.52,1.45)):
                    pole(0,0,0,.17,6,wood,6)
                    for j in range(4):
                        pole(0,2+j*1.36,0,2.36-j*.46,2.96,pick([0x305343,0x3a6046,0x537147]),7,.07)
    for a in range(-104,165,22):
        with part('scrub'+str(a),a,0,0,unit=.005):
            for i in range(820 if a>50 else 380):
                x,z=a+rand(0,22),rand(-34,27)
                h=terrain(x,z)
                if h<-.32 or (x<58 and -9<z<16 and (abs(x)<14 or -90<x<-34 or abs(x-44)<14)): continue
                if (-91<x<-34 and z<17) or (74<x<102 and z<10) or (128<x<155 and z<17) or abs(z-12.6-1.13*sin(x*.18))<1.62: continue
                if -70<x<-54 and abs(z-(10+(x+54)*11/16))<2.5: continue
                for j in range(6):
                    blade(x-a+rand(-.18,.18),h-.037,z+rand(-.14,.14),rand(.17,.49),.045,pick([0x6e8338,0x8d983e,0xc1b55c]))
                if i%4==0:
                    sheet([(x-a-.076,h+.22,z),(x-a+.076,h+.21,z),(x-a,h+.35,z+.1)],pick([chalk,0xffb436,0xe98963]))
                if i%23==0 and (z<5 or z>21):
                    ball(x-a,h-.12,z,rand(.36,1.36),rand(.28,1.24),.78,pick([stone,0x7e785e,0x626555]),6)
    with part('leaves'):
        for i in range(320):
            s=pick([-1,1])
            x,z=s*rand(1,14),rand(-9,16)
            if abs(x)<5 and i%3: continue
            with at(x,.018,z,rand(.036,.107),rand(0,tau)):
                sheet([(-.6,0,0),(0,.07,1),(1,0,0),(0,.09,-1)],pick([0xcb8131,0xc49139,0xa3471f]))

def pilgrim():
    region('07  行者 · 动作部件')
    # Local origins are the hip, shoulder and neck pivots used by the player.
    with part('robe',0,.83,14):
        lathe(0,0,0,[(-.18,.24),(.05,.184),(.21,.185),(.48,.249),(.54,.2),(.58,.114)],cloth,16,.74)
        lathe(0,.05,0,[(0,.19),(.088,.202)],lacquer,16,.77)
        for s in (-1,1):
            rod((.11*s,.57,0),(-.07*s,.28,.162),.043,hem,.011)
        for j in range(21):
            a=j*pi/20
            ball(.17*cos(a),.51-.28*sin(a),.04+.144*sin(a),.022,.023,.022,wood,6)
        for i in range(5):
            rod((.22,.48-.036*i,.04),(-.19,.22-.02*i,.10),.022,cloth,.01)
        rod((.18,.53,-.067),(-.17,.12,-.096),.07,hem,.049)
        rod((.214,.49,-.069),(-.153,.095,-.118),.085,cloth,.049)
    with part('wrap',0,.83,16):
        # Unadorned folded drape for the Indian scenes. No prayer beads.
        lathe(0,0,0,[(-.21,.249),(.08,.214),(.22,.203),(.45,.25),(.54,.21),(.59,.11)],cloth,16,.73)
        for side in (-1,1):
            for i in range(4):
                rod((.14,.54-.031*i,.117*side),(-.18,.24-.032*i,.091*side),.027,cloth,.017)
        pole(0,-.117,0,.226,.064,cloth)
    for name in ['head','headFar']:
        with part(name,0,1.41,14,.0001):
            pole(0,-.034,0,.078,.144,skin,16)
            portrait(.191,.14,.17,.14,skin,far=name=='headFar')
    for side in (-1,1):
        with part('arm'+str(side),side*.211,1.31,14):
            lathe(0,0,0,[(-.535,.098),(-.4,.116),(-.25,.109),(-.045,.098),(.038,.066)],cloth,12)
            pole(0,-.527,0,.106,.04,hem)
            ball(0,-.59,.012,.049,.099,.045,skin)
        with part('leg'+str(side),side*.103,.83,14):
            lathe(0,0,0,[(-.65,.14),(-.61,.15),(-.43,.136),(-.27,.126),(0,.112)],cloth,12,1.33)
            pole(0,-.773,0,.075,.19,wood)
            ball(0,-.763,.044,.094,.067,.164,black)
            ball(0,-.799,.044,.094,.022,.169,oak)
    with part('sit',0,.174,14):
        ball(0,.02,.06,.416,.179,.36,cloth,16)
        pole(0,-.17,0,.425,.085,brass,24)

def finish():
    # Small index followed by interleaved positions/colour and triangle indices.
    header=json.dumps(sections,separators=(',',':')).encode()
    file=root/'art/jingshan.bin'
    file.write_bytes(struct.pack('<I',len(header))+header+body)
    print(len(sections),'parts,',sum(a[-1] for a in sections)//3,'triangles,',file.stat().st_size,'bytes',flush=True)
    scene.world = bpy.data.worlds.new('Morning')
    scene.world.color=(.34,.42,.52)
    region('08  游览镜头')
    for stop in data['stops']:
        name=stop['key']
        cam=bpy.data.objects.new(name+' view',bpy.data.cameras.new(name))
        col.objects.link(cam)
        cam.data.sensor_fit='VERTICAL'
        cam.data.angle_y=55*pi/180
        x,z=stop['x'],stop['z']
        yaw=stop['yaw']
        dist=stop.get('dist',6.6)
        pitch=.065 if 'dist' in stop else .155
        center=ground(x,z)+2.12+max(0,dist-6.6)*.29
        arm=dist*cos(pitch)
        cam.location=(x+arm*sin(yaw),-z-arm*cos(yaw),center+dist*sin(pitch))
        cam.rotation_euler=(Vector((x,-z,center))-cam.location).to_track_quat('-Z','Y').to_euler()
        if name=='home':
            scene.camera=cam
            # Stay inside the gate. In the web viewer the gate can fade away.
            cam.location=(0,-15.69,2.91)
    sun=bpy.data.objects.new('Sun',bpy.data.lights.new('Sun','SUN'))
    sun.data.energy=3.5
    sun.rotation_euler=(.48,-.75,.09)
    col.objects.link(sun)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active
                v.overlay.show_overlays=False
                v.shading.color_type='MATERIAL'
                v.shading.show_cavity=True
                v.region_3d.view_perspective='CAMERA'
    bpy.data.objects['headFar'].hide_set(True)
    bpy.data.objects['headFar'].hide_render=True
    bpy.data.objects['wrap'].hide_set(True)
    bpy.data.objects['wrap'].hide_render=True
    bpy.data.objects['sit'].hide_set(True)
    bpy.data.objects['sit'].hide_render=True
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/Jingshan.blend'),compress=True)

if __name__ == '__main__':
    if '--sutra-only' not in sys.argv:
        build_temples()
        landscape()
        pilgrim()
        finish()
    if '--sutra' in sys.argv:
        import runpy
        runpy.run_path(str(root/'scripts/sutra.py'), init_globals=globals())
