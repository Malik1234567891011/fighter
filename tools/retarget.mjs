// Retarget Mixamo world-rotation dumps (tools/mx_dump.py) onto the UE-style hero skeleton used by our Tripo heroes.
// All heroes share joint rest rotations (the rig tool only translates joints), so one clip set fits every hero.
// usage: node tools/retarget.mjs <hero.glb> <dump_dir> <out_prefix> [clip...]
// Writes <out_prefix>.json (index) + <out_prefix>.bin (float32 keyframes).
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';

const [, , heroPath, dumpDir, outPrefix, ...only] = process.argv;
const L = ['l', 'Left'], R = ['r', 'Right'];
const MAP = { pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', Head: 'Head' };
for (const [s, S] of [L, R]) {
  Object.assign(MAP, {
    [`clavicle_${s}`]: `${S}Shoulder`, [`upperarm_${s}`]: `${S}Arm`, [`lowerarm_${s}`]: `${S}ForeArm`, [`hand_${s}`]: `${S}Hand`,
    [`thigh_${s}`]: `${S}UpLeg`, [`calf_${s}`]: `${S}Leg`, [`foot_${s}`]: `${S}Foot`, [`ball_${s}`]: `${S}ToeBase`,
  });
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const i of [1, 2, 3]) MAP[`${f}_0${i}_${s}`] = `${S}Hand${f[0].toUpperCase() + f.slice(1)}${i}`;
}

// --- hero skeleton (rest) from the glb's JSON chunk
const buf = fs.readFileSync(heroPath);
const gl = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString());
const joints = gl.skins[0].joints;
const parent = new Map();
gl.nodes.forEach((n, i) => (n.children || []).forEach(c => parent.set(c, i)));
const jset = new Set(joints);
const restLocalQ = new Map(), restLocalP = new Map(), restWorld = new Map();
const order = []; // parents first
const visit = i => { if (order.includes(i)) return; const p = parent.get(i); if (p !== undefined && jset.has(p)) visit(p); order.push(i); };
joints.forEach(visit);
const nodeWorld = i => { // world matrix of any node (incl. non-joint ancestors)
  const n = gl.nodes[i]; const m = new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
  const p = parent.get(i); return p === undefined ? m : nodeWorld(p).multiply(m);
};
for (const i of order) {
  const n = gl.nodes[i];
  restLocalQ.set(i, new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])));
  restLocalP.set(i, new THREE.Vector3(...(n.translation || [0, 0, 0])));
  const m = nodeWorld(i), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(); m.decompose(p, q, s);
  restWorld.set(i, { q, p, m });
}
const byName = new Map(order.map(i => [gl.nodes[i].name, i]));
const pelvis = byName.get('pelvis');
const pelvisParent = parent.get(pelvis);
const ppWorldInv = pelvisParent === undefined ? new THREE.Matrix4() : nodeWorld(pelvisParent).invert();
const ppWorldQ = new THREE.Quaternion(); if (pelvisParent !== undefined) nodeWorld(pelvisParent).decompose(new THREE.Vector3(), ppWorldQ, new THREE.Vector3());

// --- clips
const files = fs.readdirSync(dumpDir).filter(f => f.endsWith('.json') && (!only.length || only.includes(f.slice(0, -5)))).sort();
const index = { bones: order.map(i => gl.nodes[i].name).filter(n => MAP[n]), clips: {} };
const out = []; let off = 0;
const tmpQ = new THREE.Quaternion();
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(path.join(dumpDir, f), 'utf8'));
  const Q = a => new THREE.Quaternion(a[1], a[2], a[3], a[0]); // Blender lists w first
  const pre = Object.keys(d.rest).find(k => k.endsWith('Hips')).replace('Hips', '');
  const srcRestInv = {}; for (const [k, v] of Object.entries(d.rest)) srcRestInv[k] = Q(v.q).invert();
  const hipsRestP = new THREE.Vector3(...d.rest[pre + 'Hips'].p);
  const k = restWorld.get(pelvis).p.y / hipsRestP.y; // leg-length scale
  const nF = d.frames.length;
  const quat = {}; for (const b of index.bones) quat[b] = new Float32Array(nF * 4);
  const pelvisY = new Float32Array(nF * 3), rm = new Float32Array(nF * 2);
  let hip0 = null;
  d.frames.forEach((fr, fi) => {
    const world = new Map();
    for (const i of order) {
      const name = gl.nodes[i].name, src = MAP[name] && fr[pre + MAP[name]];
      const pw = parent.has(i) && world.has(parent.get(i)) ? world.get(parent.get(i)) : (parent.has(i) ? (() => { const q = new THREE.Quaternion(); nodeWorld(parent.get(i)).decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; })() : new THREE.Quaternion());
      let w;
      if (src) w = Q(src.q).multiply(srcRestInv[pre + MAP[name]]).multiply(restWorld.get(i).q);
      else w = pw.clone().multiply(restLocalQ.get(i));
      world.set(i, w);
      if (src) { const loc = pw.clone().invert().multiply(w); quat[name].set([loc.x, loc.y, loc.z, loc.w], fi * 4); }
    }
    const hp = new THREE.Vector3(...fr[pre + 'Hips'].p);
    if (!hip0) hip0 = hp.clone();
    // root motion: horizontal travel relative to frame 0 goes to the actor; the bone keeps only its sway around it
    rm[fi * 2] = (hp.x - hip0.x) / hipsRestP.y; rm[fi * 2 + 1] = (hp.z - hip0.z) / hipsRestP.y;  // in hip heights
    // hips offset from rest in WORLD space, in units of the source hip height (heroes rescale by their own); travel removed
    const H = hipsRestP.y;
    pelvisY.set([(hip0.x - hipsRestP.x) / H, (hp.y - hipsRestP.y) / H, (hip0.z - hipsRestP.z) / H], fi * 3);
    void tmpQ;
  });
  // keep the frame-0 horizontal offset of the hips (stance) on the bone; travel goes to rm
  const ent = { fps: d.fps, frames: nF, off, pelvisXZ0: [(hip0.x - hipsRestP.x) * k, (hip0.z - hipsRestP.z) * k] };
  for (const b of index.bones) { out.push(quat[b]); off += quat[b].length; }
  out.push(pelvisY); off += nF * 3; out.push(rm); off += nF * 2;
  index.clips[d.name] = ent;
  console.log('clip', d.name, nF, 'frames, travel', rm[(nF - 1) * 2].toFixed(2), rm[(nF - 1) * 2 + 1].toFixed(2), 'k', k.toFixed(3));
}
const all = new Float32Array(off); let o = 0; for (const a of out) { all.set(a, o); o += a.length; }
fs.writeFileSync(outPrefix + '.bin', Buffer.from(all.buffer));
fs.writeFileSync(outPrefix + '.json', JSON.stringify(index));
console.log('wrote', Object.keys(index.clips).length, 'clips,', (all.byteLength / 1e6).toFixed(2), 'MB');
