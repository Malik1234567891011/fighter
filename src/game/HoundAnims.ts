import type { BladeKey } from '../anim/BladeRig';
import type { Swing } from './BladeAnims';

/** The Pale Hound: one-handed ninjato. Off hand is always placed and shaped (seal / knife-hand), never left to the mocap.
 *  Character space [right, up, forward] m, blade yaw/pitch deg. Hit/end times match BA so gameplay timing is unchanged. */
type K = BladeKey;
const sw = (hit: number, end: number, keys: K[], blendIn = 0.035): Swing => ({ hit, end, keys, blendIn });

// ready carry: blade low at the right side angled back, off hand forward at chest height as a knife-hand guard, chest lifted
export const CARRY_K: K = { t: 0, grip: [0.34, 0.94, 0.32], yaw: 165, pitch: -50, hips: [6, 0.05, 8], chest: 4, off: [-0.10, 1.18, 0.36], offF: [15, -22], offP: [90, 0], flat: 0, arch: -2 };
// ninja run: both arms trail straight back, blade flat behind along the line of travel, chest driven forward
export const NRUN_K: K = { t: 0, grip: [0.30, 0.80, -0.30], yaw: 176, pitch: 22, hips: [0, 0.02, 0], chest: 0, off: [-0.28, 0.86, -0.16], offF: [180, -30], offP: [90, 0], flat: 0.7, arch: 6 };

const NUMK = ['hips', 'grip', 'off', 'offF', 'offP'] as const;
/** in-place blend of two single-key poses (for locomotion-driven carry) */
export function mixKey(out: any, a: any, b: any, u: number) {
  for (const f of ['yaw', 'pitch', 'chest', 'flat', 'arch', 'step']) out[f] = (a[f] ?? 0) + ((b[f] ?? 0) - (a[f] ?? 0)) * u;
  for (const f of NUMK) out[f] = (a[f] as number[]).map((x: number, i: number) => x + ((b[f] as number[])[i] - x) * u);
}

// off-hand shapes
type O = Pick<K, 'off' | 'offF' | 'offP' | 'flat'>;
const SEAL: O = { off: [-0.10, 1.18, 0.36], offF: [15, -22], offP: [90, 0], flat: 0 };   // low half-fist guard in front of the lower chest, palm in
const AIM = (y = 1.28, z = 0.48): O => ({ off: [-0.12, y - 0.08, z - 0.06], offF: [6, 4], offP: [90, 0], flat: 0.9 });   // knife-hand pointed at him
const MID = (x: number, y: number, z: number): O => ({ off: [x, y, z], offF: [-40, -10], offP: [60, -30], flat: 0.8 });
const BACK = (y = 1.10): O => ({ off: [-0.26, y - 0.14, -0.16], offF: [0, -70], offP: [90, 0], flat: 0.3 });  // elbow driven back, fist by the rear hip
const UP: O = { off: [-0.30, 1.56, 0.16], offF: [0, 84], offP: [90, 0], flat: 1 };
const C = { ...CARRY_K };

