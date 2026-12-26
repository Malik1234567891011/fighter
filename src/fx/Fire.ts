import * as THREE from 'three';

/**
 * Real fire, not ribbons: camera-facing quads whose shape is eaten away by scrolling 3D noise into flame tongues,
 * coloured by "heat" along a blackbody-ish ramp (white core, gold, orange, deep crimson) and pushed past 1.0 so bloom catches it.
 * Dying flames hand off to soft smoke. A small pool of point lights flickers wherever fire is born.
 */
const NOISE = `
vec3 h3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return -1.0 + 2.0*fract(sin(p)*43758.5453); }
float gn(vec3 p){ vec3 i = floor(p), f = fract(p); vec3 u = f*f*(3.0-2.0*f);
  return mix(mix(mix(dot(h3(i),f), dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x), mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)), dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
             mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)), dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x), mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)), dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y), u.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * gn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }`;

type Kind = 0 | 1; // 0 flame, 1 smoke
export type FirePalette = { core: THREE.Color; hot: THREE.Color; mid: THREE.Color; cool: THREE.Color };
export const PAL_FIRE: FirePalette = { core: new THREE.Color(1.0, 0.78, 0.36), hot: new THREE.Color(1.0, 0.36, 0.02), mid: new THREE.Color(0.78, 0.08, 0.005), cool: new THREE.Color(0.32, 0.015, 0.005) };

