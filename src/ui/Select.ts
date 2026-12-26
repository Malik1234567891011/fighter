import * as THREE from 'three';
import { HeroModel } from '../anim/Hero';
import { Fist, solveGrip } from '../anim/Fist';
import { loadClipPack } from '../anim/Clips';
import { applyLook, pocketHands, SCREEN_INK, inkTag, INK_PROPS } from '../game/Look';
import { InkPass } from '../fx/Ink';
import { SABRE_OFF } from '../game/Captain';
import { SH_KATANA } from '../game/Shadow';
import { addEyes } from '../fx/Eyes';
import { Fire } from '../fx/Fire';
const WHITE = new THREE.Color('#ffffff');
import { makeKatana, makeNinjato, makeCleaver, makeSabre, makeSamehada, attachWeapon, attachOneHand, gripCleaver, GRIP } from '../game/Weapon';
import { Drift, sprite, softMat } from '../world/StageKit';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Sfx } from '../audio/Sfx';

/** Everything the select screen says about a fighter. */
export interface SelInfo {
  id: string; model: string; name: string; epithet: string; color: string; color2: string;
  weapon: 'katana' | 'ninjato' | 'none' | 'cleaver' | 'light' | 'sabre' | 'samehada' | 'dark' | 'fire' | 'earth'; idle: string; yaw?: number; size?: number; /** post-pose lift [chest, neck] radians: straighten a slumped take */ lift?: [number, number]; flourish?: [string, number, number];
  arms: string; style: string; blurb: string; stats: [number, number, number, number]; diff: number;
  moves: [string, string][]; sig: [string, string];
}
const ALL_SEL: SelInfo[] = [
  { id: 'ashe', model: 'hv_ashe', name: 'RYUGA ASHE', epithet: 'the last ember of the ninth bell', color: '#ff6a2a', color2: '#ffb36b', weapon: 'katana', idle: 'nj_idle2', yaw: -0.45,
    arms: 'Katana', style: 'Two hands · balanced', blurb: 'He climbed into the drowned tower with a burning blade and no plan to climb out. Honest steel: every answer he has is a cut.',
    stats: [4, 3, 3, 3], diff: 1, moves: [['J', 'Four-cut string'], ['L', 'Rising thrust'], ['hold L', 'The Turning Cut'], ['I', 'Kindling Draw']], sig: ['SEVER', 'One clean stroke through a broken keeper.'] },
  { id: 'hound', model: 'hound', name: 'THE PALE HOUND', epithet: 'a storm held in one palm', color: '#5aa2ff', color2: '#cfe6ff', weapon: 'ninjato', idle: 'nj_idle2', yaw: -0.25,
    arms: 'Ninjato', style: 'One hand · fast', blurb: 'Never seen arriving. A short blade in one hand, lightning in the other, and a red eye that reads the blow before it is thrown.',
    stats: [3, 5, 2, 4], diff: 2, moves: [['J', 'Ninjato string'], ['L', 'Rising cut'], ['hold L', 'Storm coil'], ['I', 'Stormpalm']], sig: ['STORMPALM', 'Gathered lightning driven straight through the guard.'] },
  { id: 'boundless', model: 'boundless', name: 'THE BOUNDLESS', epithet: 'the strongest, and he knows it', color: '#7f9cff', color2: '#e6d6ff', weapon: 'none', idle: 'sel_gojo3',
    arms: 'Bare hands', style: 'Technique · reach', blurb: 'Blindfolded, hands in his pockets, untouchable. The space between you and him is his to fold: pull you in, throw you away, or erase it.',
    stats: [5, 4, 5, 2], diff: 3, moves: [['J', 'Strike string'], ['L', 'Red palm'], ['hold L', 'Repel'], ['I', 'Draw']], sig: ['HOLLOW', 'Blue and red, folded into one. What it touches is gone.'] },
  { id: 'unblessed', model: 'unblessed', name: 'THE UNBLESSED', epithet: 'born with nothing, and never gave up', color: '#8fd9a8', color2: '#f2f2f2', weapon: 'cleaver', idle: 'sel_asta', yaw: -0.5,
    arms: 'Anti-magic greatsword', style: 'Two hands · heavy', blurb: 'Not one drop of magic in him. So he trained until his arms could swing a slab of black iron that cuts spells, and anything else, clean in half.',
    stats: [5, 2, 4, 3], diff: 1, moves: [['J', 'Greatsword string'], ['L', 'Splitting slam'], ['hold L', 'Black crescent'], ['I', 'Anti-magic surge']], sig: ['SURGE', 'Black power floods the blade. One lunge through anything in the way.'] },
  { id: 'admiral', model: 'admiral', name: 'THE BRIGHT ADMIRAL', epithet: 'in no hurry, at the speed of light', color: '#ffd24a', color2: '#fff3c4', weapon: 'light', idle: 'sel_kizaru3', yaw: -0.25, size: 0.92,
    arms: 'Light', style: 'Kicks · range', blurb: 'A lazy smile behind orange glasses. He never seems to move; he is simply somewhere else, his heel already landing, a beam already leaving his finger.',
    stats: [3, 5, 5, 2], diff: 2, moves: [['J', 'Kick string'], ['L', 'Light beam'], ['hold L', 'Light rain'], ['I', 'Light-speed kick']], sig: ['LIGHT SPEED', 'Across the arena before the light from his last step reaches you.'] },
  { id: 'captain', model: 'captain', name: 'THE CRIMSON EMPEROR', epithet: 'one arm, and nothing left to prove', color: '#ff4a3a', color2: '#ffd9cc', weapon: 'sabre', idle: 'sheath_pose_stand', yaw: -0.2,
    arms: 'Sabre', style: 'One hand · will', blurb: 'He gave an arm for a promise and never once regretted it. He smiles, he drinks, he waits. When he finally draws, the sea itself goes quiet.',
    stats: [5, 4, 3, 4], diff: 2, moves: [['J', 'Sabre string'], ['L', 'Overhead cut'], ['hold L', 'Haki coil'], ['I', 'Divine Departure']], sig: ['DIVINE DEPARTURE', 'One cut wrapped in black lightning, thrown clean across the arena.'] },
  { id: 'shadow', model: 'shadow', name: 'THE NIGHT CAPTAIN', epithet: 'surpass your limits, right here, right now', color: '#9a6bff', color2: '#e0d0ff', weapon: 'dark', idle: 'sel_yami', yaw: -0.25,
    arms: 'Katana', style: 'Two hands · darkness', blurb: 'A huge, bored man who would rather be anywhere else. His blade drinks the light around it; whatever it cuts stays cut, even the space in between.',
    stats: [5, 2, 4, 3], diff: 2, moves: [['J', 'Katana string'], ['L', 'Iai draw'], ['hold L', 'Dark crescent'], ['I', 'Dimension Slash']], sig: ['DIMENSION SLASH', 'One draw. A black line opens across the arena, and space itself parts along it.'] },
  { id: 'flame', model: 'flame', name: 'THE BLAZING CAPTAIN', epithet: 'the strongest in the brigade, and the sleepiest', color: '#ff5a1a', color2: '#bfe8ff', weapon: 'fire', idle: 'bd_guard2', yaw: -0.2,
    arms: 'Fire', style: 'Fists · flame', blurb: 'He yawns through every briefing. Then the fire starts, and nobody on either side of it can keep up with him.',
    stats: [4, 4, 4, 3], diff: 1, moves: [['J', 'Strike string'], ['L', 'Fire blast'], ['hold L', 'Falling flame'], ['I', 'Flame Jet']], sig: ['FLAME JET', 'Fire bursts from his heels and he arrives as a burning kick.'] },
  { id: 'shark', model: 'shark', name: 'THE TAILLESS BEAST', epithet: 'a shark that learned to walk', color: '#3a8cff', color2: '#cfe4ff', weapon: 'samehada', idle: 'sel_kisame', yaw: -0.25,
    arms: 'Scaled blade', style: 'Two hands · water', blurb: 'All teeth and grin. His bandaged blade does not cut, it shaves; and when he is tired of land he brings the sea with him.',
    stats: [5, 2, 4, 3], diff: 2, moves: [['J', 'Shaving string'], ['L', 'Crushing swing'], ['hold L', 'Tidal wall'], ['I', 'Shark Bomb']], sig: ['SHARK BOMB', 'A shark of water as big as a boat, thrown down the arena.'] },
  { id: 'giant', model: 'giant', name: 'THE GIANT KING', epithet: 'four arms, and the ground answers', color: '#c8a070', color2: '#f2e4c8', weapon: 'earth', idle: 'sel_drole2', yaw: 0.2, size: 0.62, lift: [0, -0.5],
    arms: 'Earth', style: 'Four fists · stone', blurb: 'A king of giants who fights with his fists and lets the earth do the rest. When he strikes the floor, the floor strikes back.',
    stats: [5, 2, 4, 3], diff: 1, moves: [['J', 'Hook string'], ['L', 'Rock spikes'], ['hold L', 'Stone pillars'], ['I', 'Gaia Rupture']], sig: ['GAIA RUPTURE', 'He charges, and the ground rips open behind him in a wave of stone.'] },
];
/** fighters whose models are still being made stay off the roster */
const PENDING: string[] = [];
export const SEL: SelInfo[] = ALL_SEL.filter(s => !PENDING.includes(s.id));
const STAT_NAMES = ['POWER', 'SPEED', 'REACH', 'CONTROL'];

