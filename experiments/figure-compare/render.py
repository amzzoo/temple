# 三版同一灯光、同一镜头：blender -b -P render.py -- <文件夹> <名字...>
import bpy, sys, math
from mathutils import Vector
d, *names = sys.argv[sys.argv.index('--')+1:]
VIEWS = {'front':(0,0),'q':(35,0),'side':(90,0),'back':(180,0),'face':(12,1)}
for n in names:
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=f'{d}/{n}.glb')
    ms=[o for o in sc.objects if o.type=='MESH']; bpy.context.view_layer.update()
    P=[o.matrix_world@v.co for o in ms for v in o.data.vertices]
    lo=Vector([min(p[i] for p in P) for i in range(3)]); hi=Vector([max(p[i] for p in P) for i in range(3)])
    tris=sum(len(p.vertices)-2 for o in ms for p in o.data.polygons)
    print('MODEL',n,'tris',tris,'verts',len(P),'lo',[round(x,3) for x in lo],'hi',[round(x,3) for x in hi],'mats',len({s.material.name for o in ms for s in o.material_slots if s.material}))
    root=bpy.data.objects.new('r',None); sc.collection.objects.link(root); h=hi.z-lo.z
    for o in [o for o in sc.objects if o.parent is None and o is not root]: o.parent=root
    root.scale=(1/h,)*3; root.location=(0,0,-lo.z/h)
    for m in bpy.data.materials:
        b=m.node_tree and next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
        if b: # 质感统一，只比形和颜色
            for k,v in (('Metallic',0),('Roughness',.8)):
                for l in list(b.inputs[k].links): m.node_tree.links.remove(l)
                b.inputs[k].default_value=v
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.68,.74,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75
    for e,rot in ((2.6,(50,0,30)),(.8,(60,0,-70))):
        l=bpy.data.lights.new('s','SUN'); l.energy=e; l.angle=.1; o=bpy.data.objects.new('s',l); o.rotation_euler=[math.radians(a) for a in rot]; sc.collection.objects.link(o)
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; cam=bpy.data.objects.new('c',c); sc.collection.objects.link(cam); sc.camera=cam
    sc.render.engine='BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples=32; sc.view_settings.view_transform='Standard'
    sc.render.resolution_x=440; sc.render.resolution_y=760
    for v,(yaw,face) in VIEWS.items():
        a=math.radians(yaw+(90 if n=='tripo' else 0)); t=Vector((0,0,.885 if face else .5)); c.ortho_scale=.33 if face else 1.12
        cam.location=t+Vector((math.sin(a)*5,-math.cos(a)*5,.25)); cam.rotation_euler=(t-cam.location).to_track_quat('-Z','Y').to_euler()
        sc.render.filepath=f'{d}/{n}-{v}.png'; bpy.ops.render.render(write_still=True)
