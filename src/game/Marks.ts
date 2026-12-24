import { T } from './Player';

/** Marks: one is chosen after each bell. They bend the rules rather than pad numbers, so a run's build changes how you
 *  play (a deflect build stands its ground, a dash build lives inside the Flash). Stacking the same mark is allowed. */
export interface Mods {
  light: number; heavy: number; posture: number; focusGain: number; fc: number; sev: number; lifesteal: number;
  blockCost: number; deflectHeal: number; tollFlash: boolean; retortGuard: boolean;
}
export const baseMods = (): Mods => ({ light: 1, heavy: 1, posture: 1, focusGain: 1, fc: 1, sev: 0, lifesteal: 0, blockCost: 1, deflectHeal: 0, tollFlash: false, retortGuard: false });
const BASE_T = { ...T };

export interface Mark { id: string; name: string; kind: 'edge' | 'step' | 'stone' | 'flame'; text: string; apply: (m: Mods, p: { maxHp: number; hp: number }) => void }
export const MARKS: Mark[] = [
  { id: 'ember', name: 'Ember Edge', kind: 'edge', text: 'Light cuts bite deeper. <em>+25% light damage.</em>', apply: m => { m.light *= 1.25; } },
  { id: 'patience', name: 'Patient Steel', kind: 'edge', text: 'Heavy, charged and Kindling blows land harder. <em>+35% heavy damage.</em>', apply: m => { m.heavy *= 1.35; } },
  { id: 'bellbreaker', name: 'Bellbreaker', kind: 'stone', text: 'Every cut and deflect cracks posture further. <em>+30% posture damage.</em>', apply: m => { m.posture *= 1.3; } },
  { id: 'stillwater', name: 'Still Water', kind: 'stone', text: 'The moment to deflect stretches. <em>Deflect window +35 ms.</em>', apply: () => { T.DEFLECT += 0.035; T.DEFLECT_MIN += 0.02; } },
  { id: 'ghoststep', name: 'Ghoststep', kind: 'step', text: 'Your dash goes further and stays untouchable longer. <em>+20% distance, +50 ms invulnerable.</em>', apply: () => { T.DODGE_DIST *= 1.2; T.IFR1 += 0.05; } },
  { id: 'lastinstant', name: 'The Last Instant', kind: 'step', text: 'Flash triggers from a slightly earlier dash and lasts longer. <em>Perfect window +40 ms, Flash +0.25 s.</em>', apply: () => { T.PERFECT += 0.04; T.FLASH_WIN += 0.25; } },
  { id: 'fang', name: 'Flash Fang', kind: 'step', text: 'Flash Counters are lethal. <em>Flash Counter damage x2.</em>', apply: m => { m.fc *= 2; } },
  { id: 'kindled', name: 'Kindled Heart', kind: 'flame', text: 'Focus comes faster from everything. <em>+50% Focus gain.</em>', apply: m => { m.focusGain *= 1.5; } },
  { id: 'drink', name: 'Drinking Blade', kind: 'flame', text: 'Clean cuts feed you. <em>Heal 1.5 per hit landed.</em>', apply: m => { m.lifesteal += 1.5; } },
  { id: 'answer', name: 'Answering Bell', kind: 'stone', text: 'Each deflect rings back into you. <em>Heal 3 per deflect.</em>', apply: m => { m.deflectHeal += 3; } },
  { id: 'iron', name: 'Iron Vow', kind: 'stone', text: 'Guarding costs far less. <em>Blocks cost half Focus, chip halved.</em>', apply: m => { m.blockCost *= 0.5; } },
  { id: 'vigor', name: 'Second Wind', kind: 'flame', text: 'Mend now and stand taller. <em>+25 max health, heal fully.</em>', apply: (_m, p) => { p.maxHp += 25; p.hp = p.maxHp; } },
  { id: 'severer', name: 'The Ninth Cut', kind: 'edge', text: 'The Sever cuts deeper. <em>+10% of max health on every Sever.</em>', apply: m => { m.sev += 0.1; } },
  { id: 'redread', name: 'Red Reader', kind: 'step', text: 'A perfect dash through a red toll opens a longer Flash and refunds Focus. <em>Red Flash x2, +20 Focus.</em>', apply: m => { m.tollFlash = true; } },
];
export function resetT() { Object.assign(T, BASE_T); }
/** three distinct offers, weighted away from marks already owned 3+ times */
export function offer(owned: string[], n = 3): Mark[] {
  const pool = MARKS.filter(m => owned.filter(o => o === m.id).length < 3);
  const out: Mark[] = [];
  while (out.length < n && pool.length) {
    const fresh = pool.filter(m => !out.some(o => o.kind === m.kind)); const from = fresh.length ? fresh : pool;
    const pick = from[Math.floor(Math.random() * from.length)]; out.push(pick); pool.splice(pool.indexOf(pick), 1);
  }
  return out;
}
