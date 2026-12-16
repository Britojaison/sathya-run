"""Repaint the saved bus derivative and export its textured GLB. Run with Blender."""
import bpy, math
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'assets-source/bus'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(OUT/'bus-unpainted.glb'))
bus=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bpy.context.view_layer.objects.active=bus;bus.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)

# Clean non-overlapping UV unwrap so baked stripes never bleed across faces.
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(85), island_margin=0.002)
bpy.ops.object.mode_set(mode='OBJECT')

mesh=bus.data
def material(name,color,rough=.75,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 return m

# Palette tuned to the BMTC reference photo (clean ivory, cobalt blue, dark charcoal frames, amber/red tail lights).
palette=[
 ('Ivory',(.78,.79,.77),.75,0),
 ('Blue',(.018,.13,.38),.48,.10),
 ('Rubber',(.018,.020,.022),.92,0),
 ('Window glass',(.040,.068,.088),.22,.22),
 ('Frame',(.022,.025,.028),.58,.18),
 ('Rail',(.30,.32,.31),.42,.65),
 ('Yellow',(.82,.48,.015),.45,.12),
 ('Wheel hub',(.13,.12,.10),.70,.30),
 ('Tail red',(.62,.010,.014),.28,.12),
 ('Amber',(.92,.28,.010),.32,0),
]
mesh.materials.clear()
for name,col,rough,metal in palette:mesh.materials.append(material(name,col,rough,metal))

# Continuous paint masks keep stripe boundaries smooth across large mesh faces.
paint=mesh.materials[0]
nodes=paint.node_tree.nodes;links=paint.node_tree.links
geometry=nodes.new('ShaderNodeNewGeometry')
split=nodes.new('ShaderNodeSeparateXYZ');links.new(geometry.outputs['Position'],split.inputs[0])
X,Y,Z=[split.outputs[k] for k in ['X','Y','Z']]
def calc(op,a,b=0):
 n=nodes.new('ShaderNodeMath');n.operation=op
 for socket,value in zip(n.inputs,[a,b]):
  if isinstance(value,(int,float)):socket.default_value=value
  else:links.new(value,socket)
 return n.outputs[0]
def band(v,a,b):return calc('MULTIPLY',calc('GREATER_THAN',v,a),calc('LESS_THAN',v,b))
def both(a,b):return calc('MULTIPLY',a,b)
absY=calc('ABSOLUTE',Y)
surfaceColor=palette[0][1]+(1,)
roughness=.75
def coat(mask,idx):
 global surfaceColor,roughness
 n=nodes.new('ShaderNodeMixRGB');links.new(mask,n.inputs[0])
 if isinstance(surfaceColor,tuple):n.inputs[1].default_value=surfaceColor
 else:links.new(surfaceColor,n.inputs[1])
 n.inputs[2].default_value=palette[idx][1]+(1,)
 surfaceColor=n.outputs[0]
 r=nodes.new('ShaderNodeMixRGB');links.new(mask,r.inputs[0])
 if isinstance(roughness,float):r.inputs[1].default_value=(roughness,roughness,roughness,1)
 else:links.new(roughness,r.inputs[1])
 v=palette[idx][2];r.inputs[2].default_value=(v,v,v,1)
 roughness=r.outputs[0]

# Side & roof livery
coat(calc('LESS_THAN',Z,.87),1)
coat(band(Z,1.59,2.78),4)
coat(band(Z,2.01,2.67),3)
coat(both(calc('LESS_THAN',absY,1.43),band(Z,.45,2.75)),4)
for low,high in [(-4.36,-3.39),(.63,1.53)]:
 coat(both(band(X,low,high),band(Z,.22,2.48)),4)
# Crisp thin yellow/gold pinstripe right below the window line
coat(both(both(calc('GREATER_THAN',absY,1.50),calc('LESS_THAN',X,4.68)),band(Z,1.50,1.56)),6)
# Window guard rails
for low,high in [(1.67,1.70),(1.82,1.85)]:
 coat(both(calc('GREATER_THAN',absY,1.64),band(Z,low,high)),5)
# Wheels (tyres + hubs)
for axle in [-2.28,2.65]:
 dx=calc('SUBTRACT',X,axle);dz=calc('SUBTRACT',Z,.51)
 radius=calc('SQRT',calc('ADD',both(dx,dx),both(dz,dz)))
 coat(both(calc('LESS_THAN',radius,.60),calc('GREATER_THAN',absY,1.34)),2)
 coat(both(calc('LESS_THAN',radius,.30),calc('GREATER_THAN',absY,1.34)),7)

# Rear panel: white/ivory upper body, blue bumper, dark window frame, destination board & tail lights
rear=calc('GREATER_THAN',X,4.55)
coat(both(rear,band(Z,.68,1.82)),0)
coat(both(rear,band(Z,0,.68)),1)
coat(both(rear,band(Z,1.82,2.80)),4)
coat(both(rear,both(band(Z,1.92,2.64),calc('LESS_THAN',absY,1.52))),3)
coat(both(rear,both(band(Z,2.78,3.06),calc('LESS_THAN',absY,1.15))),4)
for lo,hi,idx in [(.68,1.38,4),(1.16,1.32,9),(.97,1.13,8),(.82,.95,0),(.70,.80,8)]:
 coat(both(rear,both(both(calc('GREATER_THAN',absY,1.48),calc('LESS_THAN',absY,1.88)),band(Z,lo,hi))),idx)

for face in mesh.polygons:face.material_index=0
# Keep only the single baked material slot on the bus body so no unused slot interferes with baking.
while len(mesh.materials) > 1:
 mesh.materials.pop(index=1)

# Subtle realistic weathering & road dust near the bottom skirt
for mat in [paint]:
 nodes=mat.node_tree.nodes;links=mat.node_tree.links;bs=nodes.get('Principled BSDF')
 tex=nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=180;tex.inputs['Detail'].default_value=3
 coords=nodes.new('ShaderNodeTexCoord');links.new(coords.outputs['Object'],tex.inputs['Vector'])
 ramp=nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.35;ramp.color_ramp.elements[0].color=(.55,.52,.48,1)
 ramp.color_ramp.elements[1].position=.70;ramp.color_ramp.elements[1].color=(1,1,1,1);links.new(tex.outputs['Fac'],ramp.inputs[0])
 mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.12;links.new(surfaceColor,mix.inputs[1])
 links.new(ramp.outputs[0],mix.inputs[2])
 dirt=nodes.new('ShaderNodeMapRange');links.new(Z,dirt.inputs['Value'])
 dirt.inputs['From Min'].default_value=.05;dirt.inputs['From Max'].default_value=.70
 dirt.inputs['To Min'].default_value=.18;dirt.inputs['To Max'].default_value=0;dirt.clamp=True
 stain=nodes.new('ShaderNodeMixRGB');stain.blend_type='MIX'
 links.new(dirt.outputs[0],stain.inputs[0]);links.new(mix.outputs[0],stain.inputs[1]);stain.inputs[2].default_value=(.16,.13,.09,1)

scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=8
bpy.ops.object.select_all(action='DESELECT');bus.select_set(True);bpy.context.view_layer.objects.active=bus
scene.render.bake.margin=4
nodes=paint.node_tree.nodes;links=paint.node_tree.links
bs=nodes.get('Principled BSDF');outNode=nodes.get('Material Output')
emission=nodes.new('ShaderNodeEmission')

# 1. Bake Base Color via Emission (exact unlit color, no circular dependency)
image=bpy.data.images.new('BMTC painted colour',width=2048,height=2048,alpha=False)
colorTex=nodes.new('ShaderNodeTexImage');colorTex.image=image;nodes.active=colorTex
links.new(stain.outputs[0],emission.inputs['Color'])
links.new(emission.outputs[0],outNode.inputs['Surface'])
bpy.ops.object.bake(type='EMIT')
image.filepath_raw=str(OUT/'bus-basecolor.png');image.file_format='PNG';image.save();image.pack()

# 2. Bake Roughness via Emission into a separate Non-Color map
roughImage=bpy.data.images.new('BMTC roughness',width=1024,height=1024,alpha=False)
roughImage.colorspace_settings.name='Non-Color'
roughTex=nodes.new('ShaderNodeTexImage');roughTex.image=roughImage;nodes.active=roughTex
links.new(roughness,emission.inputs['Color'])
bpy.ops.object.bake(type='EMIT')
roughImage.filepath_raw=str(OUT/'bus-roughness.png');roughImage.file_format='PNG';roughImage.save();image.pack();roughImage.pack()

# 3. Reconnect Principled BSDF to the two baked textures
links.new(bs.outputs[0],outNode.inputs['Surface'])
links.new(colorTex.outputs['Color'],bs.inputs['Base Color'])
links.new(roughTex.outputs['Color'],bs.inputs['Roughness'])

# Readable livery and rear registration on gently offset surface decals.
ink=material('BMTC navy',(.008,.060,.16),.65)
plate=material('Registration yellow',(.92,.56,.010),.55)
white=material('Route text',(.78,.80,.74),.7)
def text(body,loc,size,rotation,mat):
 curve=bpy.data.curves.new(body,'FONT');curve.body=body;curve.size=size;curve.align_x='CENTER';curve.align_y='CENTER';curve.resolution_u=3
 ob=bpy.data.objects.new(body,curve);bpy.context.collection.objects.link(ob);ob.location=loc;ob.rotation_euler=rotation;ob.data.materials.append(mat);return ob
for side in [-1,1]:
 angle=math.pi/2 if side==-1 else -math.pi/2
 rot=(angle,0,0 if side==-1 else math.pi)
 text('BMTC',(-1.90,side*1.85,1.30),.25,rot,ink)
 text('BENGALURU',(3.02,side*1.89,1.39),.115,rot,ink)
 text('METROPOLITAN',(3.02,side*1.89,1.25),.092,rot,ink)
 text('TRANSPORT CORPORATION',(3.02,side*1.89,1.13),.076,rot,ink)
 bpy.ops.mesh.primitive_cube_add(size=1,location=(4.32,side*1.88,1.42));p=bpy.context.object;p.scale=(.48,.02,.24);p.data.materials.append(plate)
 text('KA-57',(4.32,side*1.90,1.47),.078,rot,ink)
 text('F-2489',(4.32,side*1.90,1.37),.078,rot,ink)
text('BMTC',(5.015,0,1.30),.28,(math.pi/2,0,math.pi/2),ink)
text('JAYANAGAR',(4.94,0,2.88),.17,(math.pi/2,0,math.pi/2),white)
bpy.ops.mesh.primitive_cube_add(size=1,location=(5.015,0,.39));ob=bpy.context.object;ob.name='Rear registration';ob.scale=(.025,.79,.27);ob.data.materials.append(plate)
text('KA-57',(5.034,0,.44),.105,(math.pi/2,0,math.pi/2),ink)
text('F-2489',(5.034,0,.33),.105,(math.pi/2,0,math.pi/2),ink)

# Thin yellow door handrails follow the existing entry geometry.
railMat=material('Handrail yellow',palette[6][1],.45,.12)
for x in [-4.12,1.25]:
 for side in [-1,1]:
  bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=.025,depth=1.26,location=(x,side*1.72,1.0))
  bpy.context.object.data.materials.append(railMat)

# Convert livery labels to mesh so they survive GLB export.
for ob in list(scene.objects):
 if ob.type=='FONT':
  bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')

bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'bus-painted.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/assets/shops/bus.glb'),export_format='GLB',export_apply=True)

scene.world.color=(.32,.32,.32)
bpy.ops.object.light_add(type='AREA',location=(0,-8,13));bpy.context.object.data.energy=1900;bpy.context.object.data.size=9
bpy.ops.object.light_add(type='AREA',location=(9,5,8));bpy.context.object.data.energy=1300;bpy.context.object.data.size=8
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=13
cam.location=(13,-17,8);cam.rotation_euler=(Vector((0,0,1.5))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x=1200;scene.render.resolution_y=650;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'bus-preview.png')
scene.cycles.samples=24;bpy.ops.render.render(write_still=True)
