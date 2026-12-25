import * as THREE from 'three';
import { Orb, Beam, Shell } from '../fx/Orb';
import { attachLimb } from './Weapon';
import { impactFrame, DOT } from '../fx/Fx';
import type { MoveDef } from './Moves';

/** THE BOUNDLESS: the blindfolded one. Fists, and a technique that bends the space around him.
 *  - Stillness (deflect): blows stop just short of him, in a ripple of bent light.
 *  - Draw (technique, I): a blue point opens on the enemy and drags them into his fist.
 *  - Repel (held heavy): a red point at his fingertip, released as a blast that throws them away.
 *  - Blink (flash counter): he is simply somewhere else.
 *  - Hollow (severance): the void opens; blue and red are brought together into a violet sphere that erases what it passes. */
export const BD_COL = { blue: '#4f8dff', blueHot: '#bcd6ff', red: '#ff2a3a', redHot: '#ffc2b8', purple: '#a04bff', purpleHot: '#f0d8ff', white: '#f4f7ff' };

/** which limb strikes in each move (the invisible limb weapon rides it, so trails and contact follow the fist or foot) */
export const BD_LIMB: Record<string, string> = { L1: 'hand_l', L2: 'hand_r', L3: 'foot_r', L4: 'foot_r', H1: 'hand_r', H2: 'hand_r', CH: 'hand_r', FC: 'foot_r', SEV: 'hand_r', DRAW: 'hand_r' };

