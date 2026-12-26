import * as THREE from 'three';
import { Animator, warp, type LocoSet } from '../anim/Animator';
import type { ClipInfo } from '../anim/Clips';
import { HeroModel } from '../anim/Hero';
import type { MoveDef } from './Moves';
import { ARENA_R } from '../world/Arena';
import { bladeWorld, type Weapon } from './Weapon';

const tmp2 = new THREE.Vector2();
export const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/** Shared body: position/facing, moves, root motion, separation, interpolation. */
export class Fighter {
  pos = new THREE.Vector3(); prevPos = new THREE.Vector3();
  yaw = 0; prevYaw = 0; /** visual-only turn that cancels a clip's own body rotation, so strikes land where the fighter is aiming */ yawFix = 0;
  vel = new THREE.Vector3();          // locomotion velocity (world)
  push = new THREE.Vector3();         // knockback velocity (decays)
  radius = 0.45;
  hp = 100; maxHp = 100;
  move: MoveDef | null = null; moveT = 0; moveSpeed = 1;
  hitThisMove = false;
  anim!: Animator;
  weapon?: Weapon; weapon2?: Weapon;
  scale = 1;
  H = 1;                               // pelvis height in metres (root-motion unit)
  bladeB = new THREE.Vector3(); bladeT = new THREE.Vector3();
  constructor(public model: HeroModel) {}
  async setup(clips: Map<string, ClipInfo>, loco: LocoSet, scale = 1) {
    await this.model.init(clips);
    this.scale = scale; this.model.root.scale.setScalar(scale);
    this.H = this.model.pelvisWorld.y * scale;
    this.anim = new Animator(this.model, clips, loco);
    return this;
  }
  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  faceToward(p: THREE.Vector3, maxStep = Infinity) {
    const want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); const d = angDiff(this.yaw, want);
    this.yaw += Math.max(-maxStep, Math.min(maxStep, d));
  }
  startMove(m: MoveDef, speed = 1) {
    this.move = m; this.moveT = 0; this.moveSpeed = speed; this.hitThisMove = false;
    if (m.blade) this.anim.stop(0.06); else this.anim.play(m.clip, m.fadeIn ?? 0.045, warp(m.warp, 0));
  }
  endMove(fade = 0.12) { const b = this.move?.blade; this.move = null; if (!b) this.anim.stop(fade); }
  /** advance the current move; returns true on the step its active window should test for a hit */
  stepMove(dt: number, target: Fighter | null): boolean {
    const m = this.move!; this.moveT += dt * this.moveSpeed; const t = this.moveT;
    const d = m.blade ? tmp2.set(0, 0) : this.anim.setTime(warp(m.warp, t), tmp2);
    // root motion (local x,z hip-heights) -> world
    const rm = (m.rm ?? 1) * this.H, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const dx = d.x * rm, dz = d.y * rm;
    let wx = dx * c + dz * s, wz = -dx * s + dz * c;
    if (target) {
      const toT = target.pos.clone().sub(this.pos); toT.y = 0; const dist = toT.length();
      const contact = this.radius + target.radius + 0.45;
      // lunge toward the target, stopping at contact range
      if (m.lunge && t >= m.lunge[0] && t <= m.lunge[1] && dist > contact) {
        const sp = m.lunge[2] / Math.max(m.lunge[1] - m.lunge[0], 1e-3);
        const step = Math.min(sp * dt * this.moveSpeed, dist - contact);
        const f = this.forward; wx += f.x * step; wz += f.z * step;
      }
      // never root-motion through the target
      const fwdMove = wx * toT.x / Math.max(dist, 1e-4) + wz * toT.z / Math.max(dist, 1e-4);
      if (fwdMove > 0 && dist - fwdMove < contact) { const cut = fwdMove - Math.max(dist - contact, 0); wx -= toT.x / dist * cut; wz -= toT.z / dist * cut; }
      if (m.turn && (!m.active || t < m.active[0])) this.faceToward(target.pos, m.turn * dt * this.moveSpeed);
    }
    this.pos.x += wx; this.pos.z += wz;
    const hitNow = !!m.active && !this.hitThisMove && t >= m.active[0] && t <= m.active[1];
    return hitNow;
  }
  /** is `p` inside this fighter's current hit sector (reach from centre, half-angle arc) */
  inSector(target: Fighter, reach: number, arc: number) {
    const to = target.pos.clone().sub(this.pos); to.y = 0; const dist = to.length() - target.radius;
    if (dist > reach) return false;
    const ang = Math.abs(angDiff(this.yaw, Math.atan2(to.x, to.z)));
    return ang <= arc || dist < 0.35;
  }
  physics(dt: number) {
    this.pos.addScaledVector(this.vel, dt).addScaledVector(this.push, dt);
    this.push.multiplyScalar(Math.exp(-dt * 7));
    const r = Math.hypot(this.pos.x, this.pos.z), lim = ARENA_R - this.radius - 0.15;
    if (r > lim) { this.pos.x *= lim / r; this.pos.z *= lim / r; }
  }
  savePrev() { this.prevPos.copy(this.pos); this.prevYaw = this.yaw; }
  applyVisual(alpha: number) {
    const r = this.model.root;
    r.position.lerpVectors(this.prevPos, this.pos, alpha);
    r.rotation.y = this.prevYaw + angDiff(this.prevYaw, this.yaw) * alpha + this.yawFix;
  }
  blade() { if (this.weapon) { this.model.root.updateMatrixWorld(true); bladeWorld(this.weapon, this.bladeB, this.bladeT); } return this.bladeT; }
}

export function separate(a: Fighter, b: Fighter) {
  const d = b.pos.clone().sub(a.pos); d.y = 0; const l = d.length(), min = a.radius + b.radius;
  if (l < min && l > 1e-5) { const k = (min - l) / l * 0.5; a.pos.addScaledVector(d, -k); b.pos.addScaledVector(d, k); }
}
