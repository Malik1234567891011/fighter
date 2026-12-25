# bind a set of vertices rigidly to one bone: blender -b --python tools/rigid_verts.py -- in.glb out.glb sel.json bone
import bpy, json, sys
argv = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=argv[0])
o = [o for o in bpy.data.objects if o.name == 'Hero'][0]
sel = json.load(open(argv[2])); bone = argv[3]
vg = o.vertex_groups[bone]
for i in sel:
    v = o.data.vertices[i]
    for g in list(v.groups): o.vertex_groups[g.group].remove([i])
    vg.add([i], 1.0, 'REPLACE')
print('RIGID', len(sel), 'to', bone)
bpy.ops.export_scene.gltf(filepath=argv[1], export_format='GLB', export_animations=False, export_skins=True, export_yup=True)
