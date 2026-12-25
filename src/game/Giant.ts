import type { MoveDef } from './Moves';
import type { ElemTheme } from './Admiral';
import { limbMove as K } from './Flame';

/** THE GIANT KING: a four-armed giant who moves the ground itself. Slow, enormous hooks; a four-fist flurry;
 *  slams that tear a line of stone spikes up the arena; pillars of rock around the target; a charging rupture. */
export const GI_LIMB: Record<string, string> = { L1: 'hand_l', L2: 'hand_r', L3: 'hand_l', L4: 'hand_r', H1: 'hand_r', H2: 'hand_r', CH: 'hand_r', FC: 'hand_r', SEV: 'hand_r', GAIA: 'hand_r' };
export const GI_THEME: ElemTheme = { kind: 'earth', main: '#b49a74', white: '#efe2c8', bolt: '#c8a070', mote: [0.75, 0.62, 0.45], limb: GI_LIMB,
  beamIds: ['H1', 'H2'], rainIds: ['CH'], techId: 'GAIA', snd: { beam: 'giSlam', blink: 'giSlam', rain: 'giRock', kick: 'punchH' } };

export const GI_TECH: MoveDef = { id: 'GAIA', clip: 'mg_sweep', warp: [[0, 0.2], [0.2, 0.55], [0.32, 0.8], [0.8, 1.6]], end: 0.8, active: [0.3, 0.4], reach: 3.6, arc: 1.6,
  dmg: 32, posture: 45, hitstop: 0.17, shake: 1.0, weight: 'heavy', cancel: { dodge: 0.55, deflect: 0.6, attack: 0.62 }, rm: 0.2, lunge: [0.08, 0.32, 14], turn: 30,
  trail: [9, 9], invuln: 0.4, fadeIn: 0.05, sfx: 'swingH' } as MoveDef;

export function useGiant(B: Record<string, MoveDef>) {
  const big = { reach: 3.0, hitstop: 0.08, shake: 0.4, dmg: 9, posture: 6 };
  B.L1 = K('L1', 'box_lead_hook', 0.2, 0.36, 0.5, 0.95, { ...big, next: 'L2', heavyBranch: 'H2', active: [0.18, 0.25], end: 0.5 });
  B.L2 = K('L2', 'box_cross', 0.3, 0.45, 0.567, 1.0, { ...big, next: 'L3', heavyBranch: 'H2', active: [0.17, 0.24], end: 0.5, dmg: 10 });
  B.L3 = K('L3', 'box_lead_upper', 0.35, 0.52, 0.667, 1.1, { ...big, next: 'L4', heavyBranch: 'H2', active: [0.19, 0.26], end: 0.54, dmg: 10, posture: 7 });
  // four fists at once: the flurry only a four-armed giant can throw
  B.L4 = K('L4', 'quad_punch', 0.4, 0.75, 1.1, 1.7, { active: [0.2, 0.5], end: 0.82, reach: 3.2, arc: 1.6, dmg: 18, posture: 10, hitstop: 0.1, shake: 0.6, weight: 'heavy',
    cancel: { attack: 0.66, dodge: 0.5, deflect: 0.55 }, lunge: [0.05, 0.3, 2.4] });
  // fist into the floor: a line of stone spikes tears up toward the target
  B.H1 = K('H1', 'mg_ground_aoe', 0.7, 1.0, 1.267, 1.9, { active: [0.34, 0.42], end: 0.86, reach: 9.5, arc: 0.4, dmg: 18, posture: 11, hitstop: 0.1, shake: 0.7, weight: 'heavy',
    cancel: { attack: 0.66, dodge: 0.5, deflect: 0.55 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  B.H2 = K('H2', 'mg_ground_aoe', 0.95, 1.12, 1.267, 1.9, { active: [0.22, 0.3], end: 0.72, reach: 9.5, arc: 0.4, dmg: 16, posture: 10, hitstop: 0.1, shake: 0.65, weight: 'heavy',
    cancel: { attack: 0.55, dodge: 0.42, deflect: 0.47 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  // held: he drags the earth up, and pillars of rock burst out around the target
  B.CH = K('CH', 'mg_pull_blast', 1.2, 1.55, 1.8, 2.4, { active: [0.3, 0.42], end: 0.85, reach: 10, arc: 0.6, dmg: 30, posture: 22, hitstop: 0.12, shake: 0.9, weight: 'charged',
    cancel: { attack: 0.62, dodge: 0.48, deflect: 0.52 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  B.FC = K('FC', 'box_back_hook', 0.3, 0.48, 0.633, 1.1, { active: [0.17, 0.25], end: 0.52, reach: 3.2, arc: 1.6, dmg: 22, posture: 16, hitstop: 0.12, shake: 0.6, weight: 'heavy' });
  B.SEV = K('SEV', 'elbow_upper_combo', 0.8, 1.05, 1.233, 1.9, { active: [0.4, 0.5], end: 1.1, reach: 4, arc: 3.14, dmg: 90, posture: 0, hitstop: 0.22, shake: 1.3, weight: 'heavy',
    lunge: [0.05, 0.4, 2], invuln: 1.1, rm: 0.3 });
}
