import * as THREE from 'three';
import type { HeroModel } from '../anim/Hero';

/** The in-game look of a hero (anime cel bands, ink outline, cold rim), shared by the fight and the select screen. */
/** The auto-rig gave half of each hand to the forearm, so the hand bone can't move or hide the whole hand.
 *  Every arm vertex past the wrist plane (in bind pose) goes fully to the hand. Geometry is shared by clones, so this runs once. */
const fixed = new WeakSet<object>();
export function rigidHands(model: HeroModel) {
  model.model.traverse((o: any) => {
    if (!o.isSkinnedMesh || fixed.has(o.geometry)) return; fixed.add(o.geometry);
    const sk = o.skeleton, names: string[] = sk.bones.map((b: any) => b.name), g = o.geometry;
    const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    // skin vs sleeve: read the albedo under each vertex
    const img: any = o.material?.map?.image; let px: Uint8ClampedArray | null = null, iw = 0, ih = 0;
    if (img && g.attributes.uv) { iw = img.width; ih = img.height; const c = document.createElement('canvas'); c.width = iw; c.height = ih; const cx = c.getContext('2d')!; cx.drawImage(img, 0, 0); px = cx.getImageData(0, 0, iw, ih).data; }
    const uv = g.attributes.uv, flipY = o.material?.map?.flipY ?? false;
    const lum = (v: number) => { if (!px) return 1; let u = uv.getX(v) % 1, w = uv.getY(v) % 1; if (u < 0) u += 1; if (w < 0) w += 1; const x = Math.min(iw - 1, Math.floor(u * iw)), y = Math.min(ih - 1, Math.floor((flipY ? 1 - w : w) * ih)); const i = (y * iw + x) * 4; return (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255; };
    const bind = (i: number) => new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert());
    let moved = 0;
    for (const side of ['l', 'r']) {
      const hi = names.indexOf('hand_' + side), li = names.indexOf('lowerarm_' + side); if (hi < 0 || li < 0) continue;
      const H = bind(hi), ax = H.clone().sub(bind(li)).normalize(), armRe = new RegExp(`(hand|lowerarm|index|middle|ring|pinky|thumb)\\w*_${side}$`);
      const P = new THREE.Vector3();
      for (let v = 0; v < pos.count; v++) {
        P.fromBufferAttribute(pos, v).applyMatrix4(o.bindMatrix); if (P.distanceTo(H) > 0.3) continue;
        if (lum(v) < 0.2) {  // sleeve cloth: belongs to the forearm, so the cuff stays a clean tube when the hand moves or hides
          let arm = 0; for (let k = 0; k < 4; k++) if (armRe.test(names[si.getComponent(v, k)] ?? '')) arm += sw.getComponent(v, k);
          if (arm > 0.6) { si.setXYZW(v, li, 0, 0, 0); sw.setXYZW(v, 1, 0, 0, 0); moved++; } continue; }
        const t = P.clone().sub(H).dot(ax); if (t < -0.012 && (t < -0.22 || lum(v) < 0.3)) continue;  // past the wrist, or skin-coloured just before it
        let arm = 0; for (let k = 0; k < 4; k++) if (armRe.test(names[si.getComponent(v, k)] ?? '')) arm += sw.getComponent(v, k);
        if (arm < 0.6) continue;  // a thigh or hip vertex that happens to be near the hand in bind pose
        si.setXYZW(v, hi, 0, 0, 0); sw.setXYZW(v, 1, 0, 0, 0); moved++;
      }
    }
    si.needsUpdate = true; sw.needsUpdate = true; (window as any).__rigidHands = moved;
  });
}

const rest = new WeakMap<object, THREE.Vector3>();
/** hands into the pockets: k = 1 out, 0 tucked away. The hand shrinks into the cuff (its pivot pulled back inside the sleeve). Absolute every call. */
export function pocketHands(model: HeroModel, kl: number, kr = kl) {
  // DISABLED: shrinking the hands into the cuffs read as amputated stumps (the poses never put the hands in a pocket)
  kl = 1; kr = 1;
  for (const [n, k] of [['hand_l', kl], ['hand_r', kr]] as const) {
    const b = model.bones.get(n); if (!b) continue; if (!rest.has(b)) rest.set(b, b.position.clone());
    const e = k * k * (3 - 2 * k); b.scale.setScalar(Math.max(0.001, e)); b.position.copy(rest.get(b)!).multiplyScalar(0.7 + 0.3 * e);
  }
}

