"""blender -b -P show.py -- <model fbx|glb|blend> <out.jpg-prefix> [clay]: four sides, face, hands, feet; prints sizes."""
import bpy,sys,glob,os,math;from mathutils import Vector as V
A=sys.argv[sys.argv.index('--')+1:];src,out=A[:2];clay='clay' in A
if src.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=os.path.abspath(src))
else:
    bpy.ops.wm.read_factory_settings(use_empty=True);(bpy.ops.import_scene.fbx if src.endswith('.fbx') else bpy.ops.import_scene.gltf)(filepath=os.path.abspath(src))
S=bpy.context.scene;M=[o for o in S.objects if o.type=='MESH'];bpy.context.view_layer.update()
P=[o.matrix_world@v.co for o in M for v in o.data.vertices];lo=V([min(p[i] for p in P) for i in range(3)]);hi=V([max(p[i] for p in P) for i in range(3)])
print('INFO',[(o.name,len(o.data.vertices),len(o.data.polygons),[m.name for m in o.data.materials]) for o in M],'lo',tuple(round(x,3) for x in lo),'hi',tuple(round(x,3) for x in hi));print('INFO images',[(i.name,tuple(i.size)) for i in bpy.data.images])
if clay:
    m=bpy.data.materials.new('clay');m.diffuse_color=(.6,.57,.52,1)
S.render.engine='BLENDER_WORKBENCH';sh=S.display.shading;sh.light='STUDIO';sh.color_type='SINGLE' if clay else 'TEXTURE';sh.single_color=(.62,.6,.56);sh.show_cavity=clay;sh.cavity_type='BOTH';S.display.render_aa='8';S.world=S.world or bpy.data.worlds.new('w');S.view_settings.view_transform='Standard'
c=bpy.data.cameras.new('c');c.type='ORTHO';c.clip_end=100;co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;H=hi.z-lo.z;ctr=(lo+hi)/2
def shot(name,az,at,scale,w,h,el=0):
    d=V((math.cos(math.radians(az))*math.cos(math.radians(el)),math.sin(math.radians(az))*math.cos(math.radians(el)),math.sin(math.radians(el))));co.location=at+d*H*4;co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();c.ortho_scale=scale;S.render.resolution_x=w;S.render.resolution_y=h;S.render.image_settings.file_format='JPEG';S.render.filepath=os.path.abspath(f'{out}_{name}.jpg');bpy.ops.render.render(write_still=True)
for i,az in enumerate((0,90,180,270)): shot(f'a{az}',az,ctr,H*1.04,700,1000)
if 'parts' in A:
    z=lambda f:lo.z+f*H
    shot('face',0,V((0,0,z(.865))),.17*H,800,800);shot('face45',40,V((0,0,z(.865))),.17*H,800,800)
    L=V((.10,.165,z(.765)));R=V((.10,-.085,z(.555)))
    for i,(a,e) in enumerate(((0,10),(60,10),(180,20),(90,70))): shot(f'L{i}',a,L,.13*H,600,600,e)
    for i,(a,e) in enumerate(((0,5),(-60,10),(-90,10),(-20,60))): shot(f'R{i}',a,R,.13*H,600,600,e)
    for i,(a,e) in enumerate(((0,25),(90,25),(180,25),(-90,25))): shot(f'F{i}',a,V((0,0,z(.09))),.36*H,800,600,e)
