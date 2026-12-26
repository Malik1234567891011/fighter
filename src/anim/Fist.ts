import * as THREE from 'three';
import type { HeroModel } from './Hero';

/** Closes a hand into a fist by setting each finger joint to (base local rotation) x (curl about the knuckle axis).
 *  Absolute every call, so it can be re-applied on frames without a mixer step. */
export class Fist {
  joints: { b: THREE.Bone; base: THREE.Quaternion; curl: THREE.Quaternion }[] = [];
  constructor(hero: HeroModel, side: 'l' | 'r', sign = 1, amt = [1.35, 1.55, 1.1], thumb = [0.5, 0.85, 0.7]) {
    // the curl axis is measured index->pinky, which mirrors between hands: the left hand curls the opposite way about it
    if (side === 'l') sign = -sign;
    const g = (n: string) => hero.bones.get(`${n}_${side}`);
    hero.root.updateMatrixWorld(true);
    const P = (n: string) => g(n)!.getWorldPosition(new THREE.Vector3());
    const across = P('index_01').sub(P('pinky_01')).normalize();
    const along = P('middle_01').sub(g('hand') ? P('hand') : P('middle_01')).normalize();
    const add = (b: THREE.Bone | undefined, axisW: THREE.Vector3, ang: number) => {
      if (!b) return; const wq = b.getWorldQuaternion(new THREE.Quaternion());
      const la = axisW.clone().applyQuaternion(wq.clone().invert()).normalize();
      this.joints.push({ b, base: b.quaternion.clone(), curl: new THREE.Quaternion().setFromAxisAngle(la, ang * sign) });
    };
    for (const f of ['index', 'middle', 'ring', 'pinky']) for (let i = 1; i <= 3; i++) add(g(`${f}_0${i}`), across, amt[i - 1] * (f === 'index' ? 0.9 : 1));
    add(g('thumb_01'), along, thumb[0] * (side === 'r' ? -1 : 1)); add(g('thumb_02'), across, thumb[1]); add(g('thumb_03'), across, thumb[2]);
  }
  apply(w = 1) {
    for (const j of this.joints) { if (w >= 1) j.b.quaternion.copy(j.base).multiply(j.curl); else j.b.quaternion.copy(j.base).multiply(new THREE.Quaternion().slerp(j.curl, w)); }
  }
}
