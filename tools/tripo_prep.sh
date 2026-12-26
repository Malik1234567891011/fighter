#!/bin/zsh
# tools/tripo_prep.sh <id> : newest Tripo GLB in ~/Downloads (<2 min old) -> assets_src/tripo/raw/<id>_tripo.glb, plus a 50k-face JPEG-texture copy <id>_50k.glb for Tripo's auto-rig upload (<10 MB)
id=$1; R=~/ninthbell/assets_src/tripo/raw; mkdir -p $R
for i in 1 2 3 4 5 6 7 8 9 10; do f=$(find ~/Downloads -maxdepth 1 -mmin -2 -type f -name "*.glb" ! -name "*.crdownload" | head -1); [ -n "$f" ] && break; sleep 3; done
[ -z "$f" ] && { echo "no download"; exit 1; }
mv "$f" $R/${id}_tripo.glb
/Applications/Blender.app/Contents/MacOS/Blender -b --python ~/ninthbell/tools/decimate.py -- $R/${id}_tripo.glb $R/${id}_50k.glb 50000 2>&1 | grep -E "faces|Error"
ls -la $R/${id}_50k.glb
