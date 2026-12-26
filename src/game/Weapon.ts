import * as THREE from 'three';
import type { HeroModel } from '../anim/Hero';
import type { ClipInfo } from '../anim/Clips';

/** A weapon built along +Y from the guard (y=0). handle below 0, blade/head above. Edge faces +X. */
export interface Weapon { obj: THREE.Group; base: THREE.Vector3; tip: THREE.Vector3; length: number; glow: THREE.Material[] }

/** Emberbrand: Ryuga's katana. Dark steel, ember hamon, crimson diamond wrap, flame-cut tsuba. */
export type KatanaStyle = { spine?: string; flat?: string; edge?: string; steel?: string; emissive?: string; hamon?: string; hamonK?: number; wrap?: string; diamond?: string; tassel?: boolean; flames?: boolean };
export function makeKatana(st: KatanaStyle = {}): Weapon {
  const g = new THREE.Group();
  const L = 1.02, curve = 0.045;
  // blade: extruded profile (spine at -X, edge at +X), bent along a gentle arc
  const prof = new THREE.Shape(); prof.moveTo(-0.017, 0); prof.lineTo(0.016, 0); prof.lineTo(0.0, 0.0035); prof.lineTo(-0.017, 0.0035);
  const N = 40, pos: number[] = [], idx: number[] = [], edge: number[] = [];
  const W = (u: number) => (u < 0.9 ? 1 : 1 - (u - 0.9) / 0.1 * 0.85);          // taper into the kissaki
  // an anime blade reads broader than a real one at fighting-game distance
  const sec = [[-0.022, -0.0036], [0.0, -0.0048], [0.025, 0], [0.0, 0.0048], [-0.022, 0.0036]].map(([x, z]) => [x * 1.5, z * 2.1]);   // reads as a blade at fight distance, even edge-on
  for (let i = 0; i <= N; i++) {
    const u = i / N, y = u * L, bend = -curve * Math.pow(u, 2) * 1.0;          // curve the tip toward the spine side
    const w = W(u);
    for (const [x, z] of sec) pos.push(bend + x * w + (u > 0.9 ? (x > 0 ? -(u - 0.9) * 0.12 : 0) : 0), y, z * (0.7 + 0.3 * w));
    edge.push(bend + 0.0375 * w - (u > 0.9 ? (u - 0.9) * 0.12 : 0), y, 0);
  }
  const S = sec.length;
  for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S, c = a + S, d = b + S; idx.push(a, c, b, b, c, d); }
  const tipI = pos.length / 3; pos.push(-curve - 0.004, L + 0.012, 0);
  for (let k = 0; k < S; k++) idx.push(N * S + k, tipI, N * S + (k + 1) % S);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
  { // ground-blade shading: dark spine, mid flats, a bright polished edge bevel, so it reads as a sharpened sword from any side
    const sp = new THREE.Color(st.spine ?? '#2a2c34'), fl = new THREE.Color(st.flat ?? '#8c919c'), ed = new THREE.Color(st.edge ?? '#f4f6ff'), col: number[] = [];
    const per = [sp, fl, ed, fl, sp]; for (let i = 0; i <= N; i++) for (let k = 0; k < S; k++) col.push(per[k].r, per[k].g, per[k].b); col.push(ed.r, ed.g, ed.b);
    bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, color: st.steel ?? '#c8ccd6', metalness: 0.95, roughness: 0.22, emissive: st.emissive ?? '#1a0c08', emissiveIntensity: 0.6 });
  const blade = new THREE.Mesh(bg, steel); blade.castShadow = true; g.add(blade);
  // hamon: glowing ember line just inside the edge
  const hamonPts = []; for (let i = 0; i <= N; i++) hamonPts.push(new THREE.Vector3(edge[i * 3] - 0.008 + Math.sin(i * 1.7) * 0.0025, edge[i * 3 + 1], 0));
  const hamonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(st.hamon ?? '#ff6a2a').multiplyScalar(st.hamonK ?? 2.2), toneMapped: true });
  const hamon = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hamonPts), 60, 0.0024, 4), hamonMat); g.add(hamon);
  // habaki + tsuba
  const brass = new THREE.MeshStandardMaterial({ color: '#8a6a3a', metalness: 0.9, roughness: 0.35 });
  const hab = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.012), brass); hab.position.y = 0.018; g.add(hab);
  const tsuShape = new THREE.Shape(); tsuShape.absarc(0, 0, 0.042, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.moveTo(-0.018, -0.006); hole.lineTo(0.018, -0.006); hole.lineTo(0.018, 0.006); hole.lineTo(-0.018, 0.006); tsuShape.holes.push(hole);
  const flame = new THREE.Path(); flame.moveTo(0.022, -0.012); flame.quadraticCurveTo(0.036, 0, 0.026, 0.016); flame.quadraticCurveTo(0.03, 0.002, 0.022, -0.012); if (st.flames !== false) tsuShape.holes.push(flame);
  const flame2 = new THREE.Path(); flame2.moveTo(-0.022, 0.012); flame2.quadraticCurveTo(-0.036, 0, -0.026, -0.016); flame2.quadraticCurveTo(-0.03, -0.002, -0.022, 0.012); if (st.flames !== false) tsuShape.holes.push(flame2);
  const iron = new THREE.MeshStandardMaterial({ color: '#16161a', metalness: 0.8, roughness: 0.5 });
  const tsuba = new THREE.Mesh(new THREE.ExtrudeGeometry(tsuShape, { depth: 0.006, bevelEnabled: false, curveSegments: 24 }), iron);
  tsuba.rotation.x = Math.PI / 2; tsuba.position.y = 0.003; tsuba.castShadow = true; g.add(tsuba);
  // tsuka: black with crimson diamonds (canvas texture)
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const cx = cv.getContext('2d')!;
  cx.fillStyle = st.wrap ?? '#0c0b0d'; cx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 9; i++) { const y = 14 + i * 28; cx.fillStyle = st.diamond ?? '#9e1424'; cx.beginPath(); cx.moveTo(32, y - 11); cx.lineTo(44, y); cx.lineTo(32, y + 11); cx.lineTo(20, y); cx.closePath(); cx.fill(); }
  const wrapTex = new THREE.CanvasTexture(cv); wrapTex.colorSpace = THREE.SRGBColorSpace;
  const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.016, 0.27, 12, 1), new THREE.MeshStandardMaterial({ map: wrapTex, roughness: 0.9 }));
  tsuka.scale.z = 0.75; tsuka.position.y = -0.14; tsuka.castShadow = true; g.add(tsuka);
  const kashira = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), iron); kashira.scale.set(1, 0.6, 0.8); kashira.position.y = -0.278; g.add(kashira);
  // tassel
  if (st.tassel !== false) {
    const tasMat = new THREE.MeshStandardMaterial({ color: '#8e1020', roughness: 0.9 });
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.06, 4), tasMat); cord.position.set(0, -0.31, 0); g.add(cord);
    const tas = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 8), tasMat); tas.position.set(0, -0.37, 0); tas.rotation.x = Math.PI; g.add(tas);
  }
  return { obj: g, base: new THREE.Vector3(0, 0.08, 0), tip: new THREE.Vector3(-curve, L, 0), length: L, glow: [hamonMat] };
}