// strafing: the clip turns the torso, so carry the hilt further out by the hip and keep the guard hand in close
export const SIDE_R: K = { ...CARRY_K, grip: [0.44, 0.92, 0.22], yaw: 165, pitch: -50, off: [-0.16, 1.14, 0.30] };
export const SIDE_L: K = { ...CARRY_K, grip: [0.44, 0.92, 0.22], yaw: 165, pitch: -50, off: [-0.16, 1.14, 0.30] };
export const HB: Record<string, any> = {
  CARRY_K, NRUN_K, SIDE_R, SIDE_L,
  CARRY: sw(0, 10, [{ ...CARRY_K }, { ...CARRY_K, t: 10 }], 0.18),
  // rising backhand: from the low carry up across to high left, arm fully out at contact
  L1: sw(0.13, 0.42, [
    { ...C, t: 0 },
    { t: 0.07, ease: 'out', grip: [0.42, 0.90, -0.12], yaw: 160, pitch: -30, hips: [26, 0.06, 4], chest: 16, step: 0.05, arch: 8, ...AIM() },
    { t: 0.10, ease: 'in', grip: [0.34, 1.02, 0.34], yaw: 70, pitch: -10, hips: [12, 0.08, 10], chest: 6, step: 0.22, arch: 6, ...AIM(1.24, 0.42) },
    { t: 0.14, ease: 'lin', grip: [0.06, 1.32, 0.58], yaw: -15, pitch: 28, hips: [-10, 0.08, 12], chest: -12, step: 0.34, arch: 4, ...MID(-0.30, 1.12, 0.05) },
    { t: 0.20, ease: 'snap', grip: [-0.50, 1.50, 0.40], yaw: -118, pitch: 26, hips: [-42, 0.06, 10], chest: -38, step: 0.36, arch: 4, ...BACK() },
    { t: 0.42, ease: 'inout', grip: [-0.44, 1.42, 0.36], yaw: -112, pitch: 20, hips: [-36, 0.05, 6], chest: -32, step: 0.30, arch: 6, ...BACK(1.14) },
  ]),
  // falling diagonal: high left down through him to low right
  L2: sw(0.10, 0.42, [
    { t: 0.00, grip: [-0.44, 1.42, 0.36], yaw: -112, pitch: 20, hips: [-36, 0.05, 6], chest: -32, step: 0.30, arch: 6, ...BACK(1.14) },
    { t: 0.05, ease: 'out', grip: [-0.26, 1.66, 0.16], yaw: -150, pitch: 62, hips: [-28, 0.05, 4], chest: -24, step: 0.30, arch: 8, ...MID(-0.20, 1.20, 0.20) },
    { t: 0.085, ease: 'in', grip: [-0.06, 1.50, 0.52], yaw: -40, pitch: 30, hips: [-10, 0.08, 10], chest: -8, step: 0.34, arch: 6, ...AIM(1.22, 0.36) },
    { t: 0.12, ease: 'lin', grip: [0.26, 1.10, 0.60], yaw: 40, pitch: -16, hips: [14, 0.12, 14], chest: 12, step: 0.44, arch: 2, ...MID(-0.38, 1.10, -0.10) },
    { t: 0.18, ease: 'snap', grip: [0.46, 0.86, 0.18], yaw: 140, pitch: -42, hips: [30, 0.13, 12], chest: 22, step: 0.46, arch: 2, ...BACK(1.16) },
    { t: 0.42, ease: 'inout', grip: [0.40, 0.90, 0.12], yaw: 132, pitch: -36, hips: [24, 0.10, 8], chest: 16, step: 0.36, arch: 6, ...BACK(1.14) },
  ]),
  // wide flat sweep right to left at chest height, off hand aims then whips back
  L3: sw(0.11, 0.46, [
    { t: 0.00, grip: [0.40, 0.90, 0.12], yaw: 132, pitch: -36, hips: [24, 0.10, 8], chest: 16, step: 0.36, arch: 6, ...BACK(1.14) },
    { t: 0.06, ease: 'out', grip: [0.50, 1.22, -0.04], yaw: 165, pitch: 2, hips: [40, 0.10, 4], chest: 30, step: 0.30, arch: 8, ...AIM(1.26, 0.46) },
    { t: 0.09, ease: 'in', grip: [0.42, 1.24, 0.44], yaw: 70, pitch: 0, hips: [20, 0.12, 10], chest: 14, step: 0.42, arch: 6, ...AIM(1.22, 0.36) },
    { t: 0.13, ease: 'lin', grip: [0.0, 1.26, 0.66], yaw: -20, pitch: 0, hips: [-8, 0.13, 12], chest: -12, step: 0.50, arch: 4, ...MID(-0.34, 1.14, 0.0) },
    { t: 0.19, ease: 'snap', grip: [-0.42, 1.24, 0.30], yaw: -132, pitch: 4, hips: [-38, 0.12, 10], chest: -32, step: 0.50, arch: 4, ...BACK() },
    { t: 0.46, ease: 'inout', grip: [-0.32, 1.26, 0.28], yaw: -116, pitch: 14, hips: [-28, 0.10, 6], chest: -24, step: 0.40, arch: 6, ...BACK(1.14) },
  ]),
  // finisher: rises with the blade high behind and the off hand up, then a one-handed cleave down through him
  L4: sw(0.17, 0.60, [
    { t: 0.00, grip: [-0.32, 1.26, 0.28], yaw: -116, pitch: 14, hips: [-28, 0.10, 6], chest: -24, step: 0.40, arch: 6, ...BACK(1.14) },
    { t: 0.10, ease: 'out', grip: [0.42, 1.72, -0.04], yaw: 180, pitch: 60, hips: [10, -0.02, -10], chest: 8, step: 0.20, arch: 12, ...UP },
    { t: 0.135, ease: 'in', grip: [0.12, 1.70, 0.30], yaw: 0, pitch: 80, hips: [4, 0.04, 0], chest: 2, step: 0.38, arch: 8, ...MID(-0.30, 1.40, 0.10) },
    { t: 0.175, ease: 'lin', grip: [0.06, 1.12, 0.64], yaw: 0, pitch: -6, hips: [0, 0.18, 20], chest: 0, step: 0.52, arch: 0, ...MID(-0.40, 1.10, -0.20) },
    { t: 0.23, ease: 'snap', grip: [0.04, 0.66, 0.52], yaw: 4, pitch: -42, hips: [0, 0.28, 26], chest: 0, step: 0.56, arch: 0, ...BACK(1.0) },
    { t: 0.60, ease: 'inout', grip: [0.10, 0.86, 0.42], yaw: 6, pitch: -10, hips: [0, 0.12, 10], chest: 0, step: 0.40, arch: 8, ...SEAL },
  ], 0.03),
  // fencer's lunge: off hand aims down the line, then the blade drives through as the off hand flies back
  H1: sw(0.30, 0.74, [
    { ...C, t: 0 },
    { t: 0.24, ease: 'out', grip: [0.34, 1.18, -0.26], yaw: 2, pitch: 2, hips: [38, 0.16, -6], chest: 26, step: 0.0, arch: 8, ...AIM(1.30, 0.52) },
    { t: 0.29, ease: 'in', grip: [0.20, 1.26, 0.40], yaw: 0, pitch: 0, hips: [10, 0.18, 12], chest: 4, step: 0.50, arch: 6, ...MID(-0.30, 1.16, 0.10) },
    { t: 0.33, ease: 'snap', grip: [0.04, 1.20, 1.14], yaw: -2, pitch: -3, hips: [-12, 0.40, 36], chest: -10, step: 1.15, arch: -10, off: [-0.48, 1.22, -0.42], offF: [180, 8], offP: [-90, 0], flat: 1 },
    { t: 0.74, ease: 'inout', grip: [0.14, 1.20, 0.56], yaw: -2, pitch: 10, hips: [0, 0.12, 10], chest: 0, step: 0.50, arch: 8, ...BACK(1.14) },
  ]),
  // heavy rising cut from low left, off hand aims first
  H2: sw(0.16, 0.62, [
    { ...C, t: 0 },
    { t: 0.10, ease: 'out', grip: [-0.30, 0.80, 0.06], yaw: -165, pitch: -30, hips: [-34, 0.18, 10], chest: -26, step: 0.30, arch: 6, ...AIM(1.24, 0.40) },
    { t: 0.135, ease: 'in', grip: [-0.12, 0.92, 0.48], yaw: -60, pitch: -18, hips: [-14, 0.18, 12], chest: -10, step: 0.44, arch: 6, ...MID(-0.20, 1.18, 0.30) },
    { t: 0.175, ease: 'lin', grip: [0.20, 1.30, 0.56], yaw: 30, pitch: 30, hips: [12, 0.12, 10], chest: 12, step: 0.50, arch: 4, ...MID(-0.38, 1.10, -0.10) },
    { t: 0.24, ease: 'snap', grip: [0.40, 1.52, 0.20], yaw: 150, pitch: 24, hips: [28, 0.04, 0], chest: 24, step: 0.50, arch: 8, ...BACK() },
    { t: 0.62, ease: 'inout', grip: [0.34, 1.42, 0.22], yaw: 140, pitch: 18, hips: [22, 0.05, 2], chest: 18, step: 0.40, arch: 8, ...BACK(1.14) },
  ]),
  // charged: full turn, blade flat, off hand tucked to the chest through the spin, flung out at the end
  CH: sw(0.12, 0.66, [
    { t: 0.00, grip: [0.36, 0.95, -0.34], yaw: 180, pitch: -8, hips: [56, 0.50, 12], chest: 52, step: 0.34, arch: -6, ...SEAL },
    { t: 0.06, ease: 'in', grip: [0.30, 1.12, 0.44], yaw: 60, pitch: 0, hips: [20, 0.18, 8], chest: 14, step: 0.3, spin: -60, arch: 4, ...SEAL },
    { t: 0.22, ease: 'lin', grip: [-0.10, 1.12, 0.60], yaw: -30, pitch: 0, hips: [-10, 0.16, 8], chest: -10, step: 0.36, spin: -390, arch: 4, ...SEAL },
    { t: 0.30, ease: 'snap', grip: [-0.44, 1.08, 0.16], yaw: -140, pitch: -4, hips: [-36, 0.16, 8], chest: -30, step: 0.36, spin: -360, arch: 4, ...BACK() },
    { t: 0.66, ease: 'inout', grip: [-0.30, 1.04, 0.22], yaw: -110, pitch: 6, hips: [-24, 0.10, 6], chest: -20, step: 0.3, spin: -360, arch: 8, ...BACK(1.14) },
  ], 0.02),
  // flash counter: low dash cut from the right hip rising across
  FC: sw(0.06, 0.36, [
    { t: 0.00, grip: [0.40, 0.86, -0.10], yaw: 165, pitch: -24, hips: [30, 0.22, 18], chest: 22, step: 0.2, arch: 4, ...AIM(1.16, 0.44) },
    { t: 0.04, ease: 'in', grip: [0.30, 0.98, 0.44], yaw: 60, pitch: -6, hips: [12, 0.22, 20], chest: 8, step: 0.5, arch: 4, ...MID(-0.24, 1.10, 0.20) },
    { t: 0.08, ease: 'lin', grip: [-0.06, 1.24, 0.60], yaw: -40, pitch: 20, hips: [-14, 0.20, 16], chest: -12, step: 0.62, arch: 4, ...MID(-0.40, 1.06, -0.12) },
    { t: 0.13, ease: 'snap', grip: [-0.36, 1.44, 0.22], yaw: -150, pitch: 22, hips: [-32, 0.16, 10], chest: -26, step: 0.62, arch: 6, ...BACK() },
    { t: 0.36, ease: 'inout', grip: [-0.28, 1.36, 0.24], yaw: -138, pitch: 16, hips: [-22, 0.08, 4], chest: -16, step: 0.4, arch: 8, ...BACK(1.14) },
  ], 0.02),
  // stormpalm: blade swept back low, off hand chambered at the hip, then driven straight through
  PALM: sw(0.15, 0.52, [
    { ...C, t: 0 },
    { t: 0.09, ease: 'out', grip: [0.36, 0.86, -0.22], yaw: 175, pitch: -20, hips: [30, 0.30, 22], chest: 24, step: 0.3, palm: 0, arch: 2, off: [-0.22, 0.98, -0.12], offF: [0, 0], offP: [0, 90], flat: 1 },
    { t: 0.12, ease: 'in', grip: [0.36, 0.88, -0.20], yaw: 175, pitch: -18, hips: [10, 0.28, 26], chest: 6, step: 0.6, palm: 0.6, arch: 2, off: [-0.16, 1.08, 0.10], offF: [0, 0], offP: [0, 90], flat: 1 },
    { t: 0.17, ease: 'snap', grip: [0.34, 0.92, -0.18], yaw: 172, pitch: -14, hips: [-24, 0.24, 24], chest: -22, step: 0.78, palm: 1, arch: 2, ...SEAL },
    { t: 0.52, ease: 'inout', grip: [0.30, 0.94, -0.10], yaw: 165, pitch: -10, hips: [-12, 0.16, 14], chest: -10, step: 0.6, palm: 0.3, arch: 6, ...SEAL },
  ], 0.02),
  // severance: rises with blade high behind and off hand up, holds, then the cleave
  SEV: sw(0.50, 1.10, [
    { ...C, t: 0 },
    { t: 0.30, ease: 'out', grip: [0.38, 1.80, -0.10], yaw: 180, pitch: 50, hips: [10, -0.08, -14], chest: 8, step: 0.1, arch: 12, ...UP },
    { t: 0.44, ease: 'inout', grip: [0.36, 1.86, -0.06], yaw: 180, pitch: 62, hips: [8, -0.10, -16], chest: 6, step: 0.12, arch: 14, ...UP },
    { t: 0.48, ease: 'in', grip: [0.08, 1.62, 0.36], yaw: 0, pitch: 80, hips: [2, 0.0, 0], chest: 0, step: 0.4, arch: 8, ...MID(-0.30, 1.40, 0.10) },
    { t: 0.52, ease: 'lin', grip: [0.04, 1.00, 0.66], yaw: 0, pitch: -10, hips: [0, 0.24, 26], chest: 0, step: 0.62, arch: 0, ...MID(-0.42, 1.04, -0.20) },
    { t: 0.60, ease: 'snap', grip: [0.02, 0.50, 0.50], yaw: 0, pitch: -50, hips: [0, 0.36, 32], chest: 0, step: 0.66, arch: 0, ...BACK(0.96) },
    { t: 1.10, ease: 'inout', grip: [0.02, 0.62, 0.46], yaw: 0, pitch: -40, hips: [0, 0.30, 26], chest: 0, step: 0.6, arch: 4, ...BACK(1.0) },
  ], 0.06),
  // charge: coil, off hand aimed at him the whole time
  CHARGE: sw(0, 10, [
    { ...C, t: 0 },
    { t: 0.20, ease: 'out', grip: [0.36, 0.96, -0.32], yaw: 178, pitch: -8, hips: [52, 0.46, 10], chest: 48, step: 0.32, arch: -6, ...SEAL },
    { t: 10, grip: [0.36, 0.95, -0.34], yaw: 180, pitch: -8, hips: [56, 0.50, 12], chest: 52, step: 0.34, arch: -6, ...SEAL },
  ], 0.04),
  // dash: low, both arms trailing, blade back along the body
  DASH: sw(0, 0.38, [
    { ...C, t: 0 },
    { t: 0.06, ease: 'out', grip: [0.28, 0.80, -0.20], yaw: 176, pitch: 14, hips: [10, 0.22, 20], chest: 6, arch: 8, off: [-0.28, 0.82, -0.24], offF: [180, -24], offP: [90, 0], flat: 1 },
    { t: 0.24, ease: 'lin', grip: [0.28, 0.82, -0.22], yaw: 176, pitch: 16, hips: [8, 0.20, 16], chest: 4, arch: 8, off: [-0.28, 0.84, -0.26], offF: [180, -24], offP: [90, 0], flat: 1 },
    { ...C, t: 0.38, ease: 'inout' },
  ], 0.03),
  // deflect: blade snaps up across, off hand stays sealed
  DEF: sw(0.0, 0.26, [
    { t: 0.00, grip: [0.10, 1.32, 0.40], yaw: -70, pitch: 60, hips: [-6, 0.06, 4], chest: -8, arch: 8, ...SEAL },
    { t: 0.05, ease: 'snap', grip: [0.26, 1.42, 0.30], yaw: 40, pitch: 66, hips: [10, 0.10, -6], chest: 10, step: -0.1, arch: 8, ...MID(-0.24, 1.16, 0.10) },
    { t: 0.26, ease: 'inout', grip: [0.16, 1.22, 0.36], yaw: 10, pitch: 50, hips: [4, 0.06, 0], chest: 4, step: -0.08, arch: 8, ...SEAL },
  ], 0.02),
  // guard: blade up and across, the off hand braced flat against the back of the blade
  GUARDHOLD: sw(0, 10, [
    { t: 0.00, grip: [0.12, 1.30, 0.40], yaw: -70, pitch: 60, hips: [-6, 0.06, 4], chest: -8, arch: 8, off: [-0.08, 1.46, 0.38], offF: [-20, 60], offP: [0, 30], flat: 1 },
    { t: 10, grip: [0.12, 1.30, 0.40], yaw: -70, pitch: 60, hips: [-6, 0.06, 4], chest: -8, arch: 8, off: [-0.08, 1.46, 0.38], offF: [-20, 60], offP: [0, 30], flat: 1 },
  ], 0.04),
};

