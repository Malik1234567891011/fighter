import * as THREE from 'three';

/** shared GLSL: value noise, fbm, voronoi edge distance */
export const GLSL_NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n + 17.17)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
float fbm3(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++){ s += a * vn(p); p = p * 2.07 + vec2(5.1, 1.3); a *= 0.5; } return s; }
// distance to the nearest cell edge, and that cell's id
vec3 voro(vec2 p){ vec2 n = floor(p), f = fract(p); float md = 8.0; vec2 mr = vec2(0), mg = vec2(0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 g = vec2(float(i), float(j)); vec2 o = h22(n + g); vec2 r = g + o - f; float d = dot(r, r); if (d < md){ md = d; mr = r; mg = g; } }
  md = 8.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){ vec2 g = mg + vec2(float(i), float(j)); vec2 o = h22(n + g); vec2 r = g + o - f; if (dot(mr - r, mr - r) > 0.00001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
  return vec3(md, h21(n + mg), 0.0); }
`;

/** a sky sphere that follows the camera. body: GLSL that sets vec3 col from vec3 d (unit view direction) and uniforms */
export function makeSky(body: string, uniforms: Record<string, THREE.IUniform>) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uT: { value: 0 }, ...uniforms },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform float uT; ${Object.keys(uniforms).map(k => `uniform ${glslType(uniforms[k].value)} ${k};`).join(' ')} varying vec3 vD; ${GLSL_NOISE}
      void main(){ vec3 d = normalize(vD); vec3 col = vec3(0.0); ${body} gl_FragColor = vec4(col, 1.0); }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(250, 64, 32), mat); m.renderOrder = -100; m.frustumCulled = false;
  m.onBeforeRender = (_r, _s, cam) => { m.position.copy(cam.position); };
  return m;
}
function glslType(v: unknown) { return v instanceof THREE.Color || v instanceof THREE.Vector3 ? 'vec3' : v instanceof THREE.Vector2 ? 'vec2' : v instanceof THREE.Vector4 ? 'vec4' : 'float'; }

/** sprites for particles, drawn once on a canvas */
export function sprite(kind: 'dot' | 'petal' | 'lantern' | 'flake' | 'ember' | 'mote') {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!;
  if (kind === 'dot' || kind === 'mote') { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(kind === 'mote' ? 0.15 : 0.3, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
  if (kind === 'ember') { const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,230,180,0.9)'); g.addColorStop(0.45, 'rgba(255,140,60,0.25)'); g.addColorStop(1, 'rgba(255,80,20,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
  if (kind === 'petal') { x.translate(32, 32); x.rotate(0.5); const g = x.createLinearGradient(-20, 0, 20, 0); g.addColorStop(0, 'rgba(255,214,226,1)'); g.addColorStop(1, 'rgba(255,246,248,1)'); x.fillStyle = g;
    x.beginPath(); x.moveTo(-22, 0); x.bezierCurveTo(-10, -14, 12, -12, 22, -2); x.lineTo(16, 0); x.lineTo(22, 3); x.bezierCurveTo(12, 12, -10, 13, -22, 0); x.fill(); }
  if (kind === 'flake') { x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = 10 + Math.random() * 12; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.fill(); }
  if (kind === 'lantern') {  // a paper lantern seen from the side: warm body, dark rims, a hot core
    const g = x.createRadialGradient(32, 36, 2, 32, 34, 26); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.5, 'rgba(255,170,80,1)'); g.addColorStop(1, 'rgba(200,70,20,1)');
    x.fillStyle = g; x.beginPath(); x.moveTo(24, 20); x.quadraticCurveTo(19, 34, 25, 47); x.lineTo(39, 47); x.quadraticCurveTo(45, 34, 40, 20); x.closePath(); x.fill();
    x.fillStyle = 'rgba(40,16,8,1)'; x.fillRect(25, 18, 14, 3); x.fillRect(26, 46, 12, 2);
    x.globalCompositeOperation = 'destination-over'; const h = x.createRadialGradient(32, 34, 6, 32, 34, 32); h.addColorStop(0, 'rgba(255,150,70,0.55)'); h.addColorStop(0.5, 'rgba(255,120,50,0.18)'); h.addColorStop(1, 'rgba(255,100,40,0)'); x.fillStyle = h; x.fillRect(0, 0, S, S); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export interface DriftOpts { n: number; r: number; rMin?: number; y0: number; y1: number; vel: [number, number, number]; sway?: number; size: number; color: THREE.ColorRepresentation; intensity?: number;
  tex: THREE.Texture; additive?: boolean; spin?: number; alpha?: number; seed?: number; flicker?: number; }
/** particles animated entirely on the GPU: drift by a velocity, wrap inside a box, sway, fade at the box's edges */
export class Drift {
  points: THREE.Points; mat: THREE.ShaderMaterial;
  constructor(o: DriftOpts) {
    let s = (o.seed ?? 1) * 9301 + 49297; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const pos = new Float32Array(o.n * 3), seed = new Float32Array(o.n * 4);
    for (let i = 0; i < o.n; i++) { pos.set([(rnd() * 2 - 1) * o.r, o.y0 + rnd() * (o.y1 - o.y0), (rnd() * 2 - 1) * o.r], i * 3); seed.set([rnd(), rnd(), rnd(), rnd()], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(seed, 4));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uT: { value: 0 }, uVel: { value: new THREE.Vector3(...o.vel) }, uGust: { value: new THREE.Vector3() }, uR: { value: o.r }, uRmin: { value: o.rMin ?? 0 }, uY0: { value: o.y0 }, uY1: { value: o.y1 },
        uSway: { value: o.sway ?? 0.3 }, uSize: { value: o.size }, uPx: { value: innerHeight * 0.5 }, uC: { value: new THREE.Color(o.color).multiplyScalar(o.intensity ?? 1) }, uTex: { value: o.tex },
        uSpin: { value: o.spin ?? 0 }, uA: { value: o.alpha ?? 1 }, uFlick: { value: o.flicker ?? 0 }, uOff: { value: new THREE.Vector3() } },
      vertexShader: `uniform float uT, uR, uRmin, uY0, uY1, uSway, uSize, uPx, uSpin, uFlick; uniform vec3 uVel, uGust, uOff; attribute vec4 aS; varying float vA; varying float vRot;
        void main(){
          float T = uT + aS.x * 97.0;
          vec3 p = position + uVel * (0.6 + 0.8 * aS.w) * T + uGust * (0.5 + aS.y) + uOff;
          float H = uY1 - uY0; p.y = uY0 + mod(p.y - uY0, H);
          p.xz = mod(p.xz + uR, 2.0 * uR) - uR;
          p.x += sin(uT * (0.5 + aS.y) + aS.z * 6.28) * uSway; p.z += cos(uT * (0.4 + aS.z) + aS.y * 6.28) * uSway;
          float yN = (p.y - uY0) / H; vA = smoothstep(0.0, 0.08, yN) * (1.0 - smoothstep(0.82, 1.0, yN));
          vec2 e = abs(p.xz) / uR; vA *= 1.0 - smoothstep(0.8, 1.0, max(e.x, e.y));
          vA *= smoothstep(uRmin - 1.5, uRmin + 0.5, length(p.xz));
          vA *= 1.0 - uFlick * (0.5 + 0.5 * sin(uT * (6.0 + aS.z * 9.0) + aS.x * 40.0));
          vRot = uSpin * (aS.y - 0.5) * T + aS.z * 6.28;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = min(uSize * (0.6 + 0.8 * aS.w) * uPx / max(-mv.z, 0.5), 120.0);
        }`,
      fragmentShader: `uniform vec3 uC; uniform sampler2D uTex; uniform float uA; varying float vA; varying float vRot;
        void main(){ vec2 c = gl_PointCoord - 0.5; float s = sin(vRot), k = cos(vRot); c = vec2(k * c.x - s * c.y, s * c.x + k * c.y) + 0.5;
          vec4 t = texture2D(uTex, c); float a = t.a * vA * uA; if (a < 0.01) discard; gl_FragColor = vec4(uC * t.rgb, a); }` });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false;
  }
  update(t: number) { this.mat.uniforms.uT.value = t; this.mat.uniforms.uPx.value = innerHeight * 0.5; }
}

/** additive shader material for soft volumes (beams, mist): body sets float a and vec3 col, from vP (local), vW (world), vN/vV (view normal / view dir) */
export function softMat(body: string, uniforms: Record<string, THREE.IUniform>, opts: { additive?: boolean; side?: THREE.Side } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: opts.side ?? THREE.DoubleSide, blending: opts.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, ...uniforms },
    vertexShader: `varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(normalMatrix * normal); vec4 mv = viewMatrix * w; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; ${Object.keys(uniforms).map(k => `uniform ${glslType(uniforms[k].value)} ${k};`).join(' ')} varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec3 vV; ${GLSL_NOISE}
      void main(){ float a = 0.0; vec3 col = vec3(0.0); ${body} if (a <= 0.001) discard; gl_FragColor = vec4(col, a); }` });
}

export function rand(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
