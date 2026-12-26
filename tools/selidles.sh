#!/bin/zsh
# tools/selidles.sh <heroId> <outdir> clip1 clip2 ... : select-screen shot of the hero in each idle clip -> <outdir>/grid.jpg
id=$1; out=$2; shift 2; rm -rf $out; mkdir -p $out
H="document.querySelector('#sel .ghost').style.display='none',document.querySelectorAll('#sel .info,#sel .side').forEach(n=>n.style.visibility='hidden')"
steps="W5000;ewindow.__noRest=1;e__sel.select(__sel.list.findIndex(s=>s.id==='$id'),true);W2000;e$H"
for c in "$@"; do steps="$steps;e(()=>{const v=__sel.shown.get('$id'),a=v.hero.actions.get('$c')
v.idle.stop(),a.reset().play(),v.idle=a})();W1600;s$c"; done
node tools/selshot.mjs $out "$steps" 2>&1 | grep -i err | head -3
python3 - $out "$@" <<'PY'
import sys
from PIL import Image
o, cs = sys.argv[1], sys.argv[2:]; n = len(cs); cols = min(n, 4); rows = (n + cols - 1) // cols
g = Image.new('RGB', (cols * 380, rows * 530))
for i, c in enumerate(cs): g.paste(Image.open(f'{o}/{c}.jpg').crop((450, 30, 1150, 960)).resize((380, 505)), ((i % cols) * 380, (i // cols) * 530))
g.save(f'{o}/grid.jpg', quality=88)
PY