/** The Ferryman's bell-oar: a long black oar with a cracked blade and a small bronze bell lashed below the head. */
export function makeBellOar(): Weapon {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#2a201a', roughness: 0.85 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 2.3, 10), wood); shaft.position.y = 0.75; shaft.castShadow = true; g.add(shaft);
  // blade: flattened leaf
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(0.2, 0.25, 0.17, 0.75); leaf.quadraticCurveTo(0.08, 0.95, 0, 0.98); leaf.quadraticCurveTo(-0.08, 0.95, -0.17, 0.75); leaf.quadraticCurveTo(-0.2, 0.25, 0, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#1c1714', roughness: 0.7, metalness: 0.1 });
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(leaf, { depth: 0.025, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 16 }), bladeMat);
  blade.position.set(0, 1.85, -0.012); blade.castShadow = true; g.add(blade);
  // ember crack down the blade
  const crackMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a33').multiplyScalar(1.5) });
  const pts = [[0, 1.9], [0.03, 2.1], [-0.02, 2.3], [0.04, 2.5], [0.0, 2.72]].map(([x, y]) => new THREE.Vector3(x, y, 0.03));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.006, 4), crackMat));
  const pts2 = pts.map(p => p.clone().setZ(-0.03)); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 30, 0.006, 4), crackMat));
  // lashing + bell
  const rope = new THREE.MeshStandardMaterial({ color: '#7a6a4e', roughness: 1 });
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 14), rope); r.rotation.x = Math.PI / 2; r.position.y = 1.7 + i * 0.03; g.add(r); }
  const bronze = new THREE.MeshStandardMaterial({ color: '#8a6232', metalness: 0.85, roughness: 0.4 });
  const bell = new THREE.Mesh(new THREE.LatheGeometry([0, 0.04, 0.06, 0.075, 0.08, 0.07, 0].map((x, i) => new THREE.Vector2(x, 0.12 - i * 0.02)), 16), bronze);
  bell.position.set(0.07, 1.55, 0); g.add(bell);
  return { obj: g, base: new THREE.Vector3(0, 1.0, 0), tip: new THREE.Vector3(0, 2.8, 0), length: 2.8, glow: [crackMat] };
}

/** Parent the weapon to hand_r with a fixed grip solved from a two-handed reference pose:
 *  the blade axis runs along the line between the hands, the guard sits just past the upper hand, the edge faces forward. */
