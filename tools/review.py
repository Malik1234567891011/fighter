# node-free wrapper: capture an action with tools/cap.mjs and tile it into a contact sheet.
# python3 tools/review.py <name> "<cap script>" [query] [cam] [every] [crop]
import subprocess, sys, os, glob
S = '/private/tmp/claude-501/s/411691651236/scratchpad'
name, script = sys.argv[1], sys.argv[2]
q = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] else '?boss=ferryman&hero=hound&autostart=1&god=1'
cam = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] else '1.8,1.3,2.4,1.0'
every = int(sys.argv[5]) if len(sys.argv) > 5 else 2
crop = sys.argv[6] if len(sys.argv) > 6 else '440:500:260:20'
out = f'{S}/rv_{name}'
pre = f"e__game.boss.allow=[];e__game.boss.pos.set(0,0,-9);edocument.getElementById('hud').style.display='none';ewindow.__camRel=[{cam}];W300;w4;"
subprocess.run(['node', 'tools/cap.mjs', q, out, pre + script, '960x540'], cwd=os.path.expanduser('~/ninthbell'), stdout=subprocess.DEVNULL)
fs = sorted(glob.glob(out + '/f*.jpg'))[4::every]
cols = 10; rows = []
for r in range(0, len(fs), cols):
    sub = fs[r:r + cols]
    while len(sub) < cols: sub.append(sub[-1])
    o = f'{out}_r{r}.jpg'
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + sum([['-i', f] for f in sub], []) + ['-filter_complex', ''.join(f'[{k}]crop={crop},scale=176:200[a{k}];' for k in range(cols)) + ''.join(f'[a{k}]' for k in range(cols)) + f'hstack={cols}', o])
    rows.append(o)
rows = rows[:6]
subprocess.run(['ffmpeg', '-v', 'error', '-y'] + sum([['-i', r] for r in rows], []) + ['-filter_complex', ''.join(f'[{i}]' for i in range(len(rows))) + f'vstack={len(rows)}' if len(rows) > 1 else 'null', f'{S}/rv_{name}.jpg'])
for r in rows: os.remove(r)
print(f'{S}/rv_{name}.jpg', len(fs), 'frames shown')
