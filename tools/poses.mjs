// node tools/poses.mjs <hero> <out.jpg> "<id:t,t,t;id:t,t>" [cam r,u,f,lookY]
// freezes the game and renders exact swing poses into one contact sheet (one row per swing)
import puppeteer from 'puppeteer-core';
import { execSync } from 'child_process';
const [, , hero, out, spec, cam = '1.7,1.45,2.6,1.1'] = process.argv;
const S = '/private/tmp/claude-501/s/411691651236/scratchpad/poses_tmp';
execSync(`rm -rf ${S} && mkdir -p ${S}`);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: 900, height: 900 });
await page.goto(`http://127.0.0.1:5300/?boss=warden&hero=${hero}&autostart=1&god=1`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await new Promise(r => setTimeout(r, 2500));
await page.evaluate(`__game.boss.allow=[];__game.boss.hpFloor=1e9;document.getElementById('hud').style.opacity=0;window.__camRel=[${cam}];`);
await new Promise(r => setTimeout(r, 600));
await page.evaluate('__game.eng.timeScale=0');
const rows = []; const W = Math.max(2, ...spec.split(';').map(r => r.split(':')[1].split(',').length));
for (const row of spec.split(';')) {
  const [id, ts] = row.split(':'); const files = [];
  for (const t of ts.split(',')) {
    await page.evaluate(`window.__rigOv={id:'${id}',t:${t}};`);
    await new Promise(r => setTimeout(r, 160));
    const f = `${S}/${id}_${t}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 85, clip: { x: 150, y: 40, width: 600, height: 820 } }); files.push(f);
  }
  while (files.length < W) files.push(files[files.length - 1]);
  const r = `${S}/row_${id}_${rows.length}.jpg`;
  execSync(`ffmpeg -y -loglevel error ${files.map(f => `-i ${f}`).join(' ')} -filter_complex "${files.map((_, i) => `[${i}]scale=260:-1[v${i}]`).join(';')};${files.map((_, i) => `[v${i}]`).join('')}hstack=${files.length}" ${r}`);
  rows.push(r);
}
execSync(`ffmpeg -y -loglevel error ${rows.map(f => `-i ${f}`).join(' ')} -filter_complex "${rows.length > 1 ? rows.map((_, i) => `[${i}]`).join('') + `vstack=${rows.length}` : 'null'}" ${out}`);
await browser.close();
console.log('ok', out);
