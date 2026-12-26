#!/bin/zsh
# tools/heroqa.sh <heroId> <outdir> : select-screen shot + fight contact sheet (idle, run, light string, heavy, charge, technique) from a side camera
id=$1; out=$2; mkdir -p $out
H="document.querySelector('#sel .ghost').style.display='none',document.querySelectorAll('#sel .info,#sel .side').forEach(n=>n.style.visibility='hidden')"
node tools/selshot.mjs $out/sel "W5000;e__sel.select(__sel.list.findIndex(s=>s.id==='$id'),true);W2500;e$H;ssel" >/dev/null 2>&1
HUD="document.head.insertAdjacentHTML('beforeend','<style>#hud,.tut,#title{display:none!important}</style>')"
CR="e__camRel=[1.3,1.45,3.8,1.0];"; [ "$CAM" = game ] && CR=""   # CAM=game: the real over-the-shoulder gameplay camera
node tools/cap.mjs "?hero=$id&boss=warden&passive=1" $out/f "e$HUD;${CR}W1500;w20;dKeyW;w24;uKeyW;w30;kKeyJ;w14;kKeyJ;w14;kKeyJ;w14;kKeyJ;w40;kKeyL;w45;dKeyL;w50;uKeyL;w40;kKeyI;w60" >/dev/null 2>&1
python3 - "$out" <<'PY'
import sys, glob
from PIL import Image
o = sys.argv[1]; fr = sorted(glob.glob(o + '/f/*.png') + glob.glob(o + '/f/*.jpg'))
pick = [fr[min(len(fr) - 1, int(i * (len(fr) - 1) / 15))] for i in range(16)] if fr else []
sheet = Image.new('RGB', (4 * 400 + 600, 4 * 300), (0, 0, 0))
for i, f in enumerate(pick): sheet.paste(Image.open(f).convert('RGB').crop((240, 0, 1040, 600)).resize((400, 300)), ((i % 4) * 400, (i // 4) * 300))
s = Image.open(o + '/sel/sel.jpg').convert('RGB').crop((450, 0, 1150, 900)).resize((600, 771)); sheet.paste(s, (1600, 0))
sheet.save(o + '/qa.jpg', quality=88); print(o + '/qa.jpg', len(fr), 'frames')
PY
