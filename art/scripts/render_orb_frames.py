"""Renders the two orb frames as 3D sculpture, for the fight HUD.

  life:  a gold bezel held in the Envoy's wings (feathers of hammered gold)
  power: an iron bezel bound in the Chained One's links, two strands hanging

Usage: blender -b --python art/scripts/render_orb_frames.py -- <life|power> <out.png>
The image is 512 tall (800 wide for the winged frame) with the orb's hole (radius 150 px) at the centre.
"""
import bpy, sys, math
from mathutils import Vector

kind, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

U = 0.01  # one pixel of the final image, in Blender units
HOLE = 150 * U


def metal(name, color, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = 1.0
    b.inputs['Roughness'].default_value = rough
    return m


gold = metal('gold', (0.78, 0.55, 0.26), 0.36)
dark_gold = metal('dark_gold', (0.42, 0.27, 0.11), 0.5)
iron = metal('iron', (0.22, 0.21, 0.2), 0.55)
rust = metal('rust', (0.3, 0.15, 0.08), 0.7)
main = gold if kind == 'life' else iron
trim = dark_gold if kind == 'life' else rust


def obj(o, mat):
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


# the bezel: a thick ring with a thin inner lip and rivets
bpy.ops.mesh.primitive_torus_add(major_radius=HOLE + 14 * U, minor_radius=14 * U, major_segments=96, minor_segments=24)
obj(bpy.context.active_object, main)
bpy.ops.mesh.primitive_torus_add(major_radius=HOLE + 1 * U, minor_radius=4 * U, major_segments=96, minor_segments=12)
obj(bpy.context.active_object, trim)
bpy.ops.mesh.primitive_torus_add(major_radius=HOLE + 28 * U, minor_radius=3.5 * U, major_segments=96, minor_segments=12)
obj(bpy.context.active_object, trim)
for i in range(16):
    a = i / 16 * math.tau
    bpy.ops.mesh.primitive_uv_sphere_add(radius=4.5 * U, location=((HOLE + 14 * U) * math.cos(a), (HOLE + 14 * U) * math.sin(a), 12 * U))
    obj(bpy.context.active_object, trim)


def feather(root, angle, length, width, mat, z):
    """A long tapered feather lying in the image plane, pointing along `angle`."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1)
    f = bpy.context.active_object
    f.scale = (length / 2, width / 2, 3 * U)
    f.rotation_euler = (0, 0, angle)
    f.location = (root.x + math.cos(angle) * length / 2, root.y + math.sin(angle) * length / 2, z)
    # a raised quill down the middle
    bpy.ops.mesh.primitive_cylinder_add(radius=1.6 * U, depth=length * 0.92)
    q = bpy.context.active_object
    q.rotation_euler = (0, math.pi / 2, angle)
    q.location = (f.location.x, f.location.y, z + 3 * U)
    obj(f, mat)
    obj(q, trim)


if kind == 'life':
    # two raised wings: a curved leading edge (the "bone") rises from the bezel's upper
    # side up and out; long flight feathers hang from it outward, coverts layered on top
    for side in (-1, 1):
        def bone(s):
            return Vector((side * (HOLE + 8 * U + 110 * U * s ** 1.15), (40 + 150 * math.sin(s * math.pi / 2)) * U, 0))

        def aim(deg):
            a = math.radians(deg)
            return math.atan2(math.sin(a), side * math.cos(a))

        n = 13
        for i in range(n):
            s = i / (n - 1)
            # inner feathers droop down and out; the outer ones sweep up with the tip
            deg = -55 + 75 * s
            length = (80 + 85 * math.sin(s * math.pi * 0.85)) * U
            feather(bone(s), aim(deg), length, (22 - 6 * s) * U, gold if i % 2 == 0 else dark_gold, -24 * U - i * 1.2 * U)
        # secondaries: shorter, a layer above
        for i in range(10):
            s = 0.05 + i / 9 * 0.85
            deg = -40 + 70 * s
            feather(bone(s), aim(deg), (52 + 55 * math.sin(s * math.pi * 0.9)) * U, 20 * U, gold, -12 * U + i * 0.8 * U)
        # coverts along the bone itself
        for i in range(8):
            s = i / 7
            deg = -20 + 60 * s
            feather(bone(s) + Vector((0, -6 * U, 0)), aim(deg), (34 + 16 * s) * U, 18 * U, dark_gold, -2 * U + i * 0.6 * U)
    # a small star at the crown of the bezel: the Evening Star watching
    bpy.ops.mesh.primitive_ico_sphere_add(radius=9 * U, location=(0, HOLE + 30 * U, 14 * U))
    obj(bpy.context.active_object, gold)
else:
    # chain links around the bezel, alternately flat and on edge
    n = 26
    for i in range(n):
        a = i / n * math.tau
        r = HOLE + 36 * U
        bpy.ops.mesh.primitive_torus_add(major_radius=12 * U, minor_radius=4.5 * U, major_segments=32, minor_segments=12)
        link = bpy.context.active_object
        link.scale = (1.4, 1, 1)
        link.location = (r * math.cos(a), r * math.sin(a), 6 * U)
        link.rotation_euler = (math.pi / 2 if i % 2 else 0, 0, a + math.pi / 2)
        obj(link, iron if i % 3 else rust)
    # two strands hanging from the bottom, as if the orb were shackled
    for side in (-1, 1):
        for j in range(7):
            bpy.ops.mesh.primitive_torus_add(major_radius=12 * U, minor_radius=4.5 * U, major_segments=32, minor_segments=12)
            link = bpy.context.active_object
            link.scale = (1, 1.4, 1)
            x = side * (60 + j * 4) * U
            y = -(HOLE + 44 * U) - j * 28 * U
            link.location = (x, y, 4 * U)
            link.rotation_euler = (0, math.pi / 2 if j % 2 else 0, side * 0.12)
            obj(link, iron if j % 2 else rust)
    # a shackle at the top
    bpy.ops.mesh.primitive_torus_add(major_radius=20 * U, minor_radius=6 * U, major_segments=48, minor_segments=16, location=(0, HOLE + 36 * U, 10 * U))
    obj(bpy.context.active_object, iron)

# light: a warm key from the upper left, a cool rim from below right, a soft fill
for loc, energy, color, size in [((-3, 3, 4), 600, (1.0, 0.88, 0.7), 2.5), ((3, -3, 2), 220, (0.6, 0.7, 1.0), 2), ((0, 0, 6), 90, (1, 1, 1), 6)]:
    bpy.ops.object.light_add(type='AREA', location=loc)
    light = bpy.context.active_object
    light.data.energy = energy
    light.data.color = color
    light.data.size = size
    light.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.35, 0.3, 0.26, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.3

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
cam.data.type = 'ORTHO'
# the winged frame is wider so the wingtips are not cut off; the hole stays centred
WIDTH = 800 if kind == 'life' else 512
cam.data.ortho_scale = WIDTH * U
cam.location = (0, 0, 10)
scene.camera = cam
scene.render.engine = 'CYCLES'
scene.cycles.samples = 96
scene.cycles.device = 'CPU'
scene.render.film_transparent = True
scene.render.resolution_x = WIDTH
scene.render.resolution_y = 512
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
print('FRAME', kind, out)
