import type { Game } from './Game';

/** Floor 0. A director that runs beside a real fight with the Bell Warden: one skill per step, each step waits until the
 *  player has actually done the thing (not just pressed the key), and the two timing skills get a slow-motion "NOW" freeze
 *  the first few times so the window can be seen and felt. The player cannot die here; the Warden cannot fall until severed. */
interface Step {
  key: string; title: string; body: string; need: number;
  allow: string[] | null;               // Warden patterns allowed ([] = he waits)
  count: (ev: string, d?: any) => boolean;
  assist?: 'deflect' | 'dodge';
  enter?: (g: Game) => void;
}
const LIGHTS = ['L1', 'L2', 'L3', 'L4'];
const STEPS: Step[] = [
  { key: 'move', title: 'STANCE', body: 'Move with <b>W A S D</b>. You always face him; the world turns around the two of you.', need: 6, allow: [], count: () => false },
  { key: 'light', title: 'THE CUT', body: 'Cut with <b>J</b>. Press again as each swing ends to flow into the next: four cuts make a string.<br><i>Land a full four-cut string.</i>', need: 1, allow: [], count: (e, d) => e === 'hit' && d === 'L4' },
  { key: 'heavy', title: 'WEIGHT', body: '<b>L</b> is a heavy thrust. Press <b>L</b> in the middle of a string to break it into a rising cut.<br><i>Land two heavy blows.</i>', need: 2, allow: [], count: (e, d) => e === 'hit' && (d === 'H1' || d === 'H2') },
  { key: 'charge', title: 'THE TURNING CUT', body: 'Hold <b>L</b> to coil the body. Let go once the blade flares: a full turn that cuts everything around you.', need: 1, allow: [], count: (e, d) => e === 'hit' && d === 'CH' },
  { key: 'dodge', title: 'THE DASH', body: 'Now he answers. <b>SPACE</b> dashes in the direction you hold; mid-dash, nothing touches you.<br><i>Dash through three blows.</i>', need: 3, allow: ['sweep', 'one'],
    count: e => e === 'evade' || e === 'perfect' },
  { key: 'perfect', title: 'FLASH', body: 'Dash at the last instant, as the blow arrives, and time breaks open. Cut with <b>J</b> inside that moment: the Flash Counter.<br><i>Land two Flash Counters.</i>', need: 2,
    allow: ['one', 'sweep'], assist: 'dodge', count: (e, d) => e === 'hit' && d === 'FC' },
  { key: 'deflect', title: 'THE DEFLECT', body: 'A <span class="w">white glint</span> means the blow can be turned. Tap <b>K</b> as it lands, not before. One clean press: mashing narrows the window.<br><i>Deflect four blows.</i>', need: 4,
    allow: ['one', 'str2'], assist: 'deflect', count: e => e === 'deflect' },
  { key: 'red', title: 'THE RED TOLL', body: 'A <span class="r">red glint</span> cannot be stopped by any blade. Do not deflect it: dash through, or out.<br><i>Survive two red tolls.</i>', need: 2, allow: ['toll'],
    count: (e, d) => (e === 'evade' || e === 'perfect') && d === 'red' },
  { key: 'guard', title: 'GUARD', body: 'Hold <b>K</b> to block. Safe, but each block costs Focus, and empty Focus breaks your guard. A shield, not a plan.<br><i>Block two blows.</i>', need: 2, allow: ['one', 'sweep'],
    count: e => e === 'block' },
  { key: 'tech', title: 'KINDLING', body: 'Deflects, clean cuts and Flash fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: your technique, a lunging strike nothing interrupts.', need: 1, allow: [],
    count: (e, d) => e === 'hit' && (d === 'KD' || d === 'PALM' || d === 'DRAW' || d === 'SURGE' || d === 'LSK'), enter: g => { g.player.focus = g.player.maxFocus; } },
  { key: 'break', title: 'POSTURE', body: 'Every deflect and every cut fills the bar beneath his name. Deflecting the last blow of a string staggers him. Fill it.<br><i>Break his posture.</i>', need: 1, allow: null,
    count: e => e === 'broken' },
  { key: 'sever', title: 'SEVER', body: 'He is broken. Close in and press <b>J</b>.', need: 1, allow: [], count: e => e === 'sever' },
];

