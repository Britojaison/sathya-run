"""Repaint all three auto-rickshaw LOD GLBs to match the Bengaluru auto-rickshaw reference. Run with Blender."""
import bpy, math
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'assets-source/rickshaw'
OUT_DIR = ROOT / 'public/assets'

LODS = [
    ('auto-rickshaw.glb', 2048, 1024),
    ('auto-rickshaw-mid.glb', 1024, 512),
    ('auto-rickshaw-far.glb', 512, 256),
]

def build_shader(mat):
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    bs = nodes.new('ShaderNodeBsdfPrincipled')
    links.new(bs.outputs[0], out.inputs['Surface'])

    geom = nodes.new('ShaderNodeNewGeometry')
    split = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geom.outputs['Position'], split.inputs[0])
    X, Y, Z = split.outputs['X'], split.outputs['Y'], split.outputs['Z']

    def calc(op, a, b=0):
        n = nodes.new('ShaderNodeMath')
        n.operation = op
        for sock, val in zip(n.inputs, [a, b]):
            if isinstance(val, (int, float)):
                sock.default_value = val
            else:
                links.new(val, sock)
        return n.outputs[0]

    def band(v, a, b):
        return calc('MULTIPLY', calc('GREATER_THAN', v, a), calc('LESS_THAN', v, b))

    def both(a, b):
        return calc('MULTIPLY', a, b)

    absX = calc('ABSOLUTE', X)

    # Palette: (RGB, roughness, metallic)
    PAL = {
        'green':  ((0.015, 0.36, 0.12), 0.38, 0.10),
        'yellow': ((0.94,  0.71, 0.02), 0.68, 0.00),
        'orange': ((0.92,  0.44, 0.02), 0.42, 0.05),
        'glass':  ((0.045, 0.075, 0.095), 0.20, 0.22),
        'dark':   ((0.022, 0.024, 0.028), 0.80, 0.05),
        'rubber': ((0.018, 0.020, 0.023), 0.90, 0.00),
        'hub':    ((0.36,  0.38, 0.40), 0.45, 0.45),
        'red':    ((0.68,  0.012, 0.015), 0.28, 0.10),
        'white':  ((0.82,  0.84, 0.82), 0.32, 0.00),
        'plate':  ((0.92,  0.62, 0.02), 0.45, 0.05),
        'muffler':((0.20,  0.19, 0.18), 0.55, 0.40),
    }

    surf_col = PAL['green'][0] + (1,)
    surf_rough = PAL['green'][1]

    def coat(mask, key):
        nonlocal surf_col, surf_rough
        col, rgh, _ = PAL[key]
        cnode = nodes.new('ShaderNodeMixRGB')
        links.new(mask, cnode.inputs[0])
        if isinstance(surf_col, tuple):
            cnode.inputs[1].default_value = surf_col
        else:
            links.new(surf_col, cnode.inputs[1])
        cnode.inputs[2].default_value = col + (1,)
        surf_col = cnode.outputs[0]

        rnode = nodes.new('ShaderNodeMixRGB')
        links.new(mask, rnode.inputs[0])
        if isinstance(surf_rough, float):
            rnode.inputs[1].default_value = (surf_rough, surf_rough, surf_rough, 1)
        else:
            links.new(surf_rough, rnode.inputs[1])
        rnode.inputs[2].default_value = (rgh, rgh, rgh, 1)
        surf_rough = rnode.outputs[0]

    # 1. Yellow canopy above Z = 0.0
    coat(calc('GREATER_THAN', Z, 0.0), 'yellow')
    # Dark canopy seam/trim strip at Z = -0.01..0.012
    coat(band(Z, -0.01, 0.012), 'dark')

    # 2. Rear oval window (Y > 0.38) — hug the actual rear window cutout
    rear_win_outer = both(calc('GREATER_THAN', Y, 0.38), both(band(Z, 0.055, 0.185), calc('LESS_THAN', absX, 0.115)))
    rear_win_glass = both(calc('GREATER_THAN', Y, 0.38), both(band(Z, 0.068, 0.172), calc('LESS_THAN', absX, 0.100)))
    coat(rear_win_outer, 'dark')
    coat(rear_win_glass, 'glass')

    # 3. Front windshield (Y < -0.14)
    front_win_outer = both(calc('LESS_THAN', Y, -0.14), both(band(Z, 0.005, 0.26), calc('LESS_THAN', absX, 0.22)))
    front_win_glass = both(calc('LESS_THAN', Y, -0.14), both(band(Z, 0.025, 0.24), calc('LESS_THAN', absX, 0.20)))
    coat(front_win_outer, 'dark')
    coat(front_win_glass, 'glass')

    # 4. Open passenger interior (dark seats, floor, handlebars)
    interior = both(band(Y, -0.22, 0.20), both(band(Z, -0.22, 0.03), calc('LESS_THAN', absX, 0.21)))
    coat(interior, 'dark')

    # 5. Rear orange-yellow bumper (Y > 0.41, Z in -0.22..-0.155)
    coat(both(calc('GREATER_THAN', Y, 0.41), band(Z, -0.22, -0.155)), 'orange')

    # 6. Rear tail lights (Y > 0.42, |X| in 0.14..0.225)
    tl_x = both(calc('GREATER_THAN', absX, 0.14), calc('LESS_THAN', absX, 0.225))
    coat(both(calc('GREATER_THAN', Y, 0.42), both(tl_x, band(Z, -0.145, -0.035))), 'dark')
    coat(both(calc('GREATER_THAN', Y, 0.42), both(tl_x, band(Z, -0.14, -0.04))), 'red')
    coat(both(calc('GREATER_THAN', Y, 0.42), both(tl_x, band(Z, -0.105, -0.072))), 'white')

    # 7. Rear yellow number plate (Y > 0.43, X in 0.05..0.16, Z in -0.18..-0.11)
    coat(both(calc('GREATER_THAN', Y, 0.43), both(band(X, 0.045, 0.155), band(Z, -0.185, -0.115))), 'plate')

    # 8. Rear mudflaps & underbody muffler
    coat(both(calc('GREATER_THAN', Y, 0.35), both(band(absX, 0.15, 0.28), band(Z, -0.32, -0.21))), 'rubber')
    coat(both(calc('LESS_THAN', Z, -0.22), calc('LESS_THAN', absX, 0.15)), 'muffler')

    # 9. Wheels: rear (Y ~ 0.32) and front (Y ~ -0.35)
    for wy, wx_min, wx_max, rad in [(0.32, 0.16, 0.31, 0.095), (-0.35, -0.01, 0.095, 0.115)]:
        dy = calc('SUBTRACT', Y, wy)
        dz = calc('SUBTRACT', Z, -0.25)
        r = calc('SQRT', calc('ADD', both(dy, dy), both(dz, dz)))
        in_x = both(band(absX, wx_min, wx_max), calc('LESS_THAN', Z, -0.17))
        coat(both(calc('LESS_THAN', r, rad), in_x), 'rubber')
        coat(both(calc('LESS_THAN', r, 0.048), in_x), 'hub')

    return nodes, links, out, bs, surf_col, surf_rough


