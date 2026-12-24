// node tools/botrun.mjs <skill> <seconds> [fast]  -> fight results from the in-page bot
import puppeteer from 'puppeteer-core';
const [, , skill = "good", secs = "60", fast = "4", extra = ""] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio'], userDataDir: '/private/tmp/claude-501/s/411691651236/scratchpad/chrome_nb' });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://127.0.0.1:5300/?bot=${skill}&fast=${fast}${extra}`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await new Promise(r => setTimeout(r, +secs * 1000));
const res = await page.evaluate(() => ({ tally: window.__game.tally, results: window.__game.results, simT: window.__game.eng.simTime, fps: window.__game.eng.fps }));
const r = res.results, wins = r.filter(x => x.win).length;
const avg = k => (r.reduce((a, x) => a + x[k], 0) / Math.max(1, r.length)).toFixed(2);
console.log(`${skill}: ${r.length} fights, ${wins} wins (${(100 * wins / Math.max(1, r.length)).toFixed(0)}%), sim ${res.simT.toFixed(0)}s fps ${res.fps.toFixed(0)}`);
console.log(`  avg time ${avg('t')}s  bossHp left ${avg('bossHp')}  deflects ${avg('deflects')}  perfect ${avg('perfect')}  blocks ${avg('blocks')}  taken ${avg('taken')}  hits ${avg('hits')}`);
console.log('  ' + r.slice(0, 8).map(x => `${x.win ? 'W' : 'L'}${x.t}s/b${x.bossHp}/ph${x.phase}`).join(' '));
console.log('  tally', JSON.stringify(res.tally));
await browser.close();
