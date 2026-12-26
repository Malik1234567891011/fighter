import * as THREE from 'three';
import type { MoveDef } from './Moves';
import type { Game } from './Game';
import { attachLimb } from './Weapon';
import { Orb, Beam } from '../fx/Orb';
import { Bolts } from '../fx/Fx';
import { Smoke } from './Unblessed';

/** THE BRIGHT ADMIRAL: a lazy, smiling old officer who is made of light. He kicks at the speed of light,
 *  shoots it from a fingertip, and rains it from the sky. Kicks are Mixamo/MMA mocap; strike times from tools/analyze.mjs. */
export const AD_COL = { gold: '#ffd84a', white: '#fff8d8', amber: '#ffb52e' };

/** which joint lands each move */
export const AD_LIMB: Record<string, string> = { L1: 'index_03_r', L2: 'foot_r', L3: 'foot_l', L4: 'foot_r', H1: 'hand_r', H2: 'hand_r', CH: 'hand_r', FC: 'hand_r', SEV: 'foot_r', LSK: 'foot_r' };

/** element theme for the shared limb-fighter effects: light (the admiral), fire, earth */
export type ElemTheme = { kind: 'light' | 'fire' | 'earth'; main: string; white: string; bolt: string; mote: [number, number, number]; limb: Record<string, string>;
  beamIds: string[]; rainIds: string[]; techId: string; snd: { beam: string; blink: string; rain: string; kick: string } };
export const AD_THEME: ElemTheme = { kind: 'light', main: AD_COL.gold, white: AD_COL.white, bolt: '#ffc63a', mote: [1.0, 0.82, 0.35], limb: AD_LIMB,
  beamIds: ['H1', 'H2'], rainIds: ['CH'], techId: 'LSK', snd: { beam: 'adBeam', blink: 'adBlink', rain: 'adRain', kick: 'adKick' } };

/** rock spikes torn up out of the floor: flat-shaded stone cones that punch up, hold, and sink */
export class Spikes {
  private pool: { m: THREE.Mesh; t: number; h: number; at: THREE.Vector3; tilt: THREE.Euler }[] = [];
  constructor(scene: THREE.Scene, n = 90) {
    const geo = new THREE.ConeGeometry(0.22, 1, 5, 1); geo.translate(0, 0.5, 0);
    // layered stone: dark at the root, pale weathered tip, strata bands and grit
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const cx = cv.getContext('2d')!;
    const gr = cx.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, '#3e352c'); gr.addColorStop(0.55, '#7a6b58'); gr.addColorStop(1, '#c9b89a'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 256);
    let rs = 3; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
    for (let y = 10; y < 256; y += 12 + rnd() * 18) { cx.fillStyle = `rgba(30,22,16,${0.25 + rnd() * 0.3})`; cx.fillRect(0, y, 64, 1.5 + rnd() * 2.5); cx.fillStyle = 'rgba(235,220,190,0.18)'; cx.fillRect(0, y + 3, 64, 1); }
    for (let i = 0; i < 260; i++) { cx.fillStyle = rnd() < 0.5 ? 'rgba(20,15,10,0.35)' : 'rgba(240,225,200,0.25)'; cx.fillRect(rnd() * 64, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, flatShading: true });
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.castShadow = true; scene.add(m); this.pool.push({ m, t: 9, h: 1, at: new THREE.Vector3(), tilt: new THREE.Euler() }); }
  }
  spawn(at: THREE.Vector3, h: number, delay = 0, lean = 0.35) {
    const s = this.pool.find(q => q.t >= 1.2) ?? this.pool[0]; s.t = -delay; s.h = h; s.at.copy(at).setY(0);
    s.tilt.set((Math.random() - 0.5) * lean, Math.random() * 6.28, (Math.random() - 0.5) * lean); s.m.scale.set(0.8 + Math.random() * 0.6, 0.001, 0.8 + Math.random() * 0.6);
  }
  /** a line of spikes from a to b, rising one after another */
  line(a: THREE.Vector3, b: THREE.Vector3, n: number, h0: number, h1: number, speed = 0.025) {
    for (let i = 0; i < n; i++) { const k = i / (n - 1); const p = a.clone().lerp(b, k).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5)); this.spawn(p, h0 + (h1 - h0) * k, i * speed); }
  }
  update(dt: number) {
    for (const s of this.pool) { if (s.t >= 1.2) { s.m.visible = false; continue; } s.t += dt; if (s.t < 0) { s.m.visible = false; continue; }
      const up = s.t < 0.1 ? s.t / 0.1 : s.t < 0.8 ? 1 : Math.max(0, 1 - (s.t - 0.8) / 0.4); s.m.visible = up > 0.01;
      s.m.position.copy(s.at).setY(-0.05 - (1 - up) * 0.2); s.m.rotation.copy(s.tilt); s.m.scale.y = s.h * (up < 1 && s.t < 0.1 ? 1 - Math.pow(1 - up, 3) : up); }
  }
}

