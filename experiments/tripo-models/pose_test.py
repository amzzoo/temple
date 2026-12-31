"""blender -b --factory-startup --python pose.py -- <fbx> <texture folder> <out folder> <whisk|clasp>
Pose test for a Tripo model rigged with the mixamo spec; CPU render, no browser."""
import bpy,sys,math,pathlib
from mathutils import Matrix,Vector
fbx,texd,out,mode=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=fbx)
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');ms=[o for o in bpy.data.objects if o.type=='MESH']
bpy.context.view_layer.update()
P={b.name.split(':')[-1]:b for b in arm.pose.bones}
W=lambda n:arm.matrix_world@P[n].head
pts=[m.matrix_world@Vector(c) for m in ms for c in m.bound_box]
print('bones',len(P),'faces',[len(m.data.polygons) for m in ms],'box',[round(min(p[i] for p in pts),2) for i in range(3)],[round(max(p[i] for p in pts),2) for i in range(3)])
up=Vector((0,0,1));left=(W('LeftHand')-W('RightHand')).normalized();fwd=left.cross(up).normalized()
print('left',left[:],'fwd',fwd[:],{n:[round(x,2) for x in W(n)] for n in('Hips','Head','LeftHand','RightHand','LeftFoot')})
def aim(n,d,child):
    bpy.context.view_layer.update();b=P[n];cur=(W(child)-W(n)).normalized();q=cur.rotation_difference(d.normalized()).to_matrix().to_4x4()
    M=arm.matrix_world@b.matrix;h=M.translation.copy();b.matrix=arm.matrix_world.inverted()@(Matrix.Translation(h)@q@Matrix.Translation(-h)@M);bpy.context.view_layer.update()
def twist(n,ang,axis):
    b=P[n];M=arm.matrix_world@b.matrix;h=M.translation.copy();b.matrix=arm.matrix_world.inverted()@(Matrix.Translation(h)@Matrix.Rotation(math.radians(ang),4,axis)@Matrix.Translation(-h)@M);bpy.context.view_layer.update()
if mode=='whisk':
    aim('RightArm',-up-left*.28+fwd*.12,'RightForeArm');aim('RightForeArm',up*.75+left*.45+fwd*.75,'RightHand')
    aim('LeftArm',-up+left*.28+fwd*.12,'LeftForeArm');aim('LeftForeArm',up*.15-left*.65+fwd*.8,'LeftHand')
    for f in('Index','Middle','Ring','Pinky'):
        for k,a in((1,55),(2,60),(3,35)):
            hand=(W('RightHandMiddle1')-W('RightHand')).normalized();side=(W('RightHandIndex1')-W('RightHandPinky1')).normalized();twist('RightHand%s%d'%(f,k),a,side)
else:
    aim('RightArm',-up-left*.25+fwd*.25,'RightForeArm');aim('RightForeArm',up*.7+left*.8+fwd*.6,'RightHand');aim('LeftArm',-up+left*.25+fwd*.25,'LeftForeArm');aim('LeftForeArm',up*.7-left*.8+fwd*.6,'LeftHand')
tx=next(p for p in pathlib.Path(texd).rglob('*basecolor*'))
for m in ms:
    mt=bpy.data.materials.new('m');mt.use_nodes=True;nt=mt.node_tree;im=nt.nodes.new('ShaderNodeTexImage');im.image=bpy.data.images.load(str(tx.resolve()));b=nt.nodes['Principled BSDF'];nt.links.new(im.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.7;m.data.materials.clear();m.data.materials.append(mt)
H=max(p.z for p in pts)-min(p.z for p in pts);c=Vector(((pts[0].x+pts[6].x)/2,(pts[0].y+pts[6].y)/2,min(p.z for p in pts)))
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=False;s.cycles.device='CPU';s.render.threads_mode='FIXED';s.render.threads=6
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.83,.9,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6;s.view_settings.view_transform='Standard'
l=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN'));l.data.energy=2.4;l.data.angle=.1;s.collection.objects.link(l);l.rotation_euler=(-(fwd+up*1.2-left*.6)).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(cam);s.camera=cam;cam.data.type='ORTHO'
def shot(n,t,sc,d,rx,ry):
    cam.location=t+d.normalized()*H*4;cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=sc;cam.data.clip_end=H*20;s.render.resolution_x=rx;s.render.resolution_y=ry;s.render.filepath=str(pathlib.Path(out).resolve()/n);bpy.ops.render.render(write_still=True)
mid=c+up*H*.5
shot('front.png',mid,H*1.06,fwd,450,900);shot('side.png',mid,H*1.06,fwd-left*.9,450,900);shot('back.png',mid,H*1.06,-fwd+left*.4,450,900);shot('chest.png',c+up*H*.74,H*.42,fwd-left*.25,900,900)
