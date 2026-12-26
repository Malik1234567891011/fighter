#!/bin/zsh
# tools/bossclips.sh <prefix> [clips to analyze...] : dump the prefix's AI fbx takes, mirror walk_r -> walk_l, delete the fbx, retarget all, print strike peaks
cd ~/ninthbell; p=$1; shift
N=$(ls assets_src/aimotion/fbx | grep "^${p}_" | sed 's/.fbx//' | tr '\n' ' ')
[ -n "$N" ] && /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/mx_dump.py -- assets_src/aimotion/fbx assets_src/mixamo/dump ${=N} 2>&1 | grep -c DUMPED
[ -f assets_src/mixamo/dump/${p}_walk_r.json ] && python3 tools/mirror_dump.py assets_src/mixamo/dump/${p}_walk_r.json assets_src/mixamo/dump/${p}_walk_l.json ${p}_walk_l >/dev/null
for n in ${=N}; do rm -f assets_src/aimotion/fbx/$n.fbx; done
node tools/retarget.mjs public/assets/chars/hv_ashe.glb assets_src/mixamo/dump public/assets/anim/all 2>&1 | tail -1
[ $# -gt 0 ] && for B in hand_r hand_l foot_r foot_l; do echo "== $B"; BONE=$B node tools/analyze.mjs all "$@" 2>&1 | grep peaks | sed 's/^/  /'; done
