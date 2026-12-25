#!/bin/zsh
# tools/labsheet.sh <hero> <clip> <seconds> [cam right,up,fwd,lookY] : 12 evenly spaced frames of one clip in the motion lab
S=/private/tmp/claude-501/s/411691651236/scratchpad; hero=$1; clip=$2; secs=$3; cam=${4:-2.6,1.3,1.6,1.0}
n=$(( secs * 60 )); rm -rf $S/ls_$clip
node tools/cap.mjs "?lab=1&clips=$clip&hero=$hero&autostart=1" $S/ls_$clip "W600;ewindow.__labCam=[$cam];w$n" 960x540 >/dev/null 2>&1
fs=($(ls $S/ls_$clip/f*.jpg)); tot=${#fs}; args=(); flt=""
for i in $(seq 0 11); do idx=$(( 1 + (tot - 1) * i / 11 )); args+=(-i ${fs[$idx]}); flt="${flt}[${i}]crop=440:520:260:10,scale=132:156[a$i];"; done
ffmpeg -v error -y $args -filter_complex "${flt}$(for i in $(seq 0 11); do printf "[a$i]"; done)hstack=12" $S/lab_$clip.jpg; echo "$S/lab_$clip.jpg frames=$tot"
