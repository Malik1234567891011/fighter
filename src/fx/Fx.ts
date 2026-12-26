import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { HeroModel } from '../anim/Hero';

/** Swept blade ribbon. Samples (base, tip) every sim step while on; each sample lives `life` seconds. */
export class Trail {
  private b: THREE.Vector3[] = []; private t: THREE.Vector3[] = []; private age: number[] = []; taper = 0.92;
  mesh: THREE.Mesh; private geo = new THREE.BufferGeometry(); private max = 64;
  private posA: Float32Array; private aA: Float32Array; private uvA: Float32Array;
  constructor(scene: THREE.Scene, color: THREE.ColorRepresentation, public life = 0.11, core: THREE.ColorRepresentation = '#fff4e0', public from = 0.3, dark = false) {
    this.posA = new Float32Array(this.max * 2 * 3); this.aA = new Float32Array(this.max * 2); this.uvA = new Float32Array(this.max * 2 * 2);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.posA, 3)); this.geo.setAttribute('a', new THREE.BufferAttribute(this.aA, 1)); this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uvA, 2));
    const idx: number[] = []; for (let i = 0; i < this.max - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(color).multiplyScalar(1.3) }, uCore: { value: new THREE.Color(core).multiplyScalar(2.2) }, uBoost: { value: 1 } },
      vertexShader: `attribute float a; varying float vA; varying vec2 vUv; void main(){ vA=a; vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform vec3 uCore; uniform float uBoost; varying float vA; varying vec2 vUv;
        void main(){ float v=vUv.y; float a=pow(v,2.0)*pow(vA,1.1); float core=smoothstep(0.82,1.0,v)*smoothstep(0.35,1.0,vA);
          vec3 c=mix(uCol,uCore,core); ${dark ? 'float band=smoothstep(0.58,0.74,v)*pow(vA,0.7); float rim=smoothstep(0.93,0.99,v)*vA; gl_FragColor=vec4(mix(vec3(0.012,0.012,0.016), uCore*0.6, rim), max(band*0.95, rim));' : 'gl_FragColor=vec4(c*uBoost*a, a);'} }`,
      transparent: true, depthWrite: false, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  set boost(v: number) { ((this.mesh.material as THREE.ShaderMaterial).uniforms.uBoost.value = v); }
  push(base: THREE.Vector3, tip: THREE.Vector3, age = 0) {
    this.b.push(base.clone()); this.t.push(tip.clone()); this.age.push(age);
    if (this.b.length > this.max) { this.b.shift(); this.t.shift(); this.age.shift(); }
  }
  update(dt: number) {
    for (let i = 0; i < this.age.length; i++) this.age[i] += dt;
    while (this.age.length && this.age[0] > this.life) { this.age.shift(); this.b.shift(); this.t.shift(); }
    const n = this.b.length;
    for (let i = 0; i < this.max; i++) {
      const j = Math.min(i, n - 1);
      if (n === 0) { this.aA[i * 2] = this.aA[i * 2 + 1] = 0; continue; }
      const k = i < n ? i : n - 1, a = i < n ? 1 - this.age[k] / this.life : 0;
      // ribbon from 25% up the blade to the tip
      const b = this.b[j], t = this.t[j];
      const f = this.from + (1 - this.from) * Math.pow(1 - a, 1.4) * this.taper;  // crescent: the inner edge slides out to the tip as a sample ages, so the tail tapers to a point
      this.posA.set([b.x + (t.x - b.x) * f, b.y + (t.y - b.y) * f, b.z + (t.z - b.z) * f], i * 6); this.posA.set([t.x, t.y, t.z], i * 6 + 3);
      this.aA[i * 2] = a; this.aA[i * 2 + 1] = a; this.uvA.set([i / this.max, 0, i / this.max, 1], i * 4);
    }
    this.geo.attributes.position.needsUpdate = true; (this.geo.attributes.a as THREE.BufferAttribute).needsUpdate = true; (this.geo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
    this.geo.setDrawRange(0, Math.max(0, (Math.min(n, this.max) - 1) * 6));
  }
  clear() { this.b.length = 0; this.t.length = 0; this.age.length = 0; }
}

