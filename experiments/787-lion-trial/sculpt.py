"""Blender 4.5, Y-up asset coordinates. Run in a fresh background session."""
import bpy, bmesh, math, sys, json, struct
from pathlib import Path
from math import sin, cos, pi, sqrt
from mathutils import Matrix, Vector
out=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bm=bmesh.new()
bmesh.ops.create_uvsphere(bm,u_segments=20,v_segments=14,radius=1)
bm.verts.index_update()
unit=[v.co.copy() for v in bm.verts]
faces=[[v.index for v in f.verts] for f in bm.faces]
bm.free()
verts,polys=[],[]
def bulb(x,y,z,rx,ry,rz,tilt=0,roll=0,yaw=0):
    m=Matrix.Translation((x,y,z)) @ Matrix.Rotation(yaw,4,'Y') @ Matrix.Rotation(roll,4,'Z') @ Matrix.Rotation(tilt,4,'X') @ Matrix.Diagonal((rx,ry,rz,1))
    offset=len(verts)
    verts.extend(m@v for v in unit)
    polys.extend([[i+offset for i in f] for f in faces])
def chain(points,r):
    for a,b in zip(points,points[1:]):
        a,b=Vector(a),Vector(b)
        n=math.ceil((b-a).length/(r*.66))
        for i in range(n):
            bulb(*a.lerp(b,i/n),r,r,r)
    bulb(*points[-1],r,r,r)
# Posture first: tucked hindquarters, rising back, broad breast and upright forelegs.
bulb(0,.495,-.104,.265,.208,.408,.23)
bulb(0,.40,-.32,.249,.235,.232)
bulb(0,.544,.145,.298,.296,.30,.34)
bulb(0,.711,.169,.281,.315,.279,.39)
for f in (-1,1):
    bulb(.189*f,.327,-.285,.151,.227,.207,-.46)
    bulb(.20*f,.165,-.28,.104,.105,.187,.49)
    bulb(.207*f,.141,-.151,.114,.068,.191)
    bulb(.19*f,.356,.177,.092,.246,.11,-.14)
    bulb(.191*f,.20,.212,.087,.13,.105)
    bulb(.191*f,.132,.281,.109,.077,.146)
    for i in (-1,0,1):
        bulb(.191*f+i*.057,.125,.399-.013*abs(i),.035,.054,.059)
        bulb(.207*f+i*.056,.12,.015-.012*abs(i),.034,.046,.061)
chain([(0,.57,-.51),(0,.626,-.41),(0,.684,-.31),(0,.728,-.20),(0,.773,-.12)],.038)
# Carved head, brow ledge, rounded ears, upper muzzle and open jaw.
bulb(0,.927,.217,.26,.241,.246,.15)
bulb(0,1.135,.18,.087,.071,.174,-.31)
bulb(0,.919,.414,.097,.105,.14,.28)
bulb(0,.917,.54,.096,.053,.06)
bulb(0,.734,.411,.15,.072,.151,.15)
bulb(0,.766,.472,.112,.039,.081,.12)
for f in (-1,1):
    bulb(f*.153,.851,.332,.10,.136,.139,-.48)
    bulb(f*.082,.882,.479,.097,.07,.103)
    bulb(f*.077,.857,.55,.082,.025,.031)
    bulb(f*.115,.992,.425,.08,.082,.051)
    bulb(f*.116,.988,.472,.039,.04,.039)
    chain([(f*.028,1.026,.459),(f*.093,1.075,.438),(f*.153,1.072,.402),(f*.203,1.022,.346)],.027)
    bulb(f*.248,1.014,.238,.058,.095,.077,.41)
    chain([(f*.267,1.01,.288),(f*.292,1.063,.262),(f*.298,1.025,.208),(f*.285,.961,.216)],.018)
    bulb(f*.119,.822,.526,.017,.036,.020)
    bulb(f*.051,.836,.553,.026,.019,.016)
# Overlapping locks flow from behind the ears to the breast; leave the muzzle free.
for row,(cy,rx,rz,count) in enumerate([(.59,.309,.294,26),(.691,.302,.284,25),(.787,.29,.262,24),(.879,.275,.24,23)]):
    for j in range(count):
        a=2*pi*(j+.5*(row%2))/count
        if row>1 and cos(a)>.65: continue
        x,z=rx*sin(a),.145+rz*cos(a)
        y=cy-.108*cos(a)
        bulb(x,y,z,.043,.102,.04,-.23,yaw=a)
        bulb(x+.016*sin(a),y-.057,z+.016*cos(a),.033,.041,.036,yaw=a)
mesh=bpy.data.meshes.new('sculpt')
mesh.from_pydata(verts,[],polys)
print('Remeshing',len(polys),flush=True)
hi=bpy.data.objects.new('lion',mesh)
bpy.context.collection.objects.link(hi)
bpy.context.view_layer.objects.active=hi;hi.select_set(True)
mesh.remesh_voxel_size=.0055
bpy.ops.object.voxel_remesh()
def apply(o,kind,**values):
    mod=o.modifiers.new(kind,kind)
    for k,v in values.items():setattr(mod,k,v)
    bpy.ops.object.modifier_apply(modifier=mod.name)
apply(hi,'SMOOTH',factor=.64,iterations=5)
# Cut a common bearing plane through all paw pads.
for v in hi.data.vertices:
    if v.co.y < .103:v.co.y=.103
hi.data.update()
apply(hi,'TRIANGULATE')
print('Sculpt triangles',len(hi.data.polygons),flush=True)
for f in hi.data.polygons:f.use_smooth=True
lo=hi.copy();lo.data=hi.data.copy();bpy.context.collection.objects.link(lo)
bpy.context.view_layer.objects.active=lo;lo.select_set(True);hi.select_set(False)
apply(lo,'DECIMATE',ratio=2410/len(lo.data.polygons),use_collapse_triangulate=True)
apply(lo,'TRIANGULATE')
def export(uv=False):
    g=lo.data
    g.calc_loop_triangles()
    uvmap=g.uv_layers.active
    with (out/('lion.bin' if uv else 'draft.bin')).open('wb') as f:
        for tri in g.loop_triangles:
            for i in tri.loops:
                v=g.vertices[g.loops[i].vertex_index]
                f.write(struct.pack('<8f',*v.co,*v.normal,*(uvmap.data[i].uv if uv else (0,0))))
    print('Body triangles',len(g.loop_triangles),flush=True)
if '--draft' in sys.argv:
    export()
    sys.exit(0)
if not lo.data.uv_layers:lo.data.uv_layers.new()
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(64),island_margin=.005)
bpy.ops.object.mode_set(mode='OBJECT')
export(True)
img=bpy.data.images.new('Normals',width=512,height=512,alpha=False)
img.colorspace_settings.name='Non-Color'
mat=bpy.data.materials.new('Stone')
mat.use_nodes=True
lo.data.materials.append(mat)
nodes=mat.node_tree.nodes
node=nodes.new('ShaderNodeTexImage')
node.image=img
nodes.active=node
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=1
hi.select_set(True)
lo.select_set(True)
bpy.context.view_layer.objects.active=lo
bpy.ops.object.bake(type='NORMAL',use_selected_to_active=True,cage_extrusion=.022,max_ray_distance=.055,margin=4,normal_space='TANGENT',use_clear=True)
img.file_format='PNG'
img.filepath_raw=str(out/'normal.png')
img.save()
