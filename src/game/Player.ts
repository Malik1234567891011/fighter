import * as THREE from 'three';
import { Fighter, angDiff } from './Fighter';
import { BLADE, type MoveDef } from './Moves';
import type { Input, Action } from '../core/Input';
import { warp } from '../anim/Animator';

export const T = {
  BUFFER: 0.12, DEFLECT: 0.16, DEFLECT_MIN: 0.07, MASH_WIN: 0.4, MASH_PEN: 0.03,
  DODGE: 0.38, IFR0: 0.03, IFR1: 0.25, DODGE_CANCEL: 0.30, PERFECT: 0.12, DODGE_DIST: 3.4,
  FLASH_WIN: 0.65, CHARGE_MIN: 0.3, CHARGE_MAX: 1.0, RUN: 5.2, WALK: 2.0,
};

/** Kindling Draw (technique, I): a sheathed dash-cut through the target. Costs Focus. */
export const KINDLING: MoveDef = { id: 'KD', blade: 'KD', clip: 'ss_high_attack', warp: [[0, 0], [1, 1]], end: 0.5, active: [0.11, 0.18], reach: 3.2, arc: 1.3,
  dmg: 20, posture: 26, hitstop: 0.1, shake: 0.5, weight: 'heavy', cancel: { dodge: 0.3, deflect: 0.32, attack: 0.34 }, rm: 0, lunge: [0.06, 0.16, 5.2], turn: 30, trail: [0.07, 0.22], sfx: 'swingC' };

export type PState = 'free' | 'move' | 'charge' | 'dodge' | 'guard' | 'deflected' | 'blockstun' | 'hurt' | 'down' | 'dead';

