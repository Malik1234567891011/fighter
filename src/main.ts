import * as THREE from 'three';
import { loadClipPack, sampleRM } from './anim/Clips';
import { HeroModel } from './anim/Hero';
import { Game, HEROES } from './game/Game';
import { CharSelect } from './ui/Select';
import { makeKatana, makeBellOar, attachWeapon } from './game/Weapon';
import { BladeRig } from './anim/BladeRig';
import { BA } from './game/BladeAnims';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c') as HTMLCanvasElement;
let renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera;
function viewerSetup() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 200);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
}

async function viewAnim() {
  viewerSetup();
  scene.background = new THREE.Color('#1a1d26');
  const sun = new THREE.DirectionalLight('#fff1dd', 3); sun.position.set(3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); sun.shadow.normalBias = 0.04;
  scene.add(sun, new THREE.HemisphereLight('#a8b8ff', '#3a2e24', 1.1));
  const g = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#3b3f4a', roughness: 0.9 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const grid = new THREE.GridHelper(30, 30, 0x555a66, 0x444852); (grid.material as any).transparent = true; (grid.material as any).opacity = 0.35; scene.add(grid);
  const pack = await loadClipPack('assets/anim/' + (params.get('pack') || 'test'));
  const hero = await new HeroModel(params.get('hero') || 'hv_ashe').init(pack);
  scene.add(hero.root);
  let rig: BladeRig | null = null;
  if (params.get('weapon')) { const w = params.get('weapon') === 'oar' ? makeBellOar() : makeKatana(); attachWeapon(hero, w, pack, 'gs_idle', 0.3, params.get('weapon') === 'oar' ? 0.05 : 0.07);
    if (params.get('blade')) { const ia = hero.actions.get('gs_idle')!; ia.play(); ia.time = 0.3; hero.mixer.update(0); hero.root.updateMatrixWorld(true); rig = new BladeRig(hero, w); rig.calibrate(); ia.stop(); } }
  if (rig) {
    const ba = BA[params.get('blade')!]; const base = hero.actions.get('gs_idle')!; base.play();
    const dur = ba.keys[ba.keys.length - 1].t;
    const pose = (t: number) => { rig!.restore(); base.time = 0.3; hero.mixer.update(0); hero.root.updateMatrixWorld(true); rig!.play(ba); rig!.w = 1; rig!.hasPrev = false;
      // run the rig up to t in small steps so the edge-follow has history
      let tt = 0; rig!.apply(0); while (tt < t) { const d = Math.min(1 / 120, t - tt); tt += d; rig!.restore(); base.time = 0.3; hero.mixer.update(0); hero.root.updateMatrixWorld(true); rig!.t = tt - d; rig!.apply(d); } };
    const cam = (params.get('cam') || '3.2,1.6,3.2,0,1,0,35').split(',').map(Number);
    camera.position.set(cam[0], cam[1], cam[2]); camera.lookAt(cam[3], cam[4], cam[5]); camera.fov = cam[6]; camera.updateProjectionMatrix();
    (window as any).__setT = (t: number) => { pose(t); renderer.render(scene, camera); };
    (window as any).__rig = rig;
    (window as any).__hero = hero;
    (window as any).__dbg = () => { const o: any = {}; for (const n of ['pelvis','spine_03','hand_r','hand_l','foot_l','upperarm_r','lowerarm_r']) { const b = hero.bones.get(n)!; o[n] = [b.quaternion.toArray().map(x=>+x.toFixed(3)), b.getWorldPosition(new THREE.Vector3()).toArray().map(x=>+x.toFixed(3))]; } return o; };
    (window as any).__info = { duration: dur + 0.1, frames: 0, clips: [] };
    let t0 = performance.now();
    const loop = () => { if (!(window as any).__paused) { const t = ((performance.now() - t0) / 1000 * Number(params.get('speed') || 1)) % (dur + 0.4); pose(Math.min(t, dur)); } renderer.render(scene, camera); requestAnimationFrame(loop); };
    loop(); (window as any).__ready = true; return;
  }
  const name = params.get('clip') || [...pack.keys()][0];
  const info = pack.get(name)!, act = hero.actions.get(name)!;
  act.play();
  const speed = Number(params.get('speed') || 1), useRM = params.get('rm') !== '0';
  const cam = (params.get('cam') || '3.2,1.6,3.2,0,1,0,35').split(',').map(Number);
  camera.position.set(cam[0], cam[1], cam[2]); camera.lookAt(cam[3], cam[4], cam[5]); camera.fov = cam[6]; camera.updateProjectionMatrix();
  const rm = new THREE.Vector2();
  (window as any).__setT = (t: number) => { act.time = t; hero.mixer.update(0); if (useRM) { sampleRM(info, t, rm); hero.root.position.set(rm.x * hero.pelvisWorld.y, 0, rm.y * hero.pelvisWorld.y); } hero.model.updateMatrixWorld(true); renderer.render(scene, camera); };
  (window as any).__analyze = (clipName: string, bone = 'hand_r') => {
    const c = pack.get(clipName)!; const a = hero.actions.get(clipName)!; hero.mixer.stopAllAction(); a.play();
    const hr = hero.bones.get(bone)!, hl = hero.bones.get('hand_l')!, pv = hero.bones.get('pelvis')!;
    const out: number[][] = []; let prev: THREE.Vector3 | null = null; const v = new THREE.Vector3(), r = new THREE.Vector2();
    for (let f = 0; f < c.frames; f++) { a.time = f / c.fps; hero.mixer.update(0); sampleRM(c, a.time, r); hero.root.position.set(r.x * hero.pelvisWorld.y, 0, r.y * hero.pelvisWorld.y); hero.root.updateMatrixWorld(true);
      hr.getWorldPosition(v); const sp = prev ? v.distanceTo(prev) * c.fps : 0; prev = v.clone();
      const l = hl.getWorldPosition(new THREE.Vector3()); const p = pv.getWorldPosition(new THREE.Vector3());
      out.push([+(f / c.fps).toFixed(3), +sp.toFixed(2), +v.y.toFixed(2), +l.distanceTo(v).toFixed(2), +p.x.toFixed(2), +p.z.toFixed(2)]); }
    a.stop(); act.play(); return { fps: c.fps, frames: c.frames, rows: out };
  };
  (window as any).__hero = hero;
  (window as any).__info = { duration: info.duration, frames: info.frames, clips: [...pack.keys()] };
  let last = performance.now();
  const loop = () => { const now = performance.now(), dt = Math.min((now - last) / 1000, 0.05) * speed; last = now;
    if (!(window as any).__paused) { hero.update(dt); if (useRM) { sampleRM(info, act.time, rm); hero.root.position.set(rm.x * hero.pelvisWorld.y, 0, rm.y * hero.pelvisWorld.y); } }
    renderer.render(scene, camera); requestAnimationFrame(loop); };
  loop();
  (window as any).__ready = true;
}
if (params.get('view') === 'anim') viewAnim();
else boot().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:10px;left:10px">${e?.stack ?? e}</pre>`); });

/** fighter select first (unless a test URL picks the hero or skips the menu), then the game with that fighter */
async function boot() {
  const game = new Game(canvas);
  const skip = params.get('hero') || params.get('autostart') || params.get('bot') || params.get('lab') || params.get('nosel');
  if (!skip) {
    const ids = HEROES.filter(h => h.ready).map(h => h.id);
    const sel = new CharSelect(game.sfx, ids);
    const id = await sel.run(localStorage.getItem('nb_hero') ?? undefined);
    localStorage.setItem('nb_hero', id);
    await game.init(); await sel.close(); return;
  }
  await game.init();
}
