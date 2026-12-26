import { yawAt } from '../anim/Yaw';
import { warp } from '../anim/Animator';
import * as THREE from 'three';
import { Fighter, angDiff } from './Fighter';
import type { MoveDef } from './Moves';

/** Ferryman moves. Clip times from tools/analyze.mjs (hand-speed peaks). Warps hold anticipation long enough
 *  for the telegraph rule: white glint >= 350 ms before contact, red >= 500 ms. Recovery tails are the punish windows. */
const M = (o: Partial<MoveDef> & Pick<MoveDef, 'id' | 'clip' | 'warp' | 'end'>): MoveDef => ({ reach: 3.3, arc: 1.2, dmg: 16, posture: 12, hitstop: 0.06, shake: 0.4, turn: 3.2, rm: 0.7, ...o });
export const FERRY: Record<string, MoveDef> = {
  // wide oar sweep
  sweep: M({ id: 'sweep', clip: 'gs_low_slash', warp: [[0, 0.1], [0.5, 0.48], [0.6, 0.72], [1.35, 1.28]], end: 1.4, active: [0.52, 0.6], reach: 3.6, arc: 1.7, dmg: 16, glint: 0.12, trail: [0.46, 0.66], sfx: 'swingH' }),
  // two-step string; the second swing is delayed (classic mix-up)
  s1: M({ id: 's1', clip: 'gs_combo', warp: [[0, 0.3], [0.42, 0.6], [0.52, 0.95], [0.66, 1.15]], end: 0.66, active: [0.44, 0.52], reach: 3.3, dmg: 14, glint: 0.06, trail: [0.4, 0.56], sfx: 'swing1' }),
  s2: M({ id: 's2', clip: 'gs_combo', warp: [[0, 1.15], [0.5, 1.5], [0.6, 1.9], [1.2, 2.2]], end: 1.22, active: [0.52, 0.6], reach: 3.3, dmg: 15, glint: 0.14, trail: [0.48, 0.64], sfx: 'swing2' }),
  s2fast: M({ id: 's2fast', clip: 'gs_combo', warp: [[0, 1.15], [0.3, 1.5], [0.4, 1.9], [1.0, 2.2]], end: 1.02, active: [0.32, 0.4], reach: 3.3, dmg: 15, glint: -1, trail: [0.28, 0.44], sfx: 'swing2' }),
  s3: M({ id: 's3', clip: 'gs_combo', warp: [[0, 2.2], [0.46, 2.42], [0.56, 2.84], [1.3, 3.5]], end: 1.32, active: [0.48, 0.56], reach: 3.4, dmg: 18, posture: 16, glint: 0.1, trail: [0.44, 0.62], sfx: 'swingH' }),
  // delayed overhead: narrow, sidestep it
  slam: M({ id: 'slam', clip: 'gs_down_slash', warp: [[0, 0.2], [0.75, 0.72], [0.85, 0.86], [1.65, 1.86]], end: 1.7, active: [0.78, 0.85], reach: 3.5, arc: 0.55, dmg: 23, posture: 20, hitstop: 0.09, shake: 0.8, turn: 2.4, glint: 0.3, trail: [0.72, 0.9], sfx: 'swingC' }),
  // RED: the toll. full spin, unblockable: dodge it
  toll: M({ id: 'toll', clip: 'gs_spin_attack', warp: [[0, 0.3], [0.7, 0.8], [0.88, 1.2], [1.7, 1.9]], end: 1.72, active: [0.72, 0.88], reach: 3.8, arc: Math.PI, dmg: 25, posture: 0, red: true, glint: 0.12, shake: 0.7, rm: 0.4, trail: [0.66, 0.92], sfx: 'swingC' }),
  // long thrust that closes distance
  lunge: M({ id: 'lunge', clip: 'ss_high_attack', warp: [[0, 0.0], [0.5, 0.3], [0.62, 0.6], [1.3, 1.3]], end: 1.32, active: [0.5, 0.62], reach: 2.8, arc: 0.7, dmg: 18, glint: 0.12, rm: 0.9, lunge: [0.45, 0.6, 5.5], turn: 4, trail: [0.45, 0.66], sfx: 'swingH' }),
  // phase 2 RED: leap and crash down
  leap: M({ id: 'leap', clip: 'gs_jump_attack', warp: [[0, 0.3], [0.62, 0.9], [0.74, 1.1], [1.6, 2.1]], end: 1.62, active: [0.66, 0.76], reach: 3.6, arc: Math.PI, dmg: 29, red: true, glint: 0.1, rm: 0.2, lunge: [0.2, 0.62, 7], turn: 5, shake: 1.0, hitstop: 0.1, trail: [0.6, 0.8], sfx: 'swingC' }),
  // anti-mash punish: fast cross-cut with a short (350 ms) white telegraph
  retort: M({ id: 'retort', clip: 'ss_cross_slash', warp: [[0, 0.45], [0.36, 0.7], [0.44, 0.95], [0.95, 1.4]], end: 0.96, active: [0.37, 0.45], reach: 3.0, arc: 1.4, dmg: 13, posture: 14, glint: 0.0, turn: 8, trail: [0.33, 0.5], sfx: 'swing3' }),
  // phase 2: low cut (white) chained after toll
  low: M({ id: 'low', clip: 'ss_low_attack', warp: [[0, 0.2], [0.42, 0.58], [0.52, 0.85], [1.1, 1.6]], end: 1.12, active: [0.43, 0.52], reach: 3.2, arc: 1.3, dmg: 14, glint: 0.06, rm: 0.6, trail: [0.4, 0.56], sfx: 'swing2' }),
};

