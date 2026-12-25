#!/bin/zsh
# tools/bossall.sh <boss> <view> move:frames ... -> one stacked sheet, a row of 10 per move
S=/private/tmp/claude-501/s/411691651236/scratchpad; boss=$1; view=$2; shift 2; rows=()
for mf in "$@"; do m=${mf%%:*}; n=${mf##*:}; ev=$(( n / 10 )); python3 tools/bossrev.py $boss $m $ev $n $view >/dev/null; f=$S/br_${boss}_${m}_${view}.jpg; ffmpeg -v error -y -i $f -vf "crop=iw:200:0:0" $S/row_$m.jpg; rows+=($S/row_$m.jpg); done
args=(); for r in $rows; do args+=(-i $r); done
ffmpeg -v error -y $args -filter_complex "$(for i in $(seq 0 $(( ${#rows} - 1 ))); do printf "[$i]"; done)vstack=${#rows}" $S/all_${boss}_${view}.jpg; echo $S/all_${boss}_${view}.jpg
