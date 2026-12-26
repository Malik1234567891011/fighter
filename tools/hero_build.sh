#!/bin/zsh
# tools/hero_build.sh <id> <height> : assets_src/tripo/raw/<id>_trig.glb (Tripo auto-rig) -> public/assets/chars/<id>.glb (old one kept in assets_src/old_chars)
id=$1; h=$2; S=/private/tmp/claude-501/s/411691651236/scratchpad
mkdir -p assets_src/old_chars; [ -f assets_src/old_chars/$id.glb ] || cp public/assets/chars/$id.glb assets_src/old_chars/ 2>/dev/null
/Applications/Blender.app/Contents/MacOS/Blender -b --python tools/mixamo_rig.py -- assets_src/tripo/raw/${id}_trig.glb $S/${id}_conv.glb --height $h ${@:3} 2>&1 | grep -E "DONE|CLEAN|HIRES|FOURARMS|REPAIRED|UNW|UNMAP|WARNING model|Traceback|Error:"
(cd ~/riftborn && node tools/opt.mjs $S/${id}_conv.glb ~/ninthbell/public/assets/chars/${id}.glb 2048 "normal|_rm" 1024 | tail -1)
rm -f $S/${id}_conv.glb; ls -la public/assets/chars/${id}.glb
