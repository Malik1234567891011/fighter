import * as THREE from 'three';
import { Orb, Beam } from '../fx/Orb';
import { Crescent } from '../fx/Crescent';
import type { MoveDef } from './Moves';
import type { Boss } from './Boss';

/** Boss specials: energy beams, thrown crescents and orbs, delayed blast zones, and the blink (vanish, reappear at the player's back).
 *  A move names its special with `fx` and fires it at move time `fxAt`. Everything that reaches the player goes through Game.bossHits,
 *  so deflect / dodge / block rules are the same as for a sword: white specials can be deflected, red ones only dodged. */
export type FxKind = 'beam' | 'wave' | 'orb' | 'orbs' | 'zones' | 'pillar' | 'ring' | 'cross';
type Host = { eng: any; player: any; boss: Boss; mode: string; bossHits(m: MoveDef, now: number): void; rings: any; streaks: any; sparks: any; glints: any; sfx: any; arena: any; ghostsB?: any };

const V = () => new THREE.Vector3();
interface Proj { kind: 'wave' | 'orb'; obj: Crescent | Orb; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; t: number; life: number; r: number; m: MoveDef; done: boolean; home: number; size: number }
interface Zone { pos: THREE.Vector3; r: number; t: number; delay: number; m: MoveDef; done: boolean; col: string; warnT: number }
interface BeamH { from: THREE.Vector3; dir: THREE.Vector3; len: number; t: number; dur: number; r: number; m: MoveDef; hit: boolean; beam: Beam }

export class BossFx {
  projs: Proj[] = []; zones: Zone[] = []; beams: BeamH[] = [];
  charge: Orb; chargeOn = false; chargeHand = 'both';
  pool: { cres: Crescent[]; orbs: Orb[]; beams: Beam[] };
  col = new THREE.Color('#9fd0ff'); edge = new THREE.Color('#ffffff');
  constructor(public g: Host, public scene: THREE.Scene) {
    this.charge = new Orb(scene, '#9fd0ff', 1);
    this.pool = { cres: [], orbs: [], beams: [] };
  }
  /** per boss colours: body and cutting edge */
  theme(core: string, edge = '#ffffff') {
    this.col.set(core); this.edge.set(edge); this.charge.mat.uniforms.uC.value.set(core); (this.charge.glow.material as THREE.SpriteMaterial).color.set(core); this.charge.light.color.set(core);
    for (const b of this.pool.beams) b.mat.uniforms.uC.value.set(core);
    for (const o of this.pool.orbs) { o.mat.uniforms.uC.value.set(core); (o.glow.material as THREE.SpriteMaterial).color.set(core); o.light.color.set(core); }
    this.pool.cres.length = 0;  // crescents bake colours at build: rebuild lazily
  }
  private cres() { let c = this.pool.cres.find(x => !x.on); if (!c) { c = new Crescent(this.scene, [this.col.r, this.col.g, this.col.b], [this.edge.r, this.edge.g, this.edge.b], 0.85, 0.9); c.life = 1.6; c.speed = 0; this.pool.cres.push(c); } return c; }
  private orb() { let o = this.pool.orbs.find(x => !x.group.visible && !this.projs.some(p => p.obj === x)); if (!o) { o = new Orb(this.scene, this.col.getStyle(), 0.8); this.pool.orbs.push(o); } return o; }
  private beam() { let b = this.pool.beams.find(x => !x.mesh.visible && !this.beams.some(h => h.beam === x)); if (!b) { b = new Beam(this.scene, this.col.getStyle()); this.pool.beams.push(b); } return b; }

