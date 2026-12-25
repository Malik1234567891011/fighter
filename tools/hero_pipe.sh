#!/bin/zsh
# tools/hero_pipe.sh <id> : assets_src/tripo/<id>_rig.glb -> finger weights -> optimised public/assets/chars/<id>.glb (raw Tripo GLB deleted)
set -e
id=$1; S=/private/tmp/claude-501/s/411691651236/scratchpad; B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --python tools/finger_weights.py -- assets_src/tripo/${id}_rig.glb $S/${id}_fing.glb 2>&1 | grep -E "reweighted|EXPORTED|Error" || true
(cd ~/riftborn && node tools/opt.mjs $S/${id}_fing.glb ~/ninthbell/public/assets/chars/${id}.glb 2048 "normal|_rm" 1024 | tail -1)
rm -f $S/${id}_fing.glb assets_src/tripo/${id}_raw.glb
ls -la public/assets/chars/${id}.glb
