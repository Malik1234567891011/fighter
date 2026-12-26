import type { MoveDef } from './Moves';
import type { BossDef, Pattern } from './Boss';

/** The ten bells between the Warden's lesson and the Ferryman. Each boss moves on its own AI-captured takes (assets_src/aimotion/
 *  batch_bosses.json); strike times measured with tools/analyze.mjs. Difficulty climbs bell by bell: wind-ups shorten, strings
 *  lengthen, damage rises, the pause between attacks shrinks, and from the fourth bell they answer free hits and wake in a second phase. */

/** one strike: clip time `s` lands at move time `at` (the wind-up is stretched or squeezed to fit), the clip runs on to `to`.
 *  `from` is where the clip starts (a later segment of a combo take). */
type O = Partial<MoveDef> & { at?: number; from?: number; to?: number; k?: number };
function S(id: string, clip: string, s: number, len: number, o: O = {}): MoveDef {
  const from = o.from ?? 0, to = o.to ?? len, red = !!o.red;
  const at = o.at ?? Math.max((s - from) * 1.15, red ? 0.62 : 0.48);
  const k = o.k ?? 1;   // recovery speed: >1 hurries the follow-through (a harder boss leaves smaller punish windows)
  const end = at + (to - s) / k;
  const m: MoveDef = { id, clip, warp: [[0, from], [at, s], [end, to]], end, active: [at - 0.05, at + 0.06], trail: [at - 0.16, at + 0.1],
    reach: 3.2, arc: 1.2, dmg: 15, posture: 12, hitstop: 0.06, shake: 0.4, turn: 3.2, rm: 0.7, glint: red ? 0.1 : 0.08, sfx: 'swing1', ...o } as MoveDef;
  delete (m as any).at; delete (m as any).from; delete (m as any).to; delete (m as any).k;
  return m;
}
/** a special with no melee hit: the clip plays and BossKit fires `fx` at move time fxAt */
function X(id: string, clip: string, s: number, len: number, o: O = {}): MoveDef {
  const m = S(id, clip, s, len, o); const at = (m.warp[1] as number[])[0];
  m.fxAt = o.fxAt ?? at; delete m.active; m.trail = o.trail; return m;
}
const P = (id: string, moves: string[], min: number, max: number, w: number, cd: number, phase = 1): Pattern => ({ id, moves, min, max, w, cd, phase });
const LOCO = (p: string) => ({ idle: `${p}_idle`, fwd: `${p}_walk_f`, back: `${p}_walk_b`, left: `${p}_walk_l`, right: `${p}_walk_r` });
/** difficulty dial for bell n (1..10) */
function tier(n: number) {
  const k = (n - 1) / 9;
  return { speed: 0.8 + 0.18 * k, dmgMul: 0.55 + 0.3 * k, think: [0.95 - 0.45 * k, 0.8 - 0.35 * k] as [number, number],
    retort: n >= 4, phase2: n >= 3, postureRegen: 0.6 + 0.4 * k, brokenTime: 3.8 - 1.1 * k };
}

/* ---- 1. THE EMBER PILGRIM: a demon-hunter boy with a black blade; water forms, then the sun dance in his second breath ---- */
const TJ: Record<string, MoveDef> = {
  c1: S('c1', 'tj_c1', 0.633, 1.6, { dmg: 14, sfx: 'swing1' }),
  h1: S('h1', 'tj_c2', 0.42, 2.0, { to: 0.75, dmg: 12, arc: 1.5, sfx: 'swing1' }),
  h2: S('h2', 'tj_c2', 0.867, 2.0, { from: 0.75, at: 0.42, dmg: 14, arc: 1.5, sfx: 'swing2' }),
  spin: S('spin', 'tj_spin', 0.433, 2.0, { at: 0.62, arc: 3.1, reach: 3.4, dmg: 16, posture: 14, sfx: 'swingH' }),
  thrust: S('thrust', 'tj_thrust', 0.3, 1.6, { at: 0.6, red: true, lunge: [0.3, 0.62, 5.5], reach: 3.0, arc: 0.6, dmg: 18, posture: 0, rm: 0.4, sfx: 'swingC' }),
  leap: S('leap', 'tj_leap', 0.9, 2.0, { at: 0.95, lunge: [0.2, 0.92, 6], reach: 3.0, arc: 0.9, dmg: 20, posture: 18, shake: 0.7, sfx: 'swingH' }),
  d1: S('d1', 'tj_dance', 0.55, 2.6, { to: 0.85, dmg: 12, sfx: 'swing1' }),
  d2: S('d2', 'tj_dance', 1.0, 2.6, { from: 0.85, to: 1.4, at: 0.3, dmg: 12, sfx: 'swing2' }),
  d3: S('d3', 'tj_dance', 1.83, 2.6, { from: 1.4, at: 0.45, dmg: 16, posture: 16, sfx: 'swingH' }),
  wave: X('wave', 'tj_c1', 0.633, 1.6, { fx: 'wave', fxSpeed: 13, fxSize: 0.9, fxTilt: 0.5, dmg: 14, posture: 10, trail: [0.4, 0.8] }),
  retort: S('retort', 'tj_spin', 0.433, 2.0, { at: 0.45, arc: 3.1, reach: 3.4, dmg: 14, sfx: 'swingH' }),
};
export const PILGRIM: BossDef = { id: 'pilgrim', name: 'THE EMBER PILGRIM', title: 'Keeper of the First Bell', model: 'tj', scale: 1, weapon: 'katana', gripFlip: true,
  katana: { steel: '#2a2a30', spine: '#0c0c10', flat: '#1c1d24', edge: '#9fb4c8', emissive: '#05070a', hamon: '#7aa8d8', wrap: '#1d2a22' },
  hp: 1100, moves: TJ, loco: LOCO('tj'), gripClip: 'tj_idle', roarClip: 'tj_roar', stage: 'warden', music: 'warden', fxc: ['#5ab0ff', '#e8f6ff'],
  patterns: [
    P('c1', ['c1'], 0, 3.6, 3, 1.6), P('h', ['h1', 'h2'], 0, 3.4, 3, 2.4), P('spin', ['spin'], 0, 3.2, 2, 3),
    P('thrust', ['thrust'], 3.2, 8, 3, 3), P('leap', ['leap'], 3.5, 9, 2, 4.5),
    P('dance', ['d1', 'd2', 'd3'], 0, 3.4, 3, 3, 2), P('wave', ['wave'], 4, 12, 2, 4, 2), P('cthrust', ['c1', 'thrust'], 0, 3.4, 2, 4, 2),
  ], walk: 1.3, trail: '#7ec8ff', glow: '#ffa040', mood: ['#ffd9b0', 1.1, '#ffe6c8'], ...tier(1) };

