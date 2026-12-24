import type { BladeAnim, BladeKey } from '../anim/BladeRig';

/** Authored katana swings. Character space: [right, up, forward] metres; yaw/pitch degrees (yaw + = toward the right, pitch + = up).
 *  Each swing: anticipation (out-ease into a held pose), strike (2-4 frames, 'in' into contact then 'lin'), follow-through ('snap'),
 *  settle ('inout'). Every swing ends where the next can begin, so the light string flows: L1 down-left, L2 rising right,
 *  L3 flat right-to-left, L4 overhead cleave. `hit` = time of contact (used for the move's active window). */
export interface Swing extends BladeAnim { hit: number; end: number }
type K = BladeKey;
const G = { grip: [0.06, 1.02, 0.36] as [number, number, number], yaw: -4, pitch: 38 };
export const GUARD_KEY: K = { t: 0, ...G, hips: [0, 0.03, 2] };

const sw = (hit: number, end: number, keys: K[], blendIn = 0.035): Swing => ({ hit, end, keys, blendIn });

export const BA: Record<string, Swing> = {
  // kesa-giri: high right -> low left
  L1: sw(0.13, 0.42, [
    { t: 0.00, ...G, hips: [0, 0.03, 2] },
    { t: 0.07, ease: 'out', grip: [0.26, 1.46, 0.10], yaw: 125, pitch: 60, hips: [28, 0.05, -4], chest: 22 },
    { t: 0.105, ease: 'in', grip: [0.16, 1.34, 0.44], yaw: 35, pitch: 24, hips: [10, 0.08, 6], chest: 6, step: 0.14 },
    { t: 0.145, ease: 'lin', grip: [-0.10, 1.04, 0.56], yaw: -40, pitch: -12, hips: [-14, 0.11, 13], chest: -18, step: 0.26 },
    { t: 0.20, ease: 'snap', grip: [-0.34, 0.86, 0.30], yaw: -112, pitch: -24, hips: [-30, 0.12, 15], chest: -30, step: 0.28 },
    { t: 0.42, ease: 'inout', grip: [-0.26, 0.90, 0.26], yaw: -95, pitch: -14, hips: [-22, 0.09, 10], chest: -20, step: 0.22 },
  ]),
  // gyaku-kesa: from low left rising to high right
  L2: sw(0.10, 0.42, [
    { t: 0.00, grip: [-0.26, 0.90, 0.26], yaw: -95, pitch: -14, hips: [-22, 0.09, 10], chest: -20, step: 0.22 },
    { t: 0.055, ease: 'out', grip: [-0.40, 0.74, 0.02], yaw: -150, pitch: -38, hips: [-34, 0.12, 8], chest: -30, step: 0.18 },
    { t: 0.085, ease: 'in', grip: [-0.22, 0.86, 0.40], yaw: -60, pitch: -18, hips: [-14, 0.12, 10], chest: -14, step: 0.26 },
    { t: 0.125, ease: 'lin', grip: [0.12, 1.20, 0.56], yaw: 30, pitch: 22, hips: [12, 0.08, 8], chest: 14, step: 0.32 },
    { t: 0.18, ease: 'snap', grip: [0.34, 1.46, 0.26], yaw: 115, pitch: 52, hips: [28, 0.05, 2], chest: 26, step: 0.32 },
    { t: 0.42, ease: 'inout', grip: [0.28, 1.36, 0.22], yaw: 100, pitch: 40, hips: [24, 0.05, 2], chest: 20, step: 0.26 },
  ]),
  // yoko: flat cut right -> left at chest height, big hip turn and a step
  L3: sw(0.11, 0.46, [
    { t: 0.00, grip: [0.28, 1.36, 0.22], yaw: 100, pitch: 40, hips: [24, 0.05, 2], chest: 20, step: 0.26 },
    { t: 0.06, ease: 'out', grip: [0.42, 1.16, -0.04], yaw: 160, pitch: 6, hips: [42, 0.10, 2], chest: 34, step: 0.2 },
    { t: 0.09, ease: 'in', grip: [0.30, 1.14, 0.40], yaw: 70, pitch: 2, hips: [22, 0.13, 8], chest: 16, step: 0.34 },
    { t: 0.135, ease: 'lin', grip: [-0.10, 1.12, 0.58], yaw: -30, pitch: 0, hips: [-10, 0.14, 10], chest: -16, step: 0.42 },
    { t: 0.19, ease: 'snap', grip: [-0.42, 1.10, 0.16], yaw: -140, pitch: 2, hips: [-40, 0.13, 8], chest: -36, step: 0.42 },
    { t: 0.46, ease: 'inout', grip: [-0.30, 1.12, 0.20], yaw: -120, pitch: 14, hips: [-30, 0.10, 6], chest: -26, step: 0.34 },
  ]),
  // karatake-wari: blade swings up over the head and cleaves straight down; heavier
  L4: sw(0.17, 0.60, [
    { t: 0.00, grip: [-0.30, 1.12, 0.20], yaw: -120, pitch: 14, hips: [-30, 0.10, 6], chest: -26, step: 0.34 },
    { t: 0.10, ease: 'out', grip: [0.04, 1.70, -0.02], yaw: 180, pitch: 70, hips: [6, 0.0, -10], chest: 4, step: 0.2 },
    { t: 0.135, ease: 'in', grip: [0.04, 1.62, 0.30], yaw: 0, pitch: 82, hips: [2, 0.04, 0], chest: 0, step: 0.36 },
    { t: 0.175, ease: 'lin', grip: [0.02, 1.08, 0.62], yaw: 0, pitch: -6, hips: [0, 0.18, 20], chest: 0, step: 0.5 },
    { t: 0.23, ease: 'snap', grip: [0.0, 0.66, 0.50], yaw: 0, pitch: -40, hips: [0, 0.26, 26], chest: 0, step: 0.52 },
    { t: 0.60, ease: 'inout', grip: [0.04, 0.88, 0.42], yaw: -6, pitch: 8, hips: [0, 0.12, 10], chest: 0, step: 0.36 },
  ], 0.03),
  // tsuki: drawn back to the right hip, then an explosive straight thrust
  H1: sw(0.30, 0.74, [
    { t: 0.00, ...G, hips: [0, 0.03, 2] },
    { t: 0.24, ease: 'out', grip: [0.30, 1.00, -0.24], yaw: 4, pitch: 2, hips: [34, 0.16, -6], chest: 24, step: 0.0 },
    { t: 0.29, ease: 'in', grip: [0.12, 1.08, 0.40], yaw: 0, pitch: 0, hips: [10, 0.16, 12], chest: 6, step: 0.42 },
    { t: 0.33, ease: 'snap', grip: [-0.02, 1.16, 0.86], yaw: -2, pitch: 2, hips: [-12, 0.14, 22], chest: -12, step: 0.66 },
    { t: 0.74, ease: 'inout', grip: [0.04, 1.08, 0.56], yaw: -2, pitch: 14, hips: [-4, 0.08, 10], chest: -4, step: 0.44 },
  ]),
  // kiriage: heavy from inside a string: low left rising cut
  H2: sw(0.16, 0.62, [
    { t: 0.00, grip: [-0.10, 0.96, 0.30], yaw: -30, pitch: 10, hips: [-8, 0.08, 8], chest: -6, step: 0.2 },
    { t: 0.10, ease: 'out', grip: [-0.30, 0.62, 0.20], yaw: -40, pitch: -60, hips: [-20, 0.22, 16], chest: -14, step: 0.3 },
    { t: 0.14, ease: 'in', grip: [-0.14, 0.78, 0.48], yaw: -10, pitch: -30, hips: [-8, 0.20, 14], chest: -6, step: 0.42 },
    { t: 0.18, ease: 'lin', grip: [0.06, 1.24, 0.56], yaw: 10, pitch: 40, hips: [6, 0.06, 2], chest: 6, step: 0.48 },
    { t: 0.24, ease: 'snap', grip: [0.14, 1.72, 0.22], yaw: 20, pitch: 86, hips: [12, -0.02, -8], chest: 10, step: 0.48 },
    { t: 0.62, ease: 'inout', grip: [0.10, 1.30, 0.30], yaw: 10, pitch: 50, hips: [6, 0.04, 0], chest: 6, step: 0.36 },
  ]),
  // charged: one full turn of the body with the blade flat at chest height
  CH: sw(0.12, 0.66, [
    { t: 0.00, grip: [0.36, 1.10, -0.10], yaw: 150, pitch: 4, hips: [40, 0.18, 6], chest: 30, step: 0.1 },
    { t: 0.06, ease: 'in', grip: [0.28, 1.10, 0.42], yaw: 60, pitch: 0, hips: [20, 0.18, 8], chest: 14, step: 0.3, spin: -60 },
    { t: 0.22, ease: 'lin', grip: [-0.10, 1.10, 0.56], yaw: -30, pitch: 0, hips: [-10, 0.16, 8], chest: -10, step: 0.36, spin: -390 },
    { t: 0.30, ease: 'snap', grip: [-0.42, 1.06, 0.14], yaw: -140, pitch: -4, hips: [-36, 0.16, 8], chest: -30, step: 0.36, spin: -360 },
    { t: 0.66, ease: 'inout', grip: [-0.28, 1.00, 0.22], yaw: -110, pitch: 6, hips: [-24, 0.10, 6], chest: -20, step: 0.3, spin: -360 },
  ], 0.02),
  // flash counter: draw-cut from the left hip across, long step
  FC: sw(0.06, 0.36, [
    { t: 0.00, grip: [-0.26, 0.92, -0.06], yaw: -150, pitch: -12, hips: [-30, 0.20, 18], chest: -24, step: 0.2 },
    { t: 0.04, ease: 'in', grip: [-0.12, 1.00, 0.46], yaw: -60, pitch: -4, hips: [-12, 0.22, 20], chest: -10, step: 0.5 },
    { t: 0.08, ease: 'lin', grip: [0.20, 1.12, 0.56], yaw: 50, pitch: 6, hips: [16, 0.20, 16], chest: 14, step: 0.62 },
    { t: 0.13, ease: 'snap', grip: [0.44, 1.26, 0.12], yaw: 150, pitch: 18, hips: [36, 0.16, 10], chest: 30, step: 0.62 },
    { t: 0.36, ease: 'inout', grip: [0.30, 1.30, 0.20], yaw: 110, pitch: 36, hips: [24, 0.08, 4], chest: 20, step: 0.4 },
  ], 0.02),
  // kindling draw: crouch with the blade at the hip, then a pass-through draw
  KD: sw(0.13, 0.50, [
    { t: 0.00, ...G, hips: [0, 0.03, 2] },
    { t: 0.08, ease: 'out', grip: [-0.30, 0.86, -0.10], yaw: -160, pitch: -16, hips: [-36, 0.30, 26], chest: -26, step: 0.3 },
    { t: 0.11, ease: 'in', grip: [-0.14, 0.96, 0.42], yaw: -60, pitch: -6, hips: [-14, 0.30, 26], chest: -10, step: 0.6 },
    { t: 0.155, ease: 'lin', grip: [0.22, 1.06, 0.58], yaw: 60, pitch: 4, hips: [18, 0.26, 20], chest: 16, step: 0.72 },
    { t: 0.21, ease: 'snap', grip: [0.48, 1.16, 0.06], yaw: 170, pitch: 10, hips: [40, 0.24, 16], chest: 34, step: 0.72 },
    { t: 0.50, ease: 'inout', grip: [0.36, 1.10, 0.10], yaw: 150, pitch: 4, hips: [30, 0.18, 12], chest: 26, step: 0.6 },
  ], 0.02),
  // stormpalm (one-handed heroes): sink low with the blade swept back, then drive the open off-hand through him
  PALM: sw(0.15, 0.52, [
    { t: 0.00, ...G, hips: [0, 0.03, 2] },
    { t: 0.09, ease: 'out', grip: [0.36, 0.86, -0.22], yaw: 175, pitch: -20, hips: [30, 0.30, 22], chest: 24, step: 0.3, palm: 0.25 },
    { t: 0.12, ease: 'in', grip: [0.36, 0.88, -0.20], yaw: 175, pitch: -18, hips: [10, 0.28, 26], chest: 6, step: 0.6, palm: 0.7 },
    { t: 0.17, ease: 'snap', grip: [0.34, 0.92, -0.18], yaw: 172, pitch: -14, hips: [-24, 0.24, 24], chest: -22, step: 0.78, palm: 1 },
    { t: 0.52, ease: 'inout', grip: [0.30, 0.94, -0.10], yaw: 165, pitch: -10, hips: [-12, 0.16, 14], chest: -10, step: 0.6, palm: 0.3 },
  ], 0.02),
  // severance: rise with the blade high behind, hold, then fall into a full cleave
  SEV: sw(0.50, 1.10, [
    { t: 0.00, ...G, hips: [0, 0.03, 2] },
    { t: 0.30, ease: 'out', grip: [0.10, 1.86, -0.16], yaw: 180, pitch: 50, hips: [10, -0.08, -14], chest: 8, step: 0.1 },
    { t: 0.44, ease: 'inout', grip: [0.06, 1.92, -0.10], yaw: 180, pitch: 62, hips: [8, -0.10, -16], chest: 6, step: 0.12 },
    { t: 0.48, ease: 'in', grip: [0.04, 1.62, 0.36], yaw: 0, pitch: 80, hips: [2, 0.0, 0], chest: 0, step: 0.4 },
    { t: 0.52, ease: 'lin', grip: [0.02, 1.00, 0.66], yaw: 0, pitch: -10, hips: [0, 0.24, 26], chest: 0, step: 0.62 },
    { t: 0.60, ease: 'snap', grip: [0.0, 0.50, 0.50], yaw: 0, pitch: -50, hips: [0, 0.36, 32], chest: 0, step: 0.66 },
    { t: 1.10, ease: 'inout', grip: [0.0, 0.62, 0.46], yaw: 0, pitch: -40, hips: [0, 0.30, 26], chest: 0, step: 0.6 },
  ], 0.06),
  // charge: coil from guard into the CH wind-up and hold, trembling slightly
  CHARGE: sw(0, 10, [
    { t: 0.00, ...G, hips: [0, 0.03, 2] },
    { t: 0.18, ease: 'out', grip: [0.36, 1.10, -0.10], yaw: 150, pitch: 4, hips: [40, 0.18, 6], chest: 30, step: 0.1 },
    { t: 10, grip: [0.38, 1.08, -0.12], yaw: 155, pitch: 2, hips: [44, 0.22, 8], chest: 32, step: 0.1 },
  ], 0.04),
  // dash: drop low, blade swept back and down along the body (reads as speed), recover to guard
  DASH: sw(0, 0.38, [
    { t: 0.00, ...G, hips: [0, 0.03, 2] },
    { t: 0.06, ease: 'out', grip: [0.24, 0.92, -0.06], yaw: 168, pitch: -22, hips: [14, 0.20, 18], chest: 10 },
    { t: 0.24, ease: 'lin', grip: [0.26, 0.94, -0.10], yaw: 172, pitch: -18, hips: [12, 0.18, 14], chest: 8 },
    { t: 0.38, ease: 'inout', ...G, hips: [0, 0.04, 3] },
  ], 0.03),
  // deflect: blade snaps up across the body, then knocked outward
  DEF: sw(0.0, 0.26, [
    { t: 0.00, grip: [0.04, 1.30, 0.40], yaw: -70, pitch: 60, hips: [-6, 0.06, 4], chest: -8 },
    { t: 0.05, ease: 'snap', grip: [0.20, 1.40, 0.30], yaw: 40, pitch: 66, hips: [10, 0.10, -6], chest: 10, step: -0.1 },
    { t: 0.26, ease: 'inout', grip: [0.10, 1.20, 0.36], yaw: 10, pitch: 50, hips: [4, 0.06, 0], chest: 4, step: -0.08 },
  ], 0.02),
  // guard stance held while K is down
  GUARDHOLD: sw(0, 10, [
    { t: 0.00, grip: [0.04, 1.30, 0.40], yaw: -70, pitch: 60, hips: [-6, 0.06, 4], chest: -8 },
    { t: 10, grip: [0.04, 1.30, 0.40], yaw: -70, pitch: 60, hips: [-6, 0.06, 4], chest: -8 },
  ], 0.04),
};
