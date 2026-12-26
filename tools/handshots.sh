#!/bin/zsh
# tools/handshots.sh <outdir> id... : select screen per hero, full-res close-ups of both hands + forearms -> <outdir>/hands.jpg
out=$1; shift; rm -rf $out; mkdir -p $out
H="document.querySelector('#sel .ghost').style.display='none',document.querySelectorAll('#sel .info,#sel .side').forEach(n=>n.style.visibility='hidden')"
steps="W5000"; for h in "$@"; do steps="$steps;e__sel.select(__sel.list.findIndex(s=>s.id==='$h'),true);W2500;e$H;s$h;e'$h:'+__hands()+':'+(window.__restAng??'')+':'+__grip()"; done
node tools/selshot.mjs $out "$steps" 3200x1800 2>&1 | grep 'eval: "' | sed 's/^eval: //' > $out/pts.txt
python3 - $out "$@" <<'PY'
import sys, json
from PIL import Image
o, ids = sys.argv[1], sys.argv[2:]
pts = {}
for l in open(o + '/pts.txt'):
  l = json.loads(l); k, xy, ang, g = l.split(':', 3); pts[k] = ([int(v) for v in xy.split(',')], ang, json.loads(g).get(k))
g = Image.new('RGB', (len(ids) * 520, 1040), 'black')
for i, h in enumerate(ids):
  im = Image.open(f'{o}/{h}.jpg'); W, Hh = im.size; xy = pts[h][0]
  sx = W / 3200
  for j in range(2):
    x, y = xy[2*j] * sx, xy[2*j+1] * sx; r = 0.05 * W
    g.paste(im.crop((int(x-r), int(y-r), int(x+r), int(y+r))).resize((520, 520)), (i * 520, j * 520))
  print(h, 'rest', pts[h][1], 'grip [y along blade, off-axis]', pts[h][2])
g.save(o + '/hands.jpg', quality=90)
PY
