import type { Warp } from '../anim/Animator';
import { BA } from './BladeAnims';

/** A move: one clip segment played through a time warp, with phases in MOVE time (seconds).
 *  active: hit window. cancel: earliest times other actions may interrupt. rm: root-motion scale (0 = in place).
 *  lunge: extra forward travel toward the target during [lunge[0], lunge[1]] up to lunge[2] metres, stopping at contact. */
export interface MoveDef { /** degrees the striking limb lands off the model's forward at the hit; the model is turned to cancel it */ aim?: number;
  invuln?: number;
  id: string;
  clip: string;
  warp: Warp;
  end: number;
  active?: [number, number];
  reach?: number;          // metres from the attacker's centre
  arc?: number;            // half-angle (radians) of the hit sector
  dmg?: number;
  posture?: number;        // posture damage dealt
  hitstop?: number;        // seconds
  shake?: number;
  weight?: 'light' | 'heavy' | 'charged' | 'severance';
  cancel?: { attack?: number; dodge?: number; deflect?: number };
  next?: string;           // light chain
  heavyBranch?: string;    // heavy pressed during the cancel window
  rm?: number;
  lunge?: [number, number, number];
  turn?: number;           // max turn rate toward the target during startup (rad/s)
  fadeIn?: number;
  trail?: [number, number];  // when to draw the blade trail
  /** boss-only: telegraph colour and the wind-up glint time */
  red?: boolean;
  glint?: number;
  sfx?: string;
  /** authored BladeRig swing id (pose-driven, no clip) */
  blade?: string;
  /** boss specials (src/game/BossKit.ts): kind, fired at move time fxAt; tuning fields per kind */
  fx?: 'beam' | 'wave' | 'orb' | 'orbs' | 'zones' | 'pillar' | 'ring' | 'cross'; fxAt?: number; fxHand?: string; fxDur?: number; fxR?: number; fxTilt?: number; fxY?: number;
  fxSize?: number; fxSpeed?: number; fxN?: number; fxHome?: number; fxDelay?: number; fxGap?: number; fxCharge?: number;
  /** boss fists: the striking limb for this move (hand_r, hand_l, foot_r, foot_l) */
  limb?: string;
  /** rubber reach: the striking limb's lower bone stretches by this factor at contact (stretch2: both arms) */
  stretch?: number; stretch2?: boolean;
  /** boss blink: vanish at [0], reappear behind the target at [1] (move time) */
  blink?: [number, number];
}

