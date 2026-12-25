// Print hand-speed curves for clips: node tools/analyze.mjs pack clip1 clip2 ...
import puppeteer from 'puppeteer-core';
const [, , pack, ...clips] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: 200, height: 200 });
await page.goto(`http://127.0.0.1:5300/?view=anim&pack=${pack}&clip=${clips[0]}`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 60000 });
for (const c of clips) {
  const r = await page.evaluate((c, b) => window.__analyze(c, b), c, process.env.BONE || 'hand_r');
  // speed per 2 frames, as a compact sparkline with peaks marked
  const sp = r.rows.map(x => x[1]);
  const peaks = []; for (let i = 2; i < sp.length - 2; i++) if (sp[i] > 3.5 && sp[i] >= sp[i - 1] && sp[i] >= sp[i + 1] && sp[i] >= sp[i - 2] && sp[i] >= sp[i + 2]) peaks.push(`${r.rows[i][0]}s:${sp[i]}`);
  const bars = ' .:-=+*#%@';
  const line = sp.map(v => bars[Math.min(9, Math.floor(v / 1.2))]).join('');
  console.log(`${c} (${(r.frames / r.fps).toFixed(2)}s) peaks ${peaks.join(' ')}\n  ${line}`);
}
await browser.close();
