import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSky, Drift, sprite, softMat, rand, GLSL_NOISE } from './StageKit';

export const ARENA_R = 10.5;

export interface FloorPal { tint: [number, number, number]; bright: number; wet: number; seams?: string; rough?: number; }
export interface Mood { tone?: number; key: [string, number, [number, number, number]]; rim: [string, number]; hemi: [string, string, number]; pool: [string, number]; fog: [string, number]; bg: string; bloom?: number; }
export interface Stage {
  group: THREE.Group; mood: Mood; floor: FloorPal; bell?: THREE.Group;
  update(dt: number, t: number): void;
  /** the arena answers the fight: deflects, breaks, deaths */
  pulse?(s: number): void;
  phase?(n: number): void;
  /** a frame of lightning etc: returns extra light the arena should add this frame */
  flash?(): number;
}

// ============================================================================ helpers
function addBell(group: THREE.Group, y = 15, glowC = '#ff8a3a') {
  const bell = new THREE.Group(); bell.position.set(0, y, 0); group.add(bell);
  const pts: [number, number][] = [[0.0, 2.6], [0.5, 2.6], [0.9, 2.45], [1.15, 2.1], [1.3, 1.4], [1.45, 0.7], [1.75, 0.2], [1.95, 0.0], [1.85, -0.08], [1.6, 0.05], [1.3, 0.55], [1.12, 1.3], [0.98, 2.0], [0.6, 2.35], [0.0, 2.4]];
  const bronze = new THREE.MeshStandardMaterial({ color: '#7a5532', metalness: 0.85, roughness: 0.42 });
  const bellMesh = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 64), bronze); bellMesh.position.y = -2.6; bellMesh.castShadow = true; bell.add(bellMesh);
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.05, 8, 64), bronze); band.rotation.x = Math.PI / 2; band.position.y = -1.9; bell.add(band);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), bronze); clapper.position.y = -2.7; bell.add(clapper);
  const glow = new THREE.PointLight(glowC, 6, 9, 2); glow.position.y = -2.2; bell.add(glow);
  const linkGeo = new THREE.TorusGeometry(0.12, 0.035, 6, 12), linkMat = new THREE.MeshStandardMaterial({ color: '#3b332c', metalness: 0.8, roughness: 0.5 });
  const links = new THREE.InstancedMesh(linkGeo, linkMat, 4 * 60); let li = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let c = 0; c < 4; c++) {
    const a = c * Math.PI / 2 + Math.PI / 4, top = new THREE.Vector3(Math.cos(a) * 9, y + 19, Math.sin(a) * 9), bot = new THREE.Vector3(Math.cos(a) * 0.6, y + 0.1, Math.sin(a) * 0.6);
    for (let k = 0; k < 60; k++) { const p = bot.clone().lerp(top, k / 59); e.set(0, k % 2 ? Math.PI / 2 : 0, 0); q.setFromEuler(e);
      const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize()).multiply(q); m4.compose(p, qq, new THREE.Vector3(1, 1, 1)); links.setMatrixAt(li++, m4); }
  }
  group.add(links);
  return bell;
}
/** jagged rock column under a floating stage */
function plinth(depth: number, rBot: number, color: string, seed: number) {
  const g = new THREE.CylinderGeometry(ARENA_R + 0.05, rBot, depth, 72, 10, true); const p = g.attributes.position as THREE.BufferAttribute, r = rand(seed);
  const n: number[] = Array.from({ length: 72 * 11 }, () => r());
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (y + depth / 2) / depth; if (k > 0.97) continue;
    const ang = Math.atan2(p.getZ(i), p.getX(i)), j = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 72) % 72, row = Math.floor((1 - k) * 10);
    const d = 1 + (n[row * 72 + j] - 0.5) * 0.22 * (1 - k * 0.6) + Math.sin(ang * 5 + row) * 0.04; p.setX(i, p.getX(i) * d); p.setZ(i, p.getZ(i) * d); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true })); m.position.y = -depth / 2 - 0.02; m.receiveShadow = true; return m;
}