// Blade (Ryuga). Clip times come from tools/analyze.mjs hand-speed peaks: gs_combo strikes at 0.73 / 1.67 / 2.57 s.
export const BLADE: Record<string, MoveDef> = {
  L1: { id: 'L1', clip: 'gs_combo', warp: [[0, 0.3], [0.09, 0.56], [0.17, 0.98], [0.40, 1.22]], end: 0.44, active: [0.105, 0.165], reach: 2.5, arc: 1.25,
    dmg: 7, posture: 3, hitstop: 0.045, shake: 0.18, weight: 'light', cancel: { attack: 0.19, dodge: 0.2, deflect: 0.2 }, next: 'L2', heavyBranch: 'H2',
    rm: 0.55, lunge: [0.03, 0.15, 1.0], turn: 14, trail: [0.08, 0.24], sfx: 'swing1' },
  L2: { id: 'L2', clip: 'gs_combo', warp: [[0, 1.24], [0.08, 1.5], [0.17, 1.92], [0.40, 2.14]], end: 0.44, active: [0.10, 0.165], reach: 2.5, arc: 1.25,
    dmg: 7, posture: 3, hitstop: 0.045, shake: 0.18, weight: 'light', cancel: { attack: 0.19, dodge: 0.2, deflect: 0.2 }, next: 'L3', heavyBranch: 'H2',
    rm: 0.55, lunge: [0.02, 0.15, 1.0], turn: 14, trail: [0.07, 0.24], sfx: 'swing2' },
  L3: { id: 'L3', clip: 'gs_combo', warp: [[0, 2.16], [0.09, 2.4], [0.19, 2.84], [0.46, 3.2]], end: 0.5, active: [0.11, 0.18], reach: 2.6, arc: 1.3,
    dmg: 8, posture: 4, hitstop: 0.055, shake: 0.22, weight: 'light', cancel: { attack: 0.22, dodge: 0.22, deflect: 0.22 }, next: 'L4', heavyBranch: 'H2',
    rm: 0.55, lunge: [0.02, 0.16, 1.1], turn: 14, trail: [0.08, 0.26], sfx: 'swing3' },
  L4: { id: 'L4', clip: 'gs_low_slash', warp: [[0, 0.12], [0.13, 0.46], [0.22, 0.72], [0.56, 1.28]], end: 0.6, active: [0.15, 0.21], reach: 2.8, arc: 1.4,
    dmg: 14, posture: 7, hitstop: 0.075, shake: 0.35, weight: 'heavy', cancel: { attack: 0.42, dodge: 0.3, deflect: 0.32 },
    rm: 0.6, lunge: [0.04, 0.18, 1.4], turn: 12, trail: [0.12, 0.3], sfx: 'swingH' },
  H1: { id: 'H1', clip: 'gs_power_slash', warp: [[0, 0.05], [0.26, 0.56], [0.35, 0.86], [0.74, 1.75]], end: 0.78, active: [0.29, 0.35], reach: 2.9, arc: 1.2,
    dmg: 18, posture: 10, hitstop: 0.085, shake: 0.45, weight: 'heavy', cancel: { attack: 0.55, dodge: 0.42, deflect: 0.45 },
    rm: 0.5, lunge: [0.18, 0.33, 1.6], turn: 10, trail: [0.25, 0.42], sfx: 'swingH' },
  /** heavy from inside a light string: faster wind-up (the string already loaded it) */
  H2: { id: 'H2', clip: 'gs_power_slash', warp: [[0, 0.4], [0.12, 0.58], [0.21, 0.86], [0.6, 1.75]], end: 0.64, active: [0.15, 0.21], reach: 2.9, arc: 1.25,
    dmg: 16, posture: 9, hitstop: 0.085, shake: 0.42, weight: 'heavy', cancel: { attack: 0.45, dodge: 0.32, deflect: 0.36 },
    rm: 0.5, lunge: [0.04, 0.19, 1.5], turn: 10, trail: [0.11, 0.28], sfx: 'swingH' },
  /** released after holding heavy: a spinning cut that travels */
  CH: { id: 'CH', clip: 'gs_spin_attack', warp: [[0, 0.72], [0.1, 0.95], [0.2, 1.22], [0.62, 1.88]], end: 0.66, active: [0.09, 0.2], reach: 3.1, arc: 3.14,
    dmg: 28, posture: 20, hitstop: 0.12, shake: 0.7, weight: 'charged', cancel: { dodge: 0.42, deflect: 0.48 },
    rm: 0.45, lunge: [0, 0.18, 2.0], turn: 8, trail: [0.05, 0.3], sfx: 'swingC' },
  /** Flash Counter: after a perfect dodge, light becomes this fast cut that closes distance */
  FC: { id: 'FC', clip: 'gs_combo', warp: [[0, 2.3], [0.05, 2.42], [0.13, 2.84], [0.34, 3.2]], end: 0.38, active: [0.06, 0.13], reach: 3.6, arc: 1.5,
    dmg: 22, posture: 16, hitstop: 0.09, shake: 0.4, weight: 'heavy', cancel: { attack: 0.2, dodge: 0.18, deflect: 0.2 }, next: 'L4',
    rm: 0.5, lunge: [0, 0.1, 3.5], turn: 30, trail: [0.03, 0.2], sfx: 'swingC' },
  /** Severance: execution on a Broken boss */
  SEV: { id: 'SEV', clip: 'gs_jump_attack', warp: [[0, 0.35], [0.32, 0.95], [0.52, 1.2], [1.05, 2.1]], end: 1.1, active: [0.46, 0.53], reach: 4, arc: 3.14,
    dmg: 90, posture: 0, hitstop: 0.3, shake: 1.0, weight: 'severance', rm: 0.0, lunge: [0.05, 0.46, 6], turn: 20, trail: [0.4, 0.6], sfx: 'swingC' },
};

/** derive a blade move's windows from its authored swing: contact at `hit`, cancels shortly after */
function fromSwing(m: MoveDef, o: { act?: number; atk?: number; dodge?: number; def?: number } = {}): MoveDef {
  const sw = BA[m.blade ?? m.id]; if (!sw) return m;
  const h = sw.hit;
  return { ...m, blade: m.blade ?? m.id, warp: [[0, 0], [1, 1]], end: sw.end, rm: 0, active: [h - 0.02, h + (o.act ?? 0.045)], trail: [h - 0.06, h + 0.07],
    cancel: { attack: h + (o.atk ?? 0.09), dodge: h + (o.dodge ?? 0.06), deflect: h + (o.def ?? 0.07) } };
}
for (const id of ['L1', 'L2', 'L3']) BLADE[id] = fromSwing(BLADE[id]);
BLADE.L4 = fromSwing(BLADE.L4, { atk: 0.3, dodge: 0.14, def: 0.16 });
BLADE.H1 = fromSwing(BLADE.H1, { act: 0.06, atk: 0.26, dodge: 0.12, def: 0.15 });
BLADE.H2 = fromSwing(BLADE.H2, { atk: 0.26, dodge: 0.12, def: 0.15 });
BLADE.CH = fromSwing(BLADE.CH, { act: 0.16, atk: 0.4, dodge: 0.24, def: 0.3 });
BLADE.FC = fromSwing(BLADE.FC, { atk: 0.1, dodge: 0.1, def: 0.12 });
BLADE.SEV = fromSwing(BLADE.SEV, { act: 0.06, atk: 0.5, dodge: 0.45, def: 0.5 });

