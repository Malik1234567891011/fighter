import type { MoveDef } from './Moves';
import type { ElemTheme } from './Admiral';

/** THE BLAZING CAPTAIN: a sleepy street brawler of a fire brigade. Fists and kicks wrapped in clean, geometric fire;
 *  a fire blast from the palm, falling flame on the held cast, a flame-jet dash kick, a sun wheel to finish. */
export const FL_LIMB: Record<string, string> = { L1: 'hand_r', L2: 'foot_r', L3: 'hand_r', L4: 'foot_r', H1: 'hand_r', H2: 'hand_r', CH: 'hand_r', FC: 'foot_r', SEV: 'foot_r', JET: 'foot_r' };
export const FL_THEME: ElemTheme = { kind: 'fire', main: '#ff6a1a', white: '#fff1c8', bolt: '#ff7a22', mote: [1.0, 0.45, 0.12], limb: FL_LIMB,
  beamIds: ['H1', 'H2'], rainIds: ['CH'], techId: 'JET', snd: { beam: 'flBlast', blink: 'flJet', rain: 'flRain', kick: 'flHit' } };

export const FL_TECH: MoveDef = { id: 'JET', clip: 'bm_tech', warp: [[0, 0.0], [0.12, 0.2], [0.22, 0.4], [0.62, 0.85]], end: 0.62, active: [0.17, 0.26], reach: 3.2, arc: 1.4,
  dmg: 30, posture: 40, hitstop: 0.16, shake: 0.8, weight: 'heavy', cancel: { dodge: 0.42, deflect: 0.45, attack: 0.48 }, rm: 0.15, lunge: [0.02, 0.18, 26], turn: 40,
  trail: [0.05, 0.3], invuln: 0.3, fadeIn: 0.03, sfx: 'swingH' } as MoveDef;

const K = (id: string, clip: string, a: number, wind: number, strike: number, settle: number, o: Partial<MoveDef> = {}): MoveDef => {
  const act = o.active ?? [0.16, 0.22], h = act[0] + 0.02, end = o.end ?? 0.46;
  return { id, clip, warp: [[0, a], [h * 0.55, wind], [h, strike], [end, settle]], end, active: act, reach: 2.4, arc: 1.2, dmg: 7, posture: 4, hitstop: 0.05, shake: 0.22,
    weight: 'light', cancel: { attack: h + 0.08, dodge: h + 0.06, deflect: h + 0.07 }, rm: 0.35, lunge: [0.02, h, 2.0], turn: 16, trail: [h - 0.08, h + 0.06], fadeIn: 0.04, sfx: 'bdSwing', ...o } as MoveDef;
};
export { K as limbMove };

