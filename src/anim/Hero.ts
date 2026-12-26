import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { SpringCloth } from './Spring';
import type { ClipInfo } from './Clips';

const _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _q6 = new THREE.Quaternion(), _ax = new THREE.Vector3(1, 0, 0), _az = new THREE.Vector3(0, 0, 1), _q7 = new THREE.Quaternion();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<THREE.Object3D>>();
function loadTpl(id: string) {
  if (!cache.has(id)) cache.set(id, loader.loadAsync(`assets/chars/${id}.glb`).then(g => {
    g.scene.traverse((o: any) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false;
      const m = o.material as THREE.MeshStandardMaterial;
      if (m.map) m.map.anisotropy = 8;
      m.metalness = 0;
      // anime skin/cloth read matte, never wet plastic
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, 0.78);'); };
      const ca = o.geometry.getAttribute('color'); if (ca) { for (let i = 0; i < ca.count; i++) ca.setXYZ(i, 1, 1, 1); ca.needsUpdate = true; }
      m.vertexColors = false;
    });
    return g.scene;
  }));
  return cache.get(id)!;
}

/** A rigged hero: the model, its mixer and spring cloth. Root motion is read from the clip, not applied by the mixer. */
export class HeroModel {
  root = new THREE.Group();
  model!: THREE.Object3D;
  mixer!: THREE.AnimationMixer;
  bones = new Map<string, THREE.Bone>();
  spring?: SpringCloth;
  pelvisRest = new THREE.Vector3();
  pelvisWorld = new THREE.Vector3();
  pelvisParentInv = new THREE.Matrix4();
  actions = new Map<string, THREE.AnimationAction>();
  mats: THREE.MeshStandardMaterial[] = [];
  /** white flash 0..1 */
  flash(a: number, color = '#ffffff') { for (const m of this.mats) { m.emissive.set(color); m.emissiveIntensity = a; } }
  constructor(public id: string) {}
  async init(clips: Map<string, ClipInfo>) {
    this.model = SkeletonUtils.clone(await loadTpl(this.id));
    // own materials per instance (hit flash, phase tint)
    this.model.traverse((o: any) => { if (o.isMesh) { const src = o.material; o.material = src.clone(); o.material.onBeforeCompile = src.onBeforeCompile; this.mats.push(o.material); } });
    this.root.add(this.model);
    this.model.traverse((o: any) => { if (o.isBone) this.bones.set(o.name, o); });
    const pv = this.bones.get('pelvis')!; this.pelvisRest.copy(pv.position);
    this.model.updateMatrixWorld(true);
    this.pelvisWorld = pv.getWorldPosition(new THREE.Vector3());
    this.pelvisParentInv = pv.parent!.matrixWorld.clone().invert();
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const [name, c] of clips) this.actions.set(name, this.mixer.clipAction(this.withPelvis(c), this.model));
    // four-armed heroes: the lower pair (arm2_*) has no clip tracks; it follows the upper pair at half strength (see update)
    const mInv = this.model.getWorldQuaternion(new THREE.Quaternion()).invert();
    for (const sd of ['l', 'r']) for (const [a, src] of [['arm2_up', 'upperarm'], ['arm2_lo', 'lowerarm']] as const) {
      const b = this.bones.get(`${a}_${sd}`), sb = this.bones.get(`${src}_${sd}`); if (!b || !sb) continue;
      (this.arm2 ??= []).push({ b, src: sb, restW: b.getWorldQuaternion(new THREE.Quaternion()).premultiply(mInv), srcRestW: sb.getWorldQuaternion(new THREE.Quaternion()).premultiply(mInv), k: a === 'arm2_up' ? 0.5 : 0.6, ph: sd === 'l' ? 0 : 1.7, sg: sd === 'l' ? 1 : -1, lo: a === 'arm2_lo' });
    }
    let has = false; this.model.traverse((o: any) => { if (o.isBone && o.name.startsWith('spr_')) has = true; });
    if (has) this.spring = new SpringCloth(this.model);
    return this;
  }
  /** add this hero's pelvis height track (pack stores Y only; X/Z stay at the hero's rest + stance offset) */
  private withPelvis(c: ClipInfo) {
    const ci = c as any, n = c.frames, v = new Float32Array(n * 3), t = new Float32Array(n);
    const H = this.pelvisWorld.y, p = new THREE.Vector3();
    for (let i = 0; i < n; i++) { t[i] = i / c.fps; p.set(ci.pelvisY[i * 3], ci.pelvisY[i * 3 + 1], ci.pelvisY[i * 3 + 2]).multiplyScalar(H).add(this.pelvisWorld).applyMatrix4(this.pelvisParentInv); v.set([p.x, p.y, p.z], i * 3); }
    const clip = c.clip.clone(); clip.tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', t, v));
    return clip;
  }
  arm2?: { b: THREE.Bone; src: THREE.Bone; restW: THREE.Quaternion; srcRestW: THREE.Quaternion; k: number; ph: number; sg: number; lo: boolean }[];
  /** the lower arms stand off the body (abduct, radians) and their forearms come forward (flex), so they read as a second pair, not a ghost */
  arm2Spread = 0.6; arm2Flex = 0.4;   // more flex twisted the forearm about a model axis (kinked wrist)
  private t = 0;
  update(dt: number) {
    this.mixer.update(dt); this.model.updateMatrixWorld(true); this.t += dt;
    if (this.arm2) {
      const rootW = this.model.getWorldQuaternion(_q0), rootInv = _q1.copy(rootW).invert();
      for (const a of this.arm2) {
        // the source bone's change from rest, in the model's frame, applied partly to the follower's rest
        const cur = a.src.getWorldQuaternion(_q2).premultiply(rootInv);
        const d = cur.multiply(_q3.copy(a.srcRestW).invert());
        const sway = _q4.setFromAxisAngle(_ax, Math.sin(this.t * 1.3 + a.ph) * 0.05);
        const w = window as any, sp = w.__sp ?? this.arm2Spread, fl = w.__fl ?? this.arm2Flex;
        const tgt = _q5.identity().slerp(d, a.k).multiply(sway).multiply(a.restW);
        if (a.lo) tgt.premultiply(_q7.setFromAxisAngle(_ax, -fl));          // forearm forward, before the shoulder spread carries it out
        tgt.premultiply(_q7.setFromAxisAngle(_az, a.sg * sp)).premultiply(rootW);
        const pinv = a.b.parent!.getWorldQuaternion(_q6).invert();
        a.b.quaternion.copy(pinv.multiply(tgt)); a.b.updateMatrixWorld(true);
      }
    }
    this.spring?.update(dt);
  }
}
