/** chest facing per clip (from tools/yawtable.mjs): how far an animation turns the upper body away from the model's forward */
let TABLE: Record<string, number[]> = {};
export async function loadYaw(url = 'assets/anim/yaw.json') { try { TABLE = await (await fetch(url)).json(); } catch { TABLE = {}; } }
export function yawAt(clip: string, t: number) {
  const v = TABLE[clip]; if (!v) return 0; const f = Math.max(0, t * 15), i = Math.min(v.length - 1, Math.floor(f)), j = Math.min(v.length - 1, i + 1);
  return v[i] + (v[j] - v[i]) * (f - i);
}
