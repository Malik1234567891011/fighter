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
# ---- --hires raw.glb --tris N: replace Tripo's (seam-blind, 50k) rig mesh with the original model decimated with UV seams kept, weights transferred
if '--hires' in argv:
    import numpy as np
    RAW = argv[argv.index('--hires') + 1]; TR = opt('--tris', 90000)
    src = meshes[0]
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=RAW)
    rn = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    for o in bpy.data.objects: o.select_set(o in rn)
    bpy.context.view_layer.objects.active = rn[0]
    if len(rn) > 1: bpy.ops.object.join()
    hi = bpy.context.view_layer.objects.active
    for o in [o for o in bpy.data.objects if o not in before and o is not hi]: bpy.data.objects.remove(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # glTF splits vertices along UV seams: weld them first, or decimation pulls the islands apart and opens pinhole cracks
    import bmesh
    bm = bmesh.new(); bm.from_mesh(hi.data); nv = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5 * max(hi.dimensions)); print('HIRES welded', nv - len(bm.verts))
    bm.to_mesh(hi.data); bm.free()
    dm = hi.modifiers.new('Dec', 'DECIMATE'); dm.ratio = min(1.0, TR / len(hi.data.polygons)); dm.delimit = {'UV', 'SEAM'}
    bpy.ops.object.modifier_apply(modifier='Dec')
    def norm_pts(o):
        A = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])
        lo, hi_ = A.min(0), A.max(0); c = (lo + hi_) / 2; return A, c, lo[2], hi_[2] - lo[2]
    A, ca, za, ha = norm_pts(src); B, cb, zb, hb = norm_pts(hi)
    sc = ha / hb
    Bn = (B - [cb[0], cb[1], zb]) * sc + [ca[0], ca[1], za]
    from mathutils import kdtree, Matrix
    kd = kdtree.KDTree(len(A))
    for i, p in enumerate(A): kd.insert(Vector(p), i)
    kd.balance()
    rng = np.random.default_rng(0); samp = rng.choice(len(Bn), min(3000, len(Bn)), replace=False)
    best = None
    for k in range(4):
        th = k * np.pi / 2; R = np.array([[np.cos(th), -np.sin(th), 0], [np.sin(th), np.cos(th), 0], [0, 0, 1]])
        Q = (Bn[samp] - [ca[0], ca[1], 0]) @ R.T + [ca[0], ca[1], 0]
        err = float(np.mean([kd.find(Vector(q))[2] for q in Q]))
        if best is None or err < best[0]: best = (err, R)
    err, R = best; print('HIRES align err', round(err, 4), 'tris', len(hi.data.polygons))
    Bf = (Bn - [ca[0], ca[1], 0]) @ R.T + [ca[0], ca[1], 0]
    for v, p in zip(hi.data.vertices, Bf): v.co = Vector(p)
    hi.matrix_world = Matrix.Identity(4)
    for g in src.vertex_groups: hi.vertex_groups.new(name=g.name)
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); bpy.context.view_layer.objects.active = hi
    dt = hi.modifiers.new('DT', 'DATA_TRANSFER'); dt.object = src; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'; dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.modifier_apply(modifier='DT')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    am = hi.modifiers.new('Armature', 'ARMATURE'); am.object = arm; hi.parent = arm
    for p_ in hi.data.polygons: p_.use_smooth = True
    bpy.data.objects.remove(src); meshes = [hi]