export interface Pattern { id: string; moves: string[]; min: number; max: number; w: number; cd: number; phase: number }
export const FERRY_PATTERNS: Pattern[] = [
  { id: 'sweep', moves: ['sweep'], min: 0, max: 3.8, w: 3, cd: 1.5, phase: 1 },
  { id: 'str2', moves: ['s1', 's2'], min: 0, max: 3.6, w: 3, cd: 2.5, phase: 1 },
  { id: 'str2f', moves: ['s1', 's2fast'], min: 0, max: 3.6, w: 2, cd: 3, phase: 1 },
  { id: 'slam', moves: ['slam'], min: 1.5, max: 3.8, w: 2, cd: 3, phase: 1 },
  { id: 'toll', moves: ['toll'], min: 0, max: 3.6, w: 1.6, cd: 5, phase: 1 },
  { id: 'lunge', moves: ['lunge'], min: 4, max: 11, w: 4, cd: 2, phase: 1 },
  { id: 'str3', moves: ['s1', 's2fast', 's3'], min: 0, max: 3.6, w: 3, cd: 3, phase: 2 },
  { id: 'leap', moves: ['leap'], min: 3.5, max: 10, w: 3, cd: 5, phase: 2 },
  { id: 'tollLow', moves: ['toll', 'low'], min: 0, max: 3.6, w: 2, cd: 6, phase: 2 },
  { id: 'feint', moves: ['s1', 'slam'], min: 0, max: 3.6, w: 2, cd: 4, phase: 2 },
];

const PASSIVE = new URLSearchParams(location.search).has('passive');
export type BState = 'intro' | 'idle' | 'walk' | 'attack' | 'stagger' | 'broken' | 'roar' | 'dead';