export class Player extends Fighter {
  state: PState = 'free'; st = 0;            // state time
  focus = 30; maxFocus = 100;
  tech: MoveDef = KINDLING;
  // deflect bookkeeping
  deflectOpen = -1; deflectWin = T.DEFLECT;  // sim time the current deflect window opened
  // dodge
  dodgeStart = -9; dodgeDir = new THREE.Vector3(); dodgeFrom = new THREE.Vector3(); perfectDone = false;
  flashUntil = -9;
  chargeT = 0;
  invulnUntil = -9;
  lastHitBy = -9;
  combo = 0;                                  // hits landed in the current string (score)
  edge = 0;                                   // style meter (visual/score only)
  stats = { deflects: 0, perfect: 0, hits: 0, taken: 0, blocks: 0 };
  onEvent: (e: string, data?: any) => void = () => {};
  /** pose the BladeRig should show this frame */
  rigWant: { id: string; t: number } | null = null;
  noRig = false;
  aiAnim = false;
  fist = false;    // The Boundless: hand-to-hand poses
  heavy = false;   // The Unblessed: greatsword poses
  kick = false;    // The Bright Admiral: light, kicks, one hand in his pocket
  victoryT = -1;  // >= 0: playing the post-fight blade flick
  private pose: string | null = null;
  private dodgeClip: [string, number, number] = ['sprint', 0.1, 1];
  /** mocap Hound: guard / parry / charge / dash as held or scrubbed slices of real takes */
  mocapPose() {
    const st = this.st, c = Math.min;
    const want: [string, number] | null = this.kick ? (
      this.state === 'guard' ? ['bd_guard2', 0.45 + c(st / 0.09, 1) * 0.55 + Math.min(st, 2) * 0.2]
      : this.state === 'blockstun' ? ['bd_guard2', 1.1 - Math.sin(c(st / 0.28, 1) * Math.PI) * 0.25]
      : this.state === 'deflected' ? ['bd_guard2', 1.1 + c(st / 0.2, 1) * 0.3]
      : this.state === 'charge' ? ['mg_cast_up', 0.3 + c(this.chargeT / T.CHARGE_MAX, 1) * 0.28]
      : this.state === 'dodge' ? [this.dodgeClip[0], this.dodgeClip[1] + st * this.dodgeClip[2]]
      : this.victoryT >= 0 && this.state === 'free' ? ['ad_point', Math.min(this.victoryT, 2.8)] : null) : this.heavy ? (
      this.state === 'guard' ? ['gs_block_idle', 0.2 + (st % 1.6) * 0.4]
      : this.state === 'blockstun' ? ['gs_blocked_impact', 0.05 + c(st / 0.3, 1) * 0.45]
      : this.state === 'deflected' ? ['gs_blocked_impact', 0.1 + c(st / 0.22, 1) * 0.35]
      : this.state === 'charge' ? ['gs_power_up', 0.25 + c(this.chargeT / T.CHARGE_MAX, 1) * 1.1]
      : this.state === 'dodge' ? [this.dodgeClip[0], this.dodgeClip[1] + st * this.dodgeClip[2]]
      : this.victoryT >= 0 && this.state === 'free' ? ['gs_power_up', Math.min(0.2 + this.victoryT * 0.8, 2.2)] : null) : this.fist ? (
      this.state === 'guard' ? ['bd_guard2', 0.45 + c(st / 0.09, 1) * 0.55 + Math.min(st, 2) * 0.2]
      : this.state === 'blockstun' ? ['bd_guard2', 1.1 - Math.sin(c(st / 0.28, 1) * Math.PI) * 0.25]
      : this.state === 'deflected' ? ['bd_guard2', 1.1 + c(st / 0.2, 1) * 0.3]
      : this.state === 'charge' ? ['bd_red', 0.55 + c(this.chargeT / T.CHARGE_MAX, 1) * 0.9]
      : this.state === 'dodge' ? [this.dodgeClip[0], this.dodgeClip[1] + st * this.dodgeClip[2]]
      : this.victoryT >= 0 && this.state === 'free' ? ['bd_victory', Math.min(this.victoryT, 3.4)] : null) :
      this.state === 'guard' ? ['m_sns_powerup', 0.18 + c(st / 0.08, 1) * 0.16]
      : this.state === 'blockstun' ? ['m_sns_powerup', 0.34 - Math.sin(c(st / 0.28, 1) * Math.PI) * 0.08]
      : this.state === 'deflected' ? ['m_sns_cross', 0.62 + c(st / 0.12, 1) * 0.26]
      : this.state === 'charge' ? (this.aiAnim ? ['ai_ch2', 0.2 + c(this.chargeT / T.CHARGE_MAX, 1) * 0.4] : ['m_spin_run', 0.08 + c(this.chargeT / T.CHARGE_MAX, 1) * 0.24])
      : this.state === 'dodge' ? [this.dodgeClip[0], this.dodgeClip[1] + st * this.dodgeClip[2]]
      : this.victoryT >= 0 && this.state === 'free' ? ['ai_chiburi', warp([[0, 0.2], [0.9, 1.6], [1.22, 2.6], [3.2, 3.45]], this.victoryT)] : null;
    if (want) {
      if (this.pose !== want[0]) { this.anim.play(want[0], this.victoryT >= 0 ? 0.4 : 0.05, want[1]); this.pose = want[0]; }
      this.anim.setTime(want[1], new THREE.Vector2());
    } else if (this.pose) { if (this.state !== 'move') this.anim.stop(0.12); this.pose = null; }
  }
  constructor(model: any, public input: Input) { super(model); this.radius = 0.42; this.hp = this.maxHp = 100; }

  /** world move direction from WASD relative to the lock axis (camera looks along `axis`) */
  wish(axis: THREE.Vector3) {
    const [x, y] = this.input.move(); if (!x && !y) return null;
    const fwd = axis.clone().setY(0).normalize(), right = new THREE.Vector3(fwd.z, 0, -fwd.x).negate();
    return fwd.multiplyScalar(y).addScaledVector(right, x).normalize();
  }
  private take(a: Action, now: number, win = T.BUFFER) {
    for (const p of this.input.presses) if (!p.used && p.action === a && p.s !== undefined && now - p.s <= win && p.s <= now + 1e-6) { p.used = true; return p; }
    return null;
  }
  get invulnerable() { const t = this.st; return (this.state === 'dodge' && t >= T.IFR0 && t <= T.IFR1) || this.invulnUntil > this.nowCache; }
  nowCache = 0;
  canAct(kind: 'attack' | 'dodge' | 'deflect') {
    if (this.state === 'free' || this.state === 'guard') return true;
    if (this.state === 'move' && this.move?.cancel) { const c = this.move.cancel[kind]; return c !== undefined && this.moveT >= c; }
    if (this.state === 'dodge') return kind === 'dodge' ? false : this.st >= T.DODGE_CANCEL || (kind === 'attack' && this.st >= 0.22);
    if (this.state === 'deflected') return kind === 'deflect' || this.st >= 0.08;
    if (this.state === 'blockstun') return kind === 'deflect';
    if (this.state === 'charge') return kind !== 'attack';
    return false;
  }
  setState(s: PState) { this.state = s; this.st = 0; }

