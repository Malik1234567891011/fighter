import * as THREE from 'three';
import { Effect, BlendFunction, EffectAttribute } from 'postprocessing';

/** Screen-space anime ink for the heroes. The heroes alone (layer INK_LAYER) are drawn into an offscreen target holding view
 *  normals + coverage, with depth; an edge pass then inks the silhouette (coverage edge), overlaps (depth jumps) and sharp folds
 *  (normal jumps). Unlike an inverted hull this cannot leak through Tripo's thin single-sided cloth or tear at open edges. */
export const INK_LAYER = 5;

const EDGE_FRAG = /* glsl */`
uniform sampler2D tN; uniform sampler2D tD; uniform vec2 texel; uniform float near; uniform float far; uniform float width; uniform vec3 inkCol;
float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
float heroD = 1.0;   // nearest raw hero depth seen around this pixel (for the occlusion test)
float inkAt(vec2 uv) {
  vec4 c = texture2D(tN, uv); float dc = lin(texture2D(tD, uv).x);
  float edge = 0.0; heroD = c.a > 0.5 ? texture2D(tD, uv).x : 1.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982; vec2 o = vec2(cos(a), sin(a)) * texel * width;
    vec4 n = texture2D(tN, uv + o); float rn = texture2D(tD, uv + o).x; float dn = lin(rn); if (n.a > 0.5) heroD = min(heroD, rn);
    float cov = abs(n.a - c.a);                                            // silhouette
    float dep = (c.a > 0.5 && n.a > 0.5) ? smoothstep(0.1, 0.18, abs(dn - dc) / min(dn, dc)) : 0.0;   // overlap
    float nrm = (c.a > 0.5 && n.a > 0.5) ? smoothstep(0.55, 0.85, 1.0 - dot(c.xyz * 2.0 - 1.0, n.xyz * 2.0 - 1.0)) : 0.0;  // fold
    edge = max(edge, max(cov, dep));   // silhouette + real overlaps only: Tripo's dense cloth creases turned the fold term into hatching noise
  }
  return edge;
}`;

/** postprocessing Effect for the fight composer: reads the ink targets filled by InkPass.update() */
class InkEffect extends Effect {
  constructor(n: THREE.Texture, d: THREE.Texture) {
    super('InkEffect', EDGE_FRAG + `
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  // fire, beams and flashes sit in front of the fighter: never draw his line over them
  float lum = dot(inputColor.rgb, vec3(0.3, 0.59, 0.11));
  float fire = smoothstep(0.45, 0.62, (inputColor.r - inputColor.b) / max(inputColor.r, 0.001)) * smoothstep(0.2, 0.36, lum);   // bright orange-red = flame in front (it writes no depth)
  float e = inkAt(uv) * (1.0 - smoothstep(0.9, 1.6, lum)) * (1.0 - fire);
  // something solid in front of the hero (rock, the boss, a pillar): his line stays behind it
  if (heroD < 1.0 && lin(depth) < lin(heroD) - 0.12) e = 0.0; outputColor = vec4(mix(inputColor.rgb, inkCol, e * 0.92), inputColor.a);
}`, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH, uniforms: new Map<string, THREE.Uniform>([['tN', new THREE.Uniform(n)], ['tD', new THREE.Uniform(d)], ['texel', new THREE.Uniform(new THREE.Vector2())],
      ['near', new THREE.Uniform(0.1)], ['far', new THREE.Uniform(100)], ['width', new THREE.Uniform(1.2)], ['inkCol', new THREE.Uniform(new THREE.Color('#07080d'))]]) });
  }
}

export class InkPass {
  rt: THREE.WebGLRenderTarget;
  private nm = new THREE.MeshNormalMaterial();
  effect?: InkEffect;
  private quad?: THREE.Mesh; private qs?: THREE.Scene; private qc?: THREE.OrthographicCamera;
  constructor(private r: THREE.WebGLRenderer, public width = 1.5) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4), type: THREE.UnsignedByteType, samples: 4 });
    this.rt.depthTexture!.type = THREE.UnsignedIntType;
  }
  /** for the fight: an Effect to add to the composer */
  makeEffect() { this.effect = new InkEffect(this.rt.texture, this.rt.depthTexture!); return this.effect; }
  /** mark a hero's meshes for the ink pass */
  static tag(root: THREE.Object3D) { root.traverse((o: any) => { if (o.isMesh) o.layers.enable(INK_LAYER); }); }
  /** render the heroes' normals + depth for this camera; call every frame before the main render */
  update(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    const r = this.r, s = r.getDrawingBufferSize(new THREE.Vector2());
    if (this.rt.width !== s.x || this.rt.height !== s.y) this.rt.setSize(s.x, s.y);
    const oldMask = cam.layers.mask, oldOv = scene.overrideMaterial, oldBg = scene.background, oldRt = r.getRenderTarget(), oldCol = r.getClearColor(new THREE.Color()), oldA = r.getClearAlpha();
    cam.layers.set(INK_LAYER); scene.overrideMaterial = this.nm; scene.background = null;
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false);
    const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    r.render(scene, cam);
    r.shadowMap.autoUpdate = sm;
    cam.layers.mask = oldMask; scene.overrideMaterial = oldOv; scene.background = oldBg; r.setRenderTarget(oldRt); r.setClearColor(oldCol, oldA);
    const u = (this.effect?.uniforms ?? (this.quad?.material as THREE.ShaderMaterial | undefined)?.uniforms) as any;
    if (u) { const g = (k: string) => u.get ? u.get(k) : u[k]; g('texel').value.set(1 / s.x, 1 / s.y); g('near').value = cam.near; g('far').value = cam.far; g('width').value = this.width * r.getPixelRatio(); }
  }
  /** for screens without a composer (fighter select): draw the ink over what was just rendered */
  drawOver() {
    if (!this.quad) {
      const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
        uniforms: { tN: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, texel: { value: new THREE.Vector2() }, near: { value: 0.1 }, far: { value: 100 }, width: { value: 1.2 }, inkCol: { value: new THREE.Color('#07080d') } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: EDGE_FRAG + 'varying vec2 vUv; void main(){ float e = inkAt(vUv); gl_FragColor = vec4(inkCol, e * 0.92); }' });
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.quad.frustumCulled = false;
      this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    const ac = this.r.autoClear; this.r.autoClear = false; this.r.render(this.qs!, this.qc!); this.r.autoClear = ac;
  }
}
