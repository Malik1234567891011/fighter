import * as THREE from 'three';
import type { MoveDef } from './Moves';
import type { Game } from './Game';
import { G, Smoke, type HeavyTheme } from './Unblessed';

/** THE TAILLESS BEAST: a grinning shark-man with a bandaged, scaled blade that shaves instead of cuts.
 *  Club-weight swings (m_club_combo / fy_* takes); the held swing raises a wall of water; Shark Bomb throws a shark made of sea. */
export const SK_THEME: HeavyTheme = { smoke: [0.18, 0.42, 0.62], smokeA: 0.55, aura: [0.05, 0.14, 0.26], edge: '#9fd8ff', streak: '#d8f2ff', ring: '#bfe6ff',
  waveEdge: [0.7, 0.92, 1.0], waveBody: [0.08, 0.32, 0.62], waveA: 0.8, dark: 'shWater', slam: 'ubSlam', techId: 'BOMB', waveDmg: 18 };

export const SK_TECH: MoveDef = { id: 'BOMB', clip: 'fy_thrust', warp: [[0, 0.3], [0.22, 0.95], [0.34, 1.3], [0.85, 2.2]], end: 0.85, active: [0.32, 0.4], reach: 3.4, arc: 1.2,
  dmg: 26, posture: 36, hitstop: 0.15, shake: 0.9, weight: 'heavy', cancel: { dodge: 0.55, deflect: 0.6, attack: 0.64 }, rm: 0.2, lunge: [0.1, 0.32, 3], turn: 40,
  trail: [0.28, 0.42], invuln: 0.36, fadeIn: 0.05, sfx: 'swingH' } as MoveDef;

export function useShark(B: Record<string, MoveDef>) {
  B.L1 = G('L1', 'm_club_combo', 0.15, 0.38, 0.533, 0.9, { next: 'L2', heavyBranch: 'H2', active: [0.2, 0.27], end: 0.5, dmg: 8 });
  B.L2 = G('L2', 'm_club_combo', 0.9, 1.12, 1.3, 1.7, { next: 'L3', heavyBranch: 'H2', active: [0.2, 0.27], end: 0.52, dmg: 9 });
  B.L3 = G('L3', 'm_club_combo', 1.7, 1.98, 2.167, 2.55, { next: 'L4', heavyBranch: 'H2', active: [0.22, 0.3], end: 0.56, dmg: 10, posture: 6, arc: 1.9 });
  B.L4 = G('L4', 'fy_sweep', 0.45, 0.8, 1.033, 1.7, { active: [0.3, 0.38], end: 0.82, reach: 3.4, arc: 2.4, dmg: 15, posture: 10, hitstop: 0.11, shake: 0.6, weight: 'heavy',
    cancel: { attack: 0.62, dodge: 0.48, deflect: 0.52 }, lunge: [0.08, 0.32, 3.0] });
  B.H1 = G('H1', 'fy_slam', 0.7, 1.2, 1.5, 2.2, { active: [0.4, 0.48], end: 0.98, reach: 3.4, arc: 1.0, dmg: 20, posture: 13, hitstop: 0.13, shake: 0.85, weight: 'heavy',
    cancel: { attack: 0.75, dodge: 0.58, deflect: 0.62 }, lunge: [0.15, 0.42, 3.2], rm: 0.25 });
  B.H2 = G('H2', 'fy_slam', 1.05, 1.3, 1.5, 2.2, { active: [0.26, 0.34], end: 0.8, reach: 3.4, arc: 1.0, dmg: 18, posture: 12, hitstop: 0.12, shake: 0.8, weight: 'heavy',
    cancel: { attack: 0.6, dodge: 0.45, deflect: 0.5 }, lunge: [0.05, 0.28, 3.0], rm: 0.25 });
  // held: the great spin; a wall of water rolls out from the blade
  B.CH = G('CH', 'fy_spin', 0.6, 1.0, 1.267, 1.95, { active: [0.24, 0.34], end: 0.72, reach: 3.6, arc: 3.14, dmg: 26, posture: 20, hitstop: 0.12, shake: 0.8, weight: 'charged',
    cancel: { attack: 0.58, dodge: 0.44, deflect: 0.48 }, lunge: [0.0, 0.2, 2.0], rm: 0.2 });
  B.FC = G('FC', 'gs_down_slash', 0.35, 0.6, 0.8, 1.2, { active: [0.18, 0.26], end: 0.52, reach: 3.2, dmg: 22, posture: 16, hitstop: 0.12, shake: 0.6, weight: 'heavy' });
  B.SEV = G('SEV', 'gs_jump_attack', 0.25, 0.7, 1.033, 1.9, { active: [0.5, 0.6], end: 1.25, reach: 4, arc: 3.14, dmg: 90, posture: 0, hitstop: 0.2, shake: 1.2, weight: 'heavy', rm: 0.4,
    lunge: [0.1, 0.5, 3.0], invuln: 1.25 });
}