for filename, col_res, rgh_res in LODS:
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=str(SRC / filename))
    ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Create clean non-overlapping UVs for baking
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(85), island_margin=0.002)
    bpy.ops.object.mode_set(mode='OBJECT')

    mesh = ob.data
    # Remove vertex colors so glTF doesn't multiply COLOR_0 over the new texture
    while mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes[0])

    mesh.materials.clear()
    mat = bpy.data.materials.new('Rickshaw')
    mat.use_nodes = True
    mesh.materials.append(mat)
    nodes, links, out, bs, surf_col, surf_rough = build_shader(mat)

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4
    scene.render.bake.margin = 4
    emission = nodes.new('ShaderNodeEmission')

    stem = filename.replace('.glb', '')
    col_img = bpy.data.images.new(stem + '-basecolor', width=col_res, height=col_res, alpha=False)
    col_tex = nodes.new('ShaderNodeTexImage')
    col_tex.image = col_img
    nodes.active = col_tex
    links.new(surf_col, emission.inputs['Color'])
    links.new(emission.outputs[0], out.inputs['Surface'])
    bpy.ops.object.bake(type='EMIT')
    col_path = SRC / f'{stem}-basecolor.png'
    col_img.filepath_raw = str(col_path)
    col_img.file_format = 'PNG'
    col_img.save()

    rgh_img = bpy.data.images.new(stem + '-roughness', width=rgh_res, height=rgh_res, alpha=False)
    rgh_img.colorspace_settings.name = 'Non-Color'
    rgh_tex = nodes.new('ShaderNodeTexImage')
    rgh_tex.image = rgh_img
    nodes.active = rgh_tex
    links.new(surf_rough, emission.inputs['Color'])
    bpy.ops.object.bake(type='EMIT')
    rgh_path = SRC / f'{stem}-roughness.png'
    rgh_img.filepath_raw = str(rgh_path)
    rgh_img.file_format = 'PNG'
    rgh_img.save()

    col_img.pack()
    rgh_img.pack()
    links.new(bs.outputs[0], out.inputs['Surface'])
    links.new(col_tex.outputs['Color'], bs.inputs['Base Color'])
    links.new(rgh_tex.outputs['Color'], bs.inputs['Roughness'])

    # Seal the rear window opening with dark glass matching the rounded border so yellow never shows through from inside.
    win_mat = bpy.data.materials.new('RearWindowGlass')
    win_mat.use_nodes = True
    wp = win_mat.node_tree.nodes.get('Principled BSDF')
    wp.inputs['Base Color'].default_value = (0.025, 0.032, 0.038, 1)
    wp.inputs['Roughness'].default_value = 0.22
    wp.inputs['Metallic'].default_value = 0.18
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.435, 0.12), rotation=(-math.pi / 2, 0, 0))
    win_ob = bpy.context.object
    win_ob.scale = (0.21, 0.115, 1)
    win_ob.data.materials.append(win_mat)

    bpy.ops.export_scene.gltf(filepath=str(OUT_DIR / filename), export_format='GLB', export_apply=True)

    # Render preview for the primary LOD
    if filename == 'auto-rickshaw.glb':
        scene.world.color = (0.32, 0.32, 0.32)
        bpy.ops.object.light_add(type='AREA', location=(1.2, 1.8, 1.5))
        bpy.context.object.data.energy = 80
        bpy.context.object.data.size = 1.5
        bpy.ops.object.light_add(type='AREA', location=(-1.5, -1.2, 1.2))
        bpy.context.object.data.energy = 50
        bpy.context.object.data.size = 1.5
        bpy.ops.object.camera_add()
        cam = bpy.context.object
        scene.camera = cam
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = 1.35
        cam.location = (1.6, 1.9, 0.65)
        cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.resolution_x = 1000
        scene.render.resolution_y = 700
        scene.render.resolution_percentage = 100
        scene.render.image_settings.file_format = 'PNG'
        scene.render.filepath = str(SRC / 'rickshaw-preview.png')
        scene.cycles.samples = 16
        bpy.ops.render.render(write_still=True)
