// node tools/shot.mjs "<query>" out_prefix "<script>"  script: ";"-separated steps: w<ms> | k<Code> (tap) | d<Code> (down) | u<Code> (up) | s<name> (screenshot) | e<js>
import puppeteer from 'puppeteer-core';
import require_fs from 'fs';
const [, , q, out, script = 'w2500;s0'] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio', '--autoplay-policy=no-user-gesture-required'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const logs = []; page.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); }); page.on('pageerror', e => logs.push('pageerror: ' + e.message));
await page.goto('http://127.0.0.1:5300/' + q, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 }).catch(() => logs.push('NOT READY'));
for (const st of script.split(';')) {
  const c = st[0], a = st.slice(1);
  if (c === 'w') await new Promise(r => setTimeout(r, +a));
  else if (c === 'k') { await page.keyboard.down(a); await new Promise(r => setTimeout(r, 60)); await page.keyboard.up(a); }
  else if (c === 'd') await page.keyboard.down(a);
  else if (c === 'u') await page.keyboard.up(a);
  else if (c === 's') await page.screenshot({ path: `${out}_${a}.jpg`, type: 'jpeg', quality: 82 });
  else if (c === 'f') console.log('evalf:', JSON.stringify(await page.evaluate(require_fs.readFileSync(a, 'utf8')).catch(e => 'ERR ' + e.message)));
  else if (c === 'e') console.log('eval:', JSON.stringify(await page.evaluate(a).catch(e => 'ERR ' + e.message)));
}
console.log(logs.slice(0, 15).join('\n'));
await browser.close();