/** a shark built from water: a low-poly body with fins and an open jaw, glassy blue with a white foam rim, trailing spray */
function sharkMesh(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uT; void main(){ vec3 p = position; p.x += sin(p.z * 3.0 - uT * 14.0) * 0.08 * (1.0 + p.z * -0.3);
      vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = normalize(-mv.xyz); vP = p; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uT; uniform float uA; void main(){ float f = pow(max(0.0, 1.0 - abs(dot(normalize(vN), vV))), 2.0);
      float ripple = 0.5 + 0.5 * sin(vP.z * 9.0 + vP.y * 6.0 - uT * 10.0); vec3 deep = vec3(0.05, 0.28, 0.62), light = vec3(0.45, 0.8, 1.0);
      vec3 c = mix(deep, light, f * 0.8 + ripple * 0.15) + vec3(0.9, 0.97, 1.0) * smoothstep(0.55, 0.9, f); gl_FragColor = vec4(c, (0.55 + f * 0.45) * uA); }` });
  const body = new THREE.SphereGeometry(0.5, 14, 10); body.scale(0.75, 0.6, 2.2);
  g.add(new THREE.Mesh(body, mat));
  const fin = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(-w * 0.2, h); s.lineTo(w, 0); s.lineTo(0, 0); return new THREE.ShapeGeometry(s); };
  const dorsal = new THREE.Mesh(fin(0.6, 0.6), mat); dorsal.rotation.y = Math.PI / 2; dorsal.position.set(0, 0.26, 0.1); g.add(dorsal);
  const tail = new THREE.Mesh(fin(0.5, 0.7), mat); tail.rotation.set(0, Math.PI / 2, 0); tail.position.set(0, -0.1, -1.05); g.add(tail);
  const tail2 = tail.clone(); tail2.scale.y = -0.7; tail2.position.y = -0.05; g.add(tail2);
  for (const sd of [-1, 1]) { const pf = new THREE.Mesh(fin(0.45, 0.35), mat); pf.rotation.set(-Math.PI / 2, 0, sd > 0 ? -0.5 : Math.PI + 0.5); pf.position.set(sd * 0.3, -0.18, 0.35); g.add(pf); }
  // teeth: a ring of little white cones at the open jaw
  const tm = new THREE.MeshBasicMaterial({ color: '#f4fbff' });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 4), tm);
    t.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.16 - 0.05, 1.02); t.rotation.set(Math.PI / 2 + Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); g.add(t); }
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), tm); e.position.set(sd * 0.24, 0.08, 0.72); g.add(e); }
  (g as any).mat = mat; g.traverse(o => { o.frustumCulled = false; (o as THREE.Mesh).renderOrder = 4; });
  return g;
}

export class SharkFx {
  private shark: THREE.Group; private t = 9; private fired = false; private hit = false; private spray: Smoke; private from = new THREE.Vector3(); private dir = new THREE.Vector3();
  constructor(private g: Game) {
    this.shark = sharkMesh(); this.shark.visible = false; g.eng.scene.add(this.shark); this.spray = new Smoke(g.eng.scene, [0.55, 0.8, 1.0], 0.5);
  }
  update(dt: number) {
    const g = this.g, p = g.player, raw = g.eng.rawDt ?? dt, m = p.state === 'move' ? p.move : null;
    if (m?.id === 'BOMB') {
      if (!this.fired && p.moveT >= m.active![0]) { this.fired = true; this.hit = false; this.t = 0; this.dir.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); this.from.copy(p.pos).addScaledVector(this.dir, 1.2).setY(1.0);
        g.sfx.play('shWater', 1.3); g.eng.addShake?.(0.5); g.fovKick = Math.max(g.fovKick, 4); this.spray.burst(this.from, 30, 4, 0.5, 0.8, 0.9); }
    } else this.fired = false;
    if (this.t < 1.0) {
      this.t += raw; const k = this.t, grow = Math.min(1, k / 0.15) * 2.2, pos = this.from.clone().addScaledVector(this.dir, k * 16);
      pos.y = 1.0 + Math.sin(k * 9) * 0.15; this.shark.position.copy(pos); this.shark.scale.setScalar(grow); this.shark.rotation.set(0, Math.atan2(this.dir.x, this.dir.z), Math.sin(k * 12) * 0.1);
      this.shark.visible = true; const mat = (this.shark as any).mat as THREE.ShaderMaterial; mat.uniforms.uT.value += raw; mat.uniforms.uA.value = k > 0.8 ? (1 - k) / 0.2 : 1;
      if (Math.random() < 0.8) this.spray.burst(pos.clone().addScaledVector(this.dir, -1.5).setY(0.6), 3, 1.5, 0.4, 0.6, 0.5);
      const b = g.boss; if (!this.hit && b.pos.distanceTo(pos.clone().setY(b.pos.y)) < 2.0) { this.hit = true; g.waveHit(24, b.pos.clone().setY(1.1), 26); g.sfx.play('shSplash', 1.3);
        this.spray.burst(b.pos.clone().setY(1), 50, 6, 0.6, 1.0, 1.2); g.rings.spawn(b.pos.clone().setY(0.05), '#bfe6ff', 0.3, 4.5, 0.45); this.t = Math.max(this.t, 0.8); }
    } else this.shark.visible = false;
    this.spray.update(raw);
  }
}