/* ---- 2. THE RUBBER CORSAIR: a grinning pirate whose arms stretch; reach you don't expect, then a body-rocket from across the floor ---- */
const LF: Record<string, MoveDef> = {
  pistol: S('pistol', 'lf_pistol', 0.4, 1.6, { at: 0.62, limb: 'hand_r', reach: 4.6, arc: 0.5, dmg: 14, stretch: 14, sfx: 'swing1' }),
  g1: S('g1', 'lf_gatling', 0.733, 2.4, { to: 0.95, at: 0.6, limb: 'hand_l', reach: 3.6, arc: 0.8, dmg: 9, posture: 8, stretch: 8, sfx: 'swing1' }),
  g2: S('g2', 'lf_gatling', 1.1, 2.4, { from: 0.95, at: 0.2, limb: 'hand_r', reach: 3.6, arc: 0.8, dmg: 11, posture: 10, stretch: 9, sfx: 'swing2' }),
  whip: S('whip', 'lf_whip', 0.467, 1.6, { at: 0.6, limb: 'foot_r', reach: 3.8, arc: 1.9, dmg: 14, posture: 14, stretch: 6, sfx: 'swingH' }),
  bazooka: S('bazooka', 'lf_bazooka', 0.533, 1.8, { at: 0.7, limb: 'hand_r', reach: 4.2, arc: 0.6, dmg: 20, posture: 22, shake: 0.7, stretch: 10, stretch2: true, sfx: 'swingH' }),
  axe: S('axe', 'lf_axe', 0.967, 1.8, { at: 1.0, limb: 'foot_r', red: true, reach: 3.4, arc: 0.7, dmg: 20, posture: 0, shake: 0.8, sfx: 'swingC' }),
  rocket: S('rocket', 'lf_rocket', 1.033, 2.0, { at: 1.0, limb: 'hand_r', lunge: [0.35, 1.0, 7.5], reach: 2.6, arc: 1.0, dmg: 18, posture: 16, rm: 0.3, sfx: 'swingC' }),
  retort: S('retort', 'lf_whip', 0.467, 1.6, { at: 0.42, limb: 'foot_r', reach: 3.6, arc: 2.2, dmg: 12, stretch: 5, sfx: 'swingH' }),
};
export const CORSAIR: BossDef = { id: 'corsair', name: 'THE RUBBER CORSAIR', title: 'Keeper of the Second Bell', model: 'lf', scale: 1, weapon: 'none',
  hp: 1150, moves: LF, loco: LOCO('lf'), roarClip: 'lf_roar', stage: 'ferryman', music: 'ferryman', fxc: ['#ff5a4a', '#fff0e0'],
  patterns: [
    P('pistol', ['pistol'], 1.5, 4.4, 3, 1.8), P('gat', ['g1', 'g2'], 0, 3.4, 3, 2.5), P('whip', ['whip'], 0, 3.6, 2, 2.5),
    P('baz', ['bazooka'], 1.8, 4.0, 2, 4), P('axe', ['axe'], 0, 3.2, 1.5, 4), P('rocket', ['rocket'], 4, 11, 3, 3.5),
    P('gat3', ['g1', 'g2', 'pistol'], 0, 3.4, 3, 3, 2), P('wbaz', ['whip', 'bazooka'], 0, 3.4, 2, 4, 2), P('raxe', ['rocket', 'axe'], 4, 11, 2, 5, 2),
  ], walk: 1.6, trail: '#ff9a7a', glow: '#ff6a4a', mood: ['#ffc8a0', 1.2, '#fff0d8'], ...tier(2) };

