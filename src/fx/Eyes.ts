import * as THREE from 'three';
import type { HeroModel } from '../anim/Hero';

/** glowing painted irises laid onto a model's face: a ring in one eye, an X in the other (the Blazing Captain's mismatched eyes).
 *  Placed once by casting rays at the face from in front of the head, then parented to the head bone so they follow every animation. */
function markTex(kind: 'O' | 'X') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  g.translate(32, 32); g.shadowColor = '#ff3a10'; g.shadowBlur = 10; g.strokeStyle = '#ffd2a0'; g.lineCap = 'round';
  if (kind === 'O') { g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#1a0500'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill(); }
  else { g.lineWidth = 8; g.beginPath(); g.moveTo(-15, -15); g.lineTo(15, 15); g.moveTo(15, -15); g.lineTo(-15, 15); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function addEyes(hero: HeroModel, cfg = (window as any).__eyeCfg ?? [0.085, 0.034, 0.022]) {
  const [dy, dx, size] = cfg as number[];
  const head = hero.bones.get('Head') ?? hero.bones.get('head'); if (!head) return;
  hero.root.updateMatrixWorld(true);
  const rq = hero.root.getWorldQuaternion(new THREE.Quaternion()), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq), right = new THREE.Vector3(1, 0, 0).applyQuaternion(rq);
  const hp = head.getWorldPosition(new THREE.Vector3()), meshes: THREE.Object3D[] = []; hero.root.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o); });
  const rc = new THREE.Raycaster();
  for (const [sd, kind] of [[-1, 'X'], [1, 'O']] as const) {   // his left eye (viewer's right) carries the X
    const from = hp.clone().addScaledVector(right, sd * dx).add(new THREE.Vector3(0, dy, 0)).addScaledVector(fwd, 0.4);
    rc.set(from, fwd.clone().negate()); const hit = rc.intersectObjects(meshes, false)[0];
    const at = hit ? hit.point.clone().addScaledVector(fwd, 0.004) : from.addScaledVector(fwd, -0.3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: markTex(kind), transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(2.2, 1.5, 1.2) }));
    m.position.copy(head.worldToLocal(at.clone())); const hq = head.getWorldQuaternion(new THREE.Quaternion()).invert(); m.quaternion.copy(hq.multiply(rq)); m.renderOrder = 6; m.name = 'eye_' + kind;
    head.add(m);
  }
}
