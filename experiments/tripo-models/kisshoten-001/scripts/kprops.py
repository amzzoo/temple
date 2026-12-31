"""blender -b -P kprops.py -- <out>: halo, wish jewel and lotus seat for Kisshoten, sizes measured on C-488 (unit = the raw model: crown to waves .98)."""
import bpy,bmesh,sys,os,math,numpy as np
out=os.path.abspath(sys.argv[sys.argv.index('--')+1]);os.makedirs(out,exist_ok=True);bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(n,c,me,ro,img=None):
    m=bpy.data.materials.new(n);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*[(x/255)**2.2 for x in c],1);p.inputs['Metallic'].default_value=me;p.inputs['Roughness'].default_value=ro
    if img: t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=img;m.node_tree.links.new(t.outputs[0],p.inputs['Base Color'])
    return m
Z=256;yy,xx=np.mgrid[0:Z,0:Z]/255.                                                       # painted petal: three colours side by side, bands from edge to heart like the seat of the statue
def petal(pal):
    a=np.zeros((Z,Z,4),np.float32);a[...,3]=1;u=abs(xx*2-1);w=np.sqrt(np.clip(1-((yy-.35)/.65)**2,0,1))*(yy>.35)+np.clip(.72+.28*np.sin(np.clip(yy/.35,0,1)*np.pi/2),0,1)*(yy<=.35);r=np.maximum(u/np.maximum(w,.02),yy**3);a[...,:3]=np.array(pal[-1])/255
    for lim,c in zip((.93,.86,.72,.56,.40),pal): a[r>lim,:3]=np.where((a[r>lim,:3]==np.array(pal[-1],np.float32)/255).all(-1,keepdims=True),np.array(c)/255,a[r>lim,:3])
    q=np.hypot((xx-.5)*1.0,(yy-.30));an=np.arctan2(yy-.30,xx-.5);fl=.11+.05*np.abs(np.cos(2.5*an));a[q<fl,:3]=np.array((206,70,52))/255;a[(q<fl)&(q>fl-.025),:3]=np.array((244,226,196))/255;a[q<.045,:3]=np.array((232,180,80))/255;return a
B=petal([(226,176,84),(240,236,224),(150,196,220),(64,132,190),(30,74,140),(22,50,100)]);G=petal([(226,176,84),(240,236,224),(150,208,168),(60,152,108),(26,104,78),(16,66,56)])
at=bpy.data.images.new('petals',Z*2,Z);at.pixels=np.concatenate([B,G],1).ravel().tolist();at.filepath_raw=os.path.join(out,'petals.png');at.file_format='PNG';at.save()
gold=mat('gold',(232,178,74),.9,.35);pearl=mat('jewel',(246,240,226),0,.12);pt=mat('petals',(255,255,255),0,.5,at);grn=mat('seat',(70,140,112),0,.7);drk=mat('lacquer',(48,30,32),0,.35)
def obj(n,V,F,mi,ms,UV=None):
    me=bpy.data.meshes.new(n);me.from_pydata(V,[],F);[me.materials.append(m) for m in ms];me.polygons.foreach_set('material_index',mi);l=me.uv_layers.new(name='uv')
    if UV: l.data.foreach_set('uv',np.array([UV[i] for f in F for i in f],np.float32).ravel())
    b=bmesh.new();b.from_mesh(me);b.to_mesh(me);b.free();me.shade_smooth();me.set_sharp_from_angle(angle=1.3 if n=='seat' else .7);o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o);me.calc_loop_triangles();print('INFO',n,len(me.loop_triangles));return o
def lathe(P,n,V,F,mi,k):
    b=len(V);[V.append((r*math.cos(2*math.pi*j/n),r*math.sin(2*math.pi*j/n),z)) for r,z in P for j in range(n)]
    for i in range(len(P)-1):
        for j in range(n): F.append((b+i*n+j,b+i*n+(j+1)%n,b+(i+1)*n+(j+1)%n,b+(i+1)*n+j));mi.append(k)
