import type { MoveDef } from './Moves';
import type { ElemTheme } from './Admiral';

/** THE BLAZING CAPTAIN: a sleepy street brawler of a fire brigade. Fists and kicks wrapped in clean, geometric fire;
 *  a fire blast from the palm, falling flame on the held cast, a flame-jet dash kick, a sun wheel to finish. */
export const FL_LIMB: Record<string, string> = { L1: 'hand_l', L2: 'hand_r', L3: 'foot_l', L4: 'foot_r', H1: 'hand_r', H2: 'hand_r', CH: 'hand_r', FC: 'foot_l', SEV: 'foot_r', JET: 'foot_r' };
export const FL_THEME: ElemTheme = { kind: 'fire', main: '#ff6a1a', white: '#fff1c8', bolt: '#ff7a22', mote: [1.0, 0.45, 0.12], limb: FL_LIMB,
  beamIds: ['H1', 'H2'], rainIds: ['CH'], techId: 'JET', snd: { beam: 'flBlast', blink: 'flJet', rain: 'flRain', kick: 'flHit' } };

export const FL_TECH: MoveDef = { id: 'JET', clip: 'flying_kick', warp: [[0, 0.05], [0.16, 0.2], [0.22, 0.267], [0.62, 0.9]], end: 0.62, active: [0.17, 0.26], reach: 3.2, arc: 1.4,
  dmg: 30, posture: 40, hitstop: 0.16, shake: 0.8, weight: 'heavy', cancel: { dodge: 0.42, deflect: 0.45, attack: 0.48 }, rm: 0.15, lunge: [0.02, 0.18, 26], turn: 40,
  trail: [0.05, 0.3], invuln: 0.3, fadeIn: 0.03, sfx: 'swingH' } as MoveDef;

const K = (id: string, clip: string, a: number, wind: number, strike: number, settle: number, o: Partial<MoveDef> = {}): MoveDef => {
  const act = o.active ?? [0.16, 0.22], h = act[0] + 0.02, end = o.end ?? 0.46;
  return { id, clip, warp: [[0, a], [h * 0.55, wind], [h, strike], [end, settle]], end, active: act, reach: 2.4, arc: 1.2, dmg: 7, posture: 4, hitstop: 0.05, shake: 0.22,
    weight: 'light', cancel: { attack: h + 0.08, dodge: h + 0.06, deflect: h + 0.07 }, rm: 0.35, lunge: [0.02, h, 2.0], turn: 16, trail: [h - 0.08, h + 0.06], fadeIn: 0.04, sfx: 'bdSwing', ...o } as MoveDef;
};
export { K as limbMove };

export function useFlame(B: Record<string, MoveDef>) {
  B.L1 = K('L1', 'box_jab', 0.12, 0.25, 0.367, 0.7, { next: 'L2', heavyBranch: 'H2', active: [0.14, 0.2], end: 0.4 });
  B.L2 = K('L2', 'box_cross', 0.3, 0.45, 0.567, 0.9, { next: 'L3', heavyBranch: 'H2', active: [0.15, 0.21], end: 0.42, dmg: 8 });
  B.L3 = K('L3', 'roundhouse', 0.6, 0.8, 0.933, 1.3, { next: 'L4', heavyBranch: 'H2', active: [0.17, 0.23], end: 0.48, dmg: 8, posture: 5, reach: 2.6 });
  B.L4 = K('L4', 'mma_spin_back_kick', 0.45, 0.7, 0.9, 1.45, { active: [0.24, 0.31], end: 0.66, reach: 2.8, dmg: 14, posture: 8, hitstop: 0.08, shake: 0.4, weight: 'heavy',
    cancel: { attack: 0.48, dodge: 0.36, deflect: 0.4 }, lunge: [0.05, 0.26, 2.6] });
  // the palm: a jet of fire straight down the line
  B.H1 = K('H1', 'mg_fwd1', 0.6, 0.9, 1.133, 1.7, { active: [0.3, 0.36], end: 0.7, reach: 9, arc: 0.36, dmg: 16, posture: 9, hitstop: 0.07, shake: 0.4, weight: 'heavy',
    cancel: { attack: 0.5, dodge: 0.4, deflect: 0.42 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  B.H2 = K('H2', 'mg_fwd1', 0.85, 1.0, 1.133, 1.7, { active: [0.18, 0.24], end: 0.56, reach: 9, arc: 0.36, dmg: 14, posture: 8, hitstop: 0.07, shake: 0.35, weight: 'heavy',
    cancel: { attack: 0.4, dodge: 0.3, deflect: 0.33 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  B.CH = K('CH', 'mg_cast_up', 0.35, 0.5, 0.6, 1.2, { active: [0.2, 0.3], end: 0.66, reach: 10, arc: 0.6, dmg: 28, posture: 20, hitstop: 0.1, shake: 0.7, weight: 'charged',
    cancel: { attack: 0.5, dodge: 0.38, deflect: 0.4 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  B.FC = K('FC', 'hurricane_kick', 0.1, 0.22, 0.333, 0.85, { active: [0.14, 0.34], end: 0.56, reach: 2.8, arc: 3.14, dmg: 22, posture: 16, hitstop: 0.1, shake: 0.5, weight: 'heavy' });
  B.SEV = K('SEV', 'spin_flip_kick', 0.9, 1.1, 1.233, 1.9, { active: [0.4, 0.5], end: 1.1, reach: 4, arc: 3.14, dmg: 90, posture: 0, hitstop: 0.2, shake: 1.1, weight: 'heavy',
    lunge: [0.05, 0.4, 3], invuln: 1.1, rm: 0.3 });
}
