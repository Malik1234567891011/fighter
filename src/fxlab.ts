// isolated VFX lab: /fxlab.html?fx=burst|jet|pillar|ring|wreathe|all  (frame-exact capture via __stepFrame)
import * as THREE from 'three';
import { Engine } from './core/Engine';
import { Fire } from './fx/Fire';
const eng = new Engine(document.getElementById('c') as HTMLCanvasElement);
const sc = eng.scene; sc.background = new THREE.Color('#0b0a0d');
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; sc.add(floor);
const dummy = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1, 4, 12), new THREE.MeshStandardMaterial({ color: '#3a3a44' })); dummy.position.set(0, 0.85, 0); sc.add(dummy);
sc.add(new THREE.HemisphereLight('#8090b0', '#201812', 0.5)); const key = new THREE.DirectionalLight('#ffffff', 0.6); key.position.set(-3, 5, 4); sc.add(key);
const cz = Number(new URLSearchParams(location.search).get('z') ?? 9); eng.camera.position.set(0, 2.2, cz); eng.camera.lookAt(0, 1.3, 0);
const fire = new Fire(sc); (window as any).fire = fire;
const fx = new URLSearchParams(location.search).get('fx') ?? 'all';
let t = 0, fired = new Set<string>();
const once = (k: string, at: number, f: () => void) => { if (t >= at && !fired.has(k)) { fired.add(k); f(); } };
eng.sim = (dt) => {
  if (!(window as any).__virt) return; t += dt; const V = THREE.Vector3;
  if (fx === 'burst' || fx === 'all') once('b', 0.1, () => fire.burst(new V(-2.5, 1.2, 0), 60, 5, 0.75, 0.6));
  if (fx === 'jet' || fx === 'all') if (t > 0.9 && t < 1.5) fire.jet(new V(-1, 1.3, 0), new V(1, 0.03, 0), 6, 8, 0.5, 0.12, 0.42);
  if (fx === 'pillar' || fx === 'all') once('p', fx === 'all' ? 1.9 : 0.1, () => fire.pillar(new V(2.5, 0, 0), 4));
  if (fx === 'ring' || fx === 'all') once('r', fx === 'all' ? 2.7 : 0.1, () => fire.ring(new V(0, 0, 0), 7));
  if (fx === 'wreathe' || fx === 'all') { const a = t * 6; const p = new V(Math.cos(a) * 1.2, 1.3 + Math.sin(a * 0.5) * 0.3, Math.sin(a) * 0.4); fire.wreathe(p, 1, new V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(7)); }
  fire.update(dt);
};
eng.start(); (window as any).__ready = true;
