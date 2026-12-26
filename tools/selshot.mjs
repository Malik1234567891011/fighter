// node tools/selshot.mjs outdir "<steps>" [WxH] : real-time screenshots of the fighter select. steps: s<name> shot, W<ms> wait, k<Code> tap, e<js>, m<x>,<y> mouse move
import puppeteer from 'puppeteer-core';
import { execSync } from 'child_process';
const [, , out, script, size = '1600x900'] = process.argv; const [VW, VH] = size.split('x').map(Number);
execSync(`mkdir -p ${out}`);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: VW, height: VH });
p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.text().slice(0, 200)); });
await p.goto('http://127.0.0.1:5300/' + (process.env.Q ?? ''), { waitUntil: 'load' }); await p.waitForFunction('window.__sel', { timeout: 90000 });
for (const st of script.split(';')) { const c = st[0], a = st.slice(1);
  if (c === 's') await p.screenshot({ path: `${out}/${a}.jpg`, type: 'jpeg', quality: 90 });
  else if (c === 'W') await new Promise(r => setTimeout(r, +a));
  else if (c === 'k') { await p.keyboard.down(a); await p.keyboard.up(a); }
  else if (c === 'm') { const [x, y] = a.split(',').map(Number); await p.mouse.move(x, y); }
  else if (c === 'e') console.log('eval:', JSON.stringify(await p.evaluate(a).catch(e => 'ERR ' + e.message))); }
await b.close();