const CSS = `
#sel{position:fixed;inset:0;z-index:50;overflow:hidden;color:#efe6d8;user-select:none;font-family:'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif;
  --c:#7f9cff;--c2:#e6d6ff;background:#05060a;opacity:0;transition:opacity .6s}
#sel.on{opacity:1}
#sel .bg{position:absolute;inset:0;background:radial-gradient(ellipse 60% 70% at 50% 40%,color-mix(in srgb,var(--c) 34%,transparent),transparent 70%),
  radial-gradient(ellipse 120% 60% at 50% 110%,color-mix(in srgb,var(--c) 18%,#000),transparent 60%),linear-gradient(#07080d,#020205);transition:background .5s}
#sel .rays{position:absolute;inset:-20%;background:repeating-conic-gradient(from 0deg at 50% 42%,rgba(255,255,255,.035) 0deg 2deg,transparent 2deg 9deg);
  mask:radial-gradient(circle at 50% 42%,#000 8%,transparent 55%);-webkit-mask:radial-gradient(circle at 50% 42%,#000 8%,transparent 55%);animation:selspin 120s linear infinite}
@keyframes selspin{to{transform:rotate(360deg)}}
#sel .grain{position:absolute;inset:0;opacity:.07;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");mix-blend-mode:overlay}
#sel .ghost{position:absolute;left:0;right:0;top:5vh;text-align:center;font:900 var(--gs,15vw)/1 'Avenir Next Condensed','Avenir Next',sans-serif;letter-spacing:-.02em;white-space:nowrap;
  color:transparent;-webkit-text-stroke:1.2px color-mix(in srgb,var(--c) 50%,transparent);opacity:.32;transition:transform .5s cubic-bezier(.2,.8,.2,1),opacity .4s}
#sel .ghost.swap{transform:translateX(6vw);opacity:0;transition:none}
#sel canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
#sel .info{position:absolute;left:4.2vw;top:7vh;width:27vw;max-width:440px;transition:transform .45s cubic-bezier(.2,.8,.2,1),opacity .35s}
#sel .info.swap{transform:translateX(-3vw);opacity:0;transition:none}
#sel .num{font:600 11px/1 'Avenir Next',sans-serif;letter-spacing:.42em;color:var(--c2);opacity:.75}
#sel .name{font-size:clamp(30px,3.4vw,58px);line-height:.95;letter-spacing:.06em;margin:14px 0 8px;font-weight:600;text-shadow:0 0 30px color-mix(in srgb,var(--c) 60%,transparent)}
#sel .epi{font-style:italic;font-size:clamp(13px,1.05vw,17px);color:color-mix(in srgb,var(--c2) 80%,#fff);opacity:.9}
#sel .rule{height:2px;margin:18px 0 16px;width:62%;background:linear-gradient(90deg,var(--c),transparent);box-shadow:0 0 14px var(--c)}
#sel .blurb{font-size:clamp(13px,.98vw,16px);line-height:1.55;color:#d9cfc0;opacity:.92}
#sel .tags{display:flex;gap:8px;margin:16px 0 18px;flex-wrap:wrap}
#sel .tags span{font:600 10px/1 'Avenir Next',sans-serif;letter-spacing:.24em;padding:7px 10px 6px;border:1px solid color-mix(in srgb,var(--c) 60%,transparent);background:color-mix(in srgb,var(--c) 12%,transparent);text-transform:uppercase}
#sel .moves{display:grid;grid-template-columns:auto 1fr;gap:7px 14px;align-items:center;font-size:clamp(12px,.92vw,15px)}
#sel .moves b{font:600 11px/1 ui-monospace,Menlo,monospace;color:#fff;border:1px solid rgba(255,240,220,.45);padding:4px 7px 3px;justify-self:start;border-radius:2px;background:rgba(0,0,0,.25)}
#sel .side{position:absolute;right:4.2vw;top:8vh;width:21vw;max-width:330px;transition:transform .45s cubic-bezier(.2,.8,.2,1) .05s,opacity .35s .05s}
#sel .side.swap{transform:translateX(3vw);opacity:0;transition:none}
#sel .stat{margin:0 0 13px}
#sel .stat .l{display:flex;justify-content:space-between;font:600 10px/1 'Avenir Next',sans-serif;letter-spacing:.3em;opacity:.8;margin-bottom:6px}
#sel .bar{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;transform:skewX(-18deg)}
#sel .bar i{height:8px;background:rgba(255,255,255,.08);transition:background .3s,box-shadow .3s}
#sel .bar i.on{background:linear-gradient(90deg,var(--c),var(--c2));box-shadow:0 0 10px color-mix(in srgb,var(--c) 70%,transparent)}
#sel .sig{margin-top:24px;padding:14px 16px;border-left:2px solid var(--c);background:linear-gradient(90deg,color-mix(in srgb,var(--c) 16%,transparent),transparent)}
#sel .sig .k{font:600 10px/1 'Avenir Next',sans-serif;letter-spacing:.34em;opacity:.7}
#sel .sig .t{font-size:clamp(18px,1.6vw,26px);letter-spacing:.12em;margin:8px 0 6px;color:#fff;text-shadow:0 0 18px var(--c)}
#sel .sig .d{font-style:italic;font-size:clamp(12px,.9vw,14px);opacity:.82;line-height:1.45}
#sel .diff{display:flex;align-items:center;gap:6px;margin-top:20px;font:600 10px/1 'Avenir Next',sans-serif;letter-spacing:.3em;opacity:.85}
#sel .diff i{width:9px;height:9px;transform:rotate(45deg);border:1px solid var(--c2);display:inline-block;margin-left:4px}
#sel .diff i.on{background:var(--c2);box-shadow:0 0 8px var(--c)}
#sel .strip{position:absolute;left:0;right:0;bottom:4.5vh;height:19vh;display:flex;justify-content:center;align-items:flex-end;gap:1.3vw}
#sel .strip:before{content:'';position:absolute;left:8%;right:8%;bottom:-2.5vh;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.22),transparent)}
#sel .card{position:relative;width:min(9.5vw,17vh);height:100%;transform:skewX(-9deg);cursor:pointer;transition:transform .25s cubic-bezier(.2,.8,.2,1),filter .25s;filter:saturate(.55) brightness(.62)}
#sel .card .fr{position:absolute;inset:0;overflow:hidden;border:1px solid rgba(255,255,255,.16);background:#0b0d14;box-shadow:0 10px 30px rgba(0,0,0,.6)}
#sel .card img{position:absolute;left:-14%;top:0;width:128%;height:100%;object-fit:cover;object-position:50% 18%;transform:skewX(9deg) scale(1.02);transition:transform .35s}
#sel .card .pl{position:absolute;left:0;right:0;bottom:0;padding:18px 8px 7px;background:linear-gradient(transparent,rgba(0,0,0,.92));font:600 clamp(8px,.62vw,11px)/1.1 'Avenir Next',sans-serif;letter-spacing:.2em;text-align:center;transform:skewX(9deg);white-space:nowrap}
#sel .card .no{position:absolute;left:7px;top:6px;font:700 10px/1 'Avenir Next',sans-serif;letter-spacing:.1em;opacity:.6;transform:skewX(9deg)}
#sel .card.hot{transform:skewX(-9deg) translateY(-1.4vh) scale(1.07);filter:none;z-index:2}
#sel .card.hot .fr{border-color:var(--cc);box-shadow:0 0 0 1px var(--cc),0 0 28px color-mix(in srgb,var(--cc) 70%,transparent),0 14px 36px rgba(0,0,0,.7)}
#sel .card.hot img{transform:skewX(9deg) scale(1.1)}
#sel .card .p1{position:absolute;left:50%;top:-30px;transform:translateX(-50%) skewX(9deg);font:800 12px/1 'Avenir Next',sans-serif;letter-spacing:.12em;padding:5px 8px 4px;background:var(--cc);color:#05060a;opacity:0;transition:opacity .2s,top .25s;border-radius:2px}
#sel .card .p1:after{content:'';position:absolute;left:50%;bottom:-5px;margin-left:-5px;border:5px solid transparent;border-bottom:0;border-top-color:var(--cc)}
#sel .card.hot .p1{opacity:1;top:-34px}
#sel .card.lock{cursor:default;filter:brightness(.4)}
#sel .card.lock .fr{display:flex;align-items:center;justify-content:center;font:300 34px/1 'Avenir Next',sans-serif;color:rgba(255,255,255,.25)}
#sel .hint{position:absolute;left:0;right:0;bottom:1.4vh;text-align:center;font:600 10px/1 'Avenir Next',sans-serif;letter-spacing:.34em;opacity:.55}
#sel .hint b{font-family:ui-monospace,Menlo,monospace;border:1px solid rgba(255,255,255,.35);padding:2px 6px;margin:0 6px;border-radius:2px;font-weight:500}
#sel .head{position:absolute;left:0;right:0;top:2.6vh;text-align:center;font:600 11px/1 'Avenir Next',sans-serif;letter-spacing:.6em;opacity:.6}
#sel .wipe{position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 30%,var(--c2) 45%,#fff 50%,var(--c2) 55%,transparent 70%);transform:translateX(-120%);opacity:.0}
#sel .wipe.go{animation:selwipe .32s cubic-bezier(.5,0,.3,1)}
@keyframes selwipe{0%{transform:translateX(-120%);opacity:.0}20%{opacity:.18}100%{transform:translateX(120%);opacity:0}}
#sel .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
#sel .flash.go{animation:selflash .9s ease-out}
@keyframes selflash{0%{opacity:0}8%{opacity:.85}100%{opacity:0}}
#sel.picked .strip,#sel.picked .hint{transition:transform .5s,opacity .5s;transform:translateY(4vh);opacity:0}
#sel.picked .info{transform:translateX(-2vw);opacity:0;transition:transform .6s .15s,opacity .5s .15s}
#sel.picked .side{transform:translateX(2vw);opacity:0;transition:transform .6s .15s,opacity .5s .15s}
#sel.out{opacity:0;transition:opacity .7s .1s}
#sel .load{position:absolute;left:0;right:0;bottom:9vh;text-align:center;font:600 11px/1 'Avenir Next',sans-serif;letter-spacing:.6em;opacity:0;transition:opacity .6s .5s}
#sel.picked .load{opacity:.7;animation:selpulse 1.6s ease-in-out .5s infinite}
@keyframes selpulse{50%{opacity:.25}}
`;

