import * as THREE from 'three';
import type { HeroModel } from './Hero';
import type { Weapon } from '../game/Weapon';

/** Pose-driven sword animation. A swing is a few strong key poses (anticipation, strike, follow-through, settle)
 *  joined by per-segment easing. Each key places the blade (grip point + direction in character space), the hips
 *  (yaw/drop/lean), chest twist and a front-foot step. Every frame the rig takes the base (mocap) pose and:
 *   hips -> spine twist (chest lags the hips) -> head counter-rotation -> both hands IK'd onto the hilt -> feet re-planted.
 *  The edge turns to face the direction the blade is moving, so cuts always lead with the edge.
 *  Character space: x = character's RIGHT, y = up, z = forward (metres, for a 1.8 m hero; scaled by height). */

export type Ease = 'lin' | 'inout' | 'in' | 'out' | 'snap' | 'whip' | 'back';
const EASE: Record<Ease, (u: number) => number> = {
  lin: u => u,
  inout: u => u * u * (3 - 2 * u),
  in: u => u * u * u,
  out: u => 1 - Math.pow(1 - u, 3),
  snap: u => 1 - Math.pow(1 - u, 5),                       // very fast start, long settle
  whip: u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2 * 0.98 + 0.0 * u, // accelerate then brake
  back: u => { const c = 1.6; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); },  // overshoot
};

export interface BladeKey {
  t: number; ease?: Ease;
  grip: [number, number, number];          // right-hand grip: right, up, forward
  yaw: number; pitch: number;              // blade direction (degrees): yaw 0 = forward, + = to the character's right; pitch + = up
  hips?: [number, number, number];         // yaw (deg, + turns toward the right side), drop (m), lean forward (deg)
  chest?: number;                          // extra chest twist (deg) on top of hips
  step?: number;                           // front (left) foot forward (m)
  roll?: number;                           // edge roll offset (deg) when the blade is still
  spin?: number;                           // whole-body turn (deg, + = clockwise seen from above), feet included
  palm?: number;                           // one-hand rigs: 0..1 drives the free hand into a forward palm strike
  off?: [number, number, number];          // one-hand rigs: explicit off-hand position (right, up, forward)
  offF?: [number, number];                 // off-hand finger direction (yaw, pitch)
  offP?: [number, number];                 // off-hand palm normal (yaw, pitch)
  flat?: number;                           // 0..1 straighten the off-hand fingers (knife hand)
  arch?: number;                           // chest lift (deg, + = chest up / back straight, - = hunch)
}
export interface BladeAnim { keys: BladeKey[]; blendIn?: number; blendOut?: number }

const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const D2R = Math.PI / 180;
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

function dirFrom(yaw: number, pitch: number, out = new THREE.Vector3()) {
  // character space: +x right, +z forward
  const cy = Math.cos(pitch * D2R); return out.set(Math.sin(yaw * D2R) * cy, Math.sin(pitch * D2R), Math.cos(yaw * D2R) * cy);
}
function sampleKeys(keys: BladeKey[], t: number) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const span = Math.max(b.t - a.t, 1e-5), u0 = THREE.MathUtils.clamp((t - a.t) / span, 0, 1), u = EASE[b.ease ?? 'inout'](u0);
  const L = (x: number, y: number) => x + (y - x) * u;
  // grip on a Catmull-Rom curve through neighbours so the hands travel in arcs, not straight lines
  const p0 = keys[Math.max(i - 1, 0)].grip, p1 = a.grip, p2 = b.grip, p3 = keys[Math.min(i + 2, keys.length - 1)].grip;
  const cr = (k: number) => { const t2 = u * u, t3 = t2 * u; return 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3); };
  const ha = a.hips ?? [0, 0, 0], hb = b.hips ?? [0, 0, 0];
  return {
    grip: [cr(0), cr(1), cr(2)] as [number, number, number],
    yaw: L(a.yaw, b.yaw), pitch: L(a.pitch, b.pitch),
    hips: [L(ha[0], hb[0]), L(ha[1], hb[1]), L(ha[2], hb[2])] as [number, number, number],
    chest: L(a.chest ?? 0, b.chest ?? 0), step: L(a.step ?? 0, b.step ?? 0), roll: L(a.roll ?? 0, b.roll ?? 0), spin: L(a.spin ?? 0, b.spin ?? 0), palm: L(a.palm ?? 0, b.palm ?? 0),
    off: (a.off || b.off) ? [0, 1, 2].map(j => L((a.off ?? b.off!)[j], (b.off ?? a.off!)[j])) as [number, number, number] : undefined,
    offF: (a.offF || b.offF) ? [L((a.offF ?? b.offF!)[0], (b.offF ?? a.offF!)[0]), L((a.offF ?? b.offF!)[1], (b.offF ?? a.offF!)[1])] as [number, number] : undefined,
    offP: (a.offP || b.offP) ? [L((a.offP ?? b.offP!)[0], (b.offP ?? a.offP!)[0]), L((a.offP ?? b.offP!)[1], (b.offP ?? a.offP!)[1])] as [number, number] : undefined,
    flat: L(a.flat ?? 0, b.flat ?? 0), arch: L(a.arch ?? 0, b.arch ?? 0),
  };
}

