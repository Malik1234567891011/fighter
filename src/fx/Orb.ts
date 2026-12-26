import * as THREE from 'three';

/** a glowing energy sphere: white-hot core, coloured fresnel rim, bands swirling over it, a soft halo and a light. */
const VS = `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const FS = `uniform vec3 uC; uniform float uT; uniform float uA; uniform float uSpin; varying vec3 vN; varying vec3 vP;
void main(){
  float f = max(0.0, 1.0 - abs(vN.z));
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
    this.light.intensity = Math.min(4.5, a * (1 + r * 10)) * this.light.userData.k;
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
        void main(){ float f = max(0.0, 1.0 - abs(vN.z));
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

/** a barrier around a fighter: invisible until struck, then rippling outward from the point of impact */
export class Shell {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; hitT = 9; idle = 0;
  constructor(scene: THREE.Scene, color: THREE.ColorRepresentation) {
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uC: { value: new THREE.Color(color) }, uHit: { value: new THREE.Vector3(0, 0, 1) }, uT: { value: 9 }, uIdle: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vL; varying vec3 vV; void main(){ vL = normalize(position); vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uC; uniform vec3 uHit; uniform float uT; uniform float uIdle; uniform float uTime; varying vec3 vN; varying vec3 vL; varying vec3 vV;
        void main(){
          float rim = pow(max(0.0, 1.0 - abs(dot(vN, vV))), 2.5);
          float ang = acos(clamp(dot(vL, normalize(uHit)), -1.0, 1.0));            // distance from the impact over the surface
          float front = uT * 6.0;                                                   // ripple front racing outward
          float ring = exp(-pow(abs((ang - front) * 7.0), 2.0)) * exp(-uT * 4.0);
          float ring2 = exp(-pow(abs((ang - front * 0.6) * 10.0), 2.0)) * exp(-uT * 6.0) * 0.6;
          float core = exp(-ang * ang * 18.0) * exp(-uT * 10.0) * 2.0;
          float hex = 0.5 + 0.5 * sin(vL.x * 40.0 + uTime * 2.0) * sin(vL.y * 40.0) * sin(vL.z * 40.0 - uTime);
          float a = (ring + ring2) * (0.6 + 0.4 * hex) + core + rim * (uIdle * (0.12 + 0.05 * sin(uTime * 5.0)) + exp(-uT * 5.0) * 0.8);
          gl_FragColor = vec4(mix(uC, vec3(1.0), clamp(core + ring * 0.4, 0.0, 1.0)) * a, a); }` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.mat); this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
  }
  hit(dirLocal: THREE.Vector3) { this.mat.uniforms.uHit.value.copy(dirLocal).normalize(); this.hitT = 0; }
  update(dt: number, at: THREE.Vector3, r: number, idleWant: number, time: number) {
    this.hitT += dt; this.idle += (idleWant - this.idle) * Math.min(1, dt * 10);
    this.mesh.visible = this.hitT < 1.2 || this.idle > 0.02; if (!this.mesh.visible) return;
    this.mesh.position.copy(at); this.mesh.scale.set(r * 0.85, r, r * 0.85); this.mat.uniforms.uT.value = this.hitT; this.mat.uniforms.uIdle.value = this.idle; this.mat.uniforms.uTime.value = time;
  }
}