export interface BossDef {
  id: string; name: string; title: string; model: string; scale: number; weapon: 'oar' | 'staff' | 'nodachi' | 'katana' | 'twin' | 'bigsword' | 'knife' | 'fan' | 'none';
  hp: number; moves: Record<string, MoveDef>; patterns: Pattern[];
  speed: number;            // whole-move time scale (telegraphs scale too)
  dmgMul: number; think: [number, number]; walk: number;
  retort: boolean; phase2: boolean; postureRegen: number; brokenTime: number;
  trail: string; glow: string;
  mood?: [string, number, string];
  loco?: { idle: string; fwd: string; back: string; left: string; right: string }; gripClip?: string;
  /** special-attack colours [body, edge] (BossKit), the phase-two clip, the floor's stage and music if not its own */
  fxc?: [string, string]; roarClip?: string; gripFlip?: boolean; aura?: string; staffUp?: boolean; stage?: string; music?: string; katana?: any; tint?: string;
}
/** the Ferryman's own heavy-oar takes (AI text-to-motion): slow wind-ups, full-body swings, same move ids/telegraph windows */
const FERRY_OWN: Record<string, MoveDef> = {
  ...FERRY,
  sweep: { ...FERRY.sweep, clip: 'fy_sweep', warp: [[0, 0.3], [0.5, 0.86], [0.6, 1.14], [1.35, 2.3]] },
  s1: { ...FERRY.s1, clip: 'fy_combo', warp: [[0, 0.55], [0.42, 1.05], [0.52, 1.3], [0.66, 1.55]] },
  s2: { ...FERRY.s2, clip: 'fy_combo', warp: [[0, 2.5], [0.5, 3.2], [0.6, 3.5], [1.2, 4.0]] },
  s2fast: { ...FERRY.s2fast, clip: 'fy_combo', warp: [[0, 2.7], [0.3, 3.2], [0.4, 3.5], [1.0, 4.0]] },
  s3: { ...FERRY.s3, clip: 'fy_slam', warp: [[0, 0.5], [0.46, 1.3], [0.56, 1.6], [1.3, 2.6]] },
  slam: { ...FERRY.slam, clip: 'fy_slam', warp: [[0, 0.1], [0.75, 1.36], [0.85, 1.6], [1.65, 2.9]] },
  toll: { ...FERRY.toll, clip: 'fy_spin', warp: [[0, 0.45], [0.7, 1.12], [0.88, 1.42], [1.7, 2.5]] },
  lunge: { ...FERRY.lunge, clip: 'fy_thrust', warp: [[0, 0.4], [0.5, 1.12], [0.62, 1.4], [1.3, 2.3]], rm: 0.5 },
  leap: { ...FERRY.leap, clip: 'fy_leap', warp: [[0, 0.0], [0.62, 0.7], [0.74, 0.92], [1.6, 2.4]] },
  low: { ...FERRY.low, clip: 'fy_low', warp: [[0, 0.1], [0.42, 0.5], [0.52, 0.72], [1.1, 1.8]] },
  retort: { ...FERRY.retort, clip: 'fy_sweep', warp: [[0, 0.75], [0.36, 0.95], [0.44, 1.14], [0.95, 1.9]] },
};
export const FERRYMAN: BossDef = { id: 'ferryman', name: 'THE FERRYMAN', title: 'Keeper of the Eleventh Bell', model: 'ferryman', scale: 1, weapon: 'oar',
  hp: 1500, moves: FERRY_OWN, loco: { idle: 'fy_idle2', fwd: 'fy_walk_f2', back: 'fy_walk_b2', left: 'fy_walk_l2', right: 'fy_walk_r2' }, gripClip: 'fy_idle2', patterns: FERRY_PATTERNS, speed: 1, dmgMul: 1, think: [0.45, 0.45], walk: 1.5, retort: true, phase2: true, postureRegen: 1, brokenTime: 2.6, trail: '#8aa0d8', glow: '#ff7a33' };
/** the Warden fights with a bo staff, held two-handed at the middle: his own staff takes (AI text-to-motion), same move ids
 *  and telegraph rules as the Ferryman so the tutorial lessons still line up. */