/** the Warlord's nodachi: very long, near-black, a violet line breathing along the edge */
export function makeNodachi(): Weapon {
  const g = new THREE.Group(); const L = 1.55;
  const sh = new THREE.Shape(); sh.moveTo(-0.022, 0); sh.lineTo(0.022, 0); sh.quadraticCurveTo(0.03, L * 0.6, -0.02, L); sh.lineTo(-0.03, L - 0.05); sh.quadraticCurveTo(-0.02, L * 0.5, -0.022, 0);
  const steel = new THREE.MeshStandardMaterial({ color: '#25232a', metalness: 0.9, roughness: 0.3 });
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 20 }), steel);
  blade.position.z = -0.003; blade.castShadow = true; g.add(blade);
  const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#b48cff').multiplyScalar(1.6) });
  const pts: THREE.Vector3[] = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(new THREE.Vector3(0.022 + (0.03 - 0.022) * 4 * u * (1 - u) - 0.05 * u * u - 0.004, u * (L - 0.06), 0)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.003, 4), edgeMat));
  const iron = new THREE.MeshStandardMaterial({ color: '#141317', metalness: 0.8, roughness: 0.5 });
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 16), iron); tsuba.position.y = 0.004; g.add(tsuba);
  const wrap = new THREE.MeshStandardMaterial({ color: '#4a1018', roughness: 0.9 });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.42, 10), wrap); grip.position.y = -0.21; grip.castShadow = true; g.add(grip);
  return { obj: g, base: new THREE.Vector3(0, 0.1, 0), tip: new THREE.Vector3(-0.02, L, 0), length: L, glow: [edgeMat] };
}

/** the Hound's blade: short, straight, square guard, cord-wrapped, a cold blue line along the edge */
export function makeNinjato(): Weapon {
  const g = new THREE.Group(); const L = 0.78, W = 0.024;
  // straight blade, chisel tip; polished steel bright enough to read against a dark floor
  const sh = new THREE.Shape(); sh.moveTo(-W, 0); sh.lineTo(W, 0); sh.lineTo(W, L - 0.085); sh.lineTo(-0.003, L); sh.lineTo(-W, L - 0.03); sh.lineTo(-W, 0);
  const steel = new THREE.MeshStandardMaterial({ color: '#c3c9d4', metalness: 0.78, roughness: 0.24, emissive: '#1b2436', emissiveIntensity: 0.55 });
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 }), steel);
  blade.position.z = -0.004; blade.castShadow = true; g.add(blade);
  // dark spine (mune) gives the blade a silhouette edge from every angle
  const spineM = new THREE.MeshStandardMaterial({ color: '#2a2e38', metalness: 0.9, roughness: 0.35 });
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.006, L - 0.06, 0.0135), spineM); spine.position.set(-W + 0.001, (L - 0.06) / 2, 0); g.add(spine);
  // temper line: a pale wavy band just off the cutting edge, both faces
  const hamonM = new THREE.MeshBasicMaterial({ color: '#e8f0ff', transparent: true, opacity: 0.55 });
  for (const z of [0.0063, -0.0063]) {
    const pts: THREE.Vector2[] = []; const n = 26;
    for (let k = 0; k <= n; k++) { const y = 0.03 + (L - 0.13) * k / n; pts.push(new THREE.Vector2(W * 0.25 + Math.sin(k * 1.7) * 0.0035, y)); }
    const hs = new THREE.Shape(); hs.moveTo(W - 0.001, 0.03); pts.forEach(p => hs.lineTo(p.x, p.y)); hs.lineTo(W - 0.001, L - 0.1); hs.lineTo(W - 0.001, 0.03);
    const hm = new THREE.Mesh(new THREE.ShapeGeometry(hs), hamonM); hm.position.z = z; if (z < 0) hm.rotation.y = Math.PI, hm.scale.x = -1; g.add(hm);
  }
  // cutting edge glow (the trail colour)
  const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8cc8ff').multiplyScalar(1.6) });
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.003, L - 0.09, 0.0085), edgeMat); edge.position.set(W - 0.0005, (L - 0.09) / 2 + 0.01, 0); g.add(edge);
  // copper collar
  const copper = new THREE.MeshStandardMaterial({ color: '#b0703e', metalness: 0.9, roughness: 0.3 });
  const hab = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.014), copper); hab.position.y = 0.024; g.add(hab);
  // square guard with a silver rim
  const iron = new THREE.MeshStandardMaterial({ color: '#17181d', metalness: 0.8, roughness: 0.45 });
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.009, 4), iron); tsuba.rotation.y = Math.PI / 4; tsuba.position.y = 0.004; g.add(tsuba);
  const silver = new THREE.MeshStandardMaterial({ color: '#d8dde6', metalness: 0.95, roughness: 0.2 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.004, 4, 1, true), silver); rim.rotation.y = Math.PI / 4; rim.position.y = 0.004; g.add(rim);
  // grip: black ray-skin under a charcoal diamond wrap
  const wrap = new THREE.MeshStandardMaterial({ color: '#16181f', roughness: 0.95 });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0155, 0.23, 10), wrap); grip.scale.z = 0.8; grip.position.y = -0.12; grip.castShadow = true; g.add(grip);
  const skin = new THREE.MeshStandardMaterial({ color: '#c9c3b2', roughness: 0.8 });
  for (let k = 0; k < 7; k++) for (const sd of [1, -1]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.011, 0.002), skin); d.rotation.z = Math.PI / 4;
    d.position.set(0, -0.025 - k * 0.03, sd * 0.0122); g.add(d);
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.027), silver); cap.position.y = -0.245; g.add(cap);
  return { obj: g, base: new THREE.Vector3(0, 0.06, 0), tip: new THREE.Vector3(0, L, 0), length: L, glow: [edgeMat] };
}

