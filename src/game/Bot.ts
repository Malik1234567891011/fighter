import type { Game } from './Game';
import type { Action } from '../core/Input';

/** Test bot that plays through the real input path (presses stamped like keys).
 *  jitter: timing error stdev (s). read: chance to pick the right defence. greed: extra hits it tries after an opening. */
export interface BotSkill { jitter: number; read: number; greed: number; style: 'deflect' | 'dodge' | 'mix' | 'mash' }
export const SKILLS: Record<string, BotSkill> = {
  novice: { jitter: 0.09, read: 0.6, greed: 5, style: 'mix' },
  mid: { jitter: 0.05, read: 0.8, greed: 3, style: 'mix' },
  good: { jitter: 0.03, read: 0.92, greed: 3, style: 'mix' },
  master: { jitter: 0.012, read: 0.99, greed: 2, style: 'deflect' },
  dodger: { jitter: 0.02, read: 0.97, greed: 2, style: 'dodge' },
  masher: { jitter: 0.03, read: 0.9, greed: 6, style: 'mash' },
};
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

export class Bot {
  plan: { at: number; a: Action; hold?: number }[] = [];
  handled = new Set<string>();       // move instance keys already planned
  holding = new Map<Action, number>();
  swings = 0; lastPlan = 0;
  constructor(public g: Game, public sk: BotSkill) { g.input.bot = true; }
  private press(a: Action, hold = 0.06) { const e = this.g.eng; this.g.input.press(a, e.stepWall); this.holding.set(a, e.simTime + hold); }
  step() {
    const g = this.g, p = g.player, b = g.boss, now = g.eng.simTime, sk = this.sk;
    for (const [a, until] of this.holding) if (now >= until) { g.input.release(a); this.holding.delete(a); }
    this.plan = this.plan.filter(x => { if (now >= x.at) { this.press(x.a, x.hold ?? 0.06); return false; } return true; });
    if (g.mode !== 'fight') return;
    const dist = p.pos.distanceTo(b.pos);
    // defence: plan one response per boss hit
    if (b.state === 'attack' && b.move?.active && !b.hitThisMove) {
      const m = b.move, key = `${m.id}@${(now - b.moveT / b.moveSpeed).toFixed(2)}`;
      const tta = (m.active![0] - b.moveT) / b.moveSpeed;
      if (!this.handled.has(key) && tta < 0.45 && tta > 0) {
        this.handled.add(key);
        const inRange = dist - p.radius < (m.reach ?? 3) + 0.4;
        if (inRange) {
          const right = Math.random() < sk.read;
          const red = !!m.red;
          const wantDodge = red || sk.style === 'dodge' || (sk.style === 'mix' && Math.random() < 0.3);
          const useDodge = right ? wantDodge : !wantDodge;
          if (useDodge) this.plan.push({ at: now + Math.max(0, tta - 0.075 + gauss() * sk.jitter), a: 'dodge' });
          else if (sk.style === 'mash') { for (let i = 0; i < 4; i++) this.plan.push({ at: now + Math.max(0, tta - 0.3 + i * 0.09 + gauss() * sk.jitter), a: 'deflect' }); }
          else this.plan.push({ at: now + Math.max(0, tta - 0.06 + gauss() * sk.jitter), a: 'deflect', hold: 0.1 });
        }
      }
    }
    // offence: attack when he is open
    const open = b.state === 'stagger' || b.state === 'broken' || (b.state === 'attack' && b.move && b.moveT > (b.move.active?.[1] ?? 0) + 0.1 && !b.queue.length && (b.move.end - b.moveT) / b.moveSpeed > 0.35)
      || ((b.state === 'idle' || b.state === 'walk') && this.swings < sk.greed);
    if (p.flashUntil > now && now - this.lastPlan > 0.05) { this.press('light'); this.lastPlan = now; return; }
    if (b.state === 'broken' && dist < 3.4 && now - this.lastPlan > 0.1) { this.press('light'); this.lastPlan = now; return; }
    if (open && dist < 2.9 && now - this.lastPlan > 0.17 && !this.plan.length) {
      if (p.focus >= 35 && Math.random() < 0.15) this.press('tech'); else this.press('light');
      this.lastPlan = now; this.swings++;
    }
    if (b.state === 'attack' && b.moveT < 0.05) this.swings = 0;
    // spacing: approach when far, back off after the greed budget
    const holdDir = (a: Action, on: boolean) => { if (on && !g.input.isDown(a)) g.input.press(a, g.eng.stepWall); if (!on && g.input.isDown(a) && !this.holding.has(a)) g.input.release(a); };
    holdDir('up', dist > 2.7 && !(b.state === 'attack'));
    holdDir('down', this.swings >= sk.greed && dist < 3.2 && b.state !== 'broken');
    // presses made for movement are not actions: drop them from the queue
    for (const pr of g.input.presses) if (pr.action === 'up' || pr.action === 'down') pr.used = true;
  }
}

/** plays the tutorial floor lesson by lesson, to prove every lesson can be completed through real inputs */
export class TutorBot extends Bot {
  private t0 = 0; private lastStep = '';
  constructor(g: Game) { super(g, { ...SKILLS.master }); }
  step() {
    const g = this.g, s = g.tut?.step?.key, now = g.eng.simTime, p = g.player, b = g.boss, dist = p.pos.distanceTo(b.pos);
    if (s !== this.lastStep) { this.lastStep = s ?? ''; for (const a of ['deflect', 'heavy', 'up', 'down'] as const) g.input.release(a); this.t0 = -9; }
    this.sk.style = s === 'deflect' || s === 'break' ? 'deflect' : 'dodge';
    this.sk.greed = s === 'light' ? 8 : s === 'break' ? 3 : 2;
    if (s === 'light' && p.state === 'free') this.swings = 0;
    if (s === 'guard') {   // hold K through the blow
      if (b.state === 'attack' && b.move?.active && (b.move.active[0] - b.moveT) / b.moveSpeed < 0.4 && !g.input.isDown('deflect')) { g.input.press('deflect', g.eng.stepWall); this.t0 = now; }
      if (g.input.isDown('deflect') && now - this.t0 > 0.8) g.input.release('deflect');
      return;
    }
    const idle = (b.state === 'idle' || b.state === 'walk') && dist < 2.8 && p.state === 'free';
    if (s === 'heavy' && idle && now - this.t0 > 0.5) { g.input.press('heavy', g.eng.stepWall); this.t0 = now; setTimeout(() => g.input.release('heavy'), 60); return; }
    if (s === 'charge' && idle && now - this.t0 > 1.5) { g.input.press('heavy', g.eng.stepWall); this.t0 = now; return; }
    if (s === 'charge' && g.input.isDown('heavy') && now - this.t0 > 0.75) { g.input.release('heavy'); return; }
    if (s === 'tech' && idle && now - this.t0 > 0.8) { g.input.press('tech', g.eng.stepWall); this.t0 = now; setTimeout(() => g.input.release('tech'), 60); return; }
    if (s === 'heavy' || s === 'charge' || s === 'tech') { // just close the distance
      if (dist > 2.6 && !g.input.isDown('up')) g.input.press('up', g.eng.stepWall); if (dist <= 2.6 && g.input.isDown('up')) g.input.release('up');
      for (const pr of g.input.presses) if (pr.action === 'up') pr.used = true;
      return;
    }
    super.step();
  }
}
