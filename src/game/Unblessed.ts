import * as THREE from 'three';
import type { MoveDef } from './Moves';
import type { Game } from './Game';

/** THE UNBLESSED: a boy born with no magic at all, swinging a slab of anti-magic iron taller than he is.
 *  Moves are greatsword mocap (gs_* Mixamo, wl_* AI takes); strike times from tools/analyze.mjs on hand_r. */
export const UB_COL = { black: '#0a0a0c', smoke: '#2a2a30', edge: '#c9ffd8', green: '#7dffb0', white: '#f2f2f2' };

export const UB_TECH: MoveDef = { id: 'SURGE', clip: 'wl_low', warp: [[0, 0.2], [0.24, 0.5], [0.34, 0.667], [0.8, 1.6]], end: 0.8, active: [0.3, 0.4], reach: 3.4, arc: 1.3,
  dmg: 34, posture: 45, hitstop: 0.16, shake: 0.9, weight: 'heavy', cancel: { dodge: 0.55, deflect: 0.6, attack: 0.62 }, rm: 0.2, lunge: [0.12, 0.32, 13], turn: 30,
  trail: [0.24, 0.42], invuln: 0.42, fadeIn: 0.05, sfx: 'swingH' } as MoveDef;

/** a: clip time at move start; wind: clip time half way to the hit; strike: clip time of the hit; settle: clip time at move end */
export const G = (id: string, clip: string, a: number, wind: number, strike: number, settle: number, o: Partial<MoveDef> = {}): MoveDef => {
  const act = o.active ?? [0.22, 0.29], h = act[0] + 0.02, end = o.end ?? 0.55;
  return { id, clip, warp: [[0, a], [h * 0.55, wind], [h, strike], [end, settle]], end, active: act, reach: 3.0, arc: 1.6, dmg: 10, posture: 6, hitstop: 0.08, shake: 0.35,
    weight: 'light', cancel: { attack: h + 0.12, dodge: h + 0.08, deflect: h + 0.1 }, rm: 0.35, lunge: [0.04, h, 2.2], turn: 14, trail: [h - 0.1, h + 0.07], fadeIn: 0.06, sfx: 'swingH', ...o } as MoveDef;
};

/** palette + sounds for the shared heavy-blade effects (smoke, aura, crescent, slam) */
export type HeavyTheme = { smoke: [number, number, number]; smokeA: number; aura: [number, number, number]; edge: string; streak: string; ring: string;
  waveEdge: [number, number, number]; waveBody: [number, number, number]; waveA: number; dark: string; slam: string; techId: string; waveDmg: number };
export const UB_THEME: HeavyTheme = { smoke: [0.045, 0.055, 0.05], smokeA: 0.8, aura: [0.04, 0.05, 0.045], edge: '#c9ffd8', streak: '#e8ffe8', ring: '#f2f2f2',
  waveEdge: [0.75, 1.0, 0.85], waveBody: [0, 0, 0], waveA: 0.92, dark: 'ubDark', slam: 'ubSlam', techId: 'SURGE', waveDmg: 16 };