/** "mocap" variant: real one-handed sword captures played through time warps (move time -> clip time).
 *  [0, start] anticipation, [hit, strike peak], [end, settle]. Strike peaks from tools/analyze.mjs. */
export function useMocap(tech: MoveDef, ai = false) {
  const W = (id: string, clip: string, a: number, wind: number, strike: number, settle: number, rm = 0.35) => {
    const m = BLADE[id]; const h = m.active![0] + 0.02;
    BLADE[id] = { ...m, blade: undefined, clip, rm, fadeIn: 0.05, warp: [[0, a], [h * 0.55, wind], [h, strike], [m.end, settle]], trail: [h - 0.09, h + 0.07] };
  };
  if (ai) { // text-to-motion takes (Hunyuan Motion via fal): strike peaks from tools/analyze.mjs
    W('L1', 'ai_l1', 0.2, 0.34, 0.47, 0.85, 0.3); W('L2', 'ai_l2', 0.3, 0.48, 0.63, 1.0, 0.3); W('L3', 'ai_l3', 0.7, 0.88, 1.03, 1.58, 0.3); { const m = BLADE.L3, h = m.active![0] + 0.02; m.warp = [[0, 0.7], [h * 0.55, 0.88], [h, 1.03], [h + 0.06, 1.14], [m.end, 1.97]]; }  // skip the clip's held follow-through
    W('L4', 'ai_l4', 0.6, 0.92, 1.17, 1.75, 0.3); W('H1', 'ai_h1', 0.45, 0.95, 1.23, 1.9, 0.25); W('H2', 'ai_h1', 0.8, 1.02, 1.23, 1.9, 0.25);
    W('CH', 'ai_ch2', 0.6, 0.85, 1.07, 1.55, 0.35); { const m = BLADE.CH, h = m.active![0] + 0.02; m.warp = [[0, 0.6], [h * 0.55, 0.85], [h, 1.07], [h + 0.12, 1.25], [m.end, 1.55]]; }  // stop before the take's hip flip at 1.6s W('FC', 'ai_fc', 0.15, 0.4, 0.55, 1.1, 0.3); W('SEV', 'ai_sev', 0.1, 0.7, 1.15, 2.2, 0);
    const h = tech.active![0] + 0.02;
    if (tech.id === 'PALM') Object.assign(tech, { blade: undefined, clip: 'ai_palm3', rm: 0.3, warp: [[0, 0.0], [h * 0.6, 0.3], [h, 0.53], [tech.end, 1.3]], trail: [h - 0.08, h + 0.06] });
    return;
  }
  W('L1', 'm_sns_high', 0.12, 0.33, 0.55, 0.95);
  W('L2', 'm_sns_cross', 0.45, 0.62, 0.86, 1.25);
  W('L3', 'm_sns_low', 0.3, 0.55, 0.79, 1.2);
  W('L4', 'm_outward', 0.35, 0.62, 0.9, 1.55);
  W('H1', 'm_sns_down', 0.0, 0.35, 0.62, 1.3);
  W('H2', 'm_sns_down', 0.25, 0.42, 0.62, 1.3);
  W('CH', 'm_spin_run', 0.3, 0.75, 1.12, 1.75, 0.3);
  W('FC', 'm_sns_high', 0.25, 0.38, 0.55, 0.95);
  W('SEV', 'm_sns_jump', 0.15, 0.8, 1.15, 2.1, 0);
  const h = tech.active![0] + 0.02;
  if (tech.id === 'PALM') Object.assign(tech, { blade: undefined, clip: 'ai_palm3', rm: 0.3, warp: [[0, 0.0], [h * 0.6, 0.3], [h, 0.53], [tech.end, 1.3]], trail: [h - 0.08, h + 0.06] });
}

/** Put a move onto a different clip, keyed by that clip's strike time (tools/analyze.mjs peaks).
 *  The game-time shape (active frames, end, cancels) stays; only which clip frames play when changes.
 *  table: id -> [clip, strikeSec, clipLen, settleSec?] */
export type Retime = Record<string, [string, number, number, number?]>;
export function retime(B: Record<string, MoveDef>, table: Retime) {
  for (const [id, [clip, s, len, settle]] of Object.entries(table)) {
    if (!B[id]) continue; const m = B[id] = { ...B[id] }; const h = m.active![0] + 0.02;
    const pre = m.id === 'H2' ? h * 0.75 : h * 1.05;   // H2 branches out of a combo: start nearer the strike
    const st = settle ?? Math.min(len - 0.03, s + (m.end - h) * 1.25);
    m.clip = clip; m.warp = [[0, Math.max(0, s - pre)], [h * 0.55, Math.max(0.01, s - h * 0.42)], [h, s], [m.end, st]];
    if (m.trail && m.trail[0] < 5) m.trail = [h - 0.09, h + 0.07];
  }
}