// ============================================================================ FLOOR I: THE GATE AT DAWN
/** a courtyard on a mountain's crown above a sea of cloud, the sun just clearing the horizon. Petals on the wind. */
export function dawnStage(): Stage {
  const group = new THREE.Group();
  const sunDir = new THREE.Vector3(0.32, 0.075, 0.95).normalize();
  const sky = makeSky(`
    float y = d.y; float sd = max(dot(d, uSun), 0.0); float az = atan(d.z, d.x);
    vec3 zen = vec3(0.04, 0.07, 0.26), mid = vec3(0.36, 0.16, 0.42), hor = vec3(1.0, 0.40, 0.16);
    col = mix(hor, mid, smoothstep(0.0, 0.2, y)); col = mix(col, zen, smoothstep(0.15, 0.7, y));
    col = mix(col, vec3(1.0, 0.62, 0.30), pow(sd, 3.0) * (1.0 - smoothstep(0.0, 0.4, y)) * 0.8);
    col += vec3(1.0, 0.5, 0.22) * pow(sd, 10.0) * 0.9 + vec3(1.0, 0.8, 0.55) * pow(sd, 90.0) * 0.9;
    col = mix(col, vec3(1.25, 1.1, 0.9), smoothstep(0.9990, 0.9994, sd));
    // long cloud bars lit gold from beneath
    vec2 cp = d.xz / max(y + 0.1, 0.06) * 0.7 + vec2(uT * 0.004, uT * 0.0015);
    float w = fbm(cp * vec2(0.6, 2.6)); w = smoothstep(0.5, 0.78, w) * smoothstep(0.02, 0.1, y) * (1.0 - smoothstep(0.35, 0.7, y));
    vec3 wc = mix(vec3(0.38, 0.22, 0.36), vec3(1.0, 0.64, 0.38), clamp(pow(sd, 2.0) * 1.6 + 0.15, 0.0, 1.0));
    col = mix(col, wc, w * 0.85);
    // ranges of peaks, nearest darkest, each farther one paler into the light
    for (int i = 3; i >= 0; i--) { float fi = float(i);
      float ridge = 0.008 + fi * 0.014 + (0.022 + fi * 0.008) * pow(fbm(vec2(az * (3.0 + fi * 1.7) + fi * 13.0, fi * 3.7)), 1.6) * 1.9
        + 0.012 * abs(sin(az * (19.0 + fi * 7.0) + fi));
      if (y < ridge) { float haze = 0.12 + fi * 0.24;
        vec3 shade = mix(vec3(0.10, 0.06, 0.16), vec3(0.92, 0.52, 0.36), pow(haze, 1.6) * 0.85);
        shade += vec3(1.0, 0.62, 0.34) * pow(sd, 6.0) * haze * 0.6;
        float snow = smoothstep(ridge - 0.01, ridge - 0.002, y) * (fi > 0.5 && fi < 2.5 ? 0.5 : 0.0);
        col = mix(shade, vec3(1.0, 0.85, 0.75), snow * 0.5); }
    }
    col *= 0.5;
  `, { uSun: { value: sunDir } });
  group.add(sky);

  // a sea of cloud far below: two layers moving at different speeds give it depth
  const cloudBody = (y0: number, k: number) => `
    float r = length(vW.xz);
    vec2 p = vW.xz * ${(0.03 * k).toFixed(4)} + vec2(uT * ${(0.015 * k).toFixed(4)}, uT * 0.005);
    float n = fbm(p) * 0.65 + fbm3(p * 3.3 + 4.0) * 0.35;
    // fake billow lighting: compare density toward the sun
    vec2 sdir = normalize(uSun.xz); float n2 = fbm(p + sdir * 0.12) * 0.65 + fbm3((p + sdir * 0.12) * 3.3 + 4.0) * 0.35;
    float lit = clamp((n - n2) * 9.0 + 0.5, 0.0, 1.0);
    float toward = pow(clamp(dot(normalize(vW.xz), sdir) * 0.5 + 0.5, 0.0, 1.0), 3.0);
    vec3 shade = vec3(0.30, 0.20, 0.46), gold = vec3(1.0, 0.56, 0.26), pink = vec3(0.95, 0.50, 0.55);
    col = mix(shade, mix(pink, gold, toward), lit) * (0.75 + 0.5 * smoothstep(0.3, 0.8, n));
    col += vec3(1.0, 0.55, 0.25) * toward * smoothstep(0.6, 0.9, lit) * 0.6;
    float fog = smoothstep(80.0, 235.0, r); col = mix(col, vec3(1.0, 0.48, 0.24) * (0.6 + toward * 0.6), fog * 0.8); col *= 0.55;
    a = smoothstep(${y0 < -9 ? '0.0' : '0.45'}, ${y0 < -9 ? '0.2' : '0.62'}, n) * (1.0 - smoothstep(180.0, 240.0, r)) * smoothstep(12.0, 24.0, r);`;
  for (const [y, k] of [[-11, 1], [-7.5, 1.6]] as [number, number][]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(245, 96), softMat(cloudBody(y, k), { uSun: { value: sunDir } }, { additive: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -50 + (y > -9 ? 1 : 0); group.add(m);
  }
  // the crown of rock the courtyard sits on, and a carved lip
  group.add(plinth(16, ARENA_R * 0.55, '#6b5f58', 4));
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 0.35, ARENA_R + 0.2, 0.4, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#8a7d72', roughness: 0.9 }));
  lip.position.y = -0.2; lip.receiveShadow = true; group.add(lip);
  // two gates facing each other across the courtyard; low stone lanterns between
  const stone = new THREE.MeshStandardMaterial({ color: '#7d7068', roughness: 0.95 }), lacquer = new THREE.MeshStandardMaterial({ color: '#8c2a1c', roughness: 0.7 });
  const gate = (ang: number) => {
    const gg = new THREE.Group(); const d = ARENA_R + 0.9; gg.position.set(Math.cos(ang) * d, 0, Math.sin(ang) * d); gg.lookAt(0, 0, 0);
    for (const sx of [-2.6, 2.6]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 6.4, 12), lacquer); post.position.set(sx, 3.0, 0); post.castShadow = true; gg.add(post);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.5, 12), stone); foot.position.set(sx, -0.05, 0); gg.add(foot); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.42, 0.55), lacquer); top.position.y = 6.25; top.castShadow = true; gg.add(top);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.22, 0.75), new THREE.MeshStandardMaterial({ color: '#2a2220', roughness: 0.8 })); cap.position.y = 6.55; gg.add(cap);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.28, 0.4), lacquer); tie.position.y = 5.2; gg.add(tie);
    group.add(gg);
  };
  gate(sunDir.x > 0 ? 0 : Math.PI); gate(Math.atan2(sunDir.z, sunDir.x) + Math.PI * 0.5);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39, d = ARENA_R + 0.25; const l = new THREE.Group(); l.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.7, 6), stone); b.position.y = 0.35; l.add(b);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), stone); h.position.y = 0.86; l.add(h);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.44), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc68a').multiplyScalar(2.2) })); lamp.position.y = 0.86; l.add(lamp);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 4), stone); roof.position.y = 1.17; roof.rotation.y = Math.PI / 4; l.add(roof);
    group.add(l); }
  // petals on the wind, and dust motes lit by the sun
  const petals = new Drift({ n: 700, r: 24, y0: -1, y1: 8, vel: [1.6, -0.25, 0.7], sway: 0.6, size: 0.24, color: '#ffffff', intensity: 1.1, tex: sprite('petal'), spin: 2.4, seed: 3 });
  const motes = new Drift({ n: 260, r: 16, y0: 0, y1: 7, vel: [0.12, 0.05, 0.08], sway: 0.25, size: 0.05, color: '#ffd9a8', intensity: 2.2, tex: sprite('mote'), additive: true, seed: 8, flicker: 0.4 });
  group.add(petals.points, motes.points);
  let gust = 0;
  return {
    group, floor: { tint: [1.0, 0.95, 0.9], bright: 1.25, wet: 0, rough: 0.92 },
    mood: { tone: 6, key: ['#ffc490', 2.6, [-18, 11, -16]], rim: ['#ff9a60', 3.2], hemi: ['#8a86c8', '#5a3a2a', 0.8], pool: ['#ffd8b0', 6], fog: ['#c88878', 0.0035], bg: '#d89a80', bloom: 0.35 },
    update(dt, t) { sky.material.uniforms.uT.value = t; group.traverse(o => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial; if (m?.uniforms?.uT && o !== sky) m.uniforms.uT.value = t; });
      gust = Math.max(0, gust - dt * 1.2); petals.mat.uniforms.uGust.value.set(gust * 5, gust * 1.2, gust * 2.5); petals.update(t); motes.update(t); },
    pulse(s) { gust = Math.min(2.5, gust + s * 0.9); },
  };
}

