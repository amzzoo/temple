import bpy,sys,math,pathlib
import numpy as np
from mathutils import Matrix,Vector
name,d,out,pose=sys.argv[sys.argv.index('--')+1:];d=pathlib.Path(d).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
up=Vector((0,0,1));fwd=Vector((0,-1,0));left=Vector((1,0,0))
for i,lv in enumerate(('near','mid','far')):
    old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(d/f'{name}-{lv}.glb'));new=[o for o in bpy.data.objects if o not in old]
    arm=next((o for o in new if o.type=='ARMATURE'),None)
    if arm and pose=='bow':                                                   # hands joined at the chest, one knee bent: tests shoulder, elbow, knee, foot
        P={b.name.split(':')[-1]:b for b in arm.pose.bones};W=lambda n:arm.matrix_world@P[n].head
        def ap(n,R):
            b=P[n];M=arm.matrix_world@b.matrix;h=M.translation.copy();b.matrix=arm.matrix_world.inverted()@(Matrix.Translation(h)@R@Matrix.Translation(-h)@M);bpy.context.view_layer.update()
        def aim(n,v,c): bpy.context.view_layer.update();ap(n,(W(c)-W(n)).normalized().rotation_difference(v.normalized()).to_matrix().to_4x4())
        for S_,k in(('Left',1),('Right',-1)):
            aim(S_+'Arm',-up+left*k*.35+fwd*.35,S_+'ForeArm');aim(S_+'ForeArm',up*.35-left*k*.62+fwd*.75,S_+'Hand')
        aim('LeftUpLeg',-up+fwd*.25+left*.1,'LeftLeg');aim('LeftFoot',fwd-up*.05+left*.2,'LeftToeBase')
    if arm and pose in('whisk','sleeve'):
        P={b.name.split(':')[-1]:b for b in arm.pose.bones};W=lambda n:arm.matrix_world@P[n].head
        def ap(n,R):
            b=P[n];M=arm.matrix_world@b.matrix;h=M.translation.copy();b.matrix=arm.matrix_world.inverted()@(Matrix.Translation(h)@R@Matrix.Translation(-h)@M);bpy.context.view_layer.update()
        def aim(n,v,c): bpy.context.view_layer.update();ap(n,(W(c)-W(n)).normalized().rotation_difference(v.normalized()).to_matrix().to_4x4())
        aim('RightArm',-up-left*.28+fwd*.12,'RightForeArm');aim('RightForeArm',up*.75+left*.45+fwd*.75,'RightHand');aim('LeftArm',-up+left*.28+fwd*.12,'LeftForeArm');aim('LeftForeArm',up*.15-left*.65+fwd*.8,'LeftHand')
        for f in('Index','Middle','Ring','Pinky'):
            for k,a in((1,55),(2,60),(3,35)): ap('RightHand%s%d'%(f,k),Matrix.Rotation(math.radians(a),4,(W('RightHandIndex1')-W('RightHandPinky1')).normalized()))
    for o in new:
        if o.parent is None: o.location.x+=i*3
s.render.engine='CYCLES';s.cycles.samples=16;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=6
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.83,.9,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6;s.view_settings.view_transform='Standard'
l=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN'));l.data.energy=2.4;l.data.angle=.1;s.collection.objects.link(l);l.rotation_euler=(-(fwd+up*1.2-left*.6)).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(cam);s.camera=cam;cam.data.type='ORTHO';rows=[]
def shot(t,sc,v,rx,ry):
    cam.location=t+v.normalized()*1.4;cam.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=sc;s.render.resolution_x=rx;s.render.resolution_y=ry;f=pathlib.Path(out).resolve().with_suffix('.t.png');s.render.filepath=str(f);bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(str(f));a=np.array(im.pixels[:]).reshape(ry,rx,4);bpy.data.images.remove(im);f.unlink();return a
R=[]
if pose=='round': R=[shot(Vector((0,0,.5)),1.06,v,660,800) for v in(fwd,left,-fwd)]+[shot(Vector((i*3,0,.5)),1.06,-fwd+left*.4,330,800) for i in(1,2)]
elif pose=='feet': R=[shot(Vector((i*3+.12,-.03,.1)),.24,v,440,800) for i in range(3) for v in(fwd-left*.35,-fwd+left*.6)]
elif pose=='sleeve': R=[shot(Vector((i*3+.1,0,.76)),.2,fwd*.6*k+left*.8,440,800) for i in(0,1) for k in(1,-1)]
else:
  for i in range(3): R+=[shot(Vector((i*3,0,.5)),1.06,fwd-left*.35,440,800),shot(Vector((i*3,0,.9)),.24,fwd-left*.35,440,800) if 0 else shot(Vector((i*3,0,.86)),.36,fwd-left*.35,440,800)]
a=np.concatenate(R,1);i=bpy.data.images.new('s',a.shape[1],800);i.pixels=a.ravel().tolist();i.filepath_raw=str(pathlib.Path(out).resolve());i.file_format='PNG';i.save()
