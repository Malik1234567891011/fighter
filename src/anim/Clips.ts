import * as THREE from 'three';

/** Loads retargeted clip packs written by tools/retarget.mjs. */
export interface ClipInfo { clip: THREE.AnimationClip; rm: Float32Array; fps: number; frames: number; duration: number }
const PACKS = new Map<string, Promise<Map<string, ClipInfo>>>();
/** cached: the select screen and the fight share one download */
export function loadClipPack(url: string): Promise<Map<string, ClipInfo>> { if (!PACKS.has(url)) PACKS.set(url, loadPack(url)); return PACKS.get(url)!; }
async function loadPack(url: string): Promise<Map<string, ClipInfo>> {
  const [idx, bin] = await Promise.all([fetch(url + '.json').then(r => r.json()), fetch(url + '.bin').then(r => r.arrayBuffer())]);
  const data = new Float32Array(bin);
  const out = new Map<string, ClipInfo>();
  for (const [name, e] of Object.entries<any>(idx.clips)) {
    const n = e.frames, times = new Float32Array(n);
    for (let i = 0; i < n; i++) times[i] = i / e.fps;
    let o = e.off;
    const tracks: THREE.KeyframeTrack[] = [];
    for (const b of idx.bones as string[]) { tracks.push(new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, times, data.subarray(o, o + n * 4))); o += n * 4; }
    const py = data.subarray(o, o + n * 3); o += n * 3;
    const rm = data.subarray(o, o + n * 2);
    out.set(name, { clip: new THREE.AnimationClip(name, (n - 1) / e.fps, tracks), rm, fps: e.fps, frames: n, duration: (n - 1) / e.fps, pelvisY: py, pelvisXZ0: e.pelvisXZ0 } as any);
  }
  return out;
}
/** sample root-motion travel (x, z) at time t (linear) */
export function sampleRM(c: ClipInfo, t: number, out = new THREE.Vector2()) {
  const f = Math.min(Math.max(t * c.fps, 0), c.frames - 1), i = Math.floor(f), j = Math.min(i + 1, c.frames - 1), a = f - i;
  return out.set(c.rm[i * 2] * (1 - a) + c.rm[j * 2] * a, c.rm[i * 2 + 1] * (1 - a) + c.rm[j * 2 + 1] * a);
}