/** two-bone IK in world space: rotate `upper` and `lower` so `end` reaches `target`, elbow toward `pole` */
export function twoBone(upper: THREE.Bone, lower: THREE.Bone, end: THREE.Bone, target: THREE.Vector3, pole: THREE.Vector3) {
  const S = upper.getWorldPosition(new THREE.Vector3()), E0 = lower.getWorldPosition(new THREE.Vector3()), W0 = end.getWorldPosition(new THREE.Vector3());
  const a = S.distanceTo(E0), b = E0.distanceTo(W0);
  const toT = target.clone().sub(S); let d = toT.length();
  d = THREE.MathUtils.clamp(d, Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const dir = toT.normalize();
  // elbow position: along dir by x, offset toward the pole by h
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(a * a - x * x, 0));
  const pdir = pole.clone().sub(S); pdir.addScaledVector(dir, -pdir.dot(dir)).normalize();
  const E = S.clone().addScaledVector(dir, x).addScaledVector(pdir, h);
  const T = S.clone().addScaledVector(dir, d);
  alignBone(upper, E0.clone().sub(S).normalize(), E.clone().sub(S).normalize());
  lower.updateWorldMatrix(true, false);
  const E1 = lower.getWorldPosition(new THREE.Vector3()), W1 = end.getWorldPosition(new THREE.Vector3());
  alignBone(lower, W1.sub(E1).normalize(), T.sub(E1).normalize());
  end.updateWorldMatrix(true, false);
}
/** rotate bone (in world terms) so world direction `from` becomes `to` */
function alignBone(bone: THREE.Bone, from: THREE.Vector3, to: THREE.Vector3) {
  const r = _q.setFromUnitVectors(from, to);
  const pw = bone.parent!.getWorldQuaternion(_q2.identity());
  const bw = bone.getWorldQuaternion(new THREE.Quaternion());
  const nw = r.clone().multiply(bw);
  bone.quaternion.copy(pw.invert().multiply(nw));
  bone.updateWorldMatrix(false, true);
}
export function setWorldQuat(bone: THREE.Bone, wq: THREE.Quaternion) {
  const pw = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pw.invert().multiply(wq)); bone.updateWorldMatrix(false, true);
}
/** rotate a bone about a world axis by angle (keeps children) */
export function rotWorld(bone: THREE.Bone, axis: THREE.Vector3, ang: number) {
  if (!ang) return;
  const bw = bone.getWorldQuaternion(new THREE.Quaternion());
  setWorldQuat(bone, new THREE.Quaternion().setFromAxisAngle(axis, ang).multiply(bw));
}