/* ---- 3. THE THREE-BLADE WANDERER: a scarred swordsman with a blade in each hand; crossing cuts, a dash that passes through you, a tornado ---- */
const ZR: Record<string, MoveDef> = {
  cross: S('cross', 'zr_cross', 0.85, 1.8, { at: 0.66, arc: 1.3, dmg: 16, posture: 14, sfx: 'swingH' }),
  co1: S('co1', 'zr_combo', 0.6, 2.4, { to: 0.95, at: 0.52, dmg: 12, sfx: 'swing1' }),
  co2: S('co2', 'zr_combo', 1.333, 2.4, { from: 0.95, to: 1.5, at: 0.3, dmg: 13, sfx: 'swing2' }),
  co3: S('co3', 'zr_combo', 1.6, 2.4, { from: 1.5, at: 0.16, dmg: 15, posture: 16, sfx: 'swingH' }),
  dash: S('dash', 'zr_dash', 0.733, 1.8, { at: 0.72, red: true, lunge: [0.3, 0.74, 7], reach: 3.0, arc: 0.8, dmg: 20, posture: 0, rm: 0.3, sfx: 'swingC' }),
  over: S('over', 'zr_over', 0.5, 1.8, { at: 0.66, arc: 0.6, dmg: 18, posture: 18, shake: 0.6, sfx: 'swingH' }),
  thrust: S('thrust', 'zr_thrust', 0.433, 1.6, { at: 0.6, lunge: [0.2, 0.6, 4.5], arc: 0.5, dmg: 15, rm: 0.4, sfx: 'swing2' }),
  tornado: S('tornado', 'zr_tornado', 0.9, 2.2, { at: 0.95, arc: 3.14, reach: 3.0, dmg: 16, posture: 14, fx: 'ring', fxAt: 0.35, fxR: 3.6, fxDelay: 0.6, red: true, sfx: 'swingH' }),
  xwave: X('xwave', 'zr_cross', 0.85, 1.8, { at: 0.7, fx: 'cross', fxSpeed: 14, fxSize: 1.0, dmg: 15, posture: 12, trail: [0.5, 0.85] }),
  retort: S('retort', 'zr_cross', 0.85, 1.8, { at: 0.45, arc: 1.6, dmg: 14, sfx: 'swingH' }),
};
export const WANDERER: BossDef = { id: 'wanderer', name: 'THE THREE-BLADE WANDERER', title: 'Keeper of the Third Bell', model: 'zr', scale: 1, weapon: 'twin',
  katana: { steel: '#8c929c', spine: '#202228', flat: '#5a5e68', edge: '#d8dde6', wrap: '#e8e4da', hamon: '#c8d0dc' },
  hp: 1250, moves: ZR, loco: LOCO('zr'), gripClip: 'zr_idle', roarClip: 'zr_roar', stage: 'warlord', music: 'warlord', fxc: ['#7ee0a0', '#f2fff6'],
  patterns: [
    P('cross', ['cross'], 0, 3.4, 3, 2), P('co', ['co1', 'co2', 'co3'], 0, 3.4, 3, 2.6), P('over', ['over'], 0, 3.2, 2, 3),
    P('thrust', ['thrust'], 2.5, 6, 2, 3), P('dash', ['dash'], 3.5, 9, 3, 3.5), P('xwave', ['xwave'], 4.5, 12, 2, 4),
    P('tornado', ['tornado'], 0, 3.0, 2, 6, 2), P('cothr', ['co1', 'co2', 'thrust'], 0, 3.4, 2, 4, 2), P('dashx', ['xwave', 'dash'], 5, 12, 2, 5, 2),
  ], walk: 1.4, trail: '#9fffc4', glow: '#5aff9a', mood: ['#c8ffd8', 1.2, '#f0ffe8'], ...tier(3) };

/* ---- 4. THE MOON-FANG REAPER: an orange-haired soul reaper with a slab of a blade; flying crescents, the flash step, and a cross of black moonlight when he lets go ---- */
const IC: Record<string, MoveDef> = {
  slash: S('slash', 'ic_slash', 0.367, 1.6, { at: 0.58, arc: 1.2, reach: 3.5, dmg: 16, sfx: 'swingH' }),
  upper: S('upper', 'ic_upper', 0.533, 1.6, { at: 0.55, arc: 1.0, reach: 3.4, dmg: 16, posture: 14, sfx: 'swing2' }),
  co1: S('co1', 'ic_combo', 0.733, 2.4, { to: 1.05, at: 0.6, reach: 3.5, dmg: 14, sfx: 'swing1' }),
  co2: S('co2', 'ic_combo', 1.5, 2.4, { from: 1.05, at: 0.42, reach: 3.5, dmg: 17, posture: 16, sfx: 'swingH' }),
  spin: S('spin', 'ic_spin', 1.0, 1.8, { at: 0.9, arc: 3.14, reach: 3.6, dmg: 17, posture: 14, sfx: 'swingH' }),
  flash: S('flash', 'ic_flash', 0.467, 1.6, { at: 0.66, red: true, lunge: [0.2, 0.66, 8], reach: 3.0, arc: 0.7, dmg: 22, posture: 0, rm: 0.3, sfx: 'swingC' }),
  step: S('step', 'ic_slash', 0.367, 1.6, { at: 0.62, blink: [0.08, 0.34], arc: 1.3, reach: 3.5, dmg: 16, posture: 14, sfx: 'swingH' }),
  wave: X('wave', 'ic_wave', 0.633, 1.8, { at: 0.7, fx: 'wave', fxSpeed: 15, fxSize: 1.25, fxTilt: 0.6, dmg: 18, posture: 14, trail: [0.5, 0.85] }),
  cross: X('cross', 'ic_wave', 0.633, 1.8, { at: 0.7, red: true, fx: 'cross', fxSpeed: 17, fxSize: 1.4, dmg: 24, posture: 0, trail: [0.5, 0.85] }),
  retort: S('retort', 'ic_spin', 1.0, 1.8, { at: 0.5, arc: 3.14, reach: 3.5, dmg: 15, sfx: 'swingH' }),
};
export const REAPER: BossDef = { id: 'reaper', name: 'THE MOON-FANG REAPER', title: 'Keeper of the Fourth Bell', model: 'ic', scale: 1, weapon: 'bigsword',
  hp: 1300, moves: IC, loco: LOCO('ic'), gripFlip: true, gripClip: 'ic_idle', roarClip: 'ic_roar', stage: 'warlord', music: 'warlord', fxc: ['#8ab8ff', '#ffffff'], aura: '#ff2a3a',
  patterns: [
    P('slash', ['slash'], 0, 3.6, 3, 1.8), P('co', ['co1', 'co2'], 0, 3.6, 3, 2.6), P('upper', ['upper'], 0, 3.2, 2, 2.6), P('spin', ['spin'], 0, 3.3, 1.5, 4),
    P('wave', ['wave'], 3.5, 12, 3, 3.2), P('flash', ['flash'], 4, 10, 2, 4), P('step', ['step'], 2, 9, 2, 5),
    P('cross', ['cross'], 4, 12, 2, 5, 2), P('stepco', ['step', 'co1', 'co2'], 2, 9, 2, 5, 2), P('wavefl', ['wave', 'flash'], 5, 12, 2, 5, 2),
  ], walk: 1.5, trail: '#a8c8ff', glow: '#ff3a4a', mood: ['#b8c8ff', 1.3, '#ffe0e0'], ...tier(4) };

