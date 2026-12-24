/** Keyboard input with real press timestamps.
 *  Every press is stamped with event.timeStamp (ms, same clock as performance.now) so timing skills (Deflect, perfect dodge)
 *  are judged against when the key actually went down, not when the next frame noticed it. Buffered actions (attacks,
 *  dodges) are a separate concern: the game keeps a short queue of presses and consumes them when a state allows. */
export type Action = 'up' | 'down' | 'left' | 'right' | 'light' | 'heavy' | 'deflect' | 'dodge' | 'tech' | 'ult' | 'walk' | 'retry' | 'pause' | 'confirm';

export const DEFAULT_BINDS: Record<Action, string[]> = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  light: ['KeyJ'], deflect: ['KeyK'], heavy: ['KeyL'], dodge: ['Space'], tech: ['KeyI'], ult: ['KeyO'],
  walk: ['ShiftLeft', 'ShiftRight'], retry: ['KeyR'], pause: ['Escape'], confirm: ['Enter', 'KeyJ'],
};

export interface Press { action: Action; t: number; used: boolean; /** sim time of the press, stamped by the game */ s?: number }

export class Input {
  binds: Record<Action, string[]> = structuredClone(DEFAULT_BINDS);
  private byCode = new Map<string, Action[]>();
  private held = new Set<Action>();
  private heldSince = new Map<Action, number>();
  presses: Press[] = [];
  /** extra latency compensation (ms) from the calibration screen: subtracted from press times */
  calib = 0;
  /** synthetic input for bots/tests: when set, keyboard is ignored */
  bot = false;
  constructor() {
    this.rebuild();
    addEventListener('keydown', e => {
      const acts = this.byCode.get(e.code);
      if (!acts) return;
      e.preventDefault();
      if (e.repeat || this.bot) return;
      for (const a of acts) this.press(a, (window as any).__virt ? performance.now() : e.timeStamp);
    });
    addEventListener('keyup', e => { const acts = this.byCode.get(e.code); if (!acts || this.bot) return; for (const a of acts) this.release(a); });
    addEventListener('blur', () => { this.held.clear(); });
  }
  rebuild() {
    this.byCode.clear();
    for (const [a, codes] of Object.entries(this.binds) as [Action, string[]][]) for (const c of codes) { const l = this.byCode.get(c) ?? []; l.push(a); this.byCode.set(c, l); }
  }
  press(a: Action, t = performance.now()) {
    if (!this.held.has(a)) { this.held.add(a); this.heldSince.set(a, t); }
    this.presses.push({ action: a, t: t - this.calib, used: false });
    if (this.presses.length > 64) this.presses.splice(0, this.presses.length - 64);
  }
  release(a: Action) { this.held.delete(a); }
  isDown(a: Action) { return this.held.has(a); }
  /** ms the action has been held (0 if not held) */
  heldFor(a: Action, now = performance.now()) { return this.held.has(a) ? now - (this.heldSince.get(a) ?? now) : 0; }
  /** oldest unused press of `a` newer than now - window (ms); marks it used */
  take(a: Action, now: number, windowMs: number): Press | null {
    for (const p of this.presses) if (!p.used && p.action === a && now - p.t <= windowMs && p.t <= now + 1) { p.used = true; return p; }
    return null;
  }
  peek(a: Action, now: number, windowMs: number): Press | null {
    for (const p of this.presses) if (!p.used && p.action === a && now - p.t <= windowMs) return p;
    return null;
  }
  /** presses of `a` within the last windowMs (used or not), for anti-mash */
  countRecent(a: Action, now: number, windowMs: number) { let n = 0; for (const p of this.presses) if (p.action === a && now - p.t <= windowMs) n++; return n; }
  clearPresses() { this.presses.length = 0; }
  /** movement vector in screen terms: x right, y up */
  move(): [number, number] {
    const x = (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0);
    const y = (this.held.has('up') ? 1 : 0) - (this.held.has('down') ? 1 : 0);
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  }
}
