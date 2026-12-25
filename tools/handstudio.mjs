// node tools/handstudio.mjs out.jpg '<json list of regrip configs>' [query]  -> grid: rows = configs, cols = 4 camera angles around the right hand
import puppeteer from 'puppeteer-core';
import { execSync } from 'child_process';
const [, , out, cfgs, q = '?boss=ferryman&hero=hound&autostart=1&god=1'] = process.argv;
const S = '/private/tmp/claude-501/s/411691651236/scratchpad/hs'; execSync(`rm -rf ${S} && mkdir -p ${S}`);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: 600, height: 600 });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5300/' + q, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await new Promise(r => setTimeout(r, 2500));
await page.evaluate(`__game.boss.allow=[]; __game.boss.pos.set(0,0,-9); document.getElementById('hud').style.display='none'; __stepFrame(30)`);
const cams = [[0.45, 0.08, 0.25], [-0.15, 0.1, 0.5], [0.25, 0.1, -0.45], [0.1, 0.5, 0.1]];
const list = JSON.parse(cfgs); const rows = [];
for (let i = 0; i < list.length; i++) {
  await page.evaluate(c => window.__regrip(c), list[i]);
  const cols = [];
  for (let j = 0; j < cams.length; j++) {
    await page.evaluate(c => { window.__camBone = ['middle_01_r', ...c]; __stepFrame(2); }, cams[j]);
    const f = `${S}/c${i}_${j}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 85 }); cols.push(f);
  }
  const r = `${S}/r${i}.jpg`; execSync(`ffmpeg -v error -y ${cols.map(c => '-i ' + c).join(' ')} -filter_complex "${cols.map((_, k) => `[${k}]scale=280:280[a${k}];`).join('')}${cols.map((_, k) => `[a${k}]`).join('')}hstack=${cols.length}" ${r}`); rows.push(r);
}
execSync(`ffmpeg -v error -y ${rows.map(c => '-i ' + c).join(' ')} -filter_complex "${rows.map((_, k) => `[${k}]`).join('')}vstack=${rows.length}" ${out}`);
await browser.close(); console.log('ok', out);