/* ---- 5. THE SORCERER KILLER: no power at all, just a body built to murder: a hooked knife, speed you can't read, gone and behind you ---- */
const TZ: Record<string, MoveDef> = {
  stab: S('stab', 'tz_stab', 0.45, 1.4, { to: 0.62, at: 0.55, red: true, lunge: [0.1, 0.55, 6.5], reach: 2.8, arc: 0.6, dmg: 20, posture: 0, rm: 0.25, sfx: 'swingC' }),
  c1: S('c1', 'tz_combo', 0.4, 2.0, { to: 0.75, at: 0.42, reach: 2.7, dmg: 11, sfx: 'swing1' }),
  c2: S('c2', 'tz_combo', 0.9, 2.0, { from: 0.75, to: 1.15, at: 0.2, reach: 2.7, dmg: 11, sfx: 'swing2' }),
  c3: S('c3', 'tz_combo', 1.4, 2.0, { from: 1.15, at: 0.22, reach: 2.8, dmg: 14, posture: 14, sfx: 'swingH' }),
  kick: S('kick', 'tz_kick', 0.42, 1.4, { at: 0.5, reach: 2.9, arc: 1.4, dmg: 16, posture: 18, shake: 0.5, sfx: 'swingH' }),
  drop: S('drop', 'tz_drop', 0.95, 1.8, { at: 0.95, red: true, lunge: [0.2, 0.9, 5], reach: 2.6, arc: 3.14, dmg: 20, posture: 0, shake: 0.8, fx: 'ring', fxAt: 0.95, fxR: 3.2, fxDelay: 0, sfx: 'swingC' }),
  sweep: S('sweep', 'tz_sweep', 0.6, 1.4, { at: 0.55, reach: 3.0, arc: 2.6, dmg: 14, posture: 12, sfx: 'swing2' }),
  f1: S('f1', 'tz_flurry', 0.17, 1.8, { to: 0.3, at: 0.36, reach: 2.6, dmg: 8, posture: 6, sfx: 'swing1' }),
  f2: S('f2', 'tz_flurry', 0.37, 1.8, { from: 0.3, to: 0.48, at: 0.1, reach: 2.6, dmg: 8, posture: 6, sfx: 'swing2' }),
  f3: S('f3', 'tz_flurry', 0.65, 1.8, { from: 0.48, at: 0.2, lunge: [0.0, 0.2, 2.5], reach: 2.8, dmg: 14, posture: 14, sfx: 'swingC' }),
  behind: S('behind', 'tz_sweep', 0.6, 1.4, { at: 0.75, blink: [0.06, 0.4], reach: 3.0, arc: 2.4, dmg: 18, posture: 14, rm: 0.2, sfx: 'swingC' }),
  retort: S('retort', 'tz_sweep', 0.6, 1.4, { at: 0.4, reach: 3.0, arc: 2.6, dmg: 13, sfx: 'swing2' }),
};
export const KILLER: BossDef = { id: 'killer', name: 'THE SORCERER KILLER', title: 'Keeper of the Fifth Bell', model: 'tz', scale: 1, weapon: 'knife',
  hp: 1300, moves: TZ, loco: LOCO('tz'), gripClip: 'tz_idle', roarClip: 'tz_roar', stage: 'ferryman', music: 'ferryman', fxc: ['#c8ccd8', '#ffffff'],
  patterns: [
    P('c', ['c1', 'c2', 'c3'], 0, 3.0, 3, 2.4), P('kick', ['kick'], 0, 3.0, 2, 2.4), P('sweep', ['sweep'], 0, 3.2, 2, 2.6), P('fl', ['f1', 'f2', 'f3'], 0, 3.0, 2, 3),
    P('stab', ['stab'], 3, 8, 3, 3), P('drop', ['drop'], 2.5, 7, 2, 4), P('behind', ['behind'], 3, 12, 2, 4.5),
    P('bfl', ['behind', 'f1', 'f2', 'f3'], 3, 12, 2, 5, 2), P('stabk', ['stab', 'kick'], 3, 8, 2, 4, 2), P('cbeh', ['c1', 'c2', 'behind'], 0, 3.2, 2, 5, 2),
  ], walk: 1.9, trail: '#e4e8f0', glow: '#9aa4b8', mood: ['#d0d4dc', 1.1, '#f0f0f0'], ...tier(5) };

