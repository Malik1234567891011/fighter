"""Tripo auto-rig (Mixamo skeleton, learned joints + weights) -> the game's UE-style skeleton, no guessing.
blender -b --python tools/mixamo_rig.py -- in_tripo_rigged.glb out.glb --height 1.7 [--tex 2048]
Joints: every game bone's head is put on the matching Mixamo joint; bone orientations stay the reference's so the
rest-relative clip retarget stays exact. Weights: Tripo's own, renamed (end bones folded into their parents).
Normals: the model's own (no blob proxy). The mesh is untouched apart from scale."""
import bpy, sys
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = argv[0], argv[1]
def opt(k, d): return type(d)(argv[argv.index(k) + 1]) if k in argv else d
H = opt('--height', 1.8)
REF = '/Users/malik/riftborn/_dl/ubc/Universal Base Characters[Standard]/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and not o.vertex_groups: bpy.data.objects.remove(o)   # Tripo's preview icosphere
marm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
# bake every transform into the data, then scale to height with feet on the ground
for o in bpy.data.objects: o.select_set(True)
bpy.context.view_layer.objects.active = marm
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
zs = [(o.matrix_world @ v.co).z for o in meshes for v in o.data.vertices]
xs = [(o.matrix_world @ v.co) for o in meshes for v in o.data.vertices]
z0, z1 = min(zs), max(zs); s = H / (z1 - z0)
hips = marm.data.bones['mixamorig:Hips'].head_local.copy()
off = Vector((-hips.x, -hips.y, -z0))
marm.location = off * s; marm.scale = (s, s, s)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in meshes:
    o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
J = {b.name.replace('mixamorig:', ''): (marm.matrix_world @ b.head_local) for b in marm.data.bones}
# facing: the game wants toes toward -Y
if J['LeftToe_End'].y > J['LeftFoot'].y: print('WARNING model faces +Y')

MAP = {'pelvis': 'Hips', 'spine_01': 'Spine', 'spine_02': 'Spine1', 'spine_03': 'Spine2', 'neck_01': 'Neck', 'Head': 'Head'}
for sd, S in (('l', 'Left'), ('r', 'Right')):
    MAP.update({f'clavicle_{sd}': f'{S}Shoulder', f'upperarm_{sd}': f'{S}Arm', f'lowerarm_{sd}': f'{S}ForeArm', f'hand_{sd}': f'{S}Hand',
                f'thigh_{sd}': f'{S}UpLeg', f'calf_{sd}': f'{S}Leg', f'foot_{sd}': f'{S}Foot', f'ball_{sd}': f'{S}ToeBase'})
    for f, F in (('index', 'Index'), ('middle', 'Middle'), ('ring', 'Ring'), ('pinky', 'Pinky'), ('thumb', 'Thumb')):
        for i in (1, 2, 3): MAP[f'{f}_0{i}_{sd}'] = f'{S}Hand{F}{i}'
# end bones whose weights fold into a game bone
FOLD = {'HeadTop_End': 'Head'}
for sd, S in (('l', 'Left'), ('r', 'Right')):
    FOLD[f'{S}Toe_End'] = f'ball_{sd}'
    for F, f in (('Index', 'index'), ('Middle', 'middle'), ('Ring', 'ring'), ('Pinky', 'pinky'), ('Thumb', 'thumb')): FOLD[f'{S}Hand{F}4'] = f'{f}_03_{sd}'
INV = {v: k for k, v in MAP.items()}

# ---- reference skeleton, joints moved onto Tripo's
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=REF)
new = [o for o in bpy.data.objects if o not in before]
arm = [o for o in new if o.type == 'ARMATURE'][0]
for o in new:
    if o is not arm: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
orig = {b.name: (b.head.copy(), b.tail.copy()) for b in eb}
refH = orig['Head'][0].z if 'Head' in orig else 1.6
for b in eb: b.use_connect = False
def child_head(name):
    for c in eb[name].children:
        if c.name in MAP: return J[MAP[c.name]]
    return None
done = {}
for b in eb:   # parents come before children in edit_bones order is not guaranteed: two passes
    pass
order = []
def walk(b):
    order.append(b.name)
    for c in b.children: walk(c)