// ============================================================================ FLOOR II: THE CROSSING
/** the flooded base of the bell tower: black water, mist, a moonbeam through the roof, and lanterns rising forever into the dark */
export function crossingStage(): Stage {
  const group = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({ color: '#2a2729', roughness: 0.75 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 0.02, ARENA_R + 0.5, 0.6, 128, 1, true), rimMat); rim.position.y = -0.3; rim.receiveShadow = true; group.add(rim);
  const step = new THREE.Mesh(new THREE.RingGeometry(ARENA_R + 0.5, ARENA_R + 1.3, 128), rimMat); step.rotation.x = -Math.PI / 2; step.position.y = -0.58; group.add(step);
  const postMat = new THREE.MeshStandardMaterial({ color: '#2d241e', roughness: 0.9 }); const r = rand(3);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.2, rr = ARENA_R + 0.25;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.1 + r() * 0.5, 8), postMat); p.position.set(Math.cos(a) * rr, 0.3, Math.sin(a) * rr); p.rotation.z = (r() - 0.5) * 0.15; p.castShadow = true; group.add(p);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb46a').multiplyScalar(6) })); lamp.position.copy(p.position).setY(0.95 + r() * 0.2); group.add(lamp); }
  const water = new Reflector(new THREE.CircleGeometry(120, 64), { textureWidth: Math.floor(innerWidth * 0.5), textureHeight: Math.floor(innerHeight * 0.5), color: 0x3a3c44, clipBias: 0.003 });
  water.rotation.x = -Math.PI / 2; water.position.y = -0.62; group.add(water);
  const film = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshBasicMaterial({ color: '#06070a', transparent: true, opacity: 0.32, depthWrite: false })); film.rotation.x = -Math.PI / 2; film.position.y = -0.6; group.add(film);
  // the tower: dark walls, warm doorways at the waterline, and an opening far above where the moon gets in
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 70, 64, 1, true), new THREE.MeshStandardMaterial({ color: '#141216', roughness: 1, side: THREE.BackSide })); wall.position.y = 27; group.add(wall);
  const archMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { c: { value: new THREE.Color('#ff8a3a') } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 c; varying vec2 vP; void main(){ float y = clamp(vP.y / 7.6, 0.0, 1.0); float x = abs(vP.x) / 1.6; float a = pow(1.0 - y, 1.8) * (1.0 - pow(x, 3.0)) * 0.32; gl_FragColor = vec4(c * (0.6 + 0.9 * (1.0 - y)), a); }` });
  const archShape = new THREE.Shape(); archShape.moveTo(-1.6, 0); archShape.lineTo(-1.6, 6); archShape.absarc(0, 6, 1.6, Math.PI, 0, true); archShape.lineTo(1.6, 0); archShape.lineTo(-1.6, 0);
  const archGeo = new THREE.ShapeGeometry(archShape, 16), jambMat = new THREE.MeshStandardMaterial({ color: '#221d1c', roughness: 1 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, d = 45.6; const m = new THREE.Mesh(archGeo, archMat); m.position.set(Math.cos(a) * d, -0.6, Math.sin(a) * d); m.lookAt(0, m.position.y, 0); group.add(m);
    for (const sx of [-1.85, 1.85]) { const j = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.5, 0.6), jambMat); j.position.set(sx, 3.6, 0.2); m.add(j); } }
  // tiers of small lit windows climbing the walls: the tower's height reads at a glance
  const winGeo = new THREE.PlaneGeometry(0.3, 1.3), winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a30').multiplyScalar(0.8), fog: true });
  const wins = new THREE.InstancedMesh(winGeo, winMat, 220); const wr = rand(17); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 220; i++) { const a = wr() * Math.PI * 2, y = 9 + Math.floor(wr() * 9) * 5.5 + wr() * 0.3; const p = new THREE.Vector3(Math.cos(a) * 45.8, y, Math.sin(a) * 45.8);
    q.setFromAxisAngle(up, -a - Math.PI / 2); m4.compose(p, q, new THREE.Vector3(1, 1, 1).multiplyScalar(wr() < 0.15 ? 0 : 0.8 + wr() * 0.5)); wins.setMatrixAt(i, m4); }
  group.add(wins);
  const bell = addBell(group);
  // moonlight falling through the roof onto the stage, with dust turning in it
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 9.5, 62, 48, 1, true), softMat(`
    float y = (vP.y + 31.0) / 62.0; float edge = pow(abs(dot(vN, vV)), 1.6);
    float rays = 0.55 + 0.45 * fbm(vec2(atan(vP.z, vP.x) * 5.0, y * 2.0 - uT * 0.05));
    a = edge * rays * smoothstep(0.0, 0.25, y) * (1.0 - smoothstep(0.8, 1.0, y)) * 0.045 * uK; col = vec3(0.62, 0.74, 1.0) * 1.1;`, { uK: { value: 1 } }));
  beam.position.y = 30.5; beam.renderOrder = 5; group.add(beam);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfe0ff').multiplyScalar(3), fog: false })); moonDisc.rotation.x = Math.PI / 2; moonDisc.position.y = 61.9; group.add(moonDisc);
  const roof = new THREE.Mesh(new THREE.RingGeometry(3.4, 47, 64), new THREE.MeshStandardMaterial({ color: '#0d0c10', roughness: 1, side: THREE.DoubleSide })); roof.rotation.x = Math.PI / 2; roof.position.y = 62; group.add(roof);
  const dust = new Drift({ n: 380, r: 9, y0: 0, y1: 20, vel: [0.05, 0.08, 0.03], sway: 0.4, size: 0.045, color: '#bcd0ff', intensity: 1.8, tex: sprite('mote'), additive: true, seed: 5, flicker: 0.5 });
  group.add(dust.points);
  // mist on the water: two thin layers drifting against each other
  const mistBody = (k: number) => `float r = length(vW.xz); vec2 p = vW.xz * 0.07 + vec2(uT * ${(0.03 * k).toFixed(3)}, uT * ${(-0.02 * k).toFixed(3)});
    float n = fbm(p) * 0.7 + fbm3(p * 2.7 - uT * 0.02) * 0.3; a = smoothstep(0.5, 0.85, n) * smoothstep(11.5, 16.0, r) * (1.0 - smoothstep(26.0, 42.0, r)) * 0.22; col = mix(vec3(0.16, 0.14, 0.2), vec3(0.55, 0.36, 0.24), smoothstep(0.5, 0.9, n));`;
  for (const [y, k] of [[-0.45, 1], [0.05, -1.4]] as [number, number][]) { const m = new THREE.Mesh(new THREE.RingGeometry(10.8, 46, 96, 1), softMat(mistBody(k), {}, { additive: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 4; group.add(m); }
  // paper lanterns drifting on the water, and lanterns rising forever into the dark
  const lanternGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.32, 10), lanternMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb070').multiplyScalar(3.2) });
  const floating: { m: THREE.Mesh; base: THREE.Vector3; ph: number }[] = []; const lr = rand(11);
  for (let i = 0; i < 46; i++) { const a = lr() * Math.PI * 2, d = ARENA_R + 2.5 + lr() * 22; const m = new THREE.Mesh(lanternGeo, lanternMat); m.position.set(Math.cos(a) * d, -0.45, Math.sin(a) * d); group.add(m); floating.push({ m, base: m.position.clone(), ph: lr() * 10 }); }
  const rising = new Drift({ n: 520, r: 42, rMin: 13, y0: -0.4, y1: 58, vel: [0.04, 0.45, 0.02], sway: 0.8, size: 1.15, color: '#ffa040', intensity: 1.5, tex: sprite('lantern'), additive: true, seed: 13, flicker: 0.12 });
  group.add(rising.points);
  // empty ferries drifting through the mist, each with one lantern on a pole
  const hullShape = new THREE.Shape(); hullShape.moveTo(-2.6, 0.35); hullShape.quadraticCurveTo(-2.2, -0.35, -0.8, -0.42); hullShape.lineTo(0.9, -0.42); hullShape.quadraticCurveTo(2.4, -0.3, 3.0, 0.5); hullShape.lineTo(2.6, 0.45); hullShape.quadraticCurveTo(1.8, 0.05, 0.8, 0.0); hullShape.lineTo(-1.6, 0.0); hullShape.quadraticCurveTo(-2.3, 0.05, -2.6, 0.35);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 1.1, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2, curveSegments: 10 }); hullGeo.translate(0, 0, -0.55);
  const woodMat = new THREE.MeshStandardMaterial({ color: '#1e1814', roughness: 0.9 }), glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb070').multiplyScalar(4) });
  const ferries: { g: THREE.Group; r: number; w: number; ph: number }[] = [];
  for (const [rr, w, ph] of [[15.5, 0.05, 0.4], [21, -0.034, 2.2], [29, 0.022, 4.4]] as [number, number, number][]) {
    const fg = new THREE.Group(); const hull = new THREE.Mesh(hullGeo, woodMat); hull.position.y = -0.3; fg.add(hull);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.4, 6), woodMat); pole.position.set(2.3, 1.0, 0); pole.rotation.z = -0.15; fg.add(pole);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), woodMat); arm.position.set(2.65, 2.1, 0); arm.rotation.z = Math.PI / 2; fg.add(arm);
    const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.3, 10), glowMat); lan.position.set(2.9, 1.85, 0); fg.add(lan);
    const pl = new THREE.PointLight('#ff9a50', 3, 7, 2); pl.position.copy(lan.position); fg.add(pl);
    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.4, 5), woodMat); oar.position.set(-2.2, 0.3, 0.5); oar.rotation.set(0.5, 0, 0.9); fg.add(oar);
    group.add(fg); ferries.push({ g: fg, r: rr, w, ph });
  }
  let surge = 0, ph2 = 0;
  return {
    group, bell, floor: { tint: [1.0, 0.97, 0.93], bright: 1.0, wet: 1 },
    mood: { key: ['#ffd2a6', 2.0, [-9, 16, -6]], rim: ['#b8c4e0', 1.4], hemi: ['#4a4a66', '#120e0c', 0.75], pool: ['#c8d4ff', 42], fog: ['#08070a', 0.016], bg: '#07070b' },
    update(dt, t) {
      for (const f of ferries) { const a = f.ph + t * f.w; f.g.position.set(Math.cos(a) * f.r, -0.32 + Math.sin(t * 0.9 + f.ph) * 0.04, Math.sin(a) * f.r); f.g.rotation.set(Math.sin(t * 0.7 + f.ph) * 0.03, -a - Math.sign(f.w) * Math.PI / 2, Math.sin(t * 0.6 + f.ph) * 0.04); }
      for (const l of floating) { l.m.position.y = l.base.y + Math.sin(t * 1.3 + l.ph) * 0.03; l.m.position.x = l.base.x + Math.sin(t * 0.2 + l.ph) * 0.3; }
      group.traverse(o => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial; if (m?.uniforms?.uT && !(o as THREE.Points).isPoints) m.uniforms.uT.value = t; });
      surge = Math.max(0, surge - dt * 0.6);
      rising.update(t * (1 + ph2 * 0.8) + surge * 3); rising.mat.uniforms.uC.value.set('#ffa040').multiplyScalar(1.5 + surge * 1.2 + ph2 * 0.7); dust.update(t);
    },
    pulse(s) { surge = Math.min(2, surge + s * 0.5); },
    phase(n) { ph2 = n >= 2 ? 1 : 0; },
  };
}

// ============================================================================ FLOOR III: THE FIELD OF BLADES
/** a dead battlefield under a blood moon: obsidian seamed with magma, an army's swords planted to the horizon, a storm turning overhead */
export function bladesStage(): Stage {
  const group = new THREE.Group();
  const moonDir = new THREE.Vector3(-0.3, 0.13, 0.95).normalize();
  const flashU = { value: 0 }, flashDir = { value: new THREE.Vector3(0, 0.5, -1).normalize() }, vortex = { value: 0.02 };
  const sky = makeSky(`
    float y = d.y;
    // storm clouds turning slowly about the zenith, lit from below by the burning field
    float ang = atan(d.z, d.x) + uT * uVortex * (1.2 - y), rr = acos(clamp(y, -1.0, 1.0));
    vec2 p = vec2(cos(ang), sin(ang)) * rr * 3.0;
    float n = fbm(p * 1.4 + uT * 0.01), n2 = fbm(p * 3.3 - uT * 0.02);
    float cl = smoothstep(0.35, 0.8, n * 0.7 + n2 * 0.4);
    vec3 base = mix(vec3(0.13, 0.022, 0.018), vec3(0.006, 0.002, 0.004), smoothstep(-0.02, 0.22, y));
    vec3 under = vec3(0.5, 0.09, 0.03) * (1.0 - smoothstep(0.0, 0.2, y));
    float cx = n * 0.7 + n2 * 0.4; float edge = smoothstep(0.5, 0.55, cx) - smoothstep(0.55, 0.62, cx);
    col = base * (1.0 - cl * 0.6) + cl * under * 1.1 + edge * vec3(0.22, 0.04, 0.02) * (1.0 - smoothstep(0.0, 0.3, y));
    // blood moon with a wide halo
    float md = max(dot(d, uMoon), 0.0);
    col += vec3(0.6, 0.06, 0.03) * pow(md, 14.0) * 0.35 + vec3(0.9, 0.16, 0.06) * pow(md, 200.0) * 0.5;
    float disc = smoothstep(0.9982, 0.9985, md); float crater = fbm(d.xy * 90.0); col = mix(col, vec3(0.62, 0.07, 0.035) * (0.7 + 0.5 * crater), disc * (1.0 - cl * 0.45));
    // lightning lights the clouds from inside
    float fl = pow(max(dot(d, uFlashDir), 0.0), 10.0); col += vec3(0.7, 0.55, 0.9) * uFlash * fl * (0.08 + cl * 0.7);
    col += vec3(1.0, 0.35, 0.1) * (1.0 - smoothstep(-0.05, 0.06, y)) * 0.35;
  `, { uMoon: { value: moonDir }, uFlash: flashU, uFlashDir: flashDir, uVortex: vortex });
  group.add(sky);
  const camFwd = new THREE.Vector3(0, 0, 1); const prevOBR = sky.onBeforeRender; sky.onBeforeRender = (r, sc, cam, ...rest) => { prevOBR.call(sky, r, sc, cam, ...rest); cam.getWorldDirection(camFwd); };
  // the field: ash and cooled obsidian, cracked, the cracks still glowing
  const crackK = { value: 1 }, pulseU = { value: 0 };
  const ground = new THREE.Mesh(new THREE.CircleGeometry(245, 128), softMat(`
    float r = length(vW.xz);
    vec3 v = voro(vW.xz * 0.16); vec3 v2 = voro(vW.xz * 0.55 + 3.0);
    float fw = fwidth(v.x), fw2 = fwidth(v2.x);
    float crack = (1.0 - smoothstep(0.0, 0.06 + fw * 1.5, v.x)) * clamp(0.1 / (fw * 6.0 + 0.1), 0.0, 1.0);
    float fine = (1.0 - smoothstep(0.0, 0.04 + fw2 * 1.5, v2.x)) * clamp(0.05 / (fw2 * 8.0 + 0.05), 0.0, 1.0) * (1.0 - smoothstep(14.0, 40.0, r));
    float heat = 0.55 + 0.45 * sin(uT * 1.3 + v.y * 6.28);
    float ash = fbm(vW.xz * 0.08) * 0.6 + fbm3(vW.xz * 0.9) * 0.4;
    col = vec3(0.010, 0.0075, 0.008) * (0.5 + ash * 1.0);
    vec3 lava = vec3(1.0, 0.32, 0.06);
    col += lava * (crack * heat * 0.85 + fine * 0.25 * heat) * uK * (1.0 + uPulse * 2.0) * (1.0 - smoothstep(30.0, 240.0, r));
    col += vec3(0.5, 0.08, 0.02) * crack * 0.25 * smoothstep(12.0, 80.0, r);
    col = mix(col, vec3(0.06, 0.010, 0.008), smoothstep(30.0, 200.0, r) * 0.95); a = 1.0;`, { uK: crackK, uPulse: pulseU }, { additive: false, side: THREE.FrontSide }));
  (ground.material as THREE.ShaderMaterial).transparent = false; (ground.material as THREE.ShaderMaterial).depthWrite = true;
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.55; group.add(ground);
  const obs = new THREE.MeshStandardMaterial({ color: '#16121a', roughness: 0.35, metalness: 0.2 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 0.02, ARENA_R + 0.7, 0.55, 128, 1, true), obs); rim.position.y = -0.275; rim.receiveShadow = true; group.add(rim);
  // an army's swords, planted point-down out to the horizon
  const blade = new THREE.BoxGeometry(0.075, 0.78, 0.016, 1, 4, 1); { const p = blade.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.39; p.setX(i, p.getX(i) * (0.55 + 0.45 * y / 0.78)); } blade.translate(0, 0.39, 0); }
  const fuller = new THREE.BoxGeometry(0.02, 0.6, 0.019); fuller.translate(0, 0.42, 0);
  const guard = new THREE.BoxGeometry(0.24, 0.028, 0.045); guard.translate(0, 0.79, 0);
  const grip = new THREE.CylinderGeometry(0.018, 0.02, 0.17, 6); grip.translate(0, 0.895, 0);
  const pommel = new THREE.SphereGeometry(0.024, 8, 6); pommel.translate(0, 0.99, 0);
  const swordGeo = mergeGeometries([blade, guard, grip, pommel, fuller].map(g => g.toNonIndexed()))!; swordGeo.computeVertexNormals();
  const swordMat = new THREE.MeshStandardMaterial({ color: '#3a3434', metalness: 0.75, roughness: 0.45 });
  const N = 340, swords = new THREE.InstancedMesh(swordGeo, swordMat, N); const sr = rand(31); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let k = 0; for (let i = 0; i < N * 3 && k < N; i++) {
    const a = sr() * Math.PI * 2, d = 14 + Math.pow(sr(), 1.4) * 160; const s = (d < 35 ? 1.4 + sr() * 1.8 : 2.5 + sr() * 5) * (d > 90 ? 1.7 : 1);
    if (d < 26 && sr() < 0.6) continue;
    e.set((sr() - 0.5) * 0.5, sr() * 6.28, (sr() - 0.5) * 0.5); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(Math.cos(a) * d, -0.55 - s * (0.12 + sr() * 0.15), Math.sin(a) * d), q, new THREE.Vector3(s, s, s)); swords.setMatrixAt(k++, m4);
  }
  swords.count = k; swords.castShadow = false; group.add(swords);
  // the moon's red light, embers blown sideways off the field, and ash
  const embers = new Drift({ n: 900, r: 34, y0: -0.5, y1: 16, vel: [2.2, 0.9, 0.6], sway: 0.5, size: 0.07, color: '#ffffff', intensity: 2.4, tex: sprite('ember'), additive: true, seed: 7, flicker: 0.6 });
  const ash = new Drift({ n: 420, r: 26, y0: -0.5, y1: 12, vel: [1.4, -0.35, 0.5], sway: 0.7, size: 0.09, color: '#6a5c5c', intensity: 1, tex: sprite('flake'), spin: 3, seed: 9, alpha: 0.75 });
  group.add(embers.points, ash.points);
  // the bolt itself: a jagged, branching tube rebuilt for every strike
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8dcff').multiplyScalar(5), fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const bolt = new THREE.Group(); group.add(bolt);
  const makeBolt = (dir: THREE.Vector3) => {
    bolt.children.forEach(c => (c as THREE.Mesh).geometry.dispose()); bolt.clear();
    const az = Math.atan2(dir.z, dir.x), D = 120 + Math.random() * 50;
    const seg = (from: THREE.Vector3, len: number, n: number, w: number, depth: number) => {
      const pts = [from.clone()]; const p = from.clone();
      for (let i = 0; i < n; i++) { p.add(new THREE.Vector3((Math.random() - 0.5) * len * 0.5, -len, (Math.random() - 0.5) * len * 0.5)); pts.push(p.clone());
        if (depth < 2 && Math.random() < 0.25) seg(p.clone(), len * 0.6, Math.floor(n * 0.4) + 1, w * 0.55, depth + 1); }
      bolt.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), n * 3, w, 4, false), boltMat));
    };
    seg(new THREE.Vector3(Math.cos(az) * D, 52, Math.sin(az) * D), 4.6 + Math.random() * 1.4, 12, 0.8, 0);
  };
  const flashL = new THREE.DirectionalLight('#c8b8ff', 0); flashL.position.set(-20, 40, -30); group.add(flashL, flashL.target);
  let next = 4, flash = 0, pulse = 0, ph2 = 0;
  return {
    group, floor: { tint: [0.6, 0.55, 0.62], bright: 0.38, wet: 0.5, rough: 0.68, seams: '#ff5a14' },
    mood: { tone: 6, key: ['#ff6a4a', 0.7, [moonDir.x * 30, 12, moonDir.z * 30]], rim: ['#ff4a2a', 1.4], hemi: ['#5a2028', '#2a0806', 0.6], pool: ['#ff9a6a', 5], fog: ['#240806', 0.011], bg: '#1a0504', bloom: 0.22 },
    update(dt, t) {
      sky.material.uniforms.uT.value = t; (ground.material as THREE.ShaderMaterial).uniforms.uT.value = t;
      next -= dt; if (next <= 0) { next = (ph2 ? 2 : 4) + Math.random() * 6; flash = 1; const aa = Math.atan2(camFwd.z, camFwd.x) + (Math.random() - 0.5) * 1.1; flashDir.value.set(Math.cos(aa), 0.25 + Math.random() * 0.25, Math.sin(aa)).normalize(); makeBolt(flashDir.value); flashL.position.copy(flashDir.value).multiplyScalar(40); this.onThunder?.(); }
      const fl = flash > 0 ? flash * (0.6 + 0.4 * Math.sin(t * 90) ** 2) : 0; flash = Math.max(0, flash - dt * 3.2);
      flashU.value = fl; flashL.intensity = fl * 0.8; bolt.visible = flash > 0.35; boltMat.opacity = Math.min(1, fl * 1.4);
      pulse = Math.max(0, pulse - dt * 1.5); pulseU.value = pulse; crackK.value = 1 + ph2 * 0.9; vortex.value = 0.02 + ph2 * 0.05;
      embers.update(t * (1 + ph2 * 0.6)); ash.update(t);
    },
    pulse(s) { pulse = Math.min(1.5, pulse + s * 0.6); },
    phase(n) { ph2 = n >= 2 ? 1 : 0; },
    flash: () => flash,
    strike() { next = 0; },
  } as Stage & { onThunder?: () => void; strike(): void };
}

export const STAGES: Record<string, () => Stage> = { warden: dawnStage, ferryman: crossingStage, warlord: bladesStage };
void GLSL_NOISE;
