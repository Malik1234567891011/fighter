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

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();
const distToLine = (p: THREE.Vector3, o: THREE.Vector3, d: THREE.Vector3) => _w.copy(p).sub(o).addScaledVector(d, -_w.copy(p).sub(o).dot(d)).length();

/** Grip solver: closes the hand around a real handle instead of curling by preset angles.
 *  1. the handle (a weapon's local y axis) is laid across the palm, just under the knuckles, gripY metres below its guard;
 *  2. each finger joint, knuckle first, bends toward the palm until the next joint (or the fingertip) touches the
 *     handle surface (radius r + skin), or stops getting closer.
 *  Must run with the hand in its rest pose (the Fist's base); the result is stored as the Fist's curls so apply()
 *  reproduces it every frame, and the weapon rides the hand bone, so the grip is pose-independent. */
export function solveGrip(hero: HeroModel, fist: Fist, weapon: THREE.Object3D, gripY: number, r: number, side: 'l' | 'r' = 'r', place = true, keepAim = false, flip = false) {
  const g = (n: string) => hero.bones.get(`${n}_${side}`)!, P = (n: string) => g(n).getWorldPosition(new THREE.Vector3());
  for (const j of fist.joints) j.b.quaternion.copy(j.base);
  hero.root.updateMatrixWorld(true);
  const wrist = P('hand'), kn = P('index_01').add(P('middle_01')).add(P('ring_01')).add(P('pinky_01')).multiplyScalar(0.25);
  const along = kn.clone().sub(wrist).normalize(), across = P('index_01').sub(P('pinky_01'));
  across.addScaledVector(along, -across.dot(along)).normalize();
  // palm side = where the fingertips go under the Fist's verified curl convention (about index->pinky, mirrored for the left hand)
  const n = (() => { const b = g('middle_01'), j = fist.joints.find(x => x.b === b)!, t0 = P('middle_03');
    const la = across.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    b.quaternion.copy(j.base).multiply(new THREE.Quaternion().setFromAxisAngle(la, 0.4 * (side === 'l' ? -1 : 1))); hero.root.updateMatrixWorld(true);
    const d = P('middle_03').sub(t0); b.quaternion.copy(j.base); hero.root.updateMatrixWorld(true); return d.addScaledVector(along, -d.dot(along)).normalize(); })();
  const dbg: any = { n: 0 };
  // 1. lay the handle in the palm (place), or for a supporting hand find where the handle already runs past it (wrap only)
  let H: THREE.Vector3, ax2: THREE.Vector3, snap = new THREE.Vector3();
  if (place) {
    const gk = (new URLSearchParams(location.search).get('gk')?.split(',').map(Number)) ?? [0.86, 0.012];   // [wrist->knuckle fraction, gap off the palm]
    H = wrist.clone().lerp(kn, gk[0]).addScaledVector(n, r + gk[1]);
    const o = weapon.localToWorld(new THREE.Vector3()), ax = weapon.localToWorld(new THREE.Vector3(0, 1, 0)).sub(o).normalize();
    // keepAim: keep the blade pointing as the pose had it, only squared off across the fingers (a handle can't run along them)
    const tgt = keepAim ? ax.clone().addScaledVector(along, -ax.dot(along)).normalize() : flip ? across.clone().negate() : across;
    _q.setFromUnitVectors(ax, tgt); const pw = weapon.parent!.getWorldQuaternion(new THREE.Quaternion());
    const ww = weapon.getWorldQuaternion(new THREE.Quaternion()); weapon.quaternion.copy(pw.clone().invert().multiply(_q.multiply(ww)));
    weapon.updateMatrixWorld(true);
    ax2 = weapon.localToWorld(new THREE.Vector3(0, 1, 0)).sub(weapon.localToWorld(new THREE.Vector3())).normalize();
    weapon.position.copy(weapon.parent!.worldToLocal(H.clone().addScaledVector(ax2, -gripY))); weapon.updateMatrixWorld(true);
  } else {
    const o = weapon.localToWorld(new THREE.Vector3()); ax2 = weapon.localToWorld(new THREE.Vector3(0, 1, 0)).sub(o).normalize();
    // the hole of this fist; the caller moves the hand by the returned offset so the handle runs through it
    H = wrist.clone().lerp(kn, 0.86).addScaledVector(n, r + 0.012);
    snap = o.clone().addScaledVector(ax2, H.clone().sub(o).dot(ax2)).sub(H);
  }
  // 2. wrap each finger around the line (H, ax2)
  const touch = r + 0.009;
  const bend = (b: THREE.Bone, child: () => THREE.Vector3, axisW: THREE.Vector3, max: number, fixed = 0): number => {
    const j = fist.joints.find(x => x.b === b); if (!j) return 0;
    const wq = b.getWorldQuaternion(new THREE.Quaternion()); const la = axisW.clone().applyQuaternion(wq.invert()).normalize();
    // pick the bend direction that moves the child toward the palm side
    const c0 = child(); b.quaternion.copy(j.base).multiply(_q.setFromAxisAngle(la, 0.2)); b.updateMatrixWorld(true);
    const sgn = fixed || (child().sub(c0).dot(n) > 0 ? 1 : -1);
    let best = 0, bd = 1e9;
    for (let a = 0; a <= max; a += 0.04) {
      b.quaternion.copy(j.base).multiply(_q.setFromAxisAngle(la, a * sgn)); b.updateMatrixWorld(true);
      const d = distToLine(child(), H, ax2); if (d < bd - 1e-4) { bd = d; best = a; } else if (d > bd + 0.004) break;
      if (d <= touch) { best = a; break; }
    }
    b.quaternion.copy(j.base).multiply(_q.setFromAxisAngle(la, best * sgn)); b.updateMatrixWorld(true);
    j.curl.copy(j.base).invert().multiply(b.quaternion); dbg[b.name] = +(best * sgn).toFixed(2) + '@' + bd.toFixed(3); return sgn;
  };
  let fsg = 1;
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const b1 = g(`${f}_01`), b2 = g(`${f}_02`), b3 = g(`${f}_03`);
    const tip = () => { const p3 = b3.getWorldPosition(new THREE.Vector3()), p2 = b2.getWorldPosition(new THREE.Vector3()); return p3.clone().add(p3.sub(p2).multiplyScalar(0.85)); };
    // all three joints of a finger flex the same way: the knuckle's direction (toward the palm) is reused down the chain
    const sg = bend(b1, () => b2.getWorldPosition(new THREE.Vector3()), ax2, 1.6); fsg = sg;
    bend(b2, () => b3.getWorldPosition(new THREE.Vector3()), ax2, 1.9, sg);
    bend(b3, tip, ax2, 1.6, sg);
  }
  // thumb closes over the fingers from the other side of the handle
  const t2 = g('thumb_02'), t3 = g('thumb_03');
  const ttip = () => { const p3 = t3.getWorldPosition(new THREE.Vector3()), p2 = t2.getWorldPosition(new THREE.Vector3()); return p3.clone().add(p3.sub(p2).multiplyScalar(0.8)); };
  bend(t2, () => t3.getWorldPosition(new THREE.Vector3()), ax2, 1.0); bend(t3, ttip, ax2, 1.0);
  ((window as any).__gripDbg ??= {})[hero.root.name || weapon.uuid.slice(0, 4)] = dbg;
  return snap;
}

/** the hole of a closed fist (where a handle of radius r runs), from the hand's bones: just under the knuckles, off the palm */
export function fistHoleOf(hero: HeroModel, side: 'l' | 'r', r: number) {
  const P = (n: string) => hero.bones.get(`${n}_${side}`)!.getWorldPosition(new THREE.Vector3());
  hero.root.updateMatrixWorld(true);
  const wrist = P('hand'), kn = P('index_01').add(P('middle_01')).add(P('ring_01')).add(P('pinky_01')).multiplyScalar(0.25);
  // palm side: from the curled fingertips (they sit on the palm side of the knuckle line once the fist is closed)
  const along = kn.clone().sub(wrist).normalize(), tip = P('middle_03').sub(kn);
  const n = tip.addScaledVector(along, -tip.dot(along)).normalize();
  return wrist.lerp(kn, 0.86).addScaledVector(n, r + 0.012);
}