for b in eb:
    if b.parent is None: walk(b)
for n in order:
    b = eb[n]; h0, t0 = orig[n]; d = (t0 - h0)
    if n in MAP:
        nh = J[MAP[n]].copy()
    elif b.parent is not None:
        p0 = orig[b.parent.name][0]; nh = done[b.parent.name] + (h0 - p0) * (H / 1.8)
    else:
        nh = Vector((0, 0, 0))
    ch = child_head(n)
    # keep the reference direction (exact retarget); length from the real joint spacing when there is a mapped child
    L = (ch - nh).length if ch is not None and n not in ('pelvis',) else d.length * (H / 1.8)
    if n.startswith(('foot_',)) and ch is not None: L = (ch - nh).length
    b.head = nh; b.tail = nh + d.normalized() * max(L, 0.01)
    done[n] = nh
bpy.ops.object.mode_set(mode='OBJECT')

# ---- weights: rename / fold
for me in meshes:
    vg = {g.name.replace('mixamorig:', ''): g for g in me.vertex_groups}
    adds = []
    for src, dst in FOLD.items():
        if src not in vg: continue
        gi_ = vg[src].index
        adds += [(dst, v.index, ge.weight) for v in me.data.vertices for ge in v.groups if ge.group == gi_ and ge.weight > 0]
    for src in FOLD:
        if src in vg: me.vertex_groups.remove(vg[src])
    for dst, vi, w in adds:
        dst = 'mixamorig:' + MAP[dst]   # fold into the Mixamo parent group, renamed below with the rest
        if dst not in me.vertex_groups: me.vertex_groups.new(name=dst)
        me.vertex_groups[dst].add([vi], w, 'ADD')
    for g in list(me.vertex_groups):
        k = g.name.replace('mixamorig:', '')
        if k in INV: g.name = INV[k]
        elif g.name not in MAP: print('UNMAPPED group', g.name)
    # Tripo parks a few vertices on 'neutral_bone' (no real weight): give each the weights of its nearest properly weighted vertex
    from mathutils import kdtree
    ng = me.vertex_groups.get('neutral_bone'); ngi = ng.index if ng else -1
    real = lambda v: [(ge.group, ge.weight) for ge in v.groups if ge.weight > 0 and ge.group != ngi]
    bad = [v.index for v in me.data.vertices if not real(v)]
    if bad:
        good = [v for v in me.data.vertices if real(v)]
        kd = kdtree.KDTree(len(good))
        for i, v in enumerate(good): kd.insert(v.co, i)
        kd.balance()
        fixes = [(vi, real(good[kd.find(me.data.vertices[vi].co)[1]])) for vi in bad]
        for vi, ws in fixes:
            for gi_, w in ws: me.vertex_groups[gi_].add([vi], w, 'REPLACE')
    if ng: me.vertex_groups.remove(ng)
    print('REPAIRED unweighted verts', len(bad))
    unw = sum(1 for v in me.data.vertices if not any(ge.weight > 0 for ge in v.groups)); print('UNWEIGHTED verts', unw)
    bpy.context.view_layer.objects.active = me
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    for m in list(me.modifiers): me.modifiers.remove(m)
    me.parent = None
    am = me.modifiers.new('Armature', 'ARMATURE'); am.object = arm
    me.parent = arm
    for p in me.data.polygons: p.use_smooth = True
bpy.data.objects.remove(marm)
# fist centres in hand space (weapon mounting extras), height
for sd in 'lr':
    hb = arm.data.bones[f'hand_{sd}']; mid = arm.data.bones[f'middle_01_{sd}']
    c = (hb.head_local * 0.4 + mid.head_local * 0.6)
    loc = hb.matrix_local.inverted() @ c
    arm[f'fist_{sd}'] = [round(loc.x, 4), round(loc.y, 4), round(loc.z, 4)]
arm['height'] = H
for o in list(bpy.data.objects):
    if o.type == 'MESH' and len(o.vertex_groups) == 0: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_skins=True, export_yup=True, export_extras=True,
                          use_selection=True, export_image_format='AUTO')
print('DONE', OUT, 'height', H, 'scale', round(s, 4))
