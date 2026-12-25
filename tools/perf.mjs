// node tools/perf.mjs "<query>" : average frame ms over 4 s of real-time rendering
import puppeteer from 'puppeteer-core';
const q = process.argv[2] ?? '';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--mute-audio', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
await p.goto(`http://127.0.0.1:5300/${q}`, { waitUntil: 'load' }); await p.waitForFunction('window.__ready === true', { timeout: 90000 }); await new Promise(r => setTimeout(r, 2500));
const r = await p.evaluate(() => new Promise(res => { const ts = []; let last = performance.now(); const f = (t) => { ts.push(t - last); last = t; if (ts.length < 240) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); res({ avg: ts.reduce((a, b) => a + b, 0) / ts.length, p95: ts[Math.floor(ts.length * 0.95)] }); } }; requestAnimationFrame(f); }));
console.log(q, JSON.stringify(r)); await b.close();