/** the Warden's practice staff: pale ash pole, bronze bell-caps, a thin jade cord that glows */
export function makeStaff(): Weapon {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#8a7658', roughness: 0.75 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 2.4, 10), wood); shaft.position.y = 1.2 - 0.25; shaft.castShadow = true; g.add(shaft);
  const bronze = new THREE.MeshStandardMaterial({ color: '#9a7038', metalness: 0.85, roughness: 0.35 });
  for (const y of [-0.25, 2.15]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 12), bronze); cap.position.y = y; g.add(cap); }
  const bell = new THREE.Mesh(new THREE.LatheGeometry([0, 0.05, 0.075, 0.09, 0.095, 0.085, 0].map((x, i) => new THREE.Vector2(x, 0.14 - i * 0.023)), 18), bronze);
  bell.position.y = 2.32; g.add(bell);
  const cordMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe0c8').multiplyScalar(1.4) });
  const pts: THREE.Vector3[] = []; for (let i = 0; i <= 40; i++) { const a = i * 0.9, y = 1.2 + i * 0.022; pts.push(new THREE.Vector3(Math.cos(a) * 0.033, y, Math.sin(a) * 0.033)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.004, 4), cordMat));
  g.children.forEach(c => { c.position.y -= 1.2; });  // held at the middle like a bo staff: the upper hand sits just above centre
  return { obj: g, base: new THREE.Vector3(0, -0.1, 0), tip: new THREE.Vector3(0, 1.2, 0), length: 2.4, glow: [cordMat] };
}

export function attachWeapon(hero: HeroModel, w: Weapon, clips: Map<string, ClipInfo>, refClip = 'gs_idle', refT = 0.3, gripPast = 0.07, flip = false) {
  const src = hero.actions.get(refClip);
  const tmpMixer = new THREE.AnimationMixer(hero.model);
  const act = src ? tmpMixer.clipAction(src.getClip()) : null;
  if (act) { act.play(); act.time = Math.min(refT, clips.get(refClip)!.duration); tmpMixer.update(0); }
  hero.root.updateMatrixWorld(true);
  const hr = hero.bones.get('hand_r')!, hl = hero.bones.get('hand_l')!;
  const pr = hr.getWorldPosition(new THREE.Vector3()), pl = hl.getWorldPosition(new THREE.Vector3());
  const dir = pl.clone().sub(pr).normalize();
  if ((dir.y < 0) !== flip) dir.negate();
  // the upper hand along the blade axis
  const upper = pr.dot(dir) > pl.dot(dir) ? pr : pl;
  const guard = upper.clone().addScaledVector(dir, gripPast);
  const fwd = new THREE.Vector3(0, 0, 1); const x = fwd.clone().addScaledVector(dir, -fwd.dot(dir)).normalize();
  const z = new THREE.Vector3().crossVectors(x, dir);
  const worldM = new THREE.Matrix4().makeBasis(x, dir, z).setPosition(guard);
  const local = hr.matrixWorld.clone().invert().multiply(worldM);
  local.decompose(w.obj.position, w.obj.quaternion, w.obj.scale);
  // undo bone scale so the weapon keeps its metric size
  const bs = new THREE.Vector3(); hr.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), bs);
  w.obj.scale.set(1 / bs.x, 1 / bs.y, 1 / bs.z).multiplyScalar(1);
  hr.add(w.obj);
  if (act) { act.stop(); tmpMixer.uncacheRoot(hero.model); }
}

/** world positions of blade base and tip */
export function bladeWorld(w: Weapon, base: THREE.Vector3, tip: THREE.Vector3) {
  w.obj.updateWorldMatrix(true, false);
  base.copy(w.base).applyMatrix4(w.obj.matrixWorld); tip.copy(w.tip).applyMatrix4(w.obj.matrixWorld);
}

/** one-handed grip from the hand itself: the blade leaves the fist on the thumb/index side, the edge faces the knuckles */
export function attachOneHand(hero: HeroModel, w: Weapon, refClip: string, refT = 0.3, roll = 0, pre?: () => void, off: number[] = [-0.045, -0.055, -0.04]) {
  const src = hero.actions.get(refClip); const tmpMixer = new THREE.AnimationMixer(hero.model);
  const act = src ? tmpMixer.clipAction(src.getClip()) : null; if (act) { act.play(); act.time = refT; tmpMixer.update(0); }
  pre?.(); hero.root.updateMatrixWorld(true);
  const g = (n: string) => hero.bones.get(n)!.getWorldPosition(new THREE.Vector3());
  const hr = hero.bones.get('hand_r')!, h = g('hand_r'), mid = g('middle_01_r'), idx = g('index_01_r'), pk = g('pinky_01_r');
  const fing = mid.clone().sub(h).normalize();
  const dir = idx.clone().sub(pk); dir.addScaledVector(fing, -dir.dot(fing)).normalize();
  if (roll) dir.applyAxisAngle(fing, roll);
  // the hole of the closed fist: centroid of the curled finger joints
  const ring = new THREE.Vector3(); let nr = 0;
  for (const f of ['index', 'middle', 'ring', 'pinky']) for (const i of [1, 2, 3]) { const b = hero.bones.get(`${f}_0${i}_r`); if (b) { ring.add(b.getWorldPosition(new THREE.Vector3())); nr++; } }
  const palm = pre && nr ? ring.divideScalar(nr) : h.clone().lerp(mid, 0.75);
  const x = fing.clone().addScaledVector(dir, -fing.dot(dir)).normalize(); const z = new THREE.Vector3().crossVectors(x, dir);
  const worldM = new THREE.Matrix4().makeBasis(x, dir, z).setPosition(pre ? palm.addScaledVector(x, off[0]).addScaledVector(dir, off[1]).addScaledVector(z, off[2]) : palm.addScaledVector(dir, 0.06));
  const local = hr.matrixWorld.clone().invert().multiply(worldM);
  if (w.obj.parent) w.obj.parent.remove(w.obj);
  local.decompose(w.obj.position, w.obj.quaternion, w.obj.scale);
  const bs = new THREE.Vector3(); hr.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), bs);
  w.obj.scale.set(1 / bs.x, 1 / bs.y, 1 / bs.z); hr.add(w.obj);
  if (act) { act.stop(); tmpMixer.uncacheRoot(hero.model); }
}

