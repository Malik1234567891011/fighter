// node tools/yaw.mjs clip... : body yaw (deg) of pelvis and spine_03 over each clip, relative to forward (+z)
import puppeteer from 'puppeteer-core';
const clips = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 200, height: 200 });
await p.goto(`http://127.0.0.1:5300/?view=anim&pack=all&clip=${clips[0]}`, { waitUntil: 'load' }); await p.waitForFunction('window.__ready === true', { timeout: 60000 });
for (const c of clips) {
  const r = await p.evaluate(async (c) => { const h = window.__hero; const a = h.actions.get(c); h.mixer.stopAllAction(); a.play(); const d = a.getClip().duration; const out = [];
    const T = h.root.children[0].parent; const V = (o) => { const e = o.matrixWorld.elements; return [e[8], e[10]]; };
    for (let t = 0; t <= d; t += d / 16) { a.time = t; h.mixer.update(0); h.root.updateMatrixWorld(true);
      const yp = (bn) => { const m = h.bones.get(bn).matrixWorld.elements; // bone local axes: use the left-right axis (x) to get facing
        const x = [m[0], m[2]]; return Math.round(Math.atan2(-x[1], x[0]) * 57.3); };
      out.push(`${t.toFixed(2)}:${yp('pelvis')}/${yp('spine_03')}`); } return out.join(' '); }, c);
  console.log(c, r);
}
await b.close();