/* ---- 6. THE SAIYAN PRINCE: arrogance and fists; rush combos, ki blasts thrown like insults, and a purple beam he charges at his side ---- */
const VG: Record<string, MoveDef> = {
  r1: S('r1', 'vg_rush', 0.367, 2.0, { to: 0.47, at: 0.5, lunge: [0.1, 0.5, 3.5], reach: 2.6, dmg: 10, posture: 8, sfx: 'swing1' }),
  r2: S('r2', 'vg_rush', 0.567, 2.0, { from: 0.47, to: 0.65, at: 0.12, reach: 2.6, dmg: 10, posture: 8, sfx: 'swing2' }),
  r3: S('r3', 'vg_rush', 0.733, 2.0, { from: 0.65, at: 0.16, reach: 2.7, dmg: 14, posture: 16, shake: 0.5, sfx: 'swingH' }),
  kick: S('kick', 'vg_kick', 0.4, 1.6, { at: 0.5, reach: 2.9, arc: 1.5, dmg: 16, posture: 16, sfx: 'swingH' }),
  elbow: S('elbow', 'vg_elbow', 0.467, 1.6, { at: 0.52, lunge: [0.1, 0.5, 3], reach: 2.6, dmg: 15, posture: 18, sfx: 'swing2' }),
  smash: S('smash', 'vg_smash', 0.7, 1.8, { at: 0.85, red: true, lunge: [0.2, 0.8, 4.5], reach: 2.8, arc: 3.14, dmg: 20, posture: 0, shake: 0.9, fx: 'ring', fxAt: 0.85, fxR: 3.4, fxDelay: 0, sfx: 'swingC' }),
  b1: X('b1', 'vg_blast', 0.2, 2.0, { to: 0.4, at: 0.5, fx: 'orb', fxHand: 'r', fxSize: 0.28, fxSpeed: 16, fxHome: 0.4, dmg: 10, posture: 8 }),
  b2: X('b2', 'vg_blast', 0.5, 2.0, { from: 0.4, at: 0.2, fx: 'orb', fxHand: 'l', fxSize: 0.28, fxSpeed: 17, fxHome: 0.4, dmg: 10, posture: 8 }),
  volley: X('volley', 'vg_blast', 0.467, 2.0, { at: 0.75, fx: 'orbs', fxN: 5, fxHand: 'r', fxSize: 0.26, fxSpeed: 15, fxHome: 0.2, dmg: 9, posture: 8 }),
  gun: X('gun', 'vg_gun', 0.9, 2.6, { at: 1.25, red: true, fx: 'beam', fxDur: 0.8, fxR: 0.6, fxCharge: 0.4, dmg: 22, posture: 0, shake: 0.8 }),
  retort: S('retort', 'vg_elbow', 0.467, 1.6, { at: 0.36, reach: 2.6, dmg: 13, sfx: 'swing2' }),
};
export const PRINCE: BossDef = { id: 'prince', name: 'THE SAIYAN PRINCE', title: 'Keeper of the Sixth Bell', model: 'vg', scale: 1, weapon: 'none',
  hp: 1150, moves: VG, loco: LOCO('vg'), gripClip: 'vg_idle', roarClip: 'vg_roar', stage: 'warlord', music: 'warlord', fxc: ['#b45aff', '#f4e8ff'], aura: '#ffd84a',
  patterns: [
    P('rush', ['r1', 'r2', 'r3'], 0, 4.5, 3, 2.4), P('kick', ['kick'], 0, 3.0, 2, 2.4), P('elbow', ['elbow'], 0, 3.2, 2, 2.6), P('smash', ['smash'], 2, 6.5, 2, 4),
    P('blast', ['b1', 'b2'], 4, 14, 3, 3), P('gun', ['gun'], 5, 16, 2, 6),
    P('volley', ['volley'], 4, 14, 2, 4, 2), P('blrush', ['b1', 'b2', 'r1', 'r2', 'r3'], 4, 12, 2, 5, 2), P('kgun', ['kick', 'gun'], 0, 3.2, 1.5, 7, 2),
  ], walk: 1.6, trail: '#c89aff', glow: '#b45aff', mood: ['#d8c8ff', 1.2, '#fff0d8'], ...tier(6) };

/* ---- 7. THE MASKED WAR-LORD: a white mask with one ringed eye; blows pass through him, he walks through you, the ground grows spikes, and his eye pulls ---- */
const OB: Record<string, MoveDef> = {
  sweep: S('sweep', 'ob_staff', 0.48, 1.8, { at: 0.6, reach: 3.6, arc: 2.2, dmg: 15, posture: 12, sfx: 'swingH' }),
  t1: S('t1', 'ob_staff2', 0.567, 2.2, { to: 0.7, at: 0.55, reach: 3.8, arc: 0.5, dmg: 12, posture: 10, sfx: 'swing1' }),
  t2: S('t2', 'ob_staff2', 0.833, 2.2, { from: 0.7, to: 1.1, at: 0.2, reach: 3.8, arc: 0.5, dmg: 12, posture: 10, sfx: 'swing2' }),
  t3: S('t3', 'ob_staff2', 1.45, 2.2, { from: 1.1, at: 0.38, reach: 3.6, arc: 0.8, dmg: 17, posture: 18, shake: 0.6, sfx: 'swingH' }),
  kick: S('kick', 'ob_kick', 0.467, 1.8, { to: 0.8, at: 0.5, reach: 2.8, arc: 1.4, dmg: 14, posture: 14, sfx: 'swing2' }),
  kick2: S('kick2', 'ob_kick', 1.1, 1.8, { from: 0.8, at: 0.3, reach: 2.9, arc: 1.8, dmg: 15, posture: 16, sfx: 'swingH' }),
  palm: S('palm', 'ob_palm', 0.267, 1.4, { at: 0.5, reach: 2.8, arc: 0.7, dmg: 16, posture: 18, sfx: 'swing2' }),
  phase: S('phase', 'ob_palm', 0.267, 1.4, { at: 0.72, blink: [0.04, 0.42], reach: 2.8, arc: 0.9, dmg: 18, posture: 16, sfx: 'swingC' }),
  spikes: X('spikes', 'ob_seal', 1.5, 2.2, { at: 1.3, fx: 'zones', fxN: 5, fxR: 1.5, fxDelay: 0.7, fxGap: 0.15, dmg: 16, posture: 12 }),
  eye: X('eye', 'ob_grab', 0.6, 1.6, { at: 0.8, red: true, fx: 'pillar', fxR: 2.0, fxDelay: 0.55, dmg: 24, posture: 0 }),
  retort: S('retort', 'ob_staff', 0.48, 1.8, { at: 0.42, reach: 3.5, arc: 2.2, dmg: 13, sfx: 'swingH' }),
};
export const WARLORD2: BossDef = { id: 'masked', name: 'THE MASKED WAR-LORD', title: 'Keeper of the Seventh Bell', model: 'ob', scale: 1, weapon: 'staff', staffUp: true,
  hp: 1150, moves: OB, loco: LOCO('ob'), gripClip: 'ob_staff', roarClip: 'ob_roar', stage: 'ferryman', music: 'ferryman', fxc: ['#9a5aff', '#e8dcff'], aura: '#7a3aff',
  patterns: [
    P('sweep', ['sweep'], 0, 3.8, 3, 2.2), P('thr', ['t1', 't2', 't3'], 0, 4.0, 3, 2.8), P('kick', ['kick', 'kick2'], 0, 3.0, 2, 2.6), P('palm', ['palm'], 0, 3.0, 2, 2.4),
    P('phase', ['phase'], 2.5, 12, 2.5, 3.5), P('spikes', ['spikes'], 3.5, 14, 2.5, 4), P('eye', ['eye'], 3, 12, 1.5, 6),
    P('phthr', ['phase', 't1', 't2', 't3'], 2.5, 12, 2, 5, 2), P('spkeye', ['spikes', 'eye'], 4, 14, 2, 6, 2), P('phkick', ['phase', 'kick', 'kick2'], 2.5, 12, 2, 5, 2),
  ], walk: 1.4, trail: '#b48aff', glow: '#9a5aff', mood: ['#c8b8ff', 1.1, '#e8e0ff'], ...tier(7) };