  step(dt: number, now: number, target: Fighter & { brokenT?: number; severable?: boolean }, axis: THREE.Vector3): { hit?: MoveDef } {
    this.nowCache = now; this.st += dt; this.vel.set(0, 0, 0);
    const out: { hit?: MoveDef } = {};
    if (this.state === 'dead') { if (this.move && this.moveT < this.move.end) this.stepMove(dt, null); return out; }

    // --- defensive inputs first (they cancel offense)
    if (this.canAct('dodge') && this.state !== 'hurt') {
      const p = this.take('dodge', now);
      if (p) { this.startDodge(now, axis); }
    }
    if (this.state !== 'dodge' && this.canAct('deflect')) {
      const p = this.take('deflect', now);
      if (p) {
        // anti-mash: each extra press in the last 400 ms shortens the window
        const n = this.input.countRecent('deflect', p.t, T.MASH_WIN * 1000) - 1;
        this.deflectWin = Math.max(T.DEFLECT_MIN, T.DEFLECT - Math.max(0, n) * T.MASH_PEN);
        this.deflectOpen = p.s!;
        if (this.move) this.endMove(0.04);
        this.setState('guard'); this.onEvent('guard');
      }
    }

    switch (this.state) {
      case 'free': {
        // offense
        const sev = target.severable && target.pos.distanceTo(this.pos) < (this.fist ? 9 : 3.6);
        const l = this.take('light', now), h = this.take('heavy', now), te = this.take('tech', now);
        if (l) { if (sev) this.begin(BLADE.SEV, target); else if (now < this.flashUntil) { this.flashUntil = -9; this.begin(BLADE.FC, target); } else this.begin(BLADE.L1, target); }
        else if (h) { this.chargeT = 0; this.setState('charge'); }
        else if (te && this.focus >= 35) { this.focus -= 35; this.begin(this.tech, target); this.invulnUntil = now + (this.tech.invuln ?? 0.2); this.onEvent('tech'); }
        else {
          const w = this.wish(axis), walk = this.input.isDown('walk');
          if (w) this.vel.copy(w).multiplyScalar(walk ? T.WALK : T.RUN);
          // always face the locked target (strafe), turning fast
          this.faceToward(target.pos, 14 * dt);
        }
        break;
      }
      case 'charge': {
        this.chargeT += dt;
        // hold in the anticipation, slowly coiling; release (or max) fires
        this.faceToward(target.pos, 10 * dt);
        const held = this.input.isDown('heavy');
        if (this.chargeT > T.CHARGE_MIN && Math.abs(this.chargeT - T.CHARGE_MIN) < dt * 1.01) this.onEvent('charged');
        if (!held || this.chargeT >= T.CHARGE_MAX) { if (this.chargeT >= T.CHARGE_MIN) this.begin(BLADE.CH, target); else this.begin(BLADE.H1, target, Math.max(0.0, this.chargeT * 0.6)); }
        break;
      }
      case 'move': {
        const m = this.move!;
        // cancels into offense
        if (m.cancel?.attack !== undefined && this.moveT >= m.cancel.attack) {
          const l = this.take('light', now), h = l ? null : this.take('heavy', now), te = l || h ? null : this.take('tech', now);
          const sev = target.severable && target.pos.distanceTo(this.pos) < (this.fist ? 9 : 3.6);
          if (l) { if (sev) this.begin(BLADE.SEV, target); else if (now < this.flashUntil) { this.flashUntil = -9; this.begin(BLADE.FC, target); } else this.begin(BLADE[m.next ?? 'L1'] ?? BLADE.L1, target); break; }
          if (h) { const hb = m.heavyBranch ? BLADE[m.heavyBranch] : null; if (hb) this.begin(hb, target); else { this.chargeT = 0; this.setState('charge'); } break; }
          if (te && this.focus >= 35) { this.focus -= 35; this.begin(this.tech, target); this.invulnUntil = now + (this.tech.invuln ?? 0.2); this.onEvent('tech'); break; }
        }
        if (this.stepMove(dt, target)) out.hit = m;
        if (m.trail && this.moveT >= m.trail[0] && this.moveT <= m.trail[1]) this.onEvent('trail');
        if (this.moveT >= m.end) { this.endMove(0.14); this.setState('free'); this.combo = 0; }
        break;
      }
      case 'dodge': {
        const k = Math.min(this.st / T.DODGE, 1);
        // fast-out ease: most distance in the first half
        const e = 1 - Math.pow(1 - Math.min(this.st / 0.3, 1), 3);
        const want = this.dodgeFrom.clone().addScaledVector(this.dodgeDir, T.DODGE_DIST * e);
        this.pos.x = want.x; this.pos.z = want.z;
        this.faceToward(target.pos, 8 * dt);
        if (this.st < 0.22) this.onEvent('ghost');
        if (k >= 1) { this.anim.stop(0.1); this.setState('free'); }
        // dodge recovery can be cancelled into attacks/deflect
        if (this.st >= 0.22) {
          const l = this.take('light', now), h = l ? null : this.take('heavy', now);
          if (l) { if (now < this.flashUntil) { this.flashUntil = -9; this.begin(BLADE.FC, target); } else this.begin(BLADE.L1, target); }
          else if (h) this.begin(BLADE.H2, target);
        }
        break;
      }
      case 'guard': {
        this.faceToward(target.pos, 12 * dt);
        const w = this.wish(axis); if (w) this.vel.copy(w).multiplyScalar(T.WALK * 0.7);
        if (!this.input.isDown('deflect') && this.st > 0.1) { this.setState('free'); }
        // attack from guard
        const l = this.take('light', now); if (l) this.begin(now < this.flashUntil ? BLADE.FC : BLADE.L1, target);
        break;
      }
      case 'deflected': {
        if (this.st > 0.08) { const l = this.take('light', now), h = l ? null : this.take('heavy', now);
          if (l) this.begin(BLADE.L1, target); else if (h) this.begin(BLADE.H2, target); }
        if (this.state === 'deflected' && this.st > 0.26) { const g = this.input.isDown('deflect'); this.setState(g ? 'guard' : 'free'); }
        break;
      }
      case 'blockstun': {
        if (this.st > 0.28) { const g = this.input.isDown('deflect'); this.setState(g ? 'guard' : 'free'); }
        break;
      }
      case 'hurt': {
        this.anim.setTime(Math.min(this.st * 1.4, 1.2), new THREE.Vector2());
        if (this.st > 0.42) { this.anim.stop(0.14); this.setState('free'); }
        break;
      }
      case 'down': {
        this.anim.setTime(Math.min(this.st, 1.1), new THREE.Vector2());
        if (this.st > 1.0) { this.anim.stop(0.2); this.setState('free'); this.invulnUntil = now + 0.4; }
        break;
      }
    }
    this.rigWant = this.noRig ? null : this.state === 'move' && this.move?.blade ? { id: this.move.blade, t: this.moveT }
      : this.state === 'charge' ? { id: 'CHARGE', t: this.chargeT }
      : this.state === 'dodge' ? { id: 'DASH', t: this.st }
      : this.state === 'guard' ? { id: 'GUARDHOLD', t: this.st }
      : this.state === 'deflected' ? { id: 'DEF', t: this.st }
      : this.state === 'blockstun' ? { id: 'DEF', t: this.st * 0.6 } : null;
    if (this.noRig) this.mocapPose();
    this.physics(dt);
    if (this.focus < this.maxFocus && this.state !== 'guard') this.focus = Math.min(this.maxFocus, this.focus + dt * 1.2);
    this.edge = Math.max(0, this.edge - dt * 2);
    return out;
  }
  begin(m: MoveDef, target: Fighter, skip = 0) {
    this.setState('move'); this.startMove(m); if (skip) this.moveT = skip; if (m.invuln) this.invulnUntil = Math.max(this.invulnUntil, this.nowCache + m.invuln);
    // snap facing toward the target on the first frame of any attack (soft aim)
    const want = Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
    const d = angDiff(this.yaw, want); this.yaw += Math.max(-0.9, Math.min(0.9, d));
    this.onEvent('swing', m);
  }
  startDodge(now: number, axis: THREE.Vector3) {
    if (this.move) this.endMove(0.03);
    const w = this.wish(axis);
    // no direction: dash backward from the target
    this.dodgeDir.copy(w ?? axis.clone().setY(0).normalize().negate());
    this.dodgeFrom.copy(this.pos); this.dodgeStart = now; this.perfectDone = false;
    this.setState('dodge');
    // pick a clip by direction relative to facing
    const rel = angDiff(this.yaw, Math.atan2(this.dodgeDir.x, this.dodgeDir.z));
    const clip = Math.abs(rel) < 0.8 ? 'gs_run' : Math.abs(rel) > 2.3 ? 'gs_back_run' : rel > 0 ? 'gs_strafe_l' : 'gs_strafe_r';
    if (this.noRig && this.heavy) { this.dodgeClip = Math.abs(rel) < 0.8 ? ['gs_run', 0.1, 1.3] : Math.abs(rel) > 2.3 ? ['gs_back_run', 0.1, 1.3] : rel > 0 ? ['gs_strafe_l', 0.1, 1.4] : ['gs_strafe_r', 0.1, 1.4]; this.pose = null; }
    else if (this.noRig && this.kick) { this.dodgeClip = Math.abs(rel) < 0.8 ? ['bd_run', 0.1, 1.3] : Math.abs(rel) > 2.3 ? ['bd_back', 0.1, 1.3] : rel > 0 ? ['bd_side_l', 0.1, 1.3] : ['bd_side_r', 0.1, 1.3]; this.pose = null; }
    else if (this.noRig && this.fist) { this.dodgeClip = Math.abs(rel) < 0.8 ? ['bd_run', 0.1, 1.3] : Math.abs(rel) > 2.3 ? ['bd_back', 0.1, 1.3] : rel > 0 ? ['bd_side_l', 0.1, 1.3] : ['bd_side_r', 0.1, 1.3]; this.pose = null; }
    else if (this.noRig) { this.dodgeClip = Math.abs(rel) < 0.8 ? ['sprint', 0.1, 1.2] : Math.abs(rel) > 2.3 ? ['m_dodge_back', 0.35, 1.6] : rel > 0 ? ['sns_strafe_run_l', 0.1, 1.2] : ['sns_strafe_run_r', 0.1, 1.2]; this.pose = null; }
    else this.anim.play(clip, 0.03, 0.1);
    this.onEvent('dodge');
  }
  /** during the dodge, drive its clip forward fast (called by the game each step) */
  dodgeAnim() { if (this.state === 'dodge') this.anim.setTime(0.1 + this.st * 1.6, new THREE.Vector2()); }
  /** combat outcomes ------------------------------------------------------- */
  /** returns how an incoming hit at sim time `now` resolves */
  defend(now: number, red: boolean, from: Fighter): 'deflect' | 'block' | 'evade' | 'perfect' | 'hit' {
    if (this.state === 'dead') return 'evade';
    if (this.state === 'dodge' && this.st >= T.IFR0 && this.st <= T.IFR1) {
      return (!this.perfectDone && now - this.dodgeStart <= T.PERFECT + T.IFR0) ? 'perfect' : 'evade';
    }
    if (this.invulnUntil > now) return 'evade';
    const facing = Math.abs(angDiff(this.yaw, Math.atan2(from.pos.x - this.pos.x, from.pos.z - this.pos.z))) < 1.6;
    if (!red && facing && (this.state === 'guard' || this.state === 'deflected' || this.state === 'blockstun')) {
      if (this.deflectOpen >= 0 && now - this.deflectOpen <= this.deflectWin && now - this.deflectOpen >= -0.01) return 'deflect';
      return 'block';
    }
    return 'hit';
  }
}
export { warp };
