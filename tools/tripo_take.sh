#!/bin/zsh
# tools/tripo_take.sh <id> : newest rigged GLB in ~/Downloads -> assets_src/tripo/raw/<id>_trig.glb
id=$1; R=~/ninthbell/assets_src/tripo/raw
for i in 1 2 3 4 5 6 7 8 9 10; do f=$(find ~/Downloads -maxdepth 1 -mmin -2 -type f -name "*.glb" | head -1); [ -n "$f" ] && break; sleep 3; done
[ -z "$f" ] && { echo "no download"; exit 1; }
mv "$f" $R/${id}_trig.glb && rm -f $R/${id}_50k.glb && ls -la $R/${id}_trig.glb