type Shown = { info: SelInfo; hero: HeroModel; fist?: Fist; fist2?: Fist; idle: THREE.AnimationAction; blade?: THREE.Object3D };

/** Smash-style fighter select: icons along the bottom, the hovered fighter large and alive above, the dossier at the sides. */
export class CharSelect {
  el!: HTMLDivElement; private r!: THREE.WebGLRenderer; private scene = new THREE.Scene(); private palmFire: Fire | null = null; private cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  private shown = new Map<string, Shown>(); private cur = -1; private t = 0; private swapT = 9; private pickT = -1; private mx = 0; private my = 0;
  private rim1!: THREE.SpotLight; private rim2!: THREE.SpotLight; private key!: THREE.DirectionalLight; private floor!: THREE.Mesh; private aura!: THREE.Mesh;
  private motes!: Drift; private col = new THREE.Color('#7f9cff'); private col2 = new THREE.Color('#e6d6ff'); private done!: (id: string) => void;
  private list: SelInfo[];
  constructor(private sfx: Sfx | null, ids: string[]) { this.list = SEL.filter(s => ids.includes(s.id)); }

  async run(start?: string): Promise<string> {
    this.build();
    const clips = await loadClipPack('assets/anim/all');
    await Promise.all(this.list.map(async info => {
      const hero = await new HeroModel(info.model).init(clips); const fist = info.weapon === 'none';
      applyLook(hero, info.id, fist, { value: 0.6 });
      let f: Fist | undefined;
      if (info.weapon === 'katana') attachWeapon(hero, makeKatana(), clips, 'gs_idle', 0.3);
      let blade: THREE.Object3D | undefined, f2: Fist | undefined;
      if (info.weapon === 'light') { const sg = (window as any).__fsg ?? [1, 1]; f = new Fist(hero, 'r', sg[0], [0.85, 0.95, 0.6], [0.3, 0.4, 0.3]); f2 = new Fist(hero, 'l', sg[1], [0.85, 0.95, 0.6], [0.3, 0.4, 0.3]); }
      if (info.weapon === 'cleaver') { const w = makeCleaver(); f = new Fist(hero, 'r', 1, [1.25, 1.45, 1.05]); f2 = new Fist(hero, 'l', 1, [1.25, 1.45, 1.05]); gripCleaver(hero, w, f, f2); blade = w.obj; }
      if (info.weapon === 'ninjato') { const w = makeNinjato(); f = new Fist(hero, 'r', 1); attachOneHand(hero, w, 'sns_idle', 0.5, 0, () => f!.apply(), SABRE_OFF); blade = w.obj; }
      if (info.weapon === 'dark') { const w = makeKatana(SH_KATANA); f = new Fist(hero, 'r', 1, [1.1, 1.25, 0.9]); f2 = new Fist(hero, 'l', 1, [1.1, 1.25, 0.9]); gripCleaver(hero, w, f, f2); blade = w.obj; }
      if (info.id === 'flame') addEyes(hero);
      if (info.weapon === 'fire' || info.weapon === 'earth') { const k = info.weapon === 'earth' ? 1.15 : 0.9; f = new Fist(hero, 'r', 1, [k, k + 0.1, k * 0.7], [0.3, 0.4, 0.3]); f2 = new Fist(hero, 'l', 1, [k, k + 0.1, k * 0.7], [0.3, 0.4, 0.3]); }
      if (info.weapon === 'samehada') { const w = makeSamehada(); f = new Fist(hero, 'r', 1, [1.25, 1.45, 1.05]); f2 = new Fist(hero, 'l', 1, [1.25, 1.45, 1.05]); gripCleaver(hero, w, f, f2); blade = w.obj; }
      if (info.weapon === 'sabre') { const w = makeSabre(); f = new Fist(hero, 'r', 1); attachOneHand(hero, w, 'sns_idle', 0.5, 0, () => f!.apply(), SABRE_OFF); blade = w.obj; }
      // the hand closes around the actual handle (radius per weapon), not a preset curl
      if (blade && f) { const [gy, rr] = GRIP[info.weapon] ?? [-0.065, 0.016]; solveGrip(hero, f, blade, gy, rr); }
      const idle = hero.actions.get(info.idle) ?? hero.actions.get('gs_idle')!; idle.play();
      if (SCREEN_INK(info.id)) inkTag(hero.root, INK_PROPS(info.id));
      hero.root.visible = false; this.scene.add(hero.root);
      this.shown.set(info.id, { info, hero, fist: f, fist2: f2, idle, blade });
    }));
    // QA: where each closed right fist sits on its weapon, in the weapon's own frame (y = along the blade, 0 = guard)
    (window as any).__grip = () => { const out: Record<string, number[]> = {}; for (const [id, v] of this.shown) { const b = v.blade; if (!b) continue;
      v.hero.root.updateMatrixWorld(true); const c = new THREE.Vector3(); let n = 0;
      for (const f of ['index', 'middle', 'ring', 'pinky']) for (const i of [1, 2, 3]) { const bb = v.hero.bones.get(`${f}_0${i}_r`); if (bb) { c.add(bb.getWorldPosition(new THREE.Vector3())); n++; } }
      c.divideScalar(n); const l = b.worldToLocal(c.clone()); const ws = new THREE.Vector3(); b.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), ws);
      out[id] = [+(l.y * ws.y).toFixed(3), +(Math.hypot(l.x * ws.x, l.z * ws.z)).toFixed(3)]; } return JSON.stringify(out); };
    // QA: screen pixels of the shown hero's hands, for full-resolution close-up crops
    (window as any).__hands = () => { const v = [...this.shown.values()].find(x => x.hero.root.visible); if (!v) return ''; v.hero.root.updateMatrixWorld(true);
      const c = this.r.domElement, o: number[] = []; for (const n of ['hand_r', 'hand_l', 'lowerarm_r', 'lowerarm_l']) { const b = v.hero.bones.get(n); if (!b) continue;
        const p = b.getWorldPosition(new THREE.Vector3()).project(this.cam); const rc = c.getBoundingClientRect(); o.push(Math.round(rc.left + (p.x + 1) / 2 * rc.width), Math.round(rc.top + (1 - p.y) / 2 * rc.height)); }
      return o.join(','); };
    await this.icons();
    const i0 = Math.max(0, this.list.findIndex(s => s.id === start));
    this.select(i0, true); this.el.classList.add('on');
    let last = performance.now();
    const loop = () => { if (!this.el.isConnected) return; const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; this.frame(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop); (window as any).__sel = this;
    return new Promise(res => { this.done = res; });
  }

  private build() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const el = this.el = document.createElement('div'); el.id = 'sel';
    el.innerHTML = `<div class="bg"></div><div class="rays"></div><div class="ghost"></div><canvas></canvas><div class="grain"></div>
      <div class="head">NINTH BELL &nbsp;·&nbsp; CHOOSE YOUR FIGHTER</div>
      <div class="info"><div class="num"></div><div class="name"></div><div class="epi"></div><div class="rule"></div><div class="tags"></div><div class="blurb"></div><div class="rule" style="width:30%;opacity:.5"></div><div class="moves"></div></div>
      <div class="side"><div class="stats"></div><div class="diff"></div><div class="sig"><div class="k">SIGNATURE</div><div class="t"></div><div class="d"></div></div></div>
      <div class="strip"></div><div class="hint"><b>A</b><b>D</b> CHOOSE &nbsp;&nbsp; <b>J</b> FIGHT</div><div class="load">ENTERING THE TOWER</div><div class="wipe"></div><div class="flash"></div>`;
    document.body.appendChild(el);
    const strip = el.querySelector('.strip')!;
    this.list.forEach((s, i) => {
      const c = document.createElement('div'); c.className = 'card'; c.style.setProperty('--cc', s.color);
      c.innerHTML = `<div class="p1">P1</div><div class="fr"><img alt=""><div class="no">0${i + 1}</div><div class="pl">${s.name}</div></div>`;
      c.addEventListener('mouseenter', () => { if (this.pickT < 0) this.select(i); });
      c.addEventListener('click', () => { if (this.pickT < 0) { this.select(i); this.pick(); } });
      strip.appendChild(c);
    });
    for (let k = 0; k < Math.max(1, 6 - this.list.length); k++) { const c = document.createElement('div'); c.className = 'card lock'; c.innerHTML = '<div class="fr">?</div>'; strip.appendChild(c); }
    const cv = el.querySelector('canvas') as HTMLCanvasElement;
    const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const sc = this.scene; { const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.5; }
    this.key = new THREE.DirectionalLight('#fff3e8', 2.6); this.key.position.set(-2.2, 3.2, 4); this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1 }); this.key.shadow.normalBias = 0.03;
    const mk = (x: number) => { const s = new THREE.SpotLight('#ffffff', 22, 12, 0.5, 0.6, 1.6); s.position.set(x, 2.6, -2.6); s.target.position.set(0, 1.1, 0); sc.add(s, s.target); return s; };
    this.rim1 = mk(-2.2); this.rim2 = mk(2.4);
    sc.add(this.key, new THREE.HemisphereLight('#c8d2ff', '#201a24', 0.55));
    // floor: a pool of the fighter's colour, rings and a soft shadow catcher
    const fm = softMat(`float r = length(vP.xy) / 2.2; float ring = exp(-pow(abs((r - 0.62 - 0.02 * sin(uT * 1.3)) * 40.0), 2.0)) * 0.7 + exp(-pow(abs((r - 0.9) * 60.0), 2.0)) * 0.35;
      float pool = exp(-r * r * 5.0) * 0.55; a = (pool + ring) * (1.0 - smoothstep(0.92, 1.0, r)); col = mix(uC, uC2, clamp(ring, 0.0, 1.0));`,
      { uC: { value: this.col }, uC2: { value: this.col2 } }, { additive: true });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), fm); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = 0.005; sc.add(this.floor);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.55 })); sh.rotation.x = -Math.PI / 2; sh.receiveShadow = true; sc.add(sh);
    // aura: a tall soft glow behind the body
    const am = softMat(`vec2 uv = vP.xy / vec2(3.6, 4.6) + 0.5; vec2 p = (uv - vec2(0.5, 0.42)) * vec2(2.4, 1.3); a = exp(-dot(p, p) * 2.2) * (0.75 + 0.25 * sin(uT * 0.9 + uv.y * 6.0)) * 0.55; col = mix(uC, uC2, smoothstep(0.2, 0.9, uv.y) * 0.4);`,
      { uC: { value: this.col }, uC2: { value: this.col2 } }, { additive: true });
    this.aura = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.6), am); this.aura.position.set(0, 1.5, -1.4); sc.add(this.aura);
    this.motes = new Drift({ n: 260, r: 2.6, y0: 0, y1: 3.6, vel: [0.02, 0.22, 0], sway: 0.25, size: 0.05, color: '#ffffff', tex: sprite('mote'), additive: true, alpha: 0.8 }); sc.add(this.motes.points);
    const onKey = (e: KeyboardEvent) => {
      if (this.pickT >= 0) return; this.wake();
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.select((this.cur + this.list.length - 1) % this.list.length);
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.select((this.cur + 1) % this.list.length);
      else if (e.code === 'KeyJ' || e.code === 'Enter' || e.code === 'Space') this.pick();
    };
    addEventListener('keydown', onKey); this.offKey = () => removeEventListener('keydown', onKey);
    addEventListener('pointermove', e => { this.mx = e.clientX / innerWidth * 2 - 1; this.my = e.clientY / innerHeight * 2 - 1; });
    addEventListener('pointerdown', () => this.wake());
  }
  private offKey = () => {};
  private woke = false;
  /** audio may only start after a key or click: then the menu theme comes in, muffled */
  private wake() { if (!this.sfx) return; this.sfx.ensure(); if (!this.woke) { this.woke = true; this.sfx.setMusic('m_warlord', 0.45, 1400); } }

  /** card portraits: hand-made icons if present, else a bust rendered from the live model */
  private async icons() {
    const cards = [...this.el.querySelectorAll('.card:not(.lock) img')] as HTMLImageElement[];
    for (let i = 0; i < this.list.length; i++) {
      const s = this.list[i], url = `assets/ui/icon_${s.id}.webp`;
      const ok = await fetch(url, { method: 'HEAD' }).then(r => r.ok && (r.headers.get('content-type') ?? '').startsWith('image')).catch(() => false);
      cards[i].src = ok ? url : this.bust(s.id);
    }
  }
  bust(id: string, w = 360, h = 520) {
    const sh = this.shown.get(id)!; for (const v of this.shown.values()) v.hero.root.visible = v === sh;
    this.setCol(sh.info, true); sh.idle.time = 0.5; sh.hero.mixer.update(0); sh.fist?.apply(); sh.hero.root.updateMatrixWorld(true);
    const head = sh.hero.bones.get('Head') ?? sh.hero.bones.get('head'); const hp = head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.65, 0);
    const c = new THREE.PerspectiveCamera(22, w / h, 0.1, 50); c.position.set(hp.x + 0.35, hp.y + 0.05, hp.z + 1.55); c.lookAt(hp.x, hp.y - 0.12, hp.z);
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); const old = this.r.getRenderTarget();
    this.aura.visible = false; this.motes.points.visible = false;
    this.r.setRenderTarget(rt); this.r.setClearColor(0x000000, 0); this.r.clear(); this.r.render(this.scene, c); this.r.setRenderTarget(old);
    this.aura.visible = true; this.motes.points.visible = true;
    const px = new Uint8Array(w * h * 4); this.r.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d')!;
    const grd = g.createRadialGradient(w / 2, h * 0.35, 10, w / 2, h * 0.4, h * 0.7); grd.addColorStop(0, sh.info.color); grd.addColorStop(1, '#05060a'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const id2 = new ImageData(w, h); for (let y = 0; y < h; y++) id2.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; tmp.getContext('2d')!.putImageData(id2, 0, 0); g.drawImage(tmp, 0, 0);
    return cv.toDataURL('image/png');
  }

  private setCol(s: SelInfo, now = false) {
    this.el.style.setProperty('--c', s.color); this.el.style.setProperty('--c2', s.color2);
    if (now) { this.col.set(s.color); this.col2.set(s.color2); }
  }
  select(i: number, first = false) {
    if (i === this.cur) return; const prev = this.cur; this.cur = i; const s = this.list[i]; const el = this.el;
    this.setCol(s, first);
    el.querySelectorAll('.card:not(.lock)').forEach((c, k) => c.classList.toggle('hot', k === i));
    const q = (c: string) => el.querySelector(c) as HTMLElement;
    for (const c of ['.ghost', '.info', '.side']) { const n = q(c); n.classList.add('swap'); void n.offsetWidth; }
    { const g = q('.ghost'), t = s.name.replace(/^THE /, ''); g.textContent = t; g.style.setProperty('--gs', Math.min(15, 62 / (t.length * 0.52)).toFixed(2) + 'vw'); }
    q('.num').textContent = `FIGHTER 0${i + 1} / 0${this.list.length}`; q('.name').textContent = s.name; q('.epi').textContent = s.epithet; q('.blurb').textContent = s.blurb;
    q('.tags').innerHTML = `<span>${s.arms}</span><span>${s.style}</span>`;
    q('.moves').innerHTML = s.moves.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('');
    q('.stats').innerHTML = s.stats.map((v, k) => `<div class="stat"><div class="l"><span>${STAT_NAMES[k]}</span><span>${v}</span></div><div class="bar">${[0, 1, 2, 3, 4].map(j => `<i class="${j < v ? 'on' : ''}"></i>`).join('')}</div></div>`).join('');
    q('.diff').innerHTML = 'DIFFICULTY ' + [0, 1, 2].map(j => `<i class="${j < s.diff ? 'on' : ''}"></i>`).join('');
    q('.sig .t').textContent = s.sig[0]; q('.sig .d').textContent = s.sig[1];
    requestAnimationFrame(() => { for (const c of ['.ghost', '.info', '.side']) q(c).classList.remove('swap'); });
    for (const v of this.shown.values()) v.hero.root.visible = v.info.id === s.id;
    const sh = this.shown.get(s.id)!; sh.idle.time = 0; this.swapT = first ? 9 : 0;
    if (!first) { const w = q('.wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); this.sfx?.play('ui', 1); }
    void prev;
  }
  /** debug: try another showcase clip on the current fighter */
  setIdle(clip: string, t = -1) { const sh = this.shown.get(this.list[this.cur].id)!; const a = sh.hero.actions.get(clip); if (!a) return 'missing'; sh.idle.stop(); sh.idle = a; a.reset().play(); if (t >= 0) { a.time = t; a.paused = true; } return 'ok'; }
  pick() {
    if (this.pickT >= 0 || this.cur < 0) return; this.pickT = 0; const s = this.list[this.cur];
    const f = this.el.querySelector('.flash') as HTMLElement; f.classList.add('go'); this.el.classList.add('picked');
    this.sfx?.ensure(); this.sfx?.play('bell', 0.9); this.sfx?.play(({ ashe: 'sheathe', hound: 'chirp', boundless: 'bdStill' } as Record<string, string>)[s.id] ?? 'perfect', 0.9);
    const sh = this.shown.get(s.id)!;
    if (s.flourish) { const a = sh.hero.actions.get(s.flourish[0]); if (a) { sh.idle.crossFadeTo(a.reset().play(), 0.25, false); a.time = s.flourish[1]; } }
    this.offKey();
    setTimeout(() => this.done(s.id), 850);   // the game loads behind the held close-up; close() fades it away
  }
  /** fade the screen out once the fight behind it is ready */
  close() {
    return new Promise<void>(res => { this.el.classList.add('out'); setTimeout(() => { this.dispose(); res(); }, 800); });
  }
  private dispose() { this.el.remove(); this.r.dispose(); this.scene.traverse((o: any) => { o.geometry?.dispose?.(); }); }

  private frame(dt: number) {
    this.t += dt; this.swapT += dt; if (this.pickT >= 0) this.pickT += dt;
    const s = this.list[this.cur], sh = this.shown.get(s.id)!;
    // colour eases to the new fighter
    this.col.lerp(new THREE.Color(s.color), Math.min(1, dt * 6)); this.col2.lerp(new THREE.Color(s.color2), Math.min(1, dt * 6));
    this.rim1.color.copy(this.col).lerp(WHITE, 0.65); this.rim2.color.copy(this.col2).lerp(this.col, 0.5).lerp(WHITE, 0.65);
    sh.hero.update(dt); sh.fist?.apply(); sh.fist2?.apply(); { const lf = (window as any).__lift ?? s.lift; if (lf) { sh.hero.bones.get('spine_03')?.rotateX(lf[0]); sh.hero.bones.get('neck_01')?.rotateX(lf[1]); } } if (s.id === 'captain') sh.hero.bones.get('upperarm_l')?.scale.setScalar(0.001);
    if (s.weapon === 'none') pocketHands(sh.hero, (window as any).__hs ?? 0);  // hands stay in his pockets
    if (s.weapon === 'light') pocketHands(sh.hero, (window as any).__ahs ?? 0);
    if (s.id === 'flame') { // a clean flame sits in his open palm
      this.palmFire ??= new Fire(this.scene, undefined, 400, 0); sh.hero.root.updateMatrixWorld(true);
      const hb = sh.hero.bones.get('hand_r');
      const mb = sh.hero.bones.get('middle_01_r'); if (hb) hb.scale.setScalar(0.9);
      const palm = hb && mb ? hb.getWorldPosition(new THREE.Vector3()).lerp(mb.getWorldPosition(new THREE.Vector3()), 0.6).add(this.cam.position.clone().sub(hb.getWorldPosition(new THREE.Vector3())).setY(0).normalize().multiplyScalar(0.1)).add(new THREE.Vector3(0.05, -0.02, 0)) : null;
      if (palm) for (let i = 0; i < 3; i++) { const at = palm.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.04, 0.05, (Math.random() - 0.5) * 0.04));
        this.palmFire.lick(at, new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.45 + Math.random() * 0.4, (Math.random() - 0.5) * 0.18), 0.065 + Math.random() * 0.05, 0.3 + Math.random() * 0.2, 0.85, 0.5, 2.5, 1.6); }
    }
    this.palmFire?.update(dt);
    // the weapon simply rides the solved fist: the shoulder carries come from the pose itself (forcing an aim broke the grip)
    // entry: rises out of a crouch of light, a quarter turn settling to face us
    const e = Math.min(1, this.swapT / 0.55), ee = 1 - Math.pow(1 - e, 3);
    sh.hero.root.position.set((1 - ee) * 0.5, 0, 0); sh.hero.root.rotation.y = 0.32 * (1 - ee) + (s.yaw ?? -0.18) + this.mx * 0.12;
    sh.hero.root.scale.setScalar((s.size ?? 1) * (0.94 + 0.06 * ee));
    (this.floor.material as THREE.ShaderMaterial).uniforms.uT.value = this.t; (this.aura.material as THREE.ShaderMaterial).uniforms.uT.value = this.t;
    this.motes.update(this.t); this.motes.mat.uniforms.uC.value.copy(this.col2);
    // camera: low and close, drifting with the mouse; on pick it pushes in
    const W = innerWidth, H = innerHeight; if (this.r.domElement.width !== Math.floor(W * this.r.getPixelRatio())) { this.r.setSize(W, H, false); }
    this.cam.aspect = W / H; const push = this.pickT >= 0 ? 1 - Math.pow(1 - Math.min(1, this.pickT / 0.9), 3) : 0;
    this.cam.fov = 24 - push * 3; this.cam.updateProjectionMatrix();
    // the fighter stands head near the top, feet a little above the icon strip; a low lens makes him tower
    const cx = this.mx * 0.3, cy = 0.78 - this.my * 0.06;
    this.cam.position.set(cx, cy - 0.06, 7.0 - push * 0.8); this.cam.lookAt(0, 0.6 + push * 0.3, 0);
    (this.ink ??= new InkPass(this.r)).update(this.scene, this.cam);
    this.r.render(this.scene, this.cam); this.ink.drawOver();
  }
  private ink?: InkPass;
}

