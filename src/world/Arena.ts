import * as THREE from 'three';
import { STAGES, ARENA_R as R, type Stage, type FloorPal } from './Stages';

/** Floor I arena, "The Crossing": a round stone landing in black still water inside the bell tower's flooded base.
 *  A giant bronze bell hangs above on chains; paper lanterns drift on the water; warm light leaks through arches far behind. */
export const ARENA_R = R;

function rand(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** procedural stone: radial flagstones with grout, wear and wet streaks (albedo + roughness + height->normal) */
function stoneTextures(size = 1024, pal: FloorPal = { tint: [1, 0.97, 0.93], bright: 1, wet: 1 }) {
  const r = rand(7); const em = pal.seams ? new Uint8ClampedArray(size * size * 4) : null; const sc = pal.seams ? new THREE.Color(pal.seams) : null;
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
    const base = (0.24 + s * 0.08 + f * 0.1 - (1 - grout) * 0.06) * pal.bright;
    const wet = THREE.MathUtils.smoothstep(fbm(x / 90 + 3, y / 90 + 9), 0.45, 0.7) * pal.wet;
    const warm = 0.02 * s;
    const i = (y * size + x) * 4; const [tr, tg, tb] = pal.tint;
    alb[i] = Math.min(1, (base + warm) * tr) * 255 * (1 - wet * 0.25); alb[i + 1] = Math.min(1, base * 0.97 * tg) * 255 * (1 - wet * 0.25); alb[i + 2] = Math.min(1, (base * 0.93 + 0.01) * tb) * 255 * (1 - wet * 0.2); alb[i + 3] = 255;
    if (em && sc) { const seam = (1 - grout) * (0.55 + 0.45 * fbm(x / 23 + 7, y / 23)); em[i] = sc.r * seam * 255; em[i + 1] = sc.g * seam * 255; em[i + 2] = sc.b * seam * 255; em[i + 3] = 255; }
    const ro = THREE.MathUtils.clamp((pal.rough ?? 0.86) - wet * 0.22 - (1 - grout) * -0.1 + fine * 0.08, 0.25, 1);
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
  return { map: mk(alb, true), roughnessMap: mk(rough, false), normalMap: mk(nrm, false), emissiveMap: em ? mk(em, true) : null };
}

export class Arena {
  group = new THREE.Group();
  stageGroup = new THREE.Group();
  stage: Stage | null = null; stageId = '';
  rim!: THREE.DirectionalLight; pool!: THREE.SpotLight; key!: THREE.DirectionalLight; hemi!: THREE.HemisphereLight;
  bell: THREE.Group | null = null;
  bellSwing = 0; bellVel = 0;
  t = 0; seamK = 0;
  onThunder?: () => void;
  private top: THREE.Mesh; private stageMat: THREE.MeshStandardMaterial; private texCache = new Map<string, ReturnType<typeof stoneTextures>>();
  private scene: THREE.Scene; private fog = new THREE.FogExp2('#08070a', 0.02); private voidOn = false; private bloom?: { intensity: number }; private tone?: { mode: number };
  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, bloom?: { intensity: number }, tone?: { mode: number }) {
    this.scene = scene; this.bloom = bloom; this.tone = tone; scene.add(this.group); this.group.add(this.stageGroup);
    scene.background = new THREE.Color('#07070b'); scene.fog = this.fog;
    this.stageMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.2, 1.2) });
    this.top = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R, 128), this.stageMat); this.top.rotation.x = -Math.PI / 2; this.top.receiveShadow = true; this.group.add(this.top);
    const key = new THREE.DirectionalLight('#ffd2a6', 2.4); key.position.set(-9, 16, -6); key.castShadow = true; this.key = key;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
    this.group.add(key, key.target);
    const rimL = new THREE.DirectionalLight('#b0b8d0', 0.55); rimL.position.set(10, 6, 12); this.group.add(rimL, rimL.target); this.rim = rimL;
    this.hemi = new THREE.HemisphereLight('#4a4258', '#120e0c', 0.7); this.group.add(this.hemi);
    const pool = new THREE.SpotLight('#ffc89a', 60, 30, 0.55, 0.6, 1.6); this.pool = pool; pool.position.set(0, 14, 0); pool.target.position.set(0, 0, 0); this.group.add(pool, pool.target);
    void renderer;
    this.setStage('ferryman');
  }
  /** build a floor's world. Old stage is torn down and its GPU memory freed */
  setStage(id: string) {
    const make = STAGES[id] ?? STAGES.ferryman; if (id === this.stageId) return; this.stageId = id;
    if (this.stage) { this.stageGroup.remove(this.stage.group); this.stage.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mt = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach(x => { for (const v of Object.values(x)) if ((v as THREE.Texture)?.isTexture) (v as THREE.Texture).dispose(); x.dispose(); }); }); }
    const st = make(); this.stage = st; this.stageGroup.add(st.group); this.bell = st.bell ?? null;
    (st as { onThunder?: () => void }).onThunder = () => this.onThunder?.();
    const pk = JSON.stringify(st.floor); let tex = this.texCache.get(pk); if (!tex) { tex = stoneTextures(1024, st.floor); this.texCache.set(pk, tex); }
    Object.assign(this.stageMat, { map: tex.map, roughnessMap: tex.roughnessMap, normalMap: tex.normalMap, emissiveMap: tex.emissiveMap, emissive: new THREE.Color(tex.emissiveMap ? '#ffffff' : '#000000') }); this.stageMat.needsUpdate = true;
    const M = st.mood; this.key.color.set(M.key[0]); this.key.intensity = M.key[1]; this.key.position.set(...M.key[2]);
    this.rim.color.set(M.rim[0]); this.rim.intensity = M.rim[1]; this.hemi.color.set(M.hemi[0]); this.hemi.groundColor.set(M.hemi[1]); this.hemi.intensity = M.hemi[2];
    this.pool.color.set(M.pool[0]); this.pool.intensity = M.pool[1]; this.fog.color.set(M.fog[0]); this.fog.density = M.fog[1]; (this.scene.background as THREE.Color).set(M.bg);
    if (this.bloom) this.bloom.intensity = M.bloom ?? 0.6; if (this.tone) this.tone.mode = M.tone ?? 7;
    this.phase(1);
  }
  /** legacy per-boss tint: the stage owns the light now */
  setMood(_rim: string, _rimI: number, _pool: string) { /* stage moods replace this */ }
  phase(n: number) { this.stage?.phase?.(n); }
  /** The Boundless' void: only the floor and the fighters remain */
  setVoid(on: boolean) { if (on === this.voidOn) return; this.voidOn = on; this.stageGroup.visible = !on; this.scene.fog = on ? null : this.fog; }
  /** ring the bell / shake the world (deflects, breaks, deaths) */
  ring(str = 1) { this.bellVel += 0.08 * str; this.stage?.pulse?.(str); }
  update(dt: number) {
    this.t += dt;
    this.stage?.update(dt, this.t);
    if (this.stage?.floor.seams) { const k = 0.7 + 0.3 * Math.sin(this.t * 1.3) + (this.stage.flash?.() ?? 0) * 0.3; this.stageMat.emissiveIntensity = k * (1 + this.seamK); this.seamK = Math.max(0, this.seamK - dt); }
    if (this.bell) { this.bellVel += -this.bellSwing * 3.2 * dt - this.bellVel * 0.6 * dt; this.bellSwing += this.bellVel * dt * 60 * 0.016; this.bell.rotation.z = this.bellSwing; this.bell.rotation.x = this.bellSwing * 0.4; }
  }
}