const WARDEN_MOVES: Record<string, MoveDef> = {
  ...FERRY,
  sweep: { ...FERRY.sweep, clip: 'st_sweep', warp: [[0, 0.12], [0.5, 0.56], [0.6, 0.82], [1.35, 1.9]] },
  s1: { ...FERRY.s1, clip: 'st_combo', warp: [[0, 0.0], [0.42, 0.2], [0.52, 0.36], [0.66, 0.56]] },
  s2: { ...FERRY.s2, clip: 'st_combo', warp: [[0, 0.56], [0.5, 0.8], [0.6, 0.98], [1.2, 1.22]] },
  s2fast: { ...FERRY.s2fast, clip: 'st_combo', warp: [[0, 0.56], [0.3, 0.8], [0.4, 0.98], [1.0, 1.22]] },
  s3: { ...FERRY.s3, clip: 'st_combo', warp: [[0, 1.22], [0.46, 1.42], [0.56, 1.6], [1.3, 2.7]] },
  slam: { ...FERRY.slam, clip: 'st_slam', warp: [[0, 0.1], [0.75, 1.0], [0.85, 1.2], [1.65, 2.5]] },
  toll: { ...FERRY.toll, clip: 'st_spin', warp: [[0, 0.2], [0.7, 0.7], [0.88, 1.0], [1.7, 2.3]] },
  lunge: { ...FERRY.lunge, clip: 'st_thrust', warp: [[0, 0.1], [0.5, 0.6], [0.62, 0.85], [1.3, 1.9]] },
};
/** floor 0: a patient teacher. Same school as the Ferryman, slowed, light hands, deep well of life. */
export const WARDEN: BossDef = { id: 'warden', name: 'THE BELL WARDEN', title: 'Who Tests the Unrung', model: 'hv_vex', scale: 1.15, weapon: 'staff',
  hp: 2600, moves: WARDEN_MOVES, loco: { idle: 'st_idle', fwd: 'st_walk_f', back: 'st_walk_b', left: 'st_walk_l', right: 'st_walk_r' }, gripClip: 'st_idle', patterns: [
    { id: 'sweep', moves: ['sweep'], min: 0, max: 3.8, w: 3, cd: 2, phase: 1 },
    { id: 'one', moves: ['s1'], min: 0, max: 3.6, w: 3, cd: 1.5, phase: 1 },
    { id: 'str2', moves: ['s1', 's2'], min: 0, max: 3.6, w: 2, cd: 3, phase: 1 },
    { id: 'slam', moves: ['slam'], min: 1.5, max: 3.8, w: 1.5, cd: 3, phase: 1 },
    { id: 'toll', moves: ['toll'], min: 0, max: 3.6, w: 1, cd: 6, phase: 1 },
    { id: 'lunge', moves: ['lunge'], min: 4, max: 11, w: 4, cd: 2, phase: 1 },
  ], speed: 0.72, dmgMul: 0.5, think: [1.1, 0.8], walk: 1.2, retort: false, phase2: false, postureRegen: 0.5, brokenTime: 4.5, trail: '#a8d0c8', glow: '#9fe0d0', mood: ['#a8d8cc', 1.2, '#ffd8b0'] };

/** floor 2: the Hollow Warlord. Same school of motion, but fast: long strings, a red iai thrust from range, a feint that
 *  waits, and in his second breath he chains everything. A deflect exam: dodging his strings costs you the counter. */
const WM: Record<string, MoveDef> = {
  ...FERRY,
  iai: { ...FERRY.lunge, id: 'iai', clip: 'wl_iai', warp: [[0, 0.0], [0.42, 0.3], [0.58, 0.42], [1.3, 1.3]], red: true, dmg: 26, posture: 0, glint: 0.1, lunge: [0.42, 0.58, 8.5], reach: 3.0, rm: 0.3, sfx: 'swingC' },
  quick: { ...FERRY.s1, id: 'quick', clip: 'wl_combo', warp: [[0, 0.4], [0.42, 0.88], [0.52, 1.06], [0.66, 1.2]], glint: 0.04, dmg: 13 },
  s2: { ...FERRY.s2, clip: 'wl_combo', warp: [[0, 1.2], [0.5, 1.26], [0.6, 1.42], [1.2, 1.75]] },
  s2fast: { ...FERRY.s2fast, clip: 'wl_combo', warp: [[0, 1.2], [0.3, 1.26], [0.4, 1.42], [1.0, 1.75]] },
  s3: { ...FERRY.s3, clip: 'wl_combo', warp: [[0, 1.75], [0.46, 1.92], [0.56, 2.1], [1.3, 3.2]] },
  sweep: { ...FERRY.sweep, clip: 'wl_sweep', warp: [[0, 0.0], [0.5, 0.5], [0.6, 0.72], [1.35, 2.0]] },
  slam: { ...FERRY.slam, clip: 'wl_slam', warp: [[0, 0.1], [0.75, 0.95], [0.85, 1.12], [1.65, 2.4]] },
  toll: { ...FERRY.toll, clip: 'wl_spin', warp: [[0, 0.2], [0.7, 0.58], [0.88, 0.9], [1.7, 2.2]] },
  leap: { ...FERRY.leap, clip: 'wl_leap', warp: [[0, 0.0], [0.62, 0.78], [0.74, 0.98], [1.6, 2.4]] },
  low: { ...FERRY.low, clip: 'wl_low', warp: [[0, 0.2], [0.42, 0.6], [0.52, 0.76], [1.1, 1.7]] },
  retort: { ...FERRY.retort, clip: 'wl_cross', warp: [[0, 0.5], [0.36, 0.96], [0.44, 1.1], [0.95, 1.8]] },
};
const WARLORD_PATTERNS: Pattern[] = [
  { id: 'str3', moves: ['quick', 's2fast', 's3'], min: 0, max: 3.6, w: 3, cd: 2.5, phase: 1 },
  { id: 'str2', moves: ['quick', 's2'], min: 0, max: 3.6, w: 2, cd: 2, phase: 1 },
  { id: 'sweep', moves: ['sweep'], min: 0, max: 3.8, w: 2, cd: 2, phase: 1 },
  { id: 'feint', moves: ['quick', 'slam'], min: 0, max: 3.6, w: 2, cd: 3.5, phase: 1 },
  { id: 'iai', moves: ['iai'], min: 3.2, max: 9, w: 4, cd: 3.5, phase: 1 },
  { id: 'toll', moves: ['toll'], min: 0, max: 3.4, w: 1.2, cd: 6, phase: 1 },
  { id: 'flurry', moves: ['quick', 's2fast', 'low', 's2fast', 's3'], min: 0, max: 3.6, w: 3, cd: 4, phase: 2 },
  { id: 'iaiLeap', moves: ['iai', 'leap'], min: 3.5, max: 10, w: 2.5, cd: 6, phase: 2 },
  { id: 'tollStr', moves: ['toll', 'quick', 's2fast'], min: 0, max: 3.6, w: 2, cd: 6, phase: 2 },
];
export const WARLORD: BossDef = { id: 'warlord', name: 'THE HOLLOW WARLORD', title: 'Keeper of the Twelfth Bell', model: 'warlord', scale: 1, weapon: 'nodachi',
  hp: 1900, moves: WM, loco: { idle: 'wl_idle', fwd: 'wl_walk_f', back: 'wl_walk_b', left: 'wl_walk_l', right: 'wl_walk_r' }, gripClip: 'wl_idle', patterns: WARLORD_PATTERNS, speed: 1.12, dmgMul: 1.05, think: [0.3, 0.35], walk: 1.9, retort: true, phase2: true, postureRegen: 1.25, brokenTime: 2.2, trail: '#b48cff', glow: '#b48cff', mood: ['#b896ff', 1.4, '#ffd6c0'] };