/** additive particle pool: sparks (streaks), embers, dust */
export class Sparks {
  private N = 900; private p = new Float32Array(this.N * 3); private v = new Float32Array(this.N * 3); private life = new Float32Array(this.N); private max = new Float32Array(this.N);
  private col = new Float32Array(this.N * 3); private size = new Float32Array(this.N); private grav = new Float32Array(this.N); private i = 0;
  points: THREE.Points; private geo = new THREE.BufferGeometry();
  constructor(scene: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*300.0/-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d); float a=1.0-smoothstep(0.0,0.5,r); gl_FragColor=vec4(vC*a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, mat); this.points.frustumCulled = false; scene.add(this.points);
  }
  emit(at: THREE.Vector3, n: number, speed: number, color: THREE.ColorRepresentation, opts: { dir?: THREE.Vector3; spread?: number; life?: number; size?: number; grav?: number } = {}) {
    const c = new THREE.Color(color); const life = opts.life ?? 0.35, spread = opts.spread ?? 1;
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % this.N;
      const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      if (opts.dir) d.multiplyScalar(spread).add(opts.dir).normalize();
      const s = speed * (0.35 + Math.random() * 0.9);
      this.p.set([at.x, at.y, at.z], i * 3); this.v.set([d.x * s, d.y * s, d.z * s], i * 3);
      this.life[i] = this.max[i] = life * (0.5 + Math.random() * 0.8); const bright = 1.5 + Math.random() * 3;
      this.col.set([c.r * bright, c.g * bright, c.b * bright], i * 3); this.size[i] = (opts.size ?? 0.05) * (0.6 + Math.random() * 0.8); this.grav[i] = opts.grav ?? 9;
    }
  }
  update(dt: number) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt; const k = Math.max(this.life[i] / this.max[i], 0);
      this.v[i * 3 + 1] -= this.grav[i] * dt; const drag = Math.exp(-dt * 3.5);
      this.v[i * 3] *= drag; this.v[i * 3 + 1] *= drag; this.v[i * 3 + 2] *= drag;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      if (this.p[i * 3 + 1] < 0.01) { this.p[i * 3 + 1] = 0.01; this.v[i * 3 + 1] *= -0.3; }
      if (k <= 0) this.size[i] = 0; else this.size[i] *= k > 0.2 ? 1 : 0.9;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.size.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}

/** expanding flat ring / shock disc */
export class Rings {
  private list: { m: THREE.Mesh; t: number; life: number; r0: number; r1: number }[] = [];
  private geo = new THREE.RingGeometry(0.965, 1, 96);
  constructor(private scene: THREE.Scene) {}
  spawn(at: THREE.Vector3, color: THREE.ColorRepresentation, r0 = 0.2, r1 = 3, life = 0.35, vertical?: THREE.Vector3) {
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.copy(at); if (vertical) m.lookAt(at.clone().add(vertical)); else m.rotation.x = -Math.PI / 2;
    this.scene.add(m); this.list.push({ m, t: 0, life, r0, r1 });
  }
  update(dt: number) {
    this.list = this.list.filter(r => {
      r.t += dt; const k = r.t / r.life; if (k >= 1) { this.scene.remove(r.m); (r.m.material as THREE.Material).dispose(); return false; }
      const e = 1 - Math.pow(1 - k, 3); r.m.scale.setScalar(r.r0 + (r.r1 - r.r0) * e); (r.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * (1 - k); return true;
    });
  }
}

function starTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.06, 'rgba(255,255,255,0.7)'); g.addColorStop(0.25, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [w, h] of [[1.4, 62], [62, 1.4]]) { x.beginPath(); x.ellipse(64, 64, w, h, 0, 0, Math.PI * 2); x.fill(); }
  for (const [w, h] of [[1.2, 30], [30, 1.2]]) { x.save(); x.translate(64, 64); x.rotate(Math.PI / 4); x.beginPath(); x.ellipse(0, 0, w, h, 0, 0, Math.PI * 2); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const STAR = (() => { let t: THREE.Texture | null = null; return () => t ??= starTexture(); })();

/** telegraph glint / hit star sprites that follow a getter */
export class Glints {
  private list: { s: THREE.Sprite; t: number; life: number; size: number; at: () => THREE.Vector3; spin: number }[] = [];
  constructor(private scene: THREE.Scene) {}
  spawn(at: () => THREE.Vector3, color: THREE.ColorRepresentation, size = 0.9, life = 0.3, tex?: THREE.Texture) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex ?? STAR(), color: new THREE.Color(color).multiplyScalar(4), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    s.renderOrder = 10; this.scene.add(s); this.list.push({ s, t: 0, life, size, at, spin: (Math.random() - 0.5) * 3 });
  }
  update(dt: number) {
    this.list = this.list.filter(g => {
      g.t += dt; const k = g.t / g.life; if (k >= 1) { this.scene.remove(g.s); g.s.material.dispose(); return false; }
      g.s.position.copy(g.at()); const sc = g.size * Math.sin(Math.min(k * 1.4, 1) * Math.PI) * (k < 0.15 ? 1.4 : 1);
      g.s.scale.setScalar(Math.max(sc, 0.001)); g.s.material.rotation += g.spin * dt; return true;
    });
  }
}

