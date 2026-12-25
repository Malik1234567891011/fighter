#!/bin/zsh
# tools/bosslean.sh <boss> move... : max/mean spine lean (deg from vertical, pelvis->head) through each forced move
S=/private/tmp/claude-501/s/411691651236/scratchpad; boss=$1; shift
for m in "$@"; do
  B=$(printf '%s' "window.__ln=[];window.__lk=()=>{const b=__game.boss,B=b.model.bones,V=()=>new b.pos.constructor();const p=B.get('pelvis').getWorldPosition(V()),h=B.get('Head').getWorldPosition(V());const d=h.sub(p);if(b.state==='attack')__ln.push(Math.acos(d.y/d.length())*57.3)};__game.boss.begin(['$m'],{pos:new __game.player.pos.constructor(0,0,3),hp:1});1" | base64)
  steps="W1500;w30;eeval(atob('$B'))"; for i in $(seq 1 130); do steps="$steps;w1;e__lk()"; done
  steps="$steps;e(__ln.length?Math.round(Math.max(...__ln))+' mean '+Math.round(__ln.reduce((a,b)=>a+b,0)/__ln.length):'none')"
  r=$(node tools/cap.mjs "?boss=$boss&hero=hound&autostart=1&god=1&passive=1" $S/ln "$steps" 320x180 2>&1 | grep 'eval: "' | tail -1); echo "$boss $m $r"; rm -rf $S/ln
done
