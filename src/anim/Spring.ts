import * as THREE from 'three';

/** Spring-bone cloth: chains of bones named `spr_<chain>_<i>` (added by tools/hero_cloth.py) are simulated as verlet particles in
 *  world space after the animation mixer has posed the skeleton. Each particle is pulled toward where the animation would put it
 *  (stiffness), keeps its own momentum (so the cloth lags, swings and overshoots), falls under gravity, feels the wind, keeps
 *  its segment length, and is pushed out of capsule colliders around the legs and body. The bones are then rotated so each
 *  points at its child particle: the skinned cloth follows. Chain params can ride in the bone's userData (glTF extras). */

interface P { b: THREE.Bone; pos: THREE.Vector3; prev: THREE.Vector3; len: number; rest: THREE.Quaternion; dir: THREE.Vector3 }
interface Chain { name: string; root: THREE.Bone; ps: P[]; stiff: number; drag: number; grav: number; wind: number; r: number }
interface Col { a: THREE.Bone; b: THREE.Bone | null; r: number }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3();
const _q2 = new THREE.Quaternion(), MAX_SWING = 0.6;
const _anim: THREE.Vector3[] = Array.from({ length: 32 }, () => new THREE.Vector3());

export const WIND = { dir: new THREE.Vector3(0.8, 0, 0.6).normalize(), str: 0.6, gust: 0.5 };

