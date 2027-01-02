import bpy,sys,time,math
eng,pct,spp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
bpy.ops.mesh.primitive_plane_add(size=60)
for i in range(40):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((i%8)*2-8,(i//8)*3-4,.5)); 
    b=bpy.context.object; b.modifiers.new('b','BEVEL').segments=4
    m=bpy.data.materials.new('m'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(i/40,.3,.5,1); b.data.materials.append(m)
for i in range(6):
    bpy.ops.object.light_add(type='POINT',location=(i*3-8,2,2)); bpy.context.object.data.energy=100
bpy.ops.object.light_add(type='SUN',rotation=(.7,.3,0)); bpy.context.object.data.energy=1
bpy.ops.object.camera_add(location=(0,-16,5),rotation=(1.35,0,0)); s.camera=bpy.context.object
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.04,.1,1)
s.render.resolution_x=1080;s.render.resolution_y=1920;s.render.resolution_percentage=pct
s.render.engine=eng
if eng=='CYCLES':
    c=s.cycles;c.samples=spp;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.max_bounces=3;c.diffuse_bounces=1;c.glossy_bounces=1;s.render.use_persistent_data=True;c.device='CPU'
    c.denoising_prefilter='FAST'; c.denoising_quality='FAST'
else: s.eevee.taa_render_samples=spp
for f in (1,2):
    s.frame_set(f); s.render.filepath=f'/home/user/BiyaheTa-Bai/films/fruitcake-war/out/b_{eng}_{pct}_{spp}.png'; t=time.time(); bpy.ops.render.render(write_still=True); print('TIME',eng,pct,spp,f,round(time.time()-t,1),flush=True)