class Layer {
  n: number; pos: Float32Array; vel: Float32Array; age: Float32Array; life: Float32Array; size: Float32Array; seed: Float32Array; heat: Float32Array; grow: Float32Array; drag: Float32Array; buoy: Float32Array;
  iPos: THREE.InstancedBufferAttribute; iVel!: THREE.InstancedBufferAttribute; iData: THREE.InstancedBufferAttribute; geo: THREE.InstancedBufferGeometry; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; next = 0;
  constructor(scene: THREE.Scene, n: number, kind: Kind, pal: FirePalette) {
    this.n = n; const F = (k = 1) => new Float32Array(n * k);
    this.pos = F(3); this.vel = F(3); this.age = F().fill(1); this.life = F().fill(1); this.size = F(); this.seed = F(); this.heat = F(); this.grow = F(); this.drag = F(); this.buoy = F();
    const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1);
    geo.index = q.index; geo.setAttribute('position', q.getAttribute('position')); geo.setAttribute('uv', q.getAttribute('uv'));
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.iData = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.iPos.setUsage(THREE.DynamicDrawUsage); this.iData.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iPos', this.iPos); geo.setAttribute('iData', this.iData); geo.instanceCount = 0;
    this.iVel = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.iVel.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iVel', this.iVel);
    this.geo = geo;
    const vs = `attribute vec3 iPos; attribute vec3 iVel; attribute vec4 iData; uniform float uT; varying vec2 vUv; varying float vAge; varying float vSeed; varying float vHeat;
      void main(){ vUv = uv; vAge = iData.y; vSeed = iData.z; vHeat = iData.w; float s = iData.x;
        float r = vSeed * 6.283 + uT * (vSeed - 0.5) * 1.2; mat2 R = mat2(cos(r), -sin(r), sin(r), cos(r));
        vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
        ${kind === 0 ? `vec3 vv = (modelViewMatrix * vec4(iVel, 0.0)).xyz; float sp = length(vv.xy);
        vec2 up = sp > 0.05 ? vv.xy / sp : vec2(0.0, 1.0); up = normalize(mix(vec2(0.0, 1.0), up, smoothstep(0.3, 2.5, sp)));
        vec2 rt = vec2(up.y, -up.x); float st = 1.0 + min(sp * 0.09, 2.2);
        vec2 off = (rt * position.x * (1.0 / sqrt(st)) + up * position.y * 1.35 * st) * s;` : 'vec2 off = R * position.xy * s;'}
        mv.xy += off; gl_Position = projectionMatrix * mv; }`;
    const fsFlame = `uniform float uT; uniform vec3 uCore, uHot, uMid, uCool; uniform float uI; varying vec2 vUv; varying float vAge; varying float vSeed; varying float vHeat; ${NOISE}
      void main(){ vec2 p = vUv * 2.0 - 1.0; p.y += 0.25;                      // teardrop: wide base, licking tip
        float w = 1.0 - smoothstep(-0.6, 1.0, p.y) * 0.55; vec2 q = vec2(p.x / w, p.y);
        float n = fbm(vec3(p * vec2(1.6, 1.1) + vec2(0.0, -uT * 3.2 - vSeed * 17.0), vSeed * 9.0 + uT * 0.9));
        float n2 = gn(vec3(p * 4.5 + vec2(0.0, -uT * 6.0), vSeed * 3.0 + uT * 2.0));
        float r = length(q * vec2(1.0, 0.8)) + n * 1.05 + n2 * 0.22 + vAge * 0.45;
        float body = (1.0 - smoothstep(0.25, 0.95, r)) * smoothstep(1.0, 0.72, abs(vUv.x * 2.0 - 1.0)) * smoothstep(1.0, 0.72, abs(vUv.y * 2.0 - 1.0));
        float life = pow(1.0 - vAge, 1.15); float h = body * life * vHeat * (0.75 + 0.5 * smoothstep(0.3, -0.6, p.y));
        if (h < 0.015) discard;
        vec3 c = mix(uCool, uMid, smoothstep(0.04, 0.3, h)); c = mix(c, uHot, smoothstep(0.3, 0.6, h)); c = mix(c, uCore, smoothstep(0.62, 0.95, h));
        float a = smoothstep(0.015, 0.5, h);
        gl_FragColor = vec4(c * a * uI * (1.0 + 3.0 * smoothstep(0.78, 1.0, h)), a * 0.8); }`;
    const fsSmoke = `uniform float uT; varying vec2 vUv; varying float vAge; varying float vSeed; varying float vHeat; ${NOISE}
      void main(){ vec2 p = vUv * 2.0 - 1.0; float n = fbm(vec3(p * 1.7, vSeed * 5.0 + uT * 0.35));
        float body = (1.0 - smoothstep(0.15, 0.95, length(p) + n * 0.6)) * smoothstep(1.0, 0.75, max(abs(p.x), abs(p.y))); float a = body * smoothstep(0.0, 0.2, vAge) * (1.0 - vAge) * 0.22 * vHeat;
        if (a < 0.004) discard; vec3 c = mix(vec3(0.09, 0.06, 0.05), vec3(0.035, 0.03, 0.03), vAge); gl_FragColor = vec4(c, a); }`;
    this.mat = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: kind === 0 ? fsFlame : fsSmoke, transparent: true, depthWrite: false,
      blending: kind === 0 ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uT: { value: 0 }, uI: { value: 0.8 }, uCore: { value: pal.core }, uHot: { value: pal.hot }, uMid: { value: pal.mid }, uCool: { value: pal.cool } } });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = kind === 0 ? 6 : 4; scene.add(this.mesh);
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, heat: number, grow: number, drag: number, buoy: number) {
    // take a dead slot if the cursor's one is alive, so bursts don't stomp fresh flames
    let i = this.next; for (let k = 0; k < 8 && this.age[i] < 1; k++) i = (i + 1) % this.n; this.next = (i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.age[i] = 0; this.life[i] = life; this.size[i] = size; this.seed[i] = Math.random(); this.heat[i] = heat; this.grow[i] = grow; this.drag[i] = drag; this.buoy[i] = buoy;
  }
  update(dt: number, t: number, onDie?: (x: number, y: number, z: number, s: number) => void) {
    let k = 0; const P = this.iPos.array as Float32Array, D = this.iData.array as Float32Array, V = this.iVel.array as Float32Array;
    for (let i = 0; i < this.n; i++) { if (this.age[i] >= 1) continue;
      const a0 = this.age[i]; this.age[i] = Math.min(1, a0 + dt / this.life[i]);
      if (this.age[i] >= 1) { onDie?.(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2], this.size[i]); continue; }
      const d = Math.exp(-dt * this.drag[i]);
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d + this.buoy[i] * dt; this.vel[i * 3 + 2] *= d;
      for (let c = 0; c < 3; c++) this.pos[i * 3 + c] += this.vel[i * 3 + c] * dt;
      P[k * 3] = this.pos[i * 3]; P[k * 3 + 1] = this.pos[i * 3 + 1]; P[k * 3 + 2] = this.pos[i * 3 + 2]; V[k * 3] = this.vel[i * 3]; V[k * 3 + 1] = this.vel[i * 3 + 1]; V[k * 3 + 2] = this.vel[i * 3 + 2];
      const ag = this.age[i]; D[k * 4] = this.size[i] * (1 + this.grow[i] * ag); D[k * 4 + 1] = ag; D[k * 4 + 2] = this.seed[i]; D[k * 4 + 3] = this.heat[i]; k++; }
    this.geo.instanceCount = k; this.iPos.needsUpdate = true; this.iData.needsUpdate = true; this.iPos.addUpdateRange(0, k * 3); this.iVel.needsUpdate = true; this.iVel.addUpdateRange(0, k * 3); this.iData.addUpdateRange(0, k * 4);
    this.mat.uniforms.uT.value = t;
  }
}