export function useFlame(B: Record<string, MoveDef>) {
  // his own AI-captured takes (bm_*): a lazy backhand, a snapping hook kick, a palm blast, a flipping spin kick
  B.L1 = K('L1', 'bm_c1', 0.0, 0.08, 0.167, 0.6, { next: 'L2', heavyBranch: 'H2', active: [0.14, 0.2], end: 0.4 });
  B.L2 = K('L2', 'bm_c2', 0.1, 0.25, 0.367, 0.9, { next: 'L3', heavyBranch: 'H2', active: [0.15, 0.21], end: 0.44, dmg: 8, reach: 2.7 });
  B.L3 = K('L3', 'bm_c3', 0.05, 0.18, 0.267, 0.8, { next: 'L4', heavyBranch: 'H2', active: [0.16, 0.22], end: 0.46, dmg: 8, posture: 5, reach: 4.2, arc: 0.6 });
  B.L4 = K('L4', 'bm_c4', 0.1, 0.35, 0.467, 1.05, { active: [0.24, 0.31], end: 0.66, reach: 3.0, arc: 3.14, dmg: 14, posture: 8, hitstop: 0.08, shake: 0.45, weight: 'heavy',
    cancel: { attack: 0.5, dodge: 0.38, deflect: 0.42 }, lunge: [0.05, 0.26, 2.8] });
  // both palms: a roaring jet of fire straight down the line
  B.H1 = K('H1', 'bm_h', 0.2, 0.45, 0.567, 1.2, { active: [0.3, 0.38], end: 0.72, reach: 9, arc: 0.4, dmg: 16, posture: 9, hitstop: 0.07, shake: 0.45, weight: 'heavy',
    cancel: { attack: 0.52, dodge: 0.42, deflect: 0.44 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  B.H2 = K('H2', 'bm_h', 0.35, 0.48, 0.567, 1.2, { active: [0.18, 0.26], end: 0.58, reach: 9, arc: 0.4, dmg: 14, posture: 8, hitstop: 0.07, shake: 0.4, weight: 'heavy',
    cancel: { attack: 0.42, dodge: 0.32, deflect: 0.35 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  // held: the arm comes down and the ground between them erupts, pillar after pillar
  B.CH = K('CH', 'bm_ch', 0.6, 1.0, 1.233, 1.8, { active: [0.24, 0.34], end: 0.7, reach: 10, arc: 0.6, dmg: 28, posture: 20, hitstop: 0.1, shake: 0.7, weight: 'charged',
    cancel: { attack: 0.52, dodge: 0.4, deflect: 0.42 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  // a sweeping spin along the floor: a ring of fire races out from it
  B.FC = K('FC', 'bm_fc', 0.05, 0.18, 0.267, 0.9, { active: [0.14, 0.32], end: 0.56, reach: 3.4, arc: 3.14, dmg: 22, posture: 16, hitstop: 0.1, shake: 0.5, weight: 'heavy' });
  // the axe kick from the sky; cut before the take's fall
  B.SEV = K('SEV', 'bm_sev', 0.25, 0.7, 0.9, 0.97, { active: [0.42, 0.52], end: 1.0, reach: 4.5, arc: 3.14, dmg: 90, posture: 0, hitstop: 0.2, shake: 1.2, weight: 'heavy',
    lunge: [0.05, 0.4, 3], invuln: 1.1, rm: 0.3 });
}

import * as THREE from 'three';
import { Fire } from '../fx/Fire';
import type { Game } from './Game';

/** Benimaru's fire: real flame (src/fx/Fire.ts), never ribbons. Each move has its own shape of fire. */
export class FlameFx {
  fire: Fire; private fired = new Set<string>(); private lastId = ''; private lastT = 0; private jetFrom: THREE.Vector3 | null = null;
  private pillars: { at: THREE.Vector3; t: number }[] = []; private prev = new Map<string, THREE.Vector3>();
  constructor(private g: Game) { this.fire = new Fire(g.eng.scene); }
  private bone(n: string) { const b = this.g.player.model.bones.get(n); return b ? b.getWorldPosition(new THREE.Vector3()) : this.g.player.pos.clone().setY(1); }
  private fwd() { const y = this.g.player.yaw; return new THREE.Vector3(Math.sin(y), 0, Math.cos(y)); }
  private once(k: string) { if (this.fired.has(k)) return false; this.fired.add(k); return true; }
  ev(e: string, m?: MoveDef) {
    if (e === 'swing' && m?.id === 'SEV') this.g.sfx.play('bmSever', 1);  // his own sever sound: the roar lands with the kick
    if (e === 'swing' && m?.id === 'JET') { this.jetFrom = this.g.player.pos.clone(); this.g.sfx.play('flJet', 1); }
  }
  update(dt: number) {
    const g = this.g, p = g.player, raw = g.eng.rawDt ?? dt, m = p.state === 'move' ? p.move : null, mt = p.moveT;
    if (!m || m.id !== this.lastId || mt < this.lastT) { this.fired.clear(); this.lastId = m?.id ?? ''; }
    this.lastT = mt;
    // between moves both fists smoulder, so he reads as the fire fighter even from behind
    // short-lived, and none from a fist moving fast: world-space licks left behind read as flames floating in mid-air
    const hp = (this as any).hp ??= {} as Record<string, THREE.Vector3>;
    for (const h of ['hand_r', 'hand_l']) { const at = this.bone(h), last = hp[h], fast = last && raw > 0 && at.distanceTo(last) / raw > 1.6; hp[h] = at.clone();
      if (!m && !fast && Math.random() < raw * 35) this.fire.lick(at, new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.4 + Math.random() * 0.4, (Math.random() - 0.5) * 0.15), 0.11 + Math.random() * 0.08, 0.2 + Math.random() * 0.1); }
    if (m) {
      const limb = FL_LIMB[m.id] ?? 'hand_r', at = this.bone(limb), a0 = m.active![0], a1 = m.active![1];
      const pv = this.prev.get(limb) ?? at.clone(), vel = at.clone().sub(pv).divideScalar(Math.max(1e-3, raw)); this.prev.set(limb, at.clone());
      // the striking limb catches fire through the wind-up and blazes at the active frames
      const k = mt < a0 ? Math.min(1, mt / a0) * 0.7 : mt <= a1 + 0.06 ? 1 : Math.max(0, 1 - (mt - a1 - 0.06) * 5);
      if (k > 0.05) this.fire.wreathe(at, k, vel);
      const f = this.fwd();
      if (mt >= a0) {
        if ((m.id === 'H1' || m.id === 'H2') && this.once('jet')) { g.sfx.play('flBlast', 1.2); g.eng.addShake(0.35); this.jetFrom = null; }
        if ((m.id === 'H1' || m.id === 'H2') && mt < a1 + 0.12) { const from = this.bone('hand_r').lerp(this.bone('hand_l'), 0.5).addScaledVector(f, 0.25); this.fire.jet(from, f.clone().setY(0.02), 9, 14, 0.42, 0.1, 0.38); }
        if (m.id === 'L3' && this.once('palm')) { this.fire.jet(this.bone('hand_r').addScaledVector(f, 0.15), f, 3.8, 34, 0.42, 0.16, 0.3); g.sfx.play('flBlast', 0.7); }
        if (m.id === 'CH' && this.once('rain')) { for (let i = 0; i < 6; i++) this.pillars.push({ at: p.pos.clone().addScaledVector(f, 2 + i * 1.5), t: -i * 0.07 }); g.sfx.play('flRain', 1.2); }
        if (m.id === 'FC' && this.once('ring')) { this.fire.ring(p.pos, 9, 56, 0.6); g.eng.addShake(0.3); }
        if (m.id === 'L4' && this.once('land')) this.fire.ring(p.pos, 6, 32, 0.45);
        if (m.id === 'SEV' && this.once('sev')) { const c = p.pos.clone().addScaledVector(f, 1.6); this.fire.pillar(c, 7, 90, 0.9); this.fire.ring(c, 11, 72, 0.75); this.fire.burst(c.clone().setY(1), 70, 7, 0.9, 0.7, 2);
          g.eng.addShake(1.0); g.eng.dip(0.15, 0.35); }
      }
      // the flame-jet kick: fire roars out behind him as he flies
      if (m.id === 'JET' && mt < 0.32) this.fire.jet(this.bone('foot_l'), f.clone().negate().setY(0.15), 2.2, 6, 0.4, 0.3, 0.3);
    }
    for (const q of this.pillars) { const t0 = q.t; q.t += raw; if (t0 < 0 && q.t >= 0) { this.fire.pillar(q.at, 4.5, 40, 0.55); g.eng.addShake(0.2); } }
    this.pillars = this.pillars.filter(q => q.t < 0.1);
    this.fire.update(raw);
  }
  hit(m: MoveDef, at: THREE.Vector3) {
    const g = this.g, heavy = m.weight !== 'light';
    this.fire.burst(at, heavy ? 46 : 18, heavy ? 6 : 3.5, heavy ? 0.7 : 0.45, heavy ? 0.6 : 0.4, heavy ? 1.4 : 0.7);
    g.sparks.emit(at, heavy ? 26 : 12, heavy ? 7 : 4, '#ffb040', { size: 0.035, life: 0.45, grav: -2 });
    g.sfx.play('flHit', heavy ? 1.2 : 0.9);
  }
}
