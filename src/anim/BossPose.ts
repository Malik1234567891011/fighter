import * as THREE from 'three';
import type { HeroModel } from './Hero';
import { rotWorld, twoBone, setWorldQuat } from './BladeRig';

const D2R = Math.PI / 180;
export interface PoseWant { twist: number; lean: number; drop: number; armDown: number; headDown: number }
const ZERO: PoseWant = { twist: 0, lean: 0, drop: 0, armDown: 0, headDown: 0 };

/** Procedural exaggeration layer on top of a boss's mocap: loads the body on wind-ups, whips it through on strikes,
 *  and collapses it when broken. Pelvis drops with knees re-solved so the feet stay planted. */
export class BossPose {
  private saved: { b: THREE.Bone; p: THREE.Vector3; q: THREE.Quaternion }[] = [];
  private cur: PoseWant = { ...ZERO };
  private B: Record<string, THREE.Bone> = {};
  constructor(private hero: HeroModel) {
    for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'upperarm_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r']) { const b = hero.bones.get(n); if (b) this.B[n] = b; }
  }
  restore() { for (const s of this.saved) { s.b.position.copy(s.p); s.b.quaternion.copy(s.q); } this.saved.length = 0; }
  private save() { for (const b of Object.values(this.B)) this.saved.push({ b, p: b.position.clone(), q: b.quaternion.clone() }); }
  /** soft cap on how far the trunk folds (pelvis->head from vertical): AI takes of heavy swings fold the body past 90deg, which reads goofy.
   *  Below soft passes untouched; beyond it only `keep` of the excess survives. Rotation spread over the three spine joints. */
  leanCap(softDeg = 45, keep = 0.3) {
    const B = this.B, head = this.hero.bones.get('Head'); if (!B.pelvis || !B.spine_01 || !head) return;
    for (let it = 0; it < 2; it++) {
      this.hero.model.updateMatrixWorld(true);
      const p = B.pelvis.getWorldPosition(new THREE.Vector3()), d = head.getWorldPosition(new THREE.Vector3()).sub(p), up = new THREE.Vector3(0, 1, 0);
      const a = d.angleTo(up), soft = softDeg * D2R; if (a <= soft + 0.01) return;
      const target = soft + (a - soft) * keep, axis = new THREE.Vector3().crossVectors(d, up).normalize();
      if (!this.saved.length) this.save();
      const delta = (a - target) * (it === 0 ? 1 : 0.9);
      for (const n of ['spine_01', 'spine_02', 'spine_03']) if (B[n]) rotWorld(B[n], axis, delta / 3);
    }
    this.hero.model.updateMatrixWorld(true);
  }
  apply(dt: number, want: PoseWant, rate: number) {
    this.restore(); if (!this.B.pelvis || !this.B.spine_01) return;
    const k = 1 - Math.exp(-dt * rate), c = this.cur as any, w = want as any;
    for (const key of Object.keys(ZERO)) c[key] += (w[key] - c[key]) * k;
    if (Math.abs(c.twist) + Math.abs(c.lean) + c.drop + c.armDown + c.headDown < 0.01) return;
    this.save();
    const root = this.hero.model; root.updateMatrixWorld(true);
    const rq = root.getWorldQuaternion(new THREE.Quaternion());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rq).normalize(), right = new THREE.Vector3(-1, 0, 0).applyQuaternion(rq), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq);
    const s = 1;
    const fl = this.B.foot_l?.getWorldPosition(new THREE.Vector3()), fr = this.B.foot_r?.getWorldPosition(new THREE.Vector3());
    const flq = this.B.foot_l?.getWorldQuaternion(new THREE.Quaternion()), frq = this.B.foot_r?.getWorldQuaternion(new THREE.Quaternion());
    // pelvis: drop + a third of the twist
    const pv = this.B.pelvis;
    rotWorld(pv, up, -c.twist * 0.3 * D2R);
    const pw = pv.getWorldPosition(new THREE.Vector3()).addScaledVector(up, -c.drop * s);
    pv.position.copy(pv.parent!.worldToLocal(pw)); pv.updateWorldMatrix(false, true);
    // spine: the rest of the twist plus the lean, spread over three bones
    for (const n of ['spine_01', 'spine_02', 'spine_03']) { const b = this.B[n]; if (!b) continue; rotWorld(b, up, -c.twist * 0.7 / 3 * D2R); rotWorld(b, right, c.lean / 3 * D2R); }
    if (this.B.Head) rotWorld(this.B.Head, right, c.headDown * D2R);
    if (this.B.upperarm_r && c.armDown) rotWorld(this.B.upperarm_r, right, c.armDown * D2R);
    // feet stay where the mocap put them
    if (fl && fr && this.B.thigh_l && this.B.calf_l && this.B.thigh_r && this.B.calf_r) {
      const knee = (f: THREE.Vector3) => f.clone().addScaledVector(fwd, 0.9).addScaledVector(up, 0.5);
      twoBone(this.B.thigh_l, this.B.calf_l, this.B.foot_l, fl, knee(fl)); setWorldQuat(this.B.foot_l, flq!);
      twoBone(this.B.thigh_r, this.B.calf_r, this.B.foot_r, fr, knee(fr)); setWorldQuat(this.B.foot_r, frq!);
    }
  }
}