  hand(b: Boss, which: string) {
    const B = b.model.bones; const r = B.get('hand_r')!.getWorldPosition(V()), l = B.get('hand_l')!.getWorldPosition(V());
    if (which === 'head') { const h = B.get('Head') ?? B.get('head'); if (h) return h.getWorldPosition(V()).addScaledVector(b.forward, 0.25); }  // breath: from the mouth
    return which === 'r' ? r : which === 'l' ? l : which === 'up' ? r.clone().setY(r.y + 0.35) : r.lerp(l, 0.5);
  }
  /** the boss reached the move's fxAt */
  fire(b: Boss, m: MoveDef) {
    const p = this.g.player, f = b.forward, k = m.fx!;
    const at = this.hand(b, m.fxHand ?? (k === 'beam' ? 'both' : 'r'));
    const to = p.pos.clone().sub(b.pos).setY(0).normalize();
    const red = !!m.red;
    if (k === 'beam') {
      const h: BeamH = { from: at.clone(), dir: to.clone().setY(0), len: 0, t: 0, dur: m.fxDur ?? 0.7, r: m.fxR ?? 0.55, m, hit: false, beam: this.beam() };
      this.beams.push(h); this.g.sfx.play('roar', 0.5); this.g.sfx.play('storm', 1.2); this.g.eng.addShake(0.5);
      this.g.rings.spawn(at.clone(), this.col.getStyle(), 0.2, 2.4, 0.35, to.clone());
    } else if (k === 'wave' || k === 'cross') {
      const n = k === 'cross' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const c = this.cres(); const tilt = (m.fxTilt ?? 0) + (k === 'cross' ? (i ? 0.7 : -0.7) : 0);
        c.fire(b.pos, Math.atan2(to.x, to.z), m.fxY ?? 1.1, tilt); c.mesh.scale.setScalar(m.fxSize ?? 1); c.t = 0;
        this.projs.push({ kind: 'wave', obj: c, pos: c.mesh.position, dir: to.clone(), speed: m.fxSpeed ?? 15, t: 0, life: 1.6, r: 1.0 * (m.fxSize ?? 1), m, done: false, home: 0, size: m.fxSize ?? 1 });
      }
      this.g.sfx.play('swingC', 1.1);
    } else if (k === 'orb' || k === 'orbs') {
      const n = k === 'orbs' ? (m.fxN ?? 3) : 1;
      for (let i = 0; i < n; i++) {
        const o = this.orb(); const d = to.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), n > 1 ? (i - (n - 1) / 2) * 0.28 : 0);
        const pos = at.clone(); const size = m.fxSize ?? 0.3;
        this.projs.push({ kind: 'orb', obj: o, pos, dir: d, speed: (m.fxSpeed ?? 13) * (1 + i * 0.06), t: -i * 0.08, life: 2.2, r: size + 0.45, m, done: false, home: m.fxHome ?? 0.6, size });
      }
      this.g.sfx.play('zap', 1.1);
    } else if (k === 'zones' || k === 'pillar' || k === 'ring') {
      const n = k === 'zones' ? (m.fxN ?? 3) : 1; const col = red ? '#ff3a2a' : this.col.getStyle();
      for (let i = 0; i < n; i++) {
        const lead = p.vel.clone().multiplyScalar(0.35);
        const pos = k === 'ring' ? b.pos.clone() : i === 0 ? p.pos.clone().add(lead) : p.pos.clone().add(V().set((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5));
        pos.y = 0;
        this.zones.push({ pos, r: m.fxR ?? (k === 'ring' ? 4.2 : 1.6), t: -i * (m.fxGap ?? 0.18), delay: m.fxDelay ?? 0.8, m, done: false, col, warnT: 0 });
      }
    }
  }
  /** wind-up glow in the hands for beam/orb moves */
  windup(b: Boss | null, dt: number, now: number) {
    const m = b && b.state === 'attack' ? b.move : null;
    const on = !!m && (m.fx === 'beam' || m.fx === 'orb' || m.fx === 'orbs') && m.fxAt !== undefined && b!.moveT < m.fxAt;
    if (!on) { this.charge.hide(); return; }
    const k = THREE.MathUtils.clamp(b!.moveT / m!.fxAt!, 0, 1);
    const at = this.hand(b!, m!.fxHand ?? (m!.fx === 'beam' ? 'both' : 'r'));
    const big = m!.fxCharge ?? (m!.fx === 'beam' ? 0.32 : (m!.fxSize ?? 0.3));
    this.charge.set(at, big * (0.2 + 0.8 * k * k) * (0.92 + 0.08 * Math.sin(now * 40)), 0.6 + 1.2 * k, now);
    if (Math.random() < dt * 30 * k) this.g.sparks.emit(at.clone().add(V().randomDirection().multiplyScalar(0.6)), 1, -2, this.col.getStyle(), { size: 0.025, life: 0.25, grav: 0 });
  }
  update(dt: number, now: number) {
    const g = this.g, p = g.player, live = g.mode === 'fight';
    this.windup(g.boss, dt, now);
    // beams: grow out fast, hold, then thin out; hurt anyone across their line while they're thick
    for (const h of this.beams) {
      h.t += dt; const k = h.t / h.dur; const grow = Math.min(1, h.t / 0.12); h.len = 22 * grow;
      const thin = k < 0.75 ? 1 : Math.max(0, 1 - (k - 0.75) / 0.25);
      const end = h.from.clone().addScaledVector(h.dir, h.len);
      h.beam.set(h.from, end, h.r * thin * (0.9 + 0.1 * Math.sin(now * 60)), 1.4 * thin, now);
      if (live && !h.hit && thin > 0.4) {
        const rel = p.pos.clone().setY(h.from.y).sub(h.from), along = rel.dot(h.dir);
        if (along > 0 && along < h.len && rel.addScaledVector(h.dir, -along).length() < h.r + 0.35) { h.hit = true; g.bossHits(h.m, now); }
      }
      if (Math.random() < dt * 40 * thin) g.sparks.emit(h.from.clone().addScaledVector(h.dir, Math.random() * h.len), 1, 3, this.col.getStyle(), { size: 0.03, life: 0.3, grav: 0 });
      if (k >= 1) h.beam.mesh.visible = false;
    }
    this.beams = this.beams.filter(h => h.t < h.dur);
    // projectiles
    for (const q of this.projs) {
      q.t += dt; if (q.t < 0) continue;
      if (q.kind === 'orb' && q.home > 0) { const want = p.pos.clone().setY(1.1).sub(q.pos).normalize(); q.dir.lerp(want, Math.min(1, dt * q.home)).normalize(); }
      q.pos.addScaledVector(q.dir, q.speed * dt);
      if (q.kind === 'orb') { const o = q.obj as Orb; o.set(q.pos, q.size * Math.min(1, q.t * 8), 1.4, now); if (q.pos.y > 1.1) q.pos.y += (1.1 - q.pos.y) * Math.min(1, dt * 3); }
      else { const c = q.obj as Crescent; c.t = q.t; c.mat.uniforms.uA.value = Math.min(1, q.t * 10) * (1 - Math.max(0, q.t - q.life + 0.3) / 0.3); c.mat.uniforms.uT.value = now; }
      const d = p.pos.clone().setY(q.pos.y).distanceTo(q.pos);
      if (live && !q.done && d < q.r) { q.done = true; g.bossHits(q.m, now); this.pop(q.pos.clone()); }
      if (q.t > q.life || Math.hypot(q.pos.x, q.pos.z) > 30) q.done = true;
      if (q.done) { if (q.kind === 'orb') (q.obj as Orb).hide(); else { (q.obj as Crescent).mesh.visible = false; (q.obj as Crescent).t = 99; } }
    }
    this.projs = this.projs.filter(q => !q.done);
    // zones: a warning ring that tightens, then the blast
    for (const z of this.zones) {
      z.t += dt; if (z.t < 0) continue;
      z.warnT -= dt; if (z.warnT <= 0 && z.t < z.delay) { z.warnT = 0.16; g.rings.spawn(z.pos.clone().setY(0.04), z.col, z.r * (1 - z.t / z.delay * 0.4), z.r * 0.98, 0.18, new THREE.Vector3(0, 1, 0)); }
      if (z.t >= z.delay && !z.done) {
        z.done = true; const kind = z.m.fx;
        g.rings.spawn(z.pos.clone().setY(0.05), '#ffffff', 0.2, z.r * 1.2, 0.3, new THREE.Vector3(0, 1, 0));
        g.streaks.emit(z.pos.clone().setY(0.2), new THREE.Vector3(0, 1, 0), kind === 'pillar' ? 60 : 30, kind === 'pillar' ? 22 : 12, this.col.getStyle(), { spread: 0.25, life: 0.4 });
        g.sparks.emit(z.pos.clone().setY(0.3), 20, 6, this.edge.getStyle(), { size: 0.04, life: 0.5, grav: 6 });
        g.eng.addShake(0.45); g.sfx.play('hitH', 0.9); g.arena.ring?.(0.3);
        if (live && p.pos.clone().setY(0).distanceTo(z.pos) < z.r + 0.3) g.bossHits(z.m, now);
      }
    }
    this.zones = this.zones.filter(z => !z.done);
  }
  pop(at: THREE.Vector3) { this.g.sparks.emit(at, 18, 5, this.col.getStyle(), { size: 0.035, life: 0.4, grav: 2 }); this.g.rings.spawn(at, this.edge.getStyle(), 0.1, 1.2, 0.18); }
  clear() {
    for (const q of this.projs) { if (q.kind === 'orb') (q.obj as Orb).hide(); else (q.obj as Crescent).mesh.visible = false; }
    for (const h of this.beams) h.beam.mesh.visible = false;
    this.projs = []; this.zones = []; this.beams = []; this.charge.hide();
  }
}

