import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as THREE from 'three';
import { Engine } from '../core/Engine';
import { Input } from '../core/Input';
import { loadClipPack } from '../anim/Clips';
import { loadYaw } from '../anim/Yaw';
import { applyLook, pocketHands, SCREEN_INK, inkTag, INK_PROPS } from './Look';
import { InkPass } from '../fx/Ink';
import { EffectPass } from 'postprocessing';
import { addEyes } from '../fx/Eyes';
import { HeroModel } from '../anim/Hero';
import { Arena } from '../world/Arena';
import { Player, T, KINDLING } from './Player';
import { Boss, WARDEN, FERRYMAN, WARLORD, type BossDef } from './Boss';
import { Tutorial } from './Tutorial';
import { baseMods, offer, resetT, MARKS, type Mods, type Mark } from './Marks';
import { separate } from './Fighter';
import { makeKatana, makeBellOar, makeStaff, makeNinjato, makeNodachi, makeCleaver, makeSabre, makeSamehada, attachWeapon, attachOneHand, gripCleaver, bladeWorld, GRIP } from './Weapon';
import { CAP_TECH, CAP_FXC, CaptainFx, SABRE_OFF } from './Captain';
import { SH_TECH, SH_THEME, SH_KATANA, useShadow, ShadowFx } from './Shadow';
import { FL_TECH, useFlame, FlameFx } from './Flame';
import { SK_TECH, SK_THEME, useShark, SharkFx } from './Shark';
import { GI_TECH, GI_THEME, useGiant } from './Giant';
import type { KatanaStyle } from './Weapon';
import { HB, mixKey } from './HoundAnims';
import { BossPose, type PoseWant } from '../anim/BossPose';
import { UnblessedFx, UB_TECH, useUnblessed } from './Unblessed';
import { AdmiralFx, AD_TECH, useAdmiral } from './Admiral';
import { retime, type Retime } from './Moves';
import { NEW_BOSSES } from './Bosses';
import { BossFx, makeBigBlade, makeKnife, makeGunbai } from './BossKit';

/** [clip, strike s, clip length, settle s?] per move id; TECH is the hero's technique */
const OWN_MOVES: Record<string, Retime> = {
  unblessed: { L1: ['as_c1', 0.267, 1.3], L2: ['as_c2', 0.4, 1.3], L3: ['as_c3', 0.367, 1.4], L4: ['as_c4', 1.1, 1.8], H1: ['as_h', 0.567, 1.6], H2: ['as_h', 0.567, 1.6],
    CH: ['as_ch', 0.667, 2.4], FC: ['as_fc', 0.433, 1.6], SEV: ['as_sev', 0.533, 2.2, 0.85], TECH: ['as_tech', 0.567, 1.4] },
  captain: { L1: ['cp_c1', 0.3, 1.2], L2: ['cp_c2', 0.333, 1.3], L3: ['cp_c3', 0.367, 1.3], L4: ['cp_c4', 0.8, 1.7], H1: ['cp_h', 1.433, 1.8], H2: ['cp_h', 1.433, 1.8],
    CH: ['cp_ch', 1.0, 2.4], FC: ['cp_fc', 0.2, 1.4], SEV: ['cp_sev', 0.567, 2.0, 1.0], TECH: ['cp_tech', 0.367, 1.3] },
  giant: { L1: ['dr_c1', 0.333, 1.6], L2: ['dr_c2', 0.5, 1.6], L3: ['dr_c3', 0.4, 1.8], L4: ['dr_c4', 0.5, 1.6], H1: ['dr_h', 0.3, 2.0], H2: ['dr_h', 0.3, 2.0],
    CH: ['dr_ch', 1.5, 2.6], FC: ['dr_fc', 0.633, 1.6], SEV: ['dr_sev', 0.5, 2.2, 0.8], TECH: ['dr_tech', 0.433, 1.6] },
  shark: { L1: ['ks_c1', 0.467, 1.6], L2: ['ks_c2', 0.367, 1.5], L3: ['ks_c3', 0.4, 1.7], L4: ['ks_c4', 1.1, 1.9], H1: ['ks_h', 0.5, 1.8], H2: ['ks_h', 0.5, 1.8],
    CH: ['ks_ch', 1.0, 2.2], FC: ['ks_fc', 0.5, 1.6], SEV: ['ks_sev', 0.667, 2.2, 1.0], TECH: ['ks_tech', 0.533, 1.5] },
  shadow: { L1: ['ym_c1', 0.267, 1.3], L2: ['ym_c2', 0.4, 1.3], L3: ['ym_c3', 0.367, 1.4], L4: ['ym_c4', 0.6, 1.7], H1: ['ym_h', 0.5, 1.8], H2: ['ym_h', 0.5, 1.8],
    CH: ['ym_ch', 1.033, 2.4], FC: ['ym_fc', 0.333, 1.5], SEV: ['ym_sev', 0.867, 2.0], TECH: ['ym_tech', 0.667, 1.4] },
  admiral: { L1: ['kz_c1', 0.5, 1.4], L2: ['kz_c2', 0.4, 1.4], L3: ['kz_c3', 0.4, 1.5], L4: ['kz_c4', 0.267, 1.8], H1: ['kz_h', 1.1, 2.0], H2: ['kz_h', 1.1, 2.0],
    CH: ['kz_ch', 1.2, 2.4], FC: ['kz_fc', 0.6, 1.6], SEV: ['kz_sev', 0.867, 2.0], TECH: ['kz_tech', 0.45, 1.4] },
};
import { BoundlessFx, BD_TECH, useBoundless } from './Boundless';
import { makeLimb, attachLimb } from './Weapon';
import { Trail, Sparks, Rings, Glints, Ghosts, Streaks, Bolts, DOT, impactFrame } from '../fx/Fx';
import { Sfx } from '../audio/Sfx';
import { Hud } from '../ui/Hud';
import { useMocap, BLADE, type MoveDef } from './Moves';
import { BladeRig, twoBone, rotWorld, setWorldQuat } from '../anim/BladeRig';
import { Fist, solveGrip, fistHoleOf } from '../anim/Fist';
import { BA } from './BladeAnims';
import { Bot, SKILLS, TutorBot } from './Bot';

type Mode = 'loading' | 'title' | 'fight' | 'dead' | 'win' | 'marks';
export const FLOORS: BossDef[] = [WARDEN, ...NEW_BOSSES, FERRYMAN, WARLORD];
const _fillUp = new THREE.Vector3(0, 1.5, 0);
export interface HeroDef { id: string; name: string; model: string; weapon: 'katana' | 'ninjato' | 'none' | 'cleaver' | 'light' | 'sabre' | 'samehada'; fxc?: Partial<Game['fxc']>; anim?: 'ai' | 'mocap'; katana?: KatanaStyle; darkTrail?: boolean; kit?: 'ashe' | 'hound' | 'boundless' | 'unblessed' | 'admiral'; oneHand: boolean; trail: string; core: string; ghost: string; tech: MoveDef; techName: string; ready: boolean; loco?: { idle: string; fwd: string; back: string; left: string; right: string } }
export const HEROES: HeroDef[] = [
  { id: 'ashe', name: 'RYUGA ASHE', model: 'hv_ashe', weapon: 'katana', oneHand: false, trail: '#ff5a1f', core: '#fff1d6', ghost: '#c2401a', tech: KINDLING, techName: 'Kindling Draw', ready: true },
  { id: 'hound', name: 'THE PALE HOUND', model: 'hound', weapon: 'ninjato', oneHand: true, trail: '#6aa8ff', core: '#eef6ff', ghost: '#3a6ac2',
    tech: { ...KINDLING, id: 'PALM', blade: 'PALM', dmg: 30, posture: 40, reach: 2.6, arc: 0.9, end: 0.86, active: [0.3, 0.38], lunge: [0.2, 0.33, 8], hitstop: 0.17, shake: 0.9, invuln: 0.34, cancel: { dodge: 0.5, deflect: 0.52, attack: 0.58 }, trail: [0.27, 0.4], sfx: 'swingC' }, techName: 'Stormpalm', ready: true,
    loco: { idle: 'gs_idle', fwd: 'sprint', back: 'sns_back_run', left: 'sns_strafe_run_l', right: 'sns_strafe_run_r' } },
  { id: 'boundless', name: 'THE BOUNDLESS', model: 'boundless', weapon: 'none', oneHand: true, trail: '#9fc4ff', core: '#ffffff', ghost: '#6a8cff',
    tech: BD_TECH, techName: 'Draw', ready: true,
    loco: { idle: 'bd_guard', fwd: 'bd_guard', back: 'bd_guard', left: 'bd_guard', right: 'bd_guard' } },
  { id: 'unblessed', name: 'THE UNBLESSED', model: 'unblessed', weapon: 'cleaver', oneHand: false, trail: '#dfffe9', core: '#ffffff', ghost: '#16161a',
    tech: UB_TECH, techName: 'Anti-Magic Surge', ready: true,
    loco: { idle: 'gs_idle', fwd: 'gs_run', back: 'gs_back_run', left: 'gs_strafe_l', right: 'gs_strafe_r' } },
  { id: 'admiral', name: 'THE BRIGHT ADMIRAL', model: 'admiral', weapon: 'light', oneHand: true, trail: '#ffd84a', core: '#fff8d8', ghost: '#ffcf3a',
    tech: AD_TECH, techName: 'Light-Speed Kick', ready: true,
    loco: { idle: 'ad_idle', fwd: 'ad_walk_f', back: 'ad_walk_b', left: 'ad_walk_l', right: 'ad_walk_r' } },
  { id: 'captain', name: 'THE CRIMSON EMPEROR', model: 'captain', weapon: 'sabre', kit: 'hound', anim: 'mocap', oneHand: true, trail: '#ff3030', core: '#ffe6e0', ghost: '#5a0008',
    tech: CAP_TECH, techName: 'Divine Departure', ready: true, fxc: CAP_FXC },
  { id: 'shadow', name: 'THE NIGHT CAPTAIN', model: 'shadow', weapon: 'katana', kit: 'unblessed', oneHand: false, trail: '#c9a6ff', core: '#ffffff', ghost: '#1a1024', darkTrail: true,
    katana: SH_KATANA,
    tech: SH_TECH, techName: 'Dimension Slash', ready: true,
    loco: { idle: 'wl_idle', fwd: 'wl_walk_f', back: 'wl_walk_b', left: 'wl_walk_l', right: 'wl_walk_r' } },
  { id: 'flame', name: 'THE BLAZING CAPTAIN', model: 'flame', weapon: 'light', kit: 'admiral', oneHand: true, trail: '#ff7a22', core: '#fff1c8', ghost: '#ff5a10',
    tech: FL_TECH, techName: 'Flame Jet', ready: true,
    loco: { idle: 'box_idle', fwd: 'run_intent', back: 'jog_back', left: 'mir_strafe_l', right: 'mir_strafe_r' } },
  { id: 'shark', name: 'THE TAILLESS BEAST', model: 'shark', weapon: 'samehada', kit: 'unblessed', oneHand: false, trail: '#9fd8ff', core: '#ffffff', ghost: '#0a2a4a',
    tech: SK_TECH, techName: 'Shark Bomb', ready: true,
    loco: { idle: 'fy_idle2', fwd: 'gs_run', back: 'gs_back_run', left: 'gs_strafe_l', right: 'gs_strafe_r' } },
  { id: 'giant', name: 'THE GIANT KING', model: 'giant', weapon: 'light', kit: 'admiral', oneHand: true, trail: '#c8a070', core: '#efe2c8', ghost: '#6d6458',
    tech: GI_TECH, techName: 'Gaia Rupture', ready: true,
    loco: { idle: 'fight_idle_empty', fwd: 'fy_walk_f', back: 'fy_walk_b', left: 'fy_walk_l', right: 'fy_walk_r' } },
];
const params = new URLSearchParams(location.search);

