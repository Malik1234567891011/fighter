// Render N evenly spaced frames of a clip and tile them: node tools/sheet.mjs "<query>" out.jpg [n=8] [w=420] [h=560]
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'child_process';
import fs from 'fs';
const [, , q, out, n = '8', w = '420', h = '560'] = process.argv;
const dir = '/private/tmp/claude-501/s/411691651236/scratchpad/sheet_' + Date.now(); fs.mkdirSync(dir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: +w, height: +h });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5300/?' + q, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 60000 });
await page.evaluate(() => { window.__paused = true; });
const info = await page.evaluate(() => window.__info);
for (let i = 0; i < +n; i++) {
  const t = info.duration * i / (+n - 1);
  await page.evaluate(t => window.__setT(t), t);
  await page.screenshot({ path: `${dir}/f${String(i).padStart(2, '0')}.png` });
}
await browser.close();
const cols = Math.min(+n, 8);
execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-framerate', '1', '-i', `${dir}/f%02d.png`, '-vf', `tile=${cols}x${Math.ceil(+n / cols)}`, '-frames:v', '1', out]);
fs.rmSync(dir, { recursive: true });
console.log('sheet', out, info.duration.toFixed(2) + 's', info.frames, 'frames');