/** the Unblessed's slab: both hands closed, the grip run through the right fist just under the guard (the left fist rides below it on the long wrapped grip).
 *  Attached from the fist itself, not from the two-hand midpoint, so it can never drift off the palm when the AI takes pull the hands apart. */
export function gripCleaver(hero: HeroModel, w: Weapon, fr: { apply(w?: number): void }, fl: { apply(w?: number): void }, o: { roll?: number; off?: number[] } = {}) {
  const g = window as any; const roll = o.roll ?? g.__ubRoll ?? 0, off = o.off ?? g.__ubOff ?? [-0.03, 0.07, -0.025];
  attachOneHand(hero, w, 'gs_idle', 0.3, roll * Math.PI / 180, () => { fr.apply(); fl.apply(); }, off);
}

/** the red-haired captain's sabre: a long, gently curved single edge, polished silver, a gilded cup guard with a knuckle bow, a green grip */
export function makeSabre(): Weapon {
  const g = new THREE.Group(); const L = 0.92, curve = 0.06;
  const N = 36, pos: number[] = [], idx: number[] = [];
  const sec = [[-0.016, -0.003], [0.0, -0.0042], [0.02, 0], [0.0, 0.0042], [-0.016, 0.003]].map(([x, z]) => [x * 2.0, z * 2.1]);
  for (let i = 0; i <= N; i++) { const u = i / N, y = u * L, bend = -curve * u * u; const w = u < 0.86 ? 1 - u * 0.15 : (1 - 0.86 * 0.15) * (1 - (u - 0.86) / 0.14 * 0.9);
    for (const [x, z] of sec) pos.push(bend + x * w + (u > 0.86 && x > 0 ? -(u - 0.86) * 0.1 : 0), y, z); }
  const S = sec.length; for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S; idx.push(a, a + S, b, b, a + S, b + S); }
  const tipI = pos.length / 3; pos.push(-curve - 0.01, L + 0.01, 0); for (let k = 0; k < S; k++) idx.push(N * S + k, tipI, N * S + (k + 1) % S);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
  { const sp = new THREE.Color('#23252c'), fl = new THREE.Color('#7d828d'), ed = new THREE.Color('#e6e9f0'), per = [sp, fl, ed, fl, sp], col: number[] = [];
    for (let i = 0; i <= N; i++) for (let k = 0; k < S; k++) col.push(per[k].r, per[k].g, per[k].b); col.push(ed.r, ed.g, ed.b); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#c4c8d0', metalness: 0.8, roughness: 0.3, emissive: '#1a0a0c', emissiveIntensity: 0.3 });   // was near-white: blew out to a glowing line under reflections
  const blade = new THREE.Mesh(bg, steel); blade.castShadow = true; g.add(blade);
  const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3a3a').multiplyScalar(1.4) });
  const ePts: THREE.Vector3[] = []; for (let i = 1; i < N - 2; i++) { const u = i / N; ePts.push(new THREE.Vector3(-curve * u * u + 0.039 * (1 - u * 0.15), u * L, 0)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ePts), 40, 0.0016, 4), edgeMat));
  const gold = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.95, roughness: 0.28, emissive: '#3a2608', emissiveIntensity: 0.4 });
  const cup = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), gold); cup.scale.set(1, 0.55, 0.8); cup.rotation.x = Math.PI; cup.position.y = 0.012; g.add(cup);
  const quillon = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.12, 8), gold); quillon.rotation.z = Math.PI / 2; quillon.position.y = 0.006; g.add(quillon);
  const bowPts = [new THREE.Vector3(0.05, 0.0, 0), new THREE.Vector3(0.068, -0.08, 0), new THREE.Vector3(0.045, -0.17, 0), new THREE.Vector3(0.012, -0.205, 0)];
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bowPts), 20, 0.0055, 6), gold));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.016, 0.19, 10), new THREE.MeshStandardMaterial({ color: '#2f5a34', roughness: 0.75 })); grip.position.y = -0.1; grip.castShadow = true; g.add(grip);
  for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0022, 4, 12), gold); r.rotation.x = Math.PI / 2; r.position.y = -0.02 - i * 0.026; g.add(r); }
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), gold); pommel.scale.set(1, 0.8, 1); pommel.position.y = -0.205; g.add(pommel);
  return { obj: g, base: new THREE.Vector3(0, 0.08, 0), tip: new THREE.Vector3(-curve, L, 0), length: L, glow: [edgeMat] };
}