export const AD_TECH: MoveDef = { id: 'LSK', clip: 'flying_kick', warp: [[0, 0.05], [0.16, 0.2], [0.22, 0.267], [0.62, 0.9]], end: 0.62, active: [0.17, 0.26], reach: 3.2, arc: 1.4,
  dmg: 30, posture: 40, hitstop: 0.16, shake: 0.8, weight: 'heavy', cancel: { dodge: 0.42, deflect: 0.45, attack: 0.48 }, rm: 0.15, lunge: [0.02, 0.18, 34], turn: 40,
  trail: [0.05, 0.3], invuln: 0.3, fadeIn: 0.03, sfx: 'swingH' } as MoveDef;

export function useAdmiral(B: Record<string, MoveDef>) {
  const K = (id: string, clip: string, a: number, wind: number, strike: number, settle: number, o: Partial<MoveDef> = {}): MoveDef => {
    const act = o.active ?? [0.16, 0.22], h = act[0] + 0.02, end = o.end ?? 0.46;
    return { id, clip, warp: [[0, a], [h * 0.55, wind], [h, strike], [end, settle]], end, active: act, reach: 2.4, arc: 1.2, dmg: 7, posture: 4, hitstop: 0.05, shake: 0.22,
      weight: 'light', cancel: { attack: h + 0.08, dodge: h + 0.06, deflect: h + 0.07 }, rm: 0.35, lunge: [0.02, h, 2.0], turn: 16, trail: [h - 0.08, h + 0.06], fadeIn: 0.04, sfx: 'bdSwing', ...o } as MoveDef;
  };
  B.L1 = K('L1', 'mma_mid_kick', 0.25, 0.45, 0.6, 0.95, { next: 'L2', heavyBranch: 'H2' });
  B.L2 = K('L2', 'roundhouse', 0.6, 0.8, 0.933, 1.3, { next: 'L3', heavyBranch: 'H2', active: [0.17, 0.23], end: 0.48, dmg: 8 });
  B.L3 = K('L3', 'mma_high_kick', 0.25, 0.42, 0.567, 0.95, { next: 'L4', heavyBranch: 'H2', active: [0.16, 0.22], end: 0.46, dmg: 8, posture: 5, reach: 2.6 });
  B.L4 = K('L4', 'mma_spin_back_kick', 0.45, 0.7, 0.9, 1.45, { active: [0.24, 0.31], end: 0.66, reach: 2.8, dmg: 14, posture: 8, hitstop: 0.08, shake: 0.4, weight: 'heavy',
    cancel: { attack: 0.48, dodge: 0.36, deflect: 0.4 }, lunge: [0.05, 0.26, 2.6] });
  // the finger: a beam of light, straight and very far
  B.H1 = K('H1', 'ad_point', 1.35, 1.75, 2.1, 2.7, { active: [0.3, 0.36], end: 0.7, reach: 10, arc: 0.32, dmg: 16, posture: 9, hitstop: 0.07, shake: 0.35, weight: 'heavy',
    cancel: { attack: 0.5, dodge: 0.4, deflect: 0.42 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  B.H2 = K('H2', 'ad_point', 1.6, 1.85, 2.1, 2.7, { active: [0.18, 0.24], end: 0.56, reach: 10, arc: 0.32, dmg: 14, posture: 8, hitstop: 0.07, shake: 0.32, weight: 'heavy',
    cancel: { attack: 0.4, dodge: 0.3, deflect: 0.33 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  // held: hands up, and light falls out of the sky onto him
  B.CH = K('CH', 'mg_cast_up', 0.35, 0.5, 0.6, 1.2, { active: [0.2, 0.3], end: 0.66, reach: 10, arc: 0.6, dmg: 28, posture: 20, hitstop: 0.1, shake: 0.7, weight: 'charged',
    cancel: { attack: 0.5, dodge: 0.38, deflect: 0.4 }, lunge: [0, 0.01, 0], rm: 0, turn: 30, trail: [9, 9] });
  B.FC = K('FC', 'hurricane_kick', 0.1, 0.22, 0.333, 0.85, { active: [0.14, 0.34], end: 0.56, reach: 2.8, arc: 3.14, dmg: 22, posture: 16, hitstop: 0.1, shake: 0.5, weight: 'heavy' });
  B.SEV = K('SEV', 'spin_flip_kick', 0.9, 1.1, 1.233, 1.9, { active: [0.4, 0.5], end: 1.1, reach: 4, arc: 3.14, dmg: 90, posture: 0, hitstop: 0.2, shake: 1.1, weight: 'heavy',
    lunge: [0.05, 0.4, 3], invuln: 1.1, rm: 0.3 });
}

export class AdmiralFx {
  t = 0; private orb: Orb; private beam: Beam; private bolts: Bolts; private beamT = 9; private beamFrom = new THREE.Vector3(); private beamTo = new THREE.Vector3();
  private rain: { at: THREE.Vector3; t: number; done: boolean }[] = []; private lskFrom: THREE.Vector3 | null = null; private glow = 0; private beamFired = false;
  private motes: THREE.Points; private moteMat: THREE.ShaderMaterial;
  spikes: Spikes | null = null; dust: Smoke | null = null;
  constructor(private g: Game, public th: ElemTheme = AD_THEME) {
    this.orb = new Orb(g.eng.scene, th.main, 0.6); this.beam = new Beam(g.eng.scene, th.main); this.bolts = new Bolts(g.eng.scene, g.eng.camera, th.bolt);
    if (th.kind === 'earth') { this.spikes = new Spikes(g.eng.scene); this.dust = new Smoke(g.eng.scene, [0.32, 0.27, 0.22], 0.75); }
    // a few lazy golden motes always drift around him: he is made of the stuff
    const n = 40, pos = new Float32Array(n * 3), sd = new Float32Array(n);
    for (let i = 0; i < n; i++) sd[i] = Math.random();
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(sd, 1));
    this.moteMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uK: { value: 0.3 }, uPx: { value: innerHeight * 0.5 }, uC: { value: new THREE.Vector3(...th.mote) } },
      vertexShader: `attribute float aS; uniform float uT; uniform float uK; uniform float uPx; varying float vA;
        void main(){ float a = aS * 6.283 + uT * (0.3 + aS * 0.5); float life = fract(aS * 7.0 + uT * 0.25); vec3 p = vec3(cos(a) * (0.45 + aS * 0.4), 0.2 + life * 1.9, sin(a) * (0.45 + aS * 0.4));
          vec4 mv = modelViewMatrix * vec4(position + p, 1.0); gl_Position = projectionMatrix * mv; vA = uK * sin(life * 3.14159); gl_PointSize = (0.05 + 0.04 * aS) * uPx / -mv.z; }`,
      fragmentShader: `uniform vec3 uC; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c, c) * 4.0; if (d > 1.0) discard; gl_FragColor = vec4(uC * exp(-d * 3.0) * vA * 1.6, 1.0); }` });
    this.motes = new THREE.Points(geo, this.moteMat); this.motes.frustumCulled = false; g.eng.scene.add(this.motes);
  }
  private finger() { const p = this.g.player; const b = p.model.bones.get('index_02_r') ?? p.model.bones.get('hand_r')!; return b.getWorldPosition(new THREE.Vector3()); }
  ev(e: string, m?: MoveDef) {
    const p = this.g.player;
    if (e === 'swing' && m) { if (p.weapon) attachLimb(p.model, p.weapon, this.th.limb[m.id] ?? 'foot_r'); if (m.id === this.th.techId) { this.lskFrom = p.pos.clone(); this.flash(p.pos.clone().setY(1), 1.2); this.g.sfx.play(this.th.snd.blink, 1); } }
  }
  private flash(at: THREE.Vector3, k: number) { if (this.th.kind === 'earth') { this.dust!.burst(at, Math.round(10 * k), 2.5 * k, 0.35, 0.6, 0.6); return; } this.g.glints.spawn(() => at, this.th.white, 1.4 * k, 0.22); this.g.rings.spawn(at, this.th.main, 0.1, 1.6 * k, 0.25); }
  update(dt: number) {
    const g = this.g, p = g.player, b = g.boss, raw = g.eng.rawDt ?? dt; this.t += raw;
    const m = p.state === 'move' ? p.move : null, mt = p.moveT;
    this.motes.position.copy(p.pos); this.moteMat.uniforms.uT.value = this.t; this.moteMat.uniforms.uPx.value = innerHeight * 0.5;
    this.moteMat.uniforms.uK.value += ((p.state === 'charge' ? 1.4 : m ? 0.6 : 0.3) - this.moteMat.uniforms.uK.value) * Math.min(1, raw * 5);
    // fingertip light: gathers through the wind-up, fires at the active frame
    let want = 0;
    if (m && this.th.beamIds.includes(m.id)) {
      const a0 = m.active![0]; want = mt < a0 ? Math.min(1, mt / a0) : 0;
      if (mt >= a0 && !this.beamFired) { this.beamFired = true; g.sfx.play(this.th.snd.beam, 1); g.eng.addShake(0.25);
        if (this.spikes) { const f = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)); this.spikes.line(p.pos.clone().addScaledVector(f, 1.0), p.pos.clone().addScaledVector(f, 9.5), 14, 0.7, 2.2); for (let i = 0; i < 6; i++) this.dust!.burst(p.pos.clone().addScaledVector(f, 1.5 + i * 1.4), 6, 2, 0.4, 0.7, 0.8); g.eng.addShake(0.6); }
        else { this.beamT = 0; this.beamFrom.copy(this.finger()); this.beamTo.copy(b.pos).setY(1.2); this.flash(this.beamFrom.clone(), 0.8); } }
    }
    if (!m || !this.th.beamIds.includes(m.id) || mt < 0.05) this.beamFired = false;
    if (p.state === 'charge') want = 0.5 + 0.5 * Math.min(1, p.chargeT / 0.9);
    this.glow += (want - this.glow) * Math.min(1, raw * 14);
    // fire: whichever limb is landing burns, shedding embers that rise
    if (this.th.kind === 'fire' && m && !this.th.beamIds.includes(m.id)) {
      const bn = p.model.bones.get(this.th.limb[m.id] ?? 'hand_r'); if (bn) { const at = bn.getWorldPosition(new THREE.Vector3()); const k = Math.max(0.35, 1 - Math.abs(mt - (m.active![0] + 0.03)) * 4);
        this.orb.set(at, 0.07 + 0.08 * k, 1.2 * k + 0.3, this.t); if (Math.random() < 0.7) g.sparks.emit(at, 2, 1.5, Math.random() < 0.5 ? '#ffb040' : '#ff5010', { size: 0.035, life: 0.4, grav: -3 }); }
    } else if (this.glow > 0.02 && !this.spikes) this.orb.set(this.finger(), 0.03 + this.glow * 0.05, this.glow * 1.4, this.t); else this.orb.hide();
    if (this.beamT < 0.35) { this.beamT += raw; const k = 1 - this.beamT / 0.35; this.beam.set(this.beamFrom, this.beamTo, 0.05 + 0.06 * k, k * 1.6, this.t); } else if (this.beamT < 9) { this.beam.set(this.beamFrom, this.beamTo, 0, 0, 0); this.beamT = 9; }
    // light rain: the held release calls down a storm of falling bolts around the boss
    if (m && this.th.rainIds.includes(m.id) && mt >= m.active![0] && !this.rain.length) for (let i = 0; i < (this.spikes ? 12 : 22); i++) {
      const r = Math.random() * 2.2, a = Math.random() * 6.283; this.rain.push({ at: b.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)), t: -i * 0.03, done: false }); }
    for (const d of this.rain) { d.t += raw; if (d.t >= 0 && !d.done) { d.done = true; const top = d.at.clone().setY(9), bot = d.at.clone().setY(0.05);
      if (this.spikes) { this.spikes.spawn(d.at, 1.6 + Math.random() * 1.6, 0, 0.5); this.dust!.burst(bot, 8, 2.5, 0.45, 0.8, 0.7); if (Math.random() < 0.5) g.sfx.play(this.th.snd.rain, 1); g.eng.addShake(0.3); }
      else { this.bolts.spawn(() => top, () => bot, { life: this.th.kind === 'fire' ? 0.3 : 0.16, w: this.th.kind === 'fire' ? 0.3 : 0.13, jag: this.th.kind === 'fire' ? 0.06 : 0.015, branch: 0 }); g.rings.spawn(bot, this.th.main, 0.05, 0.9, 0.22, new THREE.Vector3(0, 1, 0)); g.sparks.emit(bot, this.th.kind === 'fire' ? 9 : 4, 3, this.th.main, { size: 0.03, life: 0.3, grav: this.th.kind === 'fire' ? -2 : 4 }); if (Math.random() < 0.4) g.sfx.play(this.th.snd.rain, 1); } } }
    if (this.rain.length && this.rain.every(d => d.done && d.t > 0.4)) this.rain = [];
    // light-speed kick: a burning streak from where he was to where he is
    if (this.lskFrom && m?.id === this.th.techId && mt < 0.3) { const a = this.lskFrom.clone().setY(this.spikes ? 0.1 : 1), c = p.pos.clone().setY(this.spikes ? 0.1 : 1); if (this.spikes) { if (Math.random() < 0.7) { const f = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), sd = new THREE.Vector3(f.z, 0, -f.x), side = (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 0.6);   // in his wake and to either side, never through him
        this.spikes.spawn(c.clone().addScaledVector(f, -1.3 - Math.random() * 0.8).addScaledVector(sd, side), 0.6 + Math.random() * 0.8, 0.05); } this.dust!.burst(c, 3, 2, 0.4, 0.6, 0.5); } else this.bolts.spawn(() => a, () => c, { life: this.th.kind === 'fire' ? 0.2 : 0.1, w: this.th.kind === 'fire' ? 0.22 : 0.12, jag: this.th.kind === 'fire' ? 0.05 : 0.01, branch: 0 }); }
    else this.lskFrom = null;
    this.bolts.update(raw); this.spikes?.update(raw); this.dust?.update(raw);
  }
  hit(m: MoveDef, at: THREE.Vector3) {
    const g = this.g, f = new THREE.Vector3(Math.sin(g.player.yaw), 0, Math.cos(g.player.yaw)), heavy = m.weight !== 'light';
    g.sparks.emit(at, heavy ? 22 : 10, heavy ? 6 : 4, this.th.main, { size: 0.035, life: 0.35, grav: this.th.kind === 'fire' ? -1.5 : 1 });
    g.streaks.emit(at, f, heavy ? 30 : 14, 18, this.th.white, { spread: 0.45, life: 0.2 });
    this.flash(at, heavy ? 1.1 : 0.6); if (this.th.limb[m.id]?.startsWith('foot') || this.th.kind !== 'light') g.sfx.play(this.th.snd.kick, heavy ? 1.2 : 0.9);
    if (m.id === this.th.techId || m.id === 'SEV') { g.rings.spawn(at.clone(), this.th.white, 0.2, 3.5, 0.3, f); g.eng.dip(0.12, 0.4); if (this.spikes) { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, q = at.clone().add(new THREE.Vector3(Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6)); if (q.distanceTo(this.g.player.pos.clone().setY(q.y)) < 1.3) continue; this.spikes.spawn(q, 1.4 + Math.random(), i * 0.01, 0.6); /* never up through the hero */ } } }
  }
}