export class SpringCloth {
  chains: Chain[] = [];
  cols: Col[] = [];
  t = 0;
  enabled = true;
  constructor(model: THREE.Object3D, public scale = 1) {
    const by = new Map<string, THREE.Bone[]>();
    const bones = new Map<string, THREE.Bone>();
    model.traverse((o: any) => { if (!o.isBone) return; bones.set(o.name, o); const m = /^spr_(.+)_(\d+)$/.exec(o.name); if (m) { const l = by.get(m[1]) ?? []; l[+m[2]] = o; by.set(m[1], l); } });
    for (const [name, list] of by) {
      const ps = list.filter(Boolean);
      if (!ps.length) continue;
      const ud = ps[0].userData ?? {};
      if (ps.length < 2) continue;
      const c: Chain = { name, root: ps[0].parent as THREE.Bone, ps: [],
        stiff: ud.stiff ?? 0.08, drag: ud.drag ?? 0.12, grav: ud.grav ?? 1, wind: ud.wind ?? 1, r: ud.r ?? 0.04 };
      // the last bone is an unweighted leaf: it only marks where the previous segment ends
      for (let i = 0; i < ps.length; i++) {
        const b = ps[i], rest = b.quaternion.clone();
        const dir = i + 1 < ps.length ? ps[i + 1].position.clone().normalize().applyQuaternion(rest) : new THREE.Vector3(0, 1, 0);
        c.ps.push({ b, pos: new THREE.Vector3(), prev: new THREE.Vector3(), len: b.position.length(), rest, dir });
      }
      this.chains.push(c);
    }
    // capsule colliders on the UE-style skeleton (radii in metres at height 1.8, scaled by the rig)
    const C = (a: string, b: string | null, r: number) => { const A = bones.get(a), B = b ? bones.get(b) : null; if (A && (b === null || B)) this.cols.push({ a: A, b: B ?? null, r }); };
    C('thigh_l', 'calf_l', 0.06); C('thigh_r', 'calf_r', 0.06); C('calf_l', 'foot_l', 0.045); C('calf_r', 'foot_r', 0.045);   // slim: a full-size thigh launches hanging panels flat on a running stride
    C('pelvis', 'spine_02', 0.13); C('spine_02', 'neck_01', 0.15);
    this.reset();
  }
  /** snap every particle to the animated pose (after teleports / on spawn) */
  reset() {
    for (const c of this.chains) {
      c.root.updateWorldMatrix(true, true);
      for (const p of c.ps) { p.b.quaternion.copy(p.rest); }
      c.root.updateWorldMatrix(false, true);
      for (const p of c.ps) { p.b.getWorldPosition(p.pos); p.prev.copy(p.pos); }
    }
  }
  update(dt: number, worldScale = 1) {
    if (!this.enabled || !this.chains.length) return;
    dt = Math.min(dt, 1 / 30); this.t += dt;
    const g = 9.8 * dt * dt;
    const gust = 1 + WIND.gust * Math.sin(this.t * 1.7) * Math.sin(this.t * 0.63 + 1.3);
    for (const c of this.chains) {
      // animated (target) pose: rest-relative bone rotations as the mixer left them (spring bones have no tracks, so rest)
      for (const p of c.ps) p.b.quaternion.copy(p.rest);
      c.root.updateWorldMatrix(true, true);
      const n = c.ps.length - 1;   // particles 0..n; 0 is pinned to its animated position
      for (let i = 0; i <= n; i++) c.ps[i].b.getWorldPosition(_anim[i]);
      const pts = c.ps.map(p => p.pos), prev = c.ps.map(p => p.prev);
      pts[0].copy(_anim[0]); prev[0].copy(_anim[0]);
      for (let i = 1; i <= n; i++) {
        const P = pts[i], Q = prev[i];
        _v.subVectors(P, Q).multiplyScalar(1 - c.drag);                                 // inertia
        _v.y -= g * c.grav * 0.6 * worldScale;                                           // gravity
        _w.copy(WIND.dir).multiplyScalar(WIND.str * gust * c.wind * dt * dt * (0.6 + 0.4 * Math.sin(this.t * 3.1 + i * 0.9 + c.ps.length)));
        _v.add(_w);
        Q.copy(P); P.add(_v);
        P.lerp(_anim[i], c.stiff);                                                       // pull toward the animated shape
      }
      // constraints: segment lengths (from the animated pose) + colliders, a few iterations
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i <= n; i++) {
          const L = _anim[i].distanceTo(_anim[i - 1]);
          _v.subVectors(pts[i], pts[i - 1]); const d = _v.length() || 1e-6;
          pts[i].copy(pts[i - 1]).addScaledVector(_v, L / d);
        }
        for (const col of this.cols) {
          col.a.getWorldPosition(_pa); if (col.b) col.b.getWorldPosition(_pb); else _pb.copy(_pa);
          const R = col.r * worldScale + c.r * worldScale;
          for (let i = 1; i <= n; i++) {
            const P = pts[i];
            _v.subVectors(_pb, _pa); const l2 = _v.lengthSq();
            const t = l2 > 1e-8 ? THREE.MathUtils.clamp(_w.subVectors(P, _pa).dot(_v) / l2, 0, 1) : 0;
            _w.copy(_pa).addScaledVector(_v, t);
            _v.subVectors(P, _w); const d = _v.length();
            if (d < R && d > 1e-6) P.copy(_w).addScaledVector(_v, R / d);
          }
        }
      }
      // write rotations: each bone aims its +Y at the next particle
      for (let i = 0; i < n; i++) {
        const b = c.ps[i].b;
        b.parent!.updateWorldMatrix(true, false);
        _m.copy(b.parent!.matrixWorld).invert();
        const want = _v.copy(pts[i + 1]).applyMatrix4(_m).sub(b.position);                      // target dir, parent space
        if (want.lengthSq() < 1e-10) continue;
        want.normalize();
        // cloth never swings more than MAX_SWING from its hanging pose: rigid-weighted panels read as plates past that
        const ang = c.ps[i].dir.angleTo(want);
        if (ang > MAX_SWING) { _q.setFromUnitVectors(c.ps[i].dir, want); _q2.identity().slerp(_q, MAX_SWING / ang); want.copy(c.ps[i].dir).applyQuaternion(_q2); }
        _q.setFromUnitVectors(c.ps[i].dir, want);                                                // rest segment dir (parent space) -> simulated
        b.quaternion.copy(_q).multiply(c.ps[i].rest);
        b.updateMatrixWorld(true);
      }
    }
  }
}
(globalThis as any).__WIND = WIND;   // film shots set the wind
