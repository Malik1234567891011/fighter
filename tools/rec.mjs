// node tools/rec.mjs "<query>" out.webm seconds [w h]
import puppeteer from 'puppeteer-core';
const [, , q, out, secs = '12', w = '1280', h = '720'] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: +w, height: +h });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5300/' + q, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await new Promise(r => setTimeout(r, 1500));
const rec = await page.screencast({ path: out });
await new Promise(r => setTimeout(r, +secs * 1000));
await rec.stop();
console.log(JSON.stringify(await page.evaluate(() => ({ fps: window.__game.eng.fps, tally: window.__game.tally, res: window.__game.results }))));
await browser.close();