/** afterimages: frozen copies of the hero's pose in an additive tint */
export class Ghosts {
  private pool: { obj: THREE.Object3D; bones: Map<string, THREE.Bone>; t: number; life: number; mats: THREE.MeshBasicMaterial[] }[] = [];
  constructor(private scene: THREE.Scene, private hero: HeroModel, n = 5, color: THREE.ColorRepresentation = '#ff6a33') {
    for (let i = 0; i < n; i++) {
      const obj = SkeletonUtils.clone(hero.model); const bones = new Map<string, THREE.Bone>(); const mats: THREE.MeshBasicMaterial[] = [];
      obj.traverse((o: any) => {
        if (o.isBone) bones.set(o.name, o);
        if (o.isMesh) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); o.material = m; o.castShadow = false; o.layers.set(0);   /* the clone inherited the ink layer: an inked ghost read as a pale untextured limb */ mats.push(m); }
      });
      obj.visible = false; scene.add(obj); this.pool.push({ obj, bones, t: 1, life: 1, mats });
    }
  }
  snap(life = 0.28, opacity = 0.35) {
    const g = this.pool.reduce((a, b) => (b.t / b.life > a.t / a.life ? b : a));
    this.hero.root.updateMatrixWorld(true);
    this.hero.model.matrixWorld.decompose(g.obj.position, g.obj.quaternion, g.obj.scale);
    for (const [n, b] of this.hero.bones) { const d = g.bones.get(n); if (d) { d.position.copy(b.position); d.quaternion.copy(b.quaternion); d.scale.copy(b.scale); } }
    g.obj.visible = true; g.t = 0; g.life = life; for (const m of g.mats) m.opacity = opacity; (g as any).op = opacity;
  }
  update(dt: number) {
    for (const g of this.pool) { if (!g.obj.visible) continue; g.t += dt; const k = g.t / g.life; if (k >= 1) { g.obj.visible = false; continue; } for (const m of g.mats) m.opacity = (g as any).op * (1 - k) * (1 - k); }
  }
}

/** one- or two-frame anime impact frame: inverts the canvas briefly */
export function impactFrame(canvas: HTMLCanvasElement, ms = 50, style: 'invert' | 'white' = 'invert') {
  canvas.style.filter = style === 'invert' ? 'invert(1) grayscale(1) contrast(2.2)' : 'brightness(3) grayscale(1) contrast(1.5)';
  setTimeout(() => { canvas.style.filter = ''; }, ms);
}

