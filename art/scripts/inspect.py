import bpy, sys
fbx = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=fbx)
sc = bpy.context.scene
arm = next((o for o in sc.objects if o.type == 'ARMATURE'), None)
meshes = [o for o in sc.objects if o.type == 'MESH']
act = arm.animation_data.action if arm and arm.animation_data else None
fr = act.frame_range[:] if act else None
h = 0
if meshes:
    import mathutils
    dg = bpy.context.evaluated_depsgraph_get()
    zs = [(m.evaluated_get(dg).matrix_world @ v.co).z for m in meshes for v in m.evaluated_get(dg).data.vertices]
    h = max(zs) - min(zs)
print('INFO', '|meshes', len(meshes), '|verts', sum(len(m.data.vertices) for m in meshes), '|frames', fr, '|height', round(h, 2))