export class Boss extends Fighter {
  name: string; title: string; def: BossDef;
  /** tutorial control: null = free will; [] = holds still; ids = only these patterns */
  allow: string[] | null = null;
  hpFloor = 0;
  state: BState = 'intro'; st = 0;
  posture = 0; maxPosture = 100; postureIdle = 0;
  phase = 1;
  queue: string[] = []; pattern: Pattern | null = null;
  cds = new Map<string, number>();
  think = 0.6;            // seconds until next decision
  strafeDir = 1; strafeT = 0;
  pressure = 0;           // consecutive player hits taken while not attacking -> retort
  deflectsThisString = 0;
  brokenT = 0;
  get severable() { return this.state === 'broken'; }
  onEvent: (e: string, data?: any) => void = () => {};
  speed = 1; hidden = false; fxDue = false;
  constructor(model: any, def: BossDef) { super(model); this.def = def; this.name = def.name; this.title = def.title; this.radius = 0.85; this.hp = this.maxHp = def.hp; }

  setState(s: BState) { this.state = s; this.st = 0; }
  step(dt: number, now: number, target: Fighter): { hit?: MoveDef } {
    this.st += dt; this.vel.set(0, 0, 0);
    const out: { hit?: MoveDef } = {};
    { // cancel the clip's own body turn at the strike, so the blow lands toward the player; eased in through the wind-up, out in the recovery
      const m = this.state === 'attack' ? this.move : null; let want = 0;
      if (m?.clip && m.active) { const a0 = m.active[0], t = this.moveT, fix = -yawAt(m.clip, warp(m.warp, (m.active[0] + m.active[1]) / 2));
        const k = t < a0 ? Math.min(1, t / Math.max(0.12, a0 * 0.7)) : t < m.active[1] + 0.1 ? 1 : Math.max(0, 1 - (t - m.active[1] - 0.1) / Math.max(0.15, m.end - m.active[1] - 0.1));
        want = fix * (k * k * (3 - 2 * k)); }
      this.yawFix += (want - this.yawFix) * Math.min(1, dt * 18);
    }
    for (const [k, v] of this.cds) this.cds.set(k, v - dt);
    const to = target.pos.clone().sub(this.pos); to.y = 0; const dist = to.length();
    // posture recovers when not pressured (slower when wounded)
    this.postureIdle += dt;
    if (this.postureIdle > 1.6 && this.state !== 'broken') this.posture = Math.max(0, this.posture - dt * (8 + 14 * (this.hp / this.maxHp)) * this.def.postureRegen);

    switch (this.state) {
      case 'intro': if (this.st > 1.2) this.setState('idle'); this.faceToward(target.pos, 2 * dt); break;
      case 'idle': case 'walk': {
        this.faceToward(target.pos, 3.5 * dt);
        this.think -= dt * (dist < 2.6 ? 2 : 1);
        // approach to mid range, circle a little
        const still = !!this.allow && !this.allow.length;   // tutorial: he stands and receives
        const want = still ? 0 : dist > 3.2 ? 1 : dist < 1.8 ? -0.5 : 0;
        this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = 1.2 + Math.random() * 1.5; this.strafeDir = Math.random() < 0.5 ? -1 : 1; }
        const f = to.clone().normalize(), side = new THREE.Vector3(f.z, 0, -f.x).multiplyScalar(this.strafeDir);
        const sp = (this.phase === 2 ? 1.9 : 1.5) * this.def.walk / 1.5;
        this.vel.copy(f).multiplyScalar(want * sp).addScaledVector(side, still ? 0 : want === 0 ? 0.9 : 0.35);
        this.state = this.vel.lengthSq() > 0.05 ? 'walk' : 'idle';
        if (this.pressure >= 3 && this.def.retort && this.allow === null) { this.pressure = 0; this.begin(['retort'], target); break; }
        if (this.think <= 0 && !PASSIVE && !(this.allow && !this.allow.length)) this.decide(dist, target);
        break;
      }
      case 'attack': {
        const m = this.move!;
        if (m.glint !== undefined && m.glint >= 0) {
          const gt = (m.active?.[0] ?? m.fxAt ?? 0) - (m.red ? 0.52 : 0.36) + m.glint * 0;
          if (this.moveT < gt && this.moveT + dt * this.moveSpeed >= gt) this.onEvent('glint', m);
        }
        if (m.fxAt !== undefined && this.moveT < m.fxAt && this.moveT + dt * this.moveSpeed >= m.fxAt) this.fxDue = true;
        if (m.blink) {
          const t0 = this.moveT, t1 = this.moveT + dt * this.moveSpeed;
          if (t0 < m.blink[0] && t1 >= m.blink[0]) { this.hidden = true; this.onEvent('vanish', m); }
          if (t0 < m.blink[1] && t1 >= m.blink[1]) {  // reappear on the far side of the target, a step away, already facing them
            const away = target.pos.clone().sub(this.pos).setY(0); if (away.lengthSq() < 0.01) away.set(0, 0, 1); away.normalize();
            const side = new THREE.Vector3(away.z, 0, -away.x).multiplyScalar((Math.random() - 0.5) * 1.2);
            this.pos.copy(target.pos).addScaledVector(away, 1.9).add(side); this.physics(0); this.prevPos.copy(this.pos);
            this.faceToward(target.pos); this.prevYaw = this.yaw; this.hidden = false; this.onEvent('appear', m);
          }
        }
        if (this.stepMove(dt, target)) out.hit = m;
        if (m.trail && this.moveT >= m.trail[0] && this.moveT <= m.trail[1]) this.onEvent('trail', m);
        if (this.moveT >= m.end) {
          if (this.queue.length) { this.next(target); }
          else { this.endMove(0.2); this.setState('idle'); this.think = (this.phase === 2 ? 0.25 : this.def.think[0]) + Math.random() * this.def.think[1]; this.deflectsThisString = 0; }
        }
        break;
      }
      case 'stagger': {
        this.anim.setTime(0.05 + Math.min(this.st / 0.5, 1) * 0.6, new THREE.Vector2());
        if (this.st > 0.55) { this.anim.stop(0.2); this.setState('idle'); this.think = 0.15; }
        break;
      }
      case 'broken': {
        this.brokenT -= dt;
        this.anim.setTime(Math.min(0.1 + this.st * 0.9, 0.85), new THREE.Vector2());
        if (this.brokenT <= 0) { this.posture = this.def.retort ? 40 : 0; this.anim.stop(0.25); this.setState('idle'); this.think = 0.1; this.pressure = this.def.retort ? 4 : 0; }
        break;
      }
      case 'roar': {
        this.anim.setTime(Math.min(this.st * 1.1, 1.8), new THREE.Vector2());
        if (Math.abs(this.st - 0.9) < dt) this.onEvent('roar');
        if (this.st > 1.9) { this.anim.stop(0.2); this.setState('idle'); this.think = 0.2; }
        break;
      }
      case 'dead': {
        if (this.move) { this.stepMove(dt, null); }
        else this.anim.setTime(Math.min(this.st * 0.9, 2.2), new THREE.Vector2());
        break;
      }
    }
    this.physics(dt);
    return out;
  }
  private decide(dist: number, target: Fighter) {
    const opts = this.def.patterns.filter(p => (!this.allow || this.allow.includes(p.id)) && p.phase <= this.phase && dist >= p.min && dist <= p.max && (this.cds.get(p.id) ?? 0) <= 0);
    if (!opts.length) { this.think = 0.2; return; }
    const total = opts.reduce((a, p) => a + p.w, 0); let r = Math.random() * total;
    const p = opts.find(o => (r -= o.w) < 0) ?? opts[0];
    this.cds.set(p.id, p.cd); this.pattern = p; this.begin([...p.moves], target);
  }
  begin(moves: string[], target: Fighter) { this.queue = moves; this.setState('attack'); this.next(target); }
  private next(target: Fighter) {
    const id = this.queue.shift()!; const m = this.def.moves[id];
    this.startMove(m, (this.phase === 2 ? 1.08 : 1) * this.def.speed);
    this.faceToward(target.pos, 0.6);
    this.onEvent('start', m);
  }
  /** player hit us */
  takeHit(m: MoveDef, now: number) {
    void now;
    this.hp = Math.max(this.hpFloor, this.hp - (m.dmg ?? 0)); this.postureIdle = 0;
    this.posture = Math.min(this.maxPosture, this.posture + (m.posture ?? 0) * (this.state === 'attack' ? 0.6 : 1));
    if (this.state !== 'attack') this.pressure++;
    if (this.hp <= 0) { this.die(); return 'dead'; }
    if (this.posture >= this.maxPosture) { this.breakPosture(); return 'break'; }
    if (this.def.phase2 && this.phase === 1 && this.hp <= this.maxHp * 0.5) { this.phase = 2; this.queue = []; if (this.move) this.endMove(0.1); this.setState('roar'); this.hidden = false; this.anim.play(this.def.roarClip ?? 'gs_power_up', 0.15, 0); return 'phase'; }
    // flinch from heavy hits when not mid-attack
    if (this.state !== 'attack' && (m.weight === 'heavy' || m.weight === 'charged') && this.state !== 'broken') { this.setState('stagger'); this.anim.play('gs_unblocked_impact', 0.05, 0.05); }
    return 'hit';
  }
  /** our attack was deflected */
  deflected(m: MoveDef) {
    this.deflectsThisString++; this.postureIdle = 0;
    this.posture = Math.min(this.maxPosture, this.posture + (m.posture ?? 10) * 1.0 + 2 * this.deflectsThisString);
    if (this.posture >= this.maxPosture) { this.breakPosture(); return 'break'; }
    // deflecting the last hit of a string recoils the boss: a punish window
    if (!this.queue.length && m.id !== 'toll') { if (this.move) this.endMove(0.05); this.setState('stagger'); this.anim.play('gs_blocked_impact', 0.04, 0.0); return 'recoil'; }
    return 'ok';
  }
  breakPosture() { this.hidden = false; this.queue = []; if (this.move) this.endMove(0.06); this.setState('broken'); this.brokenT = this.def.brokenTime; this.posture = this.maxPosture; this.anim.play('gs_unblocked_impact', 0.06, 0); this.onEvent('broken'); }
  die() { this.hidden = false; this.queue = []; if (this.move) this.endMove(0.1); this.setState('dead'); this.anim.play('ss_death_back', 0.12, 0); this.onEvent('dead'); }
  facingErr(target: Fighter) { return Math.abs(angDiff(this.yaw, Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z))); }
}
