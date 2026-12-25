import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal'] });
const p = await b.newPage(); await p.goto('http://127.0.0.1:5300/?view=anim&pack=all&clip=bd_idle2&hero=boundless', { waitUntil: 'load' }); await p.waitForFunction('window.__ready === true', { timeout: 60000 });
console.log(await p.evaluate(() => { const h = window.__hero; const T = h.root.position.constructor; h.root.updateMatrixWorld(true); let out = [];
  h.model.traverse(o => { if (!o.isSkinnedMesh || !o.name) return; const sk = o.skeleton; sk.update(); const names = sk.bones.map(b => b.name); const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex;
    const H = h.bones.get('hand_r').getWorldPosition(new T()); const hist = {}; let n = 0;
    for (let v = 0; v < pos.count; v++) { const P = o.getVertexPosition(v, new T()); o.localToWorld(P); if (P.distanceTo(H) > 0.12) continue; n++; const sw = o.geometry.attributes.skinWeight; let best = 0, bn = '';
      for (let k = 0; k < 4; k++) if (sw.getComponent(v, k) > best) { best = sw.getComponent(v, k); bn = names[si.getComponent(v, k)]; } hist[bn] = (hist[bn] || 0) + 1; }
    out.push('near hand_r ' + n + ' ' + JSON.stringify(hist)); out.push('parent of index_01_r: ' + (h.bones.get('index_01_r')?.parent?.name)); out.push('mesh scale ' + o.getWorldScale(new T()).toArray()); }); return out.join('\n'); }));
await b.close();
