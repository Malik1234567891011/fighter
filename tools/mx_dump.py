# Blender headless: dump Mixamo FBX animations as per-frame WORLD rotations (glTF Y-up space) for retargeting.
# usage: Blender -b --python tools/mx_dump.py -- <fbx_dir> <out_dir> [names...]
import bpy, sys, os, json, glob
from mathutils import Matrix, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:]
fbx_dir, out_dir = argv[0], argv[1]
only = set(argv[2:])
os.makedirs(out_dir, exist_ok=True)
# Blender Z-up -> glTF Y-up: (x, y, z) -> (x, z, -y)
C = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
Cq = C.to_quaternion(); Ci = Cq.inverted()

def conv_q(q):  # world rotation in Blender space -> glTF space
    return Cq @ q @ Ci

for path in sorted(glob.glob(os.path.join(fbx_dir, '*.fbx'))):
    name = os.path.basename(path)[:-4]
    if only and name not in only: continue
    out = os.path.join(out_dir, name + '.json')
    if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(path): continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=False)
    arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    act = arm.animation_data.action
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    sc = bpy.context.scene
    fps = sc.render.fps / sc.render.fps_base
    mw = arm.matrix_world
    bones = [b.name for b in arm.data.bones]
    rest = {}
    for b in arm.data.bones:
        m = mw @ b.matrix_local
        rest[b.name] = {'q': list(conv_q(m.to_quaternion())), 'p': list(C @ m.to_translation())}
    frames = []
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        fr = {}
        for pb in arm.pose.bones:
            m = mw @ pb.matrix
            e = {'q': [round(v, 6) for v in conv_q(m.to_quaternion())]}
            if pb.name.endswith('Hips'): e['p'] = [round(v, 5) for v in (C @ m.to_translation())]
            fr[pb.name] = e
        frames.append(fr)
    json.dump({'name': name, 'fps': fps, 'rest': rest, 'frames': frames}, open(out, 'w'))
    print('DUMPED', name, len(frames), 'frames @', fps)
