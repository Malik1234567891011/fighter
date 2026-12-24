// frame-exact 60fps capture of what the player sees.
// node tools/cap.mjs "<query>" outdir "<script>"   steps: w<frames> (advance+capture n frames), d<Code>/u<Code> key down/up, k<Code> tap, e<js>, W<ms> real wait (no capture)
import puppeteer from 'puppeteer-core';
import { execSync } from 'child_process';
const [, , q, out, script, size = '1280x720'] = process.argv;
const [VW, VH] = size.split('x').map(Number);
execSync(`rm -rf ${out} && mkdir -p ${out}`);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: VW, height: VH });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5300/' + q, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await new Promise(r => setTimeout(r, 1500));
let n = 0;
for (const st of script.split(';')) {
  const c = st[0], a = st.slice(1);
  if (c === 'w') for (let i = 0; i < +a; i++) { await page.evaluate('__stepFrame(1)'); await page.screenshot({ path: `${out}/f${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 }); }
  else if (c === 'W') await new Promise(r => setTimeout(r, +a));
  else if (c === 'k') { await page.keyboard.down(a); await page.evaluate('__stepFrame(2)'); await page.keyboard.up(a); }
  else if (c === 'd') await page.keyboard.down(a);
  else if (c === 'u') await page.keyboard.up(a);
  else if (c === 'e') { const v = await page.evaluate(a).catch(e => 'ERR ' + e.message); if (v !== undefined) console.log('eval:', JSON.stringify(v)); }
}
await browser.close();
execSync(`ffmpeg -v error -y -framerate 60 -i ${out}/f%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 20 ${out}.mp4`);
console.log('frames', n, out + '.mp4');