for nh,name in((56,'halo'),(30,'halo-lo')):
    V,F,mi=[],[],[];n=nh
    for i in range(n):
        t=2*math.pi*i/n
        for r,x in(((.1325,0),(.1290,.0028),(.1255,0),(.1290,-.0028)) if nh>40 else ((.1328,.0022),(.1252,.0022),(.1290,-.0036))): V.append((x,r*math.sin(t),r*math.cos(t)))
    k_=len(V)//n
    for i in range(n):
        for j in range(k_): F.append((i*k_+j,i*k_+(j+1)%k_,((i+1)%n)*k_+(j+1)%k_,((i+1)%n)*k_+j));mi.append(0)
    H=obj(name,V,F,mi,[gold])
V,F,mi=[],[],[];lathe([(.0002,-.0190),(.0165,-.0100),(.0195,0),(.0130,.0150),(.0002,.0246)],8,V,F,mi,0);obj('jewel-lo',V,F,mi,[pearl])
V,F,mi,UV=[],[],[],[]                                                                        # plain seat for far away: three painted rings
lathe([(.0002,0),(.205,0)],14,V,F,mi,1);lathe([(.120,-.083),(.158,-.100),(.170,-.128)],12,V,F,mi,2);UV=[(0,0)]*len(V)
for tier,(r0,z0,r1,z1) in enumerate(((.196,-.030,.256,.008),(.170,-.054,.250,-.022),(.130,-.085,.232,-.055))):
    for i in range(14):
        b=len(V);V+=[(r*math.cos(2*math.pi*(i+o+tier*.5)/14),r*math.sin(2*math.pi*(i+o+tier*.5)/14),z) for r,z,o in((r0,z0,0),(r0,z0,1),(r1,z1,1),(r1,z1,0))];s=.5 if tier==1 else 0;UV+=[(s+.02,.1),(s+.48,.1),(s+.48,.62),(s+.02,.62)];F.append((b,b+1,b+2,b+3));mi.append(0)
obj('seat-lo',V,F,mi,[pt,grn,drk],UV)
V,F,mi=[],[],[];lathe([(.0002,-.0190),(.0095,-.0170),(.0165,-.0100),(.0195,0),(.0172,.0098),(.0112,.0168),(.0040,.0212),(.0002,.0246)],16,V,F,mi,0);J=obj('jewel',V,F,mi,[pearl])
V,F,mi,UV=[],[],[],[];lathe([(.0002,0),(.205,0),(.212,-.004),(.200,-.012),(.135,-.075),(.120,-.085)],36,V,F,mi,1);lathe([(.120,-.083),(.150,-.092),(.158,-.098),(.158,-.112),(.170,-.114),(.170,-.128)],36,V,F,mi,2);UV=[(0,0)]*len(V)
for tier,(r0,z0,r1,z1,off) in enumerate(((.185,-.016,.262,.014,0),(.158,-.040,.256,-.018,.5),(.130,-.066,.238,-.052,0))):
    for i in range(14):
        a0=2*math.pi*(i+off)/14;hw=math.pi/14*1.04;b=len(V);nu,nv=5,4
        for q in range(nv+1):
            s=q/nv;wd=(.80+.35*math.sin(min(s/.45,1)*math.pi/2)) if s<.45 else 1.15*math.sqrt(max(0,1-((s-.45)/.55)**2.4));r=r0+(r1-r0)*s**.85;zc=z0+(z1-z0)*s**2.1-.012*math.sin(math.pi*s)
            for p in range(nu):
                u=p/(nu-1)*2-1;t=a0+u*hw*wd;V.append(((r-.010*u*u)*math.cos(t),(r-.010*u*u)*math.sin(t),zc+.010*u*u*(1-s*.5)));UV.append(((.5+.48*u*max(wd/1.15,.04))/2+(.5 if (tier==1) else 0),max(.01,min(.985,s))))
        for q in range(nv):
            for p in range(nu-1): k=b+q*nu+p;F.append((k,k+nu,k+nu+1,k+1));mi.append(0)
L=obj('seat',V,F,mi,[pt,grn,drk],UV);pt.use_backface_culling=False
for o in list(bpy.data.objects): bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.export_scene.gltf(filepath=os.path.join(out,o.name+'.glb'),export_format='GLB',use_selection=True,export_animations=False)
