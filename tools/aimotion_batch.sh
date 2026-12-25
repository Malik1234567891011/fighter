#!/bin/zsh
# usage: tools/aimotion_batch.sh assets_src/aimotion/batch1.json [seed]
cd ~/ninthbell
B=$1; SEED=${2:-}
for n in $(python3 -c "import json,sys;print(' '.join(json.load(open('$B'))))"); do
  [ -f assets_src/mixamo/dump/$n.json ] && continue
  body=$(python3 -c "import json;d=json.load(open('$B'))['$n'];b={'prompt':d[0],'duration':d[1],'output_format':'fbx'}
s='$SEED'
if s: b['seed']=int(s)
print(json.dumps(b))")
  python3 tools/fal.py fal-ai/hunyuan-motion "$body" /private/tmp/claude-501/s/411691651236/scratchpad/hm_$n > /dev/null 2>&1
  f=$(ls /private/tmp/claude-501/s/411691651236/scratchpad/hm_${n}_fbx_file_*.fbx 2>/dev/null | head -1)
  [ -n "$f" ] && mv "$f" assets_src/aimotion/fbx/$n.fbx && echo "ok $n" || echo "FAIL $n"
done