/** velocity-stretched spark streaks (instanced camera-facing quads). Hot white core fading to `color`. */
export class Streaks {
  private N = 600; private i = 0; mesh: THREE.InstancedMesh;
  private p = new Float32Array(this.N * 3); private v = new Float32Array(this.N * 3); private life = new Float32Array(this.N); private max = new Float32Array(this.N);
  private aP: THREE.InstancedBufferAttribute; private aV: THREE.InstancedBufferAttribute; private aK: THREE.InstancedBufferAttribute; private aC: THREE.InstancedBufferAttribute;
  private grav = new Float32Array(this.N); private drag = new Float32Array(this.N);
  constructor(scene: THREE.Scene) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3); this.aV = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3);
    this.aK = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 2), 2); this.aC = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3);
    g.setAttribute('iP', this.aP); g.setAttribute('iV', this.aV); g.setAttribute('iK', this.aK); g.setAttribute('iC', this.aC);
    const mat = new THREE.ShaderMaterial({
      vertexShader: `attribute vec3 iP; attribute vec3 iV; attribute vec2 iK; attribute vec3 iC; varying vec2 vUv; varying vec3 vC; varying float vK;
        void main(){ vK=iK.x; vC=iC; vUv=position.xy;
          vec4 a=modelViewMatrix*vec4(iP,1.0); vec4 b=modelViewMatrix*vec4(iP-iV*iK.y,1.0);
          vec4 pa=projectionMatrix*a; vec4 pb=projectionMatrix*b; vec2 sa=pa.xy/pa.w, sb=pb.xy/pb.w;
          vec2 d=sa-sb; float L=length(d); vec2 dir= L>1e-5 ? d/L : vec2(1.0,0.0); vec2 n=vec2(-dir.y,dir.x);
          float w=0.0045*(0.4+0.6*vK); vec2 s=mix(sb,sa,position.x)+n*position.y*w + dir*(position.x-0.5)*w*2.0;
          vec4 o=mix(pb,pa,position.x); gl_Position=vec4(s*o.w,o.z,o.w); if(vK<=0.0) gl_Position=vec4(2.0,2.0,2.0,1.0); }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vC; varying float vK;
        void main(){ float side=1.0-abs(vUv.y); float head=smoothstep(0.0,1.0,vUv.x); float a=side*side*head*vK;
          vec3 c=mix(vC, vec3(4.0,3.8,3.4), smoothstep(0.55,1.0,vK)*head*side); gl_FragColor=vec4(c*a,a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, this.N); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  /** spray n streaks from `at` around `dir` (cone `spread` 0..1), speed m/s */
  emit(at: THREE.Vector3, dir: THREE.Vector3, n: number, speed: number, color: THREE.ColorRepresentation, opts: { spread?: number; life?: number; grav?: number; drag?: number } = {}) {
    const c = new THREE.Color(color).multiplyScalar(2.2), sp = opts.spread ?? 0.45, life = opts.life ?? 0.22; const d0 = dir.clone().normalize();
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % this.N;
      const r = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(sp * Math.random() * 2);
      const d = d0.clone().add(r).normalize(); const s = speed * (0.45 + Math.random() * 0.85);
      this.p.set([at.x, at.y, at.z], i * 3); this.v.set([d.x * s, d.y * s, d.z * s], i * 3);
      this.life[i] = this.max[i] = life * (0.45 + Math.random() * 0.9); this.grav[i] = opts.grav ?? 6; this.drag[i] = opts.drag ?? 5;
      this.aC.setXYZ(i, c.r, c.g, c.b);
    }
    this.aC.needsUpdate = true;
  }
  update(dt: number) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.aK.setXY(i, 0, 0); continue; }
      this.life[i] -= dt; const k = Math.max(this.life[i] / this.max[i], 0);
      const dr = Math.exp(-dt * this.drag[i]); this.v[i * 3 + 1] -= this.grav[i] * dt;
      for (let j = 0; j < 3; j++) { this.v[i * 3 + j] *= dr; this.p[i * 3 + j] += this.v[i * 3 + j] * dt; }
      this.aP.setXYZ(i, this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); this.aV.setXYZ(i, this.v[i * 3], this.v[i * 3 + 1], this.v[i * 3 + 2]);
      this.aK.setXY(i, k, 0.028 + 0.02 * k);
    }
    this.aP.needsUpdate = this.aV.needsUpdate = this.aK.needsUpdate = true;
  }
}

/** soft round contact bloom (no star cross): a quick hot dot at the point of contact */
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,0.55)'); g.addColorStop(0.4, 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const DOT = (() => { let t: THREE.Texture | null = null; return () => t ??= dotTexture(); })();

/** lightning: jagged camera-facing ribbons (blue glow + white core) that re-roll their shape every few frames */
export class Bolts {
  private list: { a: () => THREE.Vector3; b: () => THREE.Vector3; t: number; life: number; w: number; jag: number; seed: number; roll: number; branch: number }[] = [];
  private max = 6000; private pos: Float32Array; private al: Float32Array; private side: Float32Array;
  private geo = new THREE.BufferGeometry(); mesh: THREE.Mesh; private n = 0;
  constructor(scene: THREE.Scene, private cam: THREE.Camera, glow: THREE.ColorRepresentation = '#5aa8ff', dark = false) {
    this.pos = new Float32Array(this.max * 3); this.al = new Float32Array(this.max); this.side = new Float32Array(this.max);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('a', new THREE.BufferAttribute(this.al, 1)); this.geo.setAttribute('s', new THREE.BufferAttribute(this.side, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uGlow: { value: new THREE.Color(glow).multiplyScalar(2.2) } },
      vertexShader: `attribute float a; attribute float s; varying float vA; varying float vS; void main(){ vA=a; vS=s; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uGlow; varying float vA; varying float vS;
        void main(){ float d=clamp(abs(vS),0.0,1.0); float core=1.0-smoothstep(0.0,0.32,d); float glow=(1.0-d)*(1.0-d);
          float a=clamp(vA,0.0,1.0);
          ${dark ? 'vec3 c=mix(uGlow*0.55*glow, vec3(0.0), core); gl_FragColor=vec4(c, clamp((glow*0.85+core)*a,0.0,1.0));' : 'vec3 c=uGlow*glow+vec3(1.6,1.75,2.0)*core; gl_FragColor=vec4(min(c*a,vec3(8.0)), clamp((glow*0.6+core)*a,0.0,1.0));'} }`,
      transparent: true, depthWrite: false, depthTest: true, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  /** a bolt between two (moving) points. jag: sideways wander as a fraction of length; branch: chance of side forks */
  spawn(a: () => THREE.Vector3, b: () => THREE.Vector3, opts: { life?: number; w?: number; jag?: number; branch?: number } = {}) {
    this.list.push({ a, b, t: 0, life: opts.life ?? 0.09, w: opts.w ?? 0.05, jag: opts.jag ?? 0.22, seed: Math.random() * 1e4, roll: 0, branch: opts.branch ?? 0.35 });
  }
  private rnd(s: number) { const x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); }
  private path(a: THREE.Vector3, b: THREE.Vector3, jag: number, seed: number, depth = 5): THREE.Vector3[] {
    let pts = [a.clone(), b.clone()]; const len = a.distanceTo(b); let off = len * jag; const dir = b.clone().sub(a).normalize();
    const u = new THREE.Vector3(0, 1, 0); if (Math.abs(dir.y) > 0.9) u.set(1, 0, 0); const p1 = u.clone().cross(dir).normalize(), p2 = dir.clone().cross(p1);
    let s = seed;
    for (let d = 0; d < depth; d++) {
      const np: THREE.Vector3[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        np.push(pts[i]); const m = pts[i].clone().lerp(pts[i + 1], 0.5);
        m.addScaledVector(p1, (this.rnd(s++) - 0.5) * off).addScaledVector(p2, (this.rnd(s++) - 0.5) * off); np.push(m);
      }
      np.push(pts[pts.length - 1]); pts = np; off *= 0.55;
    }
    return pts;
  }
  private strip(pts: THREE.Vector3[], w: number, alpha: number, camPos: THREE.Vector3) {
    for (let i = 0; i < pts.length - 1 && this.n + 6 <= this.max; i++) {
      const p = pts[i], q = pts[i + 1]; const seg = q.clone().sub(p); const view = p.clone().sub(camPos);
      const side = seg.cross(view).normalize().multiplyScalar(w * (1 - 0.5 * i / pts.length));
      const v = [p.clone().add(side), p.clone().sub(side), q.clone().add(side), q.clone().sub(side)], sd = [1, -1, 1, -1];
      for (const k of [0, 1, 2, 1, 3, 2]) { this.pos.set([v[k].x, v[k].y, v[k].z], this.n * 3); this.al[this.n] = alpha; this.side[this.n] = sd[k]; this.n++; }
    }
  }
  update(dt: number) {
    const camPos = this.cam.getWorldPosition(new THREE.Vector3()); this.n = 0;
    this.list = this.list.filter(B => {
      B.t += dt; if (B.t >= B.life) return false;
      B.roll += dt; if (B.roll > 0.033) { B.roll = 0; B.seed = Math.random() * 1e4; }  // re-roll the shape ~30x a second: the crackle
      const k = B.t / B.life, alpha = (k < 0.15 ? 1 : 1 - (k - 0.15) / 0.85) * (0.75 + 0.25 * this.rnd(B.seed + 7));
      const a = B.a(), b = B.b(); const pts = this.path(a, b, B.jag, B.seed); this.strip(pts, B.w, alpha, camPos);
      for (let i = 2; i < pts.length - 3; i += 3) if (this.rnd(B.seed + i * 3.1) < B.branch * 0.3) {   // forks
        const from = pts[i], dir = pts[i + 1].clone().sub(from).normalize(); const len = a.distanceTo(b) * (0.15 + 0.25 * this.rnd(B.seed + i));
        dir.x += (this.rnd(B.seed + i + 1) - 0.5) * 1.6; dir.y += (this.rnd(B.seed + i + 2) - 0.5) * 1.6; dir.z += (this.rnd(B.seed + i + 4) - 0.5) * 1.6;
        this.strip(this.path(from, from.clone().addScaledVector(dir.normalize(), len), B.jag * 1.2, B.seed + i, 3), B.w * 0.55, alpha * 0.8, camPos);
      }
      return true;
    });
    this.geo.setDrawRange(0, this.n); this.geo.attributes.position.needsUpdate = true; (this.geo.attributes.a as THREE.BufferAttribute).needsUpdate = true; (this.geo.attributes.s as THREE.BufferAttribute).needsUpdate = true;
  }
}
