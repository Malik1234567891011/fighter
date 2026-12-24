import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/** Floor I arena, "The Crossing": a round stone landing in black still water inside the bell tower's flooded base.
 *  A giant bronze bell hangs above on chains; paper lanterns drift on the water; warm light leaks through arches far behind. */
export const ARENA_R = 10.5;

function rand(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** procedural stone: radial flagstones with grout, wear and wet streaks (albedo + roughness + height->normal) */
function stoneTextures(size = 1024) {
  const r = rand(7);
  const h = new Float32Array(size * size), alb = new Uint8ClampedArray(size * size * 4), rough = new Uint8ClampedArray(size * size * 4);
  const noise = (() => { const g = new Float32Array(256 * 256); for (let i = 0; i < g.length; i++) g[i] = r();
    return (x: number, y: number) => { const xi = Math.floor(x) & 255, yi = Math.floor(y) & 255, xf = x - Math.floor(x), yf = y - Math.floor(y);
      const a = g[yi * 256 + xi], b = g[yi * 256 + ((xi + 1) & 255)], c = g[((yi + 1) & 255) * 256 + xi], d = g[((yi + 1) & 255) * 256 + ((xi + 1) & 255)];
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; })();
  const fbm = (x: number, y: number) => noise(x, y) * 0.5 + noise(x * 2.1, y * 2.1) * 0.25 + noise(x * 4.3, y * 4.3) * 0.125 + noise(x * 8.7, y * 8.7) * 0.0625;
  // rings of flagstones in polar space (texture spans the disc)
  const rings = [0, 0.16, 0.3, 0.44, 0.58, 0.71, 0.84, 0.95, 1.0];
  const ringN = [1, 7, 13, 18, 24, 29, 34, 38];
  const shade: number[][] = ringN.map(n => Array.from({ length: n }, () => r()));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size) * 2 - 1, v = (y / size) * 2 - 1, rad = Math.hypot(u, v), ang = (Math.atan2(v, u) + Math.PI) / (Math.PI * 2);
    let ri = 0; while (ri < rings.length - 2 && rad > rings[ri + 1]) ri++;
    const n = ringN[ri], k = Math.min(Math.floor(ang * n + (ri % 2) * 0.5) % n, n - 1);
    const inR = (rad - rings[ri]) / (rings[ri + 1] - rings[ri]);
    const inA = (ang * n + (ri % 2) * 0.5) % 1;
    const arcW = (rings[ri + 1] - rings[ri]);
    const edgeR = Math.min(inR, 1 - inR) * arcW, edgeA = ri === 0 ? 1 : Math.min(inA, 1 - inA) * (Math.PI * 2 * Math.max(rad, 0.05) / n);
    const edge = Math.min(edgeR, edgeA);
    const grout = THREE.MathUtils.smoothstep(edge, 0.002, 0.009);
    const f = fbm(x / 40, y / 40), fine = fbm(x / 7, y / 7);
    const height = grout * (0.75 + 0.25 * f) - (1 - grout) * 0.2 + fine * 0.06 - THREE.MathUtils.smoothstep(edge, 0.009, 0.02) * 0.0;
    h[y * size + x] = height;
    const s = shade[ri][k] ?? 0.5;
    const base = 0.24 + s * 0.08 + f * 0.1 - (1 - grout) * 0.06;
    const wet = THREE.MathUtils.smoothstep(fbm(x / 90 + 3, y / 90 + 9), 0.45, 0.7);
    const warm = 0.02 * s;
    const i = (y * size + x) * 4;
    alb[i] = (base + warm) * 255 * (1 - wet * 0.25); alb[i + 1] = base * 0.97 * 255 * (1 - wet * 0.25); alb[i + 2] = (base * 0.93 + 0.01) * 255 * (1 - wet * 0.2); alb[i + 3] = 255;
    const ro = THREE.MathUtils.clamp(0.86 - wet * 0.22 - (1 - grout) * -0.1 + fine * 0.08, 0.6, 1);
    rough[i] = 255; rough[i + 1] = ro * 255; rough[i + 2] = 0; rough[i + 3] = 255;
  }
  const nrm = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const hx = h[y * size + Math.min(x + 1, size - 1)] - h[y * size + Math.max(x - 1, 0)];
    const hy = h[Math.min(y + 1, size - 1) * size + x] - h[Math.max(y - 1, 0) * size + x];
    const n = new THREE.Vector3(-hx * 6, -hy * 6, 1).normalize(); const i = (y * size + x) * 4;
    nrm[i] = (n.x * 0.5 + 0.5) * 255; nrm[i + 1] = (n.y * 0.5 + 0.5) * 255; nrm[i + 2] = (n.z * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  const mk = (d: Uint8ClampedArray, srgb: boolean) => { const t = new THREE.DataTexture(d, size, size); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  return { map: mk(alb, true), roughnessMap: mk(rough, false), normalMap: mk(nrm, false) };
}

export class Arena {
  group = new THREE.Group();
  lanterns: { m: THREE.Object3D; base: THREE.Vector3; ph: number }[] = [];
  rim!: THREE.DirectionalLight; pool!: THREE.SpotLight;
  /** per-floor mood: rim colour/strength and a pool tint */
  setMood(rim: string, rimI: number, pool: string) { this.rim.color.set(rim); this.rim.intensity = rimI; this.pool.color.set(pool); }
  embers!: THREE.Points;
  bell!: THREE.Group;
  bellSwing = 0; bellVel = 0;
  t = 0;
  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    scene.add(this.group);
    scene.background = new THREE.Color('#07070b');
    scene.fog = new THREE.FogExp2('#08070a', 0.02);

    // --- stage
    const tex = stoneTextures(1024);
    const stageMat = new THREE.MeshStandardMaterial({ ...tex, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.2, 1.2) });
    const top = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R, 128), stageMat);
    top.rotation.x = -Math.PI / 2; top.receiveShadow = true; this.group.add(top);
    // rim: a step of darker stone dropping into the water
    const rimMat = new THREE.MeshStandardMaterial({ color: '#2a2729', roughness: 0.75 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 0.02, ARENA_R + 0.5, 0.6, 128, 1, true), rimMat);
    rim.position.y = -0.3; rim.receiveShadow = true; this.group.add(rim);
    const step = new THREE.Mesh(new THREE.RingGeometry(ARENA_R + 0.5, ARENA_R + 1.3, 128), rimMat);
    step.rotation.x = -Math.PI / 2; step.position.y = -0.58; this.group.add(step);
    // mooring posts with a rope between them, and a broken ferry hull at the edge (silhouette props)
    const postMat = new THREE.MeshStandardMaterial({ color: '#2d241e', roughness: 0.9 });
    const r = rand(3);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2, rr = ARENA_R + 0.25;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.1 + r() * 0.5, 8), postMat);
      p.position.set(Math.cos(a) * rr, 0.3, Math.sin(a) * rr); p.rotation.z = (r() - 0.5) * 0.15; p.castShadow = true; this.group.add(p);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb46a').multiplyScalar(6) }));
      lamp.position.copy(p.position).setY(0.95 + r() * 0.2); this.group.add(lamp);
    }
    // --- water (reflective) beyond the stage
    const water = new Reflector(new THREE.CircleGeometry(120, 64), { textureWidth: Math.floor(innerWidth * 0.5), textureHeight: Math.floor(innerHeight * 0.5), color: 0x3a3c44, clipBias: 0.003 });
    water.rotation.x = -Math.PI / 2; water.position.y = -0.62; this.group.add(water);
    // a faint dark film over the reflection so it reads as black water, not a mirror
    const film = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshBasicMaterial({ color: '#06070a', transparent: true, opacity: 0.55, depthWrite: false }));
    film.rotation.x = -Math.PI / 2; film.position.y = -0.6; this.group.add(film);

    // --- tower walls far away with lit arches (warm light leaking in)
    const wallMat = new THREE.MeshStandardMaterial({ color: '#141216', roughness: 1 });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 60, 64, 1, true), wallMat); wall.material.side = THREE.BackSide; wall.position.y = 22; this.group.add(wall);
    // doorways at the waterline: warm light that fades upward and toward the jambs, never a flat slab
    const archMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false,
      uniforms: { c: { value: new THREE.Color('#ff8a3a') } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 c; varying vec2 vP;
        void main(){ float y = clamp(vP.y / 7.6, 0.0, 1.0); float x = abs(vP.x) / 1.6;
          float a = pow(1.0 - y, 1.8) * (1.0 - pow(x, 3.0)) * 0.32;
          gl_FragColor = vec4(c * (0.6 + 0.9 * (1.0 - y)), a); }` });
    const archShape = new THREE.Shape(); archShape.moveTo(-1.6, 0); archShape.lineTo(-1.6, 6); archShape.absarc(0, 6, 1.6, Math.PI, 0, true); archShape.lineTo(1.6, 0); archShape.lineTo(-1.6, 0);
    const archGeo = new THREE.ShapeGeometry(archShape, 16);
    const jambMat = new THREE.MeshStandardMaterial({ color: '#221d1c', roughness: 1 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, d = 45.6;
      const m = new THREE.Mesh(archGeo, archMat); m.position.set(Math.cos(a) * d, -0.6, Math.sin(a) * d); m.lookAt(0, m.position.y, 0); this.group.add(m);
      for (const sx of [-1.85, 1.85]) { const j = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.5, 0.6), jambMat); j.position.set(sx, 3.6, 0.2); m.add(j); }
    }

    // --- the bell (lathe) on chains above the stage
    this.bell = new THREE.Group(); this.bell.position.set(0, 15, 0); this.group.add(this.bell);
    const prof: THREE.Vector2[] = [];
    const pts: [number, number][] = [[0.0, 2.6], [0.5, 2.6], [0.9, 2.45], [1.15, 2.1], [1.3, 1.4], [1.45, 0.7], [1.75, 0.2], [1.95, 0.0], [1.85, -0.08], [1.6, 0.05], [1.3, 0.55], [1.12, 1.3], [0.98, 2.0], [0.6, 2.35], [0.0, 2.4]];
    for (const [x, y] of pts) prof.push(new THREE.Vector2(x, y));
    const bronze = new THREE.MeshStandardMaterial({ color: '#7a5532', metalness: 0.85, roughness: 0.42 });
    const bellMesh = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), bronze); bellMesh.position.y = -2.6; bellMesh.castShadow = true; this.bell.add(bellMesh);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.05, 8, 64), bronze); band.rotation.x = Math.PI / 2; band.position.y = -1.9; this.bell.add(band);
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), bronze); clapper.position.y = -2.7; this.bell.add(clapper);
    const glow = new THREE.PointLight('#ff8a3a', 6, 9, 2); glow.position.y = -2.2; this.bell.add(glow);
    // chains
    const linkGeo = new THREE.TorusGeometry(0.12, 0.035, 6, 12), linkMat = new THREE.MeshStandardMaterial({ color: '#3b332c', metalness: 0.8, roughness: 0.5 });
    const links = new THREE.InstancedMesh(linkGeo, linkMat, 4 * 60); let li = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let c = 0; c < 4; c++) {
      const a = c * Math.PI / 2 + Math.PI / 4, top3 = new THREE.Vector3(Math.cos(a) * 9, 34, Math.sin(a) * 9), bot = new THREE.Vector3(Math.cos(a) * 0.6, 15.1, Math.sin(a) * 0.6);
      for (let k = 0; k < 60; k++) { const p = bot.clone().lerp(top3, k / 59); e.set(0, k % 2 ? Math.PI / 2 : 0, 0); q.setFromEuler(e);
        const dir = top3.clone().sub(bot).normalize(); const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir).multiply(q);
        m4.compose(p, qq, new THREE.Vector3(1, 1, 1)); links.setMatrixAt(li++, m4); }
    }
    this.group.add(links);

    // --- paper lanterns on the water
    const lanternGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.32, 10);
    const lanternMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb070').multiplyScalar(3.2) });
    const lr = rand(11);
    for (let i = 0; i < 46; i++) {
      const a = lr() * Math.PI * 2, d = ARENA_R + 2.5 + lr() * 22;
      const m = new THREE.Mesh(lanternGeo, lanternMat); m.position.set(Math.cos(a) * d, -0.45, Math.sin(a) * d); this.group.add(m);
      this.lanterns.push({ m, base: m.position.clone(), ph: lr() * 10 });
    }

    // --- lights
    const key = new THREE.DirectionalLight('#ffd2a6', 2.4); key.position.set(-9, 16, -6); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
    this.group.add(key, key.target);
    const rimL = new THREE.DirectionalLight('#b0b8d0', 0.55); rimL.position.set(10, 6, 12); this.group.add(rimL, rimL.target); this.rim = rimL;
    this.group.add(new THREE.HemisphereLight('#4a4258', '#120e0c', 0.7));
    const pool = new THREE.SpotLight('#ffc89a', 60, 30, 0.55, 0.6, 1.6); this.pool = pool; pool.position.set(0, 14, 0); pool.target.position.set(0, 0, 0); this.group.add(pool, pool.target);

    // --- embers / ash drifting up
    const N = 600, pos = new Float32Array(N * 3), er = rand(5);
    for (let i = 0; i < N; i++) { const a = er() * Math.PI * 2, d = Math.sqrt(er()) * 18; pos.set([Math.cos(a) * d, er() * 14, Math.sin(a) * d], i * 3); }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: new THREE.Color('#ff9550').multiplyScalar(3), size: 0.05, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.group.add(this.embers);
    void renderer;
  }
  /** ring the bell: swing impulse (deflects, breaks) */
  ring(str = 1) { this.bellVel += 0.08 * str; }
  update(dt: number) {
    this.t += dt;
    for (const l of this.lanterns) { l.m.position.y = l.base.y + Math.sin(this.t * 1.3 + l.ph) * 0.03; l.m.position.x = l.base.x + Math.sin(this.t * 0.2 + l.ph) * 0.3; }
    const p = this.embers.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (0.25 + (i % 7) * 0.05); if (y > 14) y = 0; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(this.t + i) * dt * 0.08); }
    p.needsUpdate = true;
    this.bellVel += -this.bellSwing * 3.2 * dt - this.bellVel * 0.6 * dt; this.bellSwing += this.bellVel * dt * 60 * 0.016;
    this.bell.rotation.z = this.bellSwing; this.bell.rotation.x = this.bellSwing * 0.4;
  }
}
