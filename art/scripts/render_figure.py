"""Renders any Mixamo character with any Mixamo animation as a side-on silhouette.

All Mixamo rigs share one skeleton, so an animation downloaded once can drive
every character. Usage (Blender, headless):

  blender -b --python art/scripts/render_figure.py -- <model.fbx> <anim.fbx> <out.png> <first> <last> <step> [props]

props: none | sword | sword_shield | staff | hammer   (Mixamo animations come without props)
       add ',noturn' to keep the camera fixed (for crawling animations)
Writes a white silhouette sheet (rows of up to 10 frames) and a .json beside it.
"""
import bpy, sys, math, os, json, re
import numpy as np
from mathutils import Vector

HD = int(os.environ.get('HD', '2'))  # twice the size; the game halves its scale
FRAME_W, FRAME_H = 150 * HD, 150 * HD
ORTHO = 2.6          # metres of height visible in a frame, the same for everyone
CENTER_Z = 1.15
COLS = 10

a = sys.argv[sys.argv.index('--') + 1:]
model_path, anim_path, out = a[0], a[1], a[2]
first, last, step = int(a[3]), int(a[4]), int(a[5])
opts = (a[6] if len(a) > 6 else 'none').split(',')
props = opts[0]
# crawlers keep a fixed camera: their hips lie flat, so following their turn misleads
TURN = 'noturn' not in opts

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def import_fbx(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    return [o for o in bpy.data.objects if o not in before]

model_objs = import_fbx(model_path)
arm = next(o for o in model_objs if o.type == 'ARMATURE')
meshes = [o for o in model_objs if o.type == 'MESH']

# the model's own height, measured in its own (T-)pose before any animation
dg = bpy.context.evaluated_depsgraph_get()
zs = [(m.evaluated_get(dg).matrix_world @ v.co).z for m in meshes for v in m.evaluated_get(dg).data.vertices]
HEIGHT = max(zs) - min(zs)
print('HEIGHT', round(HEIGHT, 2))

# take the animation from the animation file, then throw its own figure away
anim_objs = import_fbx(anim_path)
src = next(o for o in anim_objs if o.type == 'ARMATURE')
action = src.animation_data.action
src_hips_z = next(b.head_local.length for b in src.data.bones if b.name.endswith('Hips'))
for o in anim_objs:
    bpy.data.objects.remove(o, do_unlink=True)

# some rigs name bones mixamorig1:, mixamorig2:...; match the model's prefix
prefix = next(b.name.split(':')[0] for b in arm.data.bones if ':' in b.name)
for fc in action.fcurves if hasattr(action, 'fcurves') else []:
    fc.data_path = re.sub(r'mixamorig\d*:', prefix + ':', fc.data_path)
# the hips' travel is stored in the source skeleton's units: scale it to this one,
# so a model authored at another size (Medea comes in at a hundredth) still fits
model_hips_z = next(b.head_local.length for b in arm.data.bones if b.name.endswith('Hips'))
ratio = model_hips_z / src_hips_z if src_hips_z else 1
if abs(ratio - 1) > 0.05:
    for fc in action.fcurves if hasattr(action, 'fcurves') else []:
        if fc.data_path.endswith('Hips"].location'):
            for kp in fc.keyframe_points:
                kp.co.y *= ratio
                kp.handle_left.y *= ratio
                kp.handle_right.y *= ratio
    print('HIPS RATIO', round(ratio, 4))
arm.animation_data_create()
arm.animation_data.action = action
if hasattr(arm.animation_data, 'action_slot') and action.slots:
    arm.animation_data.action_slot = action.slots[0]

if HEIGHT < 0.8:
    f = 1.8 / HEIGHT
    for o in model_objs:
        if o.parent is None:
            o.scale = [v * f for v in o.scale]
    bpy.context.view_layer.update()
K = 1 / arm.matrix_world.to_scale().x
def bone(name):
    return f'{prefix}:{name}'


def attach(obj, b, loc, rot):
    obj.parent = arm
    obj.parent_type = 'BONE'
    obj.parent_bone = bone(b)
    obj.location = [v * K for v in loc]
    obj.rotation_euler = [math.radians(r) for r in rot]

def box(size, b, loc, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.scale = [v * K for v in size]
    bpy.ops.object.transform_apply(scale=True)
    attach(o, b, loc, rot)

if props in ('sword', 'sword_shield'):
    box((0.9, 0.03, 0.06), 'RightHand', (-0.45, 0.06, 0))
    box((0.03, 0.04, 0.22), 'RightHand', (-0.02, 0.06, 0))
if props == 'sword_shield':
    bpy.ops.mesh.primitive_cylinder_add(radius=0.28 * K, depth=0.04 * K, vertices=32)
    attach(bpy.context.active_object, 'LeftForeArm', (0, -0.12, 0.08), (0, 0, 90))
if props == 'hammer':
    box((0.42, 0.03, 0.03), 'RightHand', (-0.2, 0.06, 0))
    box((0.07, 0.09, 0.16), 'RightHand', (-0.42, 0.06, 0))
if props == 'staff':
    box((1.7, 0.035, 0.035), 'RightHand', (-0.2, 0.06, 0), (0, 90, 0))

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = ORTHO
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

hips = arm.pose.bones[bone('Hips')]
def hips_yaw():
    fwd = (arm.matrix_world @ hips.matrix).to_3x3() @ Vector((0, 0, 1))
    return math.atan2(fwd.y, fwd.x)
scene.frame_set(first)
BASE_YAW = hips_yaw()

def render(frame, path):
    scene.frame_set(frame)
    theta = hips_yaw() - BASE_YAW if TURN else 0
    h = arm.matrix_world @ hips.head
    cam.location = (h.x + 10 * math.cos(theta), h.y + 10 * math.sin(theta), CENTER_Z)
    cam.rotation_euler = (math.pi / 2, 0, theta + math.pi / 2)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(FRAME_H, FRAME_W, 4)
    bpy.data.images.remove(img)
    return px

tmp = out + '.tmp.png'
tiles = [render(f, tmp) for f in range(first, last + 1, step)]
os.remove(tmp)
cols = min(COLS, len(tiles))
rows = (len(tiles) + cols - 1) // cols
blank = np.zeros_like(tiles[0])
grid = []
for r in range(rows):
    row = tiles[r * cols:(r + 1) * cols]
    row += [blank] * (cols - len(row))
    grid.append(np.concatenate(row, axis=1))
sheet = np.concatenate(grid[::-1], axis=0)
sheet[..., :3] = 1  # white silhouette; the game tints it
img = bpy.data.images.new('out', sheet.shape[1], sheet.shape[0], alpha=True)
img.pixels = sheet.ravel()
img.filepath_raw = out
img.file_format = 'PNG'
img.save()
meta = {'frames': len(tiles), 'cols': cols, 'w': FRAME_W, 'h': FRAME_H, 'anchorY': (CENTER_Z + ORTHO / 2) / ORTHO, 'fps': 30 / step}
open(out.replace('.png', '.json'), 'w').write(json.dumps(meta))
print('SHEET', out, len(tiles))