export class BladeRig {
  B: Record<string, THREE.Bone> = {};
  /** one-handed blade: the left hand counterbalances instead of gripping */
  oneHand = false;
  rightRel = new THREE.Matrix4(); leftRel = new THREE.Matrix4(); weaponLocal = new THREE.Matrix4();
  anim: BladeAnim | null = null; t = 0; w = 0; fading = false; fadeT = 0;
  scale = 1;                     // hero height / 1.8
  edge = new THREE.Vector3(1, 0, 0); prevTip = new THREE.Vector3(); hasPrev = false;
  /** last solved blade (world) for trails/hit tests */
  tipW = new THREE.Vector3(); baseW = new THREE.Vector3();
  constructor(public hero: HeroModel, public weapon: Weapon, heightM = 1.8) {
    for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'])
      this.B[n] = hero.bones.get(n)!;
    this.scale = heightM / 1.8;
    for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const i of [1, 2, 3]) { const b = hero.bones.get(`${f}_0${i}_l`); if (b) this.fingersL.push({ b, rest: b.quaternion.clone() }); }
  }
  private fingersL: { b: THREE.Bone; rest: THREE.Quaternion }[] = [];
  /** orient a hand so its fingers point along F and its palm faces P (world) */
  private orientHand(hand: THREE.Bone, F: THREE.Vector3, P: THREE.Vector3, w: number) {
    const g = (n: string) => this.hero.bones.get(n);
    const mid = g('middle_01_l'), idx = g('index_01_l'), pk = g('pinky_01_l'); if (!mid || !idx || !pk) return;
    hand.updateWorldMatrix(true, true);
    const h = hand.getWorldPosition(new THREE.Vector3());
    const f0 = mid.getWorldPosition(new THREE.Vector3()).sub(h).normalize();
    const s0 = idx.getWorldPosition(new THREE.Vector3()).sub(pk.getWorldPosition(new THREE.Vector3()));
    const p0 = new THREE.Vector3().crossVectors(f0, s0).normalize();
    const Pn = P.clone().addScaledVector(F, -P.dot(F)).normalize();
    const A = new THREE.Matrix4().makeBasis(f0, p0, new THREE.Vector3().crossVectors(f0, p0));
    const Bm = new THREE.Matrix4().makeBasis(F, Pn, new THREE.Vector3().crossVectors(F, Pn));
    const Rq = new THREE.Quaternion().setFromRotationMatrix(Bm.multiply(A.transpose()));
    const cur = hand.getWorldQuaternion(new THREE.Quaternion());
    setWorldQuat(hand, cur.clone().slerp(Rq.multiply(cur), w));
  }
  /** call once after attachWeapon in the reference pose: records both hands relative to the weapon */
  calibrate() {
    this.hero.root.updateMatrixWorld(true);
    const ww = this.weapon.obj.matrixWorld.clone(), inv = ww.clone().invert();
    this.rightRel.multiplyMatrices(inv, this.B.hand_r.matrixWorld);
    this.leftRel.multiplyMatrices(inv, this.B.hand_l.matrixWorld);
    this.weaponLocal.copy(this.weapon.obj.matrix);
    const rq = this.hero.root.getWorldQuaternion(new THREE.Quaternion()), hq = this.B.Head.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.headFwd.set(0, 0, 1).applyQuaternion(rq).applyQuaternion(hq);
  }
  headFwd = new THREE.Vector3(0, 0, 1);
  /** one-handed hero: eyes level on the target whatever the spine does (0 = off) */
  headLock = 0; headTilt = 22;   // + = chin down (deg)
  /** blade line (world) at time t of the current anim, from the keys alone (no IK): used for smooth trails */
  bladeAt(t: number, base: THREE.Vector3, tip: THREE.Vector3) {
    if (!this.anim) return false;
    const k = sampleKeys(this.anim.keys, Math.min(t, this.anim.keys[this.anim.keys.length - 1].t));
    const m = this.hero.model; m.updateWorldMatrix(true, false);
    const q = m.getWorldQuaternion(new THREE.Quaternion()), ws = m.getWorldScale(new THREE.Vector3()).x, s = this.scale;
    // spin at time t (the model may currently be rotated by the spin of 'now'; undo it and apply t's)
    const spinNow = m.rotation.y, spinT = -(k.spin ?? 0) * D2R;
    const fix = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spinT - spinNow);
    const G = new THREE.Vector3(-k.grip[0] * s, k.grip[1] * s, k.grip[2] * s).divideScalar(ws).applyQuaternion(fix);
    m.localToWorld(G);
    const Dc = dirFrom(k.yaw, k.pitch); const D = new THREE.Vector3(-Dc.x, Dc.y, Dc.z).applyQuaternion(fix).applyQuaternion(q).normalize();
    base.copy(G).addScaledVector(D, 0.08); tip.copy(G).addScaledVector(D, this.weapon.length);
    return true;
  }
  play(a: BladeAnim) { this.anim = a; this.t = 0; this.fading = false; this.hasPrev = false; }
  stop(fade = 0.12) { if (this.anim) { this.fading = true; this.fadeT = fade; } }
  get active() { return !!this.anim; }
  /** apply on top of the current (mixer) pose. call after mixer update, before render. dt advances the anim */
  private saved: { b: THREE.Bone; p: THREE.Vector3; q: THREE.Quaternion }[] = [];
  /** put back the base pose we overwrote (three's mixer skips rewriting unchanged values, so edits would stack) */
  restore() { for (const s of this.saved) { s.b.position.copy(s.p); s.b.quaternion.copy(s.q); } this.saved.length = 0; if (this.hero.model.rotation.y) { this.hero.model.rotation.y = 0; this.hero.model.updateMatrixWorld(true); } }
  apply(dt: number, tSet?: number) {
    this.restore();
    if (!this.anim) return;
    if (tSet !== undefined) this.t = tSet - dt;
    for (const b of Object.values(this.B)) this.saved.push({ b, p: b.position.clone(), q: b.quaternion.clone() });
    for (const f of this.fingersL) this.saved.push({ b: f.b, p: f.b.position.clone(), q: f.b.quaternion.clone() });
    const A = this.anim; this.t += dt;
    if (this.fading) { this.w -= dt / Math.max(this.fadeT, 1e-3); if (this.w <= 0) { this.anim = null; this.w = 0; return; } }
    else this.w = Math.min(1, this.w + dt / (A.blendIn ?? 0.05));
    const last = A.keys[A.keys.length - 1];
    const k = sampleKeys(A.keys, Math.min(this.t, last.t));
    const kLag = sampleKeys(A.keys, Math.max(0, Math.min(this.t - 0.025, last.t)));   // chest follows the hips
    const w = this.w, s = this.scale;
    // whole-body spin turns the model (feet included) before anything is solved
    if (k.spin) { this.hero.model.rotation.y = -k.spin * D2R * w; }
    this.hero.root.updateMatrixWorld(true);
    const root = this.hero.model;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())).normalize();
    const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
    const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(rootQ), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rootQ);
    const toWorld = (p: number[]) => root.localToWorld(new THREE.Vector3(-p[0] * s, p[1] * s, p[2] * s).divideScalar(root.getWorldScale(new THREE.Vector3()).x));
    // feet before we move the hips
    const fl = this.B.foot_l.getWorldPosition(new THREE.Vector3()), fr = this.B.foot_r.getWorldPosition(new THREE.Vector3());
    const flq = this.B.foot_l.getWorldQuaternion(new THREE.Quaternion()), frq = this.B.foot_r.getWorldQuaternion(new THREE.Quaternion());
    // hips
    const pv = this.B.pelvis;
    rotWorld(pv, up, -k.hips[0] * D2R * w);
    rotWorld(pv, right, k.hips[2] * D2R * w);
    const pw = pv.getWorldPosition(new THREE.Vector3()); pw.addScaledVector(up, -k.hips[1] * s * w).addScaledVector(fwd, k.step * (this.oneHand ? 0.55 : 0.35) * s * w);
    pv.position.copy(pv.parent!.worldToLocal(pw)); pv.updateWorldMatrix(false, true);
    // spine twist distributed, chest lags; head counter-rotates to keep eyes on the target
    const twist = -(kLag.chest + kLag.hips[0] * 0.15) * D2R * w;
    for (const n of ['spine_01', 'spine_02', 'spine_03']) rotWorld(this.B[n], up, twist / 3);
    if (k.arch) { const rt = new THREE.Vector3(-1, 0, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())); for (const n of ['spine_01', 'spine_02', 'spine_03']) rotWorld(this.B[n], rt, k.arch * D2R * w / 3); rotWorld(this.B.Head, rt, -k.arch * D2R * w * 0.5); }
    const totalYaw = -(k.hips[0] + kLag.chest) * D2R * w;
    rotWorld(this.B.neck_01, up, -totalYaw * 0.45); rotWorld(this.B.Head, up, -totalYaw * 0.3);
    if (this.headLock > 0) {
      const H = this.B.Head; H.updateWorldMatrix(true, false);
      const cur = this.headFwd.clone().applyQuaternion(H.getWorldQuaternion(new THREE.Quaternion())).normalize();
      const want = fwd.clone().applyAxisAngle(right, -this.headTilt * D2R).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(cur, want);
      const qn = new THREE.Quaternion().slerp(q, this.headLock * w);
      setWorldQuat(H, qn.multiply(H.getWorldQuaternion(new THREE.Quaternion())));
    }
    // blade frame in world
    const G = toWorld(k.grip);
    const Dc = dirFrom(k.yaw, k.pitch); const D = new THREE.Vector3(-Dc.x, Dc.y, Dc.z).applyQuaternion(rootQ).normalize();
    // edge follows the motion of the tip
    const tip = G.clone().addScaledVector(D, this.weapon.length);
    if (this.hasPrev) {
      const vel = tip.clone().sub(this.prevTip); vel.addScaledVector(D, -vel.dot(D));
      if (vel.length() > 0.004) this.edge.lerp(vel.normalize(), Math.min(1, 0.55)).normalize();
    } else { this.edge.copy(fwd).addScaledVector(up, -0.6).normalize(); }
    this.prevTip.copy(tip); this.hasPrev = true;
    const E = this.edge.clone().addScaledVector(D, -this.edge.dot(D)).normalize();
    if (k.roll) E.applyAxisAngle(D, k.roll * D2R);
    const Z = new THREE.Vector3().crossVectors(E, D);
    const Wm = new THREE.Matrix4().makeBasis(E, D, Z).setPosition(G);
    // hand targets from the calibrated grip
    const hr = new THREE.Matrix4().multiplyMatrices(Wm, this.rightRel), hl = new THREE.Matrix4().multiplyMatrices(Wm, this.leftRel);
    const hrP = new THREE.Vector3(), hrQ = new THREE.Quaternion(), hlP = new THREE.Vector3(), hlQ = new THREE.Quaternion(), sc = new THREE.Vector3();
    hr.decompose(hrP, hrQ, sc); hl.decompose(hlP, hlQ, sc);
    // blend targets with the base pose by weight
    const baseR = this.B.hand_r.getWorldPosition(new THREE.Vector3()), baseL = this.B.hand_l.getWorldPosition(new THREE.Vector3());
    const baseRQ = this.B.hand_r.getWorldQuaternion(new THREE.Quaternion()), baseLQ = this.B.hand_l.getWorldQuaternion(new THREE.Quaternion());
    hrP.lerpVectors(baseR, hrP, w); hlP.lerpVectors(baseL, hlP, w); hrQ.copy(baseRQ.clone().slerp(hrQ, w)); hlQ.copy(baseLQ.clone().slerp(hlQ, w));
    // elbows: down and out, a little behind
    const chest = this.B.spine_03.getWorldPosition(new THREE.Vector3());
    const poleR = chest.clone().addScaledVector(right, 0.6 * s).addScaledVector(up, -0.9 * s).addScaledVector(fwd, -0.2 * s);
    const poleL = chest.clone().addScaledVector(right, -0.6 * s).addScaledVector(up, -0.9 * s).addScaledVector(fwd, -0.2 * s);
    twoBone(this.B.upperarm_r, this.B.lowerarm_r, this.B.hand_r, hrP, poleR); setWorldQuat(this.B.hand_r, hrQ);
    if (this.oneHand) {
      // off hand: low and back, counter to the blade (balance), or a straight palm strike when keyed
      const gOff = G.clone().sub(chest);
      const bal = chest.clone().addScaledVector(right, -0.26 * s).addScaledVector(up, -0.32 * s).addScaledVector(fwd, 0.08 * s).addScaledVector(gOff, -0.3);
      const palmP = chest.clone().addScaledVector(fwd, 0.84 * s).addScaledVector(right, -0.08 * s).addScaledVector(up, 0.02 * s);
      const pk = k.palm ?? 0;
      if (k.off) bal.copy(toWorld(k.off));
      hlP.lerpVectors(baseL, bal.lerp(palmP, pk), w);
      const palmQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), fwd.clone().negate(), up));
      hlQ.copy(baseLQ).slerp(palmQ, w * pk);
    }
    const poleOff = this.oneHand && k.off ? chest.clone().addScaledVector(right, -0.3 * s).addScaledVector(up, -0.9 * s).addScaledVector(fwd, -0.15 * s) : poleL;
    twoBone(this.B.upperarm_l, this.B.lowerarm_l, this.B.hand_l, hlP, poleOff); setWorldQuat(this.B.hand_l, hlQ);
    if (this.oneHand && k.offF && k.offP) {
      const tw = (d: number[]) => { const c = dirFrom(d[0], d[1]); return new THREE.Vector3(-c.x, c.y, c.z).applyQuaternion(rootQ).normalize(); };
      this.orientHand(this.B.hand_l, tw(k.offF), tw(k.offP), w * (1 - (k.palm ?? 0)));
      if (k.flat) for (const f of this.fingersL) f.b.quaternion.slerp(f.rest, k.flat * w);
    }
    // feet: back foot stays, front foot steps forward along facing
    const flT = fl.clone().addScaledVector(fwd, k.step * s * w);
    const kneeFwd = (f: THREE.Vector3) => f.clone().addScaledVector(fwd, 0.8 * s).addScaledVector(up, 0.5 * s);
    twoBone(this.B.thigh_l, this.B.calf_l, this.B.foot_l, flT, kneeFwd(flT)); setWorldQuat(this.B.foot_l, flq);
    twoBone(this.B.thigh_r, this.B.calf_r, this.B.foot_r, fr, kneeFwd(fr)); setWorldQuat(this.B.foot_r, frq);
    // blade (world) for fx
    this.baseW.copy(G).addScaledVector(D, 0.08); this.tipW.copy(tip);
    void _m; void _v; void _v2;
  }
}
