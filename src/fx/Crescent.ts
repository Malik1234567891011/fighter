import * as THREE from 'three';

/** a thrown crescent of force flying flat along the ground: body colour + cutting-edge colour, normal-blended so it can be dark */
export class Crescent {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; t = 9; life = 0.6; speed = 22; dir = new THREE.Vector3(); hit = false; grow = 1.2;
  constructor(scene: THREE.Scene, body: [number, number, number], edge: [number, number, number], bodyA = 0.92, w = 1.1) {
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 }, uT: { value: 0 }, uE: { value: new THREE.Vector3(...edge) }, uB: { value: new THREE.Vector3(...body) }, uBA: { value: bodyA } },
      vertexShader: `varying vec2 vU; void main(){ vU = vec2((atan(position.y, position.x) + 1.1) / 2.2, (length(position.xy) - 1.2) / ${w.toFixed(2)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uA; uniform float uT; uniform vec3 uE; uniform vec3 uB; uniform float uBA; varying vec2 vU;
        void main(){ float r = clamp(vU.y, 0.0, 1.0); float edge = smoothstep(0.72, 1.0, r); float body = smoothstep(0.0, 0.6, r) * (1.0 - smoothstep(0.97, 1.0, r));
          float ends = smoothstep(0.0, 0.15, vU.x) * (1.0 - smoothstep(0.85, 1.0, vU.x)); float n = 0.7 + 0.3 * sin(vU.x * 60.0 + uT * 30.0);
          vec3 col = mix(uB, uE, edge * edge * n); gl_FragColor = vec4(col, (body * uBA + edge * 0.6) * ends * uA); }` });
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.2 + w, 48, 1, -1.1, 2.2), this.mat); this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; scene.add(this.mesh);
  }
  fire(from: THREE.Vector3, yaw: number, y = 1.0, tilt = 0) {
    this.dir.set(Math.sin(yaw), 0, Math.cos(yaw)); this.mesh.position.copy(from).setY(y).addScaledVector(this.dir, 0.8);
    this.mesh.rotation.set(-Math.PI / 2, yaw, 0); this.mesh.rotation.order = 'YXZ'; this.mesh.rotateZ(Math.PI / 2); if (tilt) this.mesh.rotateY(tilt);
    this.mesh.visible = true; this.t = 0; this.hit = false;
  }
  get on() { return this.t < this.life; }
  /** returns the current centre while flying */
  update(dt: number, clock: number) {
    if (this.t >= this.life) { this.mesh.visible = false; return null; }
    this.t += dt; const k = Math.min(1, this.t / this.life); this.mesh.position.addScaledVector(this.dir, dt * this.speed); this.mesh.scale.setScalar(1 + k * this.grow);
    this.mat.uniforms.uA.value = (1 - k) * (1 - k); this.mat.uniforms.uT.value = clock; return this.mesh.position;
  }
}