export class Fire {
  t = 0; private flame: Layer; private smoke: Layer; private lights: { l: THREE.PointLight; k: number; base: number }[] = [];
  smokeK = 0.6;
  constructor(scene: THREE.Scene, pal: FirePalette = PAL_FIRE, cap = 1800, lights = 3) {
    this.smoke = new Layer(scene, Math.round(cap * 0.4), 1, pal); this.flame = new Layer(scene, cap, 0, pal);
    for (let i = 0; i < lights; i++) { const l = new THREE.PointLight(pal.hot, 0, 9, 1.6); scene.add(l); this.lights.push({ l, k: 0, base: 0 }); }
  }
  /** one flame tongue */
  lick(at: THREE.Vector3, v: THREE.Vector3, size = 0.5, life = 0.5, heat = 1, grow = 0.6, drag = 2.5, buoy = 3.5) {
    this.flame.spawn(at.x, at.y, at.z, v.x, v.y, v.z, size, life, heat, grow, drag, buoy);
  }
  /** an explosion: a hot core that swells and rolls upward, then smoke */
  burst(at: THREE.Vector3, n = 40, speed = 5, size = 0.7, life = 0.55, light = 1) {
    n = Math.round(n * 0.6); size *= 1.35;
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.25, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.25 + Math.random() * 0.85));
      this.flame.spawn(at.x + v.x * 0.03, at.y + v.y * 0.03, at.z + v.z * 0.03, v.x, v.y, v.z, size * (0.55 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.7), 0.85 + Math.random() * 0.35, 1.1, 4.5, 4); }
    this.flash(at, light * 5);
  }
  /** a jet: fire pouring from `from` along `dir`, widening with distance (call per frame while it pours, or once for a blast) */
  jet(from: THREE.Vector3, dir: THREE.Vector3, len = 6, n = 30, size = 0.45, spread = 0.18, life = 0.45) {
    const d = dir.clone().normalize(), sp = len / life * 1.15; n = Math.max(1, Math.round(n * 0.65)); size *= 1.3;
    for (let i = 0; i < n; i++) { const j = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(spread * 2);
      const v = d.clone().add(j).normalize().multiplyScalar(sp * (0.55 + Math.random() * 0.6)); const o = Math.random() * (0.1 + sp / 60);
      this.flame.spawn(from.x + d.x * o, from.y + d.y * o, from.z + d.z * o, v.x, v.y, v.z, size * (0.5 + Math.random() * 0.7), life * (0.7 + Math.random() * 0.5), 1.0 + Math.random() * 0.3, 2.2, 0.7, 1.2); }
  }
  /** a column erupting from the floor */
  pillar(at: THREE.Vector3, h = 4, n = 36, r = 0.5) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, rr = Math.random() * r;
      this.flame.spawn(at.x + Math.cos(a) * rr, at.y + Math.random() * 0.2, at.z + Math.sin(a) * rr, Math.cos(a) * 0.6, h * (1.4 + Math.random() * 1.4), Math.sin(a) * 0.6,
        0.55 + Math.random() * 0.5, 0.45 + Math.random() * 0.35, 0.9 + Math.random() * 0.4, 1.0, 1.2, 1.5); }
    this.flash(at.clone().setY(1), 4);
  }
  /** a ring of fire racing outward along the floor */
  ring(at: THREE.Vector3, speed = 8, n = 48, size = 0.55) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * 0.1;
      this.flame.spawn(at.x, 0.15, at.z, Math.cos(a) * speed, 0.6 + Math.random(), Math.sin(a) * speed, size * (0.7 + Math.random() * 0.6), 0.4 + Math.random() * 0.25, 1, 1.2, 3.0, 2.0); }
    this.flash(at.clone().setY(0.6), 4);
  }
  /** wreathe a moving point (a fist, a foot) in flame this frame */
  wreathe(at: THREE.Vector3, k = 1, vel?: THREE.Vector3) {
    const n = Math.random() < 0.35 + 0.5 * k ? (k > 0.85 ? 2 : 1) : 0;
    for (let i = 0; i < n; i++) { const j = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.12);
      const v = new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.8 + Math.random(), (Math.random() - 0.5) * 0.6); if (vel) v.addScaledVector(vel, -0.15);
      this.flame.spawn(at.x + j.x, at.y + j.y, at.z + j.z, v.x, v.y, v.z, (0.1 + Math.random() * 0.09) * (0.6 + 0.6 * k), 0.16 + Math.random() * 0.12, 0.6 + 0.2 * k, 0.4, 3, 3); }
  }
  flash(at: THREE.Vector3, intensity: number) {
    const s = this.lights.reduce((a, b) => (b.k < a.k ? b : a)); s.l.position.copy(at); s.k = 1; s.base = intensity;
  }
  update(dt: number) {
    this.t += dt;
    this.flame.update(dt, this.t, (x, y, z, s) => { if (s > 0.3 && Math.random() < this.smokeK * 0.5) this.smoke.spawn(x, y, z, (Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4, s * 1.1, 0.9 + Math.random() * 0.8, 1, 1.4, 1.2, 0.6); });
    this.smoke.update(dt, this.t);
    for (const s of this.lights) { s.k = Math.max(0, s.k - dt * 3.2); s.l.intensity = Math.min(4, 0.4 * s.base * s.k * s.k * (0.8 + 0.4 * Math.sin(this.t * 53 + s.base))); }   // capped: at full strength it washed the whole body one flat colour
  }
}