/** the shark's greatsword: a broad club-like blade swollen toward the head, bound in off-white bandage, ridged blue scales showing through the gaps, a skull-knob pommel */
export function makeSamehada(): Weapon {
  const g = new THREE.Group(); const L = 1.45;
  // a living blade of scales: broad and squared at the head, a saw of backward-raked spines down both edges
  const W = (u: number) => 0.075 + 0.105 * Math.pow(Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.5), 1.1);
  const shape = new THREE.Shape(); const N = 30;
  shape.moveTo(-W(0), 0); shape.lineTo(W(0), 0);
  for (const sd of [1, -1]) {
    const pts: [number, number][] = [];
    for (let i = 1; i <= N; i++) { const u = i / N, y = u * L * 0.97, w = W(u); const t = u > 0.6 && i % 2 === 0 ? 0.045 + 0.025 * Math.sin(i * 1.7) : 0;   // spines only where the scales break out of the wraps
      pts.push([sd * (w + t), y - (t ? 0.03 : 0)]); pts.push([sd * w, y]); }
    if (sd > 0) { pts.forEach(([x, y]) => shape.lineTo(x, y)); shape.lineTo(W(1) * 0.55, L); shape.lineTo(-W(1) * 0.55, L); }
    else pts.reverse().forEach(([x, y]) => shape.lineTo(x, y));
  }
  shape.lineTo(-W(0), 0);
  const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 4 });
  { const nA = bg.attributes.normal, pA = bg.attributes.position; for (let i = 0; i < nA.count; i++) if (Math.hypot(nA.getX(i), nA.getY(i), nA.getZ(i)) < 0.5) nA.setXYZ(i, Math.sign(pA.getX(i)) || 1, 0, 0); nA.needsUpdate = true; }
  { // planar UVs from position so the scales tile evenly over the whole blade
    const pA = bg.attributes.position, uv = new Float32Array(pA.count * 2); for (let i = 0; i < pA.count; i++) { uv[i * 2] = pA.getX(i) * 3.2 + 0.5; uv[i * 2 + 1] = pA.getY(i) * 3.2; } bg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  // texture by blade height (v = y / L): bandage wraps up to ~62%, a ragged break, then raw blue scales to the head
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1024; const cx = cv.getContext('2d')!;
  cx.fillStyle = '#16263d'; cx.fillRect(0, 0, 256, 1024);
  for (let r = 0; r < 26; r++) for (let c = -1; c < 9; c++) { const x = c * 32 + (r % 2) * 16, y = r * 16;   // scales (top of the canvas = head of the blade)
    const gr = cx.createLinearGradient(0, y - 4, 0, y + 18); gr.addColorStop(0, '#6a95c9'); gr.addColorStop(0.4, '#2f4d78'); gr.addColorStop(1, '#16263d');
    cx.fillStyle = gr; cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + 16, y - 5, x + 32, y); cx.lineTo(x + 16, y + 18); cx.closePath(); cx.fill(); }
  const wrapTop = 1024 * 0.38;
  cx.fillStyle = '#d6cfba'; cx.beginPath(); cx.moveTo(0, 1024); cx.lineTo(0, wrapTop + 20);
  for (let x = 0; x <= 256; x += 16) cx.lineTo(x, wrapTop + (x / 16 % 2 ? -14 : 18) + Math.sin(x) * 8); cx.lineTo(256, 1024); cx.closePath(); cx.fill();
  cx.save(); cx.beginPath(); cx.rect(0, wrapTop + 24, 256, 1024); cx.clip();
  // cloth strips wound criss-cross: uneven widths, each shaded round (light middle, dark folded edges), overlapping, with gaps where the scales show
  let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  for (let y = wrapTop - 40, k = 0; y < 1120; k++) {
    const w = 22 + rnd() * 20, sl = (k % 2 ? 1 : -1) * (26 + rnd() * 18), gap = rnd() < 0.22 ? 6 + rnd() * 8 : -6 - rnd() * 6;
    const gr = cx.createLinearGradient(0, y, 0, y + w); gr.addColorStop(0, '#8d8470'); gr.addColorStop(0.18, '#cfc7b1'); gr.addColorStop(0.55, '#e2dbc6'); gr.addColorStop(0.85, '#b9b099'); gr.addColorStop(1, '#6f6754');
    cx.save(); cx.transform(1, sl / 256, 0, 1, 0, -sl / 2); cx.fillStyle = gr; cx.fillRect(-20, y, 300, w);
    cx.globalAlpha = 0.18; cx.strokeStyle = '#5a5244'; cx.lineWidth = 1;     // weave threads
    for (let t = y + 4; t < y + w - 2; t += 5) { cx.beginPath(); cx.moveTo(-20, t + rnd() * 2); cx.lineTo(300, t + rnd() * 2); cx.stroke(); }
    cx.globalAlpha = 1; cx.restore(); y += w + gap;
  }
  for (let i = 0; i < 40; i++) { cx.fillStyle = `rgba(90,70,50,${0.08 + rnd() * 0.12})`; cx.beginPath(); cx.ellipse(rnd() * 256, wrapTop + 40 + rnd() * 600, 6 + rnd() * 18, 3 + rnd() * 8, rnd() * 3, 0, 7); cx.fill(); }   // grime
  cx.restore();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  { const pA = bg.attributes.position, uv = bg.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < pA.count; i++) uv.setXY(i, pA.getX(i) * 2.2 + 0.5, pA.getY(i) / L); uv.needsUpdate = true; }
  const scaleM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.05 });
  const blade = new THREE.Mesh(bg, scaleM); blade.position.z = -0.035; blade.castShadow = true; g.add(blade);
  const gripM = new THREE.MeshStandardMaterial({ color: '#c9c2ae', roughness: 0.95 });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.42, 10), gripM); grip.position.y = -0.21; grip.castShadow = true; g.add(grip);
  for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 4, 12), new THREE.MeshStandardMaterial({ color: '#8f8670', roughness: 1 })); b.rotation.x = Math.PI / 2 + 0.3; b.position.y = -0.04 - i * 0.05; g.add(b); }
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshStandardMaterial({ color: '#d9d4c4', roughness: 0.7 })); skull.scale.set(1, 1.15, 0.9); skull.position.y = -0.46; g.add(skull);
  const eyeM = new THREE.MeshBasicMaterial({ color: '#0a0a0c' }); for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), eyeM); e.position.set(sx * 0.017, -0.45, 0.036); g.add(e); }
  const glow = new THREE.MeshBasicMaterial({ color: '#8fd4ff' });
  return { obj: g, base: new THREE.Vector3(0, 0.12, 0), tip: new THREE.Vector3(0, L, 0), length: L, glow: [glow] };
}