const V = () => new THREE.Vector3();
const sm = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class BoundlessFx {
  blue: Orb; red: Orb; purple: Orb; beam: Beam; blueL: Orb;
  shell: Shell; t = 0; voidEl: HTMLDivElement; voidK = 0; dome: THREE.Mesh; voidHid = false; fog: THREE.Fog | THREE.FogExp2 | null;
  private fired = new Set<string>();   // one-shot beats per move instance
  private moveKey = ''; private beamT = -1; private beamA = V(); private beamB = V();
  private purplePos = V(); private purpleVel = V(); private purpleLive = false; private purpleT = 0;
  private pullFrom: THREE.Vector3 | null = null;
  constructor(public g: any) {
    const sc = g.eng.scene as THREE.Scene;
    this.blue = new Orb(sc, BD_COL.blue); this.blueL = new Orb(sc, BD_COL.blue); this.red = new Orb(sc, BD_COL.red); this.purple = new Orb(sc, BD_COL.purple, 1.6);
    this.beam = new Beam(sc, BD_COL.red);
    this.voidEl = document.createElement('div');
    this.voidEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;z-index:5;mix-blend-mode:screen;background-size:cover;background-position:center';
    this.voidEl.style.backgroundImage = `url(${voidTexture()})`; document.body.appendChild(this.voidEl);
    // the void itself: a dome just inside the arena's edge, so everything beyond the floor is gone and only the two of them remain
    const dm = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { uA: { value: 0 }, uT: { value: 0 } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uA; uniform float uT; varying vec3 vD;
        float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){
          vec3 d = normalize(vD);
          float neb = n3(d*3.0 + uT*0.05)*0.6 + n3(d*7.0 - uT*0.08)*0.4;
          vec3 col = mix(vec3(0.0,0.0,0.02), vec3(0.06,0.07,0.22), smoothstep(0.35,0.95,neb)) + vec3(0.12,0.04,0.22)*smoothstep(0.7,1.0,neb);
          vec3 c = floor(d*160.0); float st = h(c); float tw = 0.6+0.4*sin(uT*6.0+st*40.0);
          col += vec3(0.8,0.88,1.0) * step(0.985, st) * tw * 1.6;
          vec3 c2 = floor(d*60.0); col += vec3(1.0) * step(0.997, h(c2+3.0)) * 2.5;
          float ang = atan(d.z, d.x); float streak = step(0.93, h(vec3(floor(ang*90.0),0.0,0.0)));
          float fall = fract(d.y*1.5 + uT*1.6 + h(vec3(floor(ang*90.0),1.0,0.0)));
          col += vec3(0.75,0.85,1.0) * streak * smoothstep(0.85,1.0,fall) * 1.4;
          gl_FragColor = vec4(col, uA); }` });
    this.fog = sc.fog; this.shell = new Shell(sc, BD_COL.blue);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10.3, 48, 24), dm); this.dome.renderOrder = -1; this.dome.visible = false; this.dome.frustumCulled = false; sc.add(this.dome);
  }
  get p() { return this.g.player; } get b() { return this.g.boss; }
  bone(n: string) { return this.p.model.bones.get(n) as THREE.Bone | undefined; }
  /** fingertip of the right index (the red point lives here) */
  tip(side: 'r' | 'l' = 'r') { const b = this.bone('index_03_' + side) ?? this.bone('hand_' + side)!; return b.getWorldPosition(V()); }
  palm(side: 'r' | 'l') { const h = this.bone('hand_' + side)!, m = this.bone('middle_01_' + side); const a = h.getWorldPosition(V()); return m ? a.lerp(m.getWorldPosition(V()), 0.6) : a; }
  chest() { return this.p.pos.clone().setY(1.35); }
  bossChest() { return this.b.pos.clone().setY(1.4 * (this.b.def?.scale ?? 1)); }
  once(k: string) { if (this.fired.has(k)) return false; this.fired.add(k); return true; }

  /** player events */
  ev(e: string, data?: any) {
    const p = this.p;
    if (e === 'swing' && data) { attachLimb(p.model, p.weapon, BD_LIMB[data.id] ?? 'hand_r'); this.fired.clear(); this.moveKey = data.id + ':' + this.g.eng.simTime.toFixed(3); this.pullFrom = null; if (data.id === 'SEV') this.eyes(1.6, false); }
    if (e === 'charged') { this.g.sfx.play('bdHum', 1); this.g.glints.spawn(() => this.tip(), BD_COL.redHot, 0.9, 0.25, DOT()); }
    if (e === 'dodge') { this.g.ghosts.snap(0.2, 0.16); }
  }

  /** sim step: things that move bodies (the pull) */
  sim(dt: number) {
    const p = this.p, b = this.b, m = p.move;
    if (p.state !== 'move' || !m) return;
    if (m.id === 'DRAW') {   // the blue point drags the enemy in front of his fist
      const t = p.moveT, a0 = 0.1, a1 = m.active![0] - 0.02;
      if (t >= a0 && t <= a1 + 0.02) {
        if (!this.pullFrom) this.pullFrom = b.pos.clone();
        const fwd = b.pos.clone().sub(p.pos).setY(0); const d = fwd.length(); fwd.normalize();
        const goal = p.pos.clone().addScaledVector(fwd, 1.55); const k = sm((t - a0) / (a1 - a0));
        const want = this.pullFrom!.clone().lerp(goal, k * k);
        if (d > 1.5) { b.pos.x = want.x; b.pos.z = want.z; }
      }
    }
    if (m.id === 'FC' && this.once('blink')) {   // blink: gone, and already at his flank
      const from = p.pos.clone(); this.g.ghosts.snap(0.3, 0.3);
      const to = b.pos.clone().sub(p.pos).setY(0); const d = to.length(); to.normalize();
      const side = new THREE.Vector3(to.z, 0, -to.x).multiplyScalar(Math.random() < 0.5 ? 0.5 : -0.5);
      const at = b.pos.clone().addScaledVector(to, -1.35).add(side); if (d > 1.6) { p.pos.x = at.x; p.pos.z = at.z; p.prevPos.copy(p.pos); }
      this.g.rings.spawn(from.setY(0.06), BD_COL.blueHot, 0.6, 0.05, 0.22); this.g.rings.spawn(p.pos.clone().setY(0.06), BD_COL.blue, 0.1, 1.6, 0.3);
      this.g.sparks.emit(p.pos.clone().setY(1.2), 18, 3, BD_COL.blueHot, { size: 0.03, life: 0.35, grav: 0 });
      this.g.sfx.play('bdBlink', 1); this.g.fovKick = Math.max(this.g.fovKick, 3);
    }
  }

  update(dt: number) {
    const g = this.g, p = this.p, m = p.state === 'move' ? p.move as MoveDef | null : null, t = p.moveT, raw = g.eng.rawDt ?? dt;
    this.t += raw;
    { // turn him so the striking hand or foot lands on the enemy, not beside him
      let want = 0; if (m?.aim && m.active) { const a0 = m.active[0], k = t < a0 ? Math.min(1, t / Math.max(0.06, a0 * 0.8)) : t < m.active[1] + 0.05 ? 1 : Math.max(0, 1 - (t - m.active[1] - 0.05) / Math.max(0.1, m.end - m.active[1])); want = -m.aim * Math.PI / 180 * 0.9 * k * k * (3 - 2 * k); }
      p.yawFix += (want - p.yawFix) * Math.min(1, raw * 20); }
    { const gs = p.state === 'guard' || p.state === 'blockstun' || p.state === 'deflected'; this.shell.update(raw, p.pos.clone().setY(1.0), 1.15, gs ? 1 : 0, this.t); }
    let blue = 0, blueR = 0, red = 0, redR = 0, blueL = 0, blueLR = 0;
    let blueAt = V(), redAt = V(), blueLAt = V();
    // ---------------- Repel (charge then release)
    if (p.state === 'charge') {
      const k = Math.min(1, p.chargeT / 1.0); red = 0.6 + 0.9 * k; redR = 0.03 + 0.1 * k * (0.9 + 0.1 * Math.sin(this.t * 40));
      redAt = this.tip().addScaledVector(this.fwd(), 0.06);
      if (Math.random() < 0.5 + k * 0.5) { const o = V().randomDirection().multiplyScalar(0.35 + 0.4 * Math.random()); const s = redAt.clone().add(o); g.sparks.emit(s, 1, 3.5, Math.random() < 0.5 ? BD_COL.red : BD_COL.redHot, { dir: o.clone().negate().normalize(), spread: 0.05, size: 0.018, life: 0.12, grav: 0 }); }
      g.zap?.(raw, 4 + k * 8, 0.3 + 0.3 * k);
    }
    if (m?.id === 'CH') {
      const a = m.active![0];
      if (t < a) { const k = t / a; red = 1.6; redR = 0.13 + 0.05 * k; redAt = this.tip().addScaledVector(this.fwd(), 0.06); }
      else if (this.once('fire')) this.fireRed();
    }
    if (m?.id === 'H1' || m?.id === 'H2') {   // palm strike: a small red flare that pops on contact
      const a = m.active![0]; if (t < a + 0.04) { red = 0.9 * sm(t / a); redR = 0.05; redAt = this.palm('r').addScaledVector(this.fwd(), 0.08); }
    }
    // ---------------- Draw (blue point on the enemy)
    if (m?.id === 'DRAW') {
      const a = m.active![0];
      if (t < a + 0.03) {
        const k = sm(t / 0.16); blue = 1.4 * k; blueR = 0.06 + 0.3 * k * (0.92 + 0.08 * Math.sin(this.t * 35)); blueAt = this.bossChest();
        // space being pulled in: streaks converging on the point, rings collapsing
        for (let i = 0; i < 3; i++) { const o = V().randomDirection().multiplyScalar(1.2 + Math.random() * 1.6); g.sparks.emit(blueAt.clone().add(o), 1, 6 + Math.random() * 3, Math.random() < 0.6 ? BD_COL.blueHot : BD_COL.white, { dir: o.clone().negate().normalize(), spread: 0.02, size: 0.022, life: 0.22, grav: 0 }); }
        if (this.once('ring0')) { g.rings.spawn(blueAt.clone(), BD_COL.blue, 3.2, 0.2, 0.3, this.fwd()); g.sfx.play('bdBlue', 1); g.fovKick = Math.max(g.fovKick, -3); }
        if (t > 0.18 && this.once('ring1')) g.rings.spawn(blueAt.clone(), BD_COL.blueHot, 2.4, 0.1, 0.24, this.fwd());
        // the fist, charged blue as it comes
        blueL = 0.8 * sm((t - 0.15) / 0.15); blueLR = 0.06; blueLAt = this.palm('r');
      }
    }
    // ---------------- Hollow (severance)
    if (m?.id === 'SEV') this.hollow(m, t, raw);
    else { this.voidK = Math.max(0, this.voidK - raw * 2.5); }
    if (this.purpleLive) this.flyPurple(raw);
    else if (m?.id !== 'SEV') this.purple.hide();
    // ---------------- Blink trail (flash counter): afterimages through the kick
    if (m?.id === 'FC' && t < m.active![1]) { g.ghostT = (g.ghostT ?? 0) - raw; if (g.ghostT <= 0) { g.ghostT = 0.06; g.ghosts.snap(0.12, 0.14); } }

    if (m?.id !== 'SEV') {
      if (red > 0) this.red.set(redAt, redR, red, this.t); else this.red.hide();
      if (blue > 0) this.blue.set(blueAt, blueR, blue, this.t); else this.blue.hide();
      if (blueL > 0) this.blueL.set(blueLAt, blueLR, blueL, this.t); else this.blueL.hide();
    }
    // the red beam decays on its own
    if (this.beamT >= 0) { this.beamT += raw; const k = this.beamT / 0.32; const a = Math.max(0, 1 - k);
      this.beam.set(this.beamA, this.beamB, 0.17 * (1 + k * 1.4) * (0.85 + 0.15 * Math.sin(this.t * 80)), a * 1.6, this.t); if (k >= 1) { this.beamT = -1; this.beam.set(this.beamA, this.beamB, 0, 0, 0); } }
    this.voidEl.style.opacity = String(Math.min(1, this.voidK) * 0.0);
    const dmm = this.dome.material as THREE.ShaderMaterial; dmm.uniforms.uA.value = Math.min(1, this.voidK); dmm.uniforms.uT.value = this.t; this.dome.visible = this.voidK > 0.01;
    this.dome.position.set(0, 0, 0);
    this.g.arena.setVoid(this.voidK > 0.5);
  }
  fwd() { return this.b.pos.clone().sub(this.p.pos).setY(0).normalize(); }

  fireRed() {
    const g = this.g, a = this.tip(), dir = this.bossChest().sub(a).normalize(), b = a.clone().addScaledVector(dir, 11);
    this.beamA.copy(a); this.beamB.copy(b); this.beamT = 0;
    g.sfx.play('bdRed', 1); g.eng.addShake(0.7); g.fovKick = Math.max(g.fovKick, 6); g.eng.kick.addScaledVector(dir, -0.15);
    g.rings.spawn(a.clone(), BD_COL.redHot, 0.05, 0.9, 0.2, dir);
    g.streaks.emit(a, dir, 40, 26, BD_COL.redHot, { spread: 0.12, life: 0.25 });
    g.sparks.emit(a, 26, 6, BD_COL.red, { dir, spread: 0.5, size: 0.035, life: 0.4, grav: 0 });
    // a corridor of shock rings racing down the line: reads even from straight behind him
    for (let i = 1; i <= 5; i++) { const at = a.clone().addScaledVector(dir, i * 1.9); setTimeout(() => g.rings.spawn(at, i % 2 ? BD_COL.red : BD_COL.redHot, 0.15, 0.7 + i * 0.12, 0.22, dir), i * 22); }
    g.glints.spawn(() => a, BD_COL.redHot, 1.1, 0.12, DOT());
    this.red.hide(); impactFrame(g.canvas, 30, 'white');
  }

  hollow(m: MoveDef, t: number, raw: number) {
    const g = this.g, a = m.active![0], launch = a - 0.22;
    // the void opens for a breath
    this.voidK = t < 0.12 ? t / 0.12 : t < m.end - 0.3 ? 1 : Math.max(0, 1 - (t - (m.end - 0.3)) / 0.3);
    if (this.once('void')) { g.sfx.play('bdVoid', 1); g.sfx.duck?.(0.5, 1.6); g.eng.dip?.(0.4, 0.3); }
    const grow = sm((t - 0.15) / 0.35), merge = sm((t - (launch - 0.28)) / 0.28);
    const lp = this.palm('l'), rp = this.palm('r'), mid = this.chest().addScaledVector(this.fwd(), 0.55);
    if (t < launch) {
      if (merge < 1) {
        this.blueL.set(lp.lerp(mid, merge), 0.05 + 0.1 * grow, 1.5 * grow, this.t);
        this.red.set(rp.lerp(mid, merge), 0.05 + 0.1 * grow, 1.5 * grow, this.t);
        if (grow > 0.2) { // the two points pull a ribbon of sparks between them
          const A = this.blueL.group.position, B = this.red.group.position; const s = A.clone().lerp(B, Math.random()); g.sparks.emit(s, 1, 1, Math.random() < 0.5 ? BD_COL.blueHot : BD_COL.redHot, { size: 0.02, life: 0.2, grav: 0 });
        }
      }
      if (merge > 0.6) { const k = (merge - 0.6) / 0.4; this.purple.set(mid, 0.1 + 0.22 * k, 1.8 * k, this.t); if (this.once('merge')) { g.sfx.play('bdMerge', 1); g.rings.spawn(mid.clone(), BD_COL.purpleHot, 0.1, 1.8, 0.3, this.fwd()); } }
      if (merge >= 1) { this.blueL.hide(); this.red.hide(); }
      if (t > 0.3 && Math.random() < 0.6) { const o = V().randomDirection().multiplyScalar(1.5 + Math.random()); g.sparks.emit(mid.clone().add(o), 1, 5, BD_COL.purpleHot, { dir: o.clone().negate().normalize(), spread: 0.02, size: 0.02, life: 0.25, grav: 0 }); }
    } else if (this.once('launch')) {
      this.blueL.hide(); this.red.hide();
      this.purplePos.copy(mid); this.purpleVel.copy(this.bossChest().sub(mid).setY(0).normalize().multiplyScalar(26)); this.purpleLive = true; this.purpleT = 0;
      g.sfx.play('bdPurple', 1); g.eng.addShake(1); g.fovKick = Math.max(g.fovKick, 8); impactFrame(g.canvas, 40, 'invert');
    }
  }
  flyPurple(raw: number) {
    const g = this.g; this.purpleT += raw; this.purplePos.addScaledVector(this.purpleVel, raw);
    const r = 0.35 + Math.min(1.0, this.purpleT * 5);
    this.purple.set(this.purplePos, r, 2.2 * Math.max(0, 1 - Math.max(0, this.purpleT - 0.55) / 0.3), this.t);
    // erases: a violet wake and the floor torn up beneath it
    if (Math.random() < 0.9) g.streaks.emit(this.purplePos.clone(), this.purpleVel.clone().normalize().negate(), 3, 8, BD_COL.purpleHot, { spread: 0.6, life: 0.3 });
    if (Math.random() < 0.5) g.sparks.emit(this.purplePos.clone().setY(0.1), 2, 3, BD_COL.purple, { size: 0.04, life: 0.5, grav: 2 });
    if (this.purpleT > 0.85 || this.purplePos.length() > 30) { this.purpleLive = false; this.purple.hide(); }
  }

  /** a landed hit: violet-white, sharp */
  hit(m: MoveDef, at: THREE.Vector3, sw: THREE.Vector3) {
    const g = this.g, heavy = m.weight !== 'light';
    g.rings.spawn(at.clone(), heavy ? BD_COL.blueHot : BD_COL.white, 0.05, heavy ? 1.2 : 0.6, heavy ? 0.22 : 0.14, this.fwd());
    if (m.id === 'DRAW') {   // the point collapses into the blow
      this.blue.hide(); g.sfx.play('bdHitBlue', 1); g.streaks.emit(at, this.fwd(), 40, 18, BD_COL.blueHot, { spread: 0.5, life: 0.3 });
      g.rings.spawn(at.clone(), BD_COL.blue, 0.2, 1.6, 0.3, this.fwd()); impactFrame(g.canvas, 35, 'white'); g.eng.dip?.(0.2, 0.12);
      this.b.push.addScaledVector(this.fwd(), 4);
    }
    if (m.id === 'CH') { g.sfx.play('bdHitRed', 1); this.b.push.addScaledVector(this.fwd(), 9); g.sparks.emit(at, 30, 7, BD_COL.redHot, { size: 0.04, life: 0.5, grav: 1 }); g.rings.spawn(at.clone(), BD_COL.red, 0.2, 1.8, 0.3, this.fwd()); g.eng.dip?.(0.25, 0.14); }
    if (m.id === 'H1' || m.id === 'H2') {   // the palm lands and a little Repel goes off in it: a red pulse that throws him back
      const f = this.fwd(); this.red.set(at, 0.22, 2.4, this.t); setTimeout(() => this.red.hide(), 70);
      g.rings.spawn(at.clone(), BD_COL.redHot, 0.05, 1.0, 0.16, f); g.rings.spawn(at.clone().addScaledVector(f, 0.6), BD_COL.red, 0.15, 1.5, 0.22, f);
      setTimeout(() => g.rings.spawn(at.clone().addScaledVector(f, 1.4), BD_COL.red, 0.2, 1.9, 0.25, f), 35);
      g.streaks.emit(at, f, 34, 20, BD_COL.redHot, { spread: 0.35, life: 0.22 }); g.sparks.emit(at, 18, 5, BD_COL.redHot, { dir: f, spread: 0.6, size: 0.03, life: 0.35, grav: 0 });
      g.sfx.play('bdHitRed', 0.55); g.eng.kick.addScaledVector(f, -0.08); g.fovKick = Math.max(g.fovKick ?? 0, 3); impactFrame(g.canvas, 22, 'white');
      this.b.push.addScaledVector(f, 5.5); }
    if (m.id === 'FC') { g.sfx.play('bdHitBlue', 0.8); g.streaks.emit(at, sw, 30, 16, BD_COL.blueHot, { spread: 0.4, life: 0.25 }); }
    if (m.id === 'SEV') { this.purpleLive = false; this.purple.set(at, 2.6, 3, this.t); this.purpleT = 0.6; this.purpleLive = true; this.purplePos.copy(at); this.purpleVel.multiplyScalar(0.25);
      g.sfx.play('bdErase', 1); impactFrame(g.canvas, 60, 'white'); g.streaks.emit(at, this.fwd(), 90, 26, BD_COL.purpleHot, { spread: 0.9, life: 0.45 }); g.rings.spawn(at.clone().setY(0.06), BD_COL.purple, 0.5, 7, 0.6); }
  }
  /** Stillness: the blow stops a hand's width from him */
  deflect(perfect: boolean) {
    const g = this.g, at = this.p.pos.clone().addScaledVector(this.fwd(), 0.55).setY(1.3), f = this.fwd();
    // the blow stops a hand's width from him: the barrier lights up where it was touched
    const toBoss = g.boss.pos.clone().sub(this.p.pos).setY(0.25).normalize(); this.shell.hit(toBoss);
    g.eng.addHitstop(perfect ? 0.16 : 0.08); g.eng.dip?.(perfect ? 0.25 : 0.5, perfect ? 0.35 : 0.18);
    g.rings.spawn(at.clone(), BD_COL.blueHot, 0.05, perfect ? 1.5 : 0.9, perfect ? 0.35 : 0.22, f);
    g.rings.spawn(at.clone(), BD_COL.white, 0.02, perfect ? 0.9 : 0.5, 0.18, f);
    if (perfect) { g.rings.spawn(at.clone(), BD_COL.blue, 0.3, 2.6, 0.5, f); this.blue.set(at, 0.18, 1.2, this.t); setTimeout(() => this.blue.hide(), 90); g.sfx.play('bdStill', 1); }
    else g.sfx.play('bdStill', 0.6);
    g.glints.spawn(() => at, BD_COL.blueHot, perfect ? 1.1 : 0.6, 0.12, DOT());
  }
  /** victory: the blindfold comes down and the eyes catch the light */
  /** the eyes behind the blindfold: two cold points that follow his head */
  eyes(life = 0.9, sound = true) {
    const h = this.bone('Head'); if (!h) return; const g = this.g, root = this.p.model.root;
    for (const sd of [-1, 1]) g.glints.spawn(() => { const c = h.getWorldPosition(V()); const side = new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion), f = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
      return c.addScaledVector(side, 0.034 * sd).addScaledVector(f, 0.1).add(new THREE.Vector3(0, 0.07, 0)); }, '#9fd8ff', 0.35, life, DOT());
    if (sound) g.sfx.play('bdStill', 0.5);
  }

}

/** the void: black, with a field of stars and long white streaks pouring toward the centre */
let voidURL = '';
function voidTexture() {
  if (voidURL) return voidURL;
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d')!;
  const g = x.createRadialGradient(640, 360, 0, 640, 360, 760); g.addColorStop(0, '#1a1f3a'); g.addColorStop(0.5, '#090b18'); g.addColorStop(1, '#000000'); x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 1400; i++) { const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.6) * 760; const px = 640 + Math.cos(a) * r, py = 360 + Math.sin(a) * r * 0.75;
    x.fillStyle = `rgba(${200 + Math.random() * 55},${210 + Math.random() * 45},255,${0.3 + Math.random() * 0.7})`; const s = Math.random() < 0.95 ? 1 : 2.5; x.fillRect(px, py, s, s); }
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 160; i++) { const a = Math.random() * Math.PI * 2, r0 = 60 + Math.random() * 300, r1 = r0 + 120 + Math.random() * 500;
    const lg = x.createLinearGradient(640 + Math.cos(a) * r0, 360 + Math.sin(a) * r0 * 0.75, 640 + Math.cos(a) * r1, 360 + Math.sin(a) * r1 * 0.75);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(190,215,255,${0.25 + Math.random() * 0.35})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
    x.strokeStyle = lg; x.lineWidth = 0.6 + Math.random() * 1.6; x.beginPath(); x.moveTo(640 + Math.cos(a) * r0, 360 + Math.sin(a) * r0 * 0.75); x.lineTo(640 + Math.cos(a) * r1, 360 + Math.sin(a) * r1 * 0.75); x.stroke(); }
  voidURL = c.toDataURL('image/jpeg', 0.85); return voidURL;
}

/** Draw (technique): placeholder, tuned in useBoundless */
export const BD_TECH: MoveDef = { id: 'DRAW', clip: 'bd_blue', warp: [[0, 0.6], [0.5, 1.17], [0.9, 1.9]], end: 0.9, active: [0.46, 0.54], reach: 9, arc: 0.5,
  dmg: 26, posture: 38, hitstop: 0.16, shake: 0.8, weight: 'heavy', cancel: { dodge: 0.62, deflect: 0.64, attack: 0.68 }, rm: 0, turn: 30, trail: [0.4, 0.56], sfx: 'swingC', invuln: 0.3 };
/** his move set, in the sword hero's slots. Warps map move time -> clip time: [start, wind-up, strike peak (from foot/hand speed), settle].
 *  Fists are quick: lights land in ~0.12 s and chain fast; his techniques are slower and committal. */
export function useBoundless(B: Record<string, MoveDef>) {
  const L = (id: string, clip: string, a: number, wind: number, strike: number, settle: number, o: Partial<MoveDef> = {}): MoveDef => {
    const h = o.active ? o.active[0] + 0.02 : 0.12, end = o.end ?? 0.4;
    return { id, clip, warp: [[0, a], [h * 0.5, wind], [h, strike], [end, settle]], end, active: [h - 0.02, h + 0.045], reach: 2.0, arc: 1.1, dmg: 6, posture: 3, hitstop: 0.05, shake: 0.2,
      weight: 'light', cancel: { attack: h + 0.07, dodge: h + 0.05, deflect: h + 0.06 }, rm: 0.4, lunge: [0.02, h, 1.3], turn: 16, trail: [h - 0.06, h + 0.05], fadeIn: 0.04, sfx: 'bdSwing', ...o };
  };
  B.L1 = L('L1', 'bd_jab', 0.05, 0.18, 0.3, 0.62, { next: 'L2', heavyBranch: 'H2', aim: -46 });
  B.L2 = L('L2', 'bd_cross', 0.02, 0.12, 0.233, 0.6, { next: 'L3', heavyBranch: 'H2', dmg: 7, aim: 29 });
  B.L3 = L('L3', 'bd_kick', 0.12, 0.3, 0.433, 0.85, { next: 'L4', heavyBranch: 'H2', aim: 56, active: [0.13, 0.19], end: 0.46, reach: 2.4, arc: 1.3, dmg: 8, posture: 4, hitstop: 0.06 });
  B.L4 = L('L4', 'bd_combo_end', 0.2, 0.7, 0.933, 1.6, { active: [0.17, 0.24], end: 0.58, reach: 2.5, dmg: 14, posture: 8, hitstop: 0.08, shake: 0.4, weight: 'heavy', cancel: { attack: 0.42, dodge: 0.3, deflect: 0.32 }, lunge: [0.05, 0.2, 1.8] });
  B.H1 = L('H1', 'bd_heavy', 0.12, 0.3, 0.467, 1.2, { aim: -50, active: [0.29, 0.35], end: 0.74, reach: 2.5, arc: 1.0, dmg: 18, posture: 12, hitstop: 0.09, shake: 0.5, weight: 'heavy', cancel: { attack: 0.55, dodge: 0.42, deflect: 0.45 }, lunge: [0.15, 0.31, 2.2], rm: 0.3 });
  B.H2 = L('H2', 'bd_heavy', 0.25, 0.36, 0.467, 1.2, { aim: -50, active: [0.15, 0.21], end: 0.6, reach: 2.5, arc: 1.0, dmg: 16, posture: 10, hitstop: 0.09, shake: 0.45, weight: 'heavy', cancel: { attack: 0.45, dodge: 0.32, deflect: 0.36 }, lunge: [0.03, 0.18, 2.0], rm: 0.3 });
  // Repel: fired the instant the held heavy is released; the point already sits on his fingertip
  B.CH = { id: 'CH', clip: 'bd_red', warp: [[0, 1.45], [0.1, 1.55], [0.7, 2.4]], end: 0.7, active: [0.08, 0.16], reach: 10, arc: 0.32, dmg: 30, posture: 26, hitstop: 0.13, shake: 0.8,
    weight: 'charged', cancel: { dodge: 0.4, deflect: 0.44, attack: 0.5 }, rm: 0, turn: 20, fadeIn: 0.05 };
  // Blink: after a perfect dodge he is already at the enemy's flank, spinning into a back kick
  B.FC = L('FC', 'bd_blink', 0.55, 0.85, 1.067, 1.5, { aim: 78, active: [0.1, 0.17], end: 0.42, reach: 2.6, arc: 1.4, dmg: 22, posture: 16, hitstop: 0.1, shake: 0.45, weight: 'heavy', cancel: { attack: 0.22, dodge: 0.2, deflect: 0.22 }, next: 'L4', rm: 0, lunge: [0.02, 0.12, 1.2], turn: 40 });
  // Hollow: the finisher. Long, deliberate, nothing can touch him while he makes it
  B.SEV = { id: 'SEV', clip: 'bd_purple', warp: [[0, 0.1], [0.55, 1.4], [1.05, 2.4], [1.3, 2.95], [1.9, 3.7]], end: 1.9, active: [1.38, 1.46], reach: 12, arc: 0.6, dmg: 90, posture: 0, hitstop: 0.3, shake: 1.0,
    weight: 'severance', cancel: { attack: 1.7, dodge: 1.6, deflect: 1.65 }, rm: 0, turn: 30, fadeIn: 0.08, invuln: 1.9 };
  Object.assign(BD_TECH, { warp: [[0, 0.25], [0.2, 0.7], [0.4, 1.0], [0.5, 1.167], [0.9, 1.9]], end: 0.9, active: [0.47, 0.55] });
}
