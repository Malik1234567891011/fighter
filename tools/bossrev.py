# boss animation review: python3 tools/bossrev.py <boss> <move|idle|walk> [every] [frames] [side|front]
# player parked far away, HUD hidden, boss forced to play one move from a fixed side camera; tiles a contact sheet.
import subprocess, sys, os, glob, base64
S = '/private/tmp/claude-501/s/411691651236/scratchpad'
boss, mv = sys.argv[1], sys.argv[2]
every = int(sys.argv[3]) if len(sys.argv) > 3 else 3
n = int(sys.argv[4]) if len(sys.argv) > 4 else 90
view = sys.argv[5] if len(sys.argv) > 5 else 'side'
out = f'{S}/br_{boss}_{mv}_{view}'
subprocess.run(['rm', '-rf', out])
cam = '[3.4,1.5,0.2,0,1.15,0.2]' if view == 'side' else '[0.5,1.5,3.6,0,1.15,0]'
setup = ("const g=__game,b=g.boss,p=g.player;b.allow=[];b.pos.set(0,0,0);b.yaw=0;b.prevYaw=0;b.prevPos.copy(b.pos);p.pos.set(0,0,40);p.prevPos.copy(p.pos);"
         "document.getElementById('hud').style.display='none';document.querySelectorAll('.tut,#tut,.lesson').forEach(e=>e.style.display='none');"
         f"window.__cam={cam};window.__fake={{pos:{{x:0,y:0,z:3,clone(){{return new p.pos.constructor(0,0,3)}}}}}};1")
go = {"idle": "1", "walk": "b.vel&&1"}.get(mv, f"(__game.boss.begin(['{mv}'],{{pos:new __game.player.pos.constructor(0,0,3),hp:1}}),1)")
pin = "(()=>{const b=__game.boss;b.pos.x=0;b.pos.z=0;b.yaw=0;b.prevYaw=0;b.prevPos.copy(b.pos);return 1})()" if mv != 'walk' else "1"
steps = f"W1200;eeval(atob('{base64.b64encode(setup.encode()).decode()}'));w20;eeval(atob('{base64.b64encode(go.encode()).decode()}'))"
for i in range(n): steps += f";w1;eeval(atob('{base64.b64encode(pin.encode()).decode()}'))"
subprocess.run(['node', 'tools/cap.mjs', f'?boss={boss}&hero=hound&autostart=1&god=1&passive=1', out, steps, '960x540'], cwd=os.path.expanduser('~/ninthbell'), stdout=subprocess.DEVNULL)
fs = sorted(glob.glob(out + '/f*.jpg'))[22::every]
cols = 10; rows = []
for r in range(0, len(fs), cols):
    sub = fs[r:r + cols]
    while len(sub) < cols: sub.append(sub[-1])
    o = f'{out}_r{r}.jpg'
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + sum([['-i', f] for f in sub], []) + ['-filter_complex', ''.join(f'[{k}]crop=420:520:270:10,scale=162:200[a{k}];' for k in range(cols)) + ''.join(f'[a{k}]' for k in range(cols)) + f'hstack={cols}', o])
    rows.append(o)
rows = rows[:6]
subprocess.run(['ffmpeg', '-v', 'error', '-y'] + sum([['-i', r] for r in rows], []) + ['-filter_complex', (''.join(f'[{i}]' for i in range(len(rows))) + f'vstack={len(rows)}') if len(rows) > 1 else 'null', f'{out}.jpg'])
for r in rows: os.remove(r)
print(f'{out}.jpg', len(fs))