/* ---- 8. THE ORANGE-GI LEGEND: cheerful and relentless; combos that don't stop, gone in a blink and at your back, and the blue wave he cups at his hip ---- */
const GK: Record<string, MoveDef> = {
  c1: S('c1', 'gk_combo', 0.233, 2.4, { to: 0.33, at: 0.45, lunge: [0.05, 0.45, 2.5], reach: 2.6, dmg: 8, posture: 6, sfx: 'swing1' }),
  c2: S('c2', 'gk_combo', 0.433, 2.4, { from: 0.33, to: 0.7, at: 0.1, reach: 2.6, dmg: 9, posture: 8, sfx: 'swing2' }),
  c3: S('c3', 'gk_combo', 1.033, 2.4, { from: 0.7, to: 1.12, at: 0.28, reach: 2.6, dmg: 10, posture: 10, sfx: 'swing1' }),
  c4: S('c4', 'gk_combo', 1.267, 2.4, { from: 1.12, at: 0.18, limb: 'foot_l', reach: 3.0, arc: 1.6, dmg: 14, posture: 16, sfx: 'swingH' }),
  k1: S('k1', 'gk_kick', 0.3, 2.0, { to: 0.45, at: 0.48, reach: 3.0, arc: 1.2, dmg: 13, posture: 12, sfx: 'swingH' }),
  k2: S('k2', 'gk_kick', 0.633, 2.0, { from: 0.45, at: 0.22, reach: 3.0, arc: 1.6, dmg: 14, posture: 16, sfx: 'swingH' }),
  dragon: S('dragon', 'gk_dragon', 0.967, 1.8, { at: 0.9, red: true, lunge: [0.2, 0.85, 4], reach: 2.6, arc: 1.0, dmg: 22, posture: 0, shake: 0.8, sfx: 'swingC' }),
  smash: S('smash', 'gk_smash', 0.633, 2.0, { at: 0.8, lunge: [0.1, 0.75, 4], reach: 2.8, arc: 3.14, dmg: 18, posture: 20, shake: 0.9, fx: 'ring', fxAt: 0.8, fxR: 3.6, fxDelay: 0, sfx: 'swingC' }),
  blink: S('blink', 'gk_elbow', 0.2, 1.6, { at: 0.62, blink: [0.04, 0.36], reach: 2.6, arc: 1.0, dmg: 16, posture: 16, sfx: 'swingC' }),
  knee: S('knee', 'gk_elbow', 0.733, 1.6, { from: 0.4, at: 0.3, reach: 2.4, dmg: 14, posture: 14, sfx: 'swing2' }),
  orbs: X('orbs', 'gk_kick', 0.3, 2.0, { at: 0.55, fx: 'orbs', fxN: 3, fxHand: 'r', fxSize: 0.3, fxSpeed: 16, fxHome: 0.35, dmg: 10, posture: 8 }),
  wave: X('wave', 'gk_wave', 1.9, 3.0, { at: 1.5, red: true, fx: 'beam', fxDur: 0.9, fxR: 0.7, fxCharge: 0.45, dmg: 28, posture: 0, shake: 1 }),
  retort: S('retort', 'gk_kick', 0.3, 2.0, { at: 0.36, reach: 3.0, arc: 1.4, dmg: 13, sfx: 'swingH' }),
};
export const LEGEND: BossDef = { id: 'legend', name: 'THE ORANGE-GI LEGEND', title: 'Keeper of the Eighth Bell', model: 'gk', scale: 1, weapon: 'none',
  hp: 1300, moves: GK, loco: LOCO('gk'), gripClip: 'gk_idle', roarClip: 'gk_roar', stage: 'warlord', music: 'warlord', fxc: ['#4ab8ff', '#eaf8ff'], aura: '#ffe04a',
  patterns: [
    P('combo', ['c1', 'c2', 'c3', 'c4'], 0, 3.6, 3, 2.6), P('kicks', ['k1', 'k2'], 0, 3.2, 2, 2.4), P('smash', ['smash'], 1.5, 6, 2, 3.5), P('dragon', ['dragon'], 0, 5, 2, 4),
    P('blink', ['blink', 'knee'], 3, 14, 3, 3.2), P('orbs', ['orbs'], 4, 14, 2, 3.5), P('wave', ['wave'], 5, 16, 2, 7),
    P('blcombo', ['blink', 'c1', 'c2', 'c3', 'c4'], 3, 14, 2, 5, 2), P('kdragon', ['k1', 'k2', 'dragon'], 0, 3.2, 2, 5, 2), P('blwave', ['blink', 'wave'], 3, 14, 1.5, 8, 2),
  ], walk: 1.7, trail: '#9ad8ff', glow: '#4ab8ff', mood: ['#d8ecff', 1.2, '#fff4d0'], ...tier(8) };

