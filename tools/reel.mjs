// node tools/reel.mjs "<query>" out.webm "<script>"   script like shot.mjs: w<ms> k<Code> d<Code> u<Code> e<js>
// records the whole script with page.screencast
import puppeteer from 'puppeteer-core';
const [, , q, out, script] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5300/' + q, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await new Promise(r => setTimeout(r, 1200));
let rec = null;
for (const st of script.split(';')) {
  const c = st[0], a = st.slice(1);
  if (c === 'R') rec = await page.screencast({ path: out });
  else if (c === 'w') await new Promise(r => setTimeout(r, +a));
  else if (c === 'k') { await page.keyboard.down(a); await new Promise(r => setTimeout(r, 60)); await page.keyboard.up(a); }
  else if (c === 'd') await page.keyboard.down(a);
  else if (c === 'u') await page.keyboard.up(a);
  else if (c === 'e') { const v = await page.evaluate(a).catch(e => 'ERR ' + e.message); if (v !== undefined) console.log('eval:', JSON.stringify(v)); }
}
if (rec) await rec.stop();
await browser.close();