/** a weapon with no mesh: the striking limb itself. Base at the joint, tip just past the knuckles / toes. */
export function makeLimb(): Weapon {
  const g = new THREE.Group(); g.name = 'limb';
  return { obj: g, base: new THREE.Vector3(0, 0, 0), tip: new THREE.Vector3(0, 0.16, 0), length: 0.16, glow: [] };
}
/** re-seat the limb weapon on a joint, its +y running joint -> child (hand -> middle knuckle, foot -> ball), in the current pose */
export function attachLimb(hero: HeroModel, w: Weapon, limb: string) {
  const child: Record<string, string> = { hand_r: 'middle_01_r', hand_l: 'middle_01_l', foot_r: 'ball_r', foot_l: 'ball_l', lowerarm_r: 'hand_r', calf_r: 'foot_r' };
  const b = hero.bones.get(limb), c = hero.bones.get(child[limb]); if (!b || !c) return;
  if (w.obj.parent === b && w.obj.userData.limb === limb) return;
  hero.root.updateMatrixWorld(true);
  const p = b.getWorldPosition(new THREE.Vector3()), q = c.getWorldPosition(new THREE.Vector3()), dir = q.clone().sub(p).normalize();
  const x = new THREE.Vector3(0, 0, 1).cross(dir); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const z = new THREE.Vector3().crossVectors(x, dir);
  const M = new THREE.Matrix4().makeBasis(x, dir, z).setPosition(p);
  const L = b.matrixWorld.clone().invert().multiply(M); L.decompose(w.obj.position, w.obj.quaternion, w.obj.scale);
  const bs = new THREE.Vector3(); b.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), bs); w.obj.scale.set(1 / bs.x, 1 / bs.y, 1 / bs.z);
  b.add(w.obj); w.obj.userData.limb = limb;
  const reach = q.distanceTo(p) + (limb.startsWith('foot') ? 0.1 : 0.06); w.tip.set(0, reach, 0); w.length = reach;
}

