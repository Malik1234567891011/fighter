// node tools/yawtable.mjs : chest (spine_03) facing curve for every clip in the 'all' pack -> public/assets/anim/yaw.json
// rerun after retargeting new clips. Values are radians of turn about +y relative to the model's forward, sampled at 15 fps.
import puppeteer from 'puppeteer-core'; import fs from 'fs';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 200, height: 200 });
await p.goto('http://127.0.0.1:5300/?view=anim&pack=all&clip=gs_idle', { waitUntil: 'load' }); await p.waitForFunction('window.__ready === true', { timeout: 60000 });
const out = await p.evaluate(() => { const h = window.__hero, res = {};
  for (const [name, a] of h.actions) { h.mixer.stopAllAction(); a.play(); const d = a.getClip().duration, n = Math.max(2, Math.ceil(d * 15) + 1), v = [];
    let prev = 0; for (let i = 0; i < n; i++) { a.time = Math.min(d, i / 15); h.mixer.update(0); h.root.updateMatrixWorld(true);
      const m = h.bones.get('spine_03').matrixWorld.elements; let y = Math.atan2(-m[2], m[0]);
      while (y - prev > Math.PI) y -= Math.PI * 2; while (y - prev < -Math.PI) y += Math.PI * 2; prev = y; v.push(+y.toFixed(3)); }
    res[name] = v; a.stop(); }
  return res; });
fs.writeFileSync('public/assets/anim/yaw.json', JSON.stringify(out)); console.log(Object.keys(out).length, 'clips'); await b.close();