/** the same lessons in the words of a man who fights with his hands */
const FIST: Record<string, { title: string; body: string }> = {
  light: { title: 'THE STRIKE', body: 'Strike with <b>J</b>. Press again as each blow lands to flow into the next: jab, cross, kick, finish.<br><i>Land a full four-strike string.</i>' },
  heavy: { title: 'WEIGHT', body: '<b>L</b> is a heavy palm. Press <b>L</b> in the middle of a string to break it into a palm strike.<br><i>Land two heavy blows.</i>' },
  charge: { title: 'REPEL', body: 'Hold <b>L</b>: a red point gathers on your fingertip. Let go to fire it, a force that throws everything in its line away.' },
  perfect: { title: 'BLINK', body: 'Dash at the last instant, as the blow arrives, and time breaks open. Strike with <b>J</b> inside that moment: you are already behind him.<br><i>Land two Blink counters.</i>' },
  red: { title: 'THE RED TOLL', body: 'A <span class="r">red glint</span> cannot be turned aside, not even by stillness. Do not deflect it: dash through, or out.<br><i>Survive two red tolls.</i>' },
  tech: { title: 'DRAW', body: 'Deflects, clean strikes and Blink fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: a blue point that drags him to your fist from far away.<br><i>Land it once.</i>' },
  sever: { title: 'HOLLOW', body: 'He is broken. Press <b>J</b>. Red and blue, together.' },
};
/** and in the words of a boy with no magic and a slab of black iron */
const HEAVY: Record<string, { title: string; body: string }> = {
  light: { title: 'THE SWING', body: 'Swing with <b>J</b>. Press again as each swing lands: the weight carries you into the next, three swings and a crossing finisher.<br><i>Land a full four-swing string.</i>' },
  heavy: { title: 'SPLIT', body: '<b>L</b> brings the whole blade down overhead. Press <b>L</b> in the middle of a string to break it into the slam.<br><i>Land two heavy blows.</i>' },
  charge: { title: 'BLACK CRESCENT', body: 'Hold <b>L</b>. Let go to spin the blade all the way round and throw a black crescent of anti-magic along the floor.' },
  tech: { title: 'ANTI-MAGIC', body: 'Deflects, clean cuts and Flash fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: black power floods the blade and you tear straight through him.<br><i>Land it once.</i>' },
  sever: { title: 'SEVER', body: 'He is broken. Leap in with <b>J</b> and bring the slab down.' },
};
/** and in the drawl of an old officer who is made of light */
const LIGHT: Record<string, { title: string; body: string }> = {
  light: { title: 'THE KICK', body: 'Kick with <b>J</b>. Press again as each kick lands to flow into the next: low, round, high, and a spinning heel to finish.<br><i>Land a full four-kick string.</i>' },
  heavy: { title: 'THE FINGER', body: '<b>L</b> points one finger. A beam of light, straight, instant, and very far. Press <b>L</b> mid-string to cut it in.<br><i>Land two heavy blows.</i>' },
  charge: { title: 'LIGHT RAIN', body: 'Hold <b>L</b>: raise a hand to the sky. Let go and light falls out of it, all over him.' },
  tech: { title: 'LIGHT SPEED', body: 'Deflects, clean hits and Flash fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: you are across the arena and your foot is in his chest before he sees you move.<br><i>Land it once.</i>' },
  sever: { title: 'SEVER', body: 'He is broken. Press <b>J</b>. Ever been kicked at the speed of light?' },
};
type Words = Record<string, { title: string; body: string }>;
/** per-hero wording for the five newer fighters */
const BY_HERO: Record<string, Words> = {
  captain: {
    light: { title: 'THE SABRE', body: 'Cut with <b>J</b>. One arm is all he needs: press again as each cut ends and they flow into a string of four.<br><i>Land a full four-cut string.</i>' },
    charge: { title: 'HAKI COIL', body: 'Hold <b>L</b>. Will gathers around the blade like a storm. Let go for a full turning cut.' },
    tech: { title: 'DIVINE DEPARTURE', body: 'Deflects, clean cuts and Flash fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: black lightning wraps the sabre and one cut flies clean across the arena.<br><i>Land it once.</i>' },
    sever: { title: 'SEVER', body: 'He is broken. Press <b>J</b>. End it the way an emperor would.' } },
  shadow: {
    light: { title: 'THE KATANA', body: 'Cut with <b>J</b>. Big, lazy, unstoppable: press again as each cut lands for a string of four.<br><i>Land a full four-cut string.</i>' },
    heavy: { title: 'IAI', body: '<b>L</b> is a fast drawing cut. Press <b>L</b> mid-string to break into it.<br><i>Land two heavy blows.</i>' },
    charge: { title: 'DARK CRESCENT', body: 'Hold <b>L</b>. Darkness swallows the blade. Let go to throw a black crescent along the floor.' },
    tech: { title: 'DIMENSION SLASH', body: 'Deflects, clean cuts and Flash fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: one draw, and a black line opens straight across the arena. Distance means nothing.<br><i>Land it once.</i>' },
    sever: { title: 'SEVER', body: 'He is broken. Press <b>J</b>. Surpass your limits.' } },
  flame: {
    light: { title: 'THE STRIKE', body: 'Strike with <b>J</b>: jab, cross, kick, spinning heel, each one burning.<br><i>Land a full four-strike string.</i>' },
    heavy: { title: 'FIRE BLAST', body: '<b>L</b> throws a jet of fire straight down the line. Press <b>L</b> mid-string to cut it in.<br><i>Land two heavy blows.</i>' },
    charge: { title: 'FALLING FLAME', body: 'Hold <b>L</b>: raise a hand. Let go and fire comes down all over him.' },
    tech: { title: 'FLAME JET', body: 'Deflects, clean hits and Flash fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: fire bursts from your heels and you arrive as a burning kick.<br><i>Land it once.</i>' },
    sever: { title: 'SEVER', body: 'He is broken. Press <b>J</b>. Burn it all the way down.' } },
  shark: {
    light: { title: 'THE SHAVE', body: 'Swing with <b>J</b>. The scaled blade does not cut, it shaves: press again as each swing lands for a string of four.<br><i>Land a full four-swing string.</i>' },
    heavy: { title: 'CRUSH', body: '<b>L</b> brings the whole slab down overhead. Press <b>L</b> mid-string to break into it.<br><i>Land two heavy blows.</i>' },
    charge: { title: 'TIDAL WALL', body: 'Hold <b>L</b>. Let go to spin the blade all the way round and roll a wall of water out along the floor.' },
    tech: { title: 'SHARK BOMB', body: 'Deflects, clean hits and Flash fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: a shark made of sea, as big as a boat, thrown straight at him.<br><i>Land it once.</i>' },
    sever: { title: 'SEVER', body: 'He is broken. Press <b>J</b>. Feed.' } },
  giant: {
    light: { title: 'THE FIST', body: 'Strike with <b>J</b>: hook, cross, uppercut, then all four fists at once.<br><i>Land a full four-strike string.</i>' },
    heavy: { title: 'ROCK SPIKES', body: '<b>L</b> drives a fist into the floor, and a line of stone spikes tears up toward him. Press <b>L</b> mid-string to cut it in.<br><i>Land two heavy blows.</i>' },
    charge: { title: 'STONE PILLARS', body: 'Hold <b>L</b>: drag the earth up. Let go and pillars of rock burst out all around him.' },
    tech: { title: 'GAIA RUPTURE', body: 'Deflects, clean hits and Flash fill your <span class="f">Focus</span>. Spend 35 on <b>I</b>: you charge, and the ground rips open behind you.<br><i>Land it once.</i>' },
    sever: { title: 'SEVER', body: 'He is broken. Press <b>J</b>. The ground answers its king.' } },
};
export class Tutorial {
  i = 0; n = 0; done = false; moved = 0; private last = { x: 0, z: 0 };
  assists = 0; frozen = false; freezeT = 0; freezeAt = 0; private frozenMove: any = null; private armedMove: any = null; private lastBossMove: any = null;
  constructor(private g: Game) { this.enter(0); }
  get step() { return STEPS[this.i]; }
  /** final step: the sever ends the fight */
  get finale() { return this.step?.key === 'sever'; }
  private enter(i: number) {
    i = Math.max(0, Math.min(i, STEPS.length - 1)); this.i = i; this.n = 0; this.assists = 0;
    const s = STEPS[i], b = this.g.boss;
    b.allow = s.allow; b.hpFloor = s.key === 'sever' ? 0 : b.maxHp * 0.12;
    if (s.allow && s.allow.length) b.think = Math.min(b.think, 0.6);
    this.g.player.hp = this.g.player.maxHp;
    if (s.key === 'break') b.posture = 25;
    s.enter?.(this.g);
    this.show();
  }
  private show() {
    const s0 = this.step, w = (this.g as any).hero?.weapon, hid = (this.g as any).hero?.id as string, f = BY_HERO[hid] ? BY_HERO[hid][s0.key] : w === 'none' ? FIST[s0.key] : w === 'cleaver' ? HEAVY[s0.key] : w === 'light' ? LIGHT[s0.key] : undefined, s = f ? { ...s0, ...f } : s0;
    this.g.hud.tutor(s.key === 'tech' && !f ? ((this.g as any).hero?.techName ?? s.title).toUpperCase() : s.title, s.body, s.need > 1 && s.key !== 'move' ? `${this.n} / ${s.need}` : s.key === 'move' ? '' : '', `${this.i + 1} / ${STEPS.length}`);
  }
  private advancing = false;
  ev(e: string, d?: any) {
    if (this.done || this.advancing) return;
    const s = this.step;
    if (s.count(e, d)) { this.n++; this.g.sfx.play('ui'); if (this.n >= s.need) this.advance(); else this.show(); }
  }
  private advance() {
    const s = this.step;
    if (s.key === 'sever') { this.done = true; this.g.hud.tutor('', '', '', ''); return; }
    this.g.hud.judge('LEARNED', '#e8f4e8');
    this.g.hud.tutorDone();
    this.advancing = true; const next = Math.min(this.i + 1, STEPS.length - 1);
    setTimeout(() => { this.advancing = false; if (!this.done) this.enter(next); }, 900);
  }
  update(dtWall: number) {
    if (this.done) return;
    const g = this.g, p = g.player, b = g.boss, s = this.step;
    if (s.key === 'move' && !this.advancing) {
      this.moved += Math.hypot(p.pos.x - this.last.x, p.pos.z - this.last.z);
      if (this.moved >= 6 && this.n === 0) { this.n = 1; this.advance(); }
    }
    this.last = { x: p.pos.x, z: p.pos.z };
    // if the break window closes before the sever, go back to breaking him
    if (s.key === 'sever' && !this.advancing && b.state !== 'broken' && !(p.move?.id === 'SEV')) this.enter(this.i - 1);
    // posture can't break before its own lesson
    const bi = STEPS.findIndex(x => x.key === 'break');
    if (this.i < bi && b.state !== 'broken') b.posture = Math.min(b.posture, b.maxPosture * 0.7);
    // the player is never killed here
    if (p.hp < p.maxHp * 0.25) p.hp = p.maxHp * 0.25;
    // slow-motion teaching freeze
    if (s.assist && !this.frozen && this.assists < 3 && this.n < 2 && b.state === 'attack' && b.move?.active && !b.move.red) {
      const m = b.move;
      if (m !== this.lastBossMove) { this.lastBossMove = m; this.armedMove = m; }
      if (this.armedMove === m && b.moveT >= m.active![0] - 0.055) {
        this.armedMove = null; this.frozenMove = m; this.frozen = true; this.freezeT = 0; this.freezeAt = performance.now(); this.assists++;
        g.eng.timeScale = 0.05; g.hud.callout(s.assist === 'deflect' ? 'K' : 'SPACE', s.assist === 'deflect' ? 'deflect' : 'dash');
      }
    }
    if (b.state !== 'attack') this.lastBossMove = null;
    if (this.frozen) {
      this.freezeT += dtWall;
      const key = s.assist === 'deflect' ? 'deflect' : 'dodge';
      const pressed = g.input.presses.some(pr => pr.action === key && pr.t >= this.freezeAt - 120);
      if (pressed || this.freezeT > 3.5 || b.state !== 'attack' || b.move !== this.frozenMove || b.hitThisMove) {
        this.frozen = false; g.hud.callout('', ''); g.eng.timeScale = 1;
      }
    }
  }
}
