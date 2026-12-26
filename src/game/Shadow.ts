import * as THREE from 'three';
import type { MoveDef } from './Moves';
import type { Game } from './Game';
import { G, type HeavyTheme } from './Unblessed';
import type { KatanaStyle } from './Weapon';

export const SH_KATANA: KatanaStyle = { steel: '#ffffff', spine: '#0c0b12', flat: '#3a3844', edge: '#e8e2ff', emissive: '#08060e', hamon: '#a98cff', hamonK: 0.7, wrap: '#121016', diamond: '#2a2633', tassel: false, flames: false };

/** THE NIGHT CAPTAIN: a huge, bored swordsman who cuts with darkness. Two-hand katana (wl_* AI takes); black-violet crescent on the held cut;
 *  Dimension Slash: one draw, and a razor-thin black line opens across the arena. */
export const SH_THEME: HeavyTheme = { smoke: [0.03, 0.018, 0.05], smokeA: 0.85, aura: [0.04, 0.02, 0.07], edge: '#c9a6ff', streak: '#e4d4ff', ring: '#b48cff',
  waveEdge: [0.78, 0.55, 1.0], waveBody: [0.0, 0.0, 0.0], waveA: 0.94, dark: 'ubDark', slam: 'ubSlam', techId: 'DIM', waveDmg: 18 };

export const SH_TECH: MoveDef = { id: 'DIM', clip: 'wl_iai', warp: [[0, 0.0], [0.2, 0.2], [0.34, 0.367], [0.85, 1.0]], end: 0.85, active: [0.32, 0.4], reach: 14, arc: 0.22,
  dmg: 30, posture: 40, hitstop: 0.16, shake: 0.9, weight: 'heavy', cancel: { dodge: 0.55, deflect: 0.6, attack: 0.62 }, rm: 0.2, lunge: [0.1, 0.3, 3], turn: 40,
  trail: [0.3, 0.42], invuln: 0.36, fadeIn: 0.05, sfx: 'swingC' } as MoveDef;

export function useShadow(B: Record<string, MoveDef>) {
  B.L1 = G('L1', 'wl_combo', 0.6, 0.82, 1.0, 1.18, { next: 'L2', heavyBranch: 'H2', active: [0.2, 0.27], end: 0.48, dmg: 8 });
  B.L2 = G('L2', 'wl_combo', 1.12, 1.24, 1.333, 1.6, { next: 'L3', heavyBranch: 'H2', active: [0.16, 0.23], end: 0.45, dmg: 9 });
  B.L3 = G('L3', 'wl_combo', 1.6, 1.82, 2.0, 2.4, { next: 'L4', heavyBranch: 'H2', active: [0.22, 0.3], end: 0.56, dmg: 10, arc: 1.9 });
  B.L4 = G('L4', 'wl_sweep', 0.2, 0.42, 0.6, 1.15, { active: [0.24, 0.32], end: 0.7, reach: 3.3, arc: 2.4, dmg: 15, posture: 9, hitstop: 0.11, shake: 0.6, weight: 'heavy',
    cancel: { attack: 0.58, dodge: 0.44, deflect: 0.5 }, lunge: [0.06, 0.28, 3.0] });
  B.H1 = G('H1', 'wl_iai', 0.85, 1.12, 1.3, 1.85, { active: [0.34, 0.42], end: 0.86, reach: 3.6, arc: 1.2, dmg: 20, posture: 12, hitstop: 0.13, shake: 0.8, weight: 'heavy',
    cancel: { attack: 0.68, dodge: 0.52, deflect: 0.56 }, lunge: [0.12, 0.36, 5], rm: 0.25 });
  B.H2 = G('H2', 'wl_iai', 0.05, 0.2, 0.367, 0.8, { active: [0.24, 0.32], end: 0.7, reach: 3.6, arc: 1.2, dmg: 18, posture: 11, hitstop: 0.12, shake: 0.7, weight: 'heavy',
    cancel: { attack: 0.55, dodge: 0.42, deflect: 0.48 }, lunge: [0.05, 0.26, 5], rm: 0.25 });
  // held: the crossing cut that throws a black crescent with a violet edge
  B.CH = G('CH', 'wl_cross', 0.55, 0.82, 1.033, 1.55, { active: [0.3, 0.4], end: 0.82, reach: 3.6, arc: 2.2, dmg: 26, posture: 20, hitstop: 0.12, shake: 0.8, weight: 'charged',
    cancel: { attack: 0.62, dodge: 0.48, deflect: 0.52 }, lunge: [0.05, 0.3, 2.5], rm: 0.2 });
  B.FC = G('FC', 'wl_low', 0.35, 0.52, 0.667, 1.0, { active: [0.18, 0.26], end: 0.52, reach: 3.2, dmg: 22, posture: 16, hitstop: 0.12, shake: 0.6, weight: 'heavy' });
  B.SEV = G('SEV', 'wl_leap', 0.3, 0.65, 0.933, 1.8, { active: [0.5, 0.6], end: 1.2, reach: 4, arc: 3.14, dmg: 90, posture: 0, hitstop: 0.2, shake: 1.2, weight: 'heavy', rm: 0.4,
    lunge: [0.1, 0.5, 4.0], invuln: 1.2 });
}

