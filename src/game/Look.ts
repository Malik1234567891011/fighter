import * as THREE from 'three';
import type { HeroModel } from '../anim/Hero';

/** The in-game look of a hero (anime cel bands, ink outline, cold rim), shared by the fight and the select screen. */
export function applyLook(model: HeroModel, heroId: string, fist: boolean, rimK: { value: number }) {
    const look = new URLSearchParams(location.search).get('look') ?? (heroId === 'hound' || fist ? 'toon_ink' : '');
    if (look.includes('toon') || look.includes('ink')) { // anime look: banded light + inverted-hull ink line
      const grad = new THREE.DataTexture(new Uint8Array(look.includes('toon2') ? [70, 70, 70, 255, 255, 255] : [60, 60, 60, 150, 150, 150, 255, 255, 255]), look.includes('toon2') ? 2 : 3, 1, THREE.RedFormat);
      grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
      const meshes: any[] = []; model.model.traverse((o: any) => { if (o.isMesh) meshes.push(o); });
      for (const o of meshes) {
        if (look.includes('toon') && o.material.isMeshStandardMaterial) { const m = o.material; o.material = new THREE.MeshToonMaterial({ map: m.map ?? null, color: m.color.clone(), gradientMap: grad, normalMap: fist ? m.normalMap ?? null : null });
          if (fist) { // his uniform is near-black: lift it to deep navy and catch a cold rim so the folds and the silhouette read
            o.material.onBeforeCompile = (sh: any) => {
              sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                { float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); float dk = 1.0 - smoothstep(0.0, 0.2, lum);
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + vec3(0.014, 0.018, 0.04), dk);
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.037, 0.07), (1.0 - smoothstep(0.0, 0.045, lum)) * 0.85); }`)
                .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
                  outgoingLight += vec3(0.3, 0.4, 0.75) * fr * 0.3; }
                #include <opaque_fragment>`); }; } }
        if (look.includes('ink') && o.isSkinnedMesh) {
          model.root.updateMatrixWorld(true); const w = (look.includes('ink2') ? 0.012 : fist ? 0.0045 : 0.007) / o.getWorldScale(new THREE.Vector3()).x;
          const ink = new THREE.MeshBasicMaterial({ color: fist ? '#0b0e1c' : '#07080d', side: THREE.BackSide });
          ink.onBeforeCompile = (sh: any) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position) + normalize(normal) * ${w.toFixed(6)};`); };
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