export class Game {
  eng: Engine; input = new Input(); sfx = new Sfx(); hud = new Hud();
  arena!: Arena; player!: Player; boss!: Boss;
  streaks!: Streaks; carryT = 0; runK = 0; sideK = 0; fist: Fist | null = null; fist2: Fist | null = null; offArm: { bones: THREE.Bone[]; ref: THREE.Quaternion[]; cache: THREE.Quaternion[]; handR: THREE.Quaternion; w: number; fresh: boolean } | null = null; lab: { list: string[]; i: number; t: number; cam: number; el: HTMLDivElement; cur: string } | null = null; rimK = { value: 0.2 }; heroLight: THREE.PointLight | null = null; bposes = new Map<Boss, BossPose>();
  bpose(b: Boss) { let x = this.bposes.get(b); if (!x) { x = new BossPose(b.model); this.bposes.set(b, x); } return x; }
  pTip = new THREE.Vector3(); bTip = new THREE.Vector3(); pTipV = new THREE.Vector3(); bTipV = new THREE.Vector3();
  trailP!: Trail; trailB!: Trail; sparks!: Sparks; rings!: Rings; glints!: Glints; ghosts!: Ghosts;
  mode: Mode = 'loading'; modeT = 0; paused = false;
  axis = new THREE.Vector3(0, 0, 1); camYaw = 0; camPos = new THREE.Vector3(); camLook = new THREE.Vector3(); fovKick = 0;
  ghostT = 0; bossFlash = 0; playerFlash = 0; bd: BoundlessFx | null = null; ub: UnblessedFx | null = null; ad: AdmiralFx | null = null; fl: FlameFx | null = null; cap: CaptainFx | null = null; sh: ShadowFx | null = null; sk: SharkFx | null = null;
  bossGlow = 0;
  canvas: HTMLCanvasElement;
  rig!: BladeRig; rigTrailT = -1; rigTrailId = '';
  bosses: Boss[] = []; trailsB: Trail[] = []; floor = 1; tut: Tutorial | null = null;
  mods: Mods = baseMods(); owned: string[] = []; offers: Mark[] = []; sel = 1;
  fxc = { glow: '#7ab8ff', pale: '#cfe6ff', mid: '#9fd0ff', white: '#e6f2ff', dark: false };
  hero!: HeroDef; kit: 'ashe' | 'hound' | 'boundless' | 'unblessed' | 'admiral' = 'ashe';
  bot: Bot | null = null; results: any[] = []; tally: Record<string, number> = {};
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.eng = new Engine(canvas); }

  async init() {
    const { eng } = this;
    this.arena = new Arena(eng.scene, eng.renderer, eng.bloom, eng.tone);
    const clips = await loadClipPack('assets/anim/all'); await loadYaw();
    const hid = params.get('hero') || localStorage.getItem('nb_hero') || 'ashe';
    this.hero = HEROES.find(h => h.id === hid && h.ready) ?? HEROES[0];
    this.player = new Player(new HeroModel(this.hero.model), this.input); this.player.tech = this.hero.tech;
    this.hud.setHero(this.hero.name, this.hero.techName); this.heroPick();
    const lo = (params.get('loco') ?? '').split(','); const HL = this.hero.loco;
    this.kit = this.hero.kit ?? this.hero.id as any; const mocap = this.kit === 'hound' && params.get('anim') !== 'rig';
    const fist = this.kit === 'boundless'; if (fist) { useBoundless(BLADE); this.player.noRig = true; this.player.fist = true; }
    const light = this.kit === 'admiral'; if (light) { if (this.hero.id === 'flame') useFlame(BLADE); else if (this.hero.id === 'giant') useGiant(BLADE); else useAdmiral(BLADE); this.player.noRig = true; this.player.kick = true; }
    const heavy = this.kit === 'unblessed'; if (heavy) { if (this.hero.id === 'shadow') useShadow(BLADE); else if (this.hero.id === 'shark') useShark(BLADE); else useUnblessed(BLADE); this.player.noRig = true; this.player.heavy = true; }
    const aiAnim = mocap && (params.get('anim') ?? this.hero.anim ?? 'ai') !== 'mocap'; if (mocap) { useMocap(this.hero.tech, aiAnim); this.player.noRig = true; this.player.aiAnim = aiAnim; }
    // every hero after the first two moves on its own AI-captured takes; strike times from tools/analyze.mjs
    const own = OWN_MOVES[this.hero.id]; if (own) { retime(BLADE, own); const T = { [this.hero.tech.id]: this.hero.tech }; retime(T, { [this.hero.tech.id]: own.TECH }); this.player.tech = T[this.hero.tech.id]; }
    const ls = lo.length === 5 ? { idle: lo[0], fwd: lo[1], back: lo[2], left: lo[3], right: lo[4] } : mocap && aiAnim ? { idle: 'ai_idle', fwd: 'm_run_sword', back: 'sns_back_run', left: 'sns_strafe_run_l', right: 'sns_strafe_run_r' } : mocap ? { idle: 'sns_idle', fwd: 'm_run_sword', back: 'sns_back_run', left: 'sns_strafe_run_l', right: 'sns_strafe_run_r' } : HL ?? { idle: 'gs_idle', fwd: 'gs_run', back: 'gs_back_run', left: 'gs_strafe_l', right: 'gs_strafe_r' };
    await this.player.setup(clips, ls);
    this.clips = clips;
    if (this.kit === 'hound') this.fist = new Fist(this.player.model, 'r', +(params.get('fsign') ?? 1));
    this.player.weapon = fist || light ? makeLimb() : this.hero.weapon === 'ninjato' ? makeNinjato() : this.hero.weapon === 'sabre' ? makeSabre() : this.hero.weapon === 'samehada' ? makeSamehada() : this.hero.weapon === 'cleaver' ? makeCleaver() : makeKatana(this.hero.katana); if (fist) attachLimb(this.player.model, this.player.weapon, 'hand_r'); else if (heavy) { this.fist = new Fist(this.player.model, 'r', 1, [1.25, 1.45, 1.05]); this.fist2 = new Fist(this.player.model, 'l', 1, [1.25, 1.45, 1.05]); gripCleaver(this.player.model, this.player.weapon, this.fist, this.fist2); } else attachWeapon(this.player.model, this.player.weapon, clips, 'gs_idle', 0.3); if (mocap) attachOneHand(this.player.model, this.player.weapon, 'sns_idle', 0.5, +(params.get('roll') ?? 0) * Math.PI / 180, this.fist ? () => this.fist!.apply() : undefined, this.hero.weapon === 'sabre' ? SABRE_OFF : undefined);
    // the fight scene has no environment map, so polished steel (metalness ~0.9) rendered near black: give the weapon its own studio reflections
    if (this.player.weapon) { const env = new THREE.PMREMGenerator(eng.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
      this.player.weapon.obj.traverse((o: any) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m.isMeshStandardMaterial) { m.envMap = env; m.envMapIntensity = m.metalness > 0.5 ? 1.1 : 0.35; m.needsUpdate = true; } }); }
    // close the right hand around the real handle (grip solver) before the blade rig records where the hand sits on it
    if (!fist && !light && (heavy || mocap || this.hero.id === 'ashe')) { const h = this.player.model; this.fist ??= new Fist(h, 'r', 1); const [gy, rr] = GRIP[heavy ? this.hero.weapon : this.hero.weapon ?? 'katana'] ?? [-0.065, 0.016]; solveGrip(h, this.fist, this.player.weapon.obj, gy, rr, 'r', true, this.hero.id === 'ashe'); }
    if (mocap || (params.get('lab') && !fist)) { // the off arm: mocap swings come from sword-and-shield takes, so pull the empty arm into a tight guard
      const [oc, ot, ow] = (params.get('off') ?? 'box_idle:0.5:0.85').split(':'); const h = this.player.model;
      const names = ['clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l']; const bones = names.map(n => h.bones.get(n)!).filter(Boolean);
      const mx = new THREE.AnimationMixer(h.model), act = h.actions.get(oc) ? mx.clipAction(h.actions.get(oc)!.getClip()) : null;
      if (act) { act.play(); act.time = +ot; mx.update(0); this.offArm = { bones, ref: bones.map(b => b.quaternion.clone()), cache: bones.map(b => b.quaternion.clone()), handR: new THREE.Quaternion(), w: +ow, fresh: false }; act.stop(); mx.uncacheRoot(h.model); }
    }
    { // calibrate the blade rig in the same reference pose the grip was solved in
      const h = this.player.model, tmp = new THREE.AnimationMixer(h.model), a = tmp.clipAction(h.actions.get('gs_idle')!.getClip());
      a.play(); a.time = 0.3; tmp.update(0); h.root.updateMatrixWorld(true);
      this.rig = new BladeRig(h, this.player.weapon); this.rig.oneHand = this.hero.oneHand; this.rig.calibrate(); if (heavy && this.fist2) { // supporting hand: snap its fist hole onto the handle, then close it
        const d = solveGrip(h, this.fist2, this.player.weapon.obj, 0, (GRIP[this.hero.weapon] ?? [0, 0.02])[1], 'l', false);
        const hl = h.bones.get('hand_l')!, M = hl.matrixWorld.clone().premultiply(new THREE.Matrix4().makeTranslation(d.x, d.y, d.z));
        this.rig.leftRel.multiplyMatrices(this.player.weapon.obj.matrixWorld.clone().invert(), M); (window as any).__snapL = +d.length().toFixed(3);
        // remember where this fist's hole sits in the hand's own frame, for the per-frame support IK
        h.root.updateMatrixWorld(true); this.holeL = hl.worldToLocal(fistHoleOf(h, 'l', (GRIP[this.hero.weapon] ?? [0, 0.02])[1])); } if (this.hero.oneHand) { this.rig.hero.root.updateMatrixWorld(true); const sh = this.rig.B.upperarm_r.getWorldPosition(new THREE.Vector3()).y - this.rig.hero.root.getWorldPosition(new THREE.Vector3()).y; this.rig.scale = THREE.MathUtils.clamp(sh / 1.45, 0.6, 1.3); this.rig.headLock = 0.85; } a.stop(); tmp.uncacheRoot(h.model); }
    eng.scene.add(this.player.model.root);
    const darkT = this.hero.darkTrail ?? this.hero.id === 'unblessed'; this.trailP = new Trail(eng.scene, this.hero.trail, this.hero.oneHand ? 0.13 : heavy ? 0.16 : 0.1, this.hero.core, this.hero.oneHand ? 0.4 : heavy ? 0.12 : 0.3, darkT);
    applyLook(this.player.model, this.hero.id, fist, this.rimK);
    // camera-side fill: the arena is lit from the sunset behind the boss, which left dark-clothed fighters as black cut-outs
    this.fill = new THREE.DirectionalLight('#e6ecff', 1.1); this.fill.castShadow = false; eng.scene.add(this.fill, this.fill.target);
    if (SCREEN_INK(this.hero.id)) { inkTag(this.player.model.root, INK_PROPS(this.hero.id)); this.inkOn = true; const ink = new InkPass(eng.renderer); eng.composer.addPass(new EffectPass(eng.camera, ink.makeEffect()), 1); eng.preComposite = () => ink.update(eng.scene, eng.camera); }
    if (this.hero.id === 'flame') addEyes(this.player.model);
    if (this.kit === 'hound' || fist) {
      this.heroLight = new THREE.PointLight('#cfe0ff', 1.6, 4.5, 1.6); eng.scene.add(this.heroLight);
    }
    this.sparks = new Sparks(eng.scene); this.streaks = new Streaks(eng.scene); this.rings = new Rings(eng.scene); this.glints = new Glints(eng.scene);
    this.ghosts = new Ghosts(eng.scene, this.player.model, 6, this.hero.ghost);
    if (this.hero.fxc) Object.assign(this.fxc, this.hero.fxc); this.bolts = new Bolts(eng.scene, eng.camera, this.fxc.dark ? this.fxc.glow : '#5aa8ff', this.fxc.dark); this.palmLight = new THREE.PointLight(this.fxc.glow, 0, 5, 1.4); eng.scene.add(this.palmLight);
    if (this.hero.id === 'captain') this.cap = new CaptainFx(this);
    if (heavy) this.ub = new UnblessedFx(this, this.hero.id === 'shadow' ? SH_THEME : this.hero.id === 'shark' ? SK_THEME : undefined);
    if (this.hero.id === 'shark') this.sk = new SharkFx(this);
    if (this.hero.id === 'shadow') this.sh = new ShadowFx(this);
    if (light) { if (this.hero.id === 'flame') this.fl = new FlameFx(this); else this.ad = new AdmiralFx(this, this.hero.id === 'giant' ? GI_THEME : undefined); attachLimb(this.player.model, this.player.weapon, 'foot_r'); }
    if (fist) { this.bd = new BoundlessFx(this); const pr = document.querySelector('#hud .prompt'); if (pr) pr.innerHTML = 'HOLLOW<b>J</b>'; }
    this.wire();
    (window as any).__regrip = (o: { sign?: number; amt?: number[]; thumb?: number[]; roll?: number; off?: number[] } = {}) => {  // debug: live grip tuning
      const h = this.player.model; this.fist?.joints.forEach(j => j.b.quaternion.copy(j.base)); this.fist2?.joints.forEach(j => j.b.quaternion.copy(j.base));
      if (this.player.heavy) { this.fist = new Fist(h, 'r', o.sign ?? 1, o.amt ?? [1.25, 1.45, 1.05], o.thumb); this.fist2 = new Fist(h, 'l', o.sign ?? 1, o.amt ?? [1.25, 1.45, 1.05], o.thumb); gripCleaver(h, this.player.weapon!, this.fist, this.fist2, o); return; }
      this.fist = new Fist(h, 'r', o.sign ?? 1, o.amt, o.thumb);
      attachOneHand(h, this.player.weapon!, 'sns_idle', 0.5, (o.roll ?? 0) * Math.PI / 180, () => this.fist!.apply(), o.off);
    };
    if (params.get('lab')) {
      const all = [...clips.keys()].filter(n => n.startsWith('m_'));
      const list = params.get('clips')?.split(',') ?? all;
      attachOneHand(this.player.model, this.player.weapon, list.includes('m_sns_play_idle') ? 'm_sns_play_idle' : list[0], 0.5, +(params.get('roll') ?? 0) * Math.PI / 180);
      const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:16px;bottom:16px;font:600 15px system-ui;color:#fff;background:#0009;padding:8px 12px;border-radius:6px;z-index:99;white-space:pre';
      document.body.appendChild(el); const hud = document.getElementById('hud'); if (hud) hud.style.display = 'none'; this.lab = { list, i: 0, t: 0, cam: 0, el, cur: '' };
      addEventListener('keydown', e => { const L = this.lab!; if (e.code === 'ArrowRight' || e.code === 'KeyD') { L.i = (L.i + 1) % L.list.length; L.t = 0; } if (e.code === 'ArrowLeft' || e.code === 'KeyA') { L.i = (L.i + L.list.length - 1) % L.list.length; L.t = 0; } if (e.code === 'KeyC') L.cam = (L.cam + 1) % 4; if (e.code === 'Space') L.t = 0; });
    }
    const bp = params.get('boss'); const first = bp ? Math.max(0, FLOORS.findIndex(f => f.id === bp)) : (localStorage.getItem('nb_tut') ? 1 : 0);
    this.bfx = new BossFx(this as any, eng.scene);
    await this.loadBoss(first); this.setFloor(first);
    eng.sim = dt => this.sim(dt);
    eng.render = (a, dt) => this.render(a, dt);
    addEventListener('keydown', e => this.onKey(e));
    if (params.get('bot')) { this.bot = params.get('bot') === 'tutor' ? new TutorBot(this) : new Bot(this, SKILLS[params.get('bot')!]); if (this.floor === 0) this.reset(); }
    if (params.get('fast')) this.eng.timeScale = +params.get('fast')!;
    this.setMode(params.get('autostart') || this.bot ? 'fight' : 'title');
    eng.start();
    (window as any).__game = this; (window as any).__HB = HB;
    (window as any).__cam = null;   // debug camera override [x,y,z,lx,ly,lz]
    (window as any).__ready = true;
  }
  clips!: Map<string, any>; inkOn = false; bfx!: BossFx; loading = new Map<number, Promise<Boss>>(); bfists = new Map<Boss, Fist[]>();
  /** bosses load on demand (fourteen models would be a long first load): the current floor, then the next one and the first bell in the background */
  loadBoss(i: number): Promise<Boss> {
    if (this.bosses[i]) return Promise.resolve(this.bosses[i]);
    let pr = this.loading.get(i); if (pr) return pr;
    pr = (async () => {
      const def = FLOORS[i]; const b = new Boss(new HeroModel(def.model), def);
      await b.setup(this.clips, def.loco ?? { idle: 'gs_idle', fwd: 'gs_run', back: 'gs_back_run', left: 'gs_strafe_l', right: 'gs_strafe_r' }, def.scale);
      this.armBoss(b);
      if (this.inkOn) inkTag(b.model.root, true);
      this.wireBoss(b); this.bosses[i] = b; this.trailsB[i] = new Trail(this.eng.scene, def.trail, 0.12, '#ffffff', 0.62); return b;
    })();
    this.loading.set(i, pr); return pr;
  }
  /** weapon in hand: two-handed weapons ride the right hand at the reference pose; one-handed ones are closed in a solved grip */
  armBoss(b: Boss) {
    const def = b.def, h = b.model, clips = this.clips, ref = def.gripClip ?? def.loco?.idle ?? 'gs_idle';
    const env = new THREE.PMREMGenerator(this.eng.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    const shine = (w: any) => w.obj.traverse((o: any) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m.isMeshStandardMaterial) { m.envMap = env; m.envMapIntensity = m.metalness > 0.5 ? 1.1 : 0.35; m.needsUpdate = true; } });
    const pose = () => { const mx = new THREE.AnimationMixer(h.model), a = h.actions.get(ref) ? mx.clipAction(h.actions.get(ref)!.getClip()) : null; if (a) { a.play(); a.time = 0.3; mx.update(0); } h.root.updateMatrixWorld(true); return () => { a?.stop(); mx.uncacheRoot(h.model); }; };
    const oneHand = (w: any, side: 'r' | 'l', gy: number, r: number, flip = !!def.gripFlip) => {
      const done = pose(); const f = new Fist(h, side, 1); const hb = h.bones.get(`hand_${side}`)!;
      hb.add(w.obj); const bs = new THREE.Vector3(); hb.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), bs); w.obj.scale.set(1 / bs.x, 1 / bs.y, 1 / bs.z); w.obj.position.set(0, 0, 0); h.root.updateMatrixWorld(true);
      solveGrip(h, f, w.obj, gy, r, side, true, false, flip); f.apply(); done(); (this.bfists.get(b) ?? this.bfists.set(b, []).get(b)!).push(f); shine(w); return w;
    };
    const W = def.weapon;
    if (W === 'none') { b.weapon = makeLimb(); attachLimb(h, b.weapon, 'hand_r'); }
    else if (W === 'katana') { // two hands on the hilt: seat it from the hand line, then close the right fist round it, keeping the pose's blade aim (forward, away from the body)
      b.weapon = makeKatana(def.katana ?? {}); const done = pose(); attachWeapon(h, b.weapon, clips, ref, 0.3, 0.05, !!def.gripFlip);
      const f = new Fist(h, 'r', 1); h.root.updateMatrixWorld(true); solveGrip(h, f, b.weapon.obj, -0.07, 0.015, 'r', true, true); f.apply(); done(); this.bfists.set(b, [f]); shine(b.weapon); }
    else if (W === 'twin') { b.weapon = oneHand(makeKatana(def.katana ?? {}), 'r', -0.07, 0.015); b.weapon2 = oneHand(makeKatana({ ...(def.katana ?? {}), wrap: '#111' }), 'l', -0.07, 0.015); }
    else if (W === 'bigsword') b.weapon = oneHand(makeBigBlade(), 'r', -0.06, 0.02);
    else if (W === 'knife') b.weapon = oneHand(makeKnife(), 'r', -0.05, 0.017);
    else if (W === 'fan') b.weapon = oneHand(makeGunbai(), 'l', -0.1, 0.019);
    else { b.weapon = W === 'staff' ? makeStaff() : W === 'nodachi' ? makeNodachi() : makeBellOar(); attachWeapon(h, b.weapon, clips, ref, 0.3, 0.05); }
  }
  /** rubber reach: the striking limb's lower bone stretches along its length around the hit; its child is counter-scaled so the hand/foot keeps its size */
  stretchLimbs(b: Boss) {
    const m = b.state === 'attack' ? b.move : null; const st = ((b as any)._str ??= new Map<string, THREE.Bone[]>());
    for (const bones of st.values()) for (const x of bones) x.scale.set(1, 1, 1);
    if (!m?.stretch || !m.active) return;
    const t = b.moveT, a0 = m.active[0] - 0.22, a1 = m.active[0], a2 = m.active[1] + 0.1, a3 = a2 + 0.22;
    const k = t < a0 || t > a3 ? 0 : t < a1 ? (t - a0) / (a1 - a0) : t < a2 ? 1 : 1 - (t - a2) / (a3 - a2); if (k <= 0) return;
    const e = k * k * (3 - 2 * k), f = 1 + (m.stretch - 1) * e;
    const limbs = m.stretch2 ? ['hand_r', 'hand_l'] : [m.limb ?? 'hand_r'];
    for (const limb of limbs) {
      const par = { hand_r: 'lowerarm_r', hand_l: 'lowerarm_l', foot_r: 'calf_r', foot_l: 'calf_l' }[limb as 'hand_r']; if (!par) continue;
      const B = b.model.bones.get(par), C = b.model.bones.get(limb); if (!B || !C) continue; st.set(limb, [B, C]);
      const ax = C.position.clone().normalize(); const sc = new THREE.Vector3(1 + (f - 1) * Math.abs(ax.x), 1 + (f - 1) * Math.abs(ax.y), 1 + (f - 1) * Math.abs(ax.z));
      B.scale.copy(sc); C.scale.set(1 / sc.x, 1 / sc.y, 1 / sc.z);
    }
    b.model.root.updateMatrixWorld(true);
  }
  setFloor(i: number) {
    if (!this.bosses[i]) { this.hud.setTitleGo('THE NEXT BELL IS WAKING…'); this.loadBoss(i).then(() => { const m = this.mode; this.setFloor(i); this.setMode(m); }); return; }
    this.loadBoss(Math.min(FLOORS.length - 1, i + 1)); this.loadBoss(1);
    this.bfx?.clear(); if (this.boss) this.boss.hidden = false;
    if (this.boss) this.eng.scene.remove(this.boss.model.root);
    this.floor = i; this.boss = this.bosses[i]; this.trailB = this.trailsB[i];
    this.eng.scene.add(this.boss.model.root);
    this.hud.setBoss(this.boss.name, this.boss.title);
    this.arena.setStage(this.boss.def.stage ?? this.boss.def.id); if (this.boss.def.fxc) this.bfx.theme(this.boss.def.fxc[0], this.boss.def.fxc[1]); this.arena.onThunder = () => this.sfx.play('thunder', 1);
    this.boss.allow = null; this.boss.hpFloor = 0;
    this.reset();
    this.hud.setTitleGo(this.floor === 0 ? 'PRESS J TO BEGIN THE LESSON' : 'PRESS J TO BEGIN &nbsp;·&nbsp; T FOR THE LESSON');
  }
  heroPick() {
    const ready = HEROES.filter(h => h.ready);
    this.hud.setHeroPick(ready.length > 1 ? `${this.hero.name}<div style="font-size:10px;letter-spacing:.3em;color:#8a7c66;margin-top:8px">C &nbsp;TO CHANGE FIGHTER</div><div style="font-size:11px;letter-spacing:.3em;color:#a8977c;margin-top:6px">${this.hero.techName.toUpperCase()} · I</div>` : '');
  }
  newRun() { resetT(); this.mods = baseMods(); this.owned = []; this.player.maxHp = 100; this.hud.setMarks(this.owned.map(id => MARKS.find(k => k.id === id)!.name)); }
  setMode(m: Mode) {
    this.mode = m; this.modeT = 0;
    this.hud.show('title', m === 'title'); this.hud.show('death', false); this.hud.show('win', false); this.hud.showMarks(m === 'marks' ? this.offers : null, this.sel);
  }
  onKey(e: KeyboardEvent) {
    this.sfx.ensure();
    if (e.repeat) return;
    if (this.mode === 'marks') {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') { this.sel = (this.sel + this.offers.length - 1) % this.offers.length; this.sfx.play('ui'); this.hud.showMarks(this.offers, this.sel); }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') { this.sel = (this.sel + 1) % this.offers.length; this.sfx.play('ui'); this.hud.showMarks(this.offers, this.sel); }
      const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (n >= 0 && n < this.offers.length) this.sel = n;
      if (e.code === 'KeyJ' || e.code === 'Enter' || n >= 0) this.takeMark(this.offers[this.sel]);
      return;
    }
    if (this.mode === 'title' && e.code === 'KeyC') { // back to the fighter select (it runs on boot)
      const u = new URL(location.href); u.searchParams.delete('hero'); location.href = u.toString(); return;
    }
    if (this.mode === 'title' && e.code === 'KeyT') { this.setFloor(0); }
    if (this.mode === 'title') this.newRun();
    if (this.mode === 'title' && (e.code === 'KeyJ' || e.code === 'Enter' || e.code === 'KeyT')) { this.input.clearPresses(); this.reset(); this.setMode('fight'); this.sfx.play('bell', 0.7); return; }
    if (this.mode === 'win' && this.modeT > 2.4 && this.floor + 1 < FLOORS.length && (e.code === 'KeyJ' || e.code === 'Enter')) { this.offers = offer(this.owned); this.sel = 1 % this.offers.length; this.setMode('marks'); this.sfx.play('glintW', 0.8); return; }
    if (e.code === 'KeyR' && (this.mode === 'dead' || this.mode === 'win' || this.mode === 'fight')) {
      this.input.clearPresses();
      // a death retries the same bell with the run's marks kept (thirteen bells is too long a road to walk again from the start);
      // a finished run starts over at the first real bell; the lesson just restarts itself
      if (this.floor > 0 && this.mode === 'win' && this.floor === FLOORS.length - 1) { this.newRun(); this.setFloor(1); } else this.reset();
      this.setMode('fight'); return; }
    if (e.code === 'Escape' && this.mode === 'fight') { this.paused = !this.paused; this.eng.paused = this.paused; this.hud.show('pause', this.paused); }
  }
  reset() {
    this.arena.phase(1);
    const p = this.player, b = this.boss;
    p.pos.set(0, 0, -5.5); p.yaw = 0; p.hp = p.maxHp; p.focus = 30; p.state = 'free'; p.st = 0; p.move = null; p.push.set(0, 0, 0); p.flashUntil = -9; p.invulnUntil = -9; p.deflectOpen = -1;
    p.stats = { deflects: 0, perfect: 0, hits: 0, taken: 0, blocks: 0 };
    b.pos.set(0, 0, 4); b.yaw = Math.PI; b.hp = b.maxHp; b.posture = 0; b.phase = 1; b.queue = []; b.move = null; b.cds.clear(); b.pressure = 0; b.think = 1.0; b.setState('intro'); b.push.set(0, 0, 0);
    p.anim.stop(0.01); b.anim.stop(0.01);
    p.savePrev(); b.savePrev();
    this.camYaw = 0; this.camPos.set(0, 2.6, -11); this.camLook.set(0, 1.3, 0);
    this.trailP.clear(); this.trailB.clear(); this.eng.timeScale = +(params.get('fast') ?? 1); this.hud.resetChips(); this.bossGlow = 0;
    this.fightTime = 0;
    this.tut = this.floor === 0 && (!this.bot || this.bot instanceof TutorBot) ? new Tutorial(this) : null; if (!this.tut) this.hud.tutor('', '', '', '');
    if (this.floor === 0) b.think = 2.5;
  }
  fightTime = 0;
  /** wire fighter events to fx/sfx */
  wire() {
    const p = this.player, b = this.boss;
    p.onEvent = (e, m?: MoveDef) => {
      this.bd?.ev(e, m); this.ad?.ev(e, m); this.fl?.ev(e, m);
      if (e === 'swing' && m?.sfx) setTimeout(() => this.sfx.play(m.sfx!), Math.max(0, ((m.trail?.[0] ?? 0) - 0.02) * 1000));
      if (e === 'dodge') { this.sfx.play('dodge'); this.ghostT = 0; }
      if (e === 'charged') { if (!this.bd) this.sfx.play('charge'); if (this.bd) {} else if (this.kit === 'hound') this.chargedBurst(); else this.glints.spawn(() => p.blade().clone(), '#ffb36a', 0.8, 0.3); }
      if (e === 'tech' && !this.bd && !this.ad && !this.fl) { this.sfx.play(this.hero.oneHand ? 'storm' : 'swingC', 1.2); if (this.kit === 'hound') this.sfx.play('chirp', 1); }
    };
  }
  wireBoss(b: Boss) {
    b.onEvent = (e, m?: MoveDef) => {
      if (e === 'glint' && m) { this.glints.spawn(() => b.blade().clone(), m.red ? '#ff2a2a' : '#ffffff', m.red ? 1.1 : 0.75, m.red ? 0.5 : 0.36); this.sfx.play(m.red ? 'glintR' : 'glintW'); if (m.red) this.rings.spawn(b.pos.clone().setY(0.03), '#ff2020', 0.5, 4.2, 0.5); }
      if (e === 'start' && m && b.def.weapon === 'none' && b.weapon) attachLimb(b.model, b.weapon, m.limb ?? 'hand_r');
      if (e === 'vanish' || e === 'appear') { const at = b.pos.clone().setY(1.1); this.rings.spawn(b.pos.clone().setY(0.05), b.def.fxc?.[0] ?? '#ffffff', 0.2, 2.2, 0.25, new THREE.Vector3(0, 1, 0)); this.streaks.emit(at, new THREE.Vector3(0, 1, 0), 24, 10, b.def.fxc?.[0] ?? '#ffffff', { spread: 1, life: 0.2 }); this.sfx.play(e === 'vanish' ? 'dodge' : 'glintW', 1); }
      if (e === 'start' && m?.sfx) setTimeout(() => this.sfx.play('oar', m.red ? 1.2 : 1), Math.max(0, ((m.trail?.[0] ?? 0) - 0.02) * 1000 / b.moveSpeed));
      if (e === 'roar') { if (b.phase === 2) this.arena.phase(2); this.sfx.duck(0.2, 1.6); this.sfx.play('roar'); this.sfx.play('bell', 1); this.arena.ring(1.6); this.eng.addShake(0.6); this.rings.spawn(b.pos.clone().setY(0.05), '#ff7a33', 0.5, 9, 0.9); this.hud.judge('THE SECOND TOLL', '#ffb07a'); this.bossGlow = 1; }
      if (e === 'broken') { this.tut?.ev('broken'); this.sfx.play('break'); this.arena.ring(1.2); this.hud.judge('BROKEN', '#ffffff'); this.eng.addHitstop(0.11); this.streaks.emit(b.pos.clone().setY(1.3), new THREE.Vector3(0, 1, 0), 50, 9, '#ffb070', { spread: 1, life: 0.35 }); this.eng.addShake(0.8); this.rings.spawn(b.pos.clone().setY(0.04), '#ffa060', 0.4, 3.2, 0.35); }
      if (e === 'dead') { this.sfx.play('bossDie'); this.sfx.play('bell', 1.1); this.arena.ring(2); }
    };
  }
  /** stamp unstamped presses with their sim time (real key time mapped through the current time scale) */
  stamp() {
    const e = this.eng;
    for (const pr of this.input.presses) if (pr.s === undefined) pr.s = e.simTime - Math.max(0, e.stepWall - pr.t) / 1000 * e.scaleNow;
  }
  sim(dt: number) {
    const p = this.player, b = this.boss, now = this.eng.simTime;
    this.rig.restore(); this.bpose(b).restore();
    p.savePrev(); b.savePrev(); this.modeT += dt;
    if (this.lab) { const L = this.lab; const name = L.list[L.i];
      b.pos.set(0, 0, -60); p.pos.set(0, 0, 0); p.vel.set(0, 0, 0); p.yaw = 0; p.hp = p.maxHp;
      if (L.cur !== name) { p.anim.play(name, 0.12); L.cur = name; }
      const dur = this.player.model.actions.get(name)!.getClip().duration; L.t += dt * (+(new URLSearchParams(location.search).get('speed') ?? 1));
      p.anim.setTime(L.t % dur, new THREE.Vector2()); p.anim.update(dt, new THREE.Vector2(), T.RUN); if (this.offArm) this.offArm.fresh = true;
      L.el.textContent = `${L.i + 1}/${L.list.length}  ${name}   (A/D or arrows: clip · C: camera · space: restart)`;
      return; }
    { // music: the floor's theme; muffled on menus, full in the fight, a lift in phase two
      const tr = this.bot ? null : `m_${this.boss.def.music ?? this.boss.def.id}`, ph2 = (b as any).phase >= 2;
      if (this.mode === 'fight') this.sfx.setMusic(tr, ph2 ? 1.12 : 1, 20000);
      else if (this.mode === 'title') this.sfx.setMusic(tr, 0.5, 700);
      else if (this.mode === 'win') this.sfx.setMusic(tr, this.modeT < 1.2 ? 0.0001 : 0.35, 900);
      else this.sfx.setMusic(tr, 0.4, 600);
    }
    this.bot?.step();
    this.stamp();
    if (this.mode !== 'fight' && this.mode !== 'dead' && this.mode !== 'win') { this.input.clearPresses(); p.anim.update(dt, new THREE.Vector2(), T.RUN); b.anim.update(dt, new THREE.Vector2(), 2); return; }
    if (this.mode === 'fight') this.fightTime += dt;
    // lock axis from player to boss
    const ax = b.pos.clone().sub(p.pos).setY(0); if (ax.lengthSq() > 0.01) this.axis.copy(ax.normalize());
    const camFwd = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    if (this.mode === 'fight' || this.mode === 'dead') {
      const pr = p.step(dt, now, b, camFwd); this.bd?.sim(dt);
      p.dodgeAnim();
      if (pr.hit && p.move && !b.hidden && p.inSector(b, p.move.reach ?? 2.5, p.move.arc ?? 1.2) && b.state !== 'dead') this.playerHits(pr.hit, now);
    }
    if (this.mode === 'fight' || this.mode === 'win' || this.mode === 'dead') {
      const br = b.step(dt, now, p); if (b.fxDue) { b.fxDue = false; if (b.move?.fx && this.mode === 'fight') this.bfx.fire(b, b.move); }
      if (br.hit && b.move && b.inSector(p, b.move.reach ?? 3, b.move.arc ?? 1.2) && this.mode === 'fight') this.bossHits(br.hit, now);
    }
    separate(p, b);
    // locomotion blend from local velocity
    const lv = (f: { yaw: number; vel: THREE.Vector3 }) => { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); return new THREE.Vector2(-(f.vel.x * c - f.vel.z * s), f.vel.x * s + f.vel.z * c); };  // x = the fighter's own right (facing +z, right is -x)
    p.anim.update(dt, lv(p), T.RUN); b.anim.update(dt, lv(b), 2.2); if (this.offArm) this.offArm.fresh = true;
    // trails
    if (p.state === 'move' && !p.move?.blade && p.move?.trail && p.moveT >= p.move.trail[0] && p.moveT <= p.move.trail[1]) { p.blade(); this.trailP.push(p.bladeB, p.bladeT); }
    if (b.state === 'attack' && b.move?.trail && b.moveT >= b.move.trail[0] && b.moveT <= b.move.trail[1]) { b.blade(); this.trailB.push(b.bladeB, b.bladeT); this.trailB.boost = b.move.red ? 0.9 : 0.5; }
    // afterimages during the dash
    if (p.state === 'dodge' && p.st < 0.24) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.04; p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.yaw; this.ghosts.snap(0.24, 0.16); } }
    // modes
    if (this.mode === 'fight' && p.hp <= 0) { this.mode = 'dead'; this.modeT = 0; this.record(false); }
    if (this.mode === 'dead' && this.modeT > 1.3 && this.modeT - dt <= 1.3) this.hud.show('death', true, this.deathTip());
    if (this.mode === 'fight' && b.state === 'dead') { this.hud.tutor('', '', '', ''); this.mode = 'win'; this.modeT = 0; this.eng.dip(0.25, 1.2); this.record(true); }
    if (this.bot && (this.mode === 'dead' || this.mode === 'win') && this.modeT > 0.5) { this.input.clearPresses(); this.reset(); this.setMode('fight'); }
    if (this.mode === 'win' && (p.aiAnim || p.fist) && !this.bot) {  // chiburi: once he is still, a calm raise, one sharp flick of the blade, then stillness
      const v = this.modeT - 0.5; if (v >= 0) { this.input.clearPresses(); if (p.state !== 'free') { p.setState('free'); p.move = null; } p.vel.set(0, 0, 0); const was = p.victoryT; p.victoryT = v; p.mocapPose();
        if (p.fist && was < 1.7 && v >= 1.7) this.bd?.eyes();
        if (!p.fist && was < 1.0 && v >= 1.0 && p.weapon) { this.sfx.play('swing1', 0.9); this.sfx.play('zap', 1); bladeWorld(p.weapon, this.bladeB, this.bladeT); const a = this.bladeB.clone(), e = this.bladeT.clone(); for (let i = 0; i < 3; i++) this.bolts.spawn(() => a, () => e, { life: 0.18, w: 0.03, jag: 0.3, branch: 0.6 }); }
      }
    } else if (this.mode !== 'win') p.victoryT = -1;
    if (this.mode === 'win' && this.modeT > 2.4 && this.modeT - dt <= 2.4) {
      const ORD = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH', 'SEVENTH', 'EIGHTH', 'NINTH', 'TENTH', 'ELEVENTH', 'TWELFTH', 'THIRTEENTH', 'FOURTEENTH', 'FIFTEENTH'];
      const next = FLOORS[this.floor + 1], last = !next;
      if (this.floor === 0) localStorage.setItem('nb_tut', '1');
      const line = this.floor === 0 ? 'the warden yields. the tower opens' : `${b.name.replace('THE ', 'the ').toLowerCase()} is still`;
      this.hud.setWin(this.floor === 0 ? "THE WARDEN'S BELL" : FLOORS[this.floor].id === "madara" ? "THE LAST BELL" : `THE ${ORD[this.floor - 1]} BELL`, last ? line + '. the tower is silent, for now' : line, last ? 'R  TO CLIMB AGAIN' : `J  ONWARD, TO ${next.name.replace('THE ', 'THE ')}`);
      const s = p.stats, m = Math.floor(this.fightTime / 60), sec = Math.floor(this.fightTime % 60);
      this.hud.show('win', true, `${m}:${String(sec).padStart(2, '0')} &nbsp;·&nbsp; ${s.deflects} deflects &nbsp;·&nbsp; ${s.perfect} perfect dodges &nbsp;·&nbsp; ${s.taken} hits taken`);
    }
  }
  takeMark(m: Mark) {
    m.apply(this.mods, this.player); this.owned.push(m.id); this.hud.setMarks(this.owned.map(id => MARKS.find(k => k.id === id)!.name));
    this.sfx.play('bell', 0.6); this.input.clearPresses(); this.setFloor(this.floor + 1); this.setMode('fight');
  }
  record(win: boolean) {
    const p = this.player, b = this.boss;
    this.results.push({ win, t: +this.fightTime.toFixed(1), bossHp: +(b.hp / b.maxHp).toFixed(2), phase: b.phase, hp: +(p.hp / p.maxHp).toFixed(2), ...p.stats });
  }
  deathTip() {
    const tips = ['A white glint can be deflected. Tap K as the strike lands, not before.', 'Red glint: no blade can stop it. Dash through, toward him or to the side.',
      'Dash at the very last moment to slow time, then cut: the Flash Counter.', 'Mashing K shortens your deflect window. One clean press.',
      'His second swing waits. Watch the oar, not the rhythm.', 'Too many free hits and he answers. Strike, then step out.', 'Deflect the last swing of a string and he reels.'];
    return tips[Math.floor(Math.random() * tips.length)];
  }
  /** The Boundless: fist impacts. Punch / kick sounds, a white-violet burst, then his technique's own beat. */
  bdHit(m: MoveDef, at: THREE.Vector3, sw: THREE.Vector3, heavy: boolean) {
    const kick = m.id === 'L3' || m.id === 'L4' || m.id === 'FC';
    this.sfx.play(kick ? 'kickHit' : heavy ? 'punchH' : 'punch');
    this.streaks.emit(at, sw, heavy ? 26 : 14, heavy ? 14 : 10, '#ffffff', { spread: 0.45, life: heavy ? 0.22 : 0.15 });
    this.sparks.emit(at, heavy ? 10 : 5, 2.2, '#c8b8ff', { size: 0.028, life: 0.4, grav: 2 });
    this.glints.spawn(() => at, '#e8e0ff', heavy ? 0.75 : 0.45, 0.07, DOT());
    this.bd!.hit(m, at, sw);
  }
  /** a thrown projectile (crescent, shark, dimension cut) reached the boss: a real hit with its own damage */
  waveHit(dmg: number, at: THREE.Vector3, posture = 10) {
    const b = this.boss; if (b.state === 'dead' || this.mode !== 'fight') return;
    const M = this.mods; b.takeHit({ id: 'WAVE', dmg: dmg * M.heavy, posture: posture * M.posture, weight: 'heavy', hitstop: 0.08, shake: 0.5 } as MoveDef, this.eng.simTime);
    this.player.stats.hits++; this.sparks.emit(at, 14, 5, '#ffffff', { size: 0.03, life: 0.35, grav: 2 }); this.sfx.play('hitH'); this.bossFlash = 1; this.eng.addShake?.(0.5);
  }
  contactPoint() { const p = this.player, b = this.boss; return p.pos.clone().lerp(b.pos, 0.6).setY(1.25); }
  playerHits(m: MoveDef, now: number) {
    const p = this.player, b = this.boss; p.hitThisMove = true;
    const M = this.mods;
    let dmg = (m.dmg ?? 8) * (m.id === 'FC' ? M.fc * M.light : m.weight === 'light' ? M.light : M.heavy);
    if (m.id === 'SEV') dmg = Math.max(dmg, b.maxHp * (0.15 + M.sev));
    if (m.id === 'SEV' && this.tut?.finale) dmg = b.hp;
    this.tut?.ev('hit', m.id); if (m.id === 'SEV') this.tut?.ev('sever');
    const res = b.takeHit({ ...m, dmg, posture: (m.posture ?? 0) * M.posture }, now);
    if (M.lifesteal) p.hp = Math.min(p.maxHp, p.hp + M.lifesteal);
    p.stats.hits++; p.focus = Math.min(p.maxFocus, p.focus + (m.weight === 'light' ? 2.5 : 5) * M.focusGain);
    const at = this.contactPoint(), tip = p.blade().clone();
    const hitAt = tip.distanceTo(at) < 1.2 ? tip.lerp(at, 0.5) : at;
    const heavy = m.weight !== 'light';
    const sw = this.pTipV.lengthSq() > 1 ? this.pTipV.clone().normalize() : this.axis.clone().cross(new THREE.Vector3(0, 1, 0));
    if (this.bd) { this.bdHit(m, hitAt, sw, heavy); }
    this.ub?.hit(m, hitAt); this.ad?.hit(m, hitAt); this.fl?.hit(m, hitAt); this.cap?.hit(m, hitAt); this.sh?.hit(m, hitAt);
    const cool = this.kit === 'hound' || !!this.bd;  // the Hound's hits are cold and sharp: white cut-flash, blue-white sparks, a crisp star
    this.streaks.emit(hitAt, sw, heavy ? 34 : 18, heavy ? 15 : 11, cool ? this.fxc.pale : '#ff8a3a', { spread: 0.35, life: heavy ? 0.26 : 0.18 });
    this.streaks.emit(hitAt, sw.clone().multiplyScalar(-0.4).addScaledVector(this.axis, 1), heavy ? 10 : 5, 6, cool ? this.fxc.glow : '#ff5a2a', { spread: 0.6, life: 0.16 });
    this.sparks.emit(hitAt, heavy ? 14 : 6, 2.5, cool ? '#bfe0ff' : '#ffb070', { size: 0.03, life: 0.5, grav: 3 });
    if (cool && !this.bd) { const L = heavy ? 1.3 : 0.9, a = hitAt.clone().addScaledVector(sw, -L), e = hitAt.clone().addScaledVector(sw, L); this.bolts.spawn(() => a, () => e, { life: heavy ? 0.1 : 0.07, w: heavy ? 0.05 : 0.035, jag: 0.01, branch: 0 }); this.glints.spawn(() => hitAt, '#ffffff', heavy ? 0.55 : 0.4, 0.06); }
    else this.glints.spawn(() => hitAt, '#ffc89a', heavy ? 0.7 : 0.45, 0.07, DOT());
    if (!this.bd) this.sfx.play(heavy ? 'hitH' : 'hit'); if (m.id === 'PALM') { this.sfx.play('stormHit'); this.palmBurst(hitAt.clone(), true); }
    if (m.id === 'FC' && this.kit === 'hound') { this.sfx.play('zap', 1.2); for (let i = 0; i < 5; i++) { const e = hitAt.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.6 + Math.random() * 0.9)); this.bolts.spawn(() => hitAt, () => e, { life: 0.1 + Math.random() * 0.06, w: 0.045, jag: 0.25, branch: 0.6 }); } this.palmLight.position.copy(hitAt); this.palmLight.intensity = 10; }
    if (m.id === 'CH' && this.kit === 'hound') { this.sfx.play('stormHit'); this.eng.dip(0.25, 0.14); for (let i = 0; i < 7; i++) { const e = hitAt.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.8 + Math.random() * 1.2)); this.bolts.spawn(() => hitAt, () => e, { life: 0.12 + Math.random() * 0.08, w: 0.06, jag: 0.25, branch: 0.7 }); } }
    this.eng.addHitstop(m.hitstop ?? 0.05); this.eng.addShake(m.shake ?? 0.2);
    this.eng.kick.addScaledVector(this.axis, heavy ? 0.12 : 0.05);
    this.bossFlash = Math.max(this.bossFlash, 1); b.push.addScaledVector(this.axis, heavy ? 1.6 : 0.6);
    if (m.id === 'SEV' && this.kit === 'hound') this.sevBurst(hitAt.clone(), sw.clone());
    if (m.id === 'SEV') { if (!this.bd) this.sfx.play('sever'); impactFrame(this.canvas, 45); this.eng.dip(0.15, 0.6); this.streaks.emit(hitAt, sw, 70, 20, '#ffffff', { spread: 0.25, life: 0.35, grav: 1 }); this.arena.ring(2); this.hud.judge(this.bd ? 'ERASED' : 'SEVERED', '#ffffff'); this.rings.spawn(b.pos.clone().setY(0.05), '#ff6a2a', 0.5, 7, 0.6); b.posture = 0; if (b.state === 'broken') { b.brokenT = 0; } }
    if (res === 'phase') this.eng.addHitstop(0.18);
    if (res === 'dead') { this.eng.addHitstop(0.3); impactFrame(this.canvas, 45); this.hud.judge('STILLED', '#ffffff'); }
    this.fovKick = Math.max(this.fovKick, heavy ? 1.6 : 0.6);
  }
  bossHits(m: MoveDef, now: number) {
    const p = this.player, b = this.boss;
    const r = p.defend(now, !!m.red, b);
    const tk = m.id + ':' + r; this.tally[tk] = (this.tally[tk] ?? 0) + 1;
    this.tut?.ev(r, m.red ? 'red' : '');
    if (r === 'evade') return;
    b.hitThisMove = true;
    if (r === 'perfect') {
      const M = this.mods; const rr = M.tollFlash && m.red;
      p.perfectDone = true; p.stats.perfect++; p.flashUntil = now + T.FLASH_WIN * (rr ? 2 : 1); p.focus = Math.min(p.maxFocus, p.focus + (10 + (rr ? 20 : 0)) * M.focusGain);
      this.bd?.deflect(true); this.eng.dip(0.22, 0.32); this.sfx.play('perfect'); this.sfx.duck(0.35, 0.8); const cool = this.kit === 'hound'; this.hud.judge('FLASH', cool ? this.fxc.pale : '#ffc48a', true);
      this.ghosts.snap(0.45, 0.24); this.rings.spawn(p.pos.clone().setY(1.0), cool ? this.fxc.glow : '#ffb36a', 0.3, 1.5, 0.18, this.axis.clone());
      if (cool) { const c = p.pos.clone().setY(1.1); for (let i = 0; i < 6; i++) { const a = c.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.35)), e = c.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.9 + Math.random() * 0.5)); this.bolts.spawn(() => a, () => e, { life: 0.12, w: 0.03, jag: 0.35, branch: 0.6 }); } this.palmLight.position.copy(c); this.palmLight.intensity = 9; }
      return;
    }
    if (r === 'deflect') {
      p.stats.deflects++; p.deflectOpen = -1; p.focus = Math.min(p.maxFocus, p.focus + 12 * this.mods.focusGain); p.hp = Math.min(p.maxHp, p.hp + this.mods.deflectHeal);
      p.setState('deflected'); p.anim.play('gs_blocked_impact', 0.03, 0.1);
      const at = p.blade().clone().lerp(b.blade().clone(), 0.2);
      if (this.bd) { this.bd.deflect(false); this.sfx.play('clang', 0.5); this.arena.ring(0.25); this.eng.addHitstop(0.09); this.eng.addShake(0.25); p.push.addScaledVector(this.axis, -0.6); const r2 = b.deflected({ ...m, posture: (m.posture ?? 10) * this.mods.posture }); if (r2 === 'recoil') this.eng.addHitstop(0.03); return; }
      const bd = this.bTipV.lengthSq() > 1 ? this.bTipV.clone().normalize() : this.axis.clone().negate();
      const up = new THREE.Vector3(0, 1, 0), side = bd.clone().cross(this.axis).normalize();
      this.streaks.emit(at, bd.clone().multiplyScalar(-0.3).add(up).addScaledVector(side, 0.8), 34, 16, '#ffd38a', { spread: 0.5, life: 0.3 });
      this.streaks.emit(at, bd.clone().multiplyScalar(-0.3).add(up).addScaledVector(side, -0.8), 34, 16, '#ffd38a', { spread: 0.5, life: 0.3 });
      this.sparks.emit(at, 16, 3, '#ffcf8a', { size: 0.03, life: 0.7, grav: 4 });
      this.glints.spawn(() => at, '#fff2d8', 0.9, 0.08, DOT());
      this.rings.spawn(at, '#ffe0b0', 0.1, 0.9, 0.12, this.axis.clone());
      this.sfx.play('clang'); this.arena.ring(0.25);
      this.eng.addHitstop(0.07); this.eng.addShake(0.3); this.eng.kick.addScaledVector(this.axis, -0.06);
      p.push.addScaledVector(this.axis, -1.2);
      const res = b.deflected({ ...m, posture: (m.posture ?? 10) * this.mods.posture });
      if (res === 'recoil') { this.eng.addHitstop(0.03); }
      return;
    }
    if (r === 'block') {
      if (this.bd) { this.bd.shell.hit(b.pos.clone().sub(p.pos).setY(0.2).normalize()); this.sfx.play('bdStill', 0.45); }
      p.stats.blocks++; const chip = (m.dmg ?? 15) * 0.15 * b.def.dmgMul * this.mods.blockCost; p.hp -= chip; p.focus -= (m.dmg ?? 15) * 1.1 * this.mods.blockCost;
      this.sfx.play('block'); this.streaks.emit(p.blade().clone(), new THREE.Vector3(0, 1, 0).addScaledVector(this.axis, -0.5), 12, 7, '#d08850', { spread: 0.8, life: 0.15 });
      this.eng.addHitstop(0.05); this.eng.addShake(0.25); p.push.addScaledVector(this.axis, -2.4);
      b.posture = Math.min(b.maxPosture, b.posture + (m.posture ?? 10) * 0.35);
      if (p.focus <= 0) { p.focus = 0; p.setState('hurt'); p.anim.play('gs_unblocked_impact', 0.04, 0); this.hud.judge('GUARD BROKEN', '#ff9a7a'); this.sfx.play('hurt'); p.push.addScaledVector(this.axis, -2); }
      else { p.setState('blockstun'); p.anim.play('gs_blocked_impact', 0.03, 0); }
      return;
    }
    // clean hit
    const dmg = params.get('god') ? 0 : (m.dmg ?? 15) * b.def.dmgMul;
    p.hp = Math.max(0, p.hp - dmg); p.stats.taken++;
    if (this.tut && !this.tut.done) p.hp = Math.max(p.hp, p.maxHp * 0.2);   // the lesson can hurt, never kill
    if (p.move) p.endMove(0.03);
    const big = dmg >= 26;
    p.setState(p.hp <= 0 ? 'dead' : big ? 'down' : 'hurt');
    p.anim.play(p.hp <= 0 ? 'ss_death_back' : 'gs_unblocked_impact', 0.04, 0);
    if (p.hp <= 0) { p.startMove({ id: 'death', clip: 'ss_death_back', warp: [[0, 0], [2.3, 2.3]], end: 2.3, rm: 0.6 }); this.sfx.play('death'); this.arena.ring(1.2); this.eng.dip(0.3, 0.8); }
    p.push.addScaledVector(this.axis, big ? -5 : -3);
    this.sparks.emit(p.pos.clone().setY(1.2), 26, 5, '#ff3a2a', { size: 0.04 });
    this.sfx.play('hurt'); this.sfx.play('hitH', 0.7);
    this.eng.addHitstop(m.hitstop ?? 0.07); this.eng.addShake((m.shake ?? 0.4) + 0.2); this.playerFlash = 1;
  }
  /** mocap off hand: the takes were shot with a shield, so place the empty hand by IK in the chest's frame */
  bolts!: Bolts; palmLight!: THREE.PointLight; palmHist: THREE.Vector3[] = []; palmWhiff = false; palmGhostT = 0;
  /** Stormpalm, readable in three beats: lightning gathers on the off-hand (0-0.3s), he blinks forward trailing arcs, then the palm detonates */
  palmFx(dt: number) {
    const p = this.player, on = p.move?.id === 'PALM' && p.state === 'move', t = p.moveT;
    const hand = p.model.bones.get('hand_l'), fore = p.model.bones.get('lowerarm_l'), V = () => new THREE.Vector3();
    if (!on || !hand) { this.palmLight.intensity *= Math.exp(-dt * 14); this.palmHist.length = 0; this.palmWhiff = false; return; }
    const hp = hand.getWorldPosition(V()); const at = () => hand.getWorldPosition(V());
    const charge = THREE.MathUtils.clamp(t / 0.3, 0, 1);
    this.palmLight.position.copy(hp); this.palmLight.intensity = (2 + charge * 9) * (0.7 + 0.3 * Math.random()) * (t < 0.42 ? 1 : Math.max(0, 1 - (t - 0.42) * 5));
    if (t < 0.42) {
      this.zap(dt, 10 + charge * 14, 0.6 + charge * 0.6);
      const n = 1 + Math.floor(charge * 2.5 + Math.random());  // crackle: short arcs leaping off the hand, longer as it charges
      for (let i = 0; i < n; i++) { const r = 0.12 + charge * 0.38 * Math.random(); const off = V().randomDirection().multiplyScalar(r); this.bolts.spawn(at, () => at().add(off), { life: 0.05 + Math.random() * 0.04, w: 0.025 + charge * 0.02, jag: 0.35, branch: 0.6 }); }
      if (fore && Math.random() < 0.5) this.bolts.spawn(() => fore.getWorldPosition(V()), at, { life: 0.06, w: 0.02, jag: 0.3, branch: 0.3 });
      if (Math.random() < 0.6) this.glints.spawn(at, this.fxc.pale, 0.25 + charge * 0.55, 0.07, DOT());
      if (charge > 0.5 && Math.random() < 0.25) { const g = p.pos.clone().add(V().set((Math.random() - 0.5) * 1.4, 0.02, (Math.random() - 0.5) * 1.4)); this.bolts.spawn(at, () => g, { life: 0.06, w: 0.03, jag: 0.3, branch: 0.5 }); }  // grounding arcs
    }
    this.palmHist.push(hp.clone()); if (this.palmHist.length > 8) this.palmHist.shift();
    if (t > 0.19 && t < 0.36) {  // the blink: afterimages + an arc trailing from where the hand was
      this.palmGhostT -= dt; if (this.palmGhostT <= 0) { this.palmGhostT = 0.05; this.ghosts.snap(0.2, 0.12); }
      const old = this.palmHist[0].clone(); this.bolts.spawn(() => old, at, { life: 0.08, w: 0.05, jag: 0.12, branch: 0.4 });
      if (t - dt <= 0.2) { this.rings.spawn(p.pos.clone().setY(0.05), this.fxc.glow, 0.3, 2.2, 0.25); this.fovKick = Math.max(this.fovKick, 4); }
    }
    if (t >= 0.38 && t - dt < 0.38 && !this.palmWhiff) { this.palmWhiff = true; this.palmBurst(hp, false); }  // missed: still discharges forward
  }
  bladeB = new THREE.Vector3(); bladeT = new THREE.Vector3(); tipHist: THREE.Vector3[] = []; zapT = 0;
  zap(dt: number, rate: number, k = 1) { this.zapT -= dt; if (this.zapT <= 0) { this.zapT = (0.5 + Math.random()) / rate; this.sfx.play('zap', k); } }
  /** held heavy: the blade fills with lightning while he coils, and the release drags an arc behind the edge */
  chargeFx(dt: number) {
    const p = this.player, w = p.weapon; if (!w) return; const V = () => new THREE.Vector3();
    const charging = p.state === 'charge', releasing = p.state === 'move' && p.move?.id === 'CH';
    if (!charging && !releasing) { this.tipHist.length = 0; return; }
    p.model.root.updateMatrixWorld(true); bladeWorld(w, this.bladeB, this.bladeT);
    const B = this.bladeB.clone(), Tp = this.bladeT.clone(); const along = (f: number) => B.clone().lerp(Tp, f);
    if (charging) {
      const k = THREE.MathUtils.clamp(p.chargeT / T.CHARGE_MAX, 0, 1); this.zap(dt, 5 + k * 14, 0.4 + k * 0.7);
      const n = (Math.random() < 0.4 + k * 0.6 ? 1 : 0) + (k > 0.6 ? 1 : 0);
      for (let i = 0; i < n; i++) { const f0 = 0.15 + Math.random() * 0.5, f1 = Math.min(1, f0 + 0.25 + Math.random() * 0.4); const a = along(f0), b = along(f1); this.bolts.spawn(() => a, () => b, { life: 0.05 + Math.random() * 0.04, w: 0.018 + k * 0.022, jag: 0.5, branch: 0.4 + k * 0.4 }); }
      if (k > 0.35 && Math.random() < k * 0.35) { const a = along(0.4 + Math.random() * 0.6); const e = a.clone().add(V().randomDirection().multiplyScalar(0.2 + k * 0.4)); this.bolts.spawn(() => a, () => e, { life: 0.05, w: 0.02, jag: 0.4, branch: 0.5 }); }
      if (k > 0.5 && Math.random() < 0.15) this.sparks.emit(p.pos.clone().setY(0.05), 3, 1.5, this.fxc.mid, { size: 0.025, life: 0.25, grav: -2 });
      this.palmLight.position.copy(along(0.6)); this.palmLight.intensity = Math.max(this.palmLight.intensity, (1 + k * 5) * (0.7 + 0.3 * Math.random()));
    }
    this.tipHist.push(Tp.clone()); if (this.tipHist.length > 6) this.tipHist.shift();
    if (releasing && p.move!.trail && p.moveT >= p.move!.trail[0] - 0.05 && p.moveT <= p.move!.trail[1] + 0.05 && this.tipHist.length > 2) {  // the edge drags lightning through the swing
      const h = this.tipHist, n = h.length; const a = h[n - 2].clone(), b = h[n - 1].clone();  // one short link per frame: the chain traces the arc
      if (a.distanceTo(b) < 1.2) this.bolts.spawn(() => a, () => b, { life: 0.14, w: 0.045, jag: 0.18, branch: 0.6 });
    }
  }
  /** a staff is attached to the right hand only: run its shaft through both hands whenever they are close enough to be holding it */
  staffAim(b: Boss) {
    const o = b.weapon!.obj, ud = o.userData as { q0?: THREE.Quaternion };
    if (!ud.q0) ud.q0 = o.quaternion.clone(); o.quaternion.copy(ud.q0); o.updateMatrixWorld(true);
    const hr = b.model.bones.get('hand_r')!.getWorldPosition(new THREE.Vector3()), hl = b.model.bones.get('hand_l')!.getWorldPosition(new THREE.Vector3());
    const d = hl.sub(hr), len = d.length(), w = THREE.MathUtils.clamp((0.95 - len) / 0.3, 0, 1);
    const q = o.getWorldQuaternion(new THREE.Quaternion()), a = new THREE.Vector3(0, 1, 0).applyQuaternion(q); d.normalize(); if (a.dot(d) < 0) d.negate();
    // one hand on it (hands apart): stand it upright like a walking stick instead of leaving it at the two-hand grip's angle
    const up = new THREE.Vector3(0, a.y >= 0 ? 1 : -1, 0).lerp(b.forward.clone().multiplyScalar(a.y >= 0 ? 0.12 : -0.12), 0.5).normalize();
    const ud2 = o.userData as { rest?: number }; const restWant = b.def.staffUp && (b.state !== 'attack' || !b.move?.clip?.includes('staff')) ? 1 : 0;
    ud2.rest = (ud2.rest ?? restWant) + (restWant - (ud2.rest ?? restWant)) * 0.12; const ww = b.def.staffUp ? 1 - ud2.rest : w;
    const tgt = up.lerp(d, ww).normalize();
    const dq = new THREE.Quaternion().setFromUnitVectors(a, tgt);
    setWorldQuat(o as any, dq.multiply(q)); o.updateMatrixWorld(true);
  }
  idlePelvis = 0; idleTwist = -0.9; spin: { th0: number; extra: number; done: number; unwind?: number } | null = null;
  private chestYaw(p: Player) { const B = p.model.bones, a = B.get('upperarm_l')!.getWorldPosition(new THREE.Vector3()), b = B.get('upperarm_r')!.getWorldPosition(new THREE.Vector3()); return Math.atan2(b.z - a.z, -(b.x - a.x)) - p.model.root.rotation.y; }
  private pelvisYaw(p: Player) { const q = p.model.bones.get('pelvis')!.getWorldQuaternion(new THREE.Quaternion()); const r = p.model.root.getWorldQuaternion(new THREE.Quaternion()).invert(); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(r.multiply(q)); return Math.atan2(f.x, f.z); }
  /** held-heavy spin: the AI take only turns ~110 deg, wobbles, and ends with the hips reversed (so any blend back to idle whips the long way round).
   *  Lock the hips' heading instead: one clean eased full turn through the swing, then settle onto the idle heading, held through the fade-out. */
  /** The Boundless doesn't walk into a fight: he glides, hands in his pockets, leaning into the way he moves, a hand's width above the floor */
  glideK = 0; glideLean = new THREE.Vector2(); handK = 1; handL = 1; rippleT = 0;
  glide(p: Player, dt: number) {
    const r = p.model.root; r.rotation.order = 'YXZ';
    const free = !p.move && (p.state === 'free' || p.state === 'guard' || p.state === 'blockstun' || p.state === 'deflected' || p.state === 'charge') && p.victoryT < 0 || (p.victoryT >= 0 && p.victoryT < 0.6);
    const s0 = Math.sin(p.yaw), c0 = Math.cos(p.yaw), fz = p.vel.x * s0 + p.vel.z * c0, fx = p.vel.x * c0 - p.vel.z * s0, sp = Math.hypot(fx, fz);
    const mv = free && p.state === 'free' ? THREE.MathUtils.clamp(sp / 3.5, 0, 1) : 0;
    this.glideK += (mv - this.glideK) * Math.min(1, dt * 6);
    const tl = new THREE.Vector2(free ? THREE.MathUtils.clamp(fz / 4.5, -1, 1) * 0.16 : 0, free ? THREE.MathUtils.clamp(-fx / 4.5, -1, 1) * 0.13 : 0);
    this.glideLean.lerp(tl, Math.min(1, dt * 5));
    r.rotation.x = this.glideLean.x; r.rotation.z = this.glideLean.y;
    const t = this.eng.simTime; r.position.y += this.glideK * (0.16 + Math.sin(t * 3.1) * 0.025) + (free ? Math.sin(t * 1.4) * 0.006 : 0);
    // hands tucked away in the pockets whenever they aren't needed
    const guardish = p.state === 'guard' || p.state === 'blockstun' || p.state === 'deflected';
    const want = free && !guardish && p.state !== 'charge' && !(p.victoryT >= 0.6) ? 0 : 1;
    this.handK += (want - this.handK) * Math.min(1, dt * (want ? 30 : 12));
    this.handL += ((guardish ? 0 : want) - this.handL) * Math.min(1, dt * 20);
    pocketHands(p.model, this.handL, this.handK);
    // a faint ripple left in the air beneath him as he glides
    if (this.glideK > 0.3) { this.rippleT -= dt; if (this.rippleT <= 0) { this.rippleT = 0.22; this.rings.spawn(p.pos.clone().setY(0.04), '#7fa8ff', 0.15, 0.9, 0.35, new THREE.Vector3(0, 1, 0)); } }
  }
  spinLock(p: Player) {
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    p.model.root.updateMatrixWorld(true); const th = this.pelvisYaw(p);
    const inCH = p.state === 'move' && p.move?.id === 'CH';
    if (!inCH && !this.spin) { if (p.state === 'free' && p.anim.oneShotWeight < 0.01 && Math.hypot(p.vel.x, p.vel.z) < 0.3) { this.idlePelvis = th; this.idleTwist = wrap(this.chestYaw(p) - th); } return; }
    if (inCH && (!this.spin || this.spin.done >= 0)) this.spin = { th0: th, extra: 0, done: -1 };
    const S = this.spin!; let target: number;
    if (inCH) {
      const m = p.move!, h = m.active![0] + 0.02, t0 = h * 0.3, t1 = h + 0.16, u = THREE.MathUtils.clamp((p.moveT - t0) / (t1 - t0), 0, 1), e = u * u * (3 - 2 * u);
      // one forward sweep from the coil (wound round behind) to the idle heading: never an unwind
      const fwd = ((this.idlePelvis - S.th0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) + (+(params.get('spinFull') ?? 0)) * Math.PI * 2;
      target = S.th0 + fwd * e;
      // the take's upper body stays wound ~110 deg past the hips after the cut: unwind it onto the idle twist through the recovery, so the fade-out has nothing left to whip
      const r = THREE.MathUtils.clamp((p.moveT - t1) / Math.max(0.05, (m.end - t1) * 0.7), 0, 1); S.unwind = r * r * (3 - 2 * r);
    } else { target = this.idlePelvis; if (S.done < 0) S.done = 0; S.done += 1; if (p.anim.oneShotWeight < 0.01 || S.done > 40) { this.spin = null; return; } }
    const want = target - th; const ex = S.extra + wrap(want - S.extra);  // continuous: nearest equivalent to last frame's correction
    S.extra = ex; p.model.root.rotation.y += S.extra; p.model.root.updateMatrixWorld(true);
    const uw = inCH ? S.unwind ?? 0 : 1;
    if (uw > 0) {
      const B = p.model.bones, d = wrap(this.idleTwist - wrap(this.chestYaw(p) - this.pelvisYaw(p))) * uw, up = new THREE.Vector3(0, 1, 0);
      for (const n of ['spine_01', 'spine_02', 'spine_03']) { rotWorld(B.get(n)!, up, d / 3); }
      p.model.root.updateMatrixWorld(true);
    }
  }
  sevDim: HTMLDivElement | null = null; sevHit = false; camLift = 0;
  /** Sever: the world dims to the edges while the blade fills with lightning, then one huge cut */
  sevFx(dt: number) {
    const p = this.player, on = p.state === 'move' && p.move?.id === 'SEV', t = p.moveT, a0 = p.move?.active?.[0] ?? 0.46;
    if (!this.sevDim) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;background:radial-gradient(ellipse at 50% 50%, rgba(4,8,22,0.45) 18%, rgba(1,2,8,0.97) 75%)'; document.body.appendChild(d); this.sevDim = d; }
    let dim = 0;
    if (on) {
      if (t < a0) { dim = Math.min(1, t / a0) * 0.85; if (t < 0.05) this.sevHit = false; this.zap(dt, 8 + 16 * t / a0, 0.5 + t / a0);
        const w = p.weapon; if (w) { bladeWorld(w, this.bladeB, this.bladeT); const k = t / a0; const B = this.bladeB.clone(), Tp = this.bladeT.clone();
          for (let i = 0; i < 1 + (k > 0.5 ? 1 : 0); i++) { const f0 = Math.random() * 0.5, a = B.clone().lerp(Tp, f0), b = B.clone().lerp(Tp, Math.min(1, f0 + 0.3 + Math.random() * 0.5)); this.bolts.spawn(() => a, () => b, { life: 0.06, w: 0.02 + k * 0.03, jag: 0.45, branch: 0.6 }); }
          this.palmLight.position.copy(B.lerp(Tp, 0.6)); this.palmLight.intensity = Math.max(this.palmLight.intensity, 2 + k * 8); } }
      else dim = this.sevHit ? Math.max(0, 0.85 - (t - a0) * 3) : Math.max(0, 0.85 - (t - a0) * 6);
    }
    const cur = +(this.sevDim.style.opacity || 0); this.sevDim.style.opacity = String(on ? dim : Math.max(0, cur - dt * 4));
  }
  sevBurst(at: THREE.Vector3, sw: THREE.Vector3) {
    this.sevHit = true; const V = () => new THREE.Vector3();
    const L = 3.2, a = at.clone().addScaledVector(sw, -L), e = at.clone().addScaledVector(sw, L);
    this.bolts.spawn(() => a, () => e, { life: 0.22, w: 0.09, jag: 0.012, branch: 0 });            // the cut: one long white line through him
    this.bolts.spawn(() => a, () => e, { life: 0.16, w: 0.04, jag: 0.06, branch: 0.5 });
    for (let i = 0; i < 14; i++) { const end = at.clone().add(V().randomDirection().multiplyScalar(1.2 + Math.random() * 2.2)); this.bolts.spawn(() => at, () => end, { life: 0.15 + Math.random() * 0.15, w: 0.06, jag: 0.25, branch: 0.7 }); }
    this.palmLight.position.copy(at); this.palmLight.intensity = 18; this.fovKick = Math.max(this.fovKick, 6);
  }
  chargedBurst() {
    const p = this.player, w = p.weapon!; bladeWorld(w, this.bladeB, this.bladeT); const tip = this.bladeT.clone(), mid = this.bladeB.clone().lerp(tip, 0.5);
    this.glints.spawn(() => tip, this.fxc.white, 0.5, 0.18, DOT()); this.rings.spawn(p.pos.clone().setY(0.05), this.fxc.glow, 0.3, 1.8, 0.3);
    for (let i = 0; i < 6; i++) { const e = mid.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.5 + Math.random() * 0.6)); this.bolts.spawn(() => mid, () => e, { life: 0.1, w: 0.035, jag: 0.35, branch: 0.6 }); }
    this.palmLight.position.copy(mid); this.palmLight.intensity = 10;
  }
  palmBurst(at: THREE.Vector3, hit: boolean) {
    const p = this.player, V = () => new THREE.Vector3(); this.palmWhiff = true;
    const fwd = V().set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    const n = hit ? 12 : 6;
    for (let i = 0; i < n; i++) {  // discharge: arcs thrown out through and past the target, biased forward
      const d = V().randomDirection().multiplyScalar(0.6).add(fwd).normalize(); const L = (hit ? 1.4 : 0.9) + Math.random() * (hit ? 1.8 : 1.0); const end = at.clone().addScaledVector(d, L);
      this.bolts.spawn(() => at, () => end, { life: 0.1 + Math.random() * 0.1, w: hit ? 0.07 : 0.05, jag: 0.25, branch: 0.7 });
    }
    this.glints.spawn(() => at, this.fxc.white, hit ? 0.6 : 0.4, 0.07, DOT());
    this.streaks.emit(at, fwd, hit ? 50 : 20, hit ? 16 : 10, this.fxc.mid, { spread: 0.7, life: 0.25 });
    this.palmLight.position.copy(at); this.palmLight.intensity = hit ? 14 : 8;
    if (hit) { impactFrame(this.canvas, 40); this.rings.spawn(this.boss.pos.clone().setY(0.05), this.fxc.glow, 0.4, 4.5, 0.4); this.fovKick = Math.max(this.fovKick, 7); this.bossFlash = 1.4; }
  }
  offHandIK(w: number, g: string) {
    if (w <= 0) return;
    const B = this.rig.B, s = this.rig.scale, V = () => new THREE.Vector3();
    const chest = B.spine_03.getWorldPosition(V()), up = B.neck_01.getWorldPosition(V()).sub(B.spine_01.getWorldPosition(V())).normalize();
    const right = B.upperarm_r.getWorldPosition(V()).sub(B.upperarm_l.getWorldPosition(V())); right.addScaledVector(up, -right.dot(up)).normalize();
    const fwd = V().crossVectors(up, right);
    const G: Record<string, { p: number[]; F: number[]; P: number[]; pole: number[] }> = {   // p: [right, up, fwd] from chest. F fingers, P palm (same frame)
      seal: { p: [-0.05, 0.02, 0.30], F: [0.1, 1, 0.35], P: [1, 0, 0], pole: [-0.6, -0.7, -0.1] },
      low: { p: [-0.20, -0.28, 0.20], F: [0, -0.3, 1], P: [1, 0, 0], pole: [-0.6, -0.5, -0.4] },
      back: { p: [-0.30, -0.40, -0.18], F: [0, -0.6, -1], P: [1, 0, 0], pole: [-0.5, 0.2, 0.6] },
      high: { p: [-0.10, 0.18, 0.36], F: [0.2, 1, 0.1], P: [1, 0, 0.3], pole: [-0.7, -0.5, -0.1] },
    };
    const k = G[g] ?? G.seal; const fr = (a: number[]) => V().addScaledVector(right, a[0]).addScaledVector(up, a[1]).addScaledVector(fwd, a[2]);
    const hand0 = B.hand_l.getWorldPosition(V());
    const tgt = chest.clone().add(fr(k.p).multiplyScalar(s)); hand0.lerp(tgt, w);
    twoBone(B.upperarm_l, B.lowerarm_l, B.hand_l, hand0, chest.clone().add(fr(k.pole)));
    (this.rig as any).orientHand(B.hand_l, fr(k.F).normalize(), fr(k.P).normalize(), w);
  }
  fill?: THREE.DirectionalLight; holeL?: THREE.Vector3;
  render(alpha: number, dt: number) {
    const p = this.player, b = this.boss, cam = this.eng.camera;
    if (this.fill) { this.fill.position.copy(cam.position).add(_fillUp); this.fill.target.position.copy(p.model.root.position).setY(1); }
    p.applyVisual(alpha); b.applyVisual(alpha);
    p.model.root.updateMatrixWorld(true); b.model.root.updateMatrixWorld(true);
    if (b.def.weapon === 'staff' && b.weapon) this.staffAim(b);
    b.model.root.visible = !b.hidden; const bf = this.bfists.get(b); if (bf) { for (const f of bf) f.apply(); b.model.root.updateMatrixWorld(true); }
    this.bfx.update(dt, this.eng.simTime); this.stretchLimbs(b);
    if (b.def.aura && b.phase >= 2 && b.state !== 'dead' && !b.hidden && dt > 0) {  // second breath: energy streams up off the body
      const n = Math.random() < dt * 70 ? 2 : 0; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.3;
        this.sparks.emit(b.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.1 + Math.random() * 1.6, Math.sin(a) * r)), 1, 2.4, b.def.aura, { dir: new THREE.Vector3(0, 1, 0), spread: 0.3, size: 0.03 + Math.random() * 0.03, life: 0.5, grav: -3 }); }
      if (Math.random() < dt * 6) this.streaks.emit(b.pos.clone().setY(0.2), new THREE.Vector3(0, 1, 0), 3, 7, b.def.aura, { spread: 0.25, life: 0.3 });
    }
    const AN: Record<string, any> = this.hero.oneHand ? { ...BA, ...HB } : BA;
    const loco: boolean = !this.lab && !p.noRig && !p.rigWant && !!AN.CARRY && !p.move && !['hurt', 'down', 'dead'].includes(p.state as string);
    if (AN.CARRY && HB.NRUN_K) {
      const s0 = Math.sin(p.yaw), c0 = Math.cos(p.yaw); const fz = p.vel.x * s0 + p.vel.z * c0, fx = p.vel.x * c0 - p.vel.z * s0;
      const kr = THREE.MathUtils.clamp((fz - 2.0) / 2.6, 0, 1) * (Math.abs(fx) < fz ? 1 : 0.3); this.runK += (kr - this.runK) * Math.min(1, dt * 8);
      const ks = THREE.MathUtils.clamp((Math.abs(fx) - 1.2) / 2.0, 0, 1) * (1 - kr); this.sideK += (ks - this.sideK) * Math.min(1, dt * 8);
      const side = fx > 0 ? HB.SIDE_R : HB.SIDE_L; const base: any = {}; mixKey(base, HB.CARRY_K, side, this.sideK);
      for (const k of AN.CARRY.keys) mixKey(k, base, HB.NRUN_K, this.runK);
    }
    if (p.aiAnim) this.spinLock(p);
    if (p.fist) this.glide(p, dt);
    if (p.kick && this.hero.id === 'admiral') { // hands live in his pockets; they come out to fight, guard or call the light
      const st = p.state, out = st === 'move' || st === 'charge' || st === 'dodge' || p.victoryT >= 0, guard = st === 'guard' || st === 'blockstun' || st === 'deflected';
      this.handK += ((out || guard ? 1 : 0) - this.handK) * Math.min(1, dt * 18); this.handL += ((out ? 1 : 0) - this.handL) * Math.min(1, dt * 18);
      pocketHands(p.model, this.handL, this.handK); }
    if (p.state === 'move' && p.move?.id === 'SEV' && this.kit === 'hound') {  // the AI leap goes 4 m up: flatten it so the camera keeps him
      const pv = p.model.bones.get('pelvis'); if (pv && pv.parent) { p.model.root.updateMatrixWorld(true); const w = pv.getWorldPosition(new THREE.Vector3()); const base = p.model.root.position.y + 0.63;
        if (w.y > base) { w.y = base + (w.y - base) * 0.45; pv.parent.worldToLocal(w); pv.position.copy(w); p.model.root.updateMatrixWorld(true); } }
    }
    if (this.offArm) { const o = this.offArm; if (o.fresh) { o.bones.forEach((b, i) => o.cache[i].copy(b.quaternion)); o.handR.copy(this.rig.B.hand_r.quaternion); o.fresh = false; }
      o.bones.forEach((b, i) => b.quaternion.copy(o.cache[i])); this.rig.B.hand_r.quaternion.copy(o.handR); p.model.root.updateMatrixWorld(true);
      const mv = p.state === 'move' || !!this.lab;
      { // blade carry: the takes hold a sword+shield blade upright at rest. Steer the wrist so the blade points where a ninja carries it
        const lw = this.lab ? 0 : (1 - p.anim.oneShotWeight) * +(params.get('carryW') ?? 1);
        if (lw > 0.01) {
          const B = this.rig.B, V = () => new THREE.Vector3(); p.model.root.updateMatrixWorld(true);
          const up = V().set(0, 1, 0), fwd = V().set(Math.sin(p.yaw), 0, Math.cos(p.yaw)), right = V().crossVectors(fwd, up).normalize();
          const sp = p.vel.dot(fwd), run = THREE.MathUtils.clamp((sp - 2.5) / 2.5, 0, 1);
          const ready = V().addScaledVector(fwd, 0.72).addScaledVector(right, 0.42).addScaledVector(up, -0.5).normalize();   // low ready, tip forward and out
          const trail = V().addScaledVector(fwd, -0.75).addScaledVector(right, 0.25).addScaledVector(up, -0.55).normalize(); // running: blade trails behind
          const want = ready.lerp(trail, run).normalize();
          const cur = V().set(0, 1, 0).transformDirection(this.player.weapon!.obj.matrixWorld).normalize();
          const dq = new THREE.Quaternion().setFromUnitVectors(cur, want); const id = new THREE.Quaternion();
          const hq = B.hand_r.getWorldQuaternion(new THREE.Quaternion()); setWorldQuat(B.hand_r, id.slerp(dq, lw).multiply(hq));
        }
      } this.offHandIK(o.w * (p.aiAnim ? (mv ? 0 : 0.9 * THREE.MathUtils.clamp((Math.hypot(p.vel.x, p.vel.z) - 0.4) / 1.2, 0, 1)) : (mv ? 1 : 0.9)), mv ? (params.get('guard') ?? 'low') : (params.get('guardL') ?? params.get('guard') ?? 'low'));
    }
    if (p.state === 'charge' && this.kit === 'hound') {  // coil: chest back up and eyes on the target, so it reads as a wind-up and not a bow
      const B = this.rig.B, V = () => new THREE.Vector3(); const k = Math.min(1, p.st / 0.15);
      const fwd = V().set(Math.sin(p.yaw), 0, Math.cos(p.yaw)), right = V().crossVectors(fwd, V().set(0, 1, 0)).normalize();
      rotWorld(B.spine_02, right, -0.3 * k); p.model.root.updateMatrixWorld(true);
      { const hd = B.Head, nk = B.neck_01; const hu = hd.getWorldPosition(V()).sub(nk.getWorldPosition(V())).normalize();  // head 'up' = neck->head
        const toB = this.boss.pos.clone().sub(p.pos).setY(0).normalize(); const want = V().set(0, 1, 0).addScaledVector(toB, 0.25).normalize();
        const dq = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(hu, want), 0.75 * k);
        setWorldQuat(nk, dq.multiply(nk.getWorldQuaternion(new THREE.Quaternion()))); }
      p.model.root.updateMatrixWorld(true);
    }
    this.cap?.pose();
    if (this.fist) { this.fist.apply(); this.fist2?.apply(); p.model.root.updateMatrixWorld(true); }
    if (this.holeL && this.player.weapon) { // supporting hand stays ON the handle whenever the animation keeps it near (it lets go on purpose when far)
      const h = p.model, hl = h.bones.get('hand_l')!, w = this.player.weapon.obj, hole = hl.localToWorld(this.holeL.clone());
      const o = w.localToWorld(new THREE.Vector3()), ax = w.localToWorld(new THREE.Vector3(0, 1, 0)).sub(o).normalize();
      const t = THREE.MathUtils.clamp(hole.clone().sub(o).dot(ax), -0.5, -0.02), d = o.clone().addScaledVector(ax, t).sub(hole);
      const k = 1 - THREE.MathUtils.smoothstep(d.length(), 0.12, 0.22);
      if (k > 0.01) { const q = hl.getWorldQuaternion(new THREE.Quaternion()), el = h.bones.get('lowerarm_l')!.getWorldPosition(new THREE.Vector3());
        twoBone(h.bones.get('upperarm_l')!, h.bones.get('lowerarm_l')!, hl, hl.getWorldPosition(new THREE.Vector3()).addScaledVector(d, k), el.addScaledVector(d, k));
        setWorldQuat(hl, q); h.root.updateMatrixWorld(true); }
    }
    const rov = (window as any).__rigOv as { id: string; t: number } | null;
    if (this.lab) { (window as any).__camRel = (window as any).__labCam ?? [[2.2, 1.5, 2.8, 1.0], [3.4, 1.3, 0.2, 1.0], [0.9, 1.8, -3.4, 1.1], [-2.4, 1.5, 2.4, 1.0]][this.lab.cam]; }
    const rw: { id: string; t: number } | null = rov ?? p.rigWant ?? (loco ? { id: 'CARRY', t: (this.carryT += dt) } : null); if (p.rigWant) this.carryT = 0;
    if (rw && AN[rw.id]) {
      if (this.rig.anim !== AN[rw.id] || this.rig.fading) { this.rig.play(AN[rw.id]); this.rigTrailT = -1; this.rigTrailId = rw.id; }
      this.rig.apply(dt, rw.t);
      // trail straight from the authored path, sampled at 240 Hz between frames
      const m = p.move;
      if (m?.blade === rw.id && m.trail) {
        const from = Math.max(this.rigTrailT < 0 ? m.trail[0] : this.rigTrailT, m.trail[0]), to = Math.min(rw.t, m.trail[1]);
        const bb = new THREE.Vector3(), tt = new THREE.Vector3();
        for (let t = from; t <= to; t += 1 / 240) if (this.rig.bladeAt(t, bb, tt)) this.trailP.push(bb, tt, (rw.t - t) * 0.6);
        this.rigTrailT = Math.max(this.rigTrailT, to + 1e-4);
      }
    } else { if (this.rig.active && !this.rig.fading) this.rig.stop(0.1); this.rig.apply(dt); }
    if (this.lab) { p.model.root.updateMatrixWorld(true); p.blade(); this.trailP.push(p.bladeB, p.bladeT); }
    { // boss body language: load on the wind-up, whip through the strike, recoil when deflected, collapse when broken
      const heavy = b.def.weapon !== 'nodachi', m = b.move; let w: PoseWant = { twist: 0, lean: 0, drop: 0, armDown: 0, headDown: 0 }, rate = 5;
      const sm = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
      if (b.state === 'broken') { w = { twist: 8, lean: 36, drop: 0.2, armDown: 30, headDown: 22 }; rate = 9; }
      else if (b.state === 'stagger') { w = { twist: -14, lean: -16, drop: 0.05, armDown: -10, headDown: -8 }; rate = 22; }
      else if (m?.active && b.state === 'attack') {
        const t = b.moveT, a0 = m.active[0], a1 = m.active[1];
        if (t < a0) { const k = sm(t / a0); w = { twist: (heavy ? 34 : 26) * k, lean: (heavy ? -9 : -4) * k, drop: (heavy ? 0.13 : 0.09) * k, armDown: 0, headDown: 4 * k }; rate = 16; }
        else if (t <= a1 + 0.08) { w = { twist: heavy ? -30 : -26, lean: heavy ? 20 : 14, drop: heavy ? 0.1 : 0.06, armDown: 0, headDown: 6 }; rate = heavy ? 26 : 38; }
        else rate = heavy ? 3.5 : 6;
      }
      if (b.def.loco && b.state === 'attack') { const k = 0.35; w = { twist: w.twist * k, lean: w.lean * k, drop: w.drop * k, armDown: w.armDown * k, headDown: w.headDown * k }; }  // own takes already commit the body: only a touch of extra load
      this.bpose(b).apply(dt, w, rate); this.bpose(b).leanCap(+(params.get('leanSoft') ?? 45), +(params.get('leanKeep') ?? 0.3));
    }
    p.model.spring?.update(dt); b.model.spring?.update(dt);
    { const pt = p.blade(), bt = b.blade(); if (dt > 0) { this.pTipV.lerp(pt.clone().sub(this.pTip).divideScalar(dt), 0.6); this.bTipV.lerp(bt.clone().sub(this.bTip).divideScalar(dt), 0.6); } this.pTip.copy(pt); this.bTip.copy(bt); }
    this.streaks.update(dt);
    this.bd?.update(dt); this.ub?.update(dt); this.ad?.update(dt); this.fl?.update(dt); this.cap?.update(dt); this.sh?.update(dt); this.sk?.update(dt); this.palmFx(dt); if (this.kit === 'hound') { this.chargeFx(dt); this.sevFx(dt);
      if (p.state === 'move' && p.move?.id === 'FC' && p.moveT < (p.move.active?.[1] ?? 0.2)) { this.palmGhostT -= dt; if (this.palmGhostT <= 0) { this.palmGhostT = 0.035; this.ghosts.snap(0.2, 0.14); } }  // flash counter: he blinks in
    }
    this.tut?.update(dt);
    // camera: behind the player on the lock axis, slight right shoulder, looking past the player to the boss
    const pp = p.model.root.position, bp = b.model.root.position;
    const wantYaw = Math.atan2(bp.x - pp.x, bp.z - pp.z); let d = wantYaw - this.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    const dist = pp.distanceTo(bp); const rate = dist < 1.6 ? 2 : 7;
    this.camYaw += d * Math.min(1, dt * rate);
    const f = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)), right = new THREE.Vector3(-f.z, 0, f.x);
    // close quarters: pull back, up and wider to the side so both bodies and both blades stay readable
    const close = Math.max(0, 3.2 - dist) / 3.2;
    const big = this.hero.id === 'giant' ? 1.4 : 1;   // the four-armed giant is 2.6 m: frame him from further back and wider so the boss stays in view
    const back = (3.8 + Math.min(dist, 10) * 0.16 + close * 0.5) * big;
    const want = pp.clone().addScaledVector(f, -back).addScaledVector(right, (1.5 + close * 1.3) * (big > 1 ? 1.5 + close * 1.2 : 1)).setY((1.75 + Math.min(dist, 10) * 0.07 + close * 0.25) * big);
    const lim = 15; const r = Math.hypot(want.x, want.z); if (r > lim) { want.x *= lim / r; want.z *= lim / r; }
    want.y += this.camLift * 0.8; this.camPos.lerp(want, Math.min(1, dt * 10));
    { const pv = p.model.bones.get('pelvis'); const lift = pv ? Math.max(0, pv.getWorldPosition(new THREE.Vector3()).y - pp.y - 0.95) : 0; this.camLift += (lift - this.camLift) * Math.min(1, dt * (lift > this.camLift ? 12 : 6)); }  // follow airborne moves (sever leap) up
    const look = pp.clone().setY(1.3 + this.camLift * 0.95).lerp(bp.clone().setY(1.6), Math.min(0.62, 0.45 + dist * 0.03));
    this.camLook.lerp(look, Math.min(1, dt * 12));
    // backlight: the rim sits beyond the boss, facing the camera, so both fighters get an edge against the dark
    this.arena.rim.position.copy(bp).addScaledVector(f, 9).setY(3.2).addScaledVector(right, -3); this.arena.rim.target.position.copy(pp).lerp(bp, 0.5).setY(1.2);
    const sh = this.eng.shakeOffset(new THREE.Vector3());
    cam.position.copy(this.camPos).add(sh); cam.lookAt(this.camLook.clone().addScaledVector(sh, 0.5));
    const ov = (window as any).__cam as number[] | null; if (ov) { cam.position.set(ov[0], ov[1], ov[2]); cam.lookAt(ov[3], ov[4], ov[5]); }
    // debug: camera fixed relative to the player's facing [right, up, fwd, lookY] for showreels
    const cr = (window as any).__camRel as number[] | null;
    if (cr) { const q = p.model.root.getWorldQuaternion(new THREE.Quaternion()); const o = new THREE.Vector3(-cr[0], cr[1], cr[2]).applyQuaternion(q); cam.position.copy(pp).add(o); cam.lookAt(pp.x, cr[3] ?? 1.1, pp.z); }
    const ca = (window as any).__camAbs as number[] | null;  // debug/trailer: [px,py,pz, tx,ty,tz] absolute camera
    if (ca) { cam.position.set(ca[0], ca[1], ca[2]); cam.lookAt(ca[3], ca[4], ca[5]); }
    this.fovKick *= Math.exp(-dt * 8); cam.fov = 38 - this.fovKick + Math.min(this.camLift, 3) * 3; cam.updateProjectionMatrix();
    const cb = (window as any).__camBone as [string, number, number, number] | null;  // debug: [bone, right, up, fwd] in the hero's frame, looking at the bone
    if (cb) { const bp = p.model.bones.get(cb[0])!.getWorldPosition(new THREE.Vector3()); const q = p.model.root.getWorldQuaternion(new THREE.Quaternion()); cam.position.copy(bp).add(new THREE.Vector3(-cb[1], cb[2], cb[3]).applyQuaternion(q)); cam.lookAt(bp); cam.fov = 30; cam.updateProjectionMatrix(); }
    // flashes
    this.bossFlash *= Math.exp(-dt * 26); this.playerFlash *= Math.exp(-dt * 16);
    b.model.flash(this.bossFlash * 0.1 + (b.state === 'broken' ? 0.05 + 0.035 * Math.sin(performance.now() / 90) : 0), b.state === 'broken' ? '#ff8a3a' : '#ffd8b0');
    p.model.flash(this.playerFlash * 0.25, '#ff2a1a');
    this.palmLight.intensity = Math.min(this.palmLight.intensity, 4.5);   // effect light lights the scene, never floods the hero
    // boss weapon glows hotter in phase 2
    if (b.weapon) { const gc = new THREE.Color(b.def.glow); for (const m of b.weapon.glow) (m as THREE.MeshBasicMaterial).color.setRGB(gc.r * 1.5 + this.bossGlow * 3, gc.g * 1.5 + this.bossGlow * 0.9, gc.b * 1.5); }
    if (this.heroLight) { const pp = this.player.pos; this.heroLight.position.set(pp.x, 2.1, pp.z).addScaledVector(this.eng.camera.getWorldDirection(new THREE.Vector3()), -0.9);
      const hot = this.player.state === "move" ? 0.32 : 0.18; this.rimK.value += (hot - this.rimK.value) * Math.min(1, dt * 6); }
    this.bolts.update(this.eng.rawDt);
    this.arena.update(dt); this.trailP.update(dt); this.trailB.update(dt); this.sparks.update(dt); this.rings.update(dt); this.glints.update(dt); this.ghosts.update(dt);
    // post: chroma on dips
    const dip = this.eng.scaleNow < 0.9 ? 1 : 0; const ch = this.eng.chroma.offset as THREE.Vector2; ch.x += ((dip ? 0.0025 : 0) - ch.x) * Math.min(1, dt * 10); ch.y = ch.x * 0.5;
    const sev = b.severable && p.pos.distanceTo(b.pos) < (p.fist ? 9 : 3.6) && this.mode === 'fight';
    this.hud.update(dt, { bossHp: b.hp / b.maxHp, posture: b.posture / b.maxPosture, broken: b.state === 'broken', hp: p.hp / p.maxHp, focus: p.focus / p.maxFocus, sever: sev,
      bossVisible: this.mode !== 'title', stats: params.get('debug') ? `${this.eng.fps.toFixed(0)} fps\np:${p.state} ${p.move?.id ?? ''}\nb:${b.state} ${b.move?.id ?? ''} ph${b.phase}` : '' });
  }
}