/** Tripo heroes are inked in screen space (fx/Ink): an inverted hull leaks through their thin single-sided cloth */
export const SCREEN_INK = (id: string) => !['__none'].includes(id) && !new URLSearchParams(location.search).has('hull');
/** tag a fighter for the ink pass: the body always; props only when broad enough that a line frames them instead of swallowing them */
export function inkTag(root: THREE.Object3D, props: boolean) {
  root.traverse((o: any) => { if (!o.isMesh || o.material?.transparent) return; if (o.isSkinnedMesh || props) o.layers.enable(5); });
}
export const INK_PROPS = (id: string) => ['unblessed', 'shark', 'shadow'].includes(id);
export function applyLook(model: HeroModel, heroId: string, fist: boolean, rimK: { value: number }) {
  // (rigidHands was an old-rig patch; every hero now has Tripo's real hand + finger weights)
  // Tripo-rigged heroes (unblessed, admiral, captain, shadow, flame, shark) have real hand + finger weights
    const look = new URLSearchParams(location.search).get('look') ?? (heroId === 'ashe' ? '' : heroId === 'hound' ? 'toon_ink' : 'ink');   // PBR + screen ink keeps Tripo's cloth folds; three toon bands flattened them
    if (look.includes('toon') || look.includes('ink')) { // anime look: banded light + inverted-hull ink line
      const grad = new THREE.DataTexture(new Uint8Array(look.includes('toon2') ? [70, 70, 70, 255, 255, 255] : heroId === 'admiral' ? [120, 120, 120, 195, 195, 195, 255, 255, 255] : heroId === 'giant' ? [70, 70, 70, 165, 165, 165, 255, 255, 255] : [60, 60, 60, 150, 150, 150, 255, 255, 255]), look.includes('toon2') ? 2 : 3, 1, THREE.RedFormat);
      grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
      const meshes: any[] = []; model.model.traverse((o: any) => { if (o.isMesh) meshes.push(o); });
      for (const o of meshes) {
        if (look.includes('toon') && o.material.isMeshStandardMaterial) { const m = o.material; o.material = new THREE.MeshToonMaterial({ map: m.map ?? null, color: m.color.clone(), gradientMap: grad, normalMap: fist || heroId === 'giant' ? m.normalMap ?? null : null });
          if (fist) { // his uniform is near-black: lift it to deep navy and catch a cold rim so the folds and the silhouette read
            o.material.onBeforeCompile = (sh: any) => {
              sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                { float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); float dk = 1.0 - smoothstep(0.0, 0.2, lum);
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.8 + vec3(0.02, 0.026, 0.06), dk);
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.09, 0.17), (1.0 - smoothstep(0.0, 0.08, lum)) * 0.9); }`)
                .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
                  outgoingLight += vec3(0.3, 0.4, 0.75) * fr * 0.1; }
                #include <opaque_fragment>`); }; }
          if (heroId === 'giant') { // the anime teal is deeper and cooler than the texture's: darken the bright teal skin a touch
            o.material.onBeforeCompile = (sh: any) => {
              sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                { vec3 c = diffuseColor.rgb; float teal = smoothstep(0.03, 0.12, min(c.g, c.b) - c.r); diffuseColor.rgb = mix(c, c * vec3(0.62, 0.78, 0.92), teal);
                  // Tripo bakes the painted muscle shading in faintly: stretch the skin's luminance so pecs/abs/arms read
                  float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb *= mix(1.0, clamp(0.35 + 1.9 * smoothstep(0.02, 0.32, l), 0.45, 1.6), teal); }`)
                .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
                  outgoingLight += vec3(0.75, 0.85, 0.7) * fr * 0.06; }
                #include <opaque_fragment>`); }; }
          if ((heroId === 'shadow' || heroId === 'unblessed' || heroId === 'captain') && o.material.map) { // Tripo scribbles thin dark strokes over white cloth: fill them from the bright neighbours
            const prev = o.material.onBeforeCompile; o.material.onBeforeCompile = (sh: any, r: any) => { prev?.call(o.material, sh, r);
              sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                { vec2 tx = 2.6 / vec2(textureSize(map, 0)); vec3 c0 = diffuseColor.rgb; vec3 mx = c0; vec3 sm = vec3(0.0);
                  for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; vec3 q = texture2D(map, vMapUv + vec2(cos(a), sin(a)) * tx).rgb; sm += q;
                    if (dot(q, vec3(0.333)) > dot(mx, vec3(0.333))) mx = q; }
                  sm /= 8.0; float lm = dot(sm, vec3(0.333)), l0 = dot(c0, vec3(0.333)), sat = max(max(sm.r, sm.g), sm.b) - min(min(sm.r, sm.g), sm.b);
                  float cloth = smoothstep(0.3, 0.42, lm) * (1.0 - smoothstep(0.12, 0.25, sat));
                  diffuseColor.rgb = mix(c0, mix(sm, mx, 0.5), cloth * smoothstep(0.03, 0.12, dot(mx, vec3(0.333)) - l0)); ${(window as any).__clothDbg ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.0, 0.0), cloth * 0.7);' : ''} }`); }; }
          if (heroId === 'shark' && o.material.map) { // his skin is a pale grey in the texture: push the unsaturated light greys to shark blue
            const prev = o.material.onBeforeCompile; o.material.onBeforeCompile = (sh: any, r: any) => { prev?.call(o.material, sh, r);
              sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); float sat = max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b);
                  float skin = smoothstep(0.15, 0.25, l) * (1.0 - smoothstep(0.62, 0.78, l)) * (1.0 - smoothstep(0.2, 0.3, sat)) * smoothstep(0.0, 0.04, c.b - c.r);
                  diffuseColor.rgb = mix(c, vec3(0.22, 0.4, 0.72) * (0.45 + l), skin * 0.9); }`); }; }
          if (heroId === 'flame') { // a warm fire edge on the silhouette
            o.material.onBeforeCompile = (sh: any) => {
              sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
                  outgoingLight += vec3(1.0, 0.45, 0.15) * fr * 0.18; }
                #include <opaque_fragment>`); }; }
          if (heroId === 'admiral') { // the suit is lemon yellow, not khaki: lift the yellow cloth, keep shirt/tie/hair, and give him a warm gold edge
            o.material.onBeforeCompile = (sh: any) => {
              sh.vertexShader = 'varying vec3 vBP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = position;');
              sh.fragmentShader = 'varying vec3 vBP;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                { vec3 c = diffuseColor.rgb; float lum = dot(c, vec3(0.299, 0.587, 0.114)); float yel = smoothstep(0.03, 0.12, (c.r + c.g) * 0.5 - c.b) * smoothstep(0.18, 0.4, lum) * smoothstep(0.74, 0.8, c.g / max(c.r, 0.001)) * (1.0 - smoothstep(0.5, 0.58, c.b / max(c.r, 0.001)));
                  vec3 lifted = clamp(vec3(c.r * 1.22, c.g * 1.16, c.b * 0.62) * 1.12, 0.0, 1.0); diffuseColor.rgb = mix(c, lifted, yel);
                  float pin = smoothstep(0.78, 0.96, abs(fract((abs(vBP.x) > ${(window as any).__armX ?? 0.24} ? vBP.z + vBP.y * 0.0 : vBP.x) * ${(window as any).__pinS ?? 30}.0) - 0.5) * 2.0); diffuseColor.rgb *= 1.0 - pin * yel * 0.32;
                  diffuseColor.rgb *= 1.0 - 0.6 * (1.0 - smoothstep(0.03, 0.09, lum)); }`)
                .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
                  outgoingLight += vec3(1.0, 0.78, 0.3) * fr * 0.28; }
                #include <opaque_fragment>`); }; } }
        if (look.includes('ink') && o.isSkinnedMesh && SCREEN_INK(heroId)) { o.layers.enable(5); }
        else if (look.includes('ink') && o.isSkinnedMesh) {
          model.root.updateMatrixWorld(true); const w = (look.includes('ink2') ? 0.012 : fist ? 0.0045 : 0.007) / o.getWorldScale(new THREE.Vector3()).x;
          const ink = new THREE.MeshBasicMaterial({ color: fist ? '#0b0e1c' : '#07080d', side: THREE.BackSide });
          // push the shell along normals averaged over every vertex sharing a position (UV seams split normals and tear the line),
          // and bias it back in depth so it only shows at the silhouette, never through folds
          const g = o.geometry; if (!g.getAttribute('inkN')) { const P = g.getAttribute('position'), N = g.getAttribute('normal'), acc = new Map<string, number[]>(), key = (i: number) => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`;
            for (let i = 0; i < P.count; i++) { const k = key(i), a = acc.get(k) ?? [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); acc.set(k, a); }
            const out = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const a = acc.get(key(i))!, l = Math.hypot(a[0], a[1], a[2]) || 1; out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }
            g.setAttribute('inkN', new THREE.BufferAttribute(out, 3)); }
          ink.polygonOffset = true; ink.polygonOffsetFactor = 16; ink.polygonOffsetUnits = 16;
          ink.onBeforeCompile = (sh: any) => { sh.vertexShader = 'attribute vec3 inkN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position) + normalize(inkN) * ${w.toFixed(6)};`); };
          const hull = new THREE.SkinnedMesh(o.geometry, ink); hull.bind(o.skeleton, o.bindMatrix); hull.frustumCulled = false; o.parent.add(hull); hull.position.copy(o.position); hull.quaternion.copy(o.quaternion); hull.scale.copy(o.scale);
        }
      }
    }
    if (heroId === 'hound' || fist) { // aura: a cold fresnel edge on the body and a soft key light that travels with him
      const rimC = new THREE.Color(fist ? '#a9c8ff' : '#8fb8ff');
      model.model.traverse((o: any) => { if (!o.isMesh) return; for (const m of ([] as any[]).concat(o.material)) {
        if (!m.isMeshStandardMaterial) continue;
        m.onBeforeCompile = (sh: any) => { sh.uniforms.rimC = { value: rimC }; sh.uniforms.rimK = rimK;
          sh.fragmentShader = 'uniform vec3 rimC; uniform float rimK;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.5); totalEmissiveRadiance += rimC * rimF * rimK;'); };
        m.needsUpdate = true; } });
    }
}