export function useUnblessed(B: Record<string, MoveDef>) {
  // one flowing three-swing take, cut into its swings, then a crossing finisher
  B.L1 = G('L1', 'gs_combo', 0.3, 0.55, 0.733, 1.05, { next: 'L2', heavyBranch: 'H2', active: [0.2, 0.27], end: 0.52, dmg: 8 });
  B.L2 = G('L2', 'gs_combo', 1.1, 1.42, 1.667, 1.95, { next: 'L3', heavyBranch: 'H2', active: [0.22, 0.29], end: 0.55, dmg: 9 });
  B.L3 = G('L3', 'gs_combo', 2.1, 2.36, 2.567, 2.95, { next: 'L4', heavyBranch: 'H2', active: [0.22, 0.3], end: 0.58, dmg: 10, posture: 6, arc: 1.9 });
  B.L4 = G('L4', 'wl_cross', 0.55, 0.82, 1.033, 1.6, { active: [0.3, 0.38], end: 0.82, reach: 3.3, dmg: 15, posture: 9, hitstop: 0.11, shake: 0.6, weight: 'heavy',
    cancel: { attack: 0.62, dodge: 0.48, deflect: 0.52 }, lunge: [0.08, 0.32, 3.0] });
  // overhead slam that splits the floor
  B.H1 = G('H1', 'wl_slam', 0.35, 0.78, 1.067, 1.7, { active: [0.4, 0.48], end: 0.98, reach: 3.4, arc: 1.0, dmg: 20, posture: 12, hitstop: 0.13, shake: 0.85, weight: 'heavy',
    cancel: { attack: 0.75, dodge: 0.58, deflect: 0.62 }, lunge: [0.15, 0.42, 3.2], rm: 0.25 });
  B.H2 = G('H2', 'wl_slam', 0.62, 0.86, 1.067, 1.7, { active: [0.26, 0.34], end: 0.8, reach: 3.4, arc: 1.0, dmg: 18, posture: 11, hitstop: 0.12, shake: 0.8, weight: 'heavy',
    cancel: { attack: 0.6, dodge: 0.45, deflect: 0.5 }, lunge: [0.05, 0.28, 3.0], rm: 0.25 });
  // held: the full-body spin that throws a black crescent of anti-magic
  B.CH = G('CH', 'gs_spin_attack', 0.6, 0.85, 1.1, 1.75, { active: [0.18, 0.3], end: 0.7, reach: 3.6, arc: 3.14, dmg: 26, posture: 20, hitstop: 0.12, shake: 0.8, weight: 'charged',
    cancel: { attack: 0.55, dodge: 0.42, deflect: 0.45 }, lunge: [0.0, 0.2, 2.0], rm: 0.2 });
  B.FC = G('FC', 'gs_low_slash', 0.2, 0.4, 0.567, 0.95, { active: [0.16, 0.24], end: 0.5, reach: 3.2, dmg: 22, posture: 16, hitstop: 0.12, shake: 0.6, weight: 'heavy' });
  B.SEV = G('SEV', 'gs_jump_attack', 0.25, 0.7, 1.033, 1.9, { active: [0.5, 0.6], end: 1.25, reach: 4, arc: 3.14, dmg: 90, posture: 0, hitstop: 0.2, shake: 1.2, weight: 'heavy', rm: 0.4,
    lunge: [0.1, 0.5, 3.0], invuln: 1.25 });
}

/** normal-blended black puffs: additive particles can't be black, and the anti-magic must read as an absence */
export class Smoke {
  private n = 260; private pos: Float32Array; private vel: Float32Array; private life: Float32Array; private max: Float32Array; private sz: Float32Array; private i = 0;
  private geo = new THREE.BufferGeometry(); private mat: THREE.ShaderMaterial; pts: THREE.Points;
  constructor(scene: THREE.Scene, col: [number, number, number] = [0.045, 0.055, 0.05], alpha = 0.8) {
    const n = this.n; this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.sz = new Float32Array(n);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('aL', new THREE.BufferAttribute(this.life, 1)); this.geo.setAttribute('aS', new THREE.BufferAttribute(this.sz, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: innerHeight * 0.5 }, uC: { value: new THREE.Vector3(...col) }, uA: { value: alpha } },
      vertexShader: `attribute float aL; attribute float aS; uniform float uPx; varying float vL; void main(){ vL = aL; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = aL > 0.0 ? aS * (1.6 - aL * 0.8) * uPx / -mv.z : 0.0; }`,
      fragmentShader: `uniform vec3 uC; uniform float uA; varying float vL; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c, c) * 4.0; if (d > 1.0 || vL <= 0.0) discard;
        float a = exp(-d * 2.5) * smoothstep(0.0, 0.35, vL); gl_FragColor = vec4(uC, a * uA); }` });
    this.pts = new THREE.Points(this.geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 3; scene.add(this.pts);
  }
  burst(at: THREE.Vector3, count: number, speed: number, size = 0.35, life = 0.7, up = 1.2, dir?: THREE.Vector3) {
    for (let k = 0; k < count; k++) { const i = this.i = (this.i + 1) % this.n; const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      if (dir) v.addScaledVector(dir, speed * 0.8); v.y += up * Math.random();
      this.pos.set([at.x, at.y, at.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3); this.max[i] = life * (0.6 + Math.random() * 0.6); this.life[i] = 1; this.sz[i] = size * (0.6 + Math.random() * 0.8); }
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt / this.max[i]; const d = Math.exp(-dt * 4);
      for (let a = 0; a < 3; a++) { this.vel[i * 3 + a] *= d; this.pos[i * 3 + a] += this.vel[i * 3 + a] * dt; } this.vel[i * 3 + 1] += dt * 0.8; }
    this.geo.attributes.position.needsUpdate = true; (this.geo.attributes.aL as THREE.BufferAttribute).needsUpdate = true; (this.geo.attributes.aS as THREE.BufferAttribute).needsUpdate = true;
    this.mat.uniforms.uPx.value = innerHeight * 0.5;
  }
}