/** the dimension cut: a black line of nothing across the arena, a violet glow bleeding from its edges, the world split along it for a moment */
export class ShadowFx {
  private cut: THREE.Mesh; private mat: THREE.ShaderMaterial; private t = 9; private fired = false; clock = 0;
  constructor(private g: Game) {
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uW: { value: 0 } },
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uA; uniform float uW; varying vec2 vU; void main(){ float y = abs(vU.y - 0.5) * 2.0; float core = 1.0 - smoothstep(0.0, uW, y); float glow = exp(-y * 4.0);
        float ends = smoothstep(0.0, 0.06, vU.x) * (1.0 - smoothstep(0.94, 1.0, vU.x)); vec3 col = mix(vec3(0.5, 0.25, 0.9) * glow, vec3(0.0), core);
        gl_FragColor = vec4(col, (core + glow * 0.55) * ends * uA); }` });
    this.cut = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.9), this.mat); this.cut.visible = false; this.cut.frustumCulled = false; this.cut.renderOrder = 5; g.eng.scene.add(this.cut);
  }
  update(dt: number) {
    const g = this.g, p = g.player, raw = g.eng.rawDt ?? dt; this.clock += raw; const m = p.state === 'move' ? p.move : null;
    if (m?.id === 'DIM') {
      if (!this.fired && p.moveT >= m.active![0]) { this.fired = true; this.t = 0; const f = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
        this.cut.position.copy(p.pos).addScaledVector(f, 8).setY(1.15); this.cut.rotation.set(0, p.yaw + Math.PI / 2, -0.12); this.cut.visible = true;
        g.sfx.play('swingC', 1.2); g.sfx.play('ubDark', 1.4); g.eng.dip?.(0.3, 0.2); g.fovKick = Math.max(g.fovKick, 5); g.eng.addShake?.(0.6); }
    } else this.fired = false;
    if (this.t < 0.7) { this.t += raw; const k = this.t / 0.7; this.mat.uniforms.uA.value = k < 0.08 ? k / 0.08 : (1 - k) / 0.92; this.mat.uniforms.uW.value = 0.05 + 0.25 * Math.min(1, k * 3) * (1 - k);
      this.cut.scale.set(Math.min(1, k * 8), 1, 1); }
    else this.cut.visible = false;
  }
  hit(m: MoveDef, at: THREE.Vector3) { if (m.id === 'DIM') { this.g.ub?.smoke.burst(at, 40, 6, 0.4, 0.8, 1.0); this.g.rings.spawn(at.clone().setY(0.05), '#b48cff', 0.4, 4, 0.4); } }
}
