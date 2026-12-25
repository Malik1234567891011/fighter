import * as THREE from 'three';
import type { MoveDef } from './Moves';
import type { Game } from './Game';
import { Crescent } from '../fx/Crescent';

/** THE CRIMSON EMPEROR: a one-armed pirate captain. One-hand sabre mocap (the m_* set), the left arm gone under the cape,
 *  and a will so strong it crackles black and crimson: Divine Departure throws a crescent through anything in front of him. */
export const CAP_TECH: MoveDef = { id: 'DD', clip: 'm_sns_power', warp: [[0, 0.5], [0.2, 1.05], [0.36, 1.3], [0.9, 1.95]], end: 0.9, active: [0.34, 0.42], reach: 3.4, arc: 1.2,
  dmg: 32, posture: 48, hitstop: 0.17, shake: 1.0, weight: 'heavy', cancel: { dodge: 0.6, deflect: 0.62, attack: 0.66 }, rm: 0.3, lunge: [0.18, 0.36, 7], turn: 30,
  trail: [0.28, 0.46], invuln: 0.4, fadeIn: 0.05, sfx: 'swingC' } as MoveDef;

/** grip offset for the sabre in the closed fist: [across, along blade, palm-normal]; the guard sits just above the knuckles */
export const SABRE_OFF = [-0.045, 0.065, -0.04];

export const CAP_FXC = { glow: '#ff2a2a', pale: '#ffb4b4', mid: '#ff5a50', white: '#ffe4e0', dark: true };

export class CaptainFx {
  dd: Crescent; private fired = false; t = 0; private ringT = 0;
  constructor(private g: Game) { this.dd = new Crescent(g.eng.scene, [0.02, 0.0, 0.0], [1.0, 0.18, 0.12], 0.9, 1.5); this.dd.speed = 26; this.dd.life = 0.7; }
  /** the empty left sleeve: collapse the arm into the shoulder every frame, under the cape */
  pose() { const b = this.g.player.model.bones.get('upperarm_l'); if (b) b.scale.setScalar(0.001); }
  update(dt: number) {
    const g = this.g, p = g.player, raw = g.eng.rawDt ?? dt; this.t += raw; const V = () => new THREE.Vector3();
    const m = p.state === 'move' ? p.move : null;
    if (m?.id === 'DD') {
      // the will gathers: black lightning crawls over him and down into the floor, then the cut
      if (p.moveT < m.active![0]) { if (Math.random() < 0.55) { const a = p.pos.clone().add(V().set((Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 0.6)); const e = p.pos.clone().add(V().set((Math.random() - 0.5) * 3, 0.02, (Math.random() - 0.5) * 3)); g.bolts.spawn(() => a, () => e, { life: 0.07, w: 0.05, jag: 0.3, branch: 0.6 }); }
        g.zap(raw, 10, 0.8); }
      if (!this.fired && p.moveT >= m.active![0]) { this.fired = true; this.dd.fire(p.pos, p.yaw, 1.1, 0.25); g.sfx.play('swingC', 1.1); g.sfx.play('stormHit', 0.8); g.rings.spawn(p.pos.clone().setY(0.05), '#ff2a2a', 0.4, 5.5, 0.45); g.eng.addShake?.(0.8); g.fovKick = Math.max(g.fovKick, 6); this.ringT = 0.5; }
    } else this.fired = false;
    const c = this.dd.update(raw, this.t);
    if (c) { if (Math.random() < 0.8) { const a = c.clone().add(V().randomDirection().multiplyScalar(1.2)), e = c.clone().add(V().randomDirection().multiplyScalar(2)); g.bolts.spawn(() => a, () => e, { life: 0.06, w: 0.06, jag: 0.3, branch: 0.5 }); }
      if (!this.dd.hit && c.clone().setY(0).distanceTo(g.boss.pos) < 2.6) { this.dd.hit = true; g.waveHit(18, c.clone().setY(1.2), 22); for (let i = 0; i < 10; i++) { const e = c.clone().add(V().randomDirection().multiplyScalar(2.5)); g.bolts.spawn(() => c.clone(), () => e, { life: 0.15, w: 0.08, jag: 0.25, branch: 0.7 }); } } }
    // Conqueror's pressure: a second ring rolls out after the cut
    if (this.ringT > 0) { this.ringT -= raw; if (this.ringT <= 0.25 && this.ringT + raw > 0.25) g.rings.spawn(p.pos.clone().setY(0.05), '#1a0004', 0.5, 9, 0.6); }
  }
  hit(m: MoveDef, at: THREE.Vector3) {
    const g = this.g, V = () => new THREE.Vector3();
    if (m.id === 'SEV' || m.id === 'DD' || m.id === 'CH') { for (let i = 0; i < (m.id === 'SEV' ? 14 : 7); i++) { const e = at.clone().add(V().randomDirection().multiplyScalar(1 + Math.random() * 2)); g.bolts.spawn(() => at, () => e, { life: 0.14, w: 0.07, jag: 0.25, branch: 0.7 }); } }
  }
}
