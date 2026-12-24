import * as THREE from 'three';
import type { ClipInfo } from './Clips';
import { sampleRM } from './Clips';
import type { HeroModel } from './Hero';

/** Piecewise-linear time warp: move time -> clip time. keys = [[moveT, clipT], ...] ascending in moveT.
 *  Lets every move hold its anticipation, snap through the swing, and hold the follow-through. */
export type Warp = [number, number][];
export function warp(keys: Warp, t: number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [a0, b0] = keys[i - 1], [a1, b1] = keys[i];
    if (t <= a1) { const u = (t - a0) / Math.max(a1 - a0, 1e-6); return b0 + (b1 - b0) * u; }
  }
  return keys[keys.length - 1][1];
}

export interface LocoSet { idle: string; fwd: string; back?: string; left?: string; right?: string; walkRate?: number }

/** Drives a HeroModel: a locomotion blend (idle/run/strafe by local velocity) and one-shot moves on top.
 *  Moves are played by setting the action time explicitly (warped) every step; a short crossfade blends in and out. */
export class Animator {
  private loco: Record<string, THREE.AnimationAction> = {};
  private locoW: Record<string, number> = {};
  private cur: { act: THREE.AnimationAction; info: ClipInfo; w: number; fadeIn: number } | null = null;
  private outgoing: { act: THREE.AnimationAction; w: number; fadeOut: number }[] = [];
  private lastClipT = 0;
  private rmPrev = new THREE.Vector2();
  constructor(public model: HeroModel, public clips: Map<string, ClipInfo>, public set: LocoSet) {
    for (const k of ['idle', 'fwd', 'back', 'left', 'right'] as const) {
      const n = set[k]; if (!n) continue;
      const src = model.actions.get(n); if (!src) { console.warn('missing clip', n); continue; }
      // locomotion gets its own action (cloned clip) so one-shots of the same clip never stop it
      const c = src.getClip().clone(); c.name = n + '__loco';
      const a = model.mixer.clipAction(c);
      a.play(); a.setEffectiveWeight(k === 'idle' ? 1 : 0); this.loco[k] = a; this.locoW[k] = k === 'idle' ? 1 : 0;
    }
  }
  /** start a one-shot clip. returns its info */
  play(clip: string, fadeIn = 0.06, startT = 0) {
    const info = this.clips.get(clip)!; const act = this.model.actions.get(clip)!;
    if (!info || !act) throw new Error('no clip ' + clip);
    if (this.cur) { if (this.cur.act === act) { this.cur.act = act; } else this.outgoing.push({ act: this.cur.act, w: this.cur.w, fadeOut: 0.07 }); }
    // the same action may still be fading out from an earlier play: take it back
    const back = this.outgoing.find(o => o.act === act); this.outgoing = this.outgoing.filter(o => o.act !== act);
    act.reset(); act.play(); act.paused = true; act.setEffectiveWeight(0);
    this.cur = { act, info, w: this.cur && this.cur.act === act ? this.cur.w : back ? back.w : 0, fadeIn };
    this.lastClipT = startT; act.time = startT; sampleRM(info, startT, this.rmPrev);
    return info;
  }
  /** set the one-shot's clip time; returns root-motion delta (local x, z in hip heights) since the last call */
  setTime(clipT: number, out: THREE.Vector2) {
    if (!this.cur) return out.set(0, 0);
    this.cur.act.time = clipT;
    const now = sampleRM(this.cur.info, clipT, new THREE.Vector2());
    out.set(now.x - this.rmPrev.x, now.y - this.rmPrev.y);
    if (clipT < this.lastClipT) out.set(0, 0);
    this.rmPrev.copy(now); this.lastClipT = clipT;
    return out;
  }
  /** fade the one-shot out back to locomotion */
  stop(fadeOut = 0.12) { if (this.cur) { this.outgoing.push({ act: this.cur.act, w: this.cur.w, fadeOut }); this.cur = null; } }
  get playing() { return this.cur?.info; }
  /** locomotion: local velocity (x right, z forward) in m/s, and dt */
  update(dt: number, localVel: THREE.Vector2, runSpeed: number) {
    const sp = localVel.length();
    const k = Math.min(sp / runSpeed, 1);
    const target: Record<string, number> = { idle: 1 - k, fwd: 0, back: 0, left: 0, right: 0 };
    if (sp > 0.05) {
      const fx = localVel.x / sp, fz = localVel.y / sp;
      const has = (n: string) => !!this.loco[n];
      if (fz >= 0 || !has('back')) target.fwd = Math.max(fz, 0) * k; else target.back = -fz * k;
      if (fx > 0) { if (has('right')) target.right = fx * k; else target.fwd += fx * k; }
      else if (fx < 0) { if (has('left')) target.left = -fx * k; else target.fwd += -fx * k; }
      const s = target.fwd + target.back + target.left + target.right; if (s > 0) for (const n of ['fwd', 'back', 'left', 'right']) target[n] *= k / s;
    }
    // one-shot weight
    if (this.cur) this.cur.w = Math.min(1, this.cur.w + dt / Math.max(this.cur.fadeIn, 1e-4));
    for (const o of this.outgoing) o.w -= dt / o.fadeOut;
    this.outgoing = this.outgoing.filter(o => { if (o.w <= 0) { o.act.setEffectiveWeight(0); o.act.stop(); return false; } o.act.setEffectiveWeight(o.w); return true; });
    const oneW = Math.min(1, (this.cur?.w ?? 0) + this.outgoing.reduce((a, o) => a + o.w, 0));
    if (this.cur) this.cur.act.setEffectiveWeight(this.cur.w);
    // locomotion rates: match stride to speed
    const rate = 0.6 + 0.6 * k;
    for (const [n, a] of Object.entries(this.loco)) {
      this.locoW[n] += (target[n] - this.locoW[n]) * Math.min(1, dt * 14);
      a.setEffectiveWeight(this.locoW[n] * (1 - oneW));
      a.time = (a.time + dt * (n === 'idle' ? 1 : rate)) % a.getClip().duration;
    }
    this.model.mixer.update(0);
  }
  /** one-shot weight (0..1) currently overriding locomotion */
  get oneShotWeight() { return Math.min(1, (this.cur?.w ?? 0) + this.outgoing.reduce((a, o) => a + o.w, 0)); }
}
