"""Renders Mixamo animations as black silhouettes for the combat strip.

Usage (Blender, headless):
  blender -b --python art/scripts/render_aren.py -- contact <fbx> <outdir>
      eight evenly spaced frames, for choosing frame ranges
  blender -b --python art/scripts/render_aren.py -- sheet <fbx> <out.png> <first> <last> <step>
      a horizontal sprite sheet of frames first..last (every step-th)

A plain sword and a round shield are attached to the hands, since Mixamo's
sword-and-shield animations come without props. The camera looks from the side
and follows the hips horizontally, so every animation plays in place.
"""
import bpy, sys, math, os
import numpy as np

import os as _os
# HD=2 renders at twice the size (the game halves the scale to match)
HD = int(_os.environ.get('HD', '2'))
FRAME_W, FRAME_H = 160 * HD, 150 * HD
COLS = 10            # sheets wrap into rows: phones limit texture width
ORTHO = 2.3          # metres of height visible in a frame (same for every animation)
CENTER_Z = 0.95      # camera height

args = sys.argv[sys.argv.index('--') + 1:]
mode, fbx = args[0], args[1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=fbx)
scene = bpy.context.scene
arm = next(o for o in scene.objects if o.type == 'ARMATURE')
K = 1 / arm.scale.x  # Mixamo files are in centimetres

def attach(obj, bone, loc, rot):
    obj.parent = arm
    obj.parent_type = 'BONE'
    obj.parent_bone = bone
    obj.location = [v * K for v in loc]
    obj.rotation_euler = [math.radians(r) for r in rot]

# sword: blade along the hand bone's -X
bpy.ops.mesh.primitive_cube_add(size=1)
sword = bpy.context.active_object
sword.scale = (0.9 * K, 0.03 * K, 0.06 * K)
bpy.ops.object.transform_apply(scale=True)
attach(sword, 'mixamorig:RightHand', (-0.45, 0.06, 0), (0, 0, 0))
# crossguard
bpy.ops.mesh.primitive_cube_add(size=1)
guard = bpy.context.active_object
guard.scale = (0.03 * K, 0.04 * K, 0.22 * K)
bpy.ops.object.transform_apply(scale=True)
attach(guard, 'mixamorig:RightHand', (-0.02, 0.06, 0), (0, 0, 0))
# shield: a round disc on the left forearm
bpy.ops.mesh.primitive_cylinder_add(radius=0.28 * K, depth=0.04 * K, vertices=32)
shield = bpy.context.active_object
attach(shield, 'mixamorig:LeftForeArm', (0, -0.12, 0.08), (0, 0, 90))

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = ORTHO
cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
scene.camera = cam
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'FLAT'
scene.display.shading.color_type = 'SINGLE'
scene.display.shading.single_color = (0, 0, 0)
scene.render.film_transparent = True
scene.render.resolution_x = FRAME_W
scene.render.resolution_y = FRAME_H
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'

hips = arm.pose.bones['mixamorig:Hips']
act = arm.animation_data.action
first_frame, last_frame = int(act.frame_range[0]), int(act.frame_range[1])
print('FRAMES', first_frame, last_frame)

def hips_yaw():
    m = arm.matrix_world @ hips.matrix
    fwd = m.to_3x3() @ __import__('mathutils').Vector((0, 0, 1))
    return math.atan2(fwd.y, fwd.x)

scene.frame_set(first_frame)
BASE_YAW = hips_yaw()

def render(frame, path):
    scene.frame_set(frame)
    # the camera turns with the hips, so a swing that spins the body still reads side-on
    theta = hips_yaw() - BASE_YAW
    h = arm.matrix_world @ hips.head
    cam.location = (h.x + 10 * math.cos(theta), h.y + 10 * math.sin(theta), CENTER_Z)
    cam.rotation_euler = (math.pi / 2, 0, theta + math.pi / 2)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

def pixels(path):
    img = bpy.data.images.load(path)
    a = np.array(img.pixels[:], dtype=np.float32).reshape(FRAME_H, FRAME_W, 4)
    bpy.data.images.remove(img)
    return a

def save(arr, path):
    h, w = arr.shape[:2]
    img = bpy.data.images.new('out', w, h, alpha=True)
    img.pixels = arr.ravel()
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()

if mode == 'contact':
    out = args[2]
    os.makedirs(out, exist_ok=True)
    frames = [round(first_frame + i * (last_frame - first_frame) / 7) for i in range(8)]
    tiles = []
    for f in frames:
        p = os.path.join(out, f'f{f:03d}.png')
        render(f, p)
        tiles.append(pixels(p))
    save(np.concatenate(tiles, axis=1), os.path.join(out, 'contact.png'))
    print('CONTACT', frames)
else:
    out, a, b, step = args[2], int(args[3]), int(args[4]), int(args[5])
    tmp = out + '.tmp.png'
    tiles = []
    for f in range(a, b + 1, step):
        render(f, tmp)
        tiles.append(pixels(tmp))
    os.remove(tmp)
    # a grid of frames, left to right then top to bottom (image rows are stored bottom-up)
    cols = min(COLS, len(tiles))
    rows = (len(tiles) + cols - 1) // cols
    blank = np.zeros_like(tiles[0])
    grid_rows = []
    for r in range(rows):
        row = tiles[r * cols:(r + 1) * cols]
        row += [blank] * (cols - len(row))
        grid_rows.append(np.concatenate(row, axis=1))
    sheet = np.concatenate(grid_rows[::-1], axis=0)
    # a white silhouette, keeping the anti-aliased alpha: the game tints it
    sheet[..., :3] = 1
    save(sheet, out)
    import json
    meta = {'frames': len(tiles), 'cols': cols, 'w': FRAME_W, 'h': FRAME_H,
            'anchorY': (CENTER_Z + ORTHO / 2) / ORTHO, 'fps': 30 / step}
    open(out.replace('.png', '.json'), 'w').write(json.dumps(meta))
    print('SHEET', out, len(tiles), 'frames', cols, 'cols')