/** the anti-magic cleaver: a slab of black iron taller than its wielder, chipped edges, square guard, a grip wrapped in old bandage */
export function makeCleaver(): Weapon {
  const g = new THREE.Group(); const L = 1.5, W0 = 0.14, W1 = 0.17;
  // outline with chips bitten out of both edges, a blunt broken tip
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const sh = new THREE.Shape(); sh.moveTo(-W0, 0); sh.lineTo(W0, 0);
  const N = 22;
  for (let i = 1; i <= N; i++) { const y = L * 0.93 * i / N, w = W0 + (W1 - W0) * (i / N); const chip = rnd() < 0.55 ? 0.015 + rnd() * 0.05 : 0; sh.lineTo(w - chip, y - 0.025); sh.lineTo(w - chip * rnd() * 0.5, y); }
  sh.lineTo(W1 * 0.75, L); sh.lineTo(-W1 * 0.2, L - 0.015); sh.lineTo(-W1, L * 0.95);
  for (let i = N; i >= 1; i--) { const y = L * 0.93 * i / N, w = W0 + (W1 - W0) * (i / N); const chip = rnd() < 0.5 ? 0.015 + rnd() * 0.045 : 0; sh.lineTo(-w + chip, y - 0.015); sh.lineTo(-w + chip * rnd() * 0.5, y - 0.035); }
  sh.lineTo(-W0, 0);
  // dark gunmetal, not void: a cold fresnel sheen and a faint lengthwise brushing keep the slab's shape readable in any arena
  const iron = new THREE.MeshStandardMaterial({ color: '#2a292d', metalness: 0.15, roughness: 0.85, envMapIntensity: 0.1 });
  iron.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vOP; float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`).replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 p = vOP.xy * vec2(9.0, 5.0); float n = vn(p) * 0.55 + vn(p * 2.3 + 7.0) * 0.3 + vn(p * 5.1 + 3.0) * 0.15;
      diffuseColor.rgb = mix(vec3(0.11, 0.11, 0.125), vec3(0.2, 0.2, 0.22), smoothstep(0.45, 0.8, n));      // faint worn-stone mottling over black iron
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.07, 0.05), smoothstep(0.9, 0.97, vn(p * 3.7 + 21.0)) * 0.35); }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { float fr = pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), 4.0); totalEmissiveRadiance += vec3(0.42, 0.45, 0.52) * fr * 0.3; }`); };
  const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.024, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
  // duplicate outline points leave zero-length normals; normalize(0) is NaN in the lighting shader and bloom smears it into a black frame
  { const nA = bg.attributes.normal, pA = bg.attributes.position; for (let i = 0; i < nA.count; i++) if (Math.hypot(nA.getX(i), nA.getY(i), nA.getZ(i)) < 0.5) nA.setXYZ(i, Math.sign(pA.getX(i)) || 1, 0, 0); nA.needsUpdate = true; }
  const blade = new THREE.Mesh(bg, iron);
  blade.position.z = -0.012; blade.castShadow = true; g.add(blade);
  // a raised spine ridge down the centre so the slab reads as forged, not flat
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, L * 0.86, 0.04), new THREE.MeshStandardMaterial({ color: '#1c1c22', metalness: 0.7, roughness: 0.4 }));
  ridge.position.y = L * 0.45; g.add(ridge);
  // worn edges catch a cold grey light
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#8a8d96', roughness: 0.4, metalness: 0.6 });
  for (const sx of [1, -1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.006, L * 0.9, 0.036), edgeMat); e.position.set(sx * (W0 + W1) / 2 - sx * 0.002, L * 0.46, 0); e.rotation.z = -sx * Math.atan((W1 - W0) / (L * 0.93)); g.add(e); }
  const guardM = new THREE.MeshStandardMaterial({ color: '#232127', metalness: 0.85, roughness: 0.4 });
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.075), guardM); guard.position.y = -0.01; g.add(guard);
  const wrap = new THREE.MeshStandardMaterial({ color: '#34323a', roughness: 0.95 });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.46, 10), wrap); grip.position.y = -0.27; grip.castShadow = true; g.add(grip);
  for (let i = 0; i < 9; i++) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.004, 4, 12), new THREE.MeshStandardMaterial({ color: '#8a7b60', roughness: 1 })); band.rotation.x = Math.PI / 2 + 0.25; band.position.y = -0.07 - i * 0.048; g.add(band); }
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), guardM); pommel.position.y = -0.52; g.add(pommel);
  return { obj: g, base: new THREE.Vector3(0, 0.12, 0), tip: new THREE.Vector3(0, L, 0), length: L, glow: [edgeMat] };
}

/** Seat a hand-held weapon in the pose being shown: slide it (in the hand's frame) so the handle axis runs through
 *  the hole of the closed right fist, gripY metres from the guard (negative = down the handle). Measured from the
 *  actual curled finger joints, so it holds on any rig without hand-tuned offsets. */
export function fistHole(hero: HeroModel, side: 'r' | 'l' = 'r') {
  const c = new THREE.Vector3(); let n = 0;
  for (const f of ['index', 'middle', 'ring', 'pinky']) for (const i of [1, 2, 3]) { const b = hero.bones.get(`${f}_0${i}_${side}`); if (b) { c.add(b.getWorldPosition(new THREE.Vector3())); n++; } }
  return n ? c.divideScalar(n) : hero.bones.get(`hand_${side}`)!.getWorldPosition(c);
}
export function seatGrip(hero: HeroModel, obj: THREE.Object3D, gripY = -0.065) {
  hero.root.updateMatrixWorld(true);
  const P = fistHole(hero), T = obj.localToWorld(new THREE.Vector3(0, 0, 0));
  // target point on the axis at gripY, in world units (the weapon's scale only cancels the bone scale)
  const ax = obj.localToWorld(new THREE.Vector3(0, 1, 0)).sub(T).normalize();
  const want = T.clone().addScaledVector(ax, gripY), wp = obj.getWorldPosition(new THREE.Vector3()).add(P.sub(want));
  obj.position.copy(obj.parent!.worldToLocal(wp)); obj.updateMatrixWorld(true);
}

/** grip solve inputs per weapon: [metres below the guard where the fist sits, handle radius] */
export const GRIP: Record<string, number[]> = { cleaver: [-0.12, 0.023], samehada: [-0.075, 0.025], dark: [-0.07, 0.015], katana: [-0.07, 0.015], sabre: [-0.055, 0.015], ninjato: [-0.06, 0.016] };