/* ---- 9. THE FOUR-EYED KING: a cursed sovereign who cuts the air itself; invisible slashes, a burning arrow, and a shrine that cuts everything inside it ---- */
const SU: Record<string, MoveDef> = {
  cleave: S('cleave', 'su_cleave', 0.267, 1.4, { at: 0.45, reach: 3.2, arc: 1.6, dmg: 15, posture: 14, sfx: 'swingH' }),
  d1: X('d1', 'su_dismantle', 0.367, 2.0, { to: 0.6, at: 0.5, fx: 'wave', fxSpeed: 19, fxSize: 0.8, fxTilt: -0.5, dmg: 11, posture: 8, trail: [0.3, 0.55] }),
  d2: X('d2', 'su_dismantle', 0.833, 2.0, { from: 0.6, to: 1.1, at: 0.22, fx: 'wave', fxSpeed: 19, fxSize: 0.8, fxTilt: 0.5, dmg: 11, posture: 8, trail: [0.05, 0.3] }),
  d3: X('d3', 'su_dismantle', 1.367, 2.0, { from: 1.1, at: 0.25, fx: 'wave', fxSpeed: 20, fxSize: 0.9, fxTilt: -1.2, dmg: 12, posture: 10, trail: [0.08, 0.32] }),
  p1: S('p1', 'su_punch', 0.267, 1.6, { to: 0.4, at: 0.42, lunge: [0.05, 0.42, 3.5], reach: 2.6, dmg: 13, posture: 12, sfx: 'swing2' }),
  p2: S('p2', 'su_punch', 0.567, 1.6, { from: 0.4, at: 0.17, limb: 'foot_l', reach: 2.4, dmg: 14, posture: 16, sfx: 'swingH' }),
  kick: S('kick', 'su_kick', 0.333, 1.6, { at: 0.45, limb: 'foot_r', reach: 3.0, arc: 1.6, dmg: 16, posture: 18, shake: 0.5, sfx: 'swingH' }),
  arrow: X('arrow', 'su_arrow', 1.8, 2.6, { at: 1.4, red: true, fx: 'orb', fxHand: 'both', fxSize: 0.42, fxSpeed: 26, fxHome: 0.15, fxCharge: 0.4, dmg: 22, posture: 0, shake: 0.8 }),
  shrine: X('shrine', 'su_shrine', 1.8, 2.6, { at: 1.6, fx: 'zones', fxN: 9, fxR: 1.4, fxDelay: 0.85, fxGap: 0.1, dmg: 15, posture: 10 }),
  retort: S('retort', 'su_cleave', 0.267, 1.4, { at: 0.34, reach: 3.2, arc: 1.8, dmg: 14, sfx: 'swingH' }),
};
export const KING: BossDef = { id: 'king', name: 'THE FOUR-EYED KING', title: 'Keeper of the Ninth Bell', model: 'su', scale: 1, weapon: 'none',
  hp: 1150, moves: SU, loco: LOCO('su'), gripClip: 'su_idle', roarClip: 'su_roar', stage: 'warlord', music: 'warlord', fxc: ['#ff2a3a', '#ffe0e0'], aura: '#ff1a2a',
  patterns: [
    P('cleave', ['cleave'], 0, 3.4, 3, 2), P('punch', ['p1', 'p2'], 0, 3.6, 2, 2.4), P('kick', ['kick'], 0, 3.2, 2, 2.4),
    P('dis', ['d1', 'd2', 'd3'], 3, 14, 3, 3.2), P('arrow', ['arrow'], 5, 16, 2, 6), P('shrine', ['shrine'], 0, 12, 1.5, 7, 2),
    P('cldis', ['cleave', 'd1', 'd2', 'd3'], 0, 3.6, 2, 4, 2), P('pkarrow', ['p1', 'p2', 'arrow'], 0, 3.6, 1.5, 7, 2),
  ], walk: 1.5, trail: '#ff6a6a', glow: '#ff2a3a', mood: ['#ffc8c8', 1.2, '#ffe8e0'], ...tier(9) };

/* ---- 10. THE BORED DESTROYER: a cat-god who can't be bothered; a flick that hits like a wall, a sun-orb thrown overhand, and an open palm that unmakes ---- */
const BE: Record<string, MoveDef> = {
  flick: S('flick', 'be_flick', 0.6, 1.4, { at: 0.42, reach: 2.6, arc: 0.8, dmg: 15, posture: 24, shake: 0.7, sfx: 'swingC' }),
  chop: S('chop', 'be_chop', 0.333, 1.6, { to: 0.45, at: 0.42, lunge: [0.05, 0.42, 3], reach: 2.6, dmg: 13, posture: 12, sfx: 'swing2' }),
  slap: S('slap', 'be_chop', 0.567, 1.6, { from: 0.45, at: 0.14, limb: 'hand_l', reach: 2.6, arc: 1.6, dmg: 14, posture: 16, sfx: 'swingH' }),
  kick: S('kick', 'be_kick', 0.433, 1.4, { at: 0.45, limb: 'foot_r', reach: 3.0, arc: 1.2, dmg: 16, posture: 18, shake: 0.5, sfx: 'swingH' }),
  f1: S('f1', 'be_flurry', 0.3, 2.0, { to: 0.42, at: 0.38, lunge: [0.0, 0.38, 2.5], reach: 2.6, dmg: 8, posture: 6, sfx: 'swing1' }),
  f2: S('f2', 'be_flurry', 0.533, 2.0, { from: 0.42, to: 0.65, at: 0.1, limb: 'hand_l', reach: 2.6, dmg: 8, posture: 6, sfx: 'swing2' }),
  f3: S('f3', 'be_flurry', 0.767, 2.0, { from: 0.65, to: 0.95, at: 0.1, limb: 'foot_l', reach: 2.8, dmg: 9, posture: 8, sfx: 'swing1' }),
  f4: S('f4', 'be_flurry', 1.2, 2.0, { from: 0.95, at: 0.22, limb: 'foot_l', reach: 3.0, arc: 1.6, dmg: 13, posture: 16, sfx: 'swingH' }),
  behind: S('behind', 'be_kick', 0.433, 1.4, { at: 0.66, blink: [0.04, 0.36], limb: 'foot_r', reach: 3.0, arc: 1.4, dmg: 17, posture: 18, sfx: 'swingC' }),
  sun: X('sun', 'be_orb', 1.867, 2.6, { at: 1.55, fx: 'orb', fxHand: 'up', fxSize: 0.7, fxSpeed: 10, fxHome: 0.9, fxCharge: 0.7, dmg: 22, posture: 20, shake: 0.8 }),
  unmake: X('unmake', 'be_palm', 1.4, 2.0, { at: 1.1, red: true, fx: 'pillar', fxR: 2.2, fxDelay: 0.55, dmg: 24, posture: 0, shake: 1 }),
  retort: S('retort', 'be_kick', 0.433, 1.4, { at: 0.34, limb: 'foot_r', reach: 3.0, arc: 1.4, dmg: 14, sfx: 'swingH' }),
};
export const DESTROYER: BossDef = { id: 'destroyer', name: 'THE BORED DESTROYER', title: 'Keeper of the Tenth Bell', model: 'be', scale: 1, weapon: 'none',
  hp: 1100, moves: BE, loco: LOCO('be'), gripClip: 'be_idle', roarClip: 'be_roar', stage: 'ferryman', music: 'ferryman', fxc: ['#c86aff', '#fff0ff'], aura: '#d68aff',
  patterns: [
    P('flick', ['flick'], 0, 3.0, 2.5, 2.2), P('chop', ['chop', 'slap'], 0, 3.4, 3, 2.4), P('kick', ['kick'], 0, 3.2, 2, 2.2), P('fl', ['f1', 'f2', 'f3', 'f4'], 0, 3.4, 2, 3),
    P('behind', ['behind'], 3, 14, 2.5, 3.5), P('sun', ['sun'], 4, 16, 2, 6), P('unmake', ['unmake'], 0, 9, 1.5, 7),
    P('behfl', ['behind', 'f1', 'f2', 'f3', 'f4'], 3, 14, 2, 5, 2), P('flunm', ['flick', 'unmake'], 0, 3.0, 1.5, 8, 2), P('sunbeh', ['sun', 'behind'], 4, 16, 2, 6, 2),
  ], walk: 1.3, trail: '#e0b0ff', glow: '#c86aff', mood: ['#e8d0ff', 1.15, '#fff0e0'], ...tier(10) };

