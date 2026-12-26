/** DOM HUD. Restrained: thin bars, serif names, short judgement words that fade fast. */
const CSS = `
#hud{position:fixed;inset:0;pointer-events:none;font-family:'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif;color:#efe6d8;user-select:none}
#hud .boss{position:absolute;top:34px;left:50%;transform:translateX(-50%);width:min(760px,64vw);text-align:center;transition:opacity .4s}
#hud .bname{font-size:21px;letter-spacing:.27em;text-indent:.27em;text-shadow:0 2px 10px #000}
#hud .btitle{font-size:13px;letter-spacing:.18em;text-indent:.18em;color:#b8a990;margin:3px 0 9px;font-style:italic;transition:opacity 1.2s,height 1.2s;height:16px}
#hud .btitle.gone{opacity:0}
#hud .bar{position:relative;height:6px;background:rgba(10,8,8,.7);box-shadow:0 0 0 1px rgba(255,235,210,.14),0 4px 18px rgba(0,0,0,.6);overflow:hidden}
#hud .fill{position:absolute;inset:0;transform-origin:left;background:linear-gradient(90deg,#8f1d1d,#d23a2a)}
#hud .chip{position:absolute;inset:0;transform-origin:left;background:#f3d9b0;opacity:.75}
#hud .posture{position:relative;height:6px;margin:7px auto 0;width:52%;background:rgba(255,150,70,.08);box-shadow:0 0 0 1px rgba(255,170,90,.18)}
#hud .pfill{position:absolute;top:0;bottom:0;left:50%;width:100%;transform:translateX(-50%) scaleX(0);background:linear-gradient(90deg,#ff7a2e,#ffd9a0 50%,#ff7a2e);box-shadow:0 0 12px #ff8a3a}
#hud .posture.full .pfill{background:#fff;box-shadow:0 0 22px #fff,0 0 40px #ffb46a}
#hud .me{position:absolute;left:44px;bottom:42px;width:330px}
#hud .me .bar{height:7px}
#hud .me .fill{background:linear-gradient(90deg,#9b2a1f,#e0573a)}
#hud .focus{position:relative;height:4px;margin-top:7px;background:rgba(10,8,8,.7);box-shadow:0 0 0 1px rgba(255,235,210,.12)}
#hud .ffill{position:absolute;inset:0;transform-origin:left;background:linear-gradient(90deg,#c86a1a,#ffc070)}
#hud .tick{position:absolute;top:-2px;bottom:-2px;width:1px;background:rgba(255,240,220,.55)}
#hud .label{font-size:13px;letter-spacing:.2em;color:#c8b89c;margin-bottom:6px}
#hud .judge{position:absolute;left:50%;top:24%;transform:translate(-50%,-50%);font-size:26px;letter-spacing:.32em;text-indent:.32em;opacity:0;text-shadow:0 0 18px rgba(255,170,90,.8),0 2px 6px #000;white-space:nowrap}
#hud .judge.show{animation:jd .7s ease-out forwards}
@keyframes jd{0%{opacity:0;transform:translate(-50%,-40%) scale(1.25)}12%{opacity:1;transform:translate(-50%,-50%) scale(1)}70%{opacity:1}100%{opacity:0;transform:translate(-50%,-56%) scale(.98)}}
#hud .prompt{position:absolute;left:50%;top:66%;transform:translateX(-50%);font-size:15px;letter-spacing:.4em;text-indent:.4em;opacity:0;transition:opacity .12s;text-shadow:0 0 14px #ff8a3a}
#hud .prompt b{display:inline-block;border:1px solid rgba(255,230,200,.7);padding:2px 8px;margin-left:10px;font-family:ui-monospace,Menlo,monospace;font-size:13px;letter-spacing:0;text-indent:0}
#hud .tut{position:absolute;left:0;top:30%;width:400px;padding:22px 30px 22px 44px;background:linear-gradient(90deg,rgba(6,5,6,.72),rgba(6,5,6,.5) 70%,rgba(6,5,6,0));opacity:0;transform:translateX(-12px);transition:opacity .35s,transform .35s}
#hud .tut.on{opacity:1;transform:none}
#hud .tut .tn{font-size:10px;letter-spacing:.4em;color:#9c8c72;margin-bottom:8px}
#hud .tut .tt{font-size:22px;letter-spacing:.34em;margin-bottom:12px;text-shadow:0 0 18px rgba(255,150,70,.5)}
#hud .tut .tb{font-size:15px;line-height:1.6;color:#e2d7c4;letter-spacing:.02em;text-shadow:0 1px 4px #000}
#hud .tut .tb b{font-family:ui-monospace,Menlo,monospace;font-weight:500;color:#fff;border:1px solid rgba(255,230,200,.55);padding:0 6px;border-radius:2px;font-size:13px}
#hud .tut .tb i{color:#b9a98c}
#hud .tut .tb .w{color:#fff;text-shadow:0 0 10px #fff}
#hud .tut .tb .r{color:#ff5a4a;text-shadow:0 0 10px #ff2020}
#hud .tut .tb .f{color:#ffc070}
#hud .tut .tp{margin-top:14px;font:13px ui-monospace,Menlo,monospace;color:#ffcf9a;letter-spacing:.2em}
#hud .tut.done .tt{color:#bfe8c8;transition:color .2s}
#hud .call{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);text-align:center;opacity:0;transition:opacity .08s;padding:40px 90px;background:radial-gradient(ellipse at center,rgba(0,0,0,.55),rgba(0,0,0,0) 70%)}
#hud .call.on{opacity:1;animation:cpulse .5s ease-in-out infinite alternate}
#hud .call .ck{display:inline-block;font:600 40px ui-monospace,Menlo,monospace;color:#fff;border:2px solid #fff;padding:6px 22px;border-radius:4px;box-shadow:0 0 30px rgba(255,255,255,.5);text-shadow:0 0 12px #fff}
#hud .call .cs{margin-top:12px;font-size:16px;letter-spacing:.6em;text-indent:.6em;color:#ffe9cf}
@keyframes cpulse{to{transform:translate(-50%,-50%) scale(1.06)}}
#hud .stats{position:absolute;right:26px;top:22px;font:11px ui-monospace,Menlo,monospace;color:rgba(240,225,200,.45);text-align:right;white-space:pre}
.ov{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;opacity:0;transition:opacity .35s;font-family:'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif;color:#efe6d8;text-align:center}
.ov.on{opacity:1}
.ov h1{font-weight:400;font-size:64px;letter-spacing:.38em;text-indent:.38em;margin:0;text-shadow:0 0 40px rgba(255,140,60,.45)}
.ov h2{font-weight:400;font-size:15px;letter-spacing:.5em;text-indent:.5em;color:#c7b596;margin:14px 0 36px;font-style:italic}
.ov .keys{display:grid;grid-template-columns:auto auto;gap:7px 26px;font-size:14px;letter-spacing:.08em;text-align:left;color:#d9ccb6}
.ov .keys b{font-family:ui-monospace,Menlo,monospace;font-weight:500;color:#fff;font-size:13px;text-align:right}
.ov .go{margin-top:40px;font-size:13px;letter-spacing:.5em;text-indent:.5em;animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{50%{opacity:.35}}
#death{background:radial-gradient(ellipse at center,rgba(40,0,0,.25),rgba(0,0,0,.78))}
#death h1{color:#e6d2c0;font-size:52px}
#win{background:radial-gradient(ellipse at center,rgba(60,30,0,.1),rgba(0,0,0,.6))}
#title{background:radial-gradient(ellipse at 50% 60%,rgba(0,0,0,.2),rgba(0,0,0,.85))}
#pause{background:rgba(0,0,0,.72)}
.marks{display:flex;gap:28px;margin-top:10px}
.mk{width:250px;padding:26px 22px 24px;border:1px solid rgba(255,225,190,.16);background:linear-gradient(180deg,rgba(30,20,16,.78),rgba(10,8,8,.82));transition:transform .18s,border-color .18s,box-shadow .18s;text-align:center}
.mk.sel{transform:translateY(-10px);border-color:rgba(255,200,140,.85);box-shadow:0 0 40px rgba(255,130,50,.25),inset 0 0 30px rgba(255,140,60,.08)}
.mk .glyph{font-size:34px;margin-bottom:12px;color:#ffb878;text-shadow:0 0 18px rgba(255,140,60,.7)}
.mk .mn{font-size:19px;letter-spacing:.2em;margin-bottom:6px}
.mk .mkind{font-size:10px;letter-spacing:.4em;color:#9c8c72;margin-bottom:14px}
.mk .mt{font-size:14px;line-height:1.55;color:#d9ccb6}
.mk .mt em{display:block;margin-top:8px;font-style:normal;color:#ffcf9a;font-size:13px}
#hud .owned{position:absolute;right:30px;bottom:40px;text-align:right;font-size:11px;letter-spacing:.24em;color:#a8977c;line-height:1.9}
.ov .tip{margin-top:22px;font-size:13px;color:#a8977c;font-style:italic;letter-spacing:.06em;max-width:560px}
`;
export class Hud {
  el: HTMLDivElement; private q = (s: string) => this.el.querySelector(s) as HTMLElement;
  private chipV = 1; private lastBossHp = 1;
  private ov: Record<string, HTMLDivElement> = {};
  constructor() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.id = 'hud';
    this.el.innerHTML = `
      <div class="boss"><div class="bname"></div><div class="btitle"></div>
        <div class="bar"><div class="chip"></div><div class="fill"></div></div>
        <div class="posture"><div class="pfill"></div></div></div>
      <div class="me"><div class="label">RYUGA ASHE</div><div class="bar"><div class="chip"></div><div class="fill"></div></div>
        <div class="focus"><div class="ffill"></div><div class="tick" style="left:35%"></div><div class="tick" style="left:70%"></div></div></div>
      <div class="tut"><div class="tn"></div><div class="tt"></div><div class="tb"></div><div class="tp"></div></div>
      <div class="call"><div class="ck"></div><div class="cs"></div></div>
      <div class="owned"></div><div class="judge"></div><div class="prompt">SEVER<b>J</b></div><div class="stats"></div>`;
    document.body.appendChild(this.el);
    const keys = `<div class="keys"><b>W A S D</b><span>move (locked on)</span><b>J</b><span>light cut, chain up to four</span><b>L</b><span>heavy, hold to charge</span>
      <b>K</b><span>tap to deflect, hold to block</span><b>SPACE</b><span>dash (dodge through the strike)</span><b>I</b><span class="techk">Kindling Draw (35 focus)</span>
      <b>SHIFT</b><span>walk</span><b>R</b><span>retry</span><b>ESC</b><span>pause</span></div>`;
    this.ov.title = this.overlay('title', `<h1>NINTH BELL</h1><h2>nine bells hang in the drowned tower</h2>${keys}
      <div class="tip">White glint: deflect it (tap K as it lands). Red glint: cannot be blocked, dash through it.<br>Fill a keeper's posture to break him, then sever.</div>
      <div class="go">PRESS J TO BEGIN</div>`);
    this.ov.death = this.overlay('death', `<h1>THE BELL TOLLS</h1><h2 class="dtip"></h2><div class="go">R  TO FACE THIS BELL AGAIN</div>`);
    this.ov.win = this.overlay('win', `<h1>FIRST BELL</h1><h2>the ferryman is still</h2><div class="wstats tip"></div><div class="go">R  TO FIGHT AGAIN</div>`);
    this.ov.marks = this.overlay('marks', `<h1 style="font-size:38px">CHOOSE A MARK</h1><h2>the bell's echo stays in the blade</h2><div class="marks"></div><div class="go">A / D  TO CHOOSE &nbsp;·&nbsp; J  TO TAKE</div>`);
    this.ov.marks.style.background = 'radial-gradient(ellipse at center,rgba(0,0,0,.45),rgba(0,0,0,.85))';
    this.ov.pause = this.overlay('pause', `<h1 style="font-size:40px">PAUSED</h1><h2>esc to return</h2>${keys}`);
  }
  private overlay(id: string, html: string) { const d = document.createElement('div'); d.className = 'ov'; d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; }
  show(id: 'title' | 'death' | 'win' | 'pause', on: boolean, extra?: string) {
    this.ov[id].classList.toggle('on', on);
    if (extra && id === 'death') (this.ov.death.querySelector('.dtip') as HTMLElement).textContent = extra;
    if (extra && id === 'win') (this.ov.win.querySelector('.wstats') as HTMLElement).innerHTML = extra;
  }
  setHero(name: string, tech?: string) { this.q('.me .label').textContent = name; if (tech) for (const o of Object.values(this.ov)) o.querySelectorAll('.techk').forEach(e => { e.textContent = tech + ' (35 focus)'; }); }
  setHeroPick(html: string) { let el = this.ov.title.querySelector('.hero') as HTMLElement; if (!el) { el = document.createElement('div'); el.className = 'hero'; el.style.cssText = 'margin:26px 0 0;font-size:15px;letter-spacing:.3em;color:#efe6d8'; this.ov.title.insertBefore(el, this.ov.title.querySelector('.go')); } el.innerHTML = html; }
  private titleT = 0;
  setBoss(name: string, title: string) { this.q('.bname').textContent = name; this.q('.btitle').textContent = title; const t = this.q('.btitle'); t.classList.remove('gone'); clearTimeout(this.titleT); this.titleT = window.setTimeout(() => t.classList.add('gone'), 5000); }
  update(dt: number, s: { bossHp: number; posture: number; broken: boolean; hp: number; focus: number; sever: boolean; stats?: string; bossVisible: boolean }) {
    // chip bar lags then drains
    if (s.bossHp < this.lastBossHp) this.chipHold = 0.5; this.lastBossHp = s.bossHp;
    this.chipHold -= dt; if (this.chipHold <= 0) this.chipV += (s.bossHp - this.chipV) * Math.min(1, dt * 5);
    if (this.chipV < s.bossHp) this.chipV = s.bossHp;
    (this.el.querySelector('.boss .fill') as HTMLElement).style.transform = `scaleX(${s.bossHp})`;
    (this.el.querySelector('.boss .chip') as HTMLElement).style.transform = `scaleX(${this.chipV})`;
    this.q('.pfill').style.transform = `translateX(-50%) scaleX(${s.posture})`;
    this.q('.posture').classList.toggle('full', s.broken);
    (this.el.querySelector('.me .fill') as HTMLElement).style.transform = `scaleX(${s.hp})`;
    if (s.hp < this.lastHp) this.meChipHold = 0.45; this.lastHp = s.hp; this.meChipHold -= dt; if (this.meChipHold <= 0) this.meChip += (s.hp - this.meChip) * Math.min(1, dt * 5); if (this.meChip < s.hp) this.meChip = s.hp;
    (this.el.querySelector('.me .chip') as HTMLElement).style.transform = `scaleX(${this.meChip})`;
    this.q('.ffill').style.transform = `scaleX(${s.focus})`;
    this.q('.prompt').style.opacity = s.sever ? '1' : '0';
    this.q('.boss').style.opacity = s.bossVisible ? '1' : '0';
    this.q('.stats').textContent = s.stats ?? '';
  }
  private chipHold = 0; private lastHp = 1; private meChip = 1; private meChipHold = 0;
  judge(text: string, color = '#ffe2bf', small = false) {
    const j = this.q('.judge'); j.style.fontSize = small ? '17px' : ''; j.textContent = text; j.style.color = color; j.classList.remove('show'); void j.offsetWidth; j.classList.add('show');
  }
  tutor(title: string, body: string, progress: string, num: string) {
    const t = this.q('.tut'); t.classList.toggle('on', !!title); t.classList.remove('done');
    if (!title) return;
    this.q('.tut .tt').textContent = title; this.q('.tut .tb').innerHTML = body; this.q('.tut .tp').textContent = progress; this.q('.tut .tn').textContent = 'LESSON  ' + num;
  }
  tutorDone() { this.q('.tut').classList.add('done'); this.q('.tut .tp').textContent = '✓'; }
  callout(key: string, sub: string) { const c = this.q('.call'); c.classList.toggle('on', !!key); if (key) { this.q('.call .ck').textContent = key; this.q('.call .cs').textContent = sub.toUpperCase() + '  NOW'; } }
  setWin(h1: string, h2: string, go: string) { const w = this.ov.win; (w.querySelector('h1') as HTMLElement).textContent = h1; (w.querySelector('h2') as HTMLElement).textContent = h2; (w.querySelector('.go') as HTMLElement).textContent = go; }
  setTitleGo(html: string) { (this.ov.title.querySelector('.go') as HTMLElement).innerHTML = html; }
  showMarks(list: { name: string; kind: string; text: string }[] | null, sel: number) {
    this.ov.marks.classList.toggle('on', !!list); if (!list) return;
    const G: Record<string, string> = { edge: '⟋', step: '≋', stone: '◈', flame: '✦' };
    (this.ov.marks.querySelector('.marks') as HTMLElement).innerHTML = list.map((m, i) =>
      `<div class="mk${i === sel ? ' sel' : ''}"><div class="glyph">${G[m.kind]}</div><div class="mn">${m.name}</div><div class="mkind">${m.kind.toUpperCase()}</div><div class="mt">${m.text}</div></div>`).join('');
  }
  setMarks(ids: string[]) { const c: Record<string, number> = {}; for (const i of ids) c[i] = (c[i] ?? 0) + 1; this.q('.owned').innerHTML = Object.entries(c).map(([k, n]) => k.toUpperCase() + (n > 1 ? ' ×' + n : '')).join('<br>'); }
  resetChips() { this.chipV = 1; this.lastBossHp = 1; this.meChip = 1; this.lastHp = 1; }
}