/** the anti-magic: no light, no colour. A black, smoking aura that eats glow, a crescent wave, a split in the floor. */
export class UnblessedFx {
  t = 0; private aura: THREE.Points; private auraMat: THREE.ShaderMaterial; auraK = 0;
  private wave: THREE.Mesh; private waveMat: THREE.ShaderMaterial; private waveT = 9; private waveDir = new THREE.Vector3(); private waveFired = false;
  smoke: Smoke;
  constructor(private g: Game, public th: HeavyTheme = UB_THEME) {
    this.smoke = new Smoke(g.eng.scene, th.smoke, th.smokeA);
    const n = 220, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(seed, 4));
    // wisps rise off the body and the blade: normal-blended dark smoke with a thin pale-green rim (anti-magic reads as an absence)
    this.auraMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      uniforms: { uT: { value: 0 }, uK: { value: 0 }, uPx: { value: innerHeight * 0.5 }, uC: { value: new THREE.Vector3(...th.aura) } },
      vertexShader: `attribute vec4 aS; uniform float uT; uniform float uK; uniform float uPx; varying float vA; varying float vR;
        void main(){ float life = fract(aS.x + uT * (0.5 + aS.y * 0.6)); vec3 p = position + vec3(sin(aS.z * 40.0 + uT * 2.0) * 0.12 * life, life * (0.9 + aS.w), cos(aS.z * 31.0 + uT * 1.7) * 0.12 * life);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vA = uK * sin(life * 3.14159) * 0.8; vR = aS.w;
          gl_PointSize = (0.18 + 0.3 * life) * uPx / -mv.z; }`,
      fragmentShader: `uniform vec3 uC; varying float vA; varying float vR; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c, c) * 4.0; if (d > 1.0) discard;
          float body = exp(-d * 3.5) * (1.0 - d); gl_FragColor = vec4(uC, body * vA * 0.75); }` });
    this.aura = new THREE.Points(geo, this.auraMat); this.aura.frustumCulled = false; g.eng.scene.add(this.aura);
    // the crescent: a black blade of force with a pale cutting edge, flying flat along the ground
    this.waveMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uT: { value: 0 }, uE: { value: new THREE.Vector3(...th.waveEdge) }, uB: { value: new THREE.Vector3(...th.waveBody) }, uBA: { value: th.waveA } },
      vertexShader: `varying vec2 vU; void main(){ vU = vec2((atan(position.y, position.x) + 1.1) / 2.2, (length(position.xy) - 1.2) / 1.1); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uA; uniform float uT; uniform vec3 uE; uniform vec3 uB; uniform float uBA; varying vec2 vU; void main(){ float r = vU.y; float edge = smoothstep(0.75, 1.0, r); float body = smoothstep(0.0, 0.6, r) * (1.0 - smoothstep(0.97, 1.0, r));
          float ends = smoothstep(0.0, 0.15, vU.x) * (1.0 - smoothstep(0.85, 1.0, vU.x)); float n = 0.7 + 0.3 * sin(vU.x * 60.0 + uT * 30.0);
          vec3 col = mix(uB, uE, edge * edge * n); gl_FragColor = vec4(col, (body * uBA + edge * (1.0 - uBA)) * ends * uA); }` });
    this.wave = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.3, 48, 1, -1.1, 2.2), this.waveMat); this.wave.visible = false; this.wave.frustumCulled = false; g.eng.scene.add(this.wave);
  }
  /** aura strength: idles low, swells in the surge, the charge and the finisher */
  update(dt: number) {
    const g = this.g, p = g.player, raw = g.eng.rawDt ?? dt; this.t += raw; this.smoke.update(raw);
    const m = p.state === 'move' ? p.move : null;
    const want = m?.id === this.th.techId || m?.id === 'SEV' ? 1 : p.state === 'charge' ? 0.4 + 0.6 * Math.min(1, p.chargeT / 0.9) : m?.id === 'CH' ? 1 : 0.18;
    this.auraK += (want - this.auraK) * Math.min(1, raw * 6);
    this.aura.position.copy(p.pos); this.auraMat.uniforms.uT.value = this.t; this.auraMat.uniforms.uK.value = this.auraK; this.auraMat.uniforms.uPx.value = innerHeight * 0.5;
    // crescent wave released at the spin's hit
    if (m?.id === 'CH' && p.moveT >= m.active![0] && !this.waveFired) { this.waveFired = true; this.fireWave(); }
    if (m?.id !== 'CH') this.waveFired = false;
    if (this.waveT < 0.6) { this.waveT += raw; const k = this.waveT / 0.6; this.wave.position.addScaledVector(this.waveDir, raw * 22); this.wave.scale.setScalar(1 + k * 1.2);
      this.waveMat.uniforms.uA.value = (1 - k) * (1 - k); this.waveMat.uniforms.uT.value = this.t; this.hitWave();
      this.smoke.burst(this.wave.position, 3, 1.2, 0.4 * (1 - k) + 0.15, 0.5, 0.3); }
    else this.wave.visible = false;
  }
  private waveHit = false;
  fireWave() {
    const p = this.g.player; this.waveDir.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    this.wave.position.copy(p.pos).setY(1.0).addScaledVector(this.waveDir, 0.8); this.wave.rotation.set(-Math.PI / 2, 0, -p.yaw - Math.PI / 2); this.wave.rotation.order = 'YXZ';
    this.wave.rotation.set(-Math.PI / 2, p.yaw, 0); this.wave.rotateZ(Math.PI / 2);
    this.wave.visible = true; this.waveT = 0; this.waveHit = false; this.g.sfx.play('swingC', 1); this.g.sfx.play(this.th.dark, 1); this.g.eng.addShake?.(0.4);
  }
  private hitWave() {
    if (this.waveHit) return; const b = this.g.boss; if (b.state === 'dead') return;
    if (this.wave.position.clone().setY(0).distanceTo(b.pos) < 2.4) { this.waveHit = true; this.g.waveHit(this.th.waveDmg, this.wave.position.clone().setY(1.1)); }
  }
  hit(m: MoveDef, at: THREE.Vector3) {
    const g = this.g, f = new THREE.Vector3(Math.sin(g.player.yaw), 0, Math.cos(g.player.yaw)); const heavy = m.weight !== 'light';
    this.smoke.burst(at, heavy ? 16 : 7, heavy ? 4 : 2.5, 0.28, 0.5, 0.4, f);
    g.sparks.emit(at, heavy ? 26 : 12, heavy ? 7 : 4, this.th.edge, { size: 0.035, life: 0.35, grav: 2 });
    g.streaks.emit(at, f, heavy ? 30 : 14, 16, this.th.streak, { spread: 0.5, life: 0.22 });
    if (m.id === 'H1' || m.id === 'H2' || m.id === 'SEV') { // the floor splits under the slab
      g.rings.spawn(at.clone().setY(0.05), this.th.ring, 0.3, m.id === 'SEV' ? 6 : 3.4, 0.4, new THREE.Vector3(0, 1, 0)); g.eng.addShake?.(0.9);
      this.smoke.burst(at.clone().setY(0.15), m.id === 'SEV' ? 70 : 40, 6, 0.5, 0.9, 0.6); g.sfx.play(this.th.slam, 1);
    }
    if (m.id === this.th.techId) { // anti-magic rips through: a dense black burst with pale shreds, the boss shoved off his feet
      this.smoke.burst(at, 46, 7, 0.45, 0.8, 1.5, f); g.sfx.play(this.th.dark, 1.2); g.sparks.emit(at, 18, 11, this.th.edge, { size: 0.03, life: 0.3, grav: 3 });
      g.streaks.emit(at, f, 40, 22, '#ffffff', { spread: 0.35, life: 0.25 }); g.boss.push.addScaledVector(f, 6); this.auraK = 1.6; }
  }
}
