import * as THREE from 'three';

/** a glowing energy sphere: white-hot core, coloured fresnel rim, bands swirling over it, a soft halo and a light. */
const VS = `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const FS = `uniform vec3 uC; uniform float uT; uniform float uA; uniform float uSpin; varying vec3 vN; varying vec3 vP;
void main(){
  float f = 1.0 - abs(vN.z);
  float a = atan(vP.y, vP.x);
  float sw = 0.5 + 0.5 * sin(a * 5.0 + vP.z * 9.0 - uT * uSpin);
  float sw2 = 0.5 + 0.5 * sin(a * 3.0 - vP.y * 7.0 + uT * uSpin * 0.7);
  vec3 col = vec3(1.0) * pow(1.0 - f, 5.0) * 0.55 + uC * (0.9 + 2.2 * pow(f, 1.4)) + uC * (sw * sw2) * 1.3 - vec3(0.25) * (1.0 - sw) * (1.0 - f);
  gl_FragColor = vec4(min(col * uA, vec3(6.0)), 1.0);
}`;

let haloTex: THREE.Texture | null = null;
function halo() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); haloTex = new THREE.CanvasTexture(c); return haloTex;
}

export class Orb {
  group = new THREE.Group(); core: THREE.Mesh; glow: THREE.Sprite; light: THREE.PointLight; mat: THREE.ShaderMaterial;
  r = 0; a = 0;
  constructor(scene: THREE.Scene, public color: THREE.ColorRepresentation, lightK = 1) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uC: { value: new THREE.Color(color) }, uT: { value: 0 }, uA: { value: 0 }, uSpin: { value: 10 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.core = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), this.mat);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: new THREE.Color(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.light = new THREE.PointLight(color, 0, 6, 1.5); this.light.userData.k = lightK;
    this.group.add(this.core, this.glow, this.light); this.group.visible = false; scene.add(this.group);
  }
  /** r: radius (m), a: brightness 0..1+ */
  set(at: THREE.Vector3, r: number, a: number, t: number) {
    this.r = r; this.a = a; this.group.visible = a > 0.01 && r > 0.002;
    if (!this.group.visible) { this.light.intensity = 0; return; }
    this.group.position.copy(at); this.core.scale.setScalar(r); this.glow.scale.setScalar(r * 5.5);
    (this.glow.material as THREE.SpriteMaterial).opacity = Math.min(1, a) * 0.6;
    this.mat.uniforms.uA.value = a; this.mat.uniforms.uT.value = t; this.core.rotation.y = t * 1.7; this.core.rotation.x = t * 0.9;
    this.light.intensity = Math.min(14, a * (2 + r * 30)) * this.light.userData.k;
  }
  hide() { this.group.visible = false; this.light.intensity = 0; this.a = 0; }
}

/** a straight energy beam (open cylinder, fresnel-bright edges) from a to b */
export class Beam {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene, color: THREE.ColorRepresentation) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2);   // along +z, from 0 to 1
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, uniforms: { uC: { value: new THREE.Color(color) }, uT: { value: 0 }, uA: { value: 0 }, uSpin: { value: 30 } },
      fragmentShader: `uniform vec3 uC; uniform float uT; uniform float uA; varying vec3 vN; varying vec3 vP;
        void main(){ float f = 1.0 - abs(vN.z);
          float st = 0.55 + 0.45 * sin(vP.z * 26.0 - uT * 70.0) * sin(atan(vP.y, vP.x) * 3.0 + vP.z * 9.0 - uT * 25.0);
          float tip = (1.0 - smoothstep(0.7, 1.0, vP.z)) * smoothstep(0.0, 0.03, vP.z);
          vec3 col = vec3(1.0, 0.85, 0.85) * pow(1.0 - f, 9.0) * 1.1 + uC * (0.45 + 1.8 * pow(f, 0.7)) * st;
          gl_FragColor = vec4(min(col * uA * tip, vec3(4.0)), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.visible = false; this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  set(a: THREE.Vector3, b: THREE.Vector3, r: number, alpha: number, t: number) {
    this.mesh.visible = alpha > 0.01; if (!this.mesh.visible) return;
    const d = b.clone().sub(a), L = d.length(); this.mesh.position.copy(a); this.mesh.lookAt(b); this.mesh.scale.set(r, r, L);
    this.mat.uniforms.uA.value = alpha; this.mat.uniforms.uT.value = t;
  }
}
