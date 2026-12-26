import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode, ChromaticAberrationEffect } from 'postprocessing';

/** Renderer, post stack and a fixed-step simulation clock.
 *  sim(dt) runs at SIM_HZ; render(alpha) interpolates. Hitstop freezes the sim clock (not the render) for a few ms.
 *  timeScale slows the whole sim (perfect-dodge dip). */
export const SIM_HZ = 120, SIM_DT = 1 / SIM_HZ;

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
  composer: EffectComposer;
  preComposite?: () => void;
  bloom: BloomEffect; tone!: ToneMappingEffect;
  chroma: ChromaticAberrationEffect;
  vignette: VignetteEffect;
  /** seconds of simulated time since start (the game clock; frozen during hitstop) */
  simTime = 0;
  /** wall-clock ms at the start of the current sim step (performance.now domain), for matching input timestamps */
  stepWall = 0;
  hitstop = 0;        // seconds of remaining freeze
  timeScale = 1;
  private dipT = 0; private dipScale = 1;
  shake = 0; private shakeSeed = Math.random() * 100;
  kick = new THREE.Vector3();          // camera impulse (decays)
  sim: (dt: number) => void = () => {};
  render: (alpha: number, dt: number) => void = () => {};
  fps = 60; private acc = 0; private last = 0; private fpsAcc = 0; private fpsN = 0;
  resScale = 1;
  /** current sim speed (timeScale x dip) */
  scaleNow = 1; rawDt = 0;
  paused = false;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new BloomEffect({ intensity: 0.6, luminanceThreshold: 0.92, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.7 });
    this.chroma = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0, 0), radialModulation: true, modulationOffset: 0.2 });
    this.vignette = new VignetteEffect({ offset: 0.32, darkness: 0.62 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX }); this.tone = tone;
    this.composer.addPass(new EffectPass(this.camera, this.bloom, tone, this.vignette));
    this.composer.addPass(new EffectPass(this.camera, this.chroma));
    this.composer.addPass(new EffectPass(this.camera, new SMAAEffect()));
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  addHitstop(s: number) { this.hitstop = Math.max(this.hitstop, s); }
  addShake(a: number) { this.shake = Math.min(1.2, this.shake + a); }
  dip(scale: number, seconds: number) { this.dipScale = scale; this.dipT = seconds; }
  start() {
    this.last = performance.now();
    // frame-exact capture: window.__virt = true freezes the wall clock; window.__stepFrame(n) advances it n x 1/60 s and renders each
    const W = window as any, realNow = performance.now.bind(performance); let virt = 0;
    W.__stepFrame = (n = 1) => { if (!W.__virt) { W.__virt = true; virt = realNow(); performance.now = () => virt; } for (let i = 0; i < n; i++) { virt += 1000 / 60; frame(virt, true); } };
    const frame = (now: number, manual = false) => {
      if (W.__virt && !manual) { requestAnimationFrame(f0); return; }
      let dt = Math.min((now - this.last) / 1000, 0.1); this.last = now;
      this.fpsAcc += dt; this.fpsN++; if (this.fpsAcc > 0.5) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
      this.rawDt = dt;
      // hitstop eats real time without advancing the sim
      if (this.hitstop > 0) { const h = Math.min(this.hitstop, dt); this.hitstop -= h; dt -= h; }
      if (this.dipT > 0) { this.dipT -= dt; }
      const scale = this.timeScale * (this.dipT > 0 ? this.dipScale : 1); this.scaleNow = scale;
      this.acc += dt * scale;
      let steps = 0;
      const wallPerSim = scale > 0 ? 1000 / scale : 0;
      if (this.paused) this.acc = 0;
      while (this.acc >= SIM_DT && steps < 12) {
        this.acc -= SIM_DT; steps++;
        // the wall time this step represents (latest step = now)
        this.stepWall = now - this.acc * wallPerSim;
        this.simTime += SIM_DT; this.sim(SIM_DT);
      }
      if (steps === 12) this.acc = 0;
      this.shake *= Math.exp(-dt * 9); this.kick.multiplyScalar(Math.exp(-dt * 14));
      this.render(this.acc / SIM_DT, dt);
      this.preComposite?.();
      this.composer.render(dt);
      if (!manual) requestAnimationFrame(f0);
    };
    const f0 = (t: number) => frame(t);
    requestAnimationFrame(f0);
  }
  /** camera offset from shake + kick for this frame */
  shakeOffset(out: THREE.Vector3) {
    const t = performance.now() / 1000 + this.shakeSeed, a = this.shake * this.shake * 0.12;
    out.set(Math.sin(t * 61.3) * a + Math.sin(t * 23.1) * a * 0.5, Math.sin(t * 57.7 + 1.3) * a, Math.sin(t * 49.1 + 2.1) * a * 0.6).add(this.kick);
    return out;
  }
}