/* ---------------- boss weapons ---------------- */
import type { Weapon } from './Weapon';
const std = (c: string, m = 0.2, r = 0.6, e?: string) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...(e ? { emissive: e, emissiveIntensity: 0.4 } : {}) });
/** a slab of a sword, straight and broad, no guard: silver body, dark spine, black wrapped grip with a trailing cloth */
export function makeBigBlade(): Weapon {
  const g = new THREE.Group(); const L = 1.42, W = 0.105;
  const sh = new THREE.Shape(); sh.moveTo(-W, 0); sh.lineTo(W * 0.9, 0); sh.lineTo(W, L - 0.22); sh.lineTo(W * 0.2, L); sh.lineTo(-W, L - 0.05); sh.lineTo(-W, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 1 });
  { const p = geo.attributes.position; const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = (p.getX(i) + W) / (2 * W); const k = x < 0.18 ? 0.25 : x > 0.86 ? 1.25 : 0.75; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const steel = new THREE.MeshStandardMaterial({ color: '#8a8f98', metalness: 0.85, roughness: 0.38, vertexColors: true, emissive: '#0c0d10', emissiveIntensity: 0.4 });
  const blade = new THREE.Mesh(geo, steel); blade.position.z = -0.005; blade.castShadow = true; g.add(blade);
  const edgeM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfd8e6') });
  const e = new THREE.Mesh(new THREE.BoxGeometry(0.004, L - 0.25, 0.012), edgeM); e.position.set(W * 0.95, (L - 0.25) / 2, 0); g.add(e);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.02, 0.36, 10), std('#141416', 0, 0.95)); grip.position.y = -0.18; grip.castShadow = true; g.add(grip);
  for (let i = 0; i < 9; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.002), std('#3a3a40', 0, 0.9)); d.rotation.z = Math.PI / 4; d.position.set(0, -0.03 - i * 0.036, 0.0185); g.add(d); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16), std('#888', 0.9, 0.3)); ring.position.y = -0.38; g.add(ring);
  return { obj: g, base: new THREE.Vector3(0, 0.12, 0), tip: new THREE.Vector3(0, L, 0), length: L, glow: [edgeM] };
}
/** a short hooked blade: a long dagger with a forked crossguard and a ring at the pommel */
export function makeKnife(): Weapon {
  const g = new THREE.Group(); const L = 0.5, W = 0.026;
  const sh = new THREE.Shape(); sh.moveTo(-W, 0); sh.lineTo(W, 0); sh.lineTo(W * 0.8, L * 0.7); sh.lineTo(0, L); sh.lineTo(-W * 0.6, L * 0.75); sh.lineTo(-W * 1.6, L * 0.62); sh.lineTo(-W, L * 0.5); sh.lineTo(-W, 0);
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 }), std('#b9bcc4', 0.85, 0.28, '#111')); blade.position.z = -0.003; blade.castShadow = true; g.add(blade);
  const edgeM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8e0ff') });
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.02), std('#2a2a30', 0.7, 0.4)); guard.position.y = 0.008; g.add(guard);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.06, 0.014), std('#2a2a30', 0.7, 0.4)); f.position.set(s * 0.075, 0.035, 0); f.rotation.z = -s * 0.4; g.add(f); }
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.16, 10), std('#4a3a5a', 0, 0.9)); grip.position.y = -0.08; g.add(grip);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 16), std('#2a2a30', 0.7, 0.4)); ring.position.y = -0.19; g.add(ring);
  return { obj: g, base: new THREE.Vector3(0, 0.03, 0), tip: new THREE.Vector3(0, L, 0), length: L, glow: [edgeM] };
}
/** a war fan: a broad rounded iron-framed paddle on a long haft (held in the left hand) */
export function makeGunbai(): Weapon {
  const g = new THREE.Group(); const H = 0.62;
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.62, 10), std('#2b1d18', 0, 0.8)); haft.position.y = 0.05; haft.castShadow = true; g.add(haft);
  const disc = new THREE.Shape(); disc.absellipse(0, 0, 0.3, 0.36, 0, Math.PI * 2, false, 0);
  const fan = new THREE.Mesh(new THREE.ExtrudeGeometry(disc, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 40 }), std('#d9c9a8', 0.1, 0.7));
  fan.position.set(0, H, -0.01); fan.castShadow = true; g.add(fan);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 6, 60), std('#3a1214', 0.5, 0.4)); rim.scale.set(0.31, 0.37, 1); rim.position.set(0, H, 0); g.add(rim);
  for (const z of [0.022, -0.022]) { // three dark marks on each face
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.4; const d = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), new THREE.MeshStandardMaterial({ color: '#241414', roughness: 0.8, side: THREE.DoubleSide })); d.position.set(Math.cos(a) * 0.15, H + Math.sin(a) * 0.17, z); g.add(d); }
    const c = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.215, 48), new THREE.MeshStandardMaterial({ color: '#7a1c1c', roughness: 0.6, side: THREE.DoubleSide })); c.position.set(0, H, z); g.add(c);
  }
  const edgeM = new THREE.MeshBasicMaterial({ color: '#ff8a5a' });
  return { obj: g, base: new THREE.Vector3(0, 0.35, 0), tip: new THREE.Vector3(0, H + 0.36, 0), length: H + 0.36, glow: [edgeM] };
}