/* ---- FINAL. THE GHOST OF THE FIRST CLAN: the warlord who outlived his age; a war fan that turns blows back, a sickle, a sea of fire, and stars pulled down out of the sky ---- */
const MD: Record<string, MoveDef> = {
  fan: S('fan', 'md_fan', 0.3, 1.8, { at: 0.44, limb: 'hand_l', reach: 3.2, arc: 2.0, dmg: 17, posture: 18, shake: 0.5, sfx: 'swingH' }),
  c1: S('c1', 'md_combo', 0.233, 2.4, { to: 0.48, at: 0.34, lunge: [0.0, 0.34, 3.5], reach: 2.7, dmg: 12, posture: 10, sfx: 'swing1' }),
  c2: S('c2', 'md_combo', 0.733, 2.4, { from: 0.48, to: 0.93, at: 0.16, reach: 2.7, dmg: 12, posture: 10, sfx: 'swing2' }),
  c3: S('c3', 'md_combo', 1.133, 2.4, { from: 0.93, at: 0.16, limb: 'hand_l', reach: 3.1, arc: 2.0, dmg: 16, posture: 16, sfx: 'swingH' }),
  slam: S('slam', 'md_slam', 0.433, 1.8, { at: 0.5, red: true, limb: 'hand_l', reach: 3.0, arc: 1.2, dmg: 24, posture: 0, shake: 0.9, fx: 'ring', fxAt: 0.5, sfx: 'swingH' }),
  kick: S('kick', 'md_kick', 0.267, 1.8, { at: 0.4, limb: 'foot_r', reach: 3.0, arc: 1.6, dmg: 15, posture: 16, sfx: 'swingC' }),
  fire: X('fire', 'md_fire', 1.6, 2.6, { at: 1.3, fx: 'beam', fxHand: 'head', fxSize: 1.6, fxCharge: 0.5, dmg: 22, posture: 14, shake: 0.7 }),
  meteor: X('meteor', 'md_meteor', 2.5, 3.0, { at: 2.0, fx: 'zones', fxN: 7, fxR: 2.0, fxDelay: 1.0, fxGap: 0.18, dmg: 26, posture: 18, shake: 1 }),
  blink: X('blink', 'md_kick', 0.267, 1.8, { at: 0.62, blink: [0.04, 0.4], limb: 'foot_r', reach: 3.0, arc: 1.6, dmg: 16, posture: 16 }),
  retort: S('retort', 'md_fan', 0.3, 1.8, { at: 0.34, limb: 'hand_l', reach: 3.2, arc: 2.2, dmg: 16, sfx: 'swingH' }),
};
export const MADARA: BossDef = { id: 'madara', name: 'THE GHOST OF THE FIRST CLAN', title: 'Who Rings the Last Bell', model: 'md', scale: 1, weapon: 'fan',
  hp: 2000, moves: MD, loco: LOCO('md'), gripClip: 'md_idle', roarClip: 'md_roar', stage: 'ferryman', music: 'warlord', fxc: ['#ff5a1a', '#ffe0b0'], aura: '#ff3a1a',
  patterns: [
    P('fan', ['fan'], 0, 3.6, 3, 2), P('combo', ['c1', 'c2', 'c3'], 0, 3.6, 3, 2.6), P('kick', ['kick'], 0, 3.2, 2, 2.2), P('slam', ['slam'], 0, 3.2, 1.5, 4.5),
    P('fire', ['fire'], 4, 16, 2, 6), P('blink', ['blink', 'c1', 'c2', 'c3'], 3, 14, 2, 4.5), P('meteor', ['meteor'], 5, 20, 1.5, 9, 2),
    P('cslam', ['c1', 'c2', 'c3', 'slam'], 0, 3.6, 2, 5, 2), P('fanfire', ['fan', 'fire'], 0, 4, 1.5, 7, 2), P('metblink', ['meteor', 'blink'], 5, 20, 1, 10, 2),
  ], walk: 1.6, speed: 1.15, dmgMul: 1.1, think: [0.28, 0.3], retort: true, phase2: true, postureRegen: 1.3, brokenTime: 2.1, trail: '#ff9a5a', glow: '#ff5a1a', mood: ['#ffc8a8', 1.3, '#ffe8d0'] };

export const NEW_BOSSES: BossDef[] = [PILGRIM, CORSAIR, WANDERER, REAPER, KILLER, PRINCE, WARLORD2, LEGEND, KING, DESTROYER];