/** the slab lies back over his right shoulder: grip stays in the fist, the blade points behind and a little up */
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _d = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
function restOnShoulder(hero: HeroModel, blade: THREE.Object3D, def = [-0.6, 0.35, -0.75]) {
  // aim the blade by turning the WRIST: the weapon stays seated in the fist (handle through the curled fingers),
  // so the grip can never break; the old version spun the blade inside a still hand
  hero.root.updateMatrixWorld(true);
  const rq = hero.root.getWorldQuaternion(new THREE.Quaternion());
  const a = (window as any).__ubRest ?? def;   // model-space: right, up, back
  _d.set(a[0], a[1], a[2]).normalize().applyQuaternion(rq);
  const o = blade.localToWorld(new THREE.Vector3()), ax = blade.localToWorld(_Y.clone()).sub(o).normalize();
  let ang = ax.angleTo(_d); const lim = 1.1; _q.setFromUnitVectors(ax, _d); if (ang > lim) _q.slerp(new THREE.Quaternion(), 1 - lim / ang);   // never wrench the wrist past ~63 degrees
  const hand = blade.parent!, hw = hand.getWorldQuaternion(new THREE.Quaternion());
  hand.parent!.getWorldQuaternion(_pq); hand.quaternion.copy(_pq.invert().multiply(_q.multiply(hw)));
  (window as any).__restAng = +ang.toFixed(2);
}