# ---- four-armed giants (--fourarms): Tripo weights the lower pair of arms to the upper arms; give them their own chain off the chest
if '--fourarms' in argv:
    import numpy as np
    me = meshes[0]; W = me.matrix_world
    P = np.array([(W @ v.co)[:] for v in me.data.vertices])
    gname = {g.index: g.name for g in me.vertex_groups}
    sh_z = (arm.matrix_world @ arm.data.bones['upperarm_l'].head_local).z
    sh_x = abs((arm.matrix_world @ arm.data.bones['upperarm_l'].head_local).x)
    armset = lambda n, sd: n in (f'upperarm_{sd}', f'lowerarm_{sd}', f'hand_{sd}') or (n.endswith('_' + sd) and n.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb'))
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); eb = arm.data.edit_bones
    chains = {}
    for sd, sg in (('l', 1), ('r', -1)):
        sel = []
        for v in me.data.vertices:
            w = sum(ge.weight for ge in v.groups if armset(gname[ge.group], sd))
            p = P[v.index]
            if w > 0.5 and p[2] < sh_z - 0.09 * H and p[0] * sg > sh_x * 0.6: sel.append(v.index)
        Q = P[sel]; r = np.linalg.norm(Q[:, [0, 1]] * [1, 0.3], axis=1)
        root = Q[r <= np.percentile(r, 4)].mean(0); d = np.linalg.norm(Q - root, axis=1); tip = Q[d >= np.percentile(d, 97)].mean(0)
        ax = tip - root; L = np.linalg.norm(ax); ax /= L
        root = root + ax * 0.05 * L   # start a little inside the arm, off the ribs
        # elbow and wrist from the mesh, not fixed fractions: they are where the arm is thinnest (median radius per slice)
        tt = np.clip(((Q - root) @ ax) / L, 0, 1); rad = np.linalg.norm((Q - root) - np.outer((Q - root) @ ax, ax), axis=1)
        bins = np.linspace(0, 1, 41); prof = np.array([np.median(rad[(tt >= bins[i]) & (tt < bins[i + 1])]) if ((tt >= bins[i]) & (tt < bins[i + 1])).sum() > 5 else 9 for i in range(40)])
        cen = (bins[:-1] + bins[1:]) / 2
        pick = lambda a, b: float(cen[(cen >= a) & (cen <= b)][np.argmin(prof[(cen >= a) & (cen <= b)])])
        fw = pick(0.62, 0.86); fe = pick(0.3, fw - 0.15)
        print('FOURARMS joints', sd, 'elbow', round(fe, 3), 'wrist', round(fw, 3), 'profile', ' '.join(f'{x:.3f}' for x in prof))
        j = [root + ax * L * f for f in (0.0, fe, fw, 1.0)]
        names = [f'arm2_up_{sd}', f'arm2_lo_{sd}', f'arm2_hand_{sd}']
        par = eb['spine_02']
        for i, n in enumerate(names):
            b = eb.new(n); b.head = Vector(j[i]); b.tail = Vector(j[i + 1]); b.parent = par; b.use_connect = i > 0; par = b
        t = np.clip(((Q - root) @ ax) / L, 0, 1)
        chains[sd] = (sel, t, names, fe, fw)
        print('FOURARMS', sd, len(sel), 'verts, length', round(float(L), 3))
    bpy.ops.object.mode_set(mode='OBJECT')
    for sd, (sel, t, names, fe, fw) in chains.items():
        for n in names: me.vertex_groups.new(name=n)
        gi = {g.name: g for g in me.vertex_groups}
        for g in me.vertex_groups: g.remove(sel)
        sm = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
        for vi, tt in zip(sel, t):
            w_lo = sm(tt, fe - 0.05, fe + 0.05) * (1 - sm(tt, fw - 0.04, fw + 0.03)); w_hd = sm(tt, fw - 0.04, fw + 0.03); w_up = 1 - w_lo - w_hd
            w_sp = (1 - sm(tt, 0.0, 0.12)) * 0.6   # blend into the chest at the attachment so the shoulder doesn't tear
            for n, w in ((names[0], w_up * (1 - w_sp)), (names[1], w_lo), (names[2], w_hd), ('spine_02', w_up * w_sp)):
                if w > 0.01: gi[n].add([vi], float(w), 'REPLACE')
    bpy.context.view_layer.objects.active = me
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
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
# ---- --clean R: Tripo paints thin dark scribbles along the edges of light cloth/skin. A grey closing (max then min over a
# (2R+1)^2 window, R scaled to a 2048 texture) erases dark strokes thinner than the window; applied only where the result is light,
# so big dark areas (cape, hair, boots) and their outlines stay as painted.
if '--clean' in argv:
    import numpy as np
    R0 = opt('--clean', 2)
    done = set()
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type != 'TEX_IMAGE' or not n.image or n.image.name in done: continue
            if not any(l.to_socket.name == 'Base Color' for l in n.outputs['Color'].links): continue
            im = n.image; w, h = im.size; done.add(im.name)
            A = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4); rgb = A[..., :3]
            R = max(1, round(R0 * w / 2048))
            def win(x, f):
                o = x.copy()
                for dy in range(-R, R + 1):
                    for dx in range(-R, R + 1):
                        if dx or dy: o = f(o, np.roll(np.roll(x, dy, 0), dx, 1))
                return o
            C = win(win(rgb, np.maximum), np.minimum)
            lum = lambda c: c[..., 0] * 0.3 + c[..., 1] * 0.59 + c[..., 2] * 0.11
            lc, lo = lum(C), lum(rgb)
            k = np.clip((lc - 0.32) / 0.12, 0, 1) * np.clip((lc - lo - 0.06) / 0.1, 0, 1)
            rgb[:] = rgb + (C - rgb) * k[..., None]
            im.pixels[:] = A.ravel(); im.update(); print('CLEAN', im.name, w, 'R', R, 'touched %.1f%%' % (100 * float((k > 0.5).mean())))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_skins=True, export_yup=True, export_extras=True,
                          use_selection=True, export_image_format='AUTO')
print('DONE', OUT, 'height', H, 'scale', round(s, 4))
