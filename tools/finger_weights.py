# Blender: give the hands real finger weights (the rig tool bound every hand vertex to hand_l/hand_r only).
# usage: Blender -b --python tools/finger_weights.py -- in.glb out.glb
import bpy, sys
from mathutils import Vector
from mathutils.geometry import intersect_point_line
argv = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=argv[0])
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
me = [o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups][0]
# the rig tool placed finger joints for a much bigger hand: pull them into the mesh (translation only, rest rotations untouched)
K = float(argv[2]) if len(argv) > 2 else 0.42
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for s_ in 'lr':
    eb = arm.data.edit_bones; hh = eb[f'hand_{s_}'].head.copy()
    for f in ['index', 'middle', 'ring', 'pinky', 'thumb']:
        for i in (1, 2, 3):
            n = f'{f}_0{i}_{s_}'
            if n in eb: b = eb[n]; b.head = hh + (b.head - hh) * K; b.tail = hh + (b.tail - hh) * K
bpy.ops.object.mode_set(mode='OBJECT')
B = arm.data.bones; AW = arm.matrix_world
head = lambda n: AW @ B[n].head_local
FING = ['index', 'middle', 'ring', 'pinky', 'thumb']
for s in 'lr':
    hand = f'hand_{s}'
    if hand not in me.vertex_groups: continue
    segs = []  # (group, a, b)
    mid1 = head(f'middle_01_{s}')
    segs.append((hand, head(hand), mid1))
    for f in FING:
        ns = [f'{f}_0{i}_{s}' for i in (1, 2, 3)]
        if not all(n in B for n in ns): continue
        ps = [head(n) for n in ns]
        ps.append(ps[2] + (ps[2] - ps[1]) * 0.9)  # tip estimate
        for i, n in enumerate(ns): segs.append((n, ps[i], ps[i + 1]))
    for g, _, _ in segs:
        if g not in me.vertex_groups: me.vertex_groups.new(name=g)
    gi = me.vertex_groups[hand].index
    MW = me.matrix_world
    n = 0
    for v in me.data.vertices:
        w = next((x.weight for x in v.groups if x.group == gi), 0)
        if w < 0.5: continue
        p = MW @ v.co
        ds = []
        for g, a, b in segs:
            q, t = intersect_point_line(p, a, b); t = max(0, min(1, t)); q = a + (b - a) * t
            ds.append(((p - q).length, g))
        ds.sort()
        d0, g0 = ds[0]; d1, g1 = ds[1]
        if g0 == hand: continue
        # soft blend between the two nearest segments when they're comparably close (joints)
        k = 0.0 if d1 > d0 * 1.6 else 0.5 * (1 - (d1 - d0) / (0.6 * d0 + 1e-6))
        k = max(0.0, min(0.5, k))
        me.vertex_groups[hand].remove([v.index])
        me.vertex_groups[g0].add([v.index], w * (1 - k), 'REPLACE')
        if k > 0: me.vertex_groups[g1].add([v.index], w * k, 'ADD')
        n += 1
    print('reweighted', s, n)
bpy.ops.export_scene.gltf(filepath=argv[1], export_format='GLB', export_animations=False, export_skins=True, export_yup=True)
print('EXPORTED')