// reach pass: one-handed cuts live at the end of a straight arm. Push strike keys out along the shoulder line.
const SH = [0.19, 1.27, -0.02], ARM = 0.86;   // shoulder (key units) and full arm length
const REACH: Record<string, number> = { lin: 0.97, snap: 0.95, in: 0.85 };
for (const id of ['L1', 'L2', 'L3', 'L4', 'H1', 'H2', 'CH', 'FC', 'SEV']) {
  for (const k of HB[id].keys as K[]) {
    const f = REACH[k.ease ?? ''] ?? 0; if (!f) continue;
    const d = [k.grip[0] - SH[0], k.grip[1] - SH[1], k.grip[2] - SH[2]], L = Math.hypot(d[0], d[1], d[2]);
    const want = Math.max(L, ARM * f); k.grip = [SH[0] + d[0] / L * want, SH[1] + d[1] / L * want, SH[2] + d[2] / L * want];
  }
}

// tall, not squatting: halve the pelvis drop on every key
for (const id of Object.keys(HB)) { const a = HB[id]; if (!a?.keys) continue; for (const k of a.keys as K[]) if (k.hips) k.hips = [k.hips[0], k.hips[1] * 0.5, k.hips[2]]; }

// pelvis drives the cut: more hip/chest turn on contact + follow-through keys, compressed wind-ups
for (const id of ['L1', 'L2', 'L3', 'H2', 'FC']) for (const k of HB[id].keys as K[]) {
  if (k.ease === 'snap' || k.ease === 'inout') { k.hips = [k.hips![0] * 1.45, k.hips![1], k.hips![2]]; k.chest = (k.chest ?? 0) * 1.35; }
  if (k.ease === 'out') { k.hips = [k.hips![0] * 1.25, k.hips![1] + 0.03, k.hips![2]]; }
}

// contact vs rest: impacts widen, drop and lean; the rest pose stays compact
for (const id of ['L1', 'L2', 'L3', 'L4', 'H2', 'FC', 'SEV']) for (const k of HB[id].keys as K[])
  if (k.ease === 'snap' || k.ease === 'lin') { k.hips = [k.hips![0], k.hips![1] + 0.07, k.hips![2] + 6]; k.step = (k.step ?? 0) + 0.16; }
